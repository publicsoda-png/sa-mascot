import type { Expression, GestureId, PoseId } from '../brain/intent';
import type { Look } from '../core/view';
import { MOTION_CSS, playWrapperGesture } from './gestures';
import type { Renderer, RendererOptions } from './types';

interface AnimMeta { file: string; frames: number; fps: number; cols: number; rows: number }
export interface LegacyMeta { cell: number; anims: Record<string, AnimMeta>; stills: Record<string, string> }

type Visual = { anim?: string; still?: string; motion?: string };

/** Tilstand → gammelt ark eller still + kode-bevægelse (hungry/angry/sad mangler som loops). */
export const LOOK_VISUAL: Record<Look | 'angry', Visual> = {
  egg: { still: 'pose_hatch', motion: 'm-wobble' },
  gone: {},
  dead: { still: 'expr_critical' },
  sleep: { anim: 'sleep' },
  critical: { anim: 'sick', still: 'expr_critical' },
  sick: { still: 'expr_sick', motion: 'm-shiver' },
  hungry: { still: 'expr_hungry', motion: 'm-slump' },
  sleepy: { anim: 'sleepy', still: 'expr_sleepy' },
  dirty: { still: 'expr_dirty', motion: 'm-sway' },
  sad: { still: 'expr_sad', motion: 'm-slump' },
  bored: { anim: 'idle', still: 'expr_bored' },
  happy: { still: 'expr_happy', motion: 'm-bob' },
  idle: { anim: 'idle', still: 'expr_neutral' },
  chill: { anim: 'sit', still: 'pose_sit' },
  angry: { still: 'expr_angry', motion: 'm-stomp' },
};

const POSE_VISUAL: Record<PoseId, Visual> = {
  idle: { anim: 'idle', still: 'expr_neutral' }, walk: { anim: 'walk', still: 'pose_walk' }, sit: { anim: 'sit', still: 'pose_sit' },
  sleep: { anim: 'sleep', still: 'pose_sleep' }, eat: { anim: 'eat', still: 'pose_eat' }, wash: { anim: 'wash', still: 'pose_wash' },
  wave: { anim: 'wave', still: 'pose_wave' }, cheer: { anim: 'cheer', still: 'pose_cheer' }, dance: { anim: 'dance', still: 'pose_dance' },
  sick: { anim: 'sick', still: 'pose_sick' }, hatch: { anim: 'hatch', still: 'pose_hatch' }, love: { anim: 'love', still: 'expr_love' },
  sleepy: { anim: 'sleepy', still: 'expr_sleepy' }, lookup: { still: 'pose_lookup' },
};

/** Rækkefølge ark hentes i (prioriteret, sekventielt så mobilnettet ikke drukner). */
export const PRELOAD_ORDER = ['idle', 'walk', 'sleep', 'eat', 'wave', 'wash', 'love', 'hatch', 'sit', 'dance', 'cheer', 'sick', 'sleepy'];

let metaPromise: Promise<LegacyMeta> | null = null;
let metaBase = '';
export function loadLegacyMeta(base: string): Promise<LegacyMeta> {
  if (!metaPromise || metaBase !== base) {
    metaBase = base;
    metaPromise = fetch(base + 'legacy/meta.json').then(r => { if (!r.ok) throw new Error('meta ' + r.status); return r.json(); });
  }
  return metaPromise;
}

export class SpriteRenderer implements Renderer {
  readonly skin = 'legacy' as const;
  private root!: HTMLDivElement;
  private wrap!: HTMLDivElement;
  private motion!: HTMLDivElement;
  private img!: HTMLImageElement;
  private sheet!: HTMLDivElement;
  private meta: LegacyMeta | null = null;
  private loaded = new Map<string, Promise<boolean>>();
  private ready = new Set<string>();
  private look: Look | 'angry' = 'idle';
  private pose: PoseId | null = null;
  private exprStill: string | null = null;
  private raf = 0;
  private cur: { name: string; t0: number; meta: AnimMeta } | null = null;
  private reduced: boolean;
  private destroyed = false;

  constructor(private opts: RendererOptions) { this.reduced = !!opts.reducedMotion; }

  mount(host: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'fig fig-legacy' + (this.reduced ? ' reduced' : '');
    this.root.innerHTML = `<style>${MOTION_CSS}
.fig-legacy{position:relative;width:100%;height:100%}
.fig-legacy .w,.fig-legacy .mo{position:absolute;inset:0}
.fig-legacy img,.fig-legacy .sh{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background-repeat:no-repeat;pointer-events:none;user-select:none;-webkit-user-drag:none}
.fig-legacy .sh{display:none}
.fig-legacy.flip .w{transform:scaleX(-1)}
</style><div class="w"><div class="mo"><img alt="" draggable="false"><div class="sh"></div></div></div>`;
    this.wrap = this.root.querySelector('.w')!;
    this.motion = this.root.querySelector('.mo')!;
    this.img = this.root.querySelector('img')!;
    this.sheet = this.root.querySelector('.sh')!;
    host.appendChild(this.root);
    loadLegacyMeta(this.opts.assetBase).then(m => {
      if (this.destroyed) return;
      this.meta = m; this.apply();
      // Resten af arkene hentes i baggrunden efter første visning (prioriteret, sekventielt).
      setTimeout(() => this.preload(), 2500);
    }).catch(() => { /* stills virker stadig via standardstier */ this.apply(); });
    this.apply();
  }

