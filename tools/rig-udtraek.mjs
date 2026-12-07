#!/usr/bin/env node
// tools/rig-udtraek — kopierer Frederiks egne vektordele (7 unikke forside-figurer) UÆNDRET til assets/rig/rig.json.
// Stierne konverteres kun fra punktlister til SVG-path-syntaks (samme koordinater, ingen afrunding ud over 3 decimaler
// som ligger under 1/1000 pt). SHA-256 pr. del af de rå punktlister + af den færdige d-streng skrives med,
// så tests/unit/rig.test.ts fejler, hvis en sti nogensinde ændres.
// Kør: pnpm rig
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

export const KIT = '/Users/frederikjensen/Documents/SENSE ARCHIVES/punk-redesign-2026-10-30/maskot-kit';
export const FIGS = [0, 1, 2, 6, 7, 12, 13];
const ROOT = new URL('..', import.meta.url).pathname;
const sha = s => createHash('sha256').update(s).digest('hex');
const f3 = n => +n.toFixed(3);

export function toD(items) {
  let d = '', cur = null;
  const P = p => `${f3(p[0])} ${f3(p[1])}`;
  const same = (a, b) => a && b && Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
  for (const it of items) {
    if (it[0] === 'l') { if (!same(cur, it[1])) d += `M${P(it[1])}`; d += `L${P(it[2])}`; cur = it[2]; }
    else if (it[0] === 'c') { if (!same(cur, it[1])) d += `M${P(it[1])}`; d += `C${P(it[2])} ${P(it[3])} ${P(it[4])}`; cur = it[4]; }
    else if (it[0] === 're') { const r = it[1]; d += `M${P([r[0], r[1]])}H${f3(r[2])}V${f3(r[3])}H${f3(r[0])}Z`; cur = null; }
    else if (it[0] === 'qu') { d += `M${P(it[1])}L${P(it[2])}L${P(it[3])}L${P(it[4])}Z`; cur = null; }
    else throw new Error('ukendt op ' + it[0]);
  }
  return d;
}

export function rawSha(items) { return sha(JSON.stringify(items)); }

function centroid(items) {
  let sx = 0, sy = 0, n = 0;
  for (const it of items) for (const p of it.slice(1)) if (Array.isArray(p) && p.length === 2) { sx += p[0]; sy += p[1]; n++; }
  return [sx / n, sy / n];
}
function bbox(items) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const it of items) for (const p of it.slice(1)) if (Array.isArray(p) && p.length === 2) {
    x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
  }
  return [x0, y0, x1, y1];
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function extract() {
  const dele = JSON.parse(readFileSync(join(KIT, 'stil/dele.json'), 'utf8'));
  const out = { source: 'maskot-kit/kit/tapet_F*.json + stil/dele.json (Frederik, 30-10)', figures: {} };
  for (const n of FIGS) {
    const src = JSON.parse(readFileSync(join(KIT, `kit/tapet_F${n}.json`), 'utf8'));
    const lab = dele[String(n)];
    const parts = src.drawings.map((d, order) => ({
      i: d.i, order, part: lab[String(d.i)] || 'ukendt', type: d.type, fill: d.fill ?? null, stroke: d.stroke ?? null,
      width: d.width, d: toD(d.items), sha: rawSha(d.items), c: centroid(d.items).map(f3), bb: bbox(d.items).map(f3),
    }));
    for (const p of parts) p.dsha = sha(p.d);
    // Struktur (kun metadata — stierne røres ikke): øjne↔pupiller, arme, pivoter.
    const of = k => parts.filter(p => p.part === k);
    const mask = of('maske')[0], head = of('hoved')[0];
    const eyes = of('oeje');
    for (const p of of('pupil')) {
      const e = eyes.reduce((a, b) => (dist(b.c, p.c) < dist(a.c, p.c) ? b : a));
      p.eye = e.i;
    }
    for (const p of parts.filter(p => p.part === 'sort_ekstra')) {
      const [x0, y0, x1, y1] = mask.bb; p.group = p.c[0] > x0 && p.c[0] < x1 && p.c[1] > y0 && p.c[1] < y1 ? 'face' : 'head';
    }
    const rings = of('ring');
    const bodyC = rings.length ? [rings.reduce((s, r) => s + r.c[0], 0) / rings.length, rings.reduce((s, r) => s + r.c[1], 0) / rings.length] : head.c;
    // arme: 2-means på armled+luffe, startet i lufferne
    const limbs = parts.filter(p => p.part === 'armled' || p.part === 'luffe');
    const mitts = of('luffe');
    let centers = mitts.slice(0, 2).map(m => m.c.slice());
    if (centers.length === 1) centers = [centers[0]];
    for (let it = 0; it < 6 && centers.length; it++) {
      const sums = centers.map(() => [0, 0, 0]);
      for (const l of limbs) {
        const k = centers.map((c, j) => [dist(c, l.c), j]).sort((a, b) => a[0] - b[0])[0][1];
        l.arm = k; sums[k][0] += l.c[0]; sums[k][1] += l.c[1]; sums[k][2]++;
      }
      centers = sums.map((s, j) => (s[2] ? [s[0] / s[2], s[1] / s[2]] : centers[j]));
    }
    const arms = centers.map((_, k) => {
      const mem = limbs.filter(l => l.arm === k);
      const root = mem.reduce((a, b) => (dist(b.c, bodyC) < dist(a.c, bodyC) ? b : a));
      // forreste arm = den der i kilden males efter hovedet
      const front = mem.some(m => m.order > head.order);
      return { k, pivot: root.c, front, members: mem.map(m => m.i) };
    });
    const allBB = parts.reduce((b, p) => [Math.min(b[0], p.bb[0]), Math.min(b[1], p.bb[1]), Math.max(b[2], p.bb[2]), Math.max(b[3], p.bb[3])], [1e9, 1e9, -1e9, -1e9]);
    const neck = [f3(head.c[0] + (bodyC[0] - head.c[0]) * 0.55), f3(head.c[1] + (bodyC[1] - head.c[1]) * 0.55)];
    out.figures['F' + n] = {
      bbox: allBB.map(f3), headC: head.c, maskBB: mask.bb, bodyC: bodyC.map(f3), neck, arms,
      parts: parts.map(({ c, ...p }) => ({ ...p, c })),
    };
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = extract();
  mkdirSync(join(ROOT, 'assets/rig'), { recursive: true });
  writeFileSync(join(ROOT, 'assets/rig/rig.json'), JSON.stringify(out));
  const n = Object.values(out.figures).reduce((s, f) => s + f.parts.length, 0);
  console.log(`rig.json: ${Object.keys(out.figures).length} figurer, ${n} dele, ${(JSON.stringify(out).length / 1024).toFixed(1)} KB`);
}
