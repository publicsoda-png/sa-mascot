import type { PieceRef } from '../host/contract';

export interface Seal { numeral: string; ring: number }
export interface Tier { index: number; room: string; seal: Seal; wallSlots: number; abilities: string[]; invitationOnly?: boolean }
export interface Ladder { v: 1; roomsFollow: 'peak' | 'current'; guest: { room: string; wallSlots: number }; tiers: Tier[] }

export type Prim =
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; when?: 'night'; spin?: boolean }
  | { t: 'rect'; x: number; y: number; w: number; h: number }
  | { t: 'circle'; cx: number; cy: number; r: number }
  | { t: 'label'; x: number; y: number; text: 'room'; size: number };
export interface Room {
  id: string; floor: 'meander' | 'line';
  drawers: { x: number; y: number; cols: number; rows: number; w: number; h: number } | null;
  wall: { x: number; y: number }[];
  prims: Prim[];
}
/** viewBox = [x, y, w, h]; rummet tegnes i 390×300-koordinater, og viewBox udsnittet vises med 'meet'. */
export interface RoomsFile { v: 1; viewBox: [number, number, number, number]; rooms: Room[] }

export interface PieceRule { match: { keyPrefix?: string; category?: string; any?: boolean }; motif: string | null; stickers: string[]; pressed?: boolean }
export interface PiecesFile { v: 1; rules: PieceRule[] }

/** Kortets tilstand hos MASCOT. Ændres kun af værten og af brugerens egne valg (rum, væg). */
export interface CardState {
  /** Hash af konto-id (kun til at opdage kontoskift). */
  account: string | null;
  levelIndex: number;
  levelName: string;
  peakIndex: number;
  pieces: PieceRef[];
  openings: { id: string; at: string }[];
  issuedAt: string | null;
  room: string;
  wall: (string | null)[];
  seen: string[];
  pending: string[];
}

export function freshCard(): CardState {
  return { account: null, levelIndex: 0, levelName: '', peakIndex: 0, pieces: [], openings: [], issuedAt: null, room: 'street', wall: [], seen: [], pending: [] };
}
