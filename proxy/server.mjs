#!/usr/bin/env node
/**
 * MASCOT-proxy — MOCK (standard). Svarer fra samme replikbank som den lokale hjerne med 200–900 ms ventetid.
 * Fejlveje til tests: /fejl/<timeout|500|refusal|badjson>/v1/mascot/... eller ?fejl=...
 * Live-udgaven (Claude via Anthropic SDK) bygges først i F4 og kræver Frederiks ja — den findes ikke her.
 * Ingen nøgler, ingen database, ingen log af kroppe. Port: MASCOT_PORT (standard 4020).
 */
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const PORT = +(process.env.MASCOT_PORT || 4020);
const banks = Object.fromEntries(['en', 'da'].map(l => [l, JSON.parse(readFileSync(new URL(`../src/brain/bank.${l}.json`, import.meta.url), 'utf8'))]));
const DAILY_CAP = 6;
const perSession = new Map(); // session → {day, n}
export const lastBodies = [];

const ICONS = new Set(['food', 'clean', 'sleep', 'meds', 'play', 'heart', 'sparkle', 'clock', 'drop', 'box', 'sticker', 'sun', 'moon', 'cloud', 'question', 'exclaim', 'coin', 'home', 'archive', 'star', 'dots']);

function pick(lang, sit, summary) {
  const b = banks[lang] || banks.en;
  const lines = (b.lines[sit] || b.lines.idle).filter(l => !l.includes('{')); // mock: kun linjer uden skabelon
  const raw = lines[Math.floor(Math.random() * lines.length)] || '…~dots';
  const [text, icons = ''] = raw.split('~');
  return {
    ttlMs: 3600,
    bubble: { icons: icons.split(',').filter(i => ICONS.has(i)).slice(0, 3), text: text.slice(0, 40) },
    ...(summary && summary.bond >= 3 ? { emote: 'heart' } : {}),
  };
}

function cors(res) {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-methods', 'POST, OPTIONS, GET');
  res.setHeader('access-control-allow-headers', 'content-type');
}

const server = createServer((req, res) => {
  cors(res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, 'http://x');
  let path = url.pathname;
  let fejl = url.searchParams.get('fejl');
  const m = /^\/fejl\/([a-z0-9]+)(\/.*)$/.exec(path);
  if (m) { fejl = m[1]; path = m[2]; }
  if (req.method === 'GET' && path === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"ok":true,"mode":"mock"}'); }
  if (req.method === 'GET' && path === '/debug/last') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(lastBodies.slice(-20))); }
  if (req.method !== 'POST' || !['/v1/mascot/intent', '/v1/mascot/log'].includes(path)) { res.writeHead(404); return res.end(); }
  let body = '';
  req.on('data', c => { body += c; if (body.length > 16_000) req.destroy(); });
  req.on('end', () => {
    let j = null;
    try { j = JSON.parse(body); } catch { res.writeHead(400); return res.end(); }
    lastBodies.push(j); if (lastBodies.length > 50) lastBodies.shift();
    const sess = String(j.session || 'anon');
    const day = new Date().toDateString();
    const c = perSession.get(sess) || { day, n: 0 };
    if (c.day !== day) { c.day = day; c.n = 0; }
    if (++c.n > DAILY_CAP) { perSession.set(sess, c); res.writeHead(429); return res.end(); }
    perSession.set(sess, c);
    const delay = 200 + Math.random() * 700;
    if (fejl === 'timeout') return setTimeout(() => { try { res.writeHead(200, { 'content-type': 'application/json' }); res.end('{}'); } catch { /* */ } }, 8000);
    setTimeout(() => {
      if (fejl === '500') { res.writeHead(500); return res.end(); }
      if (fejl === 'refusal') { res.writeHead(204); return res.end(); }
      res.writeHead(200, { 'content-type': 'application/json' });
      if (fejl === 'badjson') return res.end('{"intent": {"bubble": ');
      res.end(JSON.stringify({ intent: pick(j.lang, j.situation, j.summary), source: 'mock' }));
    }, delay);
  });
});

if (process.env.MASCOT_LIVE === '1') {
  console.error('MASCOT_LIVE=1 er ikke bygget (F4 kræver Frederiks ja). Kører som mock.');
}
server.listen(PORT, () => console.log(`MASCOT mock-proxy på http://localhost:${PORT} (mock)`));
