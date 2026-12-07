import '../../src/index';
import type { SaMascotElement } from '../../src/ui/element';

const el = document.querySelector('sa-mascot') as SaMascotElement;
const q = new URLSearchParams(location.search);
if (q.get('lang') === 'da') el.setAttribute('lang', 'da');
if (q.get('sound') === 'off') el.setAttribute('sound', 'off');
// Standalone: hård nulstilling ved død som i den gamle app; hjernen kun lokalt medmindre ?brain=<url> (mock-proxy).
el.configure({ features: { minigames: true, quest: 'safe', death: 'reset' }, brain: { endpoint: q.get('brain') } });
if ('serviceWorker' in navigator && !import.meta.env.DEV) navigator.serviceWorker.register('../sw.js').catch(() => {});
(window as any).mascot = el;
