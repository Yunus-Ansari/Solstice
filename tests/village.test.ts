import { describe, expect, it } from 'vitest';
import { getNpcsForLevel } from '../src/data/storyNpcs';
import { isTileSolid } from '../src/engine/physics';
import { GameSimulation } from '../src/engine/simulation';
import { conversationIn, humNearness, placeNpcs, readingTime } from '../src/engine/speech';
import { createWorldProgress, findBench, mergeWorldProgress, sanitizeWorldProgress } from '../src/engine/world';
import { buildWorldMap } from '../src/engine/worldMap';
import { SOLSTICE_WORLD as W } from '../src/levels/worldRooms';

const rooms = Object.values(W.rooms);
const areas = [...new Set(rooms.map((r) => r.room!.biome))];
const makers = rooms.filter((r) => getNpcsForLevel(r.id).some((n) => n.kind === 'mapmaker'));
const idle = { moveX: 0, moveY: 0, jumpPressed: false, jumpHeld: false, shiftPressed: false, dashPressed: false, jumpReleased: false, restartPressed: false, pausePressed: false, anyActionPressed: false };

const visit = (room: string, maps: string[] = []) => {
  const sim = new GameSimulation(W.rooms[W.startRoom]);
  sim.startWorld(W, { ...createWorldProgress(W), room, door: W.rooms[room].room!.doors[0].id, maps });
  for (let i = 0; i < 40; i++) sim.step(idle, 1 / 60);
  return sim;
};
const walkUp = (sim: GameSimulation, seconds = 0.3) => {
  const maker = placeNpcs(sim.level, 0, 0).find((n) => n.npc.kind === 'mapmaker')!;
  sim.player.x = maker.x - 30;
  sim.player.y = maker.y - sim.player.h;
  sim.player.vx = sim.player.vy = 0;
  for (let i = 0; i < seconds * 60; i++) sim.step(idle, 1 / 60);
};
const words = (sim: GameSimulation) => sim.getSnapshot().speech?.line;
const nod = (sim: GameSimulation) => {
  sim.step({ ...idle, moveY: -1, jumpPressed: true }, 1 / 60);
  for (let i = 0; i < 6; i++) sim.step(idle, 1 / 60);
};

describe('the village', () => {
  const village = W.rooms.evenfall;

  it('has a bench, and nothing that can hurt anyone', () => {
    expect(findBench(village)).not.toBeNull();
    const kinds = new Set(village.tiles.flat());
    expect([...kinds].sort()).toEqual(['CHECKPOINT', 'DOOR', 'EMPTY', 'JAR', 'SHARD_UNIVERSAL', 'UNIVERSAL_SOLID']);
    expect(visit('evenfall').enemies).toHaveLength(0);
  });
});

