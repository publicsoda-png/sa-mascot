/**
 * MascotIntent — det eneste hjernen må sende til UI'et (plan §4.1). FROSSET 07-12-2026.
 * Alt valideres mod hvidlister; ukendt kasseres.
 */
export const POSES = ['idle', 'walk', 'sit', 'sleep', 'eat', 'wash', 'wave', 'cheer', 'dance', 'sick', 'hatch', 'love', 'sleepy', 'lookup'] as const;
export const GESTURES = ['nod', 'shake', 'jump', 'shrug', 'point', 'hide', 'stomp', 'slump', 'shiver', 'wave'] as const;
export const EMOTES = ['question', 'exclaim', 'heart', 'zzz', 'sparkle', 'cloud', 'sweat', 'note', 'clock', 'dots'] as const;
export const ICONS = ['food', 'clean', 'sleep', 'meds', 'play', 'heart', 'sparkle', 'clock', 'drop', 'box', 'sticker', 'sun', 'moon', 'cloud', 'question', 'exclaim', 'coin', 'home', 'archive', 'star', 'dots'] as const;

export type PoseId = (typeof POSES)[number];
export type GestureId = (typeof GESTURES)[number];
export type EmoteId = (typeof EMOTES)[number];
export type IconId = (typeof ICONS)[number];

export interface Expression { gazeX: number; gazeY: number; lid: number; tilt: number; arousal: number; valence: number }

export interface MascotIntent {
  pose?: PoseId;
  expression?: Partial<Expression>;
  gesture?: GestureId;
  emote?: EmoteId;
  bubble?: { icons: IconId[]; text?: string };
  memory?: { key: string; value: string };
  ttlMs: number;
}

export const LIMITS = { bubbleText: 40, icons: 3, memValue: 80, memKey: 24, ttlMin: 800, ttlMax: 12_000 } as const;

/** Ord der aldrig må stå i en boble (plan §4.4). Små bogstaver; matches som ordstammer. */
export const FORBIDDEN = [
  'mummy', 'mumie', 'mummies', 'weed', 'bud', 'cbd', 'thc', 'high', 'stoned', 'smoke', 'joint', 'blunt', 'drug', 'plug', 'police',
  'hash', 'kush', 'dope', 'rus', 'skæv', 'ryge', 'smøg', 'heal', 'cure', 'medic', 'health', 'sund', 'helbred', 'virkning', 'effect',
  'price', 'pris', 'kr.', 'dkk', '€', '$', 'discount', 'rabat', 'sale', 'udsalg', 'gratis', 'free', '%', 'http', 'www', '.com', '.dk',
  'fuck', 'shit', 'lort', 'pis', 'bitch', 'cunt', 'kill', 'dræb', 'buy', 'køb',
] as const;

const clamp1 = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : undefined);
const has = <T extends readonly string[]>(list: T, v: unknown): v is T[number] => typeof v === 'string' && (list as readonly string[]).includes(v);

export function textOk(t: string): boolean {
  if (t.length > LIMITS.bubbleText) return false;
  if (t !== t.toUpperCase()) return false;
  if (/[\u{1F000}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u.test(t.replace(/[✦]/g, ''))) return false;
  const low = t.toLowerCase();
  for (const w of FORBIDDEN) {
    if (w.length <= 3 && /^[a-zæøå]+$/.test(w)) {
      if (new RegExp(`(^|[^a-zæøå])${w}([^a-zæøå]|$)`).test(low)) return false;
    } else if (low.includes(w)) return false;
  }
  // tal der ligner claims (procenter, beløb, mg)
  if (/\d+\s*(mg|ml|g\b|%)/i.test(t)) return false;
  return true;
}

/** Validér og rens et intent. Returnerer null hvis intet brugbart er tilbage. */
export function sanitizeIntent(raw: unknown): MascotIntent | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, any>;
  const out: MascotIntent = { ttlMs: 3000 };
  if (typeof o.ttlMs === 'number' && Number.isFinite(o.ttlMs)) out.ttlMs = Math.max(LIMITS.ttlMin, Math.min(LIMITS.ttlMax, o.ttlMs));
  if (has(POSES, o.pose)) out.pose = o.pose;
  if (has(GESTURES, o.gesture)) out.gesture = o.gesture;
  if (has(EMOTES, o.emote)) out.emote = o.emote;
  if (o.expression && typeof o.expression === 'object') {
    const e: Partial<Expression> = {};
    for (const k of ['gazeX', 'gazeY', 'lid', 'tilt', 'arousal', 'valence'] as const) {
      const v = clamp1(o.expression[k]); if (v !== undefined) e[k] = v;
    }
    if (Object.keys(e).length) out.expression = e;
  }
  if (o.bubble && typeof o.bubble === 'object') {
    const icons = Array.isArray(o.bubble.icons) ? o.bubble.icons.filter((i: unknown) => has(ICONS, i)).slice(0, LIMITS.icons) : [];
    let text: string | undefined;
    if (typeof o.bubble.text === 'string') {
      const t = o.bubble.text.trim().replace(/\s+/g, ' ');
      if (t && textOk(t)) text = t;
    }
    if (icons.length || text) out.bubble = { icons, ...(text ? { text } : {}) };
  }
  if (o.memory && typeof o.memory === 'object' && typeof o.memory.key === 'string' && typeof o.memory.value === 'string') {
    const key = o.memory.key.slice(0, LIMITS.memKey).replace(/[^a-z0-9_]/gi, '');
    const value = o.memory.value.slice(0, LIMITS.memValue);
    if (key && textOk(value.toUpperCase().slice(0, LIMITS.bubbleText))) out.memory = { key, value };
  }
  const useful = out.pose || out.gesture || out.emote || out.expression || out.bubble || out.memory;
  return useful ? out : null;
}
