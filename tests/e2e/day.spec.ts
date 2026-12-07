import { test, expect, dbg, ready, hatch } from './fixtures';

const T0 = '2026-12-07T10:00:00';

test('en hel dag med stillet ur: klæk → mad → spil → supply run → nat → morgen', async ({ page, errors }) => {
  await page.goto(`/standalone/?sound=off&mascot_now=${T0}`);
  await ready(page);
  expect(await dbg(page, 'new Date(m.debug.now()).getHours()')).toBe(10);
  await hatch(page);

  // mad
  await page.locator('sa-mascot .act[data-act="feed"]').click();
  await page.locator('sa-mascot .food[data-food="cookie"]').click();
  await expect.poll(() => dbg(page, 'm.debug.getState().mem.counts.fed')).toBe(1);
  await expect(page.locator('sa-mascot .think .t')).toBeVisible();
  await dbg(page, 'm.debug.unbusy()');

  // spil: MASCOT SAYS, to runder ved at læse sekvensen
  await dbg(page, "m.debug.game('says')");
  const mg = page.locator('sa-mascot .mg');
  await expect(mg).toBeVisible();
  for (let round = 1; round <= 2; round++) {
    await page.waitForFunction(r => { const g: any = document.querySelector('sa-mascot')!.shadowRoot!.querySelector('.mg'); return g?.__says?.accepting() && g.__says.seq().length === r; }, round, { timeout: 15000 });
    const seq: number[] = await page.evaluate(() => (document.querySelector('sa-mascot')!.shadowRoot!.querySelector('.mg') as any).__says.seq());
    for (const i of seq) await page.locator(`sa-mascot .mg-pad[data-i="${i}"]`).dispatchEvent('pointerdown');
  }
  await page.waitForTimeout(400);
  await page.locator('sa-mascot .mg-exit').click();
  await expect(mg).toHaveCount(0);
  await expect.poll(() => dbg(page, 'm.debug.getState().coins')).toBe(2);
  await dbg(page, 'm.debug.unbusy()');

  // SUPPLY RUN
  await dbg(page, 'm.debug.setState({ coins: 20 })');
  await page.locator('sa-mascot .tool.run').click();
  await expect(page.locator('sa-mascot .run-scene')).toBeVisible();
  await expect(page.locator('sa-mascot .run-scene .brandline')).toHaveText('SENSE ARCHIVES');
  await page.locator('sa-mascot .shop[data-stop="archive"]').click();
  await expect.poll(() => dbg(page, 'm.debug.getState().stash.archive'), { timeout: 6000 }).toBe(true);
  await page.locator('sa-mascot .shop[data-stop="kiosk"]').click();
  await expect.poll(() => dbg(page, 'm.debug.getState().stash.kiosk'), { timeout: 6000 }).toBe(true);
  await expect.poll(() => dbg(page, 'm.debug.getState().chillUntil > m.debug.now()'), { timeout: 15000 }).toBe(true);
  expect(await dbg(page, 'm.debug.getState().coins')).toBe(5);
  await expect(page.locator('sa-mascot .run-scene')).toHaveCount(0);

  // aften: pleje (stats sættes som efter en aften med mad og leg), så kl. 22:30 sover den af sig selv
  await dbg(page, "m.debug.setNow('2026-12-07T21:30:00')");
  await dbg(page, 'm.debug.setState({ sick: false, stats: { hunger: 95, mood: 90, hygiene: 90, energy: 60, health: 100 } })');
  await dbg(page, "m.debug.setNow('2026-12-07T22:30:00')");
  const st = await dbg(page, 'm.debug.getState()');
  expect(st.sleepStart).toBeTruthy();
  await expect(page.locator('sa-mascot .night')).toHaveClass(/on/);
  // morgen: vågner selv efter 9 timer
  await dbg(page, "m.debug.setNow('2026-12-08T08:10:00')");
  await expect(page.locator('sa-mascot .night')).not.toHaveClass(/on/);
  expect(await dbg(page, 'm.debug.getState().stage')).toBe('alive');
  // synlig tekst: aldrig mummy/mumie, altid MASCOT
  const text = await page.evaluate(() => document.querySelector('sa-mascot')!.shadowRoot!.textContent || '');
  expect(text).toContain('MASCOT');
  expect(text).not.toMatch(/mumm|mumie|plug|police/i);
  void errors;
});

