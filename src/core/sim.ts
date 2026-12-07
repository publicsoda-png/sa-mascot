import { DECAY, HOUR, LOOK, NIGHT_FROM, NIGHT_SLEEP_MS, NIGHT_TO, SCRAPS, SICK, SIM_STEP_MS } from './rules';
import type { Rng } from './rng';
import { clone, type MascotState } from './state';
import type { CoreEvent } from './events';

export function isNightAt(t: number): boolean {
  const h = new Date(t).getHours();
  return h >= NIGHT_FROM || h < NIGHT_TO;
}

/** Starten af den nat, t ligger i (game.js:139-143). */
export function nightStartAt(t: number): number {
  const d = new Date(t);
  if (d.getHours() >= NIGHT_FROM) { d.setHours(NIGHT_FROM, 0, 0, 0); return d.getTime(); }
  d.setDate(d.getDate() - 1); d.setHours(NIGHT_FROM, 0, 0, 0); return d.getTime();
}

/** Næste morgen kl. 08 efter t. */
export function nextMorning(t: number): number {
  const end = new Date(t);
  if (end.getHours() >= NIGHT_FROM) end.setDate(end.getDate() + 1);
  end.setHours(NIGHT_TO, 0, 0, 0);
  return end.getTime();
}

export function sleepingAt(s: MascotState, t: number): boolean {
  return !!s.sleepStart && t >= s.sleepStart && t < s.sleepStart + s.sleepDur;
}

/** Automatisk nattesøvn (game.js:145-150). Muterer s. */
export function maybeAutoSleep(s: MascotState, t: number): boolean {
  if (s.stage !== 'alive' || sleepingAt(s, t) || !isNightAt(t)) return false;
  if (s.awakeUntil && t < s.awakeUntil) return false;
  if (s.sleepStart && s.sleepStart >= nightStartAt(t)) return false;
  s.sleepStart = t; s.sleepDur = NIGHT_SLEEP_MS;
  return true;
}

/**
 * Ét skridt af henfald (game.js:154-178). Muterer s og skubber hændelser.
 * Tilfældighed (sygdom, scrap-placering) kommer fra rng i samme rækkefølge som i den gamle kode.
 */
export function stepStats(s: MascotState, ms: number, t: number, rng: Rng, ev?: CoreEvent[]): void {
  const h = ms / HOUR, st = s.stats;
  const wasAsleep = sleepingAt(s, t - 1);
  if (maybeAutoSleep(s, t)) ev?.push({ type: 'slept', at: t, auto: true });
  const asleep = sleepingAt(s, t);
  if (wasAsleep && !asleep && s.stage === 'alive') ev?.push({ type: 'woke', at: t });
  const chill = t < (s.chillUntil || 0);
  st.hunger = Math.max(0, st.hunger - (asleep ? DECAY.hunger.asleep : chill ? DECAY.hunger.chill : DECAY.hunger.awake) * h);
  st.mood = Math.max(0, st.mood - (asleep ? DECAY.mood.asleep : chill ? DECAY.mood.chill : DECAY.mood.awake) * h);
  st.hygiene = Math.max(0, st.hygiene - (asleep ? DECAY.hygiene.asleep : DECAY.hygiene.awake + s.scraps.length * DECAY.hygiene.perScrap) * h);
  st.energy = asleep ? Math.min(100, st.energy + DECAY.energy.asleepGain * h) : Math.max(0, st.energy - DECAY.energy.awake * h);
  if (!s.sick && (st.hygiene < SICK.hygieneBelow || st.hunger <= SICK.hungerAtMost)) {
    if (rng() < SICK.chancePerHourFactor * h) { s.sick = true; ev?.push({ type: 'sick', at: t }); }
  }
  if (s.sick || st.hunger <= 0 || st.energy <= 0) {
    st.health = Math.max(0, st.health - SICK.healthLossPerHour * h);
  } else if (st.hunger > SICK.thriveAbove && st.mood > SICK.thriveAbove && st.hygiene > SICK.thriveAbove) {
    st.health = Math.min(100, st.health + SICK.healthGainPerHour * h);
  }
  if (st.health <= 0 && s.stage === 'alive') { s.stage = 'dead'; s.diedAt = t; ev?.push({ type: 'died', at: t }); return; }
  if (!asleep && s.stage === 'alive') {
    const low = st.hunger < LOOK.low || st.hygiene < LOOK.low || st.mood < LOOK.low || st.energy < LOOK.low;
    if (low) s.mem.counts.neglectedHours += h;
  }
  if (!asleep && t - s.lastPoop > SCRAPS.everyMs && st.hunger > SCRAPS.hungerAbove) {
    s.lastPoop = t;
    if (s.scraps.length < SCRAPS.max) {
      s.scraps.push({ x: 12 + rng() * 66, y: 4 + rng() * 14 });
      ev?.push({ type: 'scrap', at: t });
    }
  }
}

/**
 * Ren funktion: kør simuleringen dtMs frem fra nowMs - dtMs.
 * Bruges også til at indhente fravær. Returnerer ny tilstand + hændelser.
 */
export function step(state: MascotState, dtMs: number, nowMs: number, rng: Rng): { state: MascotState; events: CoreEvent[] } {
  const s = clone(state);
  const events: CoreEvent[] = [];
  if (s.stage !== 'alive' && s.stage !== 'egg') { s.lastSeen = nowMs; return { state: s, events }; }
  let t = nowMs - dtMs;
  const neglectBefore = s.mem.counts.neglectedHours;
  while (t < nowMs) {
    const d = Math.min(SIM_STEP_MS, nowMs - t);
    stepStats(s, d, t, rng, events); // også ægget henfalder, som i game.js
    t += d;
    if ((s.stage as string) === 'dead') break;
  }
  const neglected = s.mem.counts.neglectedHours - neglectBefore;
  if (neglected >= 1) events.push({ type: 'neglected_hours', at: nowMs, hours: Math.round(neglected) });
  s.lastSeen = nowMs;
  return { state: s, events };
}

/** Indhent tiden siden lastSeen. */
export function catchUp(state: MascotState, nowMs: number, rng: Rng) {
  const dt = Math.max(0, nowMs - state.lastSeen);
  return step(state, dt, nowMs, rng);
}
