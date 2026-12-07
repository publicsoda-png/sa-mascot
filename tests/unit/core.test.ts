import { describe, it, expect } from 'vitest';
import {
  apply, catchUp, step, freshState, migrate, decodeSave, encodeSave, mulberry32, sleepingAt, lookOf, BOND_STICKERS,
  HOUR, CHILL, type MascotState,
} from '../../src/core';
import { oldSimulate } from './legacy-harness';

const at = (iso: string) => new Date(iso).getTime();
function alive(now: number, patch: Partial<MascotState> = {}): MascotState {
  const s = freshState(now);
  s.stage = 'alive';
  return { ...s, ...patch, stats: { ...s.stats, ...(patch.stats || {}) } };
}
const STAT = ['hunger', 'energy', 'mood', 'hygiene', 'health'] as const;
function compare(a: MascotState, b: any, tol = 0.5) {
  // Den gamle kode lader en død figur henfalde videre; den nye stopper. Så sammenlignes dødstidspunktet.
  if (b.stage === 'dead') { expect(a.stage).toBe('dead'); expect(a.diedAt).toBe(b.diedAt); return; }
  for (const k of STAT) expect(Math.abs(a.stats[k] - b.stats[k]), k).toBeLessThanOrEqual(tol);
  expect(a.sick).toBe(b.sick);
  expect(a.scraps.length).toBe(b.scraps.length);
}

describe('port af reglerne mod gammel stepStats (facit)', () => {
  it('9 timers nat giver samme stats som den gamle kode (±0,5)', () => {
    const t0 = at('2026-12-07T22:00:00');
    const s = alive(t0, { lastSeen: t0, lastPoop: t0 });
    const n = step(s, 9 * HOUR, t0 + 9 * HOUR, mulberry32(42)).state;
    const o = oldSimulate(s as any, t0, t0 + 9 * HOUR, mulberry32(42));
    compare(n, o);
    expect(n.sleepStart).toBe(o.sleepStart);
    expect(n.stats.energy).toBeGreaterThan(s.stats.energy); // den har sovet
  });

  it('en beskidt dag med sygdomsrisiko følger gammel kode skridt for skridt (samme frø)', () => {
    const t0 = at('2026-12-07T09:00:00');
    const s = alive(t0, { lastSeen: t0, lastPoop: t0 - 5 * HOUR, stats: { hunger: 70, energy: 90, mood: 70, hygiene: 32, health: 90 } });
    for (const seed of [1, 7, 99, 1234]) {
      const n = step(s, 6 * HOUR, t0 + 6 * HOUR, mulberry32(seed)).state;
      const o = oldSimulate(s as any, t0, t0 + 6 * HOUR, mulberry32(seed));
      expect(o.stage).toBe("alive");
      compare(n, o);
      n.scraps.forEach((p, i) => { expect(p.x).toBeCloseTo(o.scraps[i].x, 6); expect(p.y).toBeCloseTo(o.scraps[i].y, 6); });
    }
  });

  it('chill-tilstand (SUPPLY RUN) bruger de gamle chill-tal', () => {
    const t0 = at('2026-12-07T12:00:00');
    const s = alive(t0, { lastSeen: t0, lastPoop: t0, chillUntil: t0 + 4 * HOUR });
    const n = step(s, 4 * HOUR, t0 + 4 * HOUR, mulberry32(5)).state;
    const o = oldSimulate(s as any, t0, t0 + 4 * HOUR, mulberry32(5));
    compare(n, o);
    expect(n.stats.hunger).toBeCloseTo(80 - 12 * 4, 5);
  });

  it('offline 3 dage: samme forløb som gammel kode indtil døden', () => {
    const t0 = at('2026-12-04T10:00:00');
    const s = alive(t0, { lastSeen: t0, lastPoop: t0 });
    const n = catchUp(s, t0 + 72 * HOUR, mulberry32(3));
    const o = oldSimulate(s as any, t0, t0 + 72 * HOUR, mulberry32(3));
    expect(n.state.stage).toBe(o.stage);
    if (o.stage === 'dead') expect(n.state.diedAt).toBe(o.diedAt);
    else compare(n.state, o);
    expect(n.events.some(e => e.type === 'neglected_hours')).toBe(true);
  });
});

