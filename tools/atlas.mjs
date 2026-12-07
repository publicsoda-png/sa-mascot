#!/usr/bin/env node
// tools/atlas — gamle sprite-ark (én lang række, 384 px celler) → WebP-gitteratlas (højst 4096 px pr. side) + meta.json.
// Måler figurindhold pr. celle mod kanon 340/384 og rapporterer afvigelser over 5 %.
// Stills (1024 px) → 384 px WebP. Kør: pnpm atlas   (kræver ImageMagick 7: `magick`)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, basename } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const SRC = join(ROOT, 'assets-src/legacy'); // rå kopier af de gamle ark (gitignoreret, genskabes fra mummy-tamagotchi/assets)
const OUT = join(ROOT, 'assets/legacy');
const CELL = 384, MAXW = 4096, COLS = Math.floor(MAXW / CELL), CANON = 340;
const Q = process.env.ATLAS_Q || '72';
const mk = (...a) => execFileSync('magick', a, { maxBuffer: 1 << 28 }).toString().trim();

const meta = JSON.parse(readFileSync(join(SRC, 'sheets/meta.json'), 'utf8'));
mkdirSync(join(OUT, 'atlas'), { recursive: true });
mkdirSync(join(OUT, 'stills'), { recursive: true });
const tmp = join(ROOT, '.atlas-tmp'); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp);

const out = { cell: CELL, content: CANON, anims: {}, stills: {} };
const afvig = [];
for (const [name, m] of Object.entries(meta)) {
  const sheet = join(SRC, 'sheets', name + '.png');
  // del arket i celler
  mk(sheet, '+repage', '-crop', `${CELL}x${CELL}`, '+repage', join(tmp, `${name}_%03d.png`));
  const frames = readdirSync(tmp).filter(f => f.startsWith(name + '_')).sort();
  // mål indhold (største dimension af alfa-bbox)
  let maxd = 0;
  for (const f of frames) {
    const bb = mk(join(tmp, f), '-alpha', 'extract', '-threshold', '10%', '-format', '%@', 'info:');
    const mt = /^(\d+)x(\d+)/.exec(bb); if (mt) maxd = Math.max(maxd, +mt[1], +mt[2]);
  }
  const dev = (maxd - CANON) / CANON;
  if (Math.abs(dev) > 0.05) afvig.push(`${name}: max indhold ${maxd}px (${(dev * 100).toFixed(1)} % fra ${CANON})`);
  const cols = Math.min(COLS, frames.length), rows = Math.ceil(frames.length / cols);
  const file = `atlas/${name}.webp`;
  const args = ['-background', 'none'];
  for (let r = 0; r < rows; r++) {
    const row = frames.slice(r * cols, r * cols + cols).map(f => join(tmp, f));
    args.push('(', ...row, ...(row.length < cols ? ['-size', `${CELL * (cols - row.length)}x${CELL}`, 'xc:none'] : []), '+append', ')');
  }
  args.push('-append', '-quality', Q, '-define', 'webp:alpha-quality=80', '-define', 'webp:method=6', join(OUT, file));
  execFileSync('magick', args);
  out.anims[name] = { file, frames: frames.length, fps: m.fps, cols, rows, maxContent: maxd };
  for (const f of frames) rmSync(join(tmp, f));
}
for (const dir of ['poses', 'expressions']) {
  for (const f of readdirSync(join(SRC, dir)).filter(f => f.endsWith('.png'))) {
    const id = basename(f, '.png').replace(/^(pose|expr)_/, '');
    const key = (dir === 'poses' ? 'pose_' : 'expr_') + id;
    const file = `stills/${key}.webp`;
    mk(join(SRC, dir, f), '-resize', `${CELL}x${CELL}`, '-quality', Q, '-define', 'webp:alpha-quality=85', join(OUT, file));
    out.stills[key] = file;
  }
}
rmSync(tmp, { recursive: true, force: true });
writeFileSync(join(OUT, 'meta.json'), JSON.stringify(out, null, 1));
const size = d => readdirSync(d).reduce((s, f) => s + statSync(join(d, f)).size, 0);
const atlasMB = size(join(OUT, 'atlas')) / 1e6, stillMB = size(join(OUT, 'stills')) / 1e6;
console.log(`atlas: ${atlasMB.toFixed(2)} MB · stills: ${stillMB.toFixed(2)} MB · i alt ${(atlasMB + stillMB).toFixed(2)} MB`);
console.log(afvig.length ? 'Afvigelser > 5 %:\n  ' + afvig.join('\n  ') : 'Ingen afvigelser over 5 %.');
writeFileSync(join(ROOT, 'docs/ATLAS-RAPPORT.txt'), `Kvalitet ${Q}\natlas ${atlasMB.toFixed(2)} MB, stills ${stillMB.toFixed(2)} MB\n` + (afvig.join('\n') || 'Ingen afvigelser over 5 %') + '\n');
