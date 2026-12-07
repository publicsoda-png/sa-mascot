/**
 * Brand-værn (BRAND-LOCK §3, REGELKARTOTEK §3) som tests. Fejler bygget, hvis en regel brydes.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname, relative } from 'node:path';
import { CSS, FONT_FAMILY } from '../../src/ui/styles';
import { TEXT } from '../../src/ui/text';

const ROOT = new URL('../../', import.meta.url).pathname;
function walk(dir: string, exts: string[]): string[] {
  const out: string[] = [];
  for (const f of readdirSync(join(ROOT, dir))) {
    const p = join(ROOT, dir, f);
    if (statSync(p).isDirectory()) out.push(...walk(relative(ROOT, p), exts));
    else if (exts.includes(extname(p))) out.push(p);
  }
  return out;
}
const code = [...walk('src', ['.ts', '.tsx', '.json', '.md']), ...walk('apps', ['.ts', '.html']), ...walk('assets', ['.json', '.svg', '.webmanifest', '.js'])];
const read = (p: string) => readFileSync(p, 'utf8');
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
/** Brugervendte tekstkilder. */
const userText = [
  join(ROOT, 'src/ui/text.ts'), join(ROOT, 'src/brain/bank.en.json'), join(ROOT, 'src/brain/bank.da.json'),
  join(ROOT, 'assets/unlocks.json'), join(ROOT, 'assets/manifest.webmanifest'), ...walk('apps', ['.html']),
];