test('søvn-nægtelse og LIGHTS vækker om natten', async ({ page }) => {
  await page.goto(`/standalone/?sound=off&mascot_now=2026-12-07T14:00:00`);
  await ready(page);
  await hatch(page);
  await dbg(page, 'm.debug.setState({ stats: { hunger: 30 } })');
  await page.locator('sa-mascot .act[data-act="lights"]').click();
  await expect(page.locator('sa-mascot .think')).not.toHaveClass(/off/);
  expect(await dbg(page, 'm.debug.getState().sleepStart')).toBeNull();
  await dbg(page, 'm.debug.setState({ stats: { hunger: 90, hygiene: 90, mood: 90 } })');
  await dbg(page, "m.debug.setNow('2026-12-07T23:00:00')");
  expect(await dbg(page, 'm.debug.getState().sleepStart')).toBeTruthy();
  await page.locator('sa-mascot .act[data-act="lights"]').click();
  expect(await dbg(page, 'm.debug.getState().sleepStart')).toBeNull();
  expect(await dbg(page, 'm.debug.getState().awakeUntil')).toBe(new Date('2026-12-08T08:00:00').getTime());
});

test('SCRAP JUMP og TAP \'EM kan spilles og forlades uden fejl', async ({ page }) => {
  await page.goto(`/standalone/?sound=off&mascot_now=${T0}`);
  await ready(page);
  await hatch(page);
  for (const k of ['jump', 'tap']) {
    await dbg(page, `m.debug.game('${k}')`);
    await expect(page.locator('sa-mascot .mg')).toBeVisible();
    await page.waitForTimeout(2600);
    if (k === 'tap') {
      const mole = page.locator('sa-mascot .mg-mole:not(.scrap)').first();
      await mole.waitFor({ timeout: 5000 }).then(() => mole.dispatchEvent('pointerdown')).catch(() => {});
    } else await page.locator('sa-mascot .mg-stage').dispatchEvent('pointerdown');
    await page.locator('sa-mascot .mg-exit').click();
    await expect(page.locator('sa-mascot .mg')).toHaveCount(0);
    await dbg(page, 'm.debug.unbusy()');
  }
});

test('død i standalone = GAME OVER og nyt æg (hård reset); scraps kan fejes', async ({ page }) => {
  await page.goto(`/standalone/?sound=off&mascot_now=${T0}`);
  await ready(page);
  await hatch(page);
  await dbg(page, 'm.debug.setState({ scraps: [{ x: 20, y: 6 }, { x: 60, y: 8 }] })');
  await page.locator('sa-mascot .scrap').first().click();
  expect(await dbg(page, 'm.debug.getState().scraps.length')).toBe(1);
  await dbg(page, 'm.debug.setState({ sick: true, stats: { health: 1, hunger: 0 } })');
  await dbg(page, 'm.debug.advance(3600000)');
  await expect(page.locator('sa-mascot .overlay')).toBeVisible();
  await expect(page.locator('sa-mascot .overlay')).toContainText('GAME OVER');
  await page.locator('sa-mascot .overlay').click();
  expect(await dbg(page, 'm.debug.getState().stage')).toBe('egg');
});

test('gem-kode: ud og ind igen, og et gammelt sa_mummy_v1-gem læses ved første åbning', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('seeded')) {
      localStorage.setItem('seeded', '1');
      localStorage.setItem('sa_mummy_v1', JSON.stringify({ v: 1, stage: 'alive', born: Date.now() - 864e5, lastSeen: Date.now() - 60000, stats: { hunger: 70, energy: 70, mood: 70, hygiene: 70, health: 100 }, sick: false, scraps: [], level: 3, xp: 5, coins: 9, stickers: ['cowboy', 'spray'], sound: true, lastPoop: Date.now() }));
    }
  });
  await page.goto('/standalone/?sound=off');
  await ready(page);
  expect(await dbg(page, 'm.debug.getState().bond')).toBe(3);
  expect(await dbg(page, 'm.debug.getState().stickers')).toEqual(['cowboy', 'spray']);
  await page.locator('sa-mascot [data-act="save"]').click();
  const code = await page.locator('sa-mascot textarea').inputValue();
  expect(code.length).toBeGreaterThan(50);
  await dbg(page, 'm.debug.setState({ coins: 99 })');
  await page.locator('sa-mascot [data-x="load"]').click();
  expect(await dbg(page, 'm.debug.getState().coins')).toBe(9);
});
