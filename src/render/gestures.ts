import type { GestureId } from '../brain/intent';

/** Gestus som Web Animations på en indpakning. Bruges af SpriteRenderer (og som rod-bevægelse). */
const K: Record<GestureId, { frames: Keyframe[]; ms: number; calm?: Keyframe[] }> = {
  nod: { frames: [{ transform: 'rotate(0)' }, { transform: 'rotate(4deg) translateY(2%)' }, { transform: 'rotate(0)' }, { transform: 'rotate(4deg) translateY(2%)' }, { transform: 'rotate(0)' }], ms: 700 },
  shake: { frames: [{ transform: 'translateX(0)' }, { transform: 'translateX(-4%)' }, { transform: 'translateX(4%)' }, { transform: 'translateX(-3%)' }, { transform: 'translateX(0)' }], ms: 500, calm: [{ opacity: 1 }, { opacity: 0.8 }, { opacity: 1 }] },
  jump: { frames: [{ transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(2%) scale(1.05,.94)', offset: 0.15 }, { transform: 'translateY(-18%) scale(.97,1.04)', offset: 0.5 }, { transform: 'translateY(0) scale(1.04,.96)', offset: 0.85 }, { transform: 'translateY(0) scale(1,1)' }], ms: 620, calm: [{ transform: 'translateY(0)' }, { transform: 'translateY(-3%)' }, { transform: 'translateY(0)' }] },
  shrug: { frames: [{ transform: 'translateY(0)' }, { transform: 'translateY(-3%) scale(1.03,.98)' }, { transform: 'translateY(0)' }], ms: 600 },
  point: { frames: [{ transform: 'rotate(0)' }, { transform: 'rotate(-6deg)' }, { transform: 'rotate(-6deg)', offset: 0.7 }, { transform: 'rotate(0)' }], ms: 900 },
  hide: { frames: [{ transform: 'scale(1)' }, { transform: 'scale(.86) translateY(6%)' }, { transform: 'scale(.86) translateY(6%)', offset: 0.75 }, { transform: 'scale(1)' }], ms: 1200 },
  stomp: { frames: [{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-6%) rotate(-3deg)' }, { transform: 'translateY(1%) rotate(2deg) scale(1.04,.95)' }, { transform: 'translateY(-5%) rotate(3deg)' }, { transform: 'translateY(1%) rotate(-2deg) scale(1.04,.95)' }, { transform: 'translateY(0) rotate(0)' }], ms: 760, calm: [{ opacity: 1 }, { opacity: 0.8 }, { opacity: 1 }] },
  slump: { frames: [{ transform: 'scale(1,1)' }, { transform: 'scale(1.03,.93) translateY(3%) rotate(-2deg)' }, { transform: 'scale(1.03,.93) translateY(3%) rotate(-2deg)', offset: 0.8 }, { transform: 'scale(1,1)' }], ms: 1400 },
  shiver: { frames: Array.from({ length: 9 }, (_, i) => ({ transform: `translateX(${i % 2 ? 1.2 : -1.2}%)` })).concat([{ transform: 'translateX(0)' }]), ms: 600, calm: [{ opacity: 1 }, { opacity: 0.85 }, { opacity: 1 }] },
  wave: { frames: [{ transform: 'rotate(0)' }, { transform: 'rotate(3deg)' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(3deg)' }, { transform: 'rotate(0)' }], ms: 900 },
};

export function playWrapperGesture(el: HTMLElement, g: GestureId, reduced: boolean): Promise<void> {
  const k = K[g];
  if (!k || typeof el.animate !== 'function') return Promise.resolve();
  const frames = reduced ? k.calm || [{ opacity: 1 }, { opacity: 0.85 }, { opacity: 1 }] : k.frames;
  const a = el.animate(frames, { duration: k.ms, easing: 'ease-in-out' });
  return a.finished.then(() => undefined, () => undefined);
}

/** Vedvarende tilstands-bevægelser (kode-bevægelse til stills: hungry/angry/sad m.fl.). */
export const MOTION_CSS = `
@keyframes m-bob { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-2.5%) } }
@keyframes m-slump { 0%,100% { transform: scale(1.02,.95) translateY(2.5%) rotate(-1.5deg) } 50% { transform: scale(1.03,.93) translateY(3.5%) rotate(-2.5deg) } }
@keyframes m-stomp { 0%,100% { transform: translateY(0) rotate(0) } 20% { transform: translateY(-5%) rotate(-3deg) } 35% { transform: translateY(0) scale(1.04,.96) } 55% { transform: translateY(-5%) rotate(3deg) } 70% { transform: translateY(0) scale(1.04,.96) } }
@keyframes m-shiver { 0%,100% { transform: translateX(0) } 25% { transform: translateX(-1%) } 75% { transform: translateX(1%) } }
@keyframes m-sway { 0%,100% { transform: rotate(-2deg) } 50% { transform: rotate(2deg) } }
@keyframes m-wobble { 0%,100% { transform: rotate(0) } 10% { transform: rotate(-4deg) } 20% { transform: rotate(4deg) } 30% { transform: rotate(0) } }
.m-bob { animation: m-bob 2.4s ease-in-out infinite }
.m-slump { animation: m-slump 3.2s ease-in-out infinite; transform-origin: 50% 100% }
.m-stomp { animation: m-stomp 1.1s ease-in-out infinite; transform-origin: 50% 100% }
.m-shiver { animation: m-shiver .18s linear infinite }
.m-sway { animation: m-sway 3.6s ease-in-out infinite; transform-origin: 50% 100% }
.m-wobble { animation: m-wobble 2.2s ease-in-out infinite; transform-origin: 50% 90% }
.reduced .m-bob, .reduced .m-slump, .reduced .m-stomp, .reduced .m-shiver, .reduced .m-sway, .reduced .m-wobble { animation: none }
.reduced .m-slump { transform: scale(1.02,.95) translateY(2.5%) }
`;
