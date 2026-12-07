import {
  apply, catchUp, encodeSave, decodeSave, freshState, lookOf, migrate, moodOf, needsOf, mulberry32, seedFrom, sleepingAt, isNightAt,
  BOND_STICKERS, HOUR, type Action, type CoreEvent, type MascotState, type FoodId,
} from '../core';
import { Brain, type BrainSummary } from '../brain/brain';
import { ctxFor, openingSituation, rememberNote, summarize } from '../brain/memory';
import { sanitizeIntent, type MascotIntent } from '../brain/intent';
import { createRenderer, type Renderer, type Skin } from '../render';
import {
  CONTRACT_VERSION, DEFAULT_CONFIG, STATE_EVENT_MIN_MS, type HostConfig, type HostEvent, type Lang, type MascotEventMap,
  type MascotEventName, type Mode, type StorageAdapter,
} from '../host/contract';
import { LocalStorageAdapter, mergeStates } from '../host/storage';
import { CSS, FONT_FAMILY, MEANDER_SVG, SPARK_SVG } from './styles';
import { TEXT, type Texts } from './text';
import { emoteHTML, iconHTML, iconLabel, SCRAP_SVG } from './icons';
import { Sound } from './sound';
import { GAME_KINDS, startGame, type GameKind } from './games';
import { startRun } from './quest';
import { renderLog } from './log';
import { STATE_KEY } from '../core/state';
import { CONTRACT_MINOR, type Entitlements, type PieceRef } from '../host/contract';
import { cardApply, pieceId, type CardAction, type CardEvent } from '../rewards/card';
import { resolveRewards, ruleFor, patrolDrawer, type Rewards } from '../rewards/resolve';
import type { Ladder, RoomsFile, PiecesFile } from '../rewards/types';
import { verifyEntitlements } from '../rewards/sig';
import { ROOM_CSS, roomSVG, sealSVG, plateHTML, keyTurn, inlay, fmtDate } from './rooms';

export const VERSION = '2.0.0';
const DEV = import.meta.env.DEV;
import { installDebug, devClockOffset } from './debug';

const GRAFFITI = ['g_sa', 'g_spray', 'g_1312', 'g_flag', 'g_rrr', 'g_vitruv'];
const GRAF_POS = [
  { l: '4%', t: '5%', w: '46%', r: -6 }, { l: '50%', t: '9%', w: '44%', r: 4 }, { l: '8%', t: '34%', w: '58%', r: -3 },
  { l: '44%', t: '30%', w: '50%', r: 5 }, { l: '2%', t: '12%', w: '52%', r: 3 }, { l: '48%', t: '38%', w: '46%', r: -5 },
];
/** BOND-stickers → officielle motiver (hvid på transparent, udtrukket fra SA-PDF'erne i august). */
const STICKER_ART: Record<string, string> = { spray: 'g_spray', real: 'g_rrr', flag: 'g_flag', vitruv: 'g_vitruv', sa: 'g_sa', '1312': 'g_1312' };

interface UnlockDef { id: string; kind: 'sticker' | 'backdrop' | 'prop'; art?: string; label: { en: string; da: string }; placeholder?: boolean }
interface UnlockRules { items: UnlockDef[]; rules: { on: 'order.paid' | 'level'; category?: string; minLevel?: number; unlock: string }[] }

let fontLoaded: Promise<void> | null = null;
function loadFont(base: string) {
  if (fontLoaded || typeof FontFace === 'undefined') return;
  const ff = new FontFace(FONT_FAMILY, `url(${base}fonts/CloisterBlack.ttf)`, { display: 'swap' });
  fontLoaded = ff.load().then(f => { (document as any).fonts.add(f); }).catch(() => {});
}

function defaultAssetBase(): string {
  try { return new URL('./assets/', import.meta.url).href; } catch { return './assets/'; }
}

export class SaMascotElement extends HTMLElement {
  static observedAttributes = ['mode', 'lang', 'sound', 'asset-base', 'skin'];
  private sr: ShadowRoot;
  private S: MascotState | null = null;
  private cfg: HostConfig = structuredClone(DEFAULT_CONFIG);
  private storage: StorageAdapter = new LocalStorageAdapter();
  private customStorage = false;
  private brain!: Brain;
  private renderer: Renderer | null = null;
  private sound = new Sound();
  private rng = mulberry32((Date.now() ^ Math.floor(Math.random() * 2 ** 31)) >>> 0);
  private offset = 0;
  private busy = false;
  private timers: ReturnType<typeof setInterval>[] = [];
  private timeouts = new Set<ReturnType<typeof setTimeout>>();
  private ui: Record<string, HTMLElement> = {};
  private lastStateSent = 0;
  private lastStateSig = '';
  private pendingState: ReturnType<typeof setTimeout> | null = null;
  private lastInteraction = Date.now();
  private dozing = false;
  private wasAsleep = false;
  private grafIdx = 0; private grafLayer = 0;
  private unlockRules: UnlockRules | null = null;
  private overlay: { close(): void } | null = null;
  private ro: ResizeObserver | null = null;
  private reduced = false;
  private started = false;
  private loadSeq = 0;
  private lastHost: { levelName?: string; lastPurchaseCategory?: string } = {};
  private soundTouched = false;
  /* kontrakt 1.1 — belønninger */
  private ladder: Ladder | null = null;
  private roomsFile: RoomsFile | null = null;
  private piecesFile: PiecesFile | null = null;
  private pubKey: JsonWebKey | null = null;
  private ceremonyShown = false;
  private cere: { close(): void } | null = null;
  private visible = true;
  private roomKey = '';
  private curateSel: number | null = null;
  /** Kun i udviklingsbyg (plan §3.2). */
  debug?: Record<string, any>;

  constructor() {
    super();
    this.sr = this.attachShadow({ mode: 'open' });
  }

  get mode(): Mode { const m = this.getAttribute('mode'); return m === 'mini' || m === 'peek' ? m : 'full'; }
  get langCode(): Lang { return this.getAttribute('lang') === 'da' ? 'da' : 'en'; }
  get t(): Texts { return TEXT[this.langCode] as Texts; }
  get assetBase(): string {
    const a = this.getAttribute('asset-base') || defaultAssetBase();
    return a.endsWith('/') ? a : a + '/';
  }
  get skin(): Skin {
    const a = this.getAttribute('skin');
    if (a === 'rig' || a === 'legacy') return a;
    try { const q = new URLSearchParams(location.search).get('skin'); if (q === 'rig' || q === 'legacy') return q; } catch { /* */ }
    return 'legacy';
  }
  now() { return Date.now() + this.offset; }
  /** 1.1: oprindelser broen accepterer (sat af værten via configure). */
  get trustedOrigins(): string[] { return this.cfg.trustedOrigins || []; }

  connectedCallback() {
    if (this.started) return;
    this.started = true;
    this.reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.brain = new Brain({ lang: this.langCode, seed: seedFrom(String(Date.now())), endpoint: this.cfg.brain.endpoint, sessionId: Math.random().toString(36).slice(2, 10), now: () => this.now() });
    loadFont(this.assetBase);
    if (DEV) installDebug(this);
    this.boot();
  }

  disconnectedCallback() {
    this.started = false;
    this.persist();
    this.stopLoops();
    this.renderer?.destroy(); this.renderer = null;
    this.sound.destroy();
    this.ro?.disconnect();
    document.removeEventListener('visibilitychange', this.onVis);
    window.removeEventListener('pagehide', this.onHide);
  }

  attributeChangedCallback(name: string, oldV: string | null, newV: string | null) {
    if (!this.started || oldV === newV) return;
    if (name === 'sound') { this.applySound(); return; }
    if (name === 'lang') { this.brain.setLang(this.langCode); this.build(); return; }
    this.build();
  }

  /* ---------------- vært-API ---------------- */
  configure(partial: Partial<HostConfig>) {
    const prevAcct = this.cfg.account.id;
    this.cfg = {
      ...this.cfg, ...partial,
      account: { ...this.cfg.account, ...(partial.account || {}) },
      level: { ...this.cfg.level, ...(partial.level || {}) },
      brain: { ...this.cfg.brain, ...(partial.brain || {}) },
      features: { ...this.cfg.features, ...(partial.features || {}) },
      unlocks: partial.unlocks ?? this.cfg.unlocks,
    };
    this.brain?.setEndpoint(this.cfg.brain.endpoint);
    if (partial.storage) { this.storage = partial.storage; this.customStorage = true; }
    if (partial.level?.name) this.lastHost.levelName = partial.level.name;
    if (this.S) {
      if (partial.unlocks) this.applyUnlocks(partial.unlocks.map(u => u.id), 'gift');
      if (partial.level) { this.levelUnlocks(); if (!partial.entitlements) this.cardDo({ type: 'card.level', index: partial.level.index ?? 0, name: partial.level.name ?? '', peakIndex: partial.level.peakIndex }); }
      if (partial.entitlements) this.syncEntitlements(partial.entitlements);
      if ((partial.account && partial.account.id !== prevAcct) || partial.storage) this.switchAccount(prevAcct);
      else this.build();
    }
  }

