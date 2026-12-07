import { createRenderer } from '../../src/render';
import type { RigRenderer } from '../../src/render/rig';

const q = new URLSearchParams(location.search);
const STATES = (q.get('states') || 'idle,hungry,angry,sad,sleepy,happy').split(',');
const POSES = q.get('poses') === '0' ? [] : ['wave', 'cheer', 'walk', 'eat', 'dance', 'sleep'];
const rows = document.getElementById('rows')!;
const rigs: RigRenderer[] = [];
function row(label: string, apply: (r: any) => void) {
  const d = document.createElement('div'); d.className = 'row';
  d.innerHTML = `<span class="name">${label.toUpperCase()}</span><div class="tile" data-skin="legacy"></div><div class="tile" data-skin="rig"></div>`;
  rows.appendChild(d);
  for (const skin of ['legacy', 'rig'] as const) {
    const r = createRenderer(skin, { assetBase: '../', reducedMotion: q.get('still') === '1' });
    const host = d.querySelector(`[data-skin="${skin}"]`) as HTMLElement;
    r.mount(host);
    apply(r);
    if (skin === 'rig') {
      rigs.push(r as RigRenderer);
      host.addEventListener('pointermove', e => { const b = host.getBoundingClientRect(); r.lookAt((e.clientX - b.left) / b.width * 2 - 1, (e.clientY - b.top) / b.height * 2 - 1); });
      host.addEventListener('pointerleave', () => r.lookAt(null));
    }
  }
}
for (const s of STATES) row(s, r => r.setLook(s));
for (const p of POSES) row('POSE · ' + p, r => { r.setLook('idle'); r.setPose(p); });
setInterval(() => { document.getElementById('fps')!.textContent = 'RIG FPS ' + (rigs[0]?.fps || '—'); (window as any).rigFps = rigs.map(r => r.fps); }, 1000);
