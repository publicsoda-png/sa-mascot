#!/usr/bin/env node
// tools/rewards-tjek — validerer assets/rewards/*.json (skema, unikke id'er, alle rum i stigen findes, motiver findes som fil,
// primitiver på hvidlisten, linjer i multipla af 45°, cirkler kun i vault). Exit 1 ved fejl.
import { readFileSync, existsSync } from 'node:fs';
const A = new URL('../assets/', import.meta.url).pathname;
const j = f => JSON.parse(readFileSync(A + f, 'utf8'));
export function check() {
  const errs = [];
  const ladder = j('rewards/ladder.json'), rooms = j('rewards/rooms.json'), pieces = j('rewards/pieces.json');
  if (ladder.v !== 1 || !['peak', 'current'].includes(ladder.roomsFollow)) errs.push('ladder: v/roomsFollow');
  const ids = rooms.rooms.map(r => r.id);
  if (new Set(ids).size !== ids.length) errs.push('rooms: dublet-id');
  const idx = ladder.tiers.map(t => t.index);
  if (new Set(idx).size !== idx.length) errs.push('ladder: dublet-indeks');
  idx.forEach((v, i) => { if (i && v <= idx[i - 1]) errs.push('ladder: indeks ikke stigende'); });
  for (const r of [ladder.guest.room, ...ladder.tiers.map(t => t.room)]) if (!ids.includes(r)) errs.push(`ladder: rum ${r} findes ikke`);
  let prevSlots = ladder.guest.wallSlots;
  for (const t of ladder.tiers) {
    if (t.wallSlots < prevSlots) errs.push(`ladder: vægpladser falder ved ${t.index}`); prevSlots = t.wallSlots;
    if (!/^[IVX]+$/.test(t.seal?.numeral || '')) errs.push(`ladder: segl ${t.index}`);
  }
  const OK = new Set(['line', 'rect', 'circle', 'label']);
  for (const r of rooms.rooms) {
    if (r.wall.length < (ladder.tiers.find(t => t.room === r.id)?.wallSlots ?? ladder.guest.wallSlots)) errs.push(`rooms: ${r.id} har for få vægpladser`);
    for (const p of r.prims) {
      if (!OK.has(p.t)) errs.push(`rooms: ${r.id} ukendt primitiv ${p.t}`);
      if (p.t === 'circle' && r.id !== 'vault') errs.push(`rooms: cirkel uden for vault (${r.id})`);
      if (p.t === 'line') {
        const a = (Math.atan2(p.y2 - p.y1, p.x2 - p.x1) * 180) / Math.PI;
        const m = ((a % 45) + 45) % 45;
        if (Math.min(m, 45 - m) > 0.01) errs.push(`rooms: ${r.id} linje ${a.toFixed(1)}° er ikke et multiplum af 45°`);
      }
      if ('d' in p) errs.push(`rooms: ${r.id} frihåndssti`);
    }
  }
  for (const rule of pieces.rules) if (rule.motif && !existsSync(`${A}graffiti/${rule.motif}.png`)) errs.push(`pieces: motiv ${rule.motif} findes ikke`);
  if (!pieces.rules.at(-1)?.match?.any) errs.push('pieces: sidste regel skal være {any:true}');
  return errs;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const e = check();
  console.log(e.length ? e.join('\n') : 'rewards-tjek: 0 fejl');
  process.exit(e.length ? 1 : 0);
}
