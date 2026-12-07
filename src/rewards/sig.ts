import type { Entitlements } from '../host/contract';

/** Kanonisk JSON (sorterede nøgler, rekursivt) — samme i værktøj og klient. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v as object).sort().filter(k => (v as any)[k] !== undefined).map(k => `${JSON.stringify(k)}:${canonical((v as any)[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

function b64urlToBytes(s: string): Uint8Array<ArrayBuffer> {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const out = new Uint8Array(new ArrayBuffer(b.length));
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

/**
 * ES256-verifikation af en entitlements-pakke (WebCrypto).
 * 'unsigned' = ingen sig (accepteres kun fra betroet vært); 'ok'; 'bad'.
 */
export async function verifyEntitlements(e: Entitlements, jwk: JsonWebKey | null): Promise<'unsigned' | 'ok' | 'bad'> {
  if (!e.sig) return 'unsigned';
  if (!jwk || typeof crypto === 'undefined' || !crypto.subtle) return 'bad';
  try {
    const { sig, ...rest } = e;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, b64urlToBytes(sig), new TextEncoder().encode(canonical(rest)));
    return ok ? 'ok' : 'bad';
  } catch { return 'bad'; }
}
