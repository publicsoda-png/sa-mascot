import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolveRewards, patrolDrawer, ruleFor } from '../../src/rewards/resolve';
import { cardApply, pieceId } from '../../src/rewards/card';
import { freshCard, type CardState, type Ladder, type PiecesFile } from '../../src/rewards/types';
import { apply, step, freshState, mulberry32, encodeSave, decodeSave, type MascotState } from '../../src/core';
import { MASCOT_EVENTS, type Entitlements, type PieceRef } from '../../src/host/contract';
// @ts-ignore
import { check } from '../../tools/rewards-tjek.mjs';

const ladder: Ladder = JSON.parse(readFileSync(new URL('../../assets/rewards/ladder.json', import.meta.url), 'utf8'));
const pieces: PiecesFile = JSON.parse(readFileSync(new URL('../../assets/rewards/pieces.json', import.meta.url), 'utf8'));
const vectors = JSON.parse(readFileSync(new URL('../fixtures/reward-vectors.json', import.meta.url), 'utf8')).vectors;
const card = (p: Partial<CardState>): CardState => ({ ...freshCard(), ...p });
const ent = (index: number, peak: number, ps: PieceRef[] = [], openings: { id: string; at: string }[] = []): Entitlements =>
  ({ v: 1, issuedAt: '2026-12-07T12:00:00Z', level: { index, name: ['', 'VISITOR', 'READER', 'KEEPER', 'KEY HOLDER'][index] || 'X', peakIndex: peak }, pieces: ps, openings });
const P = (orderRef: string, key: string, extra: Partial<PieceRef> = {}): PieceRef => ({ key, orderRef, at: '2026-12-07', title: 'TEE', ...extra });

describe('L0 · tabeller og stige', () => {
  it('rewards-tjek: 0 fejl (skema, rum findes, motiver findes, 45°-linjer, cirkler kun i vault)', () => {
    expect(check()).toEqual([]);
  });
  it('hver række i reward-vectors giver forventet rum, segl, vægpladser og adfærd', () => {
    for (const v of vectors) {
      const r = resolveRewards(card({ account: v.account, levelIndex: v.level, peakIndex: v.peak }), ladder);
      expect(r.rooms, JSON.stringify(v)).toEqual(v.rooms);
      expect(r.seal?.numeral ?? null).toBe(v.seal);
      expect(r.wallSlots).toBe(v.wallSlots);
      expect([...r.abilities]).toEqual(v.abilities);
    }
  });
  it('fald 3 → 1: peak beholder rum, segl = I; current følger, væggens indhold bevares', () => {
    let c = card({ account: 'a' });
    c = cardApply(c, { type: 'card.level', index: 3, name: 'KEEPER' }, ladder).card;
    c = cardApply(c, { type: 'card.wall.set', slot: 10, item: 'sticker:cowboy' }, ladder).card;
    const r1 = cardApply(c, { type: 'card.level', index: 1, name: 'VISITOR' }, ladder);
    expect(r1.events.map(e => e.type)).toContain('card_lower');
    expect(resolveRewards(r1.card, ladder).rooms).toContain('stacks');
    expect(resolveRewards(r1.card, ladder).seal?.numeral).toBe('I');
    const cur = { ...ladder, roomsFollow: 'current' as const };
    const r2 = resolveRewards(r1.card, cur);
    expect(r2.rooms).not.toContain('stacks'); expect(r2.wallSlots).toBe(5);
    expect(r1.card.wall[10]).toBe('sticker:cowboy'); // gemt, skjult
  });
  it('vært med 6 levels og vært med 2 levels giver gyldigt resultat', () => {
    const six = [1, 2, 3, 4, 5, 6].map(i => ({ index: i, name: 'L' + i }));
    const r6 = resolveRewards(card({ account: 'a', levelIndex: 6, peakIndex: 6 }), ladder, six);
    expect(r6.rooms.at(-1)).toBe('vault'); expect(r6.locked).toEqual([]);
    const two = [{ index: 1, name: 'LISTED' }, { index: 2, name: 'ARCHIVED' }];
    const r2 = resolveRewards(card({ account: 'a', levelIndex: 1, peakIndex: 1 }), ladder, two);
    expect(r2.locked.map(l => l.room)).toEqual(['reading-room']);
    expect(r2.ladder.map(l => l.name)).toEqual(['LISTED', 'ARCHIVED']);
  });
  it('KEY HOLDER-rækken er markeret som invitation', () => {
    const r = resolveRewards(card({ account: 'a', levelIndex: 1, peakIndex: 1 }), ladder);
    expect(r.locked.find(l => l.room === 'vault')?.invitationOnly).toBe(true);
  });
});

