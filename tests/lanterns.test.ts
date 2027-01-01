import { describe, expect, it } from 'vitest';
import { LANTERN_H, lanternsOf, propsOf } from '../src/engine/props';
import { SOLSTICE_WORLD } from '../src/levels/worldRooms';

const T = 32;
const rooms = Object.values(SOLSTICE_WORLD.rooms);

describe('hanging lanterns', () => {
  it('hang clear of every platform, and high enough to stand under', () => {
    const wrong: string[] = [];
    let count = 0;
    for (const level of rooms) {
      for (const l of lanternsOf(level)) {
        count++;
        const bottom = l.top + l.chain + LANTERN_H;
        for (let r = Math.floor((l.top + l.chain) / T); r <= Math.floor(bottom / T); r++)
          for (let c = l.col - 2; c <= l.col + 2; c++)
            if (level.tiles[r][c] !== 'EMPTY') wrong.push(`${level.id} column ${l.col}: ${level.tiles[r][c]} at ${c},${r}`);
        if (l.floor - bottom < 34) wrong.push(`${level.id} column ${l.col}: too low`);
      }
    }
    expect(wrong).toEqual([]);
    expect(count).toBeGreaterThan(20);
  });

  it('bells and hanging pots have room on both sides', () => {
    const wrong: string[] = [];
    for (const level of rooms)
      for (const p of propsOf(level)) {
        if (p.chain === 0) continue;
        const c = Math.floor(p.x / T);
        for (let r = Math.floor(p.y / T); r <= Math.floor((p.y + p.chain + 22) / T); r++)
          for (const q of [c - 1, c, c + 1]) if (level.tiles[r][q] !== 'EMPTY') wrong.push(`${level.id} ${p.kind} ${p.key}`);
      }
    expect(wrong).toEqual([]);
  });
});
