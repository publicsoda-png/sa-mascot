/**
 * Kontrakt-testpakke v1. Køres mod (1) elementet direkte og (2) iframe-broen (= WebView-simulering) i host-demo.
 * Samme pakke kan senere køres af SA-appens byggere mod deres egen vært (se docs/KONTRAKT.md §Test).
 */
import { test, expect } from '../e2e/fixtures';
import type { Page, Frame } from '@playwright/test';

type Kind = 'direct' | 'iframe';
async function open(page: Page, kind: Kind, mode = 'full') {
  await page.goto(`/host-demo/?tab=${kind}&mode=${mode}&mascot_now=2026-12-07T12:00:00`);
  await page.waitForFunction(() => (window as any).received?.some((r: any) => r.type === 'mascot:ready'));
}
/** Konteksten hvor <sa-mascot> bor. */
async function inner(page: Page, kind: Kind): Promise<Page | Frame> {
  if (kind === 'direct') return page;
  const f = page.frames().find(f => f.url().includes('embed.html'));
  if (!f) throw new Error('ingen iframe');
  return f;
}
const st = (ctx: Page | Frame) => ctx.evaluate(() => (document.querySelector('sa-mascot') as any).debug.getState());
const received = (page: Page, type: string) => page.evaluate(t => (window as any).received.filter((r: any) => r.type === t), type);

for (const kind of ['direct', 'iframe'] as Kind[]) {
  test.describe(`kontrakt v1 · ${kind}`, () => {
    test('mascot:ready med version og kontrakt 1, derefter mascot:state', async ({ page }) => {
      await open(page, kind);
      const r = await received(page, 'mascot:ready');
      expect(r[0].detail).toMatchObject({ contract: 1 });
      expect(typeof r[0].detail.version).toBe('string');
      await expect.poll(() => received(page, 'mascot:state').then(x => x.length)).toBeGreaterThan(0);
      const s = (await received(page, 'mascot:state'))[0].detail;
      expect(Object.keys(s).sort()).toEqual(['bond', 'mood', 'needs', 'stage']);
    });

    test('order.paid låser den rigtige sticker op (regel fra unlocks.json)', async ({ page }) => {
      await open(page, kind);
      const ctx = await inner(page, kind);
      await page.waitForTimeout(300);
      await page.evaluate(() => (window as any).demo.actions.paid());
      await expect.poll(async () => (await st(ctx)).unlocks).toEqual(expect.arrayContaining(['ph_order_first', 'ph_order_category_a']));
    });

    test('level.changed låser level-ting op; ukendte typer ignoreres stille', async ({ page }) => {
      await open(page, kind);
      const ctx = await inner(page, kind);
      await page.waitForTimeout(300);
      await page.evaluate(() => { (window as any).demo.actions.level(); (window as any).demo.send({ type: 'whatever.unknown', payload: { x: 1 } }); });
      await expect.poll(async () => (await st(ctx)).unlocks).toContain('ph_level_1');
    });

    test('drop.upcoming → tankeboble → mascot:request-navigate {to:"drops"}', async ({ page }) => {
      await open(page, kind);
      const ctx = await inner(page, kind);
      await ctx.evaluate(() => { const m: any = document.querySelector('sa-mascot'); m.debug.setState({ stage: 'alive' }); });
      await page.evaluate(() => (window as any).demo.actions.dropsoon());
      const bubble = ctx.locator('sa-mascot .think.nav .cloud');
      await expect(bubble).toBeVisible();
      await bubble.click();
      await expect.poll(() => received(page, 'mascot:request-navigate').then(x => x.map((r: any) => r.detail.to))).toContain('drops');
    });

    test('mascot:milestone udsendes præcis én gang', async ({ page }) => {
      await open(page, kind);
      const ctx = await inner(page, kind);
      await ctx.evaluate(() => {
        const m: any = document.querySelector('sa-mascot');
        m.debug.setState({ stage: 'alive', careDays: ['a', 'b', 'c', 'd', 'e', 'f'], stats: { hunger: 40 } });
      });
      for (let i = 0; i < 2; i++) {
        await ctx.evaluate(() => { const m: any = document.querySelector('sa-mascot'); m.debug.unbusy(); m.feed('cookie'); });
        await page.waitForTimeout(200);
        await ctx.evaluate(() => { const m: any = document.querySelector('sa-mascot'); m.debug.setState({ stats: { hunger: 40 } }); });
      }
      await page.waitForTimeout(300);
      const ms = await received(page, 'mascot:milestone');
      expect(ms.filter((m: any) => m.detail.id === 'care_7_days').length).toBe(1);
    });

    test('gæst → konto: gæstens MASCOT flettes ind ved login (én gang)', async ({ page }) => {
      await open(page, kind);
      const ctx = await inner(page, kind);
      await ctx.evaluate(() => { const m: any = document.querySelector('sa-mascot'); m.debug.setState({ stage: 'alive', bond: 4, stickers: ['cowboy'], eggTaps: 3 }); });
      await page.evaluate(() => (window as any).demo.actions.login());
      await expect.poll(async () => (await st(ctx)).bond).toBe(4);
      expect((await st(ctx)).stickers).toContain('cowboy');
      await page.evaluate(() => (window as any).demo.actions.logout());
      await page.waitForTimeout(400);
    });

    test('mascot:resize sendes med højden', async ({ page }) => {
      await open(page, kind);
      await expect.poll(() => received(page, 'mascot:resize').then(x => x.length)).toBeGreaterThan(0);
      const r = (await received(page, 'mascot:resize'))[0].detail;
      expect(r.height).toBeGreaterThan(100);
    });
  });
}

test('mini: OPEN beder værten om at navigere; peek har ingen HUD', async ({ page }) => {
  await page.goto('/host-demo/?tab=direct&mode=all');
  await page.waitForFunction(() => (window as any).received?.filter((r: any) => r.type === 'mascot:ready').length >= 3);
  await page.locator('sa-mascot[mode="mini"] .open').click();
  await expect.poll(() => page.evaluate(() => (window as any).received.filter((r: any) => r.type === 'mascot:request-navigate').map((r: any) => r.detail))).toContainEqual({ to: 'account', ref: 'mascot' });
  const peekText = await page.evaluate(() => (document.querySelector('sa-mascot[mode="peek"]') as any).shadowRoot.querySelector('.peek')?.innerText?.trim());
  expect(peekText).toBe('');
  await expect(page.locator('sa-mascot[mode="peek"] .act')).toHaveCount(0);
});

for (const kind of ['direct', 'iframe'] as Kind[]) {
  test(`kontrakt 1.1 · ${kind}: mascot:ready har minor 1; entitlements.changed åbner rum; v1.0-felter uændrede`, async ({ page }) => {
    await open(page, kind);
    const r = await received(page, 'mascot:ready');
    expect(r[0].detail).toMatchObject({ contract: 1, minor: 1 });
    const ctx = await inner(page, kind);
    await ctx.evaluate(() => (document.querySelector('sa-mascot') as any).debug.setState({ stage: 'alive' }));
    await page.evaluate(() => {
      const d = (window as any).demo;
      d.actions.login();
      d.send({ type: 'entitlements.changed', payload: { entitlements: { v: 1, issuedAt: new Date().toISOString(), level: { index: 2, name: 'READER', peakIndex: 3 }, pieces: [], openings: [] } } });
    });
    await expect.poll(async () => (await st(ctx)).card.peakIndex).toBe(3);
    expect((await st(ctx)).card.levelName).toBe('READER');
  });
}
