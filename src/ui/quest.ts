import type { Texts } from './text';
import type { Sound } from './sound';
import type { Renderer } from '../render/types';
import { SPARK_SVG } from './styles';

/**
 * SUPPLY RUN — sikker udgave af den gamle RE-UP-quest (plan §6).
 * SENSE ARCHIVES (sticker pack −5✦) → KIOSK (snacks −10✦) → hjem → sparkles → CHILL MODE 4 t.
 * Ingen tredjeparter, ingen rusmidler, ingen tilfældighed. Reglerne håndhæves i kernen (apply: supply_buy/supply_home).
 */
export interface QuestHost {
  screen: HTMLElement;
  t: Texts;
  sound: Sound;
  reduced: boolean;
  makeFigure(pose: 'walk' | 'sit' | 'idle'): { el: HTMLElement; r: Renderer };
  stash(): { archive: boolean; kiosk: boolean };
  coins(): number;
  buy(stop: 'archive' | 'kiosk'): 'ok' | 'no_coins' | 'refused';
  home(): void;
  close(): void;
}

export function startRun(h: QuestHost) {
  const t = h.t.run;
  const el = document.createElement('div');
  el.className = 'run-scene';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', t.title);
  el.innerHTML = `<div class="mg-hud"><span class="mg-score">✦ ${h.coins()}</span><span class="mg-title">${t.title}</span>`
    + `<span class="mg-right"><button class="mg-exit" type="button">${h.t.games.exit}</button></span></div>`
    + `<div class="hint" aria-live="polite"></div><div class="street"></div>`
    + `<button type="button" class="shop" data-stop="archive" style="left:4%"><div class="sign brandline">${t.archive}</div><div class="sub">${t.archiveSub}</div><div class="door"></div></button>`
    + `<div class="home">${t.home}</div>`
    + `<button type="button" class="shop" data-stop="kiosk" style="right:4%"><div class="sign">${t.kiosk}</div><div class="sub">${t.kioskSub}</div><div class="door"></div></button>`;
  h.screen.appendChild(el);
  const fig = h.makeFigure('idle');
  fig.el.classList.add('walker');
  fig.el.style.left = '50%';
  el.appendChild(fig.el);
  const hint = el.querySelector('.hint') as HTMLElement;
  const coins = el.querySelector('.mg-score') as HTMLElement;
  let pos = 50, walking = false, closed = false;
  const timers: ReturnType<typeof setTimeout>[] = [];
  const later = (fn: () => void, ms: number) => timers.push(setTimeout(fn, ms));
  const close = () => {
    if (closed) return; closed = true;
    timers.forEach(clearTimeout); fig.r.destroy(); el.remove(); h.close();
  };
  (el.querySelector('.mg-exit') as HTMLElement).addEventListener('click', close);
  const walkTo = (pct: number, cb: () => void) => {
    if (walking) return;
    walking = true;
    fig.r.setFacing(pct >= pos ? 1 : -1);
    fig.r.setPose('walk');
    fig.el.style.left = pct + '%';
    later(() => { if (closed) return; pos = pct; walking = false; fig.r.setPose(null); cb(); }, h.reduced ? 350 : 2300);
  };
  const sync = () => {
    const s = h.stash();
    el.querySelector('[data-stop="archive"]')!.classList.toggle('done', s.archive);
    el.querySelector('[data-stop="kiosk"]')!.classList.toggle('done', s.kiosk);
    coins.textContent = `✦ ${h.coins()}`;
    if (s.archive && s.kiosk) { hint.textContent = t.hint3; later(goHome, 700); }
    else hint.textContent = !s.archive ? t.hint1 : t.hint2;
  };
  const goHome = () => walkTo(50, () => {
    hint.textContent = t.chilling;
    fig.r.setPose('sit');
    for (let i = 0; i < 7; i++) later(() => {
      if (closed) return;
      const s = document.createElement('div'); s.className = 'sparkle'; s.innerHTML = SPARK_SVG;
      s.style.left = `${44 + (i % 3) * 5}%`; s.style.bottom = `${120 + (i % 2) * 24}px`;
      el.appendChild(s); later(() => s.remove(), 950); h.sound.play('point');
    }, 400 + i * 380);
    later(() => { if (closed) return; h.home(); close(); }, h.reduced ? 1200 : 3400);
  });
  el.querySelectorAll<HTMLButtonElement>('.shop').forEach(b => b.addEventListener('click', () => {
    if (walking || closed) return;
    const stop = b.dataset.stop as 'archive' | 'kiosk';
    const s = h.stash();
    if (s[stop]) return;
    if (stop === 'kiosk' && !s.archive) { hint.textContent = t.hint1; return; }
    walkTo(stop === 'archive' ? 14 : 86, () => {
      const r = h.buy(stop);
      if (r === 'no_coins') { hint.textContent = t.noCoins; h.sound.play('sad'); return; }
      if (r === 'ok') h.sound.play('jingle');
      sync();
    });
  }));
  sync();
  return { el, close };
}
