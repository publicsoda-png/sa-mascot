import { mulberry32, type Rng } from '../core/rng';
import { parseBank, fill, tagsOk, type Bank, type BankFile, type Ctx } from './bank';
import { sanitizeIntent, type EmoteId, type GestureId, type MascotIntent, type PoseId } from './intent';
import en from './bank.en.json';
import da from './bank.da.json';

/** Situation → krop (pose/gestus/emote). Hjernen taler aldrig; den tænker i ikoner og korte linjer. */
const BODY: Record<string, { pose?: PoseId; gesture?: GestureId; emote?: EmoteId; ttl?: number }> = {
  greet_morning: { gesture: 'wave', emote: 'sparkle' }, greet_day: { gesture: 'wave' }, greet_evening: { gesture: 'wave' },
  greet_night: { emote: 'question' }, return_short: { gesture: 'nod' }, return_long: { gesture: 'jump', emote: 'exclaim' },
  return_neglect: { gesture: 'slump', emote: 'cloud' }, hungry: { gesture: 'slump', emote: 'sweat' }, dirty: { emote: 'cloud' },
  sleepy: { emote: 'zzz' }, sad: { gesture: 'slump', emote: 'cloud' }, bored: { emote: 'dots' }, sick: { gesture: 'shiver', emote: 'sweat' },
  critical: { gesture: 'shiver', emote: 'exclaim' }, happy: { gesture: 'jump', emote: 'heart' }, idle: {}, chill: { emote: 'note' },
  fed: { pose: 'eat', emote: 'heart' }, fed_fav: { pose: 'eat', emote: 'heart' }, not_hungry: { gesture: 'shake' },
  cleaned: { pose: 'wash', emote: 'sparkle' }, swept: { emote: 'sparkle' }, already_fresh: { gesture: 'shrug' },
  refuse_hungry: { gesture: 'shake' }, refuse_dirty: { gesture: 'shake' }, refuse_upset: { gesture: 'shake' },
  goodnight: { emote: 'zzz' }, nap: { emote: 'zzz' }, woke: { pose: 'wave', emote: 'exclaim' }, woke_by_user: { pose: 'wave', emote: 'exclaim' },
  sleeping: { emote: 'zzz' }, poke_love: { pose: 'love', emote: 'heart' }, poke_lookup: { pose: 'lookup', emote: 'question' },
  angry: { gesture: 'stomp', emote: 'exclaim' }, played_win: { pose: 'dance', emote: 'sparkle' }, played_low: { pose: 'dance' },
  too_tired: { emote: 'zzz' }, leveled: { pose: 'cheer', emote: 'sparkle' }, sticker: { gesture: 'jump', emote: 'sparkle' },
  run_start: { gesture: 'point' }, run_bought: { gesture: 'nod' }, run_home: { pose: 'sit', emote: 'sparkle' }, no_coins: { gesture: 'shrug' },
  order_paid: { pose: 'cheer', emote: 'exclaim' }, order_refunded: { gesture: 'nod' }, drop_upcoming: { pose: 'lookup', emote: 'clock' },
  drop_opened: { gesture: 'jump', emote: 'exclaim' }, cart_changed: { pose: 'lookup', emote: 'question' }, quiet_app: { emote: 'zzz' },
  hatched: { pose: 'hatch', emote: 'sparkle' }, egg: {}, cured: { gesture: 'jump', emote: 'sparkle' }, milestone: { pose: 'cheer', emote: 'sparkle' },
  revived: { emote: 'question' }, gone: {}, log: {},
  room_new: { pose: 'lookup', emote: 'sparkle' }, piece_new: { pose: 'cheer', emote: 'sparkle' }, opening_stamp: { gesture: 'nod', emote: 'sparkle' },
  opening_time: { pose: 'lookup', emote: 'clock' }, card_lower: { gesture: 'nod', emote: 'heart' },
};

export const SITUATIONS = Object.keys(BODY);
export const REMOTE_SITUATIONS = new Set(['greet_morning', 'greet_day', 'greet_evening', 'greet_night', 'return_long', 'return_neglect', 'milestone', 'log']);

export interface BrainSummary {
  stage: string; mood: string; needs: string[]; bond: number; hourBucket: string; daysAlive: number; awayHours: number;
  counts: Record<string, number>; favFood: string | null; bestScore: number; levelName?: string; lastPurchaseCategory?: string;
  notes: Record<string, string>;
}

