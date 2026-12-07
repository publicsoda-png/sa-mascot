/**
 * Rum, segl, plader og ceremonier (LEVEL-BELONNINGER-PLAN §2 og §4).
 * Reserve-stil (Frederiks default 07-12): kun keylines (linjer/rammer i 45/90°), meander og typografi.
 * Ingen figurer eller ikoner tegnes. Graffiti/stickers er de officielle filer, uændrede.
 */
import type { PieceRef } from '../host/contract';
import type { Room, RoomsFile, Seal, PieceRule } from '../rewards/types';
import { COLOR } from './tokens';
import { MEANDER_SVG } from './styles';
import type { Texts } from './text';

const W = '#FFFFFF', K = '#000000';
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function fmtDate(iso: string | number): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getFullYear()).slice(2)}`;
}

/** Segl: romertal i keyline-cirkel med meander-ring (andel = ring). Kode-motiv, ingen tegning. */
export function sealSVG(seal: Seal | null, size = 64, inverted = false): string {
  const fg = inverted ? K : W, bg = inverted ? W : K;
  if (!seal) return '';
  const c = 50, r1 = 40, r2 = 46;
  let ring = '';
  const steps = Math.round(28 * Math.max(0, Math.min(1, seal.ring)));
  if (steps > 0) {
    const pts: string[] = [];
    const a0 = -Math.PI / 2;
    const da = (Math.PI * 2) / 28;
    for (let i = 0; i < steps; i++) {
      const a = a0 + i * da, am = a + da / 2, ae = a + da;
      const p = (r: number, ang: number) => `${(c + r * Math.cos(ang)).toFixed(2)},${(c + r * Math.sin(ang)).toFixed(2)}`;
      pts.push(p(r1, a), p(r2, a), p(r2, am), p(r1, am), p(r1, ae));
    }
    ring = `<polyline points="${pts.join(' ')}" fill="none" stroke="${fg}" stroke-width="1.4"/>`;
  }
  return `<svg class="seal" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="${esc(seal.numeral)}">
<circle cx="50" cy="50" r="${r2 + 2}" fill="${bg}" stroke="${fg}" stroke-width="1.4"/>
<circle cx="50" cy="50" r="${r1 - 4}" fill="none" stroke="${fg}" stroke-width="1"/>${ring}
<text x="50" y="60" text-anchor="middle" fill="${fg}" font-family="'Arial Narrow','Helvetica Neue',Arial,sans-serif" font-weight="900" font-size="30" letter-spacing="1">${esc(seal.numeral)}</text></svg>`;
}

export interface RoomDrawOpts {
  night: boolean; nightLamp: boolean; patrol: number | null; spin: boolean;
  label: string; wall: (string | null)[]; wallSlots: number; curate: boolean; selected: number | null;
  art: (item: string) => { img?: string; text?: string } | null;
}

/** Tegn et rum fra rooms.json. Kun hvidlistede primitiver. */
export function roomSVG(room: Room, file: RoomsFile, o: RoomDrawOpts): string {
  const [ox, oy, vw, vh] = file.viewBox;
  const s = `stroke="${W}" stroke-width="1" vector-effect="non-scaling-stroke" fill="none"`;
  let out = '', spin = '';
  for (const p of room.prims) {
    if (p.t === 'line') {
      if (p.when === 'night' && !(o.night && o.nightLamp)) continue;
      const l = `<line x1="${p.x1}" y1="${p.y1}" x2="${p.x2}" y2="${p.y2}" ${s}/>`;
      if (p.spin) spin += l; else out += l;
    } else if (p.t === 'rect') out += `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" ${s}/>`;
    else if (p.t === 'circle') out += `<circle cx="${p.cx}" cy="${p.cy}" r="${p.r}" ${s}/>`;
    else if (p.t === 'label') out += `<text x="${p.x}" y="${p.y}" fill="${W}" font-size="${p.size}" font-weight="700" letter-spacing="2.4" font-family="'Arial Narrow','Helvetica Neue',Arial,sans-serif">${esc(o.label)}</text>`;
  }
  if (spin) {
    const c = room.prims.find(p => p.t === 'circle') as { cx: number; cy: number } | undefined;
    out += `<g class="spin${o.spin ? ' turn' : ''}" style="transform-origin:${c?.cx ?? ox + vw / 2}px ${c?.cy ?? oy + vh / 2}px">${spin}</g>`;
  }
  if (room.drawers) {
    const d = room.drawers;
    let i = 0;
    for (let r = 0; r < d.rows; r++) for (let col = 0; col < d.cols; col++, i++) {
      const x = d.x + col * d.w, y = d.y + r * d.h, out1 = o.patrol === i;
      out += `<rect class="drawer${out1 ? ' out' : ''}" data-drawer="${i}" x="${x + 2}" y="${y + 2 + (out1 ? 3 : 0)}" width="${d.w - 4}" height="${d.h - 4}" ${s}/>`;
      out += `<line x1="${x + d.w / 2 - 4}" y1="${y + d.h / 2 + (out1 ? 3 : 0)}" x2="${x + d.w / 2 + 4}" y2="${y + d.h / 2 + (out1 ? 3 : 0)}" ${s}/>`;
    }
  }
  if (room.floor === 'meander') {
    const pat = `<pattern id="mf-${room.id}" width="16" height="14" patternUnits="userSpaceOnUse">${MEANDER_SVG.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</pattern>`;
    out = `<defs>${pat}</defs>` + out + `<rect x="${ox - 400}" y="${oy + vh - 18}" width="${vw + 800}" height="14" fill="url(#mf-${room.id})"/>`;
  } else out += `<line x1="${ox - 400}" y1="${oy + vh - 10}" x2="${ox + vw + 400}" y2="${oy + vh - 10}" ${s}/>`;
  // væg: officielle motiver / plader i faste pladser
  room.wall.slice(0, o.wallSlots).forEach((pos, i) => {
    const item = o.wall[i] || null;
    const size = room.id === 'street' ? 40 : room.id === 'vault' ? 24 : room.id === 'stacks' ? 28 : 36;
    const a = item ? o.art(item) : null;
    if (a?.img) out += `<image href="${esc(a.img)}" x="${pos.x}" y="${pos.y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/>`;
    else if (a?.text) out += `<rect x="${pos.x}" y="${pos.y}" width="${size}" height="${size}" ${s}/><text x="${pos.x + size / 2}" y="${pos.y + size / 2 + 3}" text-anchor="middle" fill="${W}" font-size="8" font-weight="900" font-family="'Arial Narrow',Arial,sans-serif">${esc(a.text)}</text>`;
    if (o.curate) out += `<rect class="slot${o.selected === i ? ' sel' : ''}" data-slot="${i}" x="${pos.x - 2}" y="${pos.y - 2}" width="${size + 4}" height="${size + 4}" fill="${o.selected === i ? W : K}" fill-opacity="${o.selected === i ? 0.25 : 0.01}" ${s.replace('fill="none"', '')}/>`;
  });
  return `<svg class="roomsvg" viewBox="${ox} ${oy} ${vw} ${vh}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${out}</svg>`;
}

