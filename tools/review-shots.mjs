#!/usr/bin/env node
// Samler review-screenshots til Gate A / B (og C). Kræver dev-server på 5180 + mock på 4040. Lyd slået fra.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const OUT = new URL('../review/out/', import.meta.url).pathname;
const which = process.argv[2] || 'all';
const B = 'http://localhost:5180';
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
const errors = [];
async function page(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, timezoneId: 'Europe/Copenhagen' });
  const p = await ctx.newPage();
  await p.addInitScript(() => { window.__SA_MASCOT_MUTE = true; });
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('pageerror', e => errors.push(e.message));
  return p;
}
const dbg = (p, js) => p.evaluate(`(async()=>{const m=document.querySelector('sa-mascot');return (${js});})()`);
async function hatched(p, url) {
  await p.goto(B + url); await p.waitForFunction(() => document.querySelector('sa-mascot')?.debug?.getState());
  if ((await dbg(p, 'm.debug.getState().stage')) === 'egg') for (let i = 0; i < 3; i++) await p.locator('sa-mascot .petwrap').click();
  await p.waitForTimeout(3500); await dbg(p, 'm.debug.unbusy()');
}
async function shot(p, dir, name) { mkdirSync(OUT + dir, { recursive: true }); await p.screenshot({ path: `${OUT}${dir}/${name}.png` }); console.log(`${OUT}${dir}/${name}.png`); }

