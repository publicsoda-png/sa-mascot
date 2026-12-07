import { HOUR, type StatKey } from './rules';
import { freshCard, type CardState } from '../rewards/types';
import { migrateCard } from '../rewards/card';

export type Stage = 'egg' | 'alive' | 'dead' | 'gone';

export interface Scrap { x: number; y: number }

export interface MascotMemory {
  /** Tællere. */
  counts: { fed: number; played: number; cleaned: number; slept: number; runs: number; neglectedHours: number; pokes: number };
  bestScore: number;
  /** Antal gange hver mad er givet. */
  foods: Record<string, number>;
  /** Hvornår på døgnet brugeren kommer (24 spande). */
  hours: number[];
  /** Seneste 20 hændelser: [type, tidspunkt]. */
  recent: [string, number][];
  /** Op til 12 minder fra hjernen (nøgle → værdi, højst 80 tegn). */
  notes: Record<string, string>;
  lastOpenDay: string | null;
}

export interface MascotState {
  v: 2;
  stage: Stage;
  born: number;
  lastSeen: number;
  stats: Record<StatKey, number>;
  sick: boolean;
  scraps: Scrap[];
  bond: number;
  xp: number;
  coins: number;
  /** SUPPLY RUN-indkøb (sikker quest). */
  stash: { archive: boolean; kiosk: boolean };
  chillUntil: number;
  sleepStart: number | null;
  sleepDur: number;
  awakeUntil: number;
  /** Stickers fra BOND. */
  stickers: string[];
  /** Låst op af værten (køb/level/drop). Overlever runaway. */
  unlocks: string[];
  lastPoop: number;
  eggTaps: number;
  diedAt?: number;
  pokes: number[];
  /** Milepæle der allerede er sendt til værten. */
  milestones: string[];
  careDays: string[];
  mem: MascotMemory;
  sound: boolean;
  /** Kontrakt 1.1: kortet fra værten (rum, plader, stempler). Overlever runaway og nyt æg. */
  card: CardState;
}

export function freshMemory(): MascotMemory {
  return {
    counts: { fed: 0, played: 0, cleaned: 0, slept: 0, runs: 0, neglectedHours: 0, pokes: 0 },
    bestScore: 0, foods: {}, hours: new Array(24).fill(0), recent: [], notes: {}, lastOpenDay: null,
  };
}

export function freshState(now: number): MascotState {
  return {
    v: 2, stage: 'egg', born: now, lastSeen: now,
    stats: { hunger: 80, energy: 80, mood: 80, hygiene: 80, health: 100 },
    sick: false, scraps: [], bond: 1, xp: 0, coins: 0,
    stash: { archive: false, kiosk: false }, chillUntil: 0,
    sleepStart: null, sleepDur: 0, awakeUntil: 0,
    stickers: [], unlocks: [], lastPoop: now, eggTaps: 0, pokes: [],
    milestones: [], careDays: [], mem: freshMemory(), sound: true, card: freshCard(),
  };
}

export function clone<T>(v: T): T { return structuredClone(v); }

/** Gammel gemmenøgle fra den første app (ikke synlig for brugeren). */
export const LEGACY_KEY = 'sa_mummy_v1';
export const STATE_KEY = 'sa_mascot_v2';

/**
 * Migrering fra v1 (`sa_mummy_v1`, game.js:111-131) til v2.
 * Ukendte/manglende felter får standardværdier. Klassisk stash (paper/bud) oversættes ikke til noget af værdi.
 */
export function migrate(raw: unknown, now: number): MascotState | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, any>;
  if (!o.stats || typeof o.stats !== 'object') return null;
  const base = freshState(typeof o.born === 'number' ? o.born : now);
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const clamp = (v: number) => Math.max(0, Math.min(100, v));
  const s: MascotState = {
    ...base,
    stage: (['egg', 'alive', 'dead', 'gone'] as const).includes(o.stage) ? o.stage : 'egg',
    lastSeen: num(o.lastSeen, now),
    stats: {
      hunger: clamp(num(o.stats.hunger, 80)), energy: clamp(num(o.stats.energy, 80)), mood: clamp(num(o.stats.mood, 80)),
      hygiene: clamp(num(o.stats.hygiene, 80)), health: clamp(num(o.stats.health, 100)),
    },
    sick: !!o.sick,
    scraps: Array.isArray(o.scraps) ? o.scraps.slice(0, 4).map((p: any) => ({ x: num(p?.x, 40), y: num(p?.y, 8) })) : [],
    bond: Math.max(1, Math.round(num(o.v === 2 ? o.bond : o.level, 1))),
    xp: Math.max(0, num(o.xp, 0)),
    coins: Math.max(0, Math.floor(num(o.coins, 0))),
    chillUntil: num(o.chillUntil, 0),
    sleepStart: typeof o.sleepStart === 'number' ? o.sleepStart : null,
    sleepDur: num(o.sleepDur, 0),
    awakeUntil: num(o.awakeUntil, 0),
    stickers: Array.isArray(o.stickers) ? o.stickers.filter((x: unknown) => typeof x === 'string') : [],
    lastPoop: num(o.lastPoop, now),
    eggTaps: num(o.eggTaps, 0),
    sound: o.sound !== false,
  };
  if (o.v === 2) {
    s.stash = { archive: !!o.stash?.archive, kiosk: !!o.stash?.kiosk };
    s.unlocks = Array.isArray(o.unlocks) ? o.unlocks.filter((x: unknown) => typeof x === 'string') : [];
    s.milestones = Array.isArray(o.milestones) ? o.milestones : [];
    s.careDays = Array.isArray(o.careDays) ? o.careDays : [];
    s.mem = { ...freshMemory(), ...(o.mem || {}) };
    if (typeof o.diedAt === 'number') s.diedAt = o.diedAt;
    s.card = migrateCard(o.card);
  } else if (typeof o.diedAt === 'number') s.diedAt = o.diedAt;
  // Sikring: en søvnsession der er urimeligt lang afkortes.
  if (s.sleepDur > 9 * HOUR) s.sleepDur = 9 * HOUR;
  return s;
}

/** Gem-kode (samme format som den gamle: base64 af UTF-8-JSON). */
export function encodeSave(s: MascotState): string {
  const json = JSON.stringify(s);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach(b => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

export function decodeSave(code: string, now: number): MascotState | null {
  try {
    const bin = atob(code.trim());
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    return migrate(JSON.parse(new TextDecoder().decode(bytes)), now);
  } catch {
    return null;
  }
}
