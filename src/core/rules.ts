/**
 * Spilleregler porteret tal for tal fra den gamle game.js (mummy-tamagotchi, godkendt 08-08).
 * Linjehenvisninger: se docs/REGLER-PORT.md.
 */
export const HOUR = 3_600_000;
export const MINUTE = 60_000;

/** Offline-simulering i 5-minutters skridt (game.js:181). */
export const SIM_STEP_MS = 5 * MINUTE;

/** Nat 22–08 (game.js:103). */
export const NIGHT_FROM = 22;
export const NIGHT_TO = 8;

/** Søvnsessioner (game.js:149, 384). */
export const NIGHT_SLEEP_MS = 9 * HOUR;
export const NAP_MS = 5 * HOUR;

/** Henfald pr. time (game.js:159-162). */
export const DECAY = {
  hunger: { awake: 9, asleep: 2.5, chill: 12 },
  mood: { awake: 5, asleep: 1, chill: 2 },
  hygiene: { awake: 3, asleep: 1, perScrap: 2.5 },
  energy: { awake: 5, asleepGain: 16 },
} as const;

/** Sygdom og helbred (game.js:164-171). */
export const SICK = {
  hygieneBelow: 30,
  hungerAtMost: 5,
  /** Chance pr. skridt = 0.12 * timer * 10 (game.js:165). */
  chancePerHourFactor: 0.12 * 10,
  healthLossPerHour: 12,
  healthGainPerHour: 4,
  thriveAbove: 50,
} as const;

/** Scraps: hver 4. vågne time, når hunger > 20, højst 4 (game.js:174-176). */
export const SCRAPS = { everyMs: 4 * HOUR, hungerAbove: 20, max: 4, sweepHygiene: 6, sweepXp: 2 } as const;

/** Søvnkrav (game.js:379-381). */
export const SLEEP_REQ = { hunger: 45, hygiene: 35, mood: 35 } as const;

/** XP: behov = bond * 40 (game.js:300). I brugertekst hedder det BOND. */
export const XP_PER_BOND = 40;
export const BOND_MAX = 10;
export const XP = { feed: 6, clean: 5, meds: 8, hatch: 1, gameBase: 4, gameMaxBonus: 12, chill: 6 } as const;

/** Mad-tabellen (game.js:87-91). "MUNCHIES" hedder nu "SNACKS" (plan §6). */
export const FOODS = [
  { id: 'cookie', hunger: 30, mood: 5, energy: 0, hygiene: 0 },
  { id: 'ramen', hunger: 45, mood: 8, energy: 0, hygiene: -5 },
  { id: 'snack', hunger: 15, mood: 15, energy: 5, hygiene: 0 },
] as const;
export type FoodId = (typeof FOODS)[number]['id'];
export const NOT_HUNGRY_ABOVE = 95;

/** Rengøring (game.js:354-356). */
export const CLEAN = { freshAbove: 90, gain: 35 } as const;
/** Medicin (game.js:391). */
export const MEDS = { health: 25 } as const;
/** Minispil (game.js:437-440). */
export const GAME = { moodBase: 8, moodPerPoint: 2, moodMax: 35, energyCost: 10, minEnergy: 15 } as const;
/** Poke-vrede: mere end 4 tryk inden for 8 s (game.js:877-881). */
export const POKE = { windowMs: 8000, max: 4, moodLoss: 3 } as const;
/** Klæk: 3 tryk (game.js:795). */
export const HATCH_TAPS = 3;

/** CHILL MODE efter SUPPLY RUN: samme tal som RE-UP (game.js:717-720). */
export const CHILL = { durationMs: 4 * HOUR, mood: 35 } as const;
export const SUPPLY = { archive: 5, kiosk: 10 } as const;

/** Stickers fra BOND (game.js:92-101). */
export const BOND_STICKERS = [
  { bond: 2, id: 'cowboy' },
  { bond: 3, id: 'spray' },
  { bond: 4, id: 'real' },
  { bond: 5, id: 'flag' },
  { bond: 6, id: 'vitruv' },
  { bond: 7, id: 'sa' },
  { bond: 8, id: '1312' },
  { bond: 10, id: 'king' },
] as const;

/** Tærskler for udseende (game.js:204-217). */
export const LOOK = { low: 25, bored: 45, happyMood: 85, happyHunger: 60 } as const;

export const STAT_KEYS = ['hunger', 'energy', 'mood', 'hygiene', 'health'] as const;
export type StatKey = (typeof STAT_KEYS)[number];
