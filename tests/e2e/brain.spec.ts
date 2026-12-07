import { test, expect, dbg, ready, hatch } from './fixtures';

for (const fejl of ['timeout', '500', 'refusal', 'badjson'] as const) {
  test(`proxy ${fejl} → lokal hjerne, boble vises, ingen JS-fejl`, async ({ page, allow }) => {
    // Browseren selv logger "Failed to load resource" ved en tilsigtet 500 — det er netværksniveau, ikke vores kode.
    allow(/localhost:4020\/fejl\//); allow(/Failed to load resource: the server responded with a status of 500/);
    await page.goto(`/standalone/?sound=off&brain=http://localhost:4020/fejl/${fejl}`);
    await ready(page);
    await hatch(page);
    const t0 = Date.now();
    await dbg(page, "m.debug.moment('greet_day')");
    expect(Date.now() - t0).toBeLessThan(4000);
    await expect(page.locator('sa-mascot .think .t')).toBeVisible();
    expect(await dbg(page, 'm.debug.brain().lastSource')).toBe('local');
  });
}

test('mock-proxy svarer; kaldet indeholder intet konto-id', async ({ page }) => {
  await page.goto('/host-demo/?tab=direct&mode=full');
  await page.waitForFunction(() => (window as any).received?.some((r: any) => r.type === 'mascot:ready'));
  await page.evaluate(() => { (window as any).demo.actions.login(); (window as any).demo.actions.brain(); });
  await page.waitForTimeout(500);
  await dbg(page, 'm.debug.setState({ stage: "alive" })');
  await dbg(page, "m.debug.moment('greet_day')");
  expect(await dbg(page, 'm.debug.brain().lastSource')).toBe('remote');
  const bodies = await (await page.request.get('http://localhost:4020/debug/last')).json();
  const last = JSON.stringify(bodies[bodies.length - 1]);
  expect(last).toContain('greet_day');
  expect(last).not.toMatch(/demo-account-001|account|email|orderRef/);
});
