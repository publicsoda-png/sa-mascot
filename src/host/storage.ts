import type { StorageAdapter } from './contract';
import { LEGACY_KEY, STATE_KEY, type MascotState } from '../core/state';

const DB = 'sa-mascot', STORE = 'kv';

function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') return rej(new Error('no idb'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

/** Lokal lagring: IndexedDB med localStorage som reserve. Læser også den gamle `sa_mummy_v1`. */
export class LocalStorageAdapter implements StorageAdapter {
  private db: Promise<IDBDatabase | null>;
  constructor(private key = STATE_KEY) {
    this.db = idb().catch(() => null);
  }
  async load(): Promise<unknown | null> {
    const db = await this.db;
    let v: unknown = null;
    if (db) {
      v = await new Promise(res => {
        try {
          const r = db.transaction(STORE).objectStore(STORE).get(this.key);
          r.onsuccess = () => res(r.result ?? null); r.onerror = () => res(null);
        } catch { res(null); }
      });
    }
    // localStorage skrives synkront ved hver gemning; IndexedDB kan halte (fx ved hurtig genindlæsning). Nyeste vinder.
    const ls = readLS(this.key) as { lastSeen?: number } | null;
    if (!v || (ls && (ls.lastSeen || 0) > ((v as any).lastSeen || 0))) v = ls ?? v;
    if (!v && this.key === STATE_KEY) v = readLS(LEGACY_KEY);
    return v;
  }
  async save(state: unknown): Promise<void> {
    try { localStorage.setItem(this.key, JSON.stringify(state)); } catch { /* fuld eller privat tilstand */ }
    const db = await this.db;
    if (!db) return;
    await new Promise<void>(res => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(state, this.key);
        tx.oncomplete = () => res(); tx.onerror = () => res();
      } catch { res(); }
    });
  }
}

function readLS(k: string): unknown | null {
  try { const raw = localStorage.getItem(k); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

/** Lager i hukommelsen (tests, peek uden lager). */
export class MemoryStorage implements StorageAdapter {
  constructor(public value: unknown = null) {}
  async load() { return this.value; }
  async save(s: unknown) { this.value = structuredClone(s); }
}

/** Gæst → konto: nyeste lastSeen vinder, stickers og unlocks lægges sammen (plan §5.2). */
export function mergeStates(a: MascotState | null, b: MascotState | null): MascotState | null {
  if (!a) return b; if (!b) return a;
  const win = (a.lastSeen >= b.lastSeen ? a : b);
  const out = structuredClone(win);
  out.stickers = [...new Set([...a.stickers, ...b.stickers])];
  out.unlocks = [...new Set([...a.unlocks, ...b.unlocks])];
  out.milestones = [...new Set([...a.milestones, ...b.milestones])];
  // Kortet (rum, plader) flettes aldrig: kontoens kort gælder (b = konto).
  if (b.card) out.card = structuredClone(b.card);
  return out;
}
