/**
 * Kontrakt 1.1 — "kortet åbner rum" (LEVEL-BELONNINGER-PLAN §5, L1–L4).
 * Kører mod host-demo (direkte element); iframe-varianten ligger i tests/contract.
 */
import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';

const T = '2026-12-07T13:00:00';
async function open(page: Page, extra = '') {
  await page.goto(`/host-demo/?tab=direct&mode=full&mascot_now=${T}${extra}`);
  await page.waitForFunction(() => (window as any).received?.some((r: any) => r.type === 'mascot:ready'));
  await page.evaluate(() => (document.querySelector('sa-mascot') as any).debug.setState({ stage: 'alive' }));
}
const card = (page: Page) => page.evaluate(() => (document.querySelector('sa-mascot') as any).debug.getState().card);
const rw = (page: Page) => page.evaluate(() => { const r = (document.querySelector('sa-mascot') as any).rewards(); return { rooms: r.rooms, room: r.room, seal: r.seal?.numeral ?? null, wallSlots: r.wallSlots }; });
const act = (page: Page, a: string) => page.evaluate(x => (window as any).card.A[x](), a);
const level = async (page: Page, v: string) => { await page.selectOption('#c-level', v); };
const enter = (page: Page) => page.locator('sa-mascot .cere [data-x="enter"]').click();

test('hel rejse: gæst → login I → køb → II → åbning → III → refusion → fald til I → log ud → konto B', async ({ page }) => {
  await open(page);
  expect((await rw(page)).rooms).toEqual(['street']);
  await expect(page.locator('sa-mascot .plate-btn')).toHaveText('THE STREET');
  await level(page, '1'); await act(page, 'acctA');
  await expect(page.locator('sa-mascot .cere.key')).toBeVisible();
  await expect(page.locator('sa-mascot .cere .rname')).toHaveText('FRONT DESK');
  await enter(page);
  expect(await rw(page)).toMatchObject({ room: 'front-desk', seal: 'I', wallSlots: 5 });
  await act(page, 'buy');
  await expect.poll(async () => (await card(page)).pieces.length).toBe(1);
  await level(page, '2');
  await expect.poll(async () => (await rw(page)).rooms).toContain('reading-room');
  await act(page, 'opening');
  await expect.poll(async () => (await card(page)).openings.length).toBe(1);
  await level(page, '3');
  await expect.poll(async () => (await rw(page)).seal).toBe('III');
  await act(page, 'refund');
  await expect.poll(async () => (await card(page)).pieces.length).toBe(0);
  await level(page, '1');
  await expect.poll(async () => (await rw(page)).seal).toBe('I');
  expect((await rw(page)).rooms).toContain('stacks'); // rum beholdes (peak)
  await page.evaluate(() => (window as any).demo.actions.logout());
  await expect.poll(async () => (await rw(page)).rooms).toEqual(['street']);
  await level(page, '1'); await act(page, 'acctB');
  await expect.poll(async () => (await card(page)).peakIndex).toBe(1);
  expect((await card(page)).pieces).toEqual([]);
});

test('0 → 2 giver én KEY TURN (READING ROOM) med begge rum; genindlæsning midt i viser den igen; efter ENTER aldrig mere', async ({ page }) => {
  await open(page);
  await level(page, '2'); await act(page, 'acctA');
  await expect(page.locator('sa-mascot .cere.key')).toHaveCount(1);
  await expect(page.locator('sa-mascot .cere .rname')).toHaveText('READING ROOM');
  await expect(page.locator('sa-mascot .cere .posts')).toContainText('FRONT DESK');
  await expect(page.locator('sa-mascot .cere .posts')).toContainText('READING ROOM');
  // genindlæs midt i ceremonien
  await open(page);
  await level(page, '2'); await act(page, 'acctA');
  await expect(page.locator('sa-mascot .cere.key')).toBeVisible();
  await enter(page);
  await expect(page.locator('sa-mascot .cere')).toHaveCount(0);
  await open(page);
  await level(page, '2'); await act(page, 'acctA');
  await page.waitForTimeout(2000);
  await expect(page.locator('sa-mascot .cere')).toHaveCount(0);
});