describe('brand-værn', () => {
  it('kun #000/#FFF (ingen tredje farve) i CSS, SVG, tokens og sider', () => {
    const bad: string[] = [];
    for (const f of code) {
      if (f.endsWith('.md') || f.includes('/brain/bank.')) continue;
      const s = stripComments(read(f));
      for (const m of s.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
        const h = m[0].toUpperCase();
        if (!['#000', '#000000', '#FFF', '#FFFFFF'].includes(h)) bad.push(`${relative(ROOT, f)}: ${m[0]}`);
      }
      for (const m of s.matchAll(/rgba?\(([^)]*)\)/g)) {
        const [r, g, b] = m[1].split(',').map(x => x.trim());
        if (!((r === '0' && g === '0' && b === '0') || (r === '255' && g === '255' && b === '255'))) bad.push(`${relative(ROOT, f)}: ${m[0]}`);
      }
      if (/\.(html)$/.test(f) || f.endsWith('styles.ts')) {
        for (const m of s.matchAll(/(?:color|background|fill|stroke|border)[^;{}]*?\b(red|blue|green|yellow|orange|purple|pink|gr[ae]y|silver|gold)\b/gi)) bad.push(`${relative(ROOT, f)}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('aldrig #1A1919 eller #231F20', () => {
    for (const f of code) expect(read(f).toUpperCase(), relative(ROOT, f)).not.toMatch(/#1A1919|#231F20/);
  });

  it('ordene mummy/mumie forekommer ikke i brugervendt tekst', () => {
    for (const f of userText) expect(read(f), relative(ROOT, f)).not.toMatch(/mumm|mumie/i);
  });

  it('"SENSE ARCHIVES" altid i versaler i brugervendt tekst og UI-strenge', () => {
    const files = [...userText, ...walk('src/ui', ['.ts'])];
    for (const f of files) expect(stripComments(read(f)), relative(ROOT, f)).not.toMatch(/Sense Archives|Sense archives|sense Archives/);
  });

  it('blackletter kun til .brandline / .monogram (og ARCHIVE LOG-kortets brandlinje)', () => {
    const rules = [...CSS.matchAll(/([^{}]+)\{[^}]*font-family:'?SA Blackletter/g)].map(m => m[1].trim());
    expect(rules).toEqual(['.brandline,.monogram']);
    expect(CSS).not.toMatch(/Cloister/i);
    const uses: string[] = [];
    for (const f of walk('src', ['.ts'])) {
      const s = stripComments(read(f));
      if (/FONT_FAMILY|Cloister|SA Blackletter/.test(s)) uses.push(relative(ROOT, f));
    }
    expect(uses.sort()).toEqual(['src/ui/element.ts', 'src/ui/log.ts', 'src/ui/styles.ts']);
    // log.ts: blackletter bruges kun til card.brand
    const log = stripComments(read(join(ROOT, 'src/ui/log.ts')));
    const idx = [...log.matchAll(/FONT_FAMILY/g)].length;
    expect(idx).toBe(3); // import + fonts.load + ét fillText(card.brand)
    expect(log).toMatch(/\$\{FONT_FAMILY\}", serif`;\s*\(ctx as any\)\.letterSpacing = '14px';\s*ctx\.fillText\(card\.brand/);
    expect(FONT_FAMILY).toBe('SA Blackletter');
  });

  it('ingen emoji i UI-tekster, replikbank eller sider', () => {
    const emoji = /\p{Emoji_Presentation}/u;
    for (const f of [...userText, ...walk('src/ui', ['.ts'])]) {
      const s = read(f);
      const hit = [...s].find(ch => emoji.test(ch));
      expect(hit, relative(ROOT, f)).toBeUndefined();
    }
  });

  it('ingen zigzag (meander er SA-motivet)', () => {
    for (const f of code) {
      if (f.endsWith('.md')) continue;
      expect(stripComments(read(f)), relative(ROOT, f)).not.toMatch(/zig-?zag/i);
    }
  });

  it('teksttabellen: MASCOT som navn på begge sprog, versaler i alle UI-strenge', () => {
    for (const l of ['en', 'da'] as const) {
      expect(TEXT[l].product).toBe('MASCOT');
      expect(TEXT[l].brand).toBe('SENSE ARCHIVES');
      const walkT = (o: any): void => {
        for (const v of Object.values(o)) {
          if (typeof v === 'string') expect(v, v).toBe(v.toUpperCase());
          else if (Array.isArray(v)) v.forEach(x => typeof x === 'string' && expect(x).toBe(x.toUpperCase()));
          else if (typeof v === 'object') walkT(v);
        }
      };
      walkT(TEXT[l]);
    }
  });

  it('app-pakken (sikker quest) nævner ingen Plug, POLICE, CBDanmark eller rusmidler', () => {
    const files = [...walk('src', ['.ts', '.tsx', '.json'])];
    for (const f of files) {
      const s = stripComments(read(f));
      expect(s, relative(ROOT, f)).not.toMatch(/\bPLUG\b|\bPOLICE\b|CBDanmark|\bBUD\b(?!DY)|\bWEED\b|\bJOINT\b/);
    }
  });
});

describe('brand-værn · kontrakt 1.1 (kortet åbner rum)', () => {
  const WORDS = /\b(DISCOUNT|RABAT|POINTS?|WIN|VIND|PRIZE|PRÆMIE|FREE|GRATIS|LUCKY|BUY|KØB|KØBE|LOST|TABT|EXPIRED|UDLØBET)\b|%/;
  const strings = (o: any): string[] => Object.values(o).flatMap(v => (typeof v === 'string' ? [v] : typeof v === 'function' ? [String(v('X'))] : v && typeof v === 'object' ? strings(v) : []));
  it('nye tekster (THE CARD, rum, ceremonier) bruger ingen præmie-/købsord', () => {
    for (const l of ['en', 'da'] as const) for (const s of strings(TEXT[l].card)) expect(s, `${l}: ${s}`).not.toMatch(WORDS);
  });
  it('nye replikker (room_new, piece_new, opening_stamp, opening_time, card_lower) bruger ingen præmie-/købsord; ≥12 pr. sprog', async () => {
    for (const l of ['en', 'da']) {
      const b = JSON.parse(read(join(ROOT, `src/brain/bank.${l}.json`)));
      for (const sit of ['room_new', 'piece_new', 'opening_stamp', 'opening_time', 'card_lower']) {
        expect(b.lines[sit].length, `${l}/${sit}`).toBeGreaterThanOrEqual(12);
        for (const line of b.lines[sit]) expect(line.split('~')[0], `${l}/${sit}`).not.toMatch(WORDS);
      }
    }
  });
  it('levelnavne og rumnavne sættes aldrig i blackletter (.brandline/.monogram kun i brandlinjen)', () => {
    const rooms = read(join(ROOT, 'src/ui/rooms.ts'));
    expect(rooms).not.toMatch(/brandline|monogram|FONT_FAMILY|Blackletter/);
    const el = read(join(ROOT, 'src/ui/element.ts'));
    for (const m of el.matchAll(/class="brandline"[^>]*>([^<]*)</g)) expect(m[1]).toMatch(/\$\{t\.brand\}|SENSE ARCHIVES/);
  });
  it('ingen grænsetal fra appen i MASCOT (pladsholdere 100/200 kr., vinduer) i tekster eller tabeller', () => {
    const files = ['src/ui/text.ts', 'assets/rewards/ladder.json', 'assets/rewards/rooms.json', 'assets/rewards/pieces.json'].map(f => read(join(ROOT, f)));
    for (const s of files) expect(s).not.toMatch(/\b\d+\s*(KR|DKK|MIN)\b|GRÆNSE|THRESHOLD/i);
  });
});
