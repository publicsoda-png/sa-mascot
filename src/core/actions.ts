import {
  BOND_MAX, BOND_STICKERS, CHILL, CLEAN, FOODS, GAME, HATCH_TAPS, MEDS, NAP_MS, NIGHT_SLEEP_MS, NOT_HUNGRY_ABOVE,
  POKE, SCRAPS, SLEEP_REQ, SUPPLY, XP, XP_PER_BOND, type FoodId,
} from './rules';
import type { Rng } from './rng';
import { clone, freshState, type MascotState } from './state';
import { isNightAt, nextMorning, sleepingAt, maybeAutoSleep } from './sim';
import type { CoreEvent } from './events';

export type Action =
  | { type: 'egg_tap' }
  | { type: 'feed'; food: FoodId }
  | { type: 'sweep'; index: number }
  | { type: 'clean' }
  | { type: 'lights' }
  | { type: 'meds' }
  | { type: 'poke' }
  | { type: 'game_check' }
  | { type: 'game_finish'; game: string; score: number; quit?: boolean }
  | { type: 'supply_buy'; stop: 'archive' | 'kiosk' }
  | { type: 'supply_home' }
  | { type: 'die_runaway' }
  | { type: 'revive' }
  | { type: 'unlock'; ids: string[]; source: 'level' | 'order' | 'drop' | 'gift' }
  | { type: 'sound'; on: boolean };

export interface ApplyResult { state: MascotState; events: CoreEvent[] }

const clamp = (v: number) => Math.max(0, Math.min(100, v));
const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

function gainXP(s: MascotState, n: number, at: number, ev: CoreEvent[]) {
  s.xp += n;
  const need = s.bond * XP_PER_BOND;
  if (s.xp >= need && s.bond < BOND_MAX) {
    s.xp -= need; s.bond++;
    ev.push({ type: 'leveled', at, bond: s.bond });
    for (const st of BOND_STICKERS) {
      if (st.bond === s.bond && !s.stickers.includes(st.id)) {
        s.stickers.push(st.id);
        ev.push({ type: 'sticker_unlocked', at, id: st.id, source: 'bond' });
      }
    }
    milestone(s, `bond_${s.bond}`, at, ev, s.bond === 5 || s.bond === 10);
  }
}

function milestone(s: MascotState, id: string, at: number, ev: CoreEvent[], cond = true) {
  if (!cond || s.milestones.includes(id)) return;
  s.milestones.push(id);
  ev.push({ type: 'milestone', at, id });
}

function care(s: MascotState, at: number, ev: CoreEvent[]) {
  const k = dayKey(at);
  if (!s.careDays.includes(k)) { s.careDays.push(k); if (s.careDays.length > 60) s.careDays.shift(); }
  milestone(s, 'care_7_days', at, ev, s.careDays.length >= 7);
}

function remember(s: MascotState, type: string, at: number) {
  s.mem.recent.push([type, at]);
  if (s.mem.recent.length > 20) s.mem.recent.shift();
}

/** Er figuren i stand til at modtage pleje? (game.js:395-401, uden "busy" som er UI). */
function guard(s: MascotState, now: number, ev: CoreEvent[]): boolean {
  if (s.stage === 'dead' || s.stage === 'gone') { ev.push({ type: 'refused', at: now, reason: 'gone' }); return true; }
  if (s.stage === 'egg') { ev.push({ type: 'refused', at: now, reason: 'egg' }); return true; }
  maybeAutoSleep(s, now);
  if (sleepingAt(s, now)) { ev.push({ type: 'refused', at: now, reason: 'sleeping' }); return true; }
  return false;
}