test('to ventende ceremonier → kun én pr. besøg; pladen vises næste gang', async ({ page }) => {
  await open(page);
  await level(page, '1'); await act(page, 'acctA');
  await enter(page);
  await act(page, 'buy');
  await expect(page.locator('sa-mascot .cere.inlay')).toHaveCount(0); // allerede én ceremoni dette besøg
  expect((await card(page)).pending).toHaveLength(1);
  await open(page);
  await level(page, '1'); await act(page, 'acctA');
  await expect(page.locator('sa-mascot .cere.inlay')).toBeVisible();
  await expect(page.locator('sa-mascot .cere .plate .pt')).toHaveText('1312 TEE');
  await expect(page.locator('sa-mascot .cere .plate .pm')).toHaveAttribute('src', /g_1312\.png$/);
  await page.locator('sa-mascot .cere [data-x="enter"]').click();
  expect((await card(page)).pending).toEqual([]);
});

test('fald og refusion: ingen ceremoni og ingen ord om køb/tab', async ({ page }) => {
  await open(page);
  await level(page, '3'); await act(page, 'acctA'); await enter(page);
  await act(page, 'buy');
  await level(page, '1');
  await act(page, 'refund');
  await page.waitForTimeout(500);
  await expect(page.locator('sa-mascot .cere')).toHaveCount(0);
  const txt = await page.evaluate(() => (document.querySelector('sa-mascot') as any).shadowRoot.textContent as string);
  expect(txt).not.toMatch(/\b(BUY|LOST|EXPIRED|KØB|TABT|UDLØBET)\b/);
});

test('ROOMS og THE CARD: låste rækker uden knap, værtens navne (begge navnesæt), ingen grænsetal', async ({ page }) => {
  await open(page);
  await level(page, '2'); await act(page, 'acctA'); await enter(page);
  await page.locator('sa-mascot .plate-btn').click();
  await expect(page.locator('sa-mascot .rlist button[data-room]')).toHaveCount(3);
  await expect(page.locator('sa-mascot .rlist .lk')).toHaveCount(2);
  await expect(page.locator('sa-mascot .rlist .lk').first()).toContainText('LOCKED · KEEPER');
  await expect(page.locator('sa-mascot .rlist .lk').last()).toContainText('BY INVITATION');
  await page.locator('sa-mascot [data-x="card"]').click();
  await expect(page.locator('sa-mascot .cardview .lv')).toHaveText('READER');
  await expect(page.locator('sa-mascot .cardview')).toContainText('CARE NEVER CHANGES YOUR CARD.');
  const body = await page.locator('sa-mascot .cardview').innerText();
  expect(body).not.toMatch(/\b(100|200|30 MIN|60 MIN|90 MIN)\b|KR\b|%/);
  await page.keyboard.press('Escape');
  await page.selectOption('#c-names', 'b');
  await page.locator('sa-mascot .plate-btn').click();
  await page.locator('sa-mascot [data-x="card"]').click();
  await expect(page.locator('sa-mascot .cardview .lv')).toHaveText('ARCHIVED');
  await expect(page.locator('sa-mascot .ladder')).toContainText('VAULT');
});

test('rumvalg huskes efter genindlæsning; CURATE med tryk og tastatur', async ({ page }) => {
  await open(page);
  await level(page, '2'); await act(page, 'acctA'); await enter(page);
  await page.locator('sa-mascot .plate-btn').click();
  await page.locator('sa-mascot [data-room="front-desk"]').click();
  expect((await rw(page)).room).toBe('front-desk');
  await page.evaluate(() => (document.querySelector('sa-mascot') as any).debug.setState({ stickers: ['spray'] }));
  await page.locator('sa-mascot .plate-btn').click();
  await page.locator('sa-mascot [data-x="curate"]').click();
  await expect(page.locator('sa-mascot .slots button')).toHaveCount(8);
  await page.locator('sa-mascot .slots button[data-slot="2"]').click();
  await page.locator('sa-mascot .picker [data-item="sticker:spray"]').focus();
  await page.keyboard.press('Enter');
  expect((await card(page)).wall[2]).toBe('sticker:spray');
  await open(page);
  await level(page, '2'); await act(page, 'acctA');
  expect((await rw(page)).room).toBe('front-desk');
  expect((await card(page)).wall[2]).toBe('sticker:spray');
});