/** Arkivplade: nummer, navn, farvevej, ARCHIVED-dato, evt. officielt motiv. Ingen opfundne tal. */
export function plateHTML(p: PieceRef, rule: PieceRule, base: string, t: Texts, big = false): string {
  const motif = rule.motif ? `<img class="pm" src="${esc(base)}graffiti/${esc(rule.motif)}.png" alt="">` : '';
  const title = (p.title || p.key).toUpperCase();
  return `<div class="plate${big ? ' big' : ''}">${motif}
<div class="pn">${p.number ? esc(p.number.toUpperCase()) : ''}</div>
<div class="pt">${esc(title)}</div>${p.colorway ? `<div class="pc">${esc(p.colorway.toUpperCase())}</div>` : ''}
<div class="ps">${esc(t.card.archived)} ${esc(fmtDate(p.at))}</div></div>`;
}

/** KEY TURN: sort → dørens omrids tegnes → romertal presses ind → navn → liste → ENTER. */
export function keyTurn(host: HTMLElement, o: {
  seal: Seal | null; levelName: string; roomId: string; roomName: string; list: string[]; figure: string | null; reduced: boolean; t: Texts; onDone: () => void;
}) {
  const el = document.createElement('div');
  el.className = `cere key${o.reduced ? ' calm' : ''}`;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', `${o.t.card.newRoom}: ${o.roomName}`);
  const vault = o.roomId === 'vault';
  const door = vault
    ? `<circle class="draw" cx="60" cy="70" r="52" stroke="${W}" fill="none" stroke-width="1.2" pathLength="1"/><circle class="draw" cx="60" cy="70" r="44" stroke="${W}" fill="none" stroke-width="1" pathLength="1"/>`
    : `<path class="draw" d="M14 128 V12 H106 V128" stroke="${W}" fill="none" stroke-width="1.2" pathLength="1"/><path class="draw" d="M26 128 V24 H94 V128" stroke="${W}" fill="none" stroke-width="1" pathLength="1"/>`;
  el.innerHTML = `<div class="cbox">
<div class="ctop">${esc(o.t.card.opened)}</div>
<div class="door"><svg viewBox="0 0 120 132" aria-hidden="true">${door}</svg>${o.figure ? `<img class="walker" src="${esc(o.figure)}" alt="">` : ''}</div>
<div class="press">${sealSVG(o.seal, 72)}</div>
<div class="lname">${esc(o.levelName)}</div>
<div class="rname">${esc(o.roomName)}</div>
<ul class="posts">${o.list.slice(0, 4).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
<button type="button" class="act enter" data-x="enter">${esc(o.t.card.enter)}</button></div>`;
  host.appendChild(el);
  const done = () => { el.remove(); o.onDone(); };
  el.querySelector('[data-x="enter"]')!.addEventListener('click', e => { e.stopPropagation(); done(); });
  (el.querySelector('[data-x="enter"]') as HTMLElement).focus();
  el.addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); if (e.key === 'Escape') done(); } });
  return { close: done };
}

