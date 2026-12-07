import type { Entitlements, PieceRef } from '../host/contract';
import type { CardState, Ladder } from './types';
import { resolveRewards } from './resolve';

export type CardAction =
  | { type: 'card.sync'; entitlements: Entitlements; account: string | null }
  | { type: 'card.account'; account: string | null }
  | { type: 'card.level'; index: number; name: string; peakIndex?: number }
  | { type: 'card.piece.add'; pieces: PieceRef[] }
  | { type: 'card.piece.remove'; orderRef: string }
  | { type: 'card.opening'; id: string; at: string }
  | { type: 'card.room.select'; room: string }
  | { type: 'card.wall.set'; slot: number; item: string | null }
  | { type: 'card.reveal.done'; id: string };

export type CardEvent =
  | { type: 'room_new'; rooms: string[] }
  | { type: 'piece_new'; pieces: PieceRef[] }
  | { type: 'piece_removed'; orderRef: string }
  | { type: 'opening_stamp'; id: string; at: string }
  | { type: 'card_lower'; index: number };

export const pieceId = (p: PieceRef) => `piece:${p.orderRef}:${p.key}`;
const roomId = (r: string) => `room:${r}`;

/**
 * Ren reducer for kortet. Rører aldrig coins/xp/bond/stats (den kender dem ikke).
 * Ceremonier lægges i kø (pending) og vises højst én pr. besøg af UI'et.
 */
export function cardApply(prev: CardState, a: CardAction, ladder: Ladder): { card: CardState; events: CardEvent[] } {
  const c: CardState = structuredClone(prev);
  const ev: CardEvent[] = [];
  const before = resolveRewards(prev, ladder);
  const queueRooms = () => {
    const after = resolveRewards(c, ladder);
    const fresh = after.rooms.filter(r => !before.rooms.includes(r) && !c.seen.includes(roomId(r)));
    if (fresh.length) {
      // Kun det højeste rum får en ceremoni; listen samler resten (planens §2.1).
      c.pending = c.pending.filter(p => !p.startsWith('room:'));
      c.pending.unshift(roomId(fresh[fresh.length - 1]));
      ev.push({ type: 'room_new', rooms: fresh });
    }
  };
  const addPieces = (list: PieceRef[]) => {
    const added: PieceRef[] = [];
    for (const p of list) {
      if (!p || typeof p.key !== 'string' || typeof p.orderRef !== 'string') continue;
      if (c.pieces.some(x => x.key === p.key && x.orderRef === p.orderRef)) continue;
      c.pieces.push({ ...p });
      if (!c.seen.includes(pieceId(p)) && !c.pending.includes(pieceId(p))) { c.pending.push(pieceId(p)); added.push(p); }
    }
    if (added.length) ev.push({ type: 'piece_new', pieces: added });
  };
  const dropMissingWall = () => {
    const have = new Set(c.pieces.map(pieceId));
    c.wall = c.wall.map(w => (w && w.startsWith('piece:') && !have.has(w) ? null : w));
    c.pending = c.pending.filter(p => !p.startsWith('piece:') || have.has(p));
  };
  switch (a.type) {
    case 'card.account': {
      if (a.account !== c.account) return { card: { ...freshCardFor(a.account) }, events: [] };
      break;
    }
    case 'card.sync': {
      const e = a.entitlements;
      if (!e || e.v !== 1 || !e.level) break;
      if (a.account !== c.account) Object.assign(c, freshCardFor(a.account));
      const lower = e.level.index < c.levelIndex;
      c.levelIndex = Math.max(0, Math.floor(e.level.index));
      c.levelName = String(e.level.name || '');
      c.peakIndex = Math.max(c.levelIndex, Math.floor(e.level.peakIndex || 0));
      c.issuedAt = e.issuedAt || null;
      // pieces = hele listen (refunderede forsvinder stille)
      const next = Array.isArray(e.pieces) ? e.pieces : [];
      const keep = (p: PieceRef) => next.some(x => x.key === p.key && x.orderRef === p.orderRef);
      c.pieces = c.pieces.filter(keep);
      dropMissingWall();
      addPieces(next);
      for (const o of e.openings || []) if (!c.openings.some(x => x.id === o.id)) { c.openings.push({ id: o.id, at: o.at }); ev.push({ type: 'opening_stamp', id: o.id, at: o.at }); }
      if (lower) ev.push({ type: 'card_lower', index: c.levelIndex });
      queueRooms();
      break;
    }
    case 'card.level': {
      if (!c.account) break;
      const lower = a.index < c.levelIndex;
      c.levelIndex = Math.max(0, Math.floor(a.index));
      c.levelName = String(a.name || '');
      c.peakIndex = Math.max(c.peakIndex, c.levelIndex, Math.floor(a.peakIndex || 0));
      if (lower) ev.push({ type: 'card_lower', index: c.levelIndex });
      queueRooms();
      break;
    }
    case 'card.piece.add': {
      // Gæster har ingen skuffer.
      if (!c.account || !resolveRewards(c, ladder).abilities.has('drawers')) break;
      addPieces(a.pieces);
      break;
    }
    case 'card.piece.remove': {
      const n = c.pieces.length;
      c.pieces = c.pieces.filter(p => p.orderRef !== a.orderRef);
      if (c.pieces.length !== n) { dropMissingWall(); ev.push({ type: 'piece_removed', orderRef: a.orderRef }); }
      break;
    }
    case 'card.opening': {
      if (!c.account || c.openings.some(o => o.id === a.id)) break;
      c.openings.push({ id: a.id, at: a.at });
      ev.push({ type: 'opening_stamp', id: a.id, at: a.at });
      break;
    }
    case 'card.room.select': {
      if (resolveRewards(c, ladder).rooms.includes(a.room)) c.room = a.room;
      break;
    }
    case 'card.wall.set': {
      const slots = resolveRewards(c, ladder).wallSlots;
      if (a.slot < 0 || a.slot >= slots) break;
      while (c.wall.length < slots) c.wall.push(null);
      if (a.item) c.wall = c.wall.map(w => (w === a.item ? null : w));
      c.wall[a.slot] = a.item;
      break;
    }
    case 'card.reveal.done': {
      const ids = a.id.startsWith('room:') ? [a.id, ...resolveRewards(c, ladder).rooms.map(roomId)] : [a.id];
      c.pending = c.pending.filter(p => !ids.includes(p));
      for (const id of ids) if (!c.seen.includes(id)) c.seen.push(id);
      if (a.id.startsWith('room:')) c.room = a.id.slice(5);
      break;
    }
  }
  return { card: c, events: ev };
}

