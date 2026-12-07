import { MascotFrame, MASCOT_EVENTS, type HostEvent, type HostConfig } from '../../src/index';
import type { SaMascotElement } from '../../src/ui/element';

const stage = document.getElementById('stage')!;
const logEl = document.getElementById('log')!;
const $ = (id: string) => document.getElementById(id) as HTMLSelectElement;
let tab: 'direct' | 'iframe' = new URLSearchParams(location.search).get('tab') === 'iframe' ? 'iframe' : 'direct';
let level = 0, cart = 0, acct: string | null = null, brain = false;
let targets: { configure(c: Partial<HostConfig>): void; host(e: HostEvent): void }[] = [];
const frames: MascotFrame[] = [];
(window as any).received = [] as { type: string; detail: unknown }[];

function log(type: string, detail: unknown) {
  (window as any).received.push({ type, detail });
  logEl.textContent = `${new Date().toLocaleTimeString()} ${type} ${JSON.stringify(detail)}\n` + logEl.textContent!.slice(0, 4000);
}
const BASE_CFG = (): Partial<HostConfig> => ({ account: { id: acct, ageConfirmed: true }, level: { index: level, name: level ? `LEVEL ${level}` : '' }, brain: { endpoint: brain ? 'http://localhost:4020' : null }, features: { minigames: true, quest: 'safe', death: 'runaway' } });

function mount() {
  frames.forEach(f => f.destroy()); frames.length = 0;
  stage.innerHTML = ''; targets = [];
  const q = new URLSearchParams(location.search);
  const modes = $('mode').value === 'all' ? ['full', 'mini', 'peek'] : [$('mode').value];
  for (const m of modes) {
    const slot = document.createElement('div'); slot.className = 'slot';
    slot.innerHTML = `<h3>${m.toUpperCase()} · ${tab.toUpperCase()}</h3>`;
    if (m === 'peek') { const c = document.createElement('div'); c.className = 'cart'; c.innerHTML = '<p>YOUR BAG IS EMPTY</p>'; slot.appendChild(c); }
    if (tab === 'direct') {
      const el = document.createElement('sa-mascot') as SaMascotElement;
      el.setAttribute('mode', m); el.setAttribute('lang', $('lang').value); el.setAttribute('skin', $('skin').value);
      el.setAttribute('asset-base', '../'); el.setAttribute('sound', 'off');
      for (const n of MASCOT_EVENTS) el.addEventListener(n, e => log(n, (e as CustomEvent).detail));
      (m === 'peek' ? slot.querySelector('.cart')! : slot).appendChild(el);
      el.configure(BASE_CFG());
      targets.push(el);
    } else {
      const f = document.createElement('iframe');
      f.title = `MASCOT ${m}`;
      f.src = `./embed.html?mode=${m}&lang=${$('lang').value}&skin=${$('skin').value}&sound=off${q.get('mascot_now') ? '&mascot_now=' + q.get('mascot_now') : ''}`;
      if (m !== 'full') f.style.height = m === 'mini' ? '130px' : '300px';
      (m === 'peek' ? slot.querySelector('.cart')! : slot).appendChild(f);
      const mf = new MascotFrame(f);
      for (const n of MASCOT_EVENTS) mf.addEventListener(n, e => { log(n, (e as CustomEvent).detail); if (n === 'mascot:ready') mf.configure(BASE_CFG()); if (n === 'mascot:resize' && m === 'full') f.style.height = Math.max(600, (e as CustomEvent).detail.height) + 'px'; });
      frames.push(mf); targets.push(mf);
    }
    stage.appendChild(slot);
  }
  document.getElementById('t-direct')!.setAttribute('aria-pressed', String(tab === 'direct'));
  document.getElementById('t-iframe')!.setAttribute('aria-pressed', String(tab === 'iframe'));
}
const send = (e: HostEvent) => targets.forEach(t => t.host(e));
const actions: Record<string, () => void> = {
  login: () => { acct = 'demo-account-001'; send({ type: 'account.changed', payload: { id: acct, ageConfirmed: true } }); },
  logout: () => { acct = null; send({ type: 'account.changed', payload: { id: null } }); },
  level: () => { level++; send({ type: 'level.changed', payload: { index: level, name: `LEVEL ${level}` } }); },
  unlocks: () => send({ type: 'unlocks.changed', payload: { unlocks: [{ id: 'ph_drop', kind: 'prop', source: 'drop' }] } }),
  paid: () => send({ type: 'order.paid', payload: { orderRef: 'DEMO-' + Date.now().toString(36), lines: [{ sku: 'PLACEHOLDER-SKU', category: 'PLACEHOLDER_CATEGORY_A' }] } }),
  refund: () => send({ type: 'order.refunded', payload: { orderRef: 'DEMO' } }),
  dropsoon: () => send({ type: 'drop.upcoming', payload: { startsAt: new Date(Date.now() + 3600e3).toISOString() } }),
  dropopen: () => send({ type: 'drop.opened', payload: {} }),
  cart: () => { cart++; send({ type: 'cart.changed', payload: { count: cart } }); },
  hide: () => send({ type: 'app.visibility', payload: { visible: false } }),
  show: () => send({ type: 'app.visibility', payload: { visible: true } }),
  brain: () => { brain = !brain; document.querySelector('[data-ev="brain"]')!.textContent = brain ? 'BRAIN: MOCK 4020' : 'BRAIN: MOCK'; targets.forEach(t => t.configure({ brain: { endpoint: brain ? 'http://localhost:4020' : null } })); },
};
document.querySelectorAll<HTMLButtonElement>('[data-ev]').forEach(b => b.addEventListener('click', () => actions[b.dataset.ev!]()));
document.getElementById('t-direct')!.addEventListener('click', () => { tab = 'direct'; mount(); });
document.getElementById('t-iframe')!.addEventListener('click', () => { tab = 'iframe'; mount(); });
for (const id of ['mode', 'lang', 'skin']) $(id).addEventListener('change', mount);
const q = new URLSearchParams(location.search);
if (q.get('mode')) $('mode').value = q.get('mode')!;
if (q.get('skin')) $('skin').value = q.get('skin')!;
mount();
(window as any).demo = { send, actions, targets: () => targets };
