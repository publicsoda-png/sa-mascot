#!/usr/bin/env node
// Samler review-screenshots til Gate A / B (og C). Kræver dev-server på 5180 + mock på 4020. Lyd slået fra.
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
await browser.close();
console.log('KONSOLFEJL:', errors.length, errors.slice(0, 5));