function freshCardFor(account: string | null): CardState {
  return { account, levelIndex: 0, levelName: '', peakIndex: 0, pieces: [], openings: [], issuedAt: null, room: 'street', wall: [], seen: [], pending: [] };
}

/** Migrering: gyldigt kort eller standard. */
export function migrateCard(o: any): CardState {
  const f = freshCardFor(null);
  if (!o || typeof o !== 'object') return f;
  const arr = (v: any) => (Array.isArray(v) ? v : []);
  return {
    account: typeof o.account === 'string' ? o.account : null,
    levelIndex: Number.isFinite(o.levelIndex) ? o.levelIndex : 0,
    levelName: typeof o.levelName === 'string' ? o.levelName : '',
    peakIndex: Number.isFinite(o.peakIndex) ? o.peakIndex : 0,
    pieces: arr(o.pieces).filter((p: any) => p && typeof p.key === 'string' && typeof p.orderRef === 'string'),
    openings: arr(o.openings).filter((p: any) => p && typeof p.id === 'string'),
    issuedAt: typeof o.issuedAt === 'string' ? o.issuedAt : null,
    room: typeof o.room === 'string' ? o.room : 'street',
    wall: arr(o.wall).map((w: any) => (typeof w === 'string' ? w : null)),
    seen: arr(o.seen).filter((x: any) => typeof x === 'string'),
    pending: arr(o.pending).filter((x: any) => typeof x === 'string'),
  };
}
