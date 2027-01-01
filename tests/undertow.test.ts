import { describe, expect, it } from 'vitest';
import { FIXED_DT, TILE_SIZE } from '../src/engine/constants';
import { createPlayerAt, getTileAt, isTileSolid, stepPlayerPhysics } from '../src/engine/physics';
import { arrivalAt } from '../src/engine/world';
import { SOLSTICE_WORLD as WORLD } from '../src/levels/worldRooms';
import type { InputState, TileType } from '../src/engine/types';
import { exploreRoom } from './helpers/roomBot';

const room = WORLD.rooms.undertow;
const idle: InputState = {
  moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false, dashPressed: false,
  shiftPressed: false, restartPressed: false, pausePressed: false, anyActionPressed: false,
};

/** Where a swimmer ends up after some seconds of one button, in tiles */
function swim(col: number, row: number, input: Partial<InputState>, seconds: number): number {
  const p = createPlayerAt(col, row);
  for (let t = 0; t < seconds / FIXED_DT; t++) {
    stepPlayerPhysics(p, { ...idle, ...input, jumpPressed: Boolean(input.jumpHeld) && t % 30 === 0, dashPressed: t % 40 === 0 }, room, { value: 'solar' }, [], FIXED_DT);
  }
  return p.x / TILE_SIZE;
}

describe('the undertow', { timeout: 60000 }, () => {
  it('cannot be swum, dashed or jumped across in the Sun', () => {
    const res = exploreRoom(room, { ...arrivalAt(room, '1')!, reality: 'solar' }, { exhaust: true, noShift: true, maxStates: 300000 });
    // It has looked everywhere, not just given up
    expect(res.states).toBeLessThan(300000);
    expect(res.doors.has('2')).toBe(false);
  });

  it.each([['1', 'eclipse'], ['2', 'solar'], ['2', 'eclipse']] as const)('is walled off for whoever comes in by door %s and stays in %s', (door, reality) => {
    const from = arrivalAt(room, door)!;
    const seen = new Set([`${from.col},${from.row}`]);
    const queue: Array<[number, number]> = [[from.col, from.row]];
    while (queue.length > 0) {
      const [c, r] = queue.pop()!;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const key = `${c + dc},${r + dr}`;
        if (seen.has(key) || isTileSolid(getTileAt(room, c + dc, r + dr), reality)) continue;
        seen.add(key);
        queue.push([c + dc, r + dr]);
      }
    }
    const far = room.room!.doors.find((d) => d.id !== door)!;
    // The way in really is open, and the way out is not
    expect(seen.size).toBeGreaterThan(8);
    expect(seen.has(`${far.c0},${far.r0}`)).toBe(false);
  });

  it('carries a swimmer back to the bank, whatever they try', () => {
    // The lowest stretch ends at column 33, the bank is at 25
    for (const row of [12, 13]) {
      for (const jumpHeld of [false, true]) {
        expect(swim(36, row, { moveX: 1, jumpHeld }, 5), `row ${row}, jumping ${jumpHeld}`).toBeLessThan(30);
      }
    }
  });

  it('leaves ponds without any current', () => {
    const pond = WORLD.rooms['hollow-gate'];
    const p = createPlayerAt(93, 34);
    const from = p.x;
    for (let t = 0; t < 2 / FIXED_DT; t++) stepPlayerPhysics(p, idle, pond, { value: 'solar' }, [], FIXED_DT);
    expect(p.inWater).toBe(true);
    expect(Math.abs(p.x - from)).toBeLessThan(1);
  });

  it('keeps rivers out of every other room', () => {
    const running: TileType[] = ['RIVER_LEFT', 'RIVER_RIGHT'];
    for (const r of Object.values(WORLD.rooms)) {
      if (r !== room) expect(r.tiles.flat().some((t) => running.includes(t)), r.id).toBe(false);
    }
  });
});
