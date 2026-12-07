/**
 * Demo af kontrakt 1.1 (kortet åbner rum). Kun i host-demo — findes ikke i pakken.
 * Stykkerne er navnene fra SA-kollektionens fixture (fc-products.json); ingen priser, numre eller grænser opfundet.
 * Signering bruger TEST-nøglen (tests/fixtures) — kun til demo.
 */
import type { Entitlements, PieceRef, LevelInfo } from '../../src/host/contract';
import { canonical } from '../../src/rewards/sig';
import testKey from '../../tests/fixtures/TEST-signing-key.json';

const FIXTURE: Omit<PieceRef, 'orderRef' | 'at'>[] = [
  { key: 'tee-1312-1', number: '01', title: '1312 TEE', colorway: 'SORT', category: 'tee' },
  { key: 'tee-rrr-2', number: '03', title: 'REAL RECOGNIZE REAL TEE', colorway: 'HVID', category: 'tee' },
  { key: 'trap-hoodie-1', number: '08', title: 'TRAPHOUSE HOODIE', colorway: 'SORT', category: 'hoodie' },
  { key: 'jeans-1', number: '13', title: 'JEANS', colorway: 'SORT DENIM', category: 'jeans' },
  { key: 'stickers-1', number: '18', title: 'STICKER-PAKKE', category: 'stickers' },
];
const NAMES: Record<string, string[]> = { a: ['', 'VISITOR', 'READER', 'KEEPER', 'KEY HOLDER'], b: ['', 'LISTED', 'ARCHIVED', 'VAULT', 'KEYHOLDER'] };
interface Acct { id: string; peak: number; pieces: PieceRef[]; openings: { id: string; at: string }[]; n: number }
// Demo-"serveren" husker konti i sessionStorage, så genindlæsning ligner en rigtig app.
const accts: Record<string, Acct> = JSON.parse(sessionStorage.getItem('demo-accts') || '{}');
const save = () => sessionStorage.setItem('demo-accts', JSON.stringify(accts));
let cur: Acct | null = null, online = true;
const $ = (id: string) => document.getElementById(id) as HTMLSelectElement;
const demo = () => (window as any).demo as { send(e: any): void; targets(): { configure(c: any): void }[] };

function levels(): LevelInfo[] { return [1, 2, 3, 4].map(i => ({ index: i, name: NAMES[$('c-names').value][i], invitationOnly: i === 4 })); }
function now(): string { return new Date().toISOString(); }
function ent(): Entitlements | null {
  if (!cur) return null;
  const idx = +$('c-level').value, peakSel = $('c-peak').value;
  cur.peak = Math.max(cur.peak, idx, peakSel ? +peakSel : 0);
  return { v: 1, issuedAt: now(), level: { index: idx, name: NAMES[$('c-names').value][idx] || '', peakIndex: cur.peak }, pieces: cur.pieces, openings: cur.openings, yourOpensAt: idx >= 2 ? new Date(Date.now() + 2 * 3600e3).toISOString() : null };
}
function push() {
  save();
  if (!online || !cur) return;
  const e = ent()!;
  demo().targets().forEach(t => t.configure({ levels: levels() }));
  demo().send({ type: 'entitlements.changed', payload: { entitlements: e } });
}
function login(id: string) {
  cur = accts[id] ||= { id, peak: 0, pieces: [], openings: [], n: 0 };
  if (+$('c-level').value === 0) $('c-level').value = '1';
  save();
  demo().targets().forEach(t => t.configure({ account: { id, ageConfirmed: true }, levels: levels(), entitlements: ent()! }));
}
async function signed(e: Entitlements, broken = false): Promise<Entitlements> {
  const key = await crypto.subtle.importKey('jwk', (testKey as any).jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const { sig: _s, ...rest } = e;
  const s = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(canonical(rest))));
  let b = btoa(String.fromCharCode(...s)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  if (broken) b = (b[0] === 'A' ? 'B' : 'A') + b.slice(1);
  return { ...e, sig: b };
}
const A: Record<string, () => void | Promise<void>> = {
  acctA: () => login('demo-konto-A'),
  acctB: () => login('demo-konto-B'),
  buy: () => { if (!cur) return; const f = FIXTURE[cur.n++ % FIXTURE.length]; cur.pieces = [...cur.pieces, { ...f, orderRef: 'ORD-' + cur.n, at: now() }]; demo().send({ type: 'order.paid', payload: { orderRef: 'ORD-' + cur.n, lines: [{ sku: f.key, category: f.category }] } }); push(); },
  refund: () => { if (!cur || !cur.pieces.length) return; const last = cur.pieces[cur.pieces.length - 1]; cur.pieces = cur.pieces.slice(0, -1); demo().send({ type: 'order.refunded', payload: { orderRef: last.orderRef } }); push(); },
  opening: () => { if (!cur) return; const id = 'opening-' + (cur.openings.length + 1); cur.openings = [...cur.openings, { id, at: now() }]; demo().send({ type: 'drop.opened', payload: { id } }); push(); },
  offline: () => { online = !online; document.getElementById('c-off')!.textContent = online ? 'NET: TIL' : 'NET: FRA'; if (online) push(); },
  badsig: async () => { const e = ent(); if (e) demo().send({ type: 'entitlements.changed', payload: { entitlements: await signed(e, true) } }); },
  signed: async () => { const e = ent(); if (e) demo().send({ type: 'entitlements.changed', payload: { entitlements: await signed(e) } }); },
  foreign: () => { window.postMessage({ v: 1, ns: 'sa-mascot', type: 'entitlements.changed', payload: { entitlements: { ...ent(), level: { index: 4, name: 'FREMMED', peakIndex: 4 } } } }, '*'); },
};
document.querySelectorAll<HTMLButtonElement>('[data-cv]').forEach(b => b.addEventListener('click', () => A[b.dataset.cv!]()));
for (const id of ['c-level', 'c-peak', 'c-names']) $(id).addEventListener('change', push);
(window as any).card = { A, push, login, ent, accts: () => accts, signed };
