import { describe, it, expect } from 'vitest';
import { mergeStates, MemoryStorage } from '../../src/host/storage';
import { freshState } from '../../src/core';

describe('gæst → konto', () => {
  it('nyeste lastSeen vinder; stickers og unlocks lægges sammen', () => {
    const g = { ...freshState(1000), lastSeen: 5000, bond: 2, stickers: ['cowboy'], unlocks: ['a'] };
    const a = { ...freshState(1000), lastSeen: 3000, bond: 7, stickers: ['spray'], unlocks: ['b'] };
    const m = mergeStates(g, a)!;
    expect(m.bond).toBe(2);
    expect(m.stickers.sort()).toEqual(['cowboy', 'spray']);
    expect(m.unlocks.sort()).toEqual(['a', 'b']);
    expect(mergeStates(null, a)).toBe(a);
  });
  it('MemoryStorage gemmer en kopi', async () => {
    const s = new MemoryStorage();
    const st = freshState(1);
    await s.save(st); st.bond = 9;
    expect(((await s.load()) as any).bond).toBe(1);
  });
});
