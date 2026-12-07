import { test as base, expect, type Page } from '@playwright/test';

/** Fanger konsolfejl, sidefejl og mislykkede netværkskald. Lyd er altid slået fra. */
export const test = base.extend<{ errors: string[]; allow: (re: RegExp) => void }>({
  errors: async ({ page }, use) => {
    const errors: string[] = [];
    (page as any)._allow = [] as RegExp[];
    const allowed = (s: string) => ((page as any)._allow as RegExp[]).some(r => r.test(s));
    await page.addInitScript(() => { (window as any).__SA_MASCOT_MUTE = true; });
    page.on('console', m => { if (m.type() === 'error' && !allowed(m.text())) errors.push('console: ' + m.text()); });
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('requestfailed', r => { const t = r.failure()?.errorText || ''; if (!/ERR_ABORTED/.test(t) && !allowed(r.url())) errors.push(`requestfailed: ${r.url()} ${t}`); });
    page.on('response', r => { if (r.status() >= 400 && !allowed(r.url())) errors.push(`http ${r.status()}: ${r.url()}`); });
    await use(errors);
    expect(errors, 'konsolfejl / fejlede kald').toEqual([]);
  },
  allow: async ({ page, errors }, use) => { void errors; { await use((re: RegExp) => (page as any)._allow.push(re)); } },
});
export { expect };

export const el = (page: Page) => page.locator('sa-mascot').first();
export async function dbg<T = any>(page: Page, js: string): Promise<T> {
  return page.evaluate(`(async () => { const m = document.querySelector('sa-mascot'); return (${js}); })()`) as Promise<T>;
}
export async function ready(page: Page) {
  await page.waitForFunction(() => { const m: any = document.querySelector('sa-mascot'); return m?.debug?.getState?.(); });
}
export async function hatch(page: Page) {
  for (let i = 0; i < 3; i++) await page.locator('sa-mascot .petwrap').click();
  await expect.poll(() => dbg(page, 'm.debug.getState().stage')).toBe('alive');
  await page.waitForTimeout(300);
  await dbg(page, 'm.debug.unbusy()');
}