export interface BrainOptions {
  lang: 'en' | 'da';
  seed: number;
  endpoint?: string | null;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
  dailyCap?: number;
  sessionId?: string;
  now?: () => number;
}

const BANKS: Record<string, Bank> = { en: parseBank(en as BankFile), da: parseBank(da as BankFile) };

export class Brain {
  rng: Rng;
  recent: string[] = [];
  endpoint: string | null;
  lang: 'en' | 'da';
  calls = { day: '', n: 0 };
  lastSource: 'local' | 'remote' = 'local';
  private opts: BrainOptions;

  constructor(opts: BrainOptions) {
    this.opts = opts;
    this.lang = opts.lang;
    this.rng = mulberry32(opts.seed);
    this.endpoint = opts.endpoint ?? null;
  }

  setLang(l: 'en' | 'da') { this.lang = l; }
  setEndpoint(e: string | null) { this.endpoint = e; }

  /** Lag 2: lokal hjerne. Frø-styret og uden gentagelse blandt de seneste 30. */
  local(sit: string, ctx: Ctx): MascotIntent {
    const bank = BANKS[this.lang] || BANKS.en;
    const pool = (bank.bySit[sit] || bank.bySit.idle).filter(e => tagsOk(e.tags, ctx));
    const filled = pool.map(e => ({ e, t: fill(e.text, ctx.vars) })).filter(x => x.t !== null && x.t.length <= 40) as { e: typeof pool[0]; t: string }[];
    let cands = filled.filter(x => !this.recent.includes(x.e.id));
    if (!cands.length) {
      // alt er brugt for nylig: tag den, der er brugt længst siden
      cands = filled.slice().sort((a, b) => this.recent.indexOf(a.e.id) - this.recent.indexOf(b.e.id)).slice(0, 1);
    }
    const body = BODY[sit] || {};
    if (!cands.length) return { ...body, ttlMs: 2600 } as MascotIntent;
    const pick = cands[Math.floor(this.rng() * cands.length)];
    this.recent.push(pick.e.id);
    if (this.recent.length > 30) this.recent.shift();
    const intent: MascotIntent = { ttlMs: body.ttl || 3200, bubble: { icons: pick.e.icons.slice(0, 3), text: pick.t } };
    if (body.pose) intent.pose = body.pose;
    if (body.gesture) intent.gesture = body.gesture;
    if (body.emote) intent.emote = body.emote;
    return sanitizeIntent(intent) || { ttlMs: 2600 };
  }

  private canCallRemote(): boolean {
    if (!this.endpoint) return false;
    const now = this.opts.now ? this.opts.now() : Date.now();
    const day = new Date(now).toDateString();
    if (this.calls.day !== day) this.calls = { day, n: 0 };
    return this.calls.n < (this.opts.dailyCap ?? 6);
  }

  /**
   * Lag 3: fjern hjerne til "hukommelsesøjeblikke". Svarer proxyen ikke inden for timeout, eller er den slået fra,
   * tager lag 2 over uden at brugeren mærker det. Logger aldrig til konsollen.
   */
  async moment(sit: string, ctx: Ctx, summary: BrainSummary): Promise<MascotIntent> {
    if (!REMOTE_SITUATIONS.has(sit) || !this.canCallRemote()) { this.lastSource = 'local'; return this.local(sit, ctx); }
    this.calls.n++;
    const f = this.opts.fetchFn || (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null);
    if (!f) return this.local(sit, ctx);
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => ctrl?.abort(), this.opts.timeoutMs ?? 2500);
    try {
      const res = await f(this.endpoint!.replace(/\/$/, '') + (sit === 'log' ? '/v1/mascot/log' : '/v1/mascot/intent'), {
        method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctrl?.signal,
        body: JSON.stringify({ v: 1, situation: sit, lang: this.lang, session: this.opts.sessionId || null, summary }),
      });
      if (res.status !== 200) throw new Error('status ' + res.status);
      const json = await res.json().catch(() => null);
      const intent = sanitizeIntent(json?.intent);
      if (!intent || !intent.bubble) throw new Error('tomt');
      this.lastSource = 'remote';
      return intent;
    } catch {
      this.lastSource = 'local';
      return this.local(sit, ctx);
    } finally {
      clearTimeout(timer);
    }
  }
}

export function bankFor(lang: string): Bank { return BANKS[lang] || BANKS.en; }
