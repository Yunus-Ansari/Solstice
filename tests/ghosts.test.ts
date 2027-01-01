import { beforeEach, describe, expect, it } from 'vitest';
import { betterGhost, ghostFits, layoutMark } from '../src/engine/ghosts';
import type { GhostFrame, LevelData } from '../src/engine/types';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign';
import { decodeGhostCompact, encodeGhostCompact } from '../src/storage/saveCodec';
import { loadAllRecords, loadGhostReplay, saveLevelCompletion } from '../src/storage/storage';

const level = CAMPAIGN_LEVELS[0];
const run = (seconds: number, mark?: string): GhostFrame[] =>
  Array.from({ length: 200 }, (_, i) => ({
    t: Math.round((i / 199) * seconds * 1000), x: i, y: 50, facing: 1 as const, reality: 'solar' as const,
    ...(i === 0 && mark ? { level: mark } : {}),
  }));
const finish = (seconds: number, mark?: string) => saveLevelCompletion(level.id, seconds * 1000, 0, 0, 3, undefined, run(seconds, mark));

describe('the ghost of the best run', () => {
  beforeEach(() => {
    const kept = new Map<string, string>();
    (globalThis as { window?: unknown }).window = {
      localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) },
    };
  });

  it('has a mark that changes with every block', () => {
    const changed: LevelData = { ...level, tiles: level.tiles.map((row) => [...row]) };
    expect(layoutMark(changed)).toBe(layoutMark(level));
    const other: LevelData = { ...changed, tiles: changed.tiles.map((row) => [...row]) };
    other.tiles[5][5] = other.tiles[5][5] === 'EMPTY' ? 'UNIVERSAL_SOLID' : 'EMPTY';
    expect(layoutMark(other)).not.toBe(layoutMark(level));
    expect(ghostFits(other, run(20, layoutMark(level)))).toBe(false);
  });

  it('is not shown in a layout it was not recorded in, and the best time stays', () => {
    finish(20);
    expect(loadGhostReplay(level)).toEqual([]);
    expect(loadAllRecords()[level.id].bestTimeMs).toBe(20000);
  });

  it('comes back with the next finish, even a slower one, and then only gets faster', () => {
    finish(20);
    const last = () => loadGhostReplay(level).at(-1)?.t;
    finish(30, layoutMark(level));
    expect(last()).toBe(30000);
    expect(loadAllRecords()[level.id].bestTimeMs).toBe(20000);
    finish(40, layoutMark(level));
    expect(last()).toBe(30000);
    finish(25, layoutMark(level));
    expect(last()).toBe(25000);
  });

  it('keeps its mark in the cloud, where an old recording never replaces a new one', () => {
    const fresh = run(30, 'now');
    expect(decodeGhostCompact(JSON.parse(JSON.stringify(encodeGhostCompact(fresh))))[0].level).toBe('now');
    expect(betterGhost(fresh, run(20))).toBe(fresh);
    expect(betterGhost(run(20), fresh)).toBe(fresh);
    const faster = run(25, 'now');
    expect(betterGhost(fresh, faster)).toBe(faster);
    expect(betterGhost(undefined, fresh)).toBe(fresh);
  });
});
