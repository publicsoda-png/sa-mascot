/**
 * Værtskontrakt v1 — FROSSET 07-12-2026 (se docs/KONTRAKT.md).
 * Ændringer kræver en linje i docs/BESLUTNINGER.md og et nyt versionsnummer.
 */
export const CONTRACT_VERSION = 1 as const;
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

export interface HostConfig {
  account: { id: string | null; ageConfirmed: boolean };
  level: { index: number; name: string };
  unlocks: Unlock[];
  storage?: StorageAdapter;
  brain: { endpoint: string | null };
  features: { minigames: boolean; quest: 'safe' | 'off'; death: 'runaway' | 'reset' };
  /**
   * Udvidelsespunkt (additivt, v1-kompatibelt): rettigheder fra appens level/konto, fx kosmetik i MASCOT-rummet.
   * Ukendte nøgler ignoreres. Se docs/KONTRAKT.md §Udvidelser og LEVEL-BELONNINGER-PLAN.md, når den findes.
   * Retningen er altid vært → MASCOT; MASCOT giver aldrig noget af værdi tilbage.
   */
  entitlements?: { id: string; kind?: string; source?: string }[];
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
  | { type: 'app.visibility'; payload: { visible: boolean } };

export const HOST_EVENT_TYPES = [
  'account.changed', 'level.changed', 'unlocks.changed', 'order.paid', 'order.refunded',
  'drop.upcoming', 'drop.opened', 'cart.changed', 'app.visibility',
] as const;

export type NavTarget = 'drops' | 'product' | 'account';

/** MASCOT → vært (CustomEvent på elementet + samme navn over broen). */
export interface MascotEventMap {
  'mascot:ready': { version: string; contract: number };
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