describe('L0 · envejsventiler', () => {
  const t0 = new Date('2026-12-07T12:00:00').getTime();
  it('1: 10.000 frø-styrede plejehandlinger ændrer ikke ét felt i card', () => {
    const rng = mulberry32(4242);
    let s: MascotState = { ...freshState(t0), stage: 'alive', coins: 30 };
    s.card = card({ account: 'a', levelIndex: 2, peakIndex: 3, pieces: [P('o1', 'tee-1312-1')], room: 'stacks', wall: ['piece:o1:tee-1312-1'] });
    const snap = JSON.stringify(s.card);
    const acts: any[] = [{ type: 'feed', food: 'snack' }, { type: 'clean' }, { type: 'lights' }, { type: 'meds' }, { type: 'poke' }, { type: 'sweep', index: 0 },
      { type: 'supply_buy', stop: 'archive' }, { type: 'supply_buy', stop: 'kiosk' }, { type: 'supply_home' }, { type: 'game_finish', game: 'says', score: 3 },
      { type: 'egg_tap' }, { type: 'die_runaway' }, { type: 'revive' }, { type: 'unlock', ids: ['x'], source: 'gift' }, { type: 'sound', on: false }];
    let now = t0;
    for (let i = 0; i < 10000; i++) {
      now += 7 * 60_000;
      if (i % 5 === 0) s = step(s, 7 * 60_000, now, rng).state;
      s = apply(s, acts[Math.floor(rng() * acts.length)], now, rng).state;
    }
    expect(JSON.stringify(s.card)).toBe(snap);
  });
  it('2: værtshandlinger rører aldrig coins, xp, bond eller stats (reduceren kender dem ikke)', () => {
    const s: MascotState = { ...freshState(t0), stage: 'alive', coins: 7, xp: 9, bond: 3 };
    const before = JSON.stringify({ c: s.coins, x: s.xp, b: s.bond, st: s.stats });
    let c = card({ account: 'a' });
    for (const a of [{ type: 'card.sync', entitlements: ent(4, 4, [P('o1', 'k')], [{ id: 'd1', at: 'x' }]), account: 'a' }, { type: 'card.level', index: 0, name: '' },
      { type: 'card.piece.remove', orderRef: 'o1' }, { type: 'card.opening', id: 'd2', at: 'y' }] as any[]) c = cardApply(c, a, ladder).card;
    s.card = c;
    expect(JSON.stringify({ c: s.coins, x: s.xp, b: s.bond, st: s.stats })).toBe(before);
    expect(Object.keys(cardApply(card({}), { type: 'card.level', index: 1, name: '' }, ladder).card).sort()).toEqual(Object.keys(freshCard()).sort());
  });
  it('3: MASCOT → vært-hændelser er uændrede i forhold til v1.0 (snapshot)', () => {
    expect(MASCOT_EVENTS).toEqual(['mascot:ready', 'mascot:state', 'mascot:milestone', 'mascot:request-navigate', 'mascot:resize', 'mascot:error']);
  });
  it('ingen tilfældighed i src/rewards (statisk)', () => {
    for (const f of ['resolve.ts', 'card.ts', 'types.ts']) {
      const s = readFileSync(new URL(`../../src/rewards/${f}`, import.meta.url), 'utf8');
      expect(s, f).not.toMatch(/Math\.random|rng\(|mulberry/);
    }
  });
});

describe('L0 · plader, stempler, migrering', () => {
  it('refusion fjerner pladen; to ordrer med samme stykke → pladen bliver efter én refusion', () => {
    let c = cardApply(card({}), { type: 'card.sync', entitlements: ent(1, 1, [P('o1', 'tee-1312-1'), P('o2', 'tee-1312-1')]), account: 'a' }, ladder).card;
    expect(c.pieces.length).toBe(2);
    c = cardApply(c, { type: 'card.piece.remove', orderRef: 'o1' }, ladder).card;
    expect(c.pieces.map(p => p.key)).toEqual(['tee-1312-1']);
    // Samme via sync (hele listen)
    const r = cardApply(c, { type: 'card.sync', entitlements: ent(1, 1, []), account: 'a' }, ladder);
    expect(r.card.pieces).toEqual([]);
    expect(r.events).toEqual([]); // stille
  });
  it('gæst får ingen plader; konto med skuffer gør; ny plade og nyt rum lægges i kø', () => {
    expect(cardApply(card({}), { type: 'card.piece.add', pieces: [P('o1', 'k')] }, ladder).card.pieces).toEqual([]);
    const r = cardApply(card({}), { type: 'card.sync', entitlements: ent(2, 2, [P('o1', 'tee-rrr-2')]), account: 'a' }, ladder);
    expect(r.card.pending).toEqual(['room:reading-room', pieceId(P('o1', 'tee-rrr-2'))]);
    expect(r.events.find(e => e.type === 'room_new')).toMatchObject({ rooms: ['front-desk', 'reading-room'] });
    const d = cardApply(r.card, { type: 'card.reveal.done', id: 'room:reading-room' }, ladder).card;
    expect(d.pending).toEqual([pieceId(P('o1', 'tee-rrr-2'))]);
    expect(d.seen).toEqual(expect.arrayContaining(['room:front-desk', 'room:reading-room']));
    expect(d.room).toBe('reading-room');
  });
  it('kontoskift nulstiller kortet', () => {
    const c = cardApply(card({}), { type: 'card.sync', entitlements: ent(3, 3), account: 'a' }, ladder).card;
    const b = cardApply(c, { type: 'card.sync', entitlements: ent(1, 1), account: 'b' }, ladder).card;
    expect(b.account).toBe('b'); expect(b.peakIndex).toBe(1);
    expect(cardApply(c, { type: 'card.account', account: null }, ladder).card.levelIndex).toBe(0);
  });
  it('stykke → motiv: kun 1312 og REAL RECOGNIZE REAL; ukendt → typografisk', () => {
    expect(ruleFor(P('o', 'tee-1312-2'), pieces).motif).toBe('g_1312');
    expect(ruleFor(P('o', 'hoodie-1312-1'), pieces).motif).toBe('g_1312');
    expect(ruleFor(P('o', 'tee-rrr-2'), pieces).motif).toBe('g_rrr');
    expect(ruleFor(P('o', 'jeans-1'), pieces).motif).toBeNull();
    expect(ruleFor(P('o', 'zzz'), null).motif).toBeNull();
  });
  it('PATROL: samme skuffe for samme dato', () => {
    const a = patrolDrawer(new Date('2026-12-07T09:00:00').getTime(), 24), b = patrolDrawer(new Date('2026-12-07T21:00:00').getTime(), 24);
    expect(a).toBe(b);
    expect(patrolDrawer(new Date('2026-12-08T09:00:00').getTime(), 24)).not.toBe(a);
  });
  it('gammel v2-gemmekode uden card indlæses og får standard-card; runaway/nyt æg beholder kortet', () => {
    const s: any = { ...freshState(1), stage: 'alive' }; delete s.card;
    const back = decodeSave(encodeSave(s), 2)!;
    expect(back.card).toEqual(freshCard());
    const t = Date.now();
    let x: MascotState = { ...freshState(t), stage: 'gone', card: card({ account: 'a', peakIndex: 3, levelIndex: 3 }) };
    x = apply(x, { type: 'revive' }, t, mulberry32(1)).state;
    expect(x.card.peakIndex).toBe(3);
  });
});