if (which === 'a' || which === 'all') {
  const p = await page(1280, 900);
  await p.goto(B + '/gate-a/'); await p.waitForTimeout(3500);
  await p.screenshot({ path: OUT + 'gate-a/00-oversigt.png', fullPage: true }).catch(async () => { mkdirSync(OUT + 'gate-a', { recursive: true }); await p.screenshot({ path: OUT + 'gate-a/00-oversigt.png', fullPage: true }); });
  console.log(OUT + 'gate-a/00-oversigt.png');
  for (const skin of ['legacy', 'rig']) {
    const q = await page(390, 844);
    await hatched(q, `/standalone/?sound=off&skin=${skin}&mascot_now=2026-12-07T13:00:00`);
    await shot(q, 'gate-a', `${skin}-390-idle`);
    await dbg(q, 'm.debug.setState({stats:{hunger:15}})'); await dbg(q, 'm.debug.advance(60000)'); await q.waitForTimeout(2500); await shot(q, 'gate-a', `${skin}-390-sulten`);
    await dbg(q, "m.debug.setState({stats:{hunger:95,mood:90,hygiene:90,health:100}})"); await dbg(q, "m.debug.setNow('2026-12-07T22:30:00')"); await q.waitForTimeout(2500); await shot(q, 'gate-a', `${skin}-390-sover`);
    await q.context().close();
  }
}
if (which === 'b' || which === 'all') {
  const T = '&mascot_now=2026-12-07T13:00:00';
  for (const [w, h, tag] of [[390, 844, '390'], [320, 640, '320'], [1280, 800, '1280']]) {
    const p = await page(w, h);
    await p.goto(B + '/standalone/?sound=off' + T); await p.waitForTimeout(1200); await shot(p, 'gate-b', `${tag}-01-aeg`);
    await hatched(p, '/standalone/?sound=off' + T); await shot(p, 'gate-b', `${tag}-02-klaekket`);
    await p.locator('sa-mascot .act[data-act="feed"]').click(); await p.waitForTimeout(500); await shot(p, 'gate-b', `${tag}-03-mad-modal`);
    await p.locator('sa-mascot .food[data-food="ramen"]').click(); await p.waitForTimeout(900); await shot(p, 'gate-b', `${tag}-04-spiser-boble`);
    if (tag !== '390') { await p.context().close(); continue; }
    await dbg(p, 'm.debug.unbusy()'); await dbg(p, "m.debug.game('says')"); await p.waitForTimeout(1500); await shot(p, 'gate-b', '390-05-mascot-says');
    await p.locator('sa-mascot .mg-exit').click(); await dbg(p, 'm.debug.unbusy()');
    await dbg(p, "m.debug.game('jump')"); await p.waitForTimeout(2500); await shot(p, 'gate-b', '390-06-scrap-jump');
    await p.locator('sa-mascot .mg-exit').click(); await dbg(p, 'm.debug.unbusy()');
    await dbg(p, "m.debug.game('tap')"); await p.waitForTimeout(3000); await shot(p, 'gate-b', '390-07-tap-em');
    await p.locator('sa-mascot .mg-exit').click(); await dbg(p, 'm.debug.unbusy()');
    await dbg(p, 'm.debug.setState({coins:20})');
    await p.locator('sa-mascot .tool.run').click(); await p.waitForTimeout(800); await shot(p, 'gate-b', '390-08-supply-run');
    await p.locator('sa-mascot .shop[data-stop="archive"]').click(); await p.waitForTimeout(3500); await shot(p, 'gate-b', '390-09-supply-run-arkiv');
    await p.locator('sa-mascot .shop[data-stop="kiosk"]').click(); await p.waitForTimeout(9000); await shot(p, 'gate-b', '390-10-chill-mode');
    await dbg(p, 'm.debug.unbusy()');
    await p.locator('sa-mascot .tool.log').click(); await p.waitForTimeout(1500); await shot(p, 'gate-b', '390-11-archive-log');
    const src = await p.evaluate(() => document.querySelector('sa-mascot').shadowRoot.querySelector('.logimg')?.src);
    if (src) { const { writeFileSync } = await import('node:fs'); writeFileSync(OUT + 'gate-b/390-11b-archive-log-kort.png', Buffer.from(src.split(',')[1], 'base64')); }
    await p.keyboard.press('Escape');
    await dbg(p, "m.debug.setState({scraps:[{x:20,y:6},{x:70,y:8}], stats:{hygiene:30}})"); await p.waitForTimeout(700); await shot(p, 'gate-b', '390-12-scraps');
    await dbg(p, "m.debug.setState({scraps:[], sick:false, chillUntil:0, stats:{hunger:95,mood:90,hygiene:90,health:100}})"); await dbg(p, "m.debug.setNow('2026-12-07T22:30:00')"); await p.waitForTimeout(2500); await shot(p, 'gate-b', '390-13-nat');
    await dbg(p, "m.debug.setState({sick:true, stats:{health:1,hunger:0}})"); await dbg(p, 'm.debug.advance(3600000)'); await p.waitForTimeout(900); await shot(p, 'gate-b', '390-14-game-over');
    await p.context().close();
  }
  const d = await page(1280, 1000);
  await d.goto(B + '/host-demo/?tab=direct&mode=all&mascot_now=2026-12-07T13:00:00'); await d.waitForTimeout(2500);
  await d.screenshot({ path: OUT + 'gate-b/host-demo-full-mini-peek.png', fullPage: true }); console.log(OUT + 'gate-b/host-demo-full-mini-peek.png');
  await d.goto(B + '/host-demo/?tab=iframe&mode=full'); await d.waitForTimeout(2500);
  await d.screenshot({ path: OUT + 'gate-b/host-demo-iframe.png', fullPage: true }); console.log(OUT + 'gate-b/host-demo-iframe.png');
  const da = await page(390, 844);
  await hatched(da, '/standalone/?sound=off&lang=da' + T); await shot(da, 'gate-b', '390-15-dansk');
}

