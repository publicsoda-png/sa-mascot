import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { paintOrder, groupOf, type RigData } from '../../src/render/rig';
// @ts-ignore — værktøjet er ren JS
import { toD, rawSha, KIT, FIGS } from '../../tools/rig-udtraek.mjs';

const rig: RigData = JSON.parse(readFileSync(new URL('../../assets/rig/rig.json', import.meta.url), 'utf8'));
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

describe('rig — Frederiks dele er uændrede', () => {
  it('alle 7 grundfigurer findes', () => {
    expect(Object.keys(rig.figures).sort()).toEqual(FIGS.map((n: number) => 'F' + n).sort());
  });
  it('d-strengen matcher sin gemte SHA-256 (ingen sti redigeret i rig.json)', () => {
    for (const f of Object.values(rig.figures)) for (const p of f.parts) expect(sha(p.d), `${p.i}`).toBe(p.dsha);
  });
  it.runIf(existsSync(KIT))('stierne er identiske med kilden i maskot-kit (rå SHA + samme d)', () => {
    for (const n of FIGS) {
      const src = JSON.parse(readFileSync(`${KIT}/kit/tapet_F${n}.json`, 'utf8'));
      const f = rig.figures['F' + n];
      expect(f.parts.length).toBe(src.drawings.length);
      for (const d of src.drawings) {
        const p = f.parts.find(x => x.i === d.i)!;
        expect(p.sha).toBe(rawSha(d.items));
        expect(p.d).toBe(toD(d.items));
        expect(p.fill).toBe(d.fill ?? null);
      }
    }
  });
  it('ansigtet (maske, øjne, pupiller) males altid sidst — ingen lemmer over ansigtet', () => {
    for (const [k, f] of Object.entries(rig.figures)) {
      const order = paintOrder(f);
      const firstFace = order.findIndex(p => groupOf(f, p) === 'face');
      expect(firstFace, k).toBeGreaterThan(0);
      expect(order.slice(firstFace).every(p => groupOf(f, p) === 'face'), k).toBe(true);
      expect(order.slice(firstFace).some(p => p.part === 'maske'), k).toBe(true);
      expect(order[order.length - 1].part, k).toBe('pupil');
    }
  });
  it('kun to farver i delene', () => {
    for (const f of Object.values(rig.figures)) for (const p of f.parts) {
      expect([null, 'white', 'black']).toContain(p.fill);
      expect([null, 'black']).toContain(p.stroke);
    }
  });
});
