import { HOUR } from '../core/rules';
import type { MascotState } from '../core/state';
import { moodOf, needsOf } from '../core/view';
import { timeOfDay, type Ctx } from './bank';
import type { BrainSummary } from './brain';
import { TEXT } from '../ui/text';

const DAY = 24 * HOUR;

export function favFood(s: MascotState): string | null {
  const e = Object.entries(s.mem.foods).sort((a, b) => b[1] - a[1])[0];
  return e && e[1] >= 3 ? e[0] : null;
}

export function ctxFor(s: MascotState, now: number, lang: 'en' | 'da', extra: Partial<Ctx['vars']> = {}): Ctx {
  const m = moodOf(s, now);
  const fav = favFood(s);
  const foods = TEXT[lang].foods as Record<string, string[]>;
  return {
    hour: new Date(now).getHours(),
    bond: s.bond,
    mood: m === 'great' ? 'great' : m === 'ok' ? 'ok' : m === 'low' || m === 'critical' ? 'low' : undefined,
    vars: {
      d: Math.max(1, Math.floor((now - s.born) / DAY) + 1),
      bond: s.bond,
      n: s.mem.counts.fed,
      score: s.mem.bestScore,
      ...(fav ? { food: foods[fav]?.[0] } : {}),
      ...extra,
    },
  };
}

/** Resumé til proxyen: ingen konto-id, navn, e-mail eller ordreindhold (plan §4.3). */
export function summarize(s: MascotState, now: number, awayMs: number, host: { levelName?: string; lastPurchaseCategory?: string } = {}): BrainSummary {
  const out: BrainSummary = {
    stage: s.stage, mood: moodOf(s, now), needs: needsOf(s), bond: s.bond, hourBucket: timeOfDay(new Date(now).getHours()),
    daysAlive: Math.floor((now - s.born) / DAY), awayHours: Math.round(awayMs / HOUR),
    counts: { ...s.mem.counts, neglectedHours: Math.round(s.mem.counts.neglectedHours) }, favFood: favFood(s), bestScore: s.mem.bestScore,
    notes: { ...s.mem.notes },
  };
  if (host.levelName) out.levelName = host.levelName.slice(0, 24);
  if (host.lastPurchaseCategory) out.lastPurchaseCategory = host.lastPurchaseCategory.slice(0, 24);
  return out;
}

/** Gem et minde fra hjernen (højst 12). */
export function rememberNote(s: MascotState, key: string, value: string) {
  s.mem.notes[key] = value.slice(0, 80);
  const keys = Object.keys(s.mem.notes);
  if (keys.length > 12) delete s.mem.notes[keys[0]];
}

/** Hvilken hilsen passer ved åbning (første gang i dag / efter fravær)? */
export function openingSituation(s: MascotState, now: number, awayMs: number, neglectedHours: number): string | null {
  if (s.stage === 'egg') return 'egg';
  if (s.stage !== 'alive') return null;
  const today = new Date(now).toDateString();
  const first = s.mem.lastOpenDay !== today;
  if (neglectedHours >= 6) return 'return_neglect';
  if (awayMs >= DAY) return 'return_long';
  if (first) return 'greet_' + timeOfDay(new Date(now).getHours());
  if (awayMs >= HOUR) return 'return_short';
  return null;
}
