import type { MascotState } from '../core/state';
import type { GameKind } from './games';

/**
 * Testkrog — findes KUN i udviklingsbyg (import.meta.env.DEV), så den rystes ud af produktionspakken (plan §3.2).
 * ?mascot_now=<ISO> stiller uret; el.debug.advance(ms) spoler frem.
 */
export function installDebug(el: any) {
  el.debug = {
    advance: (ms: number) => { el.offset += ms; el.tick(); },
    setNow: (iso: string) => { el.offset = Date.parse(iso) - Date.now(); el.tick(); },
    now: () => el.now(),
    getState: () => structuredClone(el.S),
    setState: (patch: Partial<MascotState> & { stats?: Partial<MascotState['stats']> }) => {
      if (!el.S) return;
      el.S = { ...el.S, ...patch, stats: { ...el.S.stats, ...(patch.stats || {}) } } as MascotState;
      el.persist(); el.render();
    },
    game: (k: GameKind) => el.play(k),
    overlay: () => el.overlay,
    brain: () => el.brain,
    renderer: () => el.renderer,
    unbusy: () => { el.busy = false; },
    react: (sit: string) => el.react(sit),
    moment: (sit: string) => el.moment(sit, 0),
    log: () => el.openLog(),
  };
}

export function devClockOffset(): number {
  try { const q = new URLSearchParams(location.search).get('mascot_now'); if (q) { const t = Date.parse(q); if (!isNaN(t)) return t - Date.now(); } } catch { /* */ }
  return 0;
}
