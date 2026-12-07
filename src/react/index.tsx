/**
 * Tynd React-indpakning. Virker i Next.js (klientkomponent, indlæs uden SSR) og Expo web.
 *   const Mascot = dynamic(() => import('sa-mascot/react').then(m => m.Mascot), { ssr: false })
 */
import { useEffect, useRef, createElement } from 'react';
import type { HostConfig, HostEvent, Mode, Lang, MascotEventMap } from '../host/contract';
import { define, type SaMascotElement } from '../ui/element';

export interface MascotProps {
  mode?: Mode; lang?: Lang; sound?: 'on' | 'off'; assetBase?: string; skin?: 'legacy' | 'rig';
  config?: Partial<HostConfig>;
  /** Sæt en ny værdi for at sende en værtshændelse. */
  event?: HostEvent | null;
  onReady?: (d: MascotEventMap['mascot:ready']) => void;
  onState?: (d: MascotEventMap['mascot:state']) => void;
  onMilestone?: (d: MascotEventMap['mascot:milestone']) => void;
  onNavigate?: (d: MascotEventMap['mascot:request-navigate']) => void;
  onResize?: (d: MascotEventMap['mascot:resize']) => void;
  onError?: (d: MascotEventMap['mascot:error']) => void;
  className?: string; style?: Record<string, string | number>;
}

export function Mascot(p: MascotProps) {
  const ref = useRef<SaMascotElement | null>(null);
  useEffect(() => { define(); }, []);
  useEffect(() => { if (ref.current && p.config) ref.current.configure(p.config); }, [p.config]);
  useEffect(() => { if (ref.current && p.event) ref.current.host(p.event); }, [p.event]);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const map: [string, ((d: any) => void) | undefined][] = [
      ['mascot:ready', p.onReady], ['mascot:state', p.onState], ['mascot:milestone', p.onMilestone],
      ['mascot:request-navigate', p.onNavigate], ['mascot:resize', p.onResize], ['mascot:error', p.onError],
    ];
    const offs = map.filter(([, f]) => f).map(([n, f]) => { const h = (e: Event) => f!((e as CustomEvent).detail); el.addEventListener(n, h); return () => el.removeEventListener(n, h); });
    return () => offs.forEach(o => o());
  }, [p.onReady, p.onState, p.onMilestone, p.onNavigate, p.onResize, p.onError]);
  return createElement('sa-mascot', {
    ref, mode: p.mode || 'full', lang: p.lang || 'en', sound: p.sound || 'off', 'asset-base': p.assetBase, skin: p.skin,
    class: p.className, style: p.style,
  });
}
export default Mascot;
