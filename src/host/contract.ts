/**
 * Værtskontrakt v1 — FROSSET 07-12-2026 (se docs/KONTRAKT.md).
 * Ændringer kræver en linje i docs/BESLUTNINGER.md og et nyt versionsnummer.
 */
export const CONTRACT_VERSION = 1 as const;
/** Kontrakt 1.1 (07-12-2026): kun valgfri tilføjelser til level-belønninger. Tråden bærer stadig v:1. */
export const CONTRACT_MINOR = 1 as const;
export const NS = 'sa-mascot' as const;

export type Mode = 'full' | 'mini' | 'peek';
export type Lang = 'en' | 'da';

export interface Unlock {
  id: string;
  kind: 'sticker' | 'backdrop' | 'prop';
  source: 'level' | 'order' | 'drop' | 'gift';
}

export interface StorageAdapter {
  load(): Promise<unknown | null>;
  save(state: unknown): Promise<void>;
  subscribe?(cb: (state: unknown) => void): () => void;
}

/** 1.1 — et level som appen kender det. Navnet kommer altid fra værten. */
export interface LevelInfo { index: number; name: string; invitationOnly?: boolean }

/** 1.1 — et indlemmet stykke. Ingen kundedata. */
export interface PieceRef {
  key: string;
  orderRef: string;
  at: string;
  number?: string;
  title?: string;
  colorway?: string;
  category?: string;
  /** Reserveret; bruges ikke i v1.1 (ingen produktfotos på pladerne). */
  image?: string;
}

/** 1.1 — hele sandheden om kortet fra serveren. Erstatter, opdaterer ikke. */
export interface Entitlements {
  v: 1;
  issuedAt: string;
  level: { index: number; name: string; peakIndex: number };
  pieces: PieceRef[];
  openings: { id: string; at: string }[];
  yourOpensAt?: string | null;
  /** Reserveret, bruges ikke. */
  teaser?: null;
  /** ES256 (P-256, SHA-256) over kanonisk JSON uden sig, base64url. Valgfri for betroet indlejring. */
  sig?: string;
}

export interface HostConfig {
  account: { id: string | null; ageConfirmed: boolean };
  level: { index: number; name: string; peakIndex?: number };
  /** 1.1 — hele level-listen fra appens /config (til THE CARD). */
  levels?: LevelInfo[];
  unlocks: Unlock[];
  storage?: StorageAdapter;
  brain: { endpoint: string | null };
  features: { minigames: boolean; quest: 'safe' | 'off'; death: 'runaway' | 'reset' };
  /**
   * 1.1 — rettigheder fra appens kort (level, højeste level, indlemmede stykker, åbninger).
   * Retningen er altid vært → MASCOT; MASCOT giver aldrig noget af værdi tilbage.
   */
  entitlements?: Entitlements;
  /** 1.1 — oprindelser broen accepterer (tom/udeladt = alle; kun relevant i iframe/WebView). */
  trustedOrigins?: string[];
}

export const DEFAULT_CONFIG: HostConfig = {
  account: { id: null, ageConfirmed: false },
  level: { index: 0, name: '' },
  unlocks: [],
  brain: { endpoint: null },
  features: { minigames: true, quest: 'safe', death: 'runaway' },
};

/** Vært → MASCOT. */
export type HostEvent =
  | { type: 'account.changed'; payload: { id: string | null; ageConfirmed?: boolean } }
  | { type: 'level.changed'; payload: { index: number; name: string } }
  | { type: 'unlocks.changed'; payload: { unlocks: Unlock[] } }
  | { type: 'order.paid'; payload: { orderRef: string; lines: { sku: string; category: string }[] } }
  | { type: 'order.refunded'; payload: { orderRef: string } }
  | { type: 'drop.upcoming'; payload: { startsAt: string } }
  | { type: 'drop.opened'; payload: Record<string, never> | undefined }
  | { type: 'cart.changed'; payload: { count: number } }
  | { type: 'app.visibility'; payload: { visible: boolean } }
  | { type: 'entitlements.changed'; payload: { entitlements: Entitlements } };

export const HOST_EVENT_TYPES = [
  'account.changed', 'level.changed', 'unlocks.changed', 'order.paid', 'order.refunded',
  'drop.upcoming', 'drop.opened', 'cart.changed', 'app.visibility', 'entitlements.changed',
] as const;

export type NavTarget = 'drops' | 'product' | 'account';

/** MASCOT → vært (CustomEvent på elementet + samme navn over broen). */
export interface MascotEventMap {
  'mascot:ready': { version: string; contract: number; minor?: number };
  'mascot:state': { stage: string; mood: string; needs: string[]; bond: number };
  /** Bedrift uden værdi. Værten må ALDRIG give level, rabat, adgang eller varer for den. */
  'mascot:milestone': { id: string };
  'mascot:request-navigate': { to: NavTarget; ref?: string };
  'mascot:resize': { height: number };
  'mascot:error': { code: string };
}
export type MascotEventName = keyof MascotEventMap;
export const MASCOT_EVENTS: MascotEventName[] = [
  'mascot:ready', 'mascot:state', 'mascot:milestone', 'mascot:request-navigate', 'mascot:resize', 'mascot:error',
];

/** Besked over postMessage-broen (begge retninger). */
export interface BridgeMessage<T extends string = string, P = unknown> {
  v: typeof CONTRACT_VERSION;
  ns: typeof NS;
  type: T;
  payload: P;
  id?: string;
}

export function isBridgeMessage(m: unknown): m is BridgeMessage {
  return !!m && typeof m === 'object' && (m as any).ns === NS && (m as any).v === CONTRACT_VERSION && typeof (m as any).type === 'string';
}

/** Højst så ofte sendes mascot:state. */
export const STATE_EVENT_MIN_MS = 30_000;
