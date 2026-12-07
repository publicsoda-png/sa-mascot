import { describe, it, expect } from 'vitest';
import { Brain } from '../../src/brain/brain';
import { sanitizeIntent, textOk } from '../../src/brain/intent';
import { validateBank, parseBank, fill, tagsOk } from '../../src/brain/bank';
import { summarize } from '../../src/brain/memory';
import { freshState } from '../../src/core';
import en from '../../src/brain/bank.en.json';
import da from '../../src/brain/bank.da.json';

const ctx = { hour: 14, bond: 3, vars: { d: 3, h: 5, n: 4, score: 9, bond: 3, food: 'RAMEN' } };
const summary = summarize({ ...freshState(Date.now()), stage: 'alive' }, Date.now(), 0);

describe('replikbank', () => {
  it('mindst 400 linjer pr. sprog og 0 fejl i bank-tjek', () => {
    for (const b of [en, da] as any[]) {
      expect(parseBank(b).all.length).toBeGreaterThanOrEqual(400);
      expect(validateBank(b)).toEqual([]);
    }
  });
  it('samme situationer på begge sprog', () => {
    expect(Object.keys((da as any).lines).sort()).toEqual(Object.keys((en as any).lines).sort());
  });
  it('skabeloner kræver alle variabler', () => {
    expect(fill('{d} DAYS', {})).toBeNull();
    expect(fill('{d} DAYS', { d: 3 })).toBe('3 DAYS');
  });
});

describe('lokal hjerne', () => {
  it('samme frø → samme replik', () => {
    const a = new Brain({ lang: 'en', seed: 99 }), b = new Brain({ lang: 'en', seed: 99 });
    for (let i = 0; i < 20; i++) expect(a.local('idle', ctx)).toEqual(b.local('idle', ctx));
  });
  it('ingen gentagelse inden for 30 (eller før puljen er brugt op)', () => {
    for (const lang of ['en', 'da'] as const) for (const sit of ['idle', 'hungry', 'log', 'happy']) {
      const br = new Brain({ lang, seed: 5 });
      const pool = parseBank((lang === 'en' ? en : da) as any).bySit[sit].filter(e => tagsOk(e.tags, ctx)).length;
      const seen: string[] = [];
      const n = Math.min(30, pool);
      for (let i = 0; i < n; i++) { br.local(sit, ctx); seen.push(br.recent[br.recent.length - 1]); }
      expect(new Set(seen).size, `${lang}/${sit}`).toBe(n);
    }
    // idle har over 30 linjer → præcis 30 forskellige i træk
    const br = new Brain({ lang: 'en', seed: 9 });
    const s2 = new Set<string>(); for (let i = 0; i < 30; i++) { br.local('idle', ctx); s2.add(br.recent[br.recent.length - 1]); }
    expect(s2.size).toBe(30);
  });
  it('dansk virker og alle boble-tekster er versaler ≤ 40', () => {
    const br = new Brain({ lang: 'da', seed: 1 });
    for (const sit of ['hungry', 'fed', 'greet_morning', 'return_long', 'log']) {
      const i = br.local(sit, ctx);
      expect(i.bubble?.text?.length || 0).toBeLessThanOrEqual(40);
      expect(i.bubble?.text).toBe(i.bubble?.text?.toUpperCase());
    }
  });
});

describe('intent-værn', () => {
  it('kasserer ukendte felter og værdier', () => {
    const i = sanitizeIntent({ pose: 'moonwalk', gesture: 'nod', emote: 'fire', bubble: { icons: ['food', 'bomb', 'heart', 'star', 'sun'], text: 'HI' }, ttlMs: 999999, extra: 1 })!;
    expect(i).toEqual({ ttlMs: 12000, gesture: 'nod', bubble: { icons: ['food', 'heart', 'star'], text: 'HI' } });
  });
  it('afviser forbudte ord, claims, små bogstaver og for lang tekst', () => {
    for (const t of ['MUMMY SAYS HI', 'BUY NOW', '20% OFF', '5 MG', 'GO TO WWW.X.DK', 'hello', 'A'.repeat(41), 'PRICE DROP', 'SMOKE TIME', 'FEEL THE EFFECT']) expect(textOk(t), t).toBe(false);
    expect(textOk('FEED ME')).toBe(true);
    expect(sanitizeIntent({ bubble: { icons: [], text: 'BUY NOW' } })).toBeNull();
  });
});

