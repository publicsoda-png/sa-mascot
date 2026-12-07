import type { Expression, GestureId, PoseId } from '../brain/intent';
import { expressionOf, type Look } from '../core/view';
import type { Renderer, RendererOptions } from './types';

/**
 * RigRenderer — SVG-dukke af Frederiks egne vektordele (assets/rig/rig.json, udtrukket uændret af tools/rig-udtraek).
 * Regler: dele må kun flyttes, drejes, skaleres og maskes. Ingen sti redigeres, ingen ny form tegnes.
 * Mimik = pupiller + hovedhældning. Ansigt (maske, øjne, pupiller) males altid sidst og vises forfra.
 * Hvid sticker-kontur = samme stier bag figuren med bred hvid streg.
 */
export interface RigPart {
  i: number; order: number; part: string; type: string; fill: string | null; stroke: string | null; width: number;
  d: string; sha: string; dsha: string; c: [number, number]; bb: [number, number, number, number]; eye?: number; group?: string;
}
export interface RigFigure {
  bbox: [number, number, number, number]; headC: [number, number]; maskBB: number[]; bodyC: [number, number]; neck: [number, number];
  arms: { k: number; pivot: [number, number]; front: boolean; members: number[] }[];
  parts: RigPart[];
}
export interface RigData { figures: Record<string, RigFigure> }

const FACE = new Set(['maske', 'oeje', 'pupil']);
const HEAD = new Set(['hoved', 'haette', 'haette_ekstra', 'soem']);
export function groupOf(fig: RigFigure, p: RigPart): string {
  if (p.part === 'sort_ekstra') return p.group === 'face' ? 'face' : 'head';
  if (FACE.has(p.part)) return 'face';
  if (HEAD.has(p.part)) return 'head';
  const arm = fig.arms.find(a => a.members.includes(p.i));
  if (arm) return 'arm' + arm.k;
  return 'body';
}

/** Malerrækkefølge: kildens rækkefølge for alt andet end ansigtet; ansigtet altid sidst (ingen lemmer over ansigtet). */
export function paintOrder(fig: RigFigure): RigPart[] {
  const rest = fig.parts.filter(p => groupOf(fig, p) !== 'face').sort((a, b) => a.order - b.order);
  const face = fig.parts.filter(p => groupOf(fig, p) === 'face').sort((a, b) => a.order - b.order);
  const masks = face.filter(p => p.part === 'maske' || p.part === 'sort_ekstra');
  const eyes = face.filter(p => p.part === 'oeje');
  const pupils = face.filter(p => p.part === 'pupil');
  return [...rest, ...masks, ...eyes, ...pupils];
}

/** Grundstillinger fra de 7 forside-figurer. extra = ekstra drejning i planet (fladt klistermærke). */
const BASE: Record<string, { fig: string; extra?: number }> = {
  idle: { fig: 'F13' }, walk: { fig: 'F1' }, sit: { fig: 'F13' }, sleep: { fig: 'F13', extra: -12 }, eat: { fig: 'F13' },
  wash: { fig: 'F13' }, wave: { fig: 'F1' }, cheer: { fig: 'F6' }, dance: { fig: 'F2' }, sick: { fig: 'F13' },
  hatch: { fig: 'F7' }, love: { fig: 'F13' }, sleepy: { fig: 'F13' }, lookup: { fig: 'F0' }, dead: { fig: 'F13', extra: -80 },
};

type Mode = 'idle' | 'walk' | 'sit' | 'sleep' | 'eat' | 'wash' | 'wave' | 'cheer' | 'dance' | 'sick' | 'hatch' | 'love'
  | 'sleepy' | 'lookup' | 'hungry' | 'angry' | 'sad' | 'happy' | 'bored' | 'dirty' | 'egg' | 'dead' | 'chill' | 'gone' | 'critical';

interface Params { tilt: number; gazeX: number; gazeY: number; lid: number; pupilRot: number; armA: number; armB: number; breathe: number; y: number; rot: number; squash: number; scale: number }
const ZERO: Params = { tilt: 0, gazeX: 0, gazeY: 0, lid: 0, pupilRot: 0, armA: 0, armB: 0, breathe: 1, y: 0, rot: 0, squash: 0, scale: 1 };

let rigPromise: Promise<RigData> | null = null;
let rigBase = '';
export function loadRig(base: string): Promise<RigData> {
  if (!rigPromise || rigBase !== base) {
    rigBase = base;
    rigPromise = fetch(base + 'rig/rig.json').then(r => { if (!r.ok) throw new Error('rig ' + r.status); return r.json(); });
  }
  return rigPromise;
}

