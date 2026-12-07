import type { CardState, Ladder, Tier, PiecesFile, PieceRule } from './types';
import type { LevelInfo, PieceRef } from '../host/contract';

export interface Rewards {
  /** Åbne rum, laveste først (THE STREET altid med). */
  rooms: string[];
  /** Det rum der vises (brugerens valg, hvis det er åbent; ellers det dybeste). */
  room: string;
  /** Segl for det AKTUELLE level (null for gæst / indeks 0). */
  seal: Tier['seal'] | null;
  wallSlots: number;
  abilities: Set<string>;
  /** Låste rækker til ROOMS/THE CARD: kun levels som værten kender (eller hele stigen uden liste). */
  locked: { room: string; index: number; name: string; invitationOnly: boolean }[];
  /** Hele stigen med værtens navne, til THE CARD. */
  ladder: { tier: Tier; name: string; open: boolean }[];
}

/** Ren funktion: kort + stige (+ værtens level-liste) → belønninger. Ingen tilfældighed. */
export function resolveRewards(card: CardState, ladder: Ladder, levels?: LevelInfo[]): Rewards {
  const guest = !card.account;
  const max = ladder.tiers.length ? ladder.tiers[ladder.tiers.length - 1].index : 0;
  const cap = (i: number) => Math.max(0, Math.min(max, Math.floor(i || 0)));
  const cur = guest ? 0 : cap(card.levelIndex);
  const basis = guest ? 0 : ladder.roomsFollow === 'peak' ? cap(Math.max(card.peakIndex, card.levelIndex)) : cur;
  const known = (t: Tier) => !levels || levels.some(l => cap(l.index) === t.index || (l.index > max && t.index === max));
  const nameOf = (t: Tier) => levels?.find(l => l.index === t.index)?.name ?? (card.levelIndex === t.index ? card.levelName : '');
  const open = ladder.tiers.filter(t => t.index <= basis);
  const rooms = [ladder.guest.room, ...open.map(t => t.room)];
  const abilities = new Set<string>(open.flatMap(t => t.abilities));
  const top = open[open.length - 1];
  const sealTier = ladder.tiers.filter(t => t.index <= cur).pop();
  return {
    rooms,
    room: rooms.includes(card.room) ? card.room : rooms[rooms.length - 1],
    seal: sealTier ? sealTier.seal : null,
    wallSlots: top ? top.wallSlots : ladder.guest.wallSlots,
    abilities,
    locked: ladder.tiers.filter(t => t.index > basis && known(t)).map(t => ({ room: t.room, index: t.index, name: nameOf(t), invitationOnly: !!t.invitationOnly })),
    ladder: ladder.tiers.filter(known).map(t => ({ tier: t, name: nameOf(t), open: t.index <= basis })),
  };
}

/** Stykke → plade-regel (første match vinder). */
export function ruleFor(p: PieceRef, file: PiecesFile | null): PieceRule {
  for (const r of file?.rules || []) {
    const m = r.match;
    if (m.any) return r;
    if (m.keyPrefix && p.key.startsWith(m.keyPrefix)) return r;
    if (m.category && p.category === m.category) return r;
  }
  return { match: { any: true }, motif: null, stickers: [] };
}

/** PATROL: hvilken skuffe MASCOT trækker ud — afgøres af datoen, aldrig af tilfældighed. */
export function patrolDrawer(now: number, drawers: number): number {
  if (drawers <= 0) return 0;
  const d = new Date(now);
  const day = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5);
  return day % drawers;
}
