import { describe, expect, it } from 'vitest';
import { buildWorldMap, MAP_PLACES, openCells } from '../src/engine/worldMap';
import { SOLSTICE_WORLD as W } from '../src/levels/worldRooms';

const all = Object.keys(W.rooms);

describe('map', () => {
  it('has a place for every room, and no two rooms overlap', () => {
    expect(Object.keys(MAP_PLACES).sort()).toEqual([...all].sort());
    // Solid corners may share a spot; what can be walked, and is drawn, may not
    const taken = new Map<string, string>();
    for (const id of all) {
      const [x, y] = MAP_PLACES[id];
      openCells(W.rooms[id], new Set()).forEach((line, r) =>
        line.forEach((open, c) => {
          if (!open) return;
          const key = `${x + c},${y + r}`;
          expect(taken.get(key), `${id} at ${key}`).toBeUndefined();
          taken.set(key, id);
        })
      );
    }
  });

  it('shows only rooms that were visited, and marks the ways nobody has gone', () => {
    const map = buildWorldMap(W, { visited: ['first-light'], broken: [], opened: [] });
    expect(map.rooms.map((r) => r.id)).toEqual(['first-light']);
    expect(map.rooms[0].shapes.length).toBeGreaterThan(0);
    expect(map.rooms[0].gates.length).toBeGreaterThan(0);
    expect(map.paths).toHaveLength(2);
    expect(map.paths.every((p) => p.to === null)).toBe(true);
  });

  it('leaves no way unexplored once every room is known', () => {
    const map = buildWorldMap(W, { visited: all, broken: [], opened: all });
    expect(map.rooms).toHaveLength(all.length);
    expect(map.paths.every((p) => p.to !== null)).toBe(true);
    expect(map.rooms.every((r) => r.gates.length === 0)).toBe(true);
  });
});