describe('the mapmaker', () => {
  it('sits in one room of every area, on firm ground with room for the maps on its back', () => {
    expect(makers.map((r) => r.room!.biome).sort()).toEqual([...areas].sort());
    for (const room of makers) {
      const [c, r] = getNpcsForLevel(room.id).find((n) => n.kind === 'mapmaker')!.at!;
      for (const q of [c - 1, c, c + 1]) {
        expect(room.tiles[r + 1][q], room.id).toBe('UNIVERSAL_SOLID');
        for (const up of [0, 1, 2]) for (const re of ['solar', 'eclipse'] as const) expect(isTileSolid(room.tiles[r - up][q], re), room.id).toBe(false);
      }
    }
  });

  it.each(makers.map((r) => [r.id, r.room!.biome]))('in %s talks first, then gives the map, once', (id, biome) => {
    const sim = visit(id);
    const talk = conversationIn(id, false);
    expect(talk.length).toBeGreaterThanOrEqual(5);
    walkUp(sim);
    expect(words(sim)).toBe(talk[0]);
    expect(sim.makerTalk!.speaking).toBe(true);
    // Everything but the last part: still no map
    walkUp(sim, talk.slice(0, -1).reduce((t, line) => t + readingTime(line), 0) + 0.1);
    expect(words(sim)).toBe(talk.at(-1));
    expect(sim.world!.progress.maps).toEqual([]);
    expect(sim.askForMap('area')).toBe(false);
    walkUp(sim, 2);
    expect(sim.world!.progress.maps).toEqual([biome]);
    expect(sim.askForMap('area')).toBe(true);
    expect(sim.askForMap('world')).toBe(true);
    // Then they go back to humming, and have something new to say next time
    walkUp(sim, 8);
    expect(words(sim)).toBe(talk.at(-1));
    expect(sim.makerTalk!.speaking).toBe(false);
    expect(sim.world!.progress.maps).toEqual([biome]);
    const again = visit(id, [biome]);
    walkUp(again);
    expect(words(again)).toBe(conversationIn(id, true)[0]);
    walkUp(again, 30);
    expect(words(again)).toBe(conversationIn(id, true).at(-1));
    expect(again.world!.progress.maps).toEqual([biome]);
  });

  it('goes on when the traveler nods, and waits for one who walks away', () => {
    const sim = visit('evenfall');
    const talk = conversationIn('evenfall', false);
    walkUp(sim);
    nod(sim);
    nod(sim);
    expect(words(sim)).toBe(talk[2]);
    expect(sim.player.grounded).toBe(true);
    sim.player.x += 400;
    for (let i = 0; i < 900; i++) sim.step(idle, 1 / 60);
    expect(words(sim)).not.toBe(talk[2]);
    expect(sim.world!.progress.maps).toEqual([]);
    walkUp(sim);
    expect(words(sim)).toBe(talk[2]);
    // Nodding can't skip the last part, and there Up is a jump again
    for (let i = 0; i < 3; i++) nod(sim);
    expect(words(sim)).toBe(talk.at(-1));
    expect(sim.world!.progress.maps).toEqual([]);
    nod(sim);
    expect(sim.player.grounded).toBe(false);
  });

  it('never says more at once than fits in a bubble', () => {
    for (const room of makers) for (const met of [false, true]) for (const line of conversationIn(room.id, met)) expect(line.length, line).toBeLessThanOrEqual(100);
  });

  it('can be heard before they are seen, also through the door', () => {
    const at = (room: string, c: number, r: number) => humNearness(W, W.rooms[room], c * 32, r * 32);
    // A trace from the far end of the village, and more with every step
    const steps = [60, 45, 30, 22, 17, 14.5].map((c) => at('evenfall', c, 15));
    expect(steps[0]).toBeGreaterThan(0.03);
    expect(steps[0]).toBeLessThan(0.15);
    expect(steps.at(-1)).toBeGreaterThan(0.95);
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThan(steps[i - 1]);
    expect(at('dawnbreak-causeway', 74, 3)).toBeGreaterThan(at('dawnbreak-causeway', 74, 13));
    expect(at('dawnbreak-causeway', 74, 13)).toBeGreaterThan(0.02);
    // No jump in loudness when walking through a door next door to them
    for (const [from, to] of Object.entries(W.links)) {
      if (!makers.some((r) => r.id === to.room)) continue;
      const [room, id] = from.split(':');
      const here = W.rooms[room].room!.doors.find((d) => d.id === id)!;
      const there = W.rooms[to.room].room!.doors.find((d) => d.id === to.door)!;
      const mid = (d: typeof here) => [(d.c0 + d.c1 + 1) / 2, (d.r0 + d.r1 + 1) / 2] as const;
      expect(Math.abs(at(room, ...mid(here)) - at(to.room, ...mid(there))), from).toBeLessThan(0.05);
    }
    expect(at('split-caravan', 10, 20)).toBe(0);
  });
});

describe('maps', () => {
  const start = createWorldProgress(W);

  it('has nothing on it before the mapmaker was met', () => {
    expect(buildWorldMap(W, { ...start, visited: rooms.map((r) => r.id) }).rooms).toEqual([]);
  });

  it('shows the area that was given: walked rooms in full, the others dotted and empty', () => {
    const map = buildWorldMap(W, { ...start, visited: ['first-light', 'mirror-canyon'], maps: ['Dawn Ruins'] });
    expect(map.rooms.every((r) => r.biome === 'Dawn Ruins')).toBe(true);
    expect(map.rooms.filter((r) => !r.drawn).map((r) => r.id)).toEqual(['first-light']);
    for (const r of map.rooms.filter((q) => q.drawn)) expect([r.rest, r.gates.length, r.ledges.length, r.water.length]).toEqual([null, 0, 0, 0]);
    // The way west was walked, but its area has no map yet: only its name is there
    expect(map.paths.filter((p) => p.leads).map((p) => p.leads)).toEqual(['Mirror Canyon']);
  });

  it('can show one area alone', () => {
    const map = buildWorldMap(W, { ...start, visited: rooms.map((r) => r.id), maps: areas }, 'Hollow Underworld');
    expect(new Set(map.rooms.map((r) => r.biome))).toEqual(new Set(['Hollow Underworld']));
    expect(map.paths.some((p) => p.leads === 'Mirror Canyon')).toBe(true);
  });

  it('keeps the maps in the save, also in one made before there were any', () => {
    const { maps: _none, ...old } = start;
    expect(sanitizeWorldProgress(W, old)!.maps).toEqual([]);
    expect(sanitizeWorldProgress(W, { ...start, maps: ['Dawn Ruins', 'Dawn Ruins', 'Nowhere', 4] })!.maps).toEqual(['Dawn Ruins']);
    expect(mergeWorldProgress({ ...start, maps: ['Dawn Ruins'] }, { ...start, maps: ['Mirror Canyon'] })!.maps.sort()).toEqual(['Dawn Ruins', 'Mirror Canyon']);
  });
});
