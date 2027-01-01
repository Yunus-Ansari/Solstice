import { describe, expect, it } from 'vitest';
import { isTileSolid } from '../src/engine/physics';
import { GameSimulation } from '../src/engine/simulation';
import { crownOf, CROWN_W, statuesOf } from '../src/engine/statues';
import type { InputState } from '../src/engine/types';
import { arrivalAt, createWorldProgress } from '../src/engine/world';
import { SOLSTICE_WORLD as W } from '../src/levels/worldRooms';
import { exploreRoom } from './helpers/roomBot';

const IDLE: InputState = {
  moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false, dashPressed: false,
  shiftPressed: false, restartPressed: false, pausePressed: false, anyActionPressed: false,
};
const ROOM = 'dawnbreak-causeway';
const run = (sim: GameSimulation, seconds: number, input: Partial<InputState> = {}) => {
  for (let i = 0; i < seconds * 120; i++) sim.step({ ...IDLE, ...input }, 1 / 120);
};
const shift = (sim: GameSimulation) => {
  sim.step({ ...IDLE, shiftPressed: true }, 1 / 120);
  run(sim, 0.3);
};
/** On top of the statue, in the Sun, with nobody else about */
const climbed = (door = '1') => {
  const sim = new GameSimulation(W.rooms[ROOM]);
  sim.startWorld(W, { ...createWorldProgress(W), room: ROOM, door });
  run(sim, 0.5);
  sim.enemies.length = 0;
  const slab = crownOf(sim.statues[0]);
  Object.assign(sim.player, { x: (slab.x0 + slab.x1) / 2 - 10, y: slab.y - sim.player.h - 40, vx: 0, vy: 0 });
  run(sim, 0.6);
  return sim;
};
const feet = (sim: GameSimulation) => sim.player.y + sim.player.h;

describe('sleeping statues', () => {
  it('fit between the two sides, just above the ground, with nothing in the way of their rider', () => {
    for (const room of Object.values(W.rooms)) {
      for (const s of statuesOf(room.id)) {
        const half = CROWN_W / 64;
        const [c0, c1] = [Math.floor(s.from - half), Math.floor(s.to + half)];
        for (const re of ['solar', 'eclipse'] as const) {
          for (let c = c0; c <= c1; c++) {
            for (let up = 0; up < 6; up++) expect(isTileSolid(room.tiles[s.row - up][c], re), `${room.id} ${c}`).toBe(false);
          }
          // Firm ground right beside it at both ends
          for (const c of [c0 - 1, c1 + 1]) expect(isTileSolid(room.tiles[s.row][c], re), `${room.id} ${c}`).toBe(true);
        }
      }
    }
  });

  it('are stone in the Sun: one can stand and jump on them, and they stay where they are', () => {
    const sim = climbed();
    const { x } = sim.statues[0];
    expect(sim.player.grounded).toBe(true);
    expect(feet(sim)).toBeCloseTo(crownOf(sim.statues[0]).y, 3);
    run(sim, 2);
    expect(sim.statues[0].x).toBe(x);
    sim.step({ ...IDLE, jumpPressed: true, jumpHeld: true }, 1 / 120);
    run(sim, 0.15, { jumpHeld: true });
    expect(feet(sim)).toBeLessThan(crownOf(sim.statues[0]).y - 30);
  });

  it('carry a rider over the thorns in the Moon, without a scratch', () => {
    const sim = climbed();
    const hearts = sim.world!.progress.hearts;
    shift(sim);
    expect(sim.reality).toBe('eclipse');
    const offset = sim.player.x - sim.statues[0].x;
    let far = 0;
    for (let i = 0; i < 12; i++) {
      run(sim, 1);
      expect(sim.player.grounded).toBe(true);
      expect(sim.player.x - sim.statues[0].x).toBeCloseTo(offset, 1);
      far = Math.max(far, sim.player.x / 32);
    }
    expect(far).toBeGreaterThan(122.5);
    expect(sim.world!.progress.hearts).toBe(hearts);
  });

  it.each([
    ['left', 'solar'],
    ['left', 'eclipse'],
    ['right', 'solar'],
    ['right', 'eclipse'],
  ] as const)('are the only way through their hall from the %s, starting in %s', (side, reality) => {
    const room = W.rooms[ROOM];
    const left = side === 'left';
    const start = left ? { col: 103, row: 23, reality } : { ...arrivalAt(room, '2')!, reality };
    const without = exploreRoom(room, start, { noRide: true, exhaust: true, maxStates: 40000 });
    expect(without.doors.has('2')).toBe(!left);
    const cols = without.stands.map((s) => s.col);
    if (left) expect(Math.max(...cols)).toBeLessThan(113);
    else expect(Math.min(...cols)).toBeGreaterThan(118);
  }, 60000);

  it('wait at the side somebody walks in from', () => {
    const { from, to } = statuesOf(ROOM)[0];
    expect(climbed('1').statues[0].x).toBe(from * 32);
    expect(climbed('3').statues[0].x).toBe(from * 32);
    const sim = climbed('2');
    expect(sim.statues[0].x).toBe(to * 32);
    shift(sim);
    run(sim, 8.3);
    expect(sim.player.x / 32).toBeLessThan(110);
    expect(sim.player.grounded).toBe(true);
  });

  it('cost a heart when one falls off, and the way starts again on safe ground', () => {
    for (const moon of [false, true]) {
      const sim = climbed();
      run(sim, 0.2);
      if (moon) shift(sim);
      Object.assign(sim.player, { x: 118 * 32, y: 22 * 32, vx: 0, vy: 0 });
      run(sim, 2.5);
      expect(sim.world!.progress.hearts).toBe(3);
      expect(sim.player.x / 32).toBeLessThan(111);
    }
  });

  it('turn to stone where they are when the Sun comes back', () => {
    const sim = climbed();
    shift(sim);
    run(sim, 5);
    shift(sim);
    const { x } = sim.statues[0];
    expect(x).toBeGreaterThan(statuesOf(ROOM)[0].from * 32 + 40);
    run(sim, 2);
    expect(sim.statues[0].x).toBe(x);
    expect(sim.player.grounded).toBe(true);
  });

  it('can be hopped onto from the ledge and off again on the other side', () => {
    const sim = climbed();
    Object.assign(sim.player, { x: 104.6 * 32, y: 24 * 32 - sim.player.h, vx: 0, vy: 0 });
    sim.step({ ...IDLE, moveX: 1, jumpPressed: true, jumpHeld: true }, 1 / 120);
    for (let i = 0; i < 300 && sim.player.x < sim.statues[0].x - 10; i++) run(sim, 1 / 120, { moveX: 1, jumpHeld: i < 10 });
    run(sim, 0.5);
    expect(sim.player.grounded).toBe(true);
    shift(sim);
    run(sim, 8.3);
    run(sim, 0.7, { moveX: 1 });
    expect(sim.player.x / 32).toBeGreaterThan(126);
    expect(sim.player.grounded).toBe(true);
    expect(sim.world!.progress.hearts).toBe(4);
  });

  it('never stop or push anyone who jumps up from below', () => {
    const sim = climbed();
    const s = sim.statues[0];
    Object.assign(sim.player, { x: s.x - 10, y: s.y + 20, vx: 0, vy: -520 });
    run(sim, 0.15);
    expect(sim.player.x).toBeCloseTo(s.x - 10, 1);
    expect(feet(sim)).toBeLessThan(crownOf(s).y);
    run(sim, 1);
    expect(feet(sim)).toBeCloseTo(crownOf(s).y, 1);
  });
});