describe('handlinger', () => {
  const t = at('2026-12-07T14:00:00');
  const rng = mulberry32(1);

  it('klæk kræver 3 tryk', () => {
    let s = freshState(t);
    s = apply(s, { type: 'egg_tap' }, t, rng).state;
    s = apply(s, { type: 'egg_tap' }, t, rng).state;
    expect(s.stage).toBe('egg');
    const r = apply(s, { type: 'egg_tap' }, t, rng);
    expect(r.state.stage).toBe('alive');
    expect(r.events.map(e => e.type)).toContain('hatched');
  });

  it('mad: tal fra tabellen og "not hungry" over 95', () => {
    const s = alive(t, { stats: { hunger: 50, mood: 50, hygiene: 50, energy: 50, health: 100 } as any });
    const r = apply(s, { type: 'feed', food: 'ramen' }, t, rng);
    expect(r.state.stats.hunger).toBe(95); expect(r.state.stats.hygiene).toBe(45); expect(r.state.stats.mood).toBe(58);
    const full = alive(t, { stats: { hunger: 96 } as any });
    expect(apply(full, { type: 'feed', food: 'cookie' }, t, rng).events[0]).toMatchObject({ type: 'refused', reason: 'not_hungry' });
  });

  it('søvn-nægtelse: sulten/beskidt/ked', () => {
    const base = { hunger: 80, hygiene: 80, mood: 80, energy: 50, health: 100 };
    for (const [k, v, reason] of [['hunger', 40, 'too_hungry_to_sleep'], ['hygiene', 30, 'too_dirty_to_sleep'], ['mood', 30, 'too_upset_to_sleep']] as const) {
      const s = alive(t, { stats: { ...base, [k]: v } as any });
      expect(apply(s, { type: 'lights' }, t, rng).events[0]).toMatchObject({ type: 'refused', reason });
    }
    const ok = apply(alive(t, { stats: base as any }), { type: 'lights' }, t, rng);
    expect(ok.state.sleepDur).toBe(5 * HOUR); // lur om dagen
    const night = apply(alive(at('2026-12-07T23:00:00'), { stats: base as any, sleepStart: at('2026-12-07T22:00:00'), sleepDur: 9 * HOUR }), { type: 'lights' }, at('2026-12-07T23:00:00'), rng);
    expect(night.events[0]).toMatchObject({ type: 'woke', byUser: true });
    expect(night.state.awakeUntil).toBe(at('2026-12-08T08:00:00'));
  });

  it('nat: automatisk søvn 22–08, én gang pr. nat, og vågner af sig selv', () => {
    const t0 = at('2026-12-07T21:00:00');
    let s = alive(t0, { lastSeen: t0, lastPoop: t0 });
    const r1 = step(s, 2 * HOUR, t0 + 2 * HOUR, mulberry32(2));
    expect(sleepingAt(r1.state, t0 + 2 * HOUR)).toBe(true);
    const r2 = step(r1.state, 9 * HOUR, t0 + 11 * HOUR, mulberry32(2));
    expect(sleepingAt(r2.state, t0 + 11 * HOUR)).toBe(false);
    expect(r2.events.map(e => e.type)).toContain('woke');
  });

  it('BOND stiger ved bond*40 XP og låser stickers op', () => {
    let s = alive(t, { xp: 38 });
    const r = apply(s, { type: 'feed', food: 'cookie' }, t, rng);
    expect(r.state.bond).toBe(2);
    expect(r.state.stickers).toContain(BOND_STICKERS[0].id);
    expect(r.events.map(e => e.type)).toEqual(expect.arrayContaining(['leveled', 'sticker_unlocked']));
  });

  it('død → runaway → nyt æg; unlocks fra køb bevares, BOND nulstilles', () => {
    const t0 = at('2026-12-07T10:00:00');
    let s = alive(t0, { lastSeen: t0, sick: true, bond: 6, unlocks: ['ph_order_first'], stats: { hunger: 0, energy: 0, mood: 0, hygiene: 0, health: 5 } as any });
    const r = step(s, HOUR, t0 + HOUR, mulberry32(1));
    expect(r.state.stage).toBe('dead');
    expect(r.events.map(e => e.type)).toContain('died');
    s = apply(r.state, { type: 'die_runaway' }, t0 + HOUR, rng).state;
    expect(s.stage).toBe('gone');
    s = apply(s, { type: 'revive' }, t0 + HOUR, rng).state;
    expect(s.stage).toBe('egg'); expect(s.bond).toBe(1); expect(s.unlocks).toEqual(['ph_order_first']);
  });

  it('SUPPLY RUN: rækkefølge, ✦-priser og CHILL MODE 4 t med +35 mood', () => {
    let s = alive(t, { coins: 20, stats: { mood: 40 } as any });
    expect(apply(s, { type: 'supply_buy', stop: 'kiosk' }, t, rng).events[0]).toMatchObject({ reason: 'order' });
    s = apply(s, { type: 'supply_buy', stop: 'archive' }, t, rng).state;
    s = apply(s, { type: 'supply_buy', stop: 'kiosk' }, t, rng).state;
    expect(s.coins).toBe(5);
    const r = apply(s, { type: 'supply_home' }, t, rng);
    expect(r.state.chillUntil).toBe(t + CHILL.durationMs);
    expect(r.state.stats.mood).toBe(75);
    expect(lookOf(r.state, t)).toBe('chill');
    const poor = alive(t, { coins: 3 });
    expect(apply(poor, { type: 'supply_buy', stop: 'archive' }, t, rng).events[0]).toMatchObject({ reason: 'no_coins' });
  });

  it('ingen ✦ kan opstå uden spil (1000 tilfældige handlinger)', () => {
    const r = mulberry32(77);
    let s = alive(t, { coins: 0 });
    const acts: any[] = [{ type: 'feed', food: 'cookie' }, { type: 'clean' }, { type: 'lights' }, { type: 'meds' }, { type: 'poke' }, { type: 'sweep', index: 0 },
      { type: 'supply_buy', stop: 'archive' }, { type: 'supply_home' }, { type: 'unlock', ids: ['x'], source: 'order' }, { type: 'game_check' }];
    let now = t;
    for (let i = 0; i < 1000; i++) {
      now += 10 * 60_000;
      s = step(s, 10 * 60_000, now, r).state;
      if (s.stage !== 'alive') s = alive(now, { coins: s.coins });
      s = apply(s, acts[Math.floor(r() * acts.length)], now, r).state;
      expect(s.coins).toBe(0);
    }
    const g = apply(alive(t), { type: 'game_finish', game: 'says', score: 7 }, t, rng);
    expect(g.state.coins).toBe(7);
  });

  it('milepæl care_7_days udsendes præcis én gang', () => {
    let s = alive(at('2026-12-01T12:00:00'));
    let count = 0;
    for (let d = 0; d < 10; d++) {
      const now = at('2026-12-01T12:00:00') + d * 24 * HOUR;
      s.stats.hunger = 50;
      const r = apply(s, { type: 'feed', food: 'cookie' }, now, rng);
      count += r.events.filter(e => e.type === 'milestone' && e.id === 'care_7_days').length;
      s = r.state;
    }
    expect(count).toBe(1);
  });

  it('poke: mere end 4 tryk på 8 s gør den vred (ikke i chill)', () => {
    let s = alive(t);
    let last: any[] = [];
    for (let i = 0; i < 5; i++) { const r = apply(s, { type: 'poke' }, t + i * 500, rng); s = r.state; last = r.events; }
    expect(last[0].type).toBe('angry');
    let c = alive(t, { chillUntil: t + HOUR });
    for (let i = 0; i < 5; i++) { const r = apply(c, { type: 'poke' }, t + i * 500, rng); c = r.state; last = r.events; }
    expect(last[0].type).toBe('poked');
  });
});