test('gæst kan ikke få plader; åbning mens appen er skjult giver intet stempel', async ({ page }) => {
  await open(page);
  await page.evaluate(() => (window as any).demo.actions.paid());
  expect((await card(page)).pieces).toEqual([]);
  await level(page, '1'); await act(page, 'acctA'); await enter(page);
  await page.evaluate(() => (window as any).demo.actions.hide());
  await page.evaluate(() => (window as any).demo.send({ type: 'drop.opened', payload: { id: 'x1' } }));
  expect((await card(page)).openings).toEqual([]);
  await page.evaluate(() => (window as any).demo.actions.show());
  await page.evaluate(() => (window as any).demo.send({ type: 'drop.opened', payload: { id: 'x2' } }));
  await expect.poll(async () => (await card(page)).openings.map((o: any) => o.id)).toEqual(['x2']);
});

test('signatur: gyldig accepteres, ødelagt kasseres med én mascot:error; net fra ændrer intet', async ({ page }) => {
  await open(page);
  await level(page, '1'); await act(page, 'acctA'); await enter(page);
  await page.click('#c-off'); // net fra
  await level(page, '3');
  await page.waitForTimeout(300);
  expect((await card(page)).levelIndex).toBe(1);
  await page.click('#c-off'); // net til → push
  await expect.poll(async () => (await card(page)).levelIndex).toBe(3);
  await act(page, 'signed');
  await page.waitForTimeout(300);
  expect((await card(page)).levelIndex).toBe(3);
  await page.click('#c-off'); // net fra, så level 4 kun sendes som ødelagt pakke
  const before = JSON.stringify(await card(page));
  await level(page, '4');
  const errsBefore = await page.evaluate(() => (window as any).received.filter((r: any) => r.type === 'mascot:error').length);
  // ødelagt signatur på level 4 → kasseres
  await act(page, 'badsig');
  await expect.poll(() => page.evaluate(() => (window as any).received.filter((r: any) => r.type === 'mascot:error').length)).toBe(errsBefore + 1);
  expect(JSON.stringify(await card(page))).toBe(before);
  expect((await page.evaluate(() => (window as any).received.filter((r: any) => r.type === 'mascot:error')))[errsBefore].detail.code).toBe('entitlements_sig');
});

test('iframe: besked fra fremmed oprindelse ændrer intet', async ({ page }) => {
  await page.goto(`/host-demo/embed.html?mode=full&origin=http://example.invalid&mascot_now=${T}`);
  await page.waitForFunction(() => (document.querySelector('sa-mascot') as any)?.debug?.getState());
  // Siden selv (localhost) er ikke den betroede oprindelse → configure/hændelser ignoreres.
  await page.evaluate(() => window.postMessage({ v: 1, ns: 'sa-mascot', type: 'configure', payload: { account: { id: 'x', ageConfirmed: true }, level: { index: 4, name: 'X' } } }, '*'));
  await page.waitForTimeout(400);
  expect((await card(page)).account).toBeNull();
});

test('reduced motion: ingen transform-animation i ceremonien; samme tekst og knap', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await level(page, '1'); await act(page, 'acctA');
  await expect(page.locator('sa-mascot .cere.calm')).toBeVisible();
  const anims = await page.evaluate(() => [...(document.querySelector('sa-mascot') as any).shadowRoot.querySelectorAll('.cere *')].map((e: Element) => getComputedStyle(e).animationName).filter(n => n !== 'none'));
  expect(anims).toEqual([]);
  await expect(page.locator('sa-mascot .cere [data-x="enter"]')).toHaveText('ENTER');
});

test('ARCHIVE LOG: segl og layout pr. level; ingen konto-id, ordre eller arkivnummer i kortet', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const calls: string[] = [];
    const orig = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t: string, ...a: any[]) { calls.push(String(t)); return (orig as any).call(this, t, ...a); };
    (window as any).__fill = calls;
  });
  await level(page, '4'); await act(page, 'acctA'); await enter(page);
  await act(page, 'buy');
  await page.evaluate(() => (document.querySelector('sa-mascot') as any).debug.log());
  await expect.poll(() => page.evaluate(() => ((document.querySelector('sa-mascot') as any).shadowRoot.querySelector('.logimg') as HTMLImageElement)?.src?.length || 0)).toBeGreaterThan(1000);
  const texts: string[] = await page.evaluate(() => (window as any).__fill);
  expect(texts).toContain('IV');
  const all = texts.join(' ');
  expect(all).not.toMatch(/demo-konto|ORD-|apy|1312 TEE|\b01\b/);
});