const NS = 'http://www.w3.org/2000/svg';
let uid = 0;

interface Built {
  svg: SVGSVGElement; fig: RigFigure; key: string; up: number; armSign: number[];
  head: SVGGElement[]; arms: SVGGElement[][]; body: SVGGElement[]; root: SVGGElement;
  pupils: { el: SVGPathElement; c: [number, number]; rx: number; ry: number; side: number }[];
  lids: { el: SVGRectElement; y0: number; h: number }[];
  footY: number; cx: number;
}

export class RigRenderer implements Renderer {
  readonly skin = 'rig' as const;
  private host!: HTMLDivElement;
  private data: RigData | null = null;
  private cache = new Map<string, Built>();
  private cur: Built | null = null;
  private look: Look | 'angry' = 'idle';
  private pose: PoseId | null = null;
  private expr: Partial<Expression> = {};
  private gaze: { x: number; y: number } | null = null;
  private p: Params = { ...ZERO };
  private gestures: { id: GestureId; t0: number; ms: number; done: () => void }[] = [];
  private raf = 0;
  private reduced: boolean;
  private blinkAt = 0;
  private blinkUntil = 0;
  private facing: 1 | -1 = 1;
  private destroyed = false;
  /** Målt billedrate (til test og demo). */
  fps = 0;

  constructor(private opts: RendererOptions) { this.reduced = !!opts.reducedMotion; }

  mount(host: HTMLElement) {
    this.host = document.createElement('div');
    this.host.className = 'fig fig-rig';
    this.host.style.cssText = 'position:relative;width:100%;height:100%';
    host.appendChild(this.host);
    loadRig(this.opts.assetBase).then(d => { if (this.destroyed) return; this.data = d; this.show(); this.loop(); })
      .catch(() => { /* uden rig-data vises intet; UI'et viser fejlkode */ this.host.dispatchEvent(new CustomEvent('rig-error', { bubbles: true, composed: true })); });
  }

  private mode(): Mode {
    if (this.pose) return this.pose;
    return this.look as Mode;
  }

  private baseFor(m: Mode) {
    return BASE[m] || (m === 'egg' ? { fig: 'F7' } : m === 'dead' ? BASE.dead : m === 'chill' ? { fig: 'F13' } : { fig: 'F13' });
  }