describe('migrering', () => {
  it('indlæser en rigtig sa_mummy_v1-gemmekode (gammelt base64-format)', () => {
    const old = {
      v: 1, stage: 'alive', born: at('2026-08-08T10:00:00'), lastSeen: at('2026-08-09T10:00:00'),
      stats: { hunger: 61.2, energy: 44, mood: 70, hygiene: 55, health: 98 }, sick: false, scraps: [{ x: 20, y: 5 }], level: 4, xp: 12,
      coins: 17, stash: { paper: true, bud: false }, chillUntil: 0, smoked: 2, sleepStart: null, sleepDur: 0, awakeUntil: 0,
      stickers: ['cowboy', 'spray', 'real'], sound: true, lastPoop: at('2026-08-09T09:00:00'), eggTaps: 3,
    };
    // Præcis som game.js:580 laver koden
    const code = Buffer.from(unescape(encodeURIComponent(JSON.stringify(old))), 'binary').toString('base64');
    const s = decodeSave(code, at('2026-12-07T12:00:00'))!;
    expect(s.v).toBe(2); expect(s.bond).toBe(4); expect(s.coins).toBe(17); expect(s.stickers).toEqual(['cowboy', 'spray', 'real']);
    expect(s.stash).toEqual({ archive: false, kiosk: false }); // klassisk stash giver intet i ny quest
    expect(s.stats.hunger).toBeCloseTo(61.2);
    expect(decodeSave(encodeSave(s), Date.now())!.bond).toBe(4);
    expect(migrate({ nope: 1 }, Date.now())).toBeNull();
    expect(decodeSave('!!!', Date.now())).toBeNull();
  });
});
