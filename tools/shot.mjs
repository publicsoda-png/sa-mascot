#!/usr/bin/env node
// Headless screenshot med konsol-/netværkslog. Lyd er altid slået fra (--mute-audio + __SA_MASCOT_MUTE).
// Brug: node tools/shot.mjs <url> <ud.png> [bredde] [højde] [ventetid-ms] [js-før-screenshot]
import { chromium } from '@playwright/test';
const [url, out, w = '390', h = '844', wait = '2500', js] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2 });
await p.addInitScript(() => { window.__SA_MASCOT_MUTE = true; });
const errs = [];
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(`${m.type()}: ${m.text()}`); });
p.on('pageerror', e => errs.push('pageerror: ' + e.message));
p.on('requestfailed', r => errs.push('requestfailed: ' + r.url() + ' ' + r.failure()?.errorText));
p.on('response', r => { if (r.status() >= 400) errs.push(`http ${r.status()}: ${r.url()}`); });
await p.goto(url, { waitUntil: 'networkidle' });
await p.waitForTimeout(+wait);
if (js) { await p.evaluate(js); await p.waitForTimeout(1200); }
await p.screenshot({ path: out, fullPage: true });
console.log(errs.length ? errs.join('\n') : 'OK: 0 konsolfejl, 0 fejlede kald');
await b.close();
