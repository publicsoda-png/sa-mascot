import { test, expect } from './fixtures';

// Mod produktionsbygget (vite preview på 5182). Simuleret langsom 4G via CDP.
for (const skin of ['legacy', 'rig'] as const) {
  test(`første visning ${skin}: bytes og lange opgaver i tomgang (langsom 4G)`, async ({ page, browserName }, info) => {
    test.skip(info.project.name !== 'mobil-390' || browserName !== 'chromium', 'måles én gang');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    let bytes = 0;
    cdp.on('Network.loadingFinished', (e: any) => { bytes += e.encodedDataLength; });
    await page.addInitScript(() => {
      (window as any).__long = [];
      new PerformanceObserver(l => l.getEntries().forEach(e => (window as any).__long.push(e.duration))).observe({ type: 'longtask', buffered: true });
    });
    const t0 = Date.now();
    await page.goto(`http://localhost:5182/standalone/?sound=off&skin=${skin}`, { waitUntil: 'load' });
    await page.waitForFunction(() => { const m: any = document.querySelector('sa-mascot'); const r = m?.shadowRoot; return r && (r.querySelector('.petwrap img[src]') || r.querySelector('.petwrap svg')); });
    const firstView = bytes, ms = Date.now() - t0;
    await page.evaluate(() => { (window as any).__long = []; });
    await page.waitForTimeout(2000); // tomgang (før baggrundshentning af ark)
    const longIdle = await page.evaluate(() => (window as any).__long as number[]);
    info.annotations.push({ type: 'perf', description: `${skin}: første visning ${(firstView / 1024).toFixed(0)} KB på ${ms} ms; lange opgaver i tomgang: ${longIdle.length}` });
    console.log(`[perf] ${skin}: første visning ${(firstView / 1024).toFixed(0)} KB, ${ms} ms, lange opgaver i tomgang ${longIdle.length}`);
    expect(firstView).toBeLessThan(skin === 'legacy' ? 1.5 * 1024 * 1024 : 300 * 1024 + 80 * 1024 /* font 72 KB tælles separat */);
    expect(longIdle.filter(d => d > 50)).toEqual([]);
  });
}
