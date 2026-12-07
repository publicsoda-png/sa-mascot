import { LOOK } from './rules';
import { sleepingAt } from './sim';
import type { MascotState } from './state';

/** Tilstande begge renderere skal kunne vise. */
export type Look =
  | 'egg' | 'gone' | 'dead' | 'sleep' | 'critical' | 'sick' | 'hungry' | 'sleepy' | 'dirty'
  | 'sad' | 'bored' | 'happy' | 'idle' | 'chill';

/** Port af currentSprite (game.js:204-218). */
export function lookOf(s: MascotState, now: number): Look {
  const st = s.stats;
  if (s.stage === 'gone') return 'gone';
  if (s.stage === 'dead') return 'dead';
  if (s.stage === 'egg') return 'egg';
  if (sleepingAt(s, now)) return 'sleep';
  if (st.health < LOOK.low) return 'critical';
  if (s.sick) return 'sick';
  if (st.hunger < LOOK.low) return 'hungry';
  if (st.energy < LOOK.low) return 'sleepy';
  if (st.hygiene < LOOK.low) return 'dirty';
  if (st.mood < LOOK.low) return 'sad';
  if (st.mood < LOOK.bored) return 'bored';
  if (st.mood > LOOK.happyMood && st.hunger > LOOK.happyHunger) return 'happy';
  if (now < s.chillUntil) return 'chill';
  return 'idle';
}

export type Need = 'food' | 'clean' | 'sleep' | 'meds' | 'play';

export function needsOf(s: MascotState): Need[] {
  if (s.stage !== 'alive') return [];
  const n: Need[] = [], st = s.stats;
  if (st.hunger < LOOK.low) n.push('food');
  if (st.hygiene < LOOK.low || s.scraps.length >= 3) n.push('clean');
  if (st.energy < LOOK.low) n.push('sleep');
  if (s.sick) n.push('meds');
  if (st.mood < LOOK.low) n.push('play');
  return n;
}

export type MoodWord = 'great' | 'ok' | 'low' | 'critical' | 'asleep' | 'egg' | 'gone';

export function moodOf(s: MascotState, now: number): MoodWord {
  if (s.stage === 'egg') return 'egg';
  if (s.stage !== 'alive') return 'gone';
  if (sleepingAt(s, now)) return 'asleep';
  const st = s.stats;
  if (st.health < LOOK.low) return 'critical';
  const avg = (st.hunger + st.mood + st.hygiene + st.energy) / 4;
  if (avg > 70 && !s.sick) return 'great';
  if (avg > 40) return 'ok';
  return 'low';
}

/** Udtryks-parametre (-1…1) afledt af tilstand. Bruges af begge renderere. */
export function expressionOf(look: Look): { lid: number; tilt: number; arousal: number; valence: number; gazeY: number } {
  switch (look) {
    case 'happy': return { lid: 0, tilt: 0.15, arousal: 0.6, valence: 1, gazeY: -0.3 };
    case 'chill': return { lid: 0.45, tilt: 0.2, arousal: -0.4, valence: 0.6, gazeY: 0.1 };
    case 'sleepy': return { lid: 0.6, tilt: 0.3, arousal: -0.8, valence: -0.1, gazeY: 0.4 };
    case 'sleep': return { lid: 1, tilt: 0.35, arousal: -1, valence: 0, gazeY: 0.5 };
    case 'hungry': return { lid: 0.1, tilt: -0.1, arousal: 0.3, valence: -0.5, gazeY: 0.6 };
    case 'sad': return { lid: 0.35, tilt: -0.25, arousal: -0.5, valence: -0.8, gazeY: 0.7 };
    case 'bored': return { lid: 0.4, tilt: 0.1, arousal: -0.3, valence: -0.2, gazeY: 0 };
    case 'dirty': return { lid: 0.2, tilt: -0.15, arousal: 0, valence: -0.4, gazeY: 0.5 };
    case 'sick': case 'critical': return { lid: 0.5, tilt: -0.3, arousal: -0.7, valence: -0.7, gazeY: 0.5 };
    default: return { lid: 0, tilt: 0, arousal: 0, valence: 0, gazeY: 0 };
  }
}
