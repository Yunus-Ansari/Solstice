import { describe, expect, it } from 'vitest';
import { buildWorldMap, MAP_PLACES, openCells } from '../src/engine/worldMap';
import { SKETCHES } from '../src/render/mapSketches';
import { SOLSTICE_WORLD as W } from '../src/levels/worldRooms';

const all = Object.keys(W.rooms);
const areas = [...new Set(Object.values(W.rooms).map((r) => r.room!.biome))];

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

  it('fills in only rooms that were visited, and marks the ways nobody has gone', () => {
    const map = buildWorldMap(W, { visited: ['first-light'], broken: [], opened: [], maps: ['Dawn Ruins'] });
    const walked = map.rooms.filter((r) => !r.drawn);
    expect(walked.map((r) => r.id)).toEqual(['first-light']);
    expect(walked[0].shapes.length).toBeGreaterThan(0);
    expect(walked[0].gates.length).toBeGreaterThan(0);
    expect(map.paths.filter((p) => p.to === null)).toHaveLength(1);
  });

  it('draws a wide gate once, and ledges, water and doorways where they are', () => {
    const map = buildWorldMap(W, { visited: all, broken: [], opened: [], maps: areas });
    const room = (id: string) => map.rooms.find((r) => r.id === id)!;
    expect(room('old-well').gates).toHaveLength(1);
    expect(room('old-well').ledges.some((l) => l.of === 'sun')).toBe(true);
    expect(room('old-well').ledges.some((l) => l.of === 'moon')).toBe(true);
    expect(room('hollow-gate').water.length).toBeGreaterThan(0);
    expect(map.openings.length).toBeGreaterThan(0);
    for (const r of map.rooms) {
      for (const l of r.ledges) {
        for (const [x, y] of [l.from, l.to]) {
          expect(x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h, `${r.id} ${x},${y}`).toBe(true);
        }
      }
    }
  });

  it('has a drawing for every room', () => {
    expect(Object.keys(SKETCHES).sort()).toEqual([...all].sort());
  });

  it('leaves no way unexplored once every room is known', () => {
    const map = buildWorldMap(W, { visited: all, broken: [], opened: all, maps: areas });
    expect(map.rooms).toHaveLength(all.length);
    expect(map.paths.every((p) => p.to !== null)).toBe(true);
    expect(map.rooms.every((r) => r.gates.length === 0)).toBe(true);
  });
});