/** Ren funktion: anvend en handling. Uret og tilfældigheden gives udefra. */
export function apply(state: MascotState, action: Action, now: number, rng: Rng): ApplyResult {
  const s = clone(state);
  const ev: CoreEvent[] = [];
  const st = s.stats;
  switch (action.type) {
    case 'egg_tap': {
      if (s.stage !== 'egg') break;
      s.eggTaps++;
      ev.push({ type: 'egg_tap', at: now, taps: s.eggTaps });
      if (s.eggTaps >= HATCH_TAPS) {
        s.stage = 'alive';
        ev.push({ type: 'hatched', at: now });
        gainXP(s, XP.hatch, now, ev);
      }
      break;
    }
    case 'feed': {
      if (guard(s, now, ev)) break;
      const f = FOODS.find(x => x.id === action.food);
      if (!f) break;
      if (st.hunger > NOT_HUNGRY_ABOVE) { ev.push({ type: 'refused', at: now, reason: 'not_hungry' }); break; }
      st.hunger = clamp(st.hunger + f.hunger); st.mood = clamp(st.mood + f.mood);
      st.energy = clamp(st.energy + f.energy); st.hygiene = clamp(st.hygiene + f.hygiene);
      s.mem.counts.fed++; s.mem.foods[f.id] = (s.mem.foods[f.id] || 0) + 1;
      ev.push({ type: 'fed', at: now, food: f.id });
      gainXP(s, XP.feed, now, ev); care(s, now, ev);
      break;
    }
    case 'sweep': {
      if (s.stage !== 'alive' || !s.scraps[action.index]) break;
      s.scraps.splice(action.index, 1);
      st.hygiene = clamp(st.hygiene + SCRAPS.sweepHygiene);
      ev.push({ type: 'swept', at: now });
      gainXP(s, SCRAPS.sweepXp, now, ev);
      break;
    }
    case 'clean': {
      if (guard(s, now, ev)) break;
      if (!s.scraps.length && st.hygiene > CLEAN.freshAbove) { ev.push({ type: 'refused', at: now, reason: 'already_fresh' }); break; }
      s.scraps = []; st.hygiene = clamp(st.hygiene + CLEAN.gain);
      s.mem.counts.cleaned++;
      ev.push({ type: 'cleaned', at: now });
      gainXP(s, XP.clean, now, ev); care(s, now, ev);
      break;
    }
    case 'lights': {
      if (s.stage !== 'alive') break;
      maybeAutoSleep(s, now);
      if (sleepingAt(s, now)) {
        s.sleepStart = null; s.sleepDur = 0;
        if (isNightAt(now)) s.awakeUntil = nextMorning(now);
        ev.push({ type: 'woke', at: now, byUser: true });
      } else {
        if (st.hunger < SLEEP_REQ.hunger) { ev.push({ type: 'refused', at: now, reason: 'too_hungry_to_sleep' }); break; }
        if (st.hygiene < SLEEP_REQ.hygiene) { ev.push({ type: 'refused', at: now, reason: 'too_dirty_to_sleep' }); break; }
        if (st.mood < SLEEP_REQ.mood) { ev.push({ type: 'refused', at: now, reason: 'too_upset_to_sleep' }); break; }
        s.awakeUntil = 0; s.sleepStart = now;
        s.sleepDur = isNightAt(now) ? NIGHT_SLEEP_MS : NAP_MS;
        s.mem.counts.slept++;
        ev.push({ type: 'slept', at: now });
      }
      break;
    }
    case 'meds': {
      if (s.stage !== 'alive') break;
      if (!s.sick) { ev.push({ type: 'refused', at: now, reason: 'not_sick' }); break; }
      s.sick = false; st.health = clamp(st.health + MEDS.health);
      ev.push({ type: 'cured', at: now });
      gainXP(s, XP.meds, now, ev); care(s, now, ev);
      break;
    }
    case 'poke': {
      if (s.stage !== 'alive' || sleepingAt(s, now)) break;
      s.pokes = s.pokes.filter(t => now - t < POKE.windowMs); s.pokes.push(now);
      s.mem.counts.pokes++;
      if (s.pokes.length > POKE.max && now >= (s.chillUntil || 0)) {
        s.pokes = []; st.mood = clamp(st.mood - POKE.moodLoss);
        ev.push({ type: 'angry', at: now });
      } else ev.push({ type: 'poked', at: now, variant: rng() < 0.5 ? 'love' : 'lookup' });
      break;
    }
    case 'game_check': {
      if (guard(s, now, ev)) break;
      if (st.energy < GAME.minEnergy) ev.push({ type: 'refused', at: now, reason: 'too_tired' });
      break;
    }
    case 'game_finish': {
      if (s.stage !== 'alive') break;
      const sc = Math.max(0, Math.floor(action.score));
      if (action.quit && sc <= 0) break;
      st.mood = clamp(st.mood + Math.min(GAME.moodMax, GAME.moodBase + sc * GAME.moodPerPoint));
      st.energy = clamp(st.energy - GAME.energyCost);
      s.coins += sc;
      s.mem.counts.played++; s.mem.bestScore = Math.max(s.mem.bestScore, sc);
      ev.push({ type: 'played', at: now, game: action.game, score: sc, coins: sc });
      gainXP(s, XP.gameBase + Math.min(XP.gameMaxBonus, sc), now, ev); care(s, now, ev);
      break;
    }
    case 'supply_buy': {
      if (guard(s, now, ev)) break;
      if (now < s.chillUntil) { ev.push({ type: 'refused', at: now, reason: 'already_chill' }); break; }
      const stop = action.stop;
      if (s.stash[stop]) { ev.push({ type: 'refused', at: now, reason: 'already_bought' }); break; }
      if (stop === 'kiosk' && !s.stash.archive) { ev.push({ type: 'refused', at: now, reason: 'order' }); break; }
      const cost = SUPPLY[stop];
      if (s.coins < cost) { ev.push({ type: 'refused', at: now, reason: 'no_coins' }); break; }
      s.coins -= cost; s.stash[stop] = true;
      ev.push({ type: 'bought', at: now, stop, cost });
      break;
    }
    case 'supply_home': {
      if (s.stage !== 'alive' || !s.stash.archive || !s.stash.kiosk) break;
      s.stash = { archive: false, kiosk: false };
      s.chillUntil = now + CHILL.durationMs;
      st.mood = clamp(st.mood + CHILL.mood);
      s.mem.counts.runs++;
      ev.push({ type: 'chill', at: now, until: s.chillUntil });
      gainXP(s, XP.chill, now, ev);
      break;
    }
    case 'die_runaway': {
      if (s.stage !== 'dead') break;
      s.stage = 'gone';
      ev.push({ type: 'ran_away', at: now });
      break;
    }
    case 'revive': {
      if (s.stage !== 'dead' && s.stage !== 'gone') break;
      // Nyt æg. BOND og stats nulstilles; alt låst op af køb/level bliver (plan §5.4).
      const n = freshState(now);
      n.unlocks = s.unlocks; n.sound = s.sound; n.mem = s.mem; n.milestones = s.milestones; n.card = s.card;
      ev.push({ type: 'revived', at: now });
      return { state: n, events: ev };
    }
    case 'unlock': {
      for (const id of action.ids) {
        if (!s.unlocks.includes(id)) {
          s.unlocks.push(id);
          ev.push({ type: 'sticker_unlocked', at: now, id, source: action.source });
        }
      }
      break;
    }
    case 'sound': s.sound = action.on; break;
  }
  for (const e of ev) if (e.type !== 'refused' && e.type !== 'egg_tap') remember(s, e.type, now);
  return { state: s, events: ev };
}