/** INDLEMMELSE: skuffe ud → plader i → stempel → skuffe ind. */
export function inlay(host: HTMLElement, o: { plates: string[]; more: number; reduced: boolean; t: Texts; onDone: () => void }) {
  const el = document.createElement('div');
  el.className = `cere inlay${o.reduced ? ' calm' : ''}`;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', o.t.card.archived);
  el.innerHTML = `<div class="cbox"><div class="ctop">${esc(o.t.card.archived)}</div>
<div class="drawerbox"><div class="tray">${o.plates.join('')}${o.more > 0 ? `<div class="moreN">${esc(o.t.card.more(o.more))}</div>` : ''}</div></div>
<div class="stamp">${esc(o.t.card.archived)}</div>
<button type="button" class="act enter" data-x="enter">${esc(o.t.close)}</button></div>`;
  host.appendChild(el);
  const done = () => { el.remove(); o.onDone(); };
  el.querySelector('[data-x="enter"]')!.addEventListener('click', e => { e.stopPropagation(); done(); });
  (el.querySelector('[data-x="enter"]') as HTMLElement).focus();
  el.addEventListener('keydown', e => { if (e.key === 'Escape') done(); });
  return { close: done };
}

export const ROOM_CSS = `
.room{position:absolute;inset:0;pointer-events:none;opacity:.55}
.room.curate{pointer-events:auto;opacity:1;z-index:6}
.room svg{width:100%;height:100%;display:block}
.room .spin.turn{animation:vault-turn var(--dur-slow) var(--ease-io) 1}
@keyframes vault-turn{from{transform:rotate(-45deg)}to{transform:rotate(0)}}
.room .slot{cursor:pointer}
.plate-btn{position:absolute;z-index:6;top:8px;left:8px;font-size:9px;font-weight:900;letter-spacing:.16em;background:${COLOR.ink};
  border:1px solid ${COLOR.paper};padding:3px 6px;cursor:pointer}
.plate-btn:active{background:${COLOR.paper};color:${COLOR.ink}}
.rlist{list-style:none;display:flex;flex-direction:column;gap:6px;text-align:left}
.rlist button,.rlist .lk{width:100%;display:flex;justify-content:space-between;gap:8px;align-items:center;padding:9px 10px;font-weight:900;font-size:12px;
  letter-spacing:.12em;border:1px solid ${COLOR.paper};background:${COLOR.ink};cursor:pointer;text-align:left}
.rlist button[aria-current="true"]{background:${COLOR.paper};color:${COLOR.ink}}
.rlist .lk{opacity:.6;cursor:default;font-weight:700}
.rlist small{font-size:9px;letter-spacing:.18em;font-weight:700}
.cardview{text-align:center}
.cardview .seal{display:block;margin:4px auto 6px}
.cardview .lv{font-weight:900;font-size:18px;letter-spacing:.14em}
.ladder{width:100%;border-collapse:collapse;margin:10px 0;font-size:10px;letter-spacing:.1em;text-align:left}
.ladder td,.ladder th{border-top:1px solid ${COLOR.paper};padding:6px 4px;vertical-align:top}
.ladder th{font-size:8px;letter-spacing:.2em;opacity:.6;font-weight:700}
.ladder tr.open td:first-child{font-weight:900}
.ladder tr.shut{opacity:.6}
.note{font-size:10px;letter-spacing:.14em;margin-top:6px}
.tabs{display:flex;gap:6px;margin-bottom:8px}
.tabs button{flex:1;padding:7px 4px;font-size:10px;font-weight:900;letter-spacing:.14em;border:1px solid ${COLOR.paper};background:${COLOR.ink};cursor:pointer}
.tabs button[aria-selected="true"]{background:${COLOR.paper};color:${COLOR.ink}}
.drawers{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.drawers button{aspect-ratio:1.5;border:1px solid ${COLOR.paper};background:${COLOR.ink};font-size:10px;font-weight:900;letter-spacing:.1em;cursor:pointer;
  display:flex;flex-direction:column;justify-content:center;align-items:center;gap:3px}
.drawers button.empty{opacity:.35;cursor:default}
.drawers button i{display:block;width:30%;height:1px;background:${COLOR.paper}}
.plate{border:1px solid ${COLOR.paper};padding:10px;text-align:left;position:relative;min-height:84px;background:${COLOR.ink}}
.plate .pm{position:absolute;right:8px;top:8px;width:46px;height:46px;object-fit:contain}
.plate.big .pm{width:88px;height:88px}
.plate .pn{font-size:9px;letter-spacing:.22em;opacity:.7;min-height:11px}
.plate .pt{font-weight:900;font-size:14px;letter-spacing:.06em;margin:4px 0 2px;padding-right:54px}
.plate.big .pt{font-size:18px;padding-right:96px}
.plate .pc{font-size:10px;letter-spacing:.16em}
.plate .ps{display:inline-block;margin-top:8px;font-size:9px;letter-spacing:.2em;border:1px solid ${COLOR.paper};padding:2px 5px;transform:rotate(-3deg)}
.stamps{display:flex;flex-wrap:wrap;gap:8px}
.stamps span{border:1px solid ${COLOR.paper};padding:5px 8px;font-size:10px;font-weight:900;letter-spacing:.16em;transform:rotate(-2deg)}
.picker{display:flex;gap:6px;overflow-x:auto;padding:6px 0}
.picker button{flex:0 0 64px;height:64px;border:1px solid ${COLOR.paper};background:${COLOR.ink};font-size:8px;font-weight:900;cursor:pointer;
  display:flex;align-items:center;justify-content:center;text-align:center;padding:2px}
.picker button img{width:80%;height:80%;object-fit:contain}
.slots{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:6px 0}
.slots button{aspect-ratio:1;border:1px solid ${COLOR.paper};background:${COLOR.ink};font-size:8px;font-weight:900;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:2px;text-align:center}
.slots button[aria-pressed="true"]{outline:2px solid ${COLOR.paper};outline-offset:2px}
.slots button img{width:80%;height:80%;object-fit:contain}
.pressed{position:absolute;bottom:3px;right:3px;font-size:7px;letter-spacing:.14em;border:1px solid ${COLOR.paper};padding:0 3px}
.cere{position:absolute;inset:0;z-index:70;background:${COLOR.ink};display:flex;align-items:center;justify-content:center;padding:18px;
  animation:cere-in var(--dur-slow) var(--ease) both}
@keyframes cere-in{from{opacity:0}to{opacity:1}}
.cere .cbox{width:100%;max-width:340px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px}
.cere .ctop{font-size:10px;letter-spacing:.3em;font-weight:700}
.cere .door{position:relative;width:140px;height:150px}
.cere .door svg{width:100%;height:100%}
.cere .draw{stroke-dasharray:1;stroke-dashoffset:1;animation:draw var(--dur-slow) var(--ease) .6s forwards}
@keyframes draw{to{stroke-dashoffset:0}}
.cere .walker{position:absolute;bottom:0;left:50%;width:70px;margin-left:-35px;opacity:0;animation:walk-in 1.2s var(--ease-io) 1.3s forwards}
@keyframes walk-in{0%{opacity:0;transform:translateX(-60px)}25%{opacity:1}100%{opacity:1;transform:translateX(0) scale(.9)}}
.cere .press{opacity:0;animation:press var(--dur-fast) var(--ease) 1.4s forwards}
@keyframes press{from{opacity:0;transform:scale(1.04)}to{opacity:1;transform:scale(1)}}
.cere .lname{font-weight:900;font-size:20px;letter-spacing:.16em}
.cere .rname{font-size:11px;letter-spacing:.26em}
.cere .posts{list-style:none;width:100%;font-size:10px;letter-spacing:.14em;text-align:left}
.cere .posts li{border-top:1px solid ${COLOR.paper};padding:5px 2px}
.cere .enter{width:100%;margin-top:6px}
.cere .drawerbox{width:100%;border:1px solid ${COLOR.paper};padding:8px;overflow:hidden}
.cere .tray{display:flex;flex-direction:column;gap:6px;animation:slide var(--dur) linear .3s both}
@keyframes slide{from{transform:translateY(-110%)}to{transform:translateY(0)}}
.cere .stamp{font-weight:900;letter-spacing:.3em;border:2px solid ${COLOR.paper};padding:4px 10px;opacity:0;animation:press var(--dur-fast) var(--ease) 1s forwards}
.cere.calm *{animation:none!important;opacity:1!important;stroke-dashoffset:0!important;transform:none!important}
.cere.calm{animation:cere-in ${120}ms linear both}
.moreN{font-weight:900;letter-spacing:.2em}
`;
