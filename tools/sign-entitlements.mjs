#!/usr/bin/env node
// tools/sign-entitlements — TEST-nøglepar og signering af entitlements (ES256, kanonisk JSON uden sig).
//   node tools/sign-entitlements.mjs keygen          → tests/fixtures/TEST-signing-key.json + assets/rewards/pubkey.json
//   node tools/sign-entitlements.mjs sign <fil.json> → skriver signeret pakke til stdout
// Den rigtige private nøgle hører hjemme i sa-core (appens server), ALDRIG i klienten eller dette repo.
import { webcrypto as C } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const ROOT = new URL('../', import.meta.url).pathname;
export function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}
export async function sign(ent, privJwk) {
  const { sig, ...rest } = ent;
  const key = await C.subtle.importKey('jwk', privJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const s = new Uint8Array(await C.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(canonical(rest))));
  return { ...rest, sig: Buffer.from(s).toString('base64url') };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, file] = process.argv.slice(2);
  if (cmd === 'keygen') {
    const kp = await C.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const priv = await C.subtle.exportKey('jwk', kp.privateKey), pub = await C.subtle.exportKey('jwk', kp.publicKey);
    writeFileSync(ROOT + 'tests/fixtures/TEST-signing-key.json', JSON.stringify({ note: 'TEST-NØGLE — kun til mock og tests. Ikke en hemmelighed; aldrig i produktion.', jwk: priv }, null, 1));
    writeFileSync(ROOT + 'assets/rewards/pubkey.json', JSON.stringify({ note: 'TEST-nøgle. Erstattes af sa-cores offentlige nøgle.', test: true, jwk: pub }, null, 1));
    console.log('nøglepar skrevet');
  } else if (cmd === 'sign') {
    const priv = JSON.parse(readFileSync(ROOT + 'tests/fixtures/TEST-signing-key.json', 'utf8')).jwk;
    console.log(JSON.stringify(await sign(JSON.parse(readFileSync(file, 'utf8')), priv)));
  } else console.log('brug: keygen | sign <fil>');
}