  private build(key: string, extra = 0): Built {
    const ck = key + ':' + extra;
    const hit = this.cache.get(ck); if (hit) return hit;
    const fig = this.data!.figures[key];
    const [x0, y0, x1, y1] = fig.bbox;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const v = [fig.headC[0] - fig.bodyC[0], fig.headC[1] - fig.bodyC[1]];
    const ang = (Math.atan2(v[1], v[0]) * 180) / Math.PI;
    const up = -90 - ang + extra;
    const R = Math.max(x1 - x0, y1 - y0) * 0.5 * 1.32;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `${cx - R} ${cy - R} ${2 * R} ${2 * R}`);
    svg.setAttribute('width', '100%'); svg.setAttribute('height', '100%');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.overflow = 'visible';
    const root = document.createElementNS(NS, 'g');
    const upG = document.createElementNS(NS, 'g');
    upG.setAttribute('transform', `rotate(${up.toFixed(2)} ${cx} ${cy})`);
    root.appendChild(upG); svg.appendChild(root);
    const defs = document.createElementNS(NS, 'defs'); svg.appendChild(defs);
    const order = paintOrder(fig);
    const head: SVGGElement[] = [], body: SVGGElement[] = [], arms: SVGGElement[][] = fig.arms.map(() => []);
    const pupils: Built['pupils'] = [], lids: Built['lids'] = [];
    const reg = (g: SVGGElement, grp: string) => {
      if (grp === 'head' || grp === 'face') head.push(g);
      else if (grp.startsWith('arm')) arms[+grp.slice(3)]?.push(g);
      else body.push(g);
    };
    for (const contour of [true, false]) {
      const layer = document.createElementNS(NS, 'g');
      layer.setAttribute('class', contour ? 'contour' : 'ink');
      let g: SVGGElement | null = null, gName = '';
      const eyesDone = new Set<number>();
      for (const p of order) {
        const grp = groupOf(fig, p);
        if (!contour && p.part === 'pupil') continue; // pupiller lægges i øjets klip nedenfor
        if (grp !== gName || !g) { g = document.createElementNS(NS, 'g'); g.dataset.g = grp; layer.appendChild(g); reg(g, grp); gName = grp; }
        const el = document.createElementNS(NS, 'path');
        el.setAttribute('d', p.d);
        el.dataset.part = p.part;
        if (contour) {
          el.setAttribute('fill', p.type === 's' ? 'none' : '#FFFFFF'); el.setAttribute('stroke', '#FFFFFF');
          el.setAttribute('stroke-width', '4.4'); el.setAttribute('stroke-linejoin', 'round'); el.setAttribute('stroke-linecap', 'round');
        } else {
          el.setAttribute('fill', p.fill === 'white' ? '#FFFFFF' : p.fill === 'black' ? '#000000' : 'none');
          el.setAttribute('stroke', '#000000'); el.setAttribute('stroke-width', String(p.width));
          el.setAttribute('stroke-linejoin', 'round');
        }
        g.appendChild(el);
        if (!contour && p.part === 'oeje' && !eyesDone.has(p.i)) {
          eyesDone.add(p.i);
          const id = `sam-eye-${++uid}`;
          const cp = document.createElementNS(NS, 'clipPath'); cp.id = id;
          const cpp = document.createElementNS(NS, 'path'); cpp.setAttribute('d', p.d); cp.appendChild(cpp); defs.appendChild(cp);
          const eg = document.createElementNS(NS, 'g'); eg.setAttribute('clip-path', `url(#${id})`);
          const [ex0, ey0, ex1, ey1] = p.bb;
          const side = p.c[0] < fig.headC[0] ? -1 : 1;
          for (const q of fig.parts.filter(q => q.part === 'pupil' && q.eye === p.i)) {
            const pe = document.createElementNS(NS, 'path');
            pe.setAttribute('d', q.d); pe.setAttribute('fill', '#000000'); pe.setAttribute('stroke', '#000000'); pe.setAttribute('stroke-width', String(q.width));
            pe.dataset.part = 'pupil';
            eg.appendChild(pe);
            pupils.push({ el: pe, c: q.c, rx: (ex1 - ex0) / 2, ry: (ey1 - ey0) / 2, side });
          }
          const lid = document.createElementNS(NS, 'rect');
          lid.setAttribute('x', String(ex0 - 1)); lid.setAttribute('width', String(ex1 - ex0 + 2));
          lid.setAttribute('y', String(ey0 - 1)); lid.setAttribute('height', '0'); lid.setAttribute('fill', '#000000');
          lid.dataset.part = 'lid';
          eg.appendChild(lid);
          lids.push({ el: lid, y0: ey0 - 1, h: ey1 - ey0 + 2 });
          g.appendChild(eg);
        }
      }
      upG.appendChild(layer);
    }
    const rad = (up * Math.PI) / 180;
    const armSign = fig.arms.map(a => {
      const mem = fig.parts.filter(p => a.members.includes(p.i));
      const mc = [mem.reduce((s, p) => s + p.c[0], 0) / mem.length, mem.reduce((s, p) => s + p.c[1], 0) / mem.length];
      const dx = mc[0] - a.pivot[0], dy = mc[1] - a.pivot[1];
      const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
      return rx < 0 ? 1 : -1;
    });
    const footY = fig.bodyC[1] + (fig.bodyC[1] - fig.headC[1]) * 0.6;
    const b: Built = { svg, fig, key, up, armSign, head, arms, body, root, pupils, lids, footY, cx };
    this.cache.set(ck, b);
    return b;
  }

  private show() {
    if (!this.data) return;
    const m = this.mode();
    const base = this.baseFor(m);
    const b = this.build(base.fig, base.extra || 0);
    if (this.cur !== b) {
      this.cur?.svg.remove();
      this.host.appendChild(b.svg);
      this.cur = b;
    }
    this.host.style.visibility = m === 'gone' ? 'hidden' : 'visible';
  }

  /** Mål for parametre ud fra tilstand/pose/udtryk. */
  private target(t: number): Params {
    const m = this.mode();
    const lookExpr = expressionOf((['angry'].includes(m) ? 'idle' : m) as Look);
    const e = { ...lookExpr, gazeX: 0, ...this.expr };
    const q: Params = { ...ZERO, tilt: e.tilt ?? 0, gazeX: e.gazeX ?? 0, gazeY: e.gazeY ?? 0, lid: e.lid ?? 0 };
    const s = (f: number, ph = 0) => (this.reduced ? 0 : Math.sin(t * f * Math.PI * 2 + ph));
    q.breathe = 1 + 0.018 * s(0.35);
    switch (m) {
      case 'happy': case 'love': q.y = -1.2 * Math.abs(s(1.1)); q.armA = q.armB = 25 + 10 * s(1.1); q.gazeY = -0.4; break;
      case 'hungry': q.squash = 0.04; q.armA = q.armB = -12; q.gazeY = 0.7; q.tilt = -0.1 + 0.05 * s(0.3); break;
      case 'angry': q.pupilRot = 24; q.armA = q.armB = 35; q.y = -1.4 * Math.abs(s(1.6)); q.rot = 3 * s(1.6); q.lid = 0.25; break;
      case 'sad': q.squash = 0.03; q.armA = q.armB = -15; q.tilt = -0.28; q.gazeY = 0.8; q.lid = 0.35; q.pupilRot = -14; break;
      case 'sleepy': q.lid = 0.6 + 0.15 * s(0.2); q.rot = 2.5 * s(0.25); q.tilt = 0.3; break;
      case 'sleep': q.lid = 1; q.breathe = 1 + 0.03 * s(0.22); break;
      case 'dead': q.lid = 1; q.breathe = 1; break;
      case 'egg': q.lid = 1; q.scale = 0.82; q.rot = 4 * s(0.5); break;
      case 'walk': q.rot = 5 * s(1.6); q.y = -0.8 * Math.abs(s(1.6)); q.armA = 15 * s(1.6); q.armB = -15 * s(1.6); break;
      case 'sit': case 'chill': q.squash = 0.06; q.lid = Math.max(q.lid, 0.4); q.tilt = 0.2; break;
      case 'eat': q.tilt = 0.12 * s(1.4); q.armA = 30 + 10 * s(1.4); q.gazeY = 0.5; break;
      case 'wash': q.rot = 4 * s(2.2); q.armA = 20 * s(2.2); q.armB = -20 * s(2.2); q.lid = 0.3; break;
      case 'wave': q.armA = 70 + 25 * s(1.6); q.tilt = 0.12; break;
      case 'cheer': q.armA = q.armB = 75 + 10 * s(1.8); q.y = -2.2 * Math.abs(s(1.2)); q.gazeY = -0.5; break;
      case 'dance': q.rot = 9 * s(1); q.armA = 40 + 30 * s(2); q.armB = 40 - 30 * s(2); q.y = -1 * Math.abs(s(2)); break;
      case 'sick': case 'critical': q.rot = this.reduced ? 0 : 0.8 * s(5); q.lid = 0.5; q.tilt = -0.25; q.armA = q.armB = -10; break;
      case 'hatch': q.armA = q.armB = 55; q.y = -1.5 * Math.abs(s(1.2)); break;
      case 'lookup': q.gazeY = -0.9; q.tilt = 0.18; break;
      case 'bored': q.gazeX = 0.6 * Math.sign(s(0.08)); q.lid = 0.4; break;
      case 'dirty': q.rot = 2 * s(0.3); q.gazeY = 0.6; break;
      default: q.armA = q.armB = 3 * s(0.35);
    }
    if (this.expr.arousal !== undefined && this.expr.arousal > 0.6 && this.expr.valence !== undefined && this.expr.valence < -0.3) q.pupilRot = 24;
    if (this.gaze && !['sleep', 'dead', 'egg'].includes(m)) { q.gazeX = this.gaze.x; q.gazeY = this.gaze.y; }
    return q;
  }

  private gestureOffset(now: number, q: Params) {
    this.gestures = this.gestures.filter(g => {
      const k = (now - g.t0) / g.ms;
      if (k >= 1) { g.done(); return false; }
      const w = Math.sin(k * Math.PI);
      const osc = (n: number) => Math.sin(k * Math.PI * 2 * n);
      const r = this.reduced ? 0.2 : 1;
      switch (g.id) {
        case 'nod': q.tilt += 0.25 * osc(2) * r; break;
        case 'shake': q.rot += 6 * osc(3) * r; q.gazeX += 0.6 * osc(3); break;
        case 'jump': q.y -= 9 * w * r; q.armA += 50 * w; q.armB += 50 * w; break;
        case 'shrug': q.armA += 35 * w; q.armB += 35 * w; q.tilt += 0.15 * w; break;
        case 'point': q.armA += 85 * w; break;
        case 'hide': q.scale *= 1 - 0.15 * w; q.lid = Math.max(q.lid, 0.8 * w); break;
        case 'stomp': q.y -= 4 * Math.abs(osc(2)) * r; q.rot += 4 * osc(2) * r; q.pupilRot = 24; break;
        case 'slump': q.squash += 0.06 * w; q.tilt -= 0.2 * w; q.armA -= 20 * w; q.armB -= 20 * w; break;
        case 'shiver': q.rot += 1.5 * Math.sin(k * 60) * r; break;
        case 'wave': q.armA += 70 * w + 20 * osc(3) * w; break;
      }
      return true;
    });
  }

  private loop() {
    let last = performance.now(), frames = 0, acc = 0;
    const tick = (now: number) => {
      if (this.destroyed) return;
      const dt = Math.min(64, now - last); last = now;
      frames++; acc += dt; if (acc >= 1000) { this.fps = Math.round((frames * 1000) / acc); frames = 0; acc = 0; }
      const b = this.cur;
      if (b) {
        const q = this.target(now / 1000);
        this.gestureOffset(now, q);
        // blink
        if (!this.reduced && now > this.blinkAt) { this.blinkUntil = now + 130; this.blinkAt = now + 2200 + Math.random() * 3400; }
        const blink = now < this.blinkUntil && q.lid < 0.9 ? 1 : 0;
        // glid mod målet
        const k = 1 - Math.pow(0.001, dt / 1000 * (this.reduced ? 1 : 4));
        for (const key of Object.keys(q) as (keyof Params)[]) this.p[key] += (q[key] - this.p[key]) * (key === 'y' || key === 'rot' || key.startsWith('arm') ? Math.min(1, k * 3) : k);
        this.draw(b, this.p, blink);
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  private draw(b: Built, p: Params, blink: number) {
    const { neck } = b.fig;
    const tiltDeg = p.tilt * 14;
    const headT = `rotate(${tiltDeg.toFixed(2)} ${neck[0]} ${neck[1]}) translate(0 ${((1 - p.breathe) * 20).toFixed(3)})`;
    for (const g of b.head) g.setAttribute('transform', headT);
    const sy = p.breathe * (1 - p.squash), sx = 1 + p.squash * 0.6;
    const cx = b.fig.bodyC[0], fy = b.footY;
    const bodyT = `translate(${cx} ${fy}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(${-cx} ${-fy})`;
    for (const g of b.body) g.setAttribute('transform', bodyT);
    b.fig.arms.forEach((a, k) => {
      const ang = (k === 0 ? p.armA : p.armB) * b.armSign[k];
      const t = `${bodyT} rotate(${ang.toFixed(2)} ${a.pivot[0]} ${a.pivot[1]})`;
      for (const g of b.arms[k]) g.setAttribute('transform', t);
    });
    // Blik i skærmkoordinater → figurens (oprejste) koordinater
    const rad = (-b.up * Math.PI) / 180;
    const gx = p.gazeX * this.facing, gy = p.gazeY;
    const lx = gx * Math.cos(rad) - gy * Math.sin(rad), ly = gx * Math.sin(rad) + gy * Math.cos(rad);
    for (const pu of b.pupils) {
      const dx = lx * pu.rx * 0.42, dy = ly * pu.ry * 0.38;
      pu.el.setAttribute('transform', `translate(${dx.toFixed(3)} ${dy.toFixed(3)}) rotate(${(p.pupilRot * pu.side).toFixed(1)} ${pu.c[0]} ${pu.c[1]})`);
    }
    const lid = Math.max(0, Math.min(0.88, Math.max(p.lid, blink)));
    for (const l of b.lids) l.el.setAttribute('height', (l.h * lid).toFixed(3));
    const fx = this.facing;
    const [x0, y0, x1, y1] = b.fig.bbox; const ccx = (x0 + x1) / 2, ccy = (y0 + y1) / 2;
    b.root.setAttribute('transform', `translate(0 ${p.y.toFixed(3)}) rotate(${p.rot.toFixed(2)} ${ccx} ${y1}) translate(${ccx} ${ccy}) scale(${(fx * p.scale).toFixed(3)} ${p.scale.toFixed(3)}) translate(${-ccx} ${-ccy})`);
  }

  setLook(look: Look | 'angry') { this.look = look; this.show(); }
  setPose(pose: PoseId | null) { this.pose = pose; this.show(); }
  setExpression(e: Partial<Expression>) { this.expr = { ...e }; }
  playGesture(id: GestureId): Promise<void> {
    const ms = { nod: 700, shake: 520, jump: 620, shrug: 650, point: 900, hide: 1200, stomp: 760, slump: 1400, shiver: 600, wave: 1100 }[id] || 600;
    return new Promise(res => this.gestures.push({ id, t0: performance.now(), ms, done: res }));
  }
  lookAt(x: number | null, y = 0) { this.gaze = x === null ? null : { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) }; }
  setFacing(dir: 1 | -1) { this.facing = dir; }
  setReducedMotion(on: boolean) { this.reduced = on; }
  setScale(s: number) { this.host.style.transform = `scale(${s})`; }
  destroy() { this.destroyed = true; cancelAnimationFrame(this.raf); this.host?.remove(); this.gestures.forEach(g => g.done()); }
}
