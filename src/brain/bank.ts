import { ICONS, LIMITS, textOk, type IconId } from './intent';

export interface BankEntry { id: string; sit: string; text: string; icons: IconId[]; tags: string[] }
export interface Bank { lang: string; bySit: Record<string, BankEntry[]>; all: BankEntry[] }
export interface BankFile { lang: string; lines: Record<string, string[]> }

export function parseBank(f: BankFile): Bank {
  const bySit: Record<string, BankEntry[]> = {};
  const all: BankEntry[] = [];
  for (const [sit, lines] of Object.entries(f.lines)) {
    bySit[sit] = lines.map((raw, i) => {
      const [text, icons = '', tags = ''] = raw.split('~');
      const e: BankEntry = {
        id: `${sit}:${i}`, sit, text: text.trim(),
        icons: icons.split(',').map(s => s.trim()).filter(Boolean) as IconId[],
        tags: tags.split(',').map(s => s.trim()).filter(Boolean),
      };
      all.push(e);
      return e;
    });
  }
  return { lang: f.lang, bySit, all };
}

export type Vars = Partial<Record<'d' | 'h' | 'n' | 'food' | 'score' | 'bond' | 'time', string | number>>;
/** Værste-fald-værdier til længdetjek af skabeloner. */
export const MAX_VARS: Required<Vars> = { d: 999, h: 999, n: 9999, food: 'COOKIE', score: 999, bond: 10, time: '23:59' };

export function fill(text: string, vars: Vars): string | null {
  let ok = true;
  const out = text.replace(/\{(\w+)\}/g, (_, k) => {
    const v = (vars as any)[k];
    if (v === undefined || v === null || v === '') { ok = false; return ''; }
    return String(v).toUpperCase();
  });
  return ok ? out : null;
}

export type TimeOfDay = 'morning' | 'day' | 'evening' | 'night';
export function timeOfDay(hour: number): TimeOfDay {
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 18) return 'day';
  if (hour >= 18 && hour < 22) return 'evening';
  return 'night';
}

export interface Ctx { hour: number; bond: number; mood?: 'great' | 'ok' | 'low'; vars: Vars }

export function tagsOk(tags: string[], ctx: Ctx): boolean {
  const tod = timeOfDay(ctx.hour);
  for (const t of tags) {
    if (['morning', 'day', 'evening', 'night'].includes(t) && t !== tod) return false;
    const b = /^b(\d+)$/.exec(t); if (b && ctx.bond < +b[1]) return false;
    if (['great', 'ok', 'low'].includes(t) && ctx.mood && t !== ctx.mood) return false;
  }
  return true;
}

/** Validering til tools/bank-tjek og tests. Returnerer fejlliste. */
export function validateBank(f: BankFile): string[] {
  const errs: string[] = [];
  const b = parseBank(f);
  for (const e of b.all) {
    const worst = fill(e.text, MAX_VARS) ?? e.text;
    if (worst.length > LIMITS.bubbleText) errs.push(`${e.id}: for lang (${worst.length}) "${worst}"`);
    const bare = e.text.replace(/\{\w+\}/g, ''); if (bare !== bare.toUpperCase()) errs.push(`${e.id}: ikke versaler`);
    if (!textOk(worst)) errs.push(`${e.id}: forbudt ord/tegn "${e.text}"`);
    if (!e.icons.length) errs.push(`${e.id}: mangler ikon`);
    for (const i of e.icons) if (!(ICONS as readonly string[]).includes(i)) errs.push(`${e.id}: ukendt ikon ${i}`);
    if (e.icons.length > LIMITS.icons) errs.push(`${e.id}: for mange ikoner`);
    for (const t of e.tags) if (!/^(morning|day|evening|night|great|ok|low|b\d+)$/.test(t)) errs.push(`${e.id}: ukendt tag ${t}`);
  }
  return errs;
}