if (which === 'c' || which === 'all') {
  const PIECES = [
    { key: 'tee-1312-1', orderRef: 'O1', at: '2026-12-07T12:00:00Z', number: '01', title: '1312 TEE', colorway: 'SORT', category: 'tee' },
    { key: 'tee-rrr-2', orderRef: 'O2', at: '2026-12-07T12:00:00Z', number: '03', title: 'REAL RECOGNIZE REAL TEE', colorway: 'HVID', category: 'tee' },
    { key: 'jeans-1', orderRef: 'O3', at: '2026-12-07T12:00:00Z', number: '13', title: 'JEANS', colorway: 'SORT DENIM', category: 'jeans' },
  ];
  const NAMES = ['', 'VISITOR', 'READER', 'KEEPER', 'KEY HOLDER'];
  const ROOMS = ['street', 'front-desk', 'reading-room', 'stacks', 'vault'];
  const cardFor = (i, extra = {}) => ({ account: i ? 'demo' : null, levelIndex: i, levelName: NAMES[i], peakIndex: i, pieces: i ? PIECES : [], openings: i ? [{ id: 'o1', at: '2026-12-07T18:00:00Z' }] : [], issuedAt: null, room: ROOMS[i], wall: i ? ['sticker:spray', 'piece:O1:tee-1312-1', 'sticker:real', 'piece:O3:jeans-1'] : ['sticker:spray'], seen: ROOMS.map(r => 'room:' + r).concat('door:x'), pending: [], ...extra });
  const setCard = (p, c) => p.evaluate(c => { const m = document.querySelector('sa-mascot'); m.debug.setState({ stage: 'alive', stickers: ['spray', 'real', 'cowboy'], card: c }); }, c);
  for (const [w, h, tag] of [[390, 844, '390'], [1280, 900, '1280']]) {
    const p = await page(w, h);
    await hatched(p, '/standalone/?sound=off&mascot_now=2026-12-07T13:00:00');
    for (let i = 0; i <= 4; i++) { await setCard(p, cardFor(i)); await p.waitForTimeout(700); await shot(p, 'gate-c', `${tag}-rum-${i}-${ROOMS[i]}`); }
    await dbg(p, "m.debug.setNow('2026-12-07T23:30:00')"); await setCard(p, cardFor(2)); await p.waitForTimeout(900); await shot(p, 'gate-c', `${tag}-rum-2-reading-room-nat`);
    await p.context().close();
  }
  const p = await page(390, 844);
  await hatched(p, '/standalone/?sound=off&mascot_now=2026-12-07T13:00:00');
  await setCard(p, cardFor(2));
  await p.locator('sa-mascot .plate-btn').click(); await p.waitForTimeout(300); await shot(p, 'gate-c', '390-rooms');
  await p.locator('sa-mascot [data-x="card"]').click(); await p.waitForTimeout(300); await shot(p, 'gate-c', '390-the-card');
  await p.keyboard.press('Escape');
  await p.locator('sa-mascot .plate-btn').click(); await p.locator('sa-mascot [data-x="curate"]').click(); await p.waitForTimeout(300); await shot(p, 'gate-c', '390-curate');
  await p.keyboard.press('Escape');
  await p.locator('sa-mascot .chip.l').click(); await p.locator('sa-mascot [data-tab="pieces"]').click(); await p.locator('sa-mascot [data-piece="0"]').click(); await p.waitForTimeout(400); await shot(p, 'gate-c', '390-skuffer-plade');
  await p.locator('sa-mascot [data-tab="stamps"]').click(); await p.waitForTimeout(200); await shot(p, 'gate-c', '390-stempler');
  await p.keyboard.press('Escape');
  const { writeFileSync } = await import('node:fs');
  for (const i of [1, 2, 4]) {
    await setCard(p, cardFor(i)); await p.waitForTimeout(300);
    await p.locator('sa-mascot .tool.log').click(); await p.waitForTimeout(1800);
    const src = await p.evaluate(() => document.querySelector('sa-mascot').shadowRoot.querySelector('.logimg')?.src);
    if (src) { writeFileSync(`${OUT}gate-c/log-${['', 'standard', 'edition', '', 'inverteret'][i]}.png`, Buffer.from(src.split(',')[1], 'base64')); console.log(`${OUT}gate-c/log-${i}.png`); }
    await p.keyboard.press('Escape');
  }
  // ceremonier (stillbilleder midt i og efter)
  await setCard(p, cardFor(3, { seen: ['room:street', 'room:front-desk'], pending: ['room:stacks'], room: 'front-desk' }));
  await p.evaluate(() => { const m = document.querySelector('sa-mascot'); m.ceremonyShown = false; m.maybeCeremony(); });
  await p.waitForTimeout(700); await shot(p, 'gate-c', '390-key-turn-a');
  await p.waitForTimeout(2200); await shot(p, 'gate-c', '390-key-turn-b');
  await p.locator('sa-mascot .cere [data-x="enter"]').click(); await p.waitForTimeout(500);
  await setCard(p, cardFor(3, { pending: ['piece:O1:tee-1312-1', 'piece:O2:tee-rrr-2'].map(x => x) }));
  await p.evaluate(() => { const m = document.querySelector('sa-mascot'); m.ceremonyShown = false; m.maybeCeremony(); });
  await p.waitForTimeout(400); await shot(p, 'gate-c', '390-indlemmelse-a');
  await p.waitForTimeout(1600); await shot(p, 'gate-c', '390-indlemmelse-b');
  await p.context().close();
}
await browser.close();
console.log('KONSOLFEJL:', errors.length, errors.slice(0, 5));
