import { test, expect, dbg, ready, hatch } from './fixtures';

test('320 px knækker ikke: ingen vandret overflow, knapper rører ikke hinanden', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/standalone/?sound=off');
  await ready(page); await hatch(page);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(sw).toBeLessThanOrEqual(320);
  const boxes = await page.locator('sa-mascot .actions .act').evaluateAll(els => els.map(e => e.getBoundingClientRect()).map(r => [r.left, r.right]));
  for (let i = 1; i < boxes.length; i++) expect(boxes[i][0]).toBeGreaterThanOrEqual(boxes[i - 1][1]);
  // ingen klippet tekst i knapperne
  const clipped = await page.locator('sa-mascot .actions .act').evaluateAll(els => els.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent));
  expect(clipped).toEqual([]);
});

test('tastatur: Tab til FEED og Enter åbner modalen; Escape lukker; bobler har aria-live', async ({ page }) => {
  await page.goto('/standalone/?sound=off');
  await ready(page); await hatch(page);
  await page.locator('sa-mascot .act[data-act="feed"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('sa-mascot .modal')).not.toHaveClass(/hidden/);
  await page.keyboard.press('Escape');
  await expect(page.locator('sa-mascot .modal')).toHaveClass(/hidden/);
  await dbg(page, "m.debug.react('hungry')");
  await expect.poll(() => page.evaluate(() => (document.querySelector('sa-mascot') as any).shadowRoot.querySelector('[aria-live]').textContent)).not.toBe('');
});

test('prefers-reduced-motion: rolig udgave (ingen marchering, ingen hop)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/standalone/?sound=off');
  await ready(page);
  const anim = await page.evaluate(() => getComputedStyle((document.querySelector('sa-mascot') as any).shadowRoot.querySelector('.march-track')).animationName);
  expect(anim).toBe('none');
  await expect(page.locator('sa-mascot .device')).toHaveClass(/reduced/);
});

test('RIG-skin: kører ~60 billeder/s og pupillerne følger pegeren', async ({ page }) => {
  await page.goto('/gate-a/?states=idle&poses=0');
  await page.waitForFunction(() => (window as any).rigFps?.[0] > 0, null, { timeout: 8000 });
  await page.waitForTimeout(1500);
  const fps = await page.evaluate(() => (window as any).rigFps[0]);
  expect(fps).toBeGreaterThanOrEqual(50);
  const tile = page.locator('[data-skin="rig"]').first();
  const box = (await tile.boundingBox())!;
  const pupil = () => page.evaluate(() => document.querySelector('[data-skin="rig"] .ink [data-part="pupil"]')!.getAttribute('transform'));
  await page.mouse.move(box.x + 2, box.y + box.height / 2); await page.waitForTimeout(600);
  const left = await pupil();
  await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2); await page.waitForTimeout(600);
  expect(await pupil()).not.toBe(left);
});

test('lyd er fra som standard i indlejret tilstand', async ({ page }) => {
  await page.goto('/host-demo/?tab=direct&mode=full');
  await page.waitForFunction(() => (window as any).received?.some((r: any) => r.type === 'mascot:ready'));
  await expect(page.locator('sa-mascot [data-act="sound"]')).toContainText('OFF');
});

test('ARCHIVE LOG laver et PNG-dagskort', async ({ page }) => {
  await page.goto('/standalone/?sound=off');
  await ready(page); await hatch(page);
  await page.locator('sa-mascot .tool.log').click();
  await expect.poll(() => page.evaluate(() => ((document.querySelector('sa-mascot') as any).shadowRoot.querySelector('.logimg') as HTMLImageElement).src.slice(0, 22))).toBe('data:image/png;base64,');
});
