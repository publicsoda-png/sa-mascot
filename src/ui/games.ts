import type { Texts } from './text';
import type { Sound } from './sound';
import type { Renderer } from '../render/types';
import { SCRAP_SVG } from './icons';
import { SPARK_SVG } from './styles';

/** Port af de tre minispil fra game.js:403-567 med fælles ramme. Færdighedsspil om ✦ — værdiløs uden for rummet. */
export type GameKind = 'says' | 'jump' | 'tap';
export const GAME_KINDS: GameKind[] = ['jump', 'says', 'tap'];

export interface GameHost {
  screen: HTMLElement;
  t: Texts;
  sound: Sound;
  reduced: boolean;
  random: () => number;
  makeFigure(pose: 'walk' | 'idle'): { el: HTMLElement; r: Renderer };
  figureImg(): string;
  onFinish(kind: GameKind, score: number, quit: boolean): void;
}

interface Frame { score: number; alive: boolean; timers: ReturnType<typeof setTimeout>[]; raf: number; cleanup: (() => void)[] }

export function startGame(kind: GameKind, h: GameHost) {
  const t = h.t.games;
  const meta = { jump: [t.jump, t.jumpSub, '♥♥♥'], says: [t.says, t.saysSub, `${t.round} 1`], tap: [t.tap, t.tapSub, '25'] }[kind];
  const el = document.createElement('div');
  el.className = 'mg';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', meta[0]);
  el.innerHTML = `<div class="mg-hud"><span class="mg-score" aria-label="${t.score}">0</span><span class="mg-title">${meta[0]}</span>`
    + `<span class="mg-right"><span class="mg-info">${meta[2]}</span><button class="mg-exit" type="button">${t.exit}</button></span></div>`
    + `<div class="mg-stage"></div><div class="mg-splash"><b>${meta[0]}</b><span>${meta[1]}</span></div>`;
  h.screen.appendChild(el);
  const stage = el.querySelector('.mg-stage') as HTMLElement;
  const f: Frame = { score: 0, alive: true, timers: [], raf: 0, cleanup: [] };
  const later = (fn: () => void, ms: number) => { const id = setTimeout(fn, ms); f.timers.push(id); return id; };
  const setScore = (n: number) => { f.score = Math.max(0, n); (el.querySelector('.mg-score') as HTMLElement).textContent = String(f.score); };
  const info = (s: string) => { (el.querySelector('.mg-info') as HTMLElement).textContent = s; };
  const finish = (quit: boolean) => {
    if (!f.alive) return;
    f.alive = false;
    f.timers.forEach(id => { clearTimeout(id); clearInterval(id); });
    cancelAnimationFrame(f.raf);
    f.cleanup.forEach(c => c());
    el.remove();
    h.onFinish(kind, f.score, quit);
  };
  (el.querySelector('.mg-exit') as HTMLElement).addEventListener('click', e => { e.stopPropagation(); finish(true); });
  later(() => el.querySelector('.mg-splash')?.remove(), 1500);
  h.sound.play('wake');

  if (kind === 'jump') {
    stage.innerHTML = '<div class="mg-ground"></div>';
    const fig = h.makeFigure('walk');
    fig.el.classList.add('mg-runner');
    stage.appendChild(fig.el);
    f.cleanup.push(() => fig.r.destroy());
    let lives = 3, y = 0, vy = 0, speed = 3.4, inv = 0, spawnIn = 1400;
    let obstacles: { el: HTMLElement; x: number; counted: boolean }[] = [];
    const RX = 36, RW = 88, OW = 46;
    let last = performance.now();
    const jump = () => { if (f.alive && y <= 0) { vy = 13.2; h.sound.play('point'); } };
    stage.addEventListener('pointerdown', jump);
    const key = (e: KeyboardEvent) => { if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); jump(); } };
    el.addEventListener('keydown', key);
    el.tabIndex = -1; later(() => el.focus(), 50);
    const step = (now: number) => {
      if (!f.alive) return;
      const dt = Math.min(40, now - last) / 16.7; last = now;
      if (y > 0 || vy > 0) { y += vy * dt; vy -= 0.62 * dt; if (y <= 0) { y = 0; vy = 0; } }
      fig.el.style.transform = `translateY(${-y}px)`;
      if (inv > 0) { inv -= dt * 16.7; fig.el.classList.toggle('hit', Math.floor(now / 90) % 2 === 0); if (inv <= 0) fig.el.classList.remove('hit'); }
      spawnIn -= dt * 16.7;
      if (spawnIn <= 0) {
        spawnIn = 800 + h.random() * 900;
        const o = document.createElement('div'); o.className = 'mg-runscrap'; o.innerHTML = SCRAP_SVG;
        const w = stage.clientWidth; o.style.left = w + 'px'; stage.appendChild(o);
        obstacles.push({ el: o, x: w, counted: false });
      }
      speed += 0.0006 * dt * 16.7;
      for (const o of obstacles) {
        o.x -= speed * dt; o.el.style.left = o.x + 'px';
        if (!o.counted && o.x + OW < RX) { o.counted = true; setScore(f.score + 1); h.sound.play('point'); }
        if (o.x < -70) { o.el.remove(); continue; }
        if (inv <= 0 && o.x < RX + RW - 20 && o.x + OW > RX + 20 && y < 32) {
          inv = 900; lives--; info('♥'.repeat(Math.max(0, lives)) || '—'); h.sound.play('sad');
          o.el.remove(); o.x = -999;
          if (lives <= 0) { finish(false); return; }
        }
      }
      obstacles = obstacles.filter(o => o.x > -70);
      f.raf = requestAnimationFrame(step);
    };
    f.raf = requestAnimationFrame(step);
  }

  if (kind === 'says') {
    stage.classList.add('mg-simon');
    // Fire felter: sparkle (brandmotiv i kode) + typografiske tegn
    const GL = [SPARK_SVG, '☾︎', '♥︎', '★︎'];
    const NAMES = ['SPARKLE', 'MOON', 'HEART', 'STAR'];
    stage.innerHTML = GL.map((g, i) => `<button class="mg-pad" type="button" data-i="${i}" aria-label="${NAMES[i]}">${g}</button>`).join('');
    const pads = [...stage.querySelectorAll<HTMLButtonElement>('.mg-pad')];
    let seq: number[] = [], pos = 0, accepting = false, round = 0;
    const flash = (i: number, d = 320) => {
      pads[i].classList.add('lit'); h.sound.play(('pad' + i) as any);
      later(() => pads[i].classList.remove('lit'), d);
    };
    const playback = () => {
      accepting = false; info(`${t.round} ${round + 1}`);
      const gap = Math.max(340, 620 - round * 35);
      seq.forEach((v, k) => later(() => flash(v), 700 + k * gap));
      later(() => { accepting = true; pos = 0; }, 700 + seq.length * gap);
    };
    const next = () => { seq.push(Math.floor(h.random() * 4)); playback(); };
    pads.forEach(p => p.addEventListener('pointerdown', () => press(+p.dataset.i!)));
    pads.forEach(p => p.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(+p.dataset.i!); } }));
    function press(i: number) {
      if (!accepting || !f.alive) return;
      flash(i, 200);
      if (i === seq[pos]) {
        pos++;
        if (pos === seq.length) { round++; setScore(round); accepting = false; later(next, 900); }
      } else {
        accepting = false; h.sound.play('sad');
        pads[seq[pos]].classList.add('lit');
        later(() => finish(false), 1000);
      }
    }
    (el as any).__says = { seq: () => seq.slice(), accepting: () => accepting, press };
    later(next, 1600);
  }

  if (kind === 'tap') {
    stage.classList.add('mg-whack');
    stage.innerHTML = Array.from({ length: 9 }, (_, i) => `<div class="mg-hole" data-i="${i}"></div>`).join('');
    const holes = [...stage.querySelectorAll<HTMLElement>('.mg-hole')];
    let left = 25, pace = 950;
    const tick = setInterval(() => { if (!f.alive) return; left--; info(String(left)); if (left <= 0) finish(false); }, 1000);
    f.timers.push(tick as any);
    const img = h.figureImg();
    const pop = () => {
      if (!f.alive) return;
      const free = holes.filter(x => !x.firstChild);
      if (free.length) {
        const hole = free[Math.floor(h.random() * free.length)];
        const isM = h.random() < 0.7;
        const d = document.createElement('button');
        d.type = 'button';
        d.className = 'mg-mole' + (isM ? '' : ' scrap');
        d.setAttribute('aria-label', isM ? 'MASCOT' : 'SCRAP');
        d.innerHTML = isM ? `<img src="${img}" alt="">` : SCRAP_SVG;
        hole.appendChild(d);
        const ttl = later(() => d.remove(), Math.max(560, pace + 180));
        d.addEventListener('pointerdown', e => {
          e.stopPropagation(); clearTimeout(ttl);
          if (isM) { setScore(f.score + 1); h.sound.play('point'); } else { setScore(f.score - 2); h.sound.play('sad'); }
          d.classList.add('pop'); later(() => d.remove(), 130);
        });
      }
      pace = Math.max(470, pace - 13);
      later(pop, pace * (0.7 + h.random() * 0.6));
    };
    later(pop, 1600);
  }

  return { el, stop: () => finish(true), get score() { return f.score; } };
}