function fakeFetch(fn: (url: string, init: any) => Promise<Response>) {
  const calls: { url: string; body: any }[] = [];
  const f = (async (url: any, init: any) => { calls.push({ url: String(url), body: JSON.parse(init.body) }); return fn(String(url), init); }) as any;
  return { f, calls };
}
const ok = (j: unknown) => new Response(JSON.stringify(j), { status: 200, headers: { 'content-type': 'application/json' } });

describe('fjern hjerne → reserve', () => {
  it('bruger svaret fra proxyen når det er gyldigt', async () => {
    const { f } = fakeFetch(async () => ok({ intent: { bubble: { icons: ['sun'], text: 'HELLO FROM PROXY' }, ttlMs: 3000 } }));
    const br = new Brain({ lang: 'en', seed: 1, endpoint: 'http://x', fetchFn: f });
    const i = await br.moment('greet_day', ctx, summary);
    expect(i.bubble?.text).toBe('HELLO FROM PROXY'); expect(br.lastSource).toBe('remote');
  });
  for (const [name, fn] of [
    ['500', async () => new Response('', { status: 500 })],
    ['refusal (204)', async () => new Response(null, { status: 204 })],
    ['ugyldigt JSON', async () => new Response('{"intent": {', { status: 200 })],
    ['forbudt indhold', async () => ok({ intent: { bubble: { icons: [], text: 'BUY THE NEW DROP' } } })],
    ['netværksfejl', async () => { throw new TypeError('fetch failed'); }],
  ] as const) {
    it(`${name} → lokal hjerne`, async () => {
      const { f } = fakeFetch(fn as any);
      const br = new Brain({ lang: 'en', seed: 1, endpoint: 'http://x', fetchFn: f });
      const i = await br.moment('greet_day', ctx, summary);
      expect(br.lastSource).toBe('local'); expect(i.bubble?.text).toBeTruthy();
    });
  }
  it('timeout (2,5 s) → lokal hjerne', async () => {
    const f = ((_u: any, init: any) => new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(new DOMException('abort', 'AbortError'))))) as any;
    const br = new Brain({ lang: 'en', seed: 1, endpoint: 'http://x', fetchFn: f, timeoutMs: 50 });
    const i = await br.moment('greet_day', ctx, summary);
    expect(br.lastSource).toBe('local'); expect(i.bubble?.text).toBeTruthy();
  });
  it('intet konto-id, navn eller e-mail i kaldet; højst 6 kald pr. døgn; kun hukommelsesøjeblikke', async () => {
    const { f, calls } = fakeFetch(async () => ok({ intent: { bubble: { icons: ['sun'], text: 'OK' } } }));
    const br = new Brain({ lang: 'en', seed: 1, endpoint: 'http://x', fetchFn: f, sessionId: 'anon1' });
    const s = summarize({ ...freshState(Date.now()), stage: 'alive' }, Date.now(), 0, { levelName: 'GOLD', lastPurchaseCategory: 'papers' });
    await br.moment('hungry', ctx, s);
    expect(calls.length).toBe(0);
    for (let i = 0; i < 10; i++) await br.moment('greet_day', ctx, s);
    expect(calls.length).toBe(6);
    const body = JSON.stringify(calls[0].body);
    expect(body).not.toMatch(/account|email|@|orderRef|sku|demo-account/i);
    expect(Object.keys(calls[0].body).sort()).toEqual(['lang', 'session', 'situation', 'summary', 'v']);
  });
});