  private stillUrl(key: string) {
    const f = this.meta?.stills[key] || `stills/${key}.webp`;
    return this.opts.assetBase + 'legacy/' + f;
  }

  private ensure(name: string): Promise<boolean> {
    if (!this.meta?.anims[name]) return Promise.resolve(false);
    let p = this.loaded.get(name);
    if (!p) {
      p = new Promise<boolean>(res => {
        const im = new Image();
        im.onload = () => { this.ready.add(name); res(true); if (!this.destroyed) this.apply(); };
        im.onerror = () => res(false);
        im.src = this.opts.assetBase + 'legacy/' + this.meta!.anims[name].file;
      });
      this.loaded.set(name, p);
    }
    return p;
  }

  private async preload() {
    for (const n of PRELOAD_ORDER) { if (this.destroyed) return; await this.ensure(n); }
  }

  private visual(): Visual {
    if (this.pose) return POSE_VISUAL[this.pose] || {};
    if (this.exprStill) return { still: this.exprStill };
    return LOOK_VISUAL[this.look] || {};
  }

  private apply() {
    if (!this.root) return;
    const v = this.visual();
    this.motion.className = 'mo ' + (v.motion || '');
    this.root.style.visibility = v.anim || v.still ? 'visible' : 'hidden';
    if (v.anim && this.meta?.anims[v.anim]) {
      if (this.ready.has(v.anim)) { this.startAnim(v.anim); return; }
      this.ensure(v.anim);
    }
    this.stopAnim();
    if (v.still) {
      const u = this.stillUrl(v.still);
      if (this.img.getAttribute('src') !== u) this.img.src = u;
    }
  }

  private startAnim(name: string) {
    const meta = this.meta!.anims[name];
    if (this.cur?.name === name) return;
    this.cur = { name, t0: performance.now(), meta };
    this.sheet.style.backgroundImage = `url("${this.opts.assetBase}legacy/${meta.file}")`;
    this.sheet.style.backgroundSize = `${meta.cols * 100}% ${meta.rows * 100}%`;
    this.sheet.style.display = 'block';
    this.img.style.display = 'none';
    cancelAnimationFrame(this.raf);
    let last = -1;
    const tick = (now: number) => {
      if (!this.cur || this.destroyed) return;
      const m = this.cur.meta;
      const f = this.reduced ? 0 : Math.floor(((now - this.cur.t0) / 1000) * m.fps) % m.frames;
      if (f !== last) {
        last = f;
        const c = f % m.cols, r = Math.floor(f / m.cols);
        this.sheet.style.backgroundPosition = `${m.cols > 1 ? (c / (m.cols - 1)) * 100 : 0}% ${m.rows > 1 ? (r / (m.rows - 1)) * 100 : 0}%`;
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  private stopAnim() {
    cancelAnimationFrame(this.raf); this.cur = null;
    if (this.sheet) { this.sheet.style.display = 'none'; this.img.style.display = 'block'; }
  }

  setLook(look: Look | 'angry') { this.look = look; this.exprStill = null; this.apply(); }
  setPose(pose: PoseId | null) { this.pose = pose; this.apply(); }
  setExpression(e: Partial<Expression>) {
    // LEGACY kan kun vælge nærmeste still.
    const v = e.valence ?? 0, a = e.arousal ?? 0, lid = e.lid ?? 0;
    this.exprStill = v > 0.5 ? 'expr_happy' : a > 0.5 && v < -0.3 ? 'expr_angry' : v < -0.5 ? 'expr_sad' : lid > 0.5 ? 'expr_sleepy' : a > 0.6 ? 'expr_surprised' : null;
    this.apply();
  }
  playGesture(g: GestureId) { return playWrapperGesture(this.motion.parentElement as HTMLElement, g, this.reduced); }
  lookAt(x: number | null) {
    if (this.reduced || x === null) { this.wrap.style.rotate = ''; return; }
    this.wrap.style.rotate = `${Math.max(-1, Math.min(1, x)) * 3}deg`;
  }
  setFacing(dir: 1 | -1) { this.root.classList.toggle('flip', dir === -1); }
  setReducedMotion(on: boolean) { this.reduced = on; this.root?.classList.toggle('reduced', on); }
  setScale(s: number) { this.root.style.transform = `scale(${s})`; }
  destroy() { this.destroyed = true; cancelAnimationFrame(this.raf); this.root?.remove(); }
}