  host(ev: HostEvent) {
    if (!ev || typeof ev.type !== 'string') return;
    const p: any = (ev as any).payload || {};
    switch (ev.type) {
      case 'account.changed': this.configure({ account: { id: p.id ?? null, ageConfirmed: !!p.ageConfirmed } }); break;
      case 'level.changed': this.configure({ level: { index: +p.index || 0, name: String(p.name || '') } }); break;
      case 'unlocks.changed': this.configure({ unlocks: Array.isArray(p.unlocks) ? p.unlocks : [] }); break;
      case 'order.paid': {
        const lines: { sku: string; category: string }[] = Array.isArray(p.lines) ? p.lines : [];
        if (lines[0]?.category) this.lastHost.lastPurchaseCategory = String(lines[0].category);
        const ids: string[] = [];
        for (const r of this.unlockRules?.rules || []) {
          if (r.on !== 'order.paid') continue;
          if (!r.category || r.category === '*' || lines.some(l => l.category === r.category)) ids.push(r.unlock);
        }
        this.applyUnlocks(ids, 'order');
        // Uden entitlements (v1.0-vært) laves pladerne lokalt; ellers er entitlements sandheden og afstemmer.
        if (!this.cfg.entitlements && p.orderRef) {
          const at = new Date(this.now()).toISOString();
          const pieces: PieceRef[] = lines.filter(l => typeof l.sku === 'string').map(l => ({ key: l.sku, orderRef: String(p.orderRef), at, category: l.category }));
          this.cardDo({ type: 'card.piece.add', pieces });
        }
        this.react('order_paid');
        break;
      }
      case 'order.refunded': if (p.orderRef) this.cardDo({ type: 'card.piece.remove', orderRef: String(p.orderRef) }); break;
      case 'drop.upcoming': {
        const yo = this.cfg.entitlements?.yourOpensAt;
        if (yo && this.rewards()?.abilities.has('opening-time')) {
          const d = new Date(yo);
          if (!isNaN(d.getTime())) { this.react('opening_time', { nav: 'drops', vars: { time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` } }); break; }
        }
        this.react('drop_upcoming', { nav: 'drops' }); break;
      }
      case 'drop.opened': {
        // Datostempel kun hvis man var til stede (logget ind og appen synlig).
        if (this.visible && (typeof document === 'undefined' || document.visibilityState !== 'hidden')) {
          const at = new Date(this.now()).toISOString();
          this.cardDo({ type: 'card.opening', id: String(p.id || 'opening-' + at.slice(0, 10)), at });
        }
        this.react('drop_opened', { nav: 'drops' }); break;
      }
      case 'cart.changed': if ((+p.count || 0) > 0) this.react('cart_changed'); break;
      case 'app.visibility': this.visible = p.visible !== false; p.visible === false ? this.onHide() : this.resume(); break;
      case 'entitlements.changed': if (p.entitlements) this.syncEntitlements(p.entitlements); break;
      default: return; // ukendte typer ignoreres stille
    }
  }

  /* ---------------- opstart og lager ---------------- */
  private storageKey(): string {
    const id = this.cfg.account.id;
    return id ? `${STATE_KEY}:acct:${seedFrom(id).toString(36)}` : STATE_KEY;
  }

  private async boot() {
    const seq = ++this.loadSeq;
    if (!this.customStorage) this.storage = new LocalStorageAdapter(this.storageKey());
    fetch(this.assetBase + 'unlocks.json').then(r => (r.ok ? r.json() : null)).then(j => { this.unlockRules = j; }).catch(() => {});
    await this.loadRewards();
    let raw: unknown = null;
    try { raw = await this.storage.load(); } catch { this.emit('mascot:error', { code: 'storage_load' }); }
    if (seq !== this.loadSeq) return;
    let s = migrate(raw, this.now());
    const fresh = !s;
    if (!s) s = freshState(this.now());
    if (DEV) this.offset = devClockOffset();
    const awayMs = Math.max(0, this.now() - s.lastSeen);
    const neglectBefore = s.mem.counts.neglectedHours;
    const r = catchUp(s, this.now(), this.rng);
    this.S = r.state;
    if (fresh) this.S.lastSeen = this.now();
    if (this.mode === 'full') this.S.mem.hours[new Date(this.now()).getHours()]++;
    this.wasAsleep = sleepingAt(this.S, this.now());
    this.applyUnlocks(this.cfg.unlocks.map(u => u.id), 'gift');
    this.cardDo({ type: 'card.account', account: this.acctHash() }, true);
    if (this.cfg.entitlements) await this.syncEntitlements(this.cfg.entitlements, true);
    this.build();
    this.handleEvents(r.events, true);
    this.startLoops();
    this.emit('mascot:ready', { version: VERSION, contract: CONTRACT_VERSION, minor: CONTRACT_MINOR });
    this.sendState(true);
    if (this.mode === 'full') {
      const sit = openingSituation(this.S, this.now(), awayMs, this.S.mem.counts.neglectedHours - neglectBefore);
      this.S.mem.lastOpenDay = new Date(this.now()).toDateString();
      if (sit === 'egg') this.say(this.t.tapEgg, [], 4200);
      else if (sit) this.moment(sit, awayMs);
      else if (this.S.stage === 'alive' && !this.wasAsleep) this.actPose('wave', 2600);
      this.persist();
      this.later(1200, () => this.maybeCeremony());
    }
    document.addEventListener('visibilitychange', this.onVis);
    window.addEventListener('pagehide', this.onHide);
  }

  private async switchAccount(prevId: string | null) {
    // Gæst → konto: flettes én gang (nyeste vinder, stickers lægges sammen).
    const guest = prevId ? null : this.S;
    await this.persist();
    if (!this.customStorage) this.storage = new LocalStorageAdapter(this.storageKey());
    let raw: unknown = null;
    try { raw = await this.storage.load(); } catch { this.emit('mascot:error', { code: 'storage_load' }); }
    const acct = migrate(raw, this.now());
    let merged = acct;
    if (guest && this.cfg.account.id) {
      merged = mergeStates(guest.stage === 'egg' && guest.eggTaps === 0 ? null : guest, acct);
    }
    this.S = catchUp(merged || freshState(this.now()), this.now(), this.rng).state;
    this.applyUnlocks(this.cfg.unlocks.map(u => u.id), 'gift');
    this.cardDo({ type: 'card.account', account: this.acctHash() }, true);
    if (this.cfg.entitlements && this.cfg.account.id) await this.syncEntitlements(this.cfg.entitlements, true);
    else if (this.cfg.account.id && this.cfg.level.index) this.cardDo({ type: 'card.level', index: this.cfg.level.index, name: this.cfg.level.name, peakIndex: this.cfg.level.peakIndex }, true);
    await this.persist();
    this.build();
    this.sendState(true);
    this.later(600, () => this.maybeCeremony());
  }

  private persist(): Promise<void> {
    if (!this.S || this.mode !== 'full') return Promise.resolve();
    this.S.lastSeen = this.now();
    return this.storage.save(this.S).catch(() => this.emit('mascot:error', { code: 'storage_save' }));
  }

  private onVis = () => { if (document.hidden) this.onHide(); else this.resume(); };
  private onHide = () => { this.persist(); };
  private resume() {
    if (!this.S) return;
    const r = catchUp(this.S, this.now(), this.rng);
    this.S = r.state;
    this.handleEvents(r.events, true);
    this.render();
  }

  /* ---------------- løkker ---------------- */
  private every(ms: number, fn: () => void) { this.timers.push(setInterval(fn, ms)); }
  private later(ms: number, fn: () => void) {
    const id = setTimeout(() => { this.timeouts.delete(id); fn(); }, ms);
    this.timeouts.add(id); return id;
  }
  private stopLoops() { this.timers.forEach(clearInterval); this.timers = []; this.timeouts.forEach(clearTimeout); this.timeouts.clear(); }

  private startLoops() {
    this.stopLoops();
    this.every(15000, () => this.tick());
    if (this.mode === 'full') {
      this.every(12000, () => this.reflex());
      this.every(6000, () => this.wander());
      this.every(1400, () => this.zzz());
      this.every(11000, () => this.grafTick());
      this.every(5000, () => this.quietCheck());
    }
  }

  tick() {
    if (!this.S) return;
    const r = catchUp(this.S, this.now(), this.rng);
    this.S = r.state;
    this.handleEvents(r.events, false);
    const asleep = sleepingAt(this.S, this.now());
    if (this.wasAsleep && !asleep && this.S.stage === 'alive' && !r.events.some(e => e.type === 'woke')) this.react('woke');
    this.wasAsleep = asleep;
    this.persist();
    this.render();
    this.sendState(false);
  }

  /* ---------------- hændelser fra kernen ---------------- */
  private handleEvents(evs: CoreEvent[], quietCatchUp: boolean) {
    for (const e of evs) {
      switch (e.type) {
        case 'milestone': this.emit('mascot:milestone', { id: e.id }); if (!quietCatchUp) this.react('milestone'); break;
        case 'died':
          if (this.cfg.features.death === 'runaway' && this.S) this.S = apply(this.S, { type: 'die_runaway' }, this.now(), this.rng).state;
          break;
        case 'woke': if (!quietCatchUp && !e.byUser) this.react('woke'); break;
        case 'sick': if (!quietCatchUp) this.react('sick'); break;
      }
    }
  }

  /* ---------------- handlinger ---------------- */
  private dispatch(a: Action): CoreEvent[] {
    if (!this.S) return [];
    const r = apply(this.S, a, this.now(), this.rng);
    this.S = r.state;
    this.lastInteraction = Date.now();
    this.endAmbient();
    if (this.dozing) { this.dozing = false; this.renderer?.setPose(null); }
    this.handleEvents(r.events, false);
    this.persist();
    this.render();
    this.sendState(false);
    return r.events;
  }

  private refusal(evs: CoreEvent[]): boolean {
    const r = evs.find(e => e.type === 'refused') as Extract<CoreEvent, { type: 'refused' }> | undefined;
    if (!r) return false;
    const map: Record<string, string> = { not_hungry: 'not_hungry', already_fresh: 'already_fresh', too_hungry_to_sleep: 'refuse_hungry', too_dirty_to_sleep: 'refuse_dirty', too_upset_to_sleep: 'refuse_upset', too_tired: 'too_tired', sleeping: 'sleeping', no_coins: 'no_coins' };
    if (r.reason === 'egg') this.say(this.t.tapEgg, []);
    else if (map[r.reason]) this.react(map[r.reason]);
    else this.say(this.t.refused[r.reason as keyof Texts['refused']] || '…', []);
    this.sound.play('sad');
    return true;
  }

  private gate(): boolean {
    if (!this.S || this.busy || this.overlay) return true;
    this.endAmbient();
    return false;
  }

  feed(food: FoodId) {
    const ev = this.dispatch({ type: 'feed', food });
    if (this.refusal(ev)) return;
    this.sound.play('eat');
    const fav = this.S && this.S.mem.foods[food] >= 3 && Object.entries(this.S.mem.foods).sort((a, b) => b[1] - a[1])[0][0] === food;
    this.react(fav ? 'fed_fav' : 'fed', { busyMs: 3000, vars: { food: (this.t.foods as any)[food][0], n: this.S!.mem.foods[food] } });
    this.afterGain(ev);
  }
  clean() {
    if (this.gate()) return;
    const ev = this.dispatch({ type: 'clean' });
    if (this.refusal(ev)) return;
    this.sound.play('jingle');
    for (let i = 0; i < 6; i++) this.later(i * 350, () => this.sparkleAt(25 + Math.random() * 50, 8 + Math.random() * 30));
    this.react('cleaned', { busyMs: 3200 });
    this.afterGain(ev);
  }
  sweep(i: number) {
    const ev = this.dispatch({ type: 'sweep', index: i });
    if (!ev.length) return;
    this.sound.play('sweep');
    this.sparkleAt(20 + Math.random() * 60, 10 + Math.random() * 20);
    this.afterGain(ev);
  }
  lights() {
    if (!this.S || this.busy || this.overlay) return;
    const wasSleeping = sleepingAt(this.S, this.now());
    const ev = this.dispatch({ type: 'lights' });
    if (this.refusal(ev)) return;
    if (wasSleeping) { this.sound.play('wake'); this.react('woke_by_user', { busyMs: 2600 }); this.wasAsleep = false; }
    else if (ev.some(e => e.type === 'slept')) { this.sound.play('sleep'); this.react(isNightAt(this.now()) ? 'goodnight' : 'nap'); this.wasAsleep = true; }
  }
  meds() {
    if (this.gate()) return;
    const ev = this.dispatch({ type: 'meds' });
    if (this.refusal(ev)) return;
    this.sound.play('jingle');
    this.react('cured', { busyMs: 1600 });
    this.afterGain(ev);
  }
  poke() {
    if (!this.S) return;
    if (this.S.stage === 'egg') {
      const ev = this.dispatch({ type: 'egg_tap' });
      this.sound.play('tap');
      this.renderer?.playGesture('shake');
      if (ev.some(e => e.type === 'hatched')) { this.sound.play('jingle'); this.react('hatched', { busyMs: 3600 }); this.afterGain(ev); }
      return;
    }
    if (this.S.stage !== 'alive') { this.revive(); return; }
    if (this.busy || sleepingAt(this.S, this.now())) return;
    const ev = this.dispatch({ type: 'poke' });
    if (ev.some(e => e.type === 'angry')) { this.sound.play('sad'); this.react('angry', { busyMs: 2600, look: 'angry' }); return; }
    const p = ev.find(e => e.type === 'poked') as any;
    if (p) { this.sound.play('tap'); this.react(p.variant === 'love' ? 'poke_love' : 'poke_lookup', { busyMs: p.variant === 'love' ? 2600 : 1500 }); }
  }
  revive() {
    if (!this.S || (this.S.stage !== 'dead' && this.S.stage !== 'gone')) return;
    if (this.cfg.features.death === 'reset' && this.S.stage === 'dead') {
      const n = freshState(this.now()); n.sound = this.S.sound; this.S = n;
      this.persist(); this.render();
    } else this.dispatch({ type: 'revive' });
    this.say(this.t.tapEgg, [], 4200);
    this.sound.play('wake');
  }

  play(kind?: GameKind) {
    if (this.gate() || !this.cfg.features.minigames) return;
    const ev = this.dispatch({ type: 'game_check' });
    if (this.refusal(ev)) return;
    const k = kind || GAME_KINDS[Math.floor(Math.random() * GAME_KINDS.length)];
    const g = startGame(k, {
      screen: this.ui.screen, t: this.t, sound: this.sound, reduced: this.reduced, random: Math.random,
      makeFigure: pose => this.makeFigure(pose), figureImg: () => this.figureStill(),
      onFinish: (kind2, score, quit) => {
        this.overlay = null;
        const ev2 = this.dispatch({ type: 'game_finish', game: kind2, score, quit });
        if (!ev2.length) return;
        this.sound.play('jingle');
        this.react(score >= 5 ? 'played_win' : 'played_low', { busyMs: 3000, vars: { score } });
        this.afterGain(ev2);
      },
    });
    this.overlay = { close: () => g.stop() };
  }

  run() {
    if (this.gate() || this.cfg.features.quest === 'off' || !this.S) return;
    if (this.now() < this.S.chillUntil) { this.react('chill'); return; }
    const chk = apply(this.S, { type: 'game_check' }, this.now(), this.rng).events.find(e => e.type === 'refused') as any;
    if (chk && chk.reason !== 'too_tired') { this.refusal([chk]); return; }
    const q = startRun({
      screen: this.ui.screen, t: this.t, sound: this.sound, reduced: this.reduced,
      makeFigure: pose => this.makeFigure(pose), stash: () => this.S!.stash, coins: () => this.S!.coins,
      buy: stop => {
        const ev = this.dispatch({ type: 'supply_buy', stop });
        const ref = ev.find(e => e.type === 'refused') as any;
        return ref ? (ref.reason === 'no_coins' ? 'no_coins' : 'refused') : 'ok';
      },
      home: () => {
        const ev = this.dispatch({ type: 'supply_home' });
        if (ev.some(e => e.type === 'chill')) { this.sound.play('jingle'); this.say(this.t.run.done, ['sparkle', 'food'], 3600); this.actPose('sit', 3200); }
        this.afterGain(ev);
      },
      close: () => { this.overlay = null; this.render(); },
    });
    this.overlay = q;
  }

  private afterGain(ev: CoreEvent[]) {
    const lv = ev.find(e => e.type === 'leveled') as any;
    if (lv) {
      this.sound.play('jingle');
      const st = ev.find(e => e.type === 'sticker_unlocked') as any;
      this.later(1800, () => this.react(st ? 'sticker' : 'leveled', { busyMs: 2600, vars: { bond: lv.bond }, prefix: this.t.bondUp(lv.bond) }));
    }
  }

  private applyUnlocks(ids: string[], source: 'level' | 'order' | 'drop' | 'gift') {
    if (!this.S || !ids.length) return;
    const r = apply(this.S, { type: 'unlock', ids, source }, this.now(), this.rng);
    this.S = r.state;
    if (r.events.length) { this.persist(); this.render(); }
  }

  private levelUnlocks() {
    const ids = (this.unlockRules?.rules || []).filter(r => r.on === 'level' && this.cfg.level.index >= (r.minLevel || 0)).map(r => r.unlock);
    this.applyUnlocks(ids, 'level');
  }

  /* ---------------- reaktioner, bobler, hjerne ---------------- */
  private react(sit: string, o: { busyMs?: number; vars?: Record<string, any>; look?: 'angry'; nav?: 'drops'; prefix?: string } = {}) {
    if (!this.S || !this.brain) return;
    const intent = this.brain.local(sit, ctxFor(this.S, this.now(), this.langCode, o.vars));
    this.showIntent(intent, o);
  }

  private async moment(sit: string, awayMs: number) {
    if (!this.S) return;
    const summary: BrainSummary = summarize(this.S, this.now(), awayMs, this.lastHost);
    const intent = await this.brain.moment(sit, ctxFor(this.S, this.now(), this.langCode, { h: Math.round(awayMs / HOUR), d: Math.max(1, Math.round(awayMs / (24 * HOUR))) }), summary);
    this.showIntent(intent, {});
  }

  /** Vis et intent (validérer igen — UI'et stoler ikke på nogen kilde). */
  showIntent(raw: MascotIntent | unknown, o: { busyMs?: number; look?: 'angry'; nav?: 'drops'; prefix?: string } = {}) {
    const intent = sanitizeIntent(raw);
    if (!intent || !this.S) return;
    if (intent.memory) rememberNote(this.S, intent.memory.key, intent.memory.value);
    if (this.mode === 'full' && intent.bubble) {
      const text = o.prefix && intent.bubble.text ? `${o.prefix}` : intent.bubble.text;
      this.say(text || '', intent.bubble.icons, Math.max(2200, intent.ttlMs), o.nav);
    }
    if (this.mode !== 'mini' && intent.emote) this.emote(intent.emote);
    if (!this.renderer) return;
    if (intent.expression) { this.renderer.setExpression(intent.expression); this.later(intent.ttlMs, () => this.renderer?.setExpression({})); }
    if (intent.gesture) this.renderer.playGesture(intent.gesture);
    if (o.look) { this.busyFor(o.busyMs || 2600); this.renderer.setLook(o.look); this.later(o.busyMs || 2600, () => this.render()); }
    else if (intent.pose && o.busyMs) this.actPose(intent.pose, o.busyMs);
  }

  private ambientT: ReturnType<typeof setTimeout> | null = null;
  /** Handlings-animation (blokerer nye handlinger) eller ambient (vandring/siddepause — afbrydes af brugeren). */
  private actPose(pose: any, ms: number, ambient = false) {
    if (!this.renderer) return;
    this.endAmbient();
    if (!ambient) this.busyFor(ms);
    this.renderer.setPose(pose);
    const id = this.later(ms, () => { if (ambient) this.ambientT = null; this.renderer?.setPose(null); this.render(); });
    if (ambient) this.ambientT = id;
  }
  private endAmbient() {
    if (this.ambientT) { clearTimeout(this.ambientT); this.timeouts.delete(this.ambientT); this.ambientT = null; this.renderer?.setPose(null); }
  }
  private busyFor(ms: number) { this.busy = true; this.later(ms, () => { this.busy = false; }); }

  private say(text: string, icons: string[], ms = 2600, nav?: 'drops') {
    const b = this.ui.think; if (!b) return;
    const cloud = b.querySelector('.cloud') as HTMLElement;
    const ic = icons.slice(0, 3).map(i => iconHTML(i as any, this.langCode, this.assetBase)).join('');
    cloud.innerHTML = (ic ? `<span class="ic">${ic}</span>` : '') + (text ? `<span class="t"></span>` : '');
    if (text) (cloud.querySelector('.t') as HTMLElement).textContent = text;
    const live = this.ui.live;
    if (live) live.textContent = text || icons.map(i => iconLabel(i as any, this.langCode)).join(' ');
    b.classList.remove('off');
    b.classList.toggle('nav', !!nav);
    b.onclick = nav ? () => this.emit('mascot:request-navigate', { to: nav }) : null;
    clearTimeout((b as any)._t);
    (b as any)._t = setTimeout(() => b.classList.add('off'), ms);
  }

  private emote(id: string) {
    const fx = this.ui.fx, pw = this.ui.petwrap; if (!fx || !pw) return;
    const e = document.createElement('div');
    e.className = 'emote'; e.innerHTML = emoteHTML(id as any);
    const r = pw.getBoundingClientRect(), sr = this.ui.screen.getBoundingClientRect();
    e.style.left = `${r.left - sr.left + r.width * 0.72}px`; e.style.top = `${Math.max(4, r.top - sr.top - 6)}px`;
    fx.appendChild(e); this.later(1900, () => e.remove());
  }

  private sparkleAt(x: number, y: number) {
    const fx = this.ui.fx; if (!fx) return;
    const s = document.createElement('div'); s.className = 'sparkle'; s.innerHTML = SPARK_SVG;
    s.style.left = x + '%'; s.style.bottom = y + '%';
    fx.appendChild(s); this.later(950, () => s.remove());
  }

  private reflex() {
    if (!this.S || this.busy || this.overlay || this.S.stage !== 'alive' || sleepingAt(this.S, this.now())) return;
    const look = lookOf(this.S, this.now());
    const map: Record<string, string> = { critical: 'critical', sick: 'sick', hungry: 'hungry', dirty: 'dirty', sleepy: 'sleepy', sad: 'sad', bored: 'bored', chill: 'chill' };
    if (map[look]) this.react(map[look]);
    else if (Math.random() < 0.25) this.react(look === 'happy' ? 'happy' : 'idle');
  }

  private wander() {
    const S = this.S;
    if (!S || this.busy || this.ambientT || this.overlay || this.dozing || S.stage !== 'alive' || sleepingAt(S, this.now()) || Math.random() < 0.55) return;
    if (Math.random() < 0.25) { this.actPose('sit', 6000, true); return; }
    const right = Math.random() < 0.5;
    const target = right ? 58 + Math.random() * 16 : 26 + Math.random() * 16;
    this.renderer?.setFacing(right ? 1 : -1);
    this.ui.petwrap.style.left = target + '%';
    this.actPose('walk', 1350, true);
  }

  private quietCheck() {
    if (!this.S || this.S.stage !== 'alive' || this.busy || this.overlay || this.dozing || sleepingAt(this.S, this.now())) return;
    if (Date.now() - this.lastInteraction > 90_000) {
      this.dozing = true;
      this.renderer?.setPose('sleepy');
      this.react('quiet_app');
    }
  }

  private zzz() {
    if (!this.S || !sleepingAt(this.S, this.now()) || this.reduced) return;
    const z = document.createElement('div'); z.className = 'zzz'; z.textContent = 'z';
    const r = this.ui.petwrap.getBoundingClientRect(), sr = this.ui.screen.getBoundingClientRect();
    z.style.left = r.right - sr.left - 20 + 'px'; z.style.top = r.top - sr.top + 10 + 'px';
    this.ui.fx.appendChild(z); this.later(2700, () => z.remove());
  }

  private grafTick() {
    const a = this.ui.grafA, b = this.ui.grafB; if (!a || !b) return;
    const show = this.grafLayer ? b : a, hide = this.grafLayer ? a : b;
    const p = GRAF_POS[this.grafIdx % GRAF_POS.length];
    Object.assign(show.style, { left: p.l, top: p.t, width: p.w, aspectRatio: '1', transform: `rotate(${p.r}deg)`, backgroundImage: `url("${this.assetBase}graffiti/${GRAFFITI[this.grafIdx % GRAFFITI.length]}.png")` });
    show.classList.add('on'); hide.classList.remove('on');
    this.grafIdx++; this.grafLayer = 1 - this.grafLayer;
  }

  /* ---------------- figurer ---------------- */
  private makeFigure(pose: 'walk' | 'idle' | 'sit') {
    const el = document.createElement('div');
    const r = createRenderer(this.skin, { assetBase: this.assetBase, reducedMotion: this.reduced });
    r.mount(el);
    r.setLook('idle');
    if (pose !== 'idle') r.setPose(pose);
    return { el, r };
  }

  /** Stillbillede af figuren (til TAP 'EM og ARCHIVE LOG). */
  figureStill(): string {
    if (this.skin === 'rig') {
      const svg = this.sr.querySelector('.petwrap svg') as SVGSVGElement | null;
      if (svg) {
        const c = svg.cloneNode(true) as SVGSVGElement;
        c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', '512'); c.setAttribute('height', '512');
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c));
      }
    }
    return this.assetBase + 'legacy/stills/expr_happy.webp';
  }

  /* ---------------- byg DOM ---------------- */
  private build() {
    if (!this.S) return;
    this.overlay?.close(); this.overlay = null;
    this.renderer?.destroy(); this.renderer = null;
    this.ro?.disconnect();
    const t = this.t;
    const mode = this.mode;
    const meander = `background-image:url("data:image/svg+xml,${encodeURIComponent(MEANDER_SVG).replace(/'/g, '%27')}")`;
    let html = `<style>${CSS}${ROOM_CSS}</style><div class="sr" aria-live="polite" data-ui="live"></div>`;
    if (mode === 'full') {
      html += `<div class="device ${this.reduced ? 'reduced' : ''}" data-ui="device">
<div class="meander" style='${meander}' aria-hidden="true"></div>
<header class="mast">
  <button type="button" class="chip l" data-ui="bond" data-act="archive"></button>
  <button type="button" class="chip r" data-ui="coins" data-act="archive"></button>
  <div class="brandline" role="heading" aria-level="2">${t.brand}</div>
  <div class="product">${t.product}</div>
  <div class="subline">${t.sub}</div>
</header>
<main class="screen" data-ui="screen">
  <div class="sky" data-ui="sky" aria-hidden="true"></div>
  <div class="graffiti" aria-hidden="true" data-ui="graffiti"><div class="graf" data-ui="grafA"></div><div class="graf" data-ui="grafB"></div></div>
  <div class="room" data-ui="room"></div>
  <button type="button" class="plate-btn" data-act="rooms" data-ui="platebtn"></button>
  <div class="petwrap" data-ui="petwrap" role="button" tabindex="0" aria-label="MASCOT"></div>
  <div class="props" data-ui="props"></div>
  <div class="fx" data-ui="fx" aria-hidden="true"></div>
  <div class="think off" data-ui="think"><div class="cloud"></div><div class="dots" aria-hidden="true"><i></i><i></i></div></div>
  <div class="night" data-ui="night" aria-hidden="true"></div>
  <button type="button" class="tool log" data-act="log" data-ui="logbtn">${t.act.log}</button>
  <button type="button" class="tool run" data-act="run" data-ui="runbtn">${t.act.run}</button>
  <button type="button" class="overlay hidden" data-ui="over"></button>
</main>
<section class="stats" aria-label="STATS">
${(['hunger', 'mood', 'hygiene', 'energy', 'health'] as const).map(k => `<div class="stat" data-stat="${k}"><span class="label">${t.stat[k]}</span><div class="bar" role="meter" aria-label="${t.stat[k]}" aria-valuemin="0" aria-valuemax="100"><div class="fill"></div></div></div>`).join('')}
</section>
<nav class="actions" aria-label="ACTIONS">
  <button type="button" class="act" data-act="feed">${t.act.feed}</button>
  <button type="button" class="act" data-act="play" data-ui="playbtn">${t.act.play}</button>
  <button type="button" class="act" data-act="clean">${t.act.clean}</button>
  <button type="button" class="act" data-act="lights" data-ui="lightsbtn">${t.act.lights}</button>
  <button type="button" class="act" data-act="meds" data-ui="medbtn">${t.act.meds}</button>
</nav>
<footer class="strip">
  <div class="march" aria-hidden="true"><div class="march-track" data-ui="march"></div></div>
  <div class="legal">
    <span>SENSEARCHIVES.COM</span><span class="dot">·</span>
    <button type="button" class="link" data-act="sound" data-ui="soundbtn"></button><span class="dot">·</span>
    <button type="button" class="link" data-act="archive">${t.act.archive}</button>
    ${this.cfg.account.id ? '' : `<span class="dot">·</span><button type="button" class="link" data-act="save">${t.save}</button>`}
  </div>
</footer>
<div class="meander flip" style='${meander}' aria-hidden="true"></div>
<div class="modal hidden" data-ui="modal" role="dialog" aria-modal="true"><div class="box"><h2 data-ui="mtitle"></h2><div class="body" data-ui="mbody"></div><button type="button" class="act" data-act="close" style="width:100%">${t.close}</button></div></div>
</div>`;
    } else if (mode === 'mini') {
      html += `<div class="mini"><div class="fig" data-ui="petwrap" aria-hidden="true"></div><div class="info"><span class="brandline">${t.brand}</span><div class="name">${t.product}</div><div class="mood" data-ui="mood"></div></div><button type="button" class="open" data-act="open">${t.mini.open}</button></div>`;
    } else {
      html += `<div class="peek" data-ui="petwrap" role="img" aria-label="MASCOT"></div>`;
    }
    this.sr.innerHTML = html;
    this.ui = {};
    this.sr.querySelectorAll<HTMLElement>('[data-ui]').forEach(el => (this.ui[el.dataset.ui!] = el));
    // figur
    this.renderer = createRenderer(this.skin, { assetBase: this.assetBase, reducedMotion: this.reduced });
    this.renderer.mount(this.ui.petwrap);
    this.sr.addEventListener('rig-error', () => this.emit('mascot:error', { code: 'rig_load' }));
    if (mode === 'full') this.wireFull();
    if (mode === 'mini') this.sr.querySelector('[data-act="open"]')!.addEventListener('click', () => this.emit('mascot:request-navigate', { to: 'account', ref: 'mascot' }));
    if (mode !== 'mini') this.wirePointer();
    this.applySound();
    this.render();
    if (mode === 'full') this.grafTick();
    if (typeof ResizeObserver !== 'undefined') {
      let last = 0;
      this.ro = new ResizeObserver(() => { const h = Math.round(this.getBoundingClientRect().height); if (h && h !== last) { last = h; this.emit('mascot:resize', { height: h }); } });
      this.ro.observe(this);
    }
  }

  private wireFull() {
    const acts: Record<string, () => void> = {
      feed: () => this.openFeed(), play: () => this.play(), clean: () => this.clean(), lights: () => this.lights(), meds: () => this.meds(),
      run: () => this.run(), log: () => this.openLog(), archive: () => this.openArchive(), save: () => this.openSave(),
      close: () => this.closeModal(), sound: () => this.toggleSound(), rooms: () => this.openRooms(),
    };
    this.sr.querySelectorAll<HTMLElement>('[data-act]').forEach(b => {
      const a = b.dataset.act!;
      if (acts[a]) b.addEventListener('click', e => { e.stopPropagation(); this.firstGesture(); acts[a](); });
    });
    this.ui.over.addEventListener('click', () => this.revive());
    this.ui.modal.addEventListener('click', e => { if (e.target === this.ui.modal) this.closeModal(); });
    this.sr.addEventListener('keydown', (e: Event) => { if ((e as KeyboardEvent).key === 'Escape') { this.closeModal(); this.overlay?.close(); } });
    const march = this.ui.march;
    const src = this.skin === 'legacy' ? this.assetBase + 'legacy/stills/pose_walk.webp' : null;
    if (src) { const imgs = Array.from({ length: 24 }, () => `<img src="${src}" alt="" loading="lazy">`).join(''); march.innerHTML = imgs + imgs; }
    else { march.innerHTML = Array.from({ length: 48 }, () => `<span style="width:30px;height:30px;display:inline-block">${SPARK_SVG}</span>`).join(''); }
    let stars = '';
    const rnd = mulberry32(7);
    for (let i = 0; i < 26; i++) stars += `<circle cx="${(rnd() * 100).toFixed(1)}" cy="${(rnd() * 60).toFixed(1)}" r="${(0.3 + rnd() * 0.7).toFixed(2)}" fill="#FFFFFF"/>`;
    this.ui.sky.innerHTML = `<svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">${stars}</svg>`;
    const pw = this.ui.petwrap;
    pw.addEventListener('click', () => { this.firstGesture(); this.poke(); });
    pw.addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.poke(); } });
  }

  private wirePointer() {
    const target = this.mode === 'full' ? this.ui.screen : this.ui.petwrap;
    if (!target) return;
    target.addEventListener('pointermove', (e: PointerEvent) => {
      const r = this.ui.petwrap.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) / (r.width * 0.9), y = (e.clientY - (r.top + r.height * 0.4)) / (r.height * 0.9);
      this.renderer?.lookAt(x, y);
    });
    target.addEventListener('pointerleave', () => this.renderer?.lookAt(null));
  }

  private firstGesture() {
    // Standalone: lyd til efter første tryk (hvis attributten ikke siger andet)
    if (this.soundTouched) return;
    this.soundTouched = true;
    this.applySound();
  }

  private soundWanted(): boolean {
    if (this.mode !== 'full' || !this.S) return false;
    const attr = this.getAttribute('sound');
    if (attr === 'off') return false;
    if (attr !== 'on') return false; // indlejret: fra som standard
    return this.S.sound && this.soundTouched;
  }
  private applySound() {
    this.sound.setEnabled(this.soundWanted());
    if (this.ui.soundbtn) this.ui.soundbtn.textContent = `${this.t.sound}: ${this.soundWanted() ? this.t.on : this.t.off}`;
  }
  private toggleSound() {
    if (!this.S) return;
    if (this.getAttribute('sound') !== 'on') { this.setAttribute('sound', 'on'); this.S.sound = true; }
    else this.S.sound = !this.S.sound;
    this.persist(); this.applySound();
    this.sound.play('wake');
  }

  /* ---------------- render ---------------- */
  render() {
    const S = this.S; if (!S || !this.renderer) return;
    const now = this.now();
    const asleep = sleepingAt(S, now);
    const look = lookOf(S, now);
    if (!this.busy && !this.dozing) this.renderer.setLook(look);
    const m = moodOf(S, now);
    this.sound.setMood(m === 'great' ? 'great' : m === 'asleep' ? 'asleep' : m === 'low' || m === 'critical' ? 'low' : 'ok', new Date(now).getHours());
    if (this.mode === 'mini') { const sl = this.rewards()?.seal; this.ui.mood.textContent = `${this.t.bond} ${S.bond} · ${this.t.mini.mood[m]}${sl ? ' · ' + sl.numeral : ''}`; return; }
    if (this.mode !== 'full') return;
    this.sr.querySelectorAll<HTMLElement>('.stat').forEach(el => {
      const k = el.dataset.stat as keyof MascotState['stats'], v = Math.round(S.stats[k]);
      (el.querySelector('.fill') as HTMLElement).style.width = v + '%';
      el.querySelector('.bar')!.setAttribute('aria-valuenow', String(v));
      el.classList.toggle('low', v < 25);
    });
    this.ui.bond.textContent = `${this.t.bond} ${S.bond}`;
    this.drawRoom();
    this.ui.coins.textContent = `✦ ${S.coins}`;
    const over = this.ui.over;
    if (S.stage === 'gone' || S.stage === 'dead') {
      over.classList.remove('hidden');
      over.innerHTML = S.stage === 'gone'
        ? `<b>${this.t.gone}</b><span>${this.t.goneSub}</span><span class="tap">${this.t.comeBack}</span>`
        : `<b>${this.t.dead}</b><span>${this.t.deadSub}</span><span class="tap">${this.t.startOver}</span>`;
    } else over.classList.add('hidden');
    this.ui.runbtn.classList.toggle('hidden', S.stage !== 'alive' || asleep || this.cfg.features.quest === 'off');
    this.ui.logbtn.classList.toggle('hidden', S.stage !== 'alive');
    this.ui.playbtn.classList.toggle('hidden', !this.cfg.features.minigames);
    this.ui.night.classList.toggle('on', asleep);
    this.ui.sky.classList.toggle('on', asleep || isNightAt(now));
    (this.ui.medbtn as HTMLButtonElement).disabled = !S.sick;
    this.ui.lightsbtn.classList.toggle('on', asleep);
    this.ui.lightsbtn.setAttribute('aria-pressed', String(asleep));
    // scraps
    const props = this.ui.props;
    props.innerHTML = '';
    S.scraps.forEach((p, i) => {
      const d = document.createElement('button');
      d.type = 'button'; d.className = 'scrap'; d.style.left = p.x + '%'; d.style.bottom = p.y + '%';
      d.innerHTML = SCRAP_SVG; d.setAttribute('aria-label', `SCRAP ${i + 1}`);
      d.addEventListener('click', e => { e.stopPropagation(); this.sweep(i); });
      props.appendChild(d);
    });
  }

  private sendState(force: boolean) {
    if (!this.S) return;
    const now = this.now();
    const d = { stage: this.S.stage, mood: moodOf(this.S, now), needs: needsOf(this.S), bond: this.S.bond };
    const sig = JSON.stringify(d);
    if (!force && sig === this.lastStateSig) return;
    const since = Date.now() - this.lastStateSent;
    if (!force && since < STATE_EVENT_MIN_MS) {
      if (!this.pendingState) this.pendingState = setTimeout(() => { this.pendingState = null; this.sendState(false); }, STATE_EVENT_MIN_MS - since);
      return;
    }
    this.lastStateSig = sig; this.lastStateSent = Date.now();
    this.emit('mascot:state', d);
  }

  private emit<K extends MascotEventName>(name: K, detail: MascotEventMap[K]) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  /* ---------------- kontrakt 1.1: kortet åbner rum ---------------- */
  private async loadRewards() {
    if (this.ladder) return;
    const get = (f: string) => fetch(this.assetBase + 'rewards/' + f).then(r => (r.ok ? r.json() : null)).catch(() => null);
    const [l, r, p, k] = await Promise.all([get('ladder.json'), get('rooms.json'), get('pieces.json'), get('pubkey.json')]);
    this.ladder = l; this.roomsFile = r; this.piecesFile = p; this.pubKey = k?.jwk || null;
  }

  private acctHash(): string | null {
    const id = this.cfg.account.id;
    return id ? 'a' + seedFrom(id).toString(36) : null;
  }

  rewards(): Rewards | null {
    if (!this.S || !this.ladder) return null;
    return resolveRewards(this.S.card, this.ladder, this.cfg.levels);
  }

  private cardDo(a: CardAction, quiet = false) {
    if (!this.S || !this.ladder) return;
    const r = cardApply(this.S.card, a, this.ladder);
    this.S.card = r.card;
    this.roomKey = '';
    if (!quiet) this.handleCard(r.events);
    this.persist();
    if (this.started && this.ui.screen) this.render();
  }

  private async syncEntitlements(e: Entitlements, quiet = false) {
    if (!e || typeof e !== 'object') return;
    const v = await verifyEntitlements(e, this.pubKey);
    if (v === 'bad') { this.emit('mascot:error', { code: 'entitlements_sig' }); return; }
    if (!this.cfg.account.id) return; // gæst: ingen kort
    this.cardDo({ type: 'card.sync', entitlements: e, account: this.acctHash() }, quiet);
    if (!quiet) this.later(400, () => this.maybeCeremony());
  }

  private handleCard(evs: CardEvent[]) {
    for (const e of evs) {
      if (e.type === 'opening_stamp') { this.sound.play('jingle'); this.react('opening_stamp'); }
      if (e.type === 'card_lower') this.react('card_lower');
      if (e.type === 'room_new' || e.type === 'piece_new') this.later(300, () => this.maybeCeremony());
    }
  }

  /** Højst én ceremoni pr. besøg; resten venter i kø (overlever genstart). */
  maybeCeremony() {
    const S = this.S;
    if (!S || this.mode !== 'full' || this.cere || this.ceremonyShown || !this.ladder || !this.ui.device) return;
    if (this.overlay || !this.ui.modal?.classList.contains('hidden')) return;
    const next = S.card.pending[0];
    if (!next) return;
    const t = this.t;
    const rw = this.rewards()!;
    this.ceremonyShown = true;
    const done = (id: string) => () => {
      this.cere = null;
      this.cardDo({ type: 'card.reveal.done', id }, true);
      this.build();
      if (id.startsWith('room:')) this.react('room_new', { busyMs: 2400 });
      else { this.actPose('cheer', 1800); this.react('piece_new'); }
    };
    if (next.startsWith('room:')) {
      const room = next.slice(5);
      const fresh = rw.rooms.filter(r => !S.card.seen.includes('room:' + r) && r !== 'street');
      const list = fresh.map(r => t.card.roomName[r] || r);
      const tier = this.ladder.tiers.find(x => x.room === room);
      list.push(...[...new Set(this.ladder.tiers.filter(x => fresh.includes(x.room)).flatMap(x => x.abilities))].map(a => t.card.ability[a] || a));
      this.sound.play('jingle');
      this.cere = keyTurn(this.ui.device, {
        seal: rw.seal || tier?.seal || null, levelName: S.card.levelName, roomId: room, roomName: t.card.roomName[room] || room,
        list: [...new Set(list)], figure: this.figureStill(), reduced: this.reduced, t, onDone: done(next),
      });
      if (this.ui.live) this.ui.live.textContent = `${t.card.newRoom}: ${t.card.roomName[room] || room}`;
    } else {
      // Alle ventende plader fra samme ordre i én ceremoni.
      const orderRef = next.split(':')[1];
      const ids = S.card.pending.filter(x => x.startsWith(`piece:${orderRef}:`));
      const pieces = S.card.pieces.filter(p => ids.includes(pieceId(p)));
      const plates = pieces.slice(0, 3).map(p => plateHTML(p, ruleFor(p, this.piecesFile), this.assetBase, t));
      this.cere = inlay(this.ui.device, {
        plates, more: Math.max(0, pieces.length - 3), reduced: this.reduced, t,
        onDone: () => { this.cere = null; for (const id of ids) this.cardDo({ type: 'card.reveal.done', id }, true); this.build(); this.actPose('cheer', 1800); this.react('piece_new'); },
      });
      if (this.ui.live) this.ui.live.textContent = t.card.archived;
      void done;
    }
  }

  /** Item-id → kunst til væggen (officielle filer eller typografisk plade). */
  private wallArt = (item: string): { img?: string; text?: string } | null => {
    if (item.startsWith('sticker:')) { const a = STICKER_ART[item.slice(8)]; return a ? { img: `${this.assetBase}graffiti/${a}.png` } : { text: item.slice(8).toUpperCase() }; }
    if (item.startsWith('unlock:')) { const u = this.unlockRules?.items.find(x => x.id === item.slice(7)); return u?.art ? { img: `${this.assetBase}graffiti/${u.art}.png` } : null; }
    if (item.startsWith('piece:')) {
      const p = this.S?.card.pieces.find(x => pieceId(x) === item); if (!p) return null;
      const r = ruleFor(p, this.piecesFile);
      return r.motif ? { img: `${this.assetBase}graffiti/${r.motif}.png` } : { text: (p.number || p.title || p.key).toUpperCase().slice(0, 8) };
    }
    return null;
  };

  private drawRoom() {
    const S = this.S, rw = this.rewards();
    const host = this.ui.room, btn = this.ui.platebtn;
    if (!S || !rw || !host || !this.roomsFile) { if (btn) btn.classList.add('hidden'); return; }
    const room = this.roomsFile.rooms.find(r => r.id === rw.room);
    const now = this.now();
    const night = sleepingAt(S, now) || isNightAt(now);
    const day = new Date(now).toDateString();
    const spinKey = `door:${day}`;
    const spin = rw.room === 'vault' && rw.abilities.has('vault-door') && !S.card.seen.includes(spinKey);
    const drawers = room?.drawers ? room.drawers.cols * room.drawers.rows : 0;
    const patrol = rw.abilities.has('patrol') && rw.room === 'stacks' ? patrolDrawer(now, drawers) : null;
    const curate = host.classList.contains('curate');
    const key = JSON.stringify([rw.room, night, patrol, spin, S.card.wall, rw.wallSlots, curate, this.curateSel, this.langCode, S.card.pieces.length]);
    const name = this.t.card.roomName[rw.room] || rw.room;
    btn.textContent = rw.seal ? `${name} · ${rw.seal.numeral}` : name;
    btn.setAttribute('aria-label', `${this.t.card.rooms}: ${btn.textContent}`);
    btn.classList.toggle('hidden', S.stage !== 'alive' && S.stage !== 'egg');
    this.ui.graffiti?.classList.toggle('hidden', rw.room !== 'street');
    if (key === this.roomKey || !room) return;
    this.roomKey = key;
    host.dataset.room = rw.room;
    host.innerHTML = roomSVG(room, this.roomsFile, {
      night, nightLamp: rw.abilities.has('night-lamp'), patrol, spin, label: name,
      wall: S.card.wall, wallSlots: rw.wallSlots, curate, selected: this.curateSel, art: this.wallArt,
    });
    if (spin) { S.card.seen = S.card.seen.filter(x => !x.startsWith('door:')).concat(spinKey); this.persist(); }
  }

  private openRooms() {
    const S = this.S, rw = this.rewards(); if (!S || !rw) return;
    const t = this.t;
    const wrap = document.createElement('div');
    const rows = [
      ...rw.rooms.map((r, i) => {
        const tier = this.ladder!.tiers.find(x => x.room === r);
        return `<li><button type="button" data-room="${r}" aria-current="${r === rw.room}"><span>${tier ? tier.seal.numeral + ' ' : ''}${t.card.roomName[r] || r}</span><small>${i === 0 ? '' : (rw.ladder.find(l => l.tier.room === r)?.name || '')}</small></button></li>`;
      }),
      ...rw.locked.map(l => `<li><div class="lk"><span>${this.ladder!.tiers.find(x => x.room === l.room)!.seal.numeral} ${t.card.roomName[l.room] || l.room}</span><small>${l.invitationOnly ? t.card.byInvitation : `${t.card.locked}${l.name ? ' · ' + l.name : ''}`}</small></div></li>`),
    ];
    wrap.innerHTML = `<ul class="rlist">${rows.join('')}</ul><div class="row" style="margin-top:10px"><button type="button" class="act" data-x="card">${t.card.theCard}</button><button type="button" class="act" data-x="curate">${t.card.curate}</button></div>`;
    wrap.querySelectorAll<HTMLButtonElement>('[data-room]').forEach(b => b.addEventListener('click', () => { this.cardDo({ type: 'card.room.select', room: b.dataset.room! }, true); this.closeModal(); }));
    wrap.querySelector('[data-x="card"]')!.addEventListener('click', () => this.openCard());
    wrap.querySelector('[data-x="curate"]')!.addEventListener('click', () => this.openCurate());
    this.openModal(t.card.rooms, wrap);
  }

  private openCard() {
    const S = this.S, rw = this.rewards(); if (!S || !rw) return;
    const t = this.t;
    const wrap = document.createElement('div'); wrap.className = 'cardview';
    const guest = !S.card.account;
    const tr = rw.ladder.map(l => `<tr class="${l.open ? 'open' : 'shut'}"><td>${l.tier.seal.numeral}</td><td>${l.name || ''}${l.tier.invitationOnly ? `<br><small>${t.card.byInvitation}</small>` : ''}</td><td>${t.card.roomName[l.tier.room]}<br><small>${l.tier.abilities.map(a => t.card.ability[a] || a).join(' · ')}</small></td></tr>`).join('');
    const kept = !guest && S.card.peakIndex > S.card.levelIndex ? `<div class="note">${t.card.roomsKept(S.card.levelName)}</div>` : '';
    wrap.innerHTML = `${rw.seal ? sealSVG(rw.seal, 88) : ''}<div class="lv">${guest ? t.card.guest : S.card.levelName}</div>${kept}
<table class="ladder"><tr><th>${t.card.level}</th><th></th><th>${t.card.gives}</th></tr>${tr}</table>
<div class="note">${t.card.careNever}</div>${guest ? '' : `<button type="button" class="act" data-x="see" style="width:100%;margin-top:10px">${t.card.seeCard}</button>`}`;
    wrap.querySelector('[data-x="see"]')?.addEventListener('click', () => this.emit('mascot:request-navigate', { to: 'account', ref: 'card' }));
    this.openModal(t.card.theCard, wrap);
  }

  /** Kuratér væggen: tryk på en plads, derefter på et stykke (tryk, ikke træk). Tastatur: Tab + Enter. */
  private openCurate() {
    const S = this.S, rw = this.rewards(); if (!S || !rw) return;
    const t = this.t;
    const items: { id: string; label: string }[] = [
      ...S.stickers.map(id => ({ id: 'sticker:' + id, label: t.stickers[id] || id })),
      ...S.unlocks.filter(id => this.unlockRules?.items.some(u => u.id === id && u.art)).map(id => ({ id: 'unlock:' + id, label: this.unlockRules!.items.find(u => u.id === id)!.label[this.langCode] })),
      ...S.card.pieces.map(p => ({ id: pieceId(p), label: (p.title || p.key).toUpperCase() })),
    ];
    const wrap = document.createElement('div');
    const cell = (item: string | null) => { const a = item ? this.wallArt(item) : null; return a?.img ? `<img src="${a.img}" alt="">` : a?.text || t.card.empty; };
    const paint = () => {
      wrap.innerHTML = `<p>${t.card.pickSlot}</p><div class="slots">${Array.from({ length: rw.wallSlots }, (_, i) => `<button type="button" data-slot="${i}" aria-pressed="${this.curateSel === i}" aria-label="${i + 1}">${cell(S.card.wall[i] || null)}</button>`).join('')}</div>
<div class="picker"><button type="button" data-item="">${t.card.empty}</button>${items.map(it => `<button type="button" data-item="${it.id}" aria-label="${it.label}">${cell(it.id) === t.card.empty ? it.label : cell(it.id)}</button>`).join('')}</div>`;
      wrap.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach(b => b.addEventListener('click', () => { this.curateSel = +b.dataset.slot!; paint(); (wrap.querySelector(`[data-slot="${this.curateSel}"]`) as HTMLElement)?.focus(); }));
      wrap.querySelectorAll<HTMLButtonElement>('[data-item]').forEach(b => b.addEventListener('click', () => {
        if (this.curateSel == null) return;
        this.cardDo({ type: 'card.wall.set', slot: this.curateSel, item: b.dataset.item || null }, true);
        paint();
      }));
    };
    if (this.curateSel == null) this.curateSel = 0;
    paint();
    this.openModal(t.card.curate, wrap);
  }

  /* ---------------- modaler ---------------- */
  private openModal(title: string, body: Node) {
    this.ui.mtitle.textContent = title;
    this.ui.mbody.innerHTML = ''; this.ui.mbody.appendChild(body);
    this.ui.modal.classList.remove('hidden');
    (this.ui.modal.querySelector('button, textarea') as HTMLElement | null)?.focus();
  }
  private closeModal() { this.ui.modal?.classList.add('hidden'); }

  private openFeed() {
    if (this.gate()) return;
    if (this.S!.stage !== 'alive' || sleepingAt(this.S!, this.now())) { this.refusal(apply(this.S!, { type: 'feed', food: 'cookie' }, this.now(), this.rng).events); return; }
    const g = document.createElement('div'); g.className = 'grid3';
    (['cookie', 'ramen', 'snack'] as FoodId[]).forEach(f => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'food'; b.dataset.food = f;
      const [name, sub] = (this.t.foods as any)[f];
      b.innerHTML = `${name}<small>${sub}</small>`;
      b.addEventListener('click', () => { this.closeModal(); this.feed(f); });
      g.appendChild(b);
    });
    this.openModal(this.t.feedTitle, g);
  }

  private openArchive(tab: 'stickers' | 'pieces' | 'stamps' = 'stickers') {
    if (!this.S) return;
    const S = this.S, t = this.t, rw = this.rewards();
    const wrap = document.createElement('div');
    const pressed = new Set<string>();
    for (const p of S.card.pieces) { const r = ruleFor(p, this.piecesFile); if (r.pressed) r.stickers.forEach(x => pressed.add(x)); }
    const tile = (owned: boolean, label: string, art?: string, press = false) =>
      `<div class="sticker${owned ? ' owned' : ''}" style="position:relative">${owned && art ? `<img src="${this.assetBase}graffiti/${art}.png" alt="">` : ''}<span>${label}</span>${press ? `<i class="pressed">${t.card.pressed}</i>` : ''}</div>`;
    const tabs = `<div class="tabs" role="tablist">${(['stickers', 'pieces', 'stamps'] as const).map(k => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === tab}">${t.card.tabs[k]}</button>`).join('')}</div>`;
    let h = tabs;
    if (tab === 'stickers') {
      h += `<div class="stickers">${BOND_STICKERS.map(s => tile(S.stickers.includes(s.id), S.stickers.includes(s.id) ? t.stickers[s.id] : t.bondN(s.bond), STICKER_ART[s.id], pressed.has(s.id))).join('')}</div>`;
      const items = this.unlockRules?.items || [];
      if (items.length) h += `<div class="sec">${t.fromShop}</div><div class="stickers">${items.map(u => tile(S.unlocks.includes(u.id), S.unlocks.includes(u.id) ? u.label[this.langCode] : t.locked, u.art)).join('')}</div>`;
    } else if (tab === 'pieces') {
      if (!rw?.abilities.has('drawers')) h += `<p>${t.card.noDrawers}</p>`;
      else {
        const room = this.roomsFile?.rooms.find(r => r.id === rw.room);
        const n = Math.max(S.card.pieces.length, room?.drawers ? room.drawers.cols * room.drawers.rows : 6, 6);
        h += `<div class="drawers">${Array.from({ length: n }, (_, i) => { const p = S.card.pieces[i]; return p ? `<button type="button" data-piece="${i}" aria-label="${(p.title || p.key).toUpperCase()}"><i></i>${p.number ? p.number.toUpperCase() : String(i + 1).padStart(3, '0')}</button>` : `<button type="button" class="empty" disabled aria-label="${t.card.empty}"><i></i></button>`; }).join('')}</div>`;
        if (!S.card.pieces.length) h += `<p style="margin-top:8px">${t.card.noPieces}</p>`;
        h += `<div data-ui2="platebox" style="margin-top:10px"></div>`;
      }
    } else {
      h += S.card.openings.length ? `<div class="stamps">${S.card.openings.map(o => `<span>${t.card.opening} · ${fmtDate(o.at)}</span>`).join('')}</div>` : `<p>${t.card.noStamps}</p>`;
    }
    wrap.innerHTML = h;
    wrap.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach(b => b.addEventListener('click', () => this.openArchive(b.dataset.tab as any)));
    wrap.querySelectorAll<HTMLButtonElement>('[data-piece]').forEach(b => b.addEventListener('click', () => {
      const p = S.card.pieces[+b.dataset.piece!];
      (wrap.querySelector('[data-ui2="platebox"]') as HTMLElement).innerHTML = plateHTML(p, ruleFor(p, this.piecesFile), this.assetBase, t, true);
    }));
    this.openModal(t.archiveTitle, wrap);
    (wrap.querySelector(`[data-tab="${tab}"]`) as HTMLElement)?.focus();
  }

  private openSave() {
    if (!this.S) return;
    const t = this.t;
    const wrap = document.createElement('div');
    wrap.innerHTML = `<p>${t.saveHelp}</p><textarea aria-label="${t.save}" spellcheck="false"></textarea><div class="row"><button type="button" class="act" data-x="copy">${t.copy}</button><button type="button" class="act" data-x="load">${t.load}</button></div>`;
    const ta = wrap.querySelector('textarea')!;
    ta.value = encodeSave(this.S);
    wrap.querySelector('[data-x="copy"]')!.addEventListener('click', () => { ta.select(); navigator.clipboard?.writeText(ta.value).catch(() => {}); });
    wrap.querySelector('[data-x="load"]')!.addEventListener('click', () => {
      const s = decodeSave(ta.value, this.now());
      if (!s) { this.sound.play('sad'); ta.value = t.invalid; return; }
      // Kortet (rum, plader) følger aldrig med en gem-kode; kontoens eget kort bevares.
      s.card = this.S!.card;
      this.S = catchUp(s, this.now(), this.rng).state;
      this.persist(); this.closeModal(); this.render(); this.sound.play('jingle');
      this.say(t.welcome, ['heart']);
    });
    this.openModal(t.save, wrap);
  }

  private async openLog() {
    if (!this.S || this.overlay) return;
    const t = this.t;
    const wrap = document.createElement('div');
    wrap.innerHTML = `<img class="logimg" alt="${t.log.title}"><div class="row"><button type="button" class="act" data-x="save">${t.log.save}</button><button type="button" class="act" data-x="share">${t.log.share}</button></div>`;
    this.openModal(t.log.title, wrap);
    const intent = await this.brain.moment('log', ctxFor(this.S, this.now(), this.langCode, { n: this.S.mem.counts.fed }), summarize(this.S, this.now(), 0, this.lastHost));
    const d = new Date(this.now());
    const canvas = await renderLog({
      brand: t.brand, title: t.log.title,
      date: `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`,
      dayLabel: `${t.log.day} ${Math.floor((this.now() - this.S.born) / (24 * HOUR)) + 1}`, bond: `${t.bond} ${this.S.bond}`,
      line: intent.bubble?.text || '…', figure: this.figureStill(),
      seal: this.rewards()?.seal || null,
      layout: this.rewards()?.abilities.has('log-inverted') ? 'inverted' : this.rewards()?.abilities.has('log-edition') ? 'edition' : 'standard',
    });
    const url = canvas.toDataURL('image/png');
    (wrap.querySelector('img') as HTMLImageElement).src = url;
    const name = `sense-archives-log-${d.toISOString().slice(0, 10)}.png`;
    wrap.querySelector('[data-x="save"]')!.addEventListener('click', () => { const a = document.createElement('a'); a.href = url; a.download = name; a.click(); });
    const share = wrap.querySelector('[data-x="share"]') as HTMLButtonElement;
    share.addEventListener('click', async () => {
      try {
        const blob = await (await fetch(url)).blob();
        const file = new File([blob], name, { type: 'image/png' });
        if ((navigator as any).canShare?.({ files: [file] })) await navigator.share({ files: [file], title: t.log.title });
        else { const a = document.createElement('a'); a.href = url; a.download = name; a.click(); }
      } catch { /* annulleret */ }
    });
  }

}

export function define(tag = 'sa-mascot') {
  if (typeof customElements !== 'undefined' && !customElements.get(tag)) customElements.define(tag, SaMascotElement);
}
