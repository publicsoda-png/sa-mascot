/**
 * Kører den GAMLE stepStats (kopi af mummy-tamagotchi/game.js) i Node som facit.
 * Funktionerne skæres ud af kildeteksten uændret; Math.random erstattes med samme frø-styrede rng som den nye kerne.
 */
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import type { Rng } from '../../src/core/rng';

const SRC = readFileSync(new URL('../fixtures/legacy-game.js', import.meta.url), 'utf8');
function cut(name: string): string {
  const i = SRC.indexOf(`function ${name}(`);
  if (i < 0) throw new Error('mangler ' + name);
  let depth = 0, j = SRC.indexOf('{', i);
  for (let k = j; k < SRC.length; k++) {
    if (SRC[k] === '{') depth++;
    else if (SRC[k] === '}') { depth--; if (depth === 0) return SRC.slice(i, k + 1); }
  }
  throw new Error('uafsluttet ' + name);
}
const CODE = ['const NIGHT_FROM = 22, NIGHT_TO = 8;', ...['isNightAt', 'nightStartAt', 'sleepingAt', 'maybeAutoSleep', 'stepStats'].map(cut)].join('\n');

export interface OldState { stage: string; stats: Record<string, number>; sick: boolean; scraps: { x: number; y: number }[]; chillUntil: number; sleepStart: number | null; sleepDur: number; awakeUntil: number; lastPoop: number; diedAt?: number }

/** Simulér som den gamle simulateOffline: 5-minutters skridt fra `from` til `to`. */
export function oldSimulate(state: OldState, from: number, to: number, rng: Rng): OldState {
  const S = structuredClone(state);
  const ctx: any = { S, Math: Object.create(Math), Date };
  ctx.Math.random = rng;
  runInNewContext(CODE + `\nthis.run = function(from, to){ let t = from; const step = 5*60000; while(t < to){ const d = Math.min(step, to-t); stepStats(d, t); t += d; } };`, ctx);
  ctx.run(from, to);
  return ctx.S;
}
