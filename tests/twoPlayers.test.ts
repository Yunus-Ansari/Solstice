import { describe, expect, it } from 'vitest';
import { FIXED_DT, TILE_SIZE } from '../src/engine/constants';
import { overlapsSolid } from '../src/engine/physics';
import { GameSimulation } from '../src/engine/simulation';
import type { InputState, LevelData } from '../src/engine/types';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign';
import { parseAsciiLevel } from '../src/levels/levelSchema';

const IDLE: InputState = {
  moveX: 0, moveY: 0, jumpPressed: false, jumpHeld: false, jumpReleased: false, shiftPressed: false,
  dashPressed: false, restartPressed: false, pausePressed: false, anyActionPressed: false,
} as InputState;
const SHIFT: InputState = { ...IDLE, shiftPressed: true, anyActionPressed: true };

function room(line: string): LevelData {
  const rows = Array.from({ length: 17 }, (_, r) =>
    r === 0 || r >= 14 ? '#'.repeat(30) : r === 13 ? line : '#' + '.'.repeat(28) + '#'
  );
  return parseAsciiLevel('two', 'Two', 'solar', rows);
}
const FLAT = room('#..P.........................#');

function start(mode: 'coop' | 'versus', level = FLAT): GameSimulation {
  const sim = new GameSimulation(level);
  sim.twoPlayerMode = mode;
  sim.loadLevel(level, { mode: 'playing' });
  return sim;
}
const run = (sim: GameSimulation, seconds: number, a = IDLE, b = IDLE) => {
  for (let i = 0; i < seconds / FIXED_DT; i++) sim.step(a, FIXED_DT, b);
};
const moveTo = (p: { x: number; y: number; vx: number; vy: number }, col: number, row = 13) => {
  Object.assign(p, { x: col * TILE_SIZE + 6, y: row * TILE_SIZE, vx: 0, vy: 0 });
};

describe('two players', () => {
  it('versus: a shift changes only the reality of the player who shifted', () => {
    const sim = start('versus');
    expect([sim.reality, sim.reality2]).toEqual(['solar', 'solar']);
    sim.step(IDLE, FIXED_DT, SHIFT);
    expect([sim.reality, sim.reality2]).toEqual(['solar', 'eclipse']);
    run(sim, 0.3);
    sim.step(SHIFT, FIXED_DT, IDLE);
    expect([sim.reality, sim.reality2]).toEqual(['eclipse', 'eclipse']);
  });

  it('co-op: the two are always in opposite realities, and either one swaps both', () => {
    const sim = start('coop');
    expect([sim.reality, sim.reality2]).toEqual(['solar', 'eclipse']);
    sim.step(IDLE, FIXED_DT, SHIFT);
    expect([sim.reality, sim.reality2]).toEqual(['eclipse', 'solar']);
    run(sim, 0.3);
    sim.step(SHIFT, FIXED_DT, IDLE);
    expect([sim.reality, sim.reality2]).toEqual(['solar', 'eclipse']);
  });

  it('co-op: a swap is refused when it would leave the partner inside a wall', () => {
    const sim = start('coop', room('#..P...........SSS...........#'));
    run(sim, 0.2);
    // Player 2 is Moon, so the Sun blocks are open air for them
    moveTo(sim.player2!, 16);
    sim.step(SHIFT, FIXED_DT, IDLE);
    expect([sim.reality, sim.reality2]).toEqual(['solar', 'eclipse']);
    expect(sim.player2!.dead).toBe(false);
  });

  it('enemies hurt player 2, and only in the reality where they are awake', () => {
    const sim = start('versus', room('#..P................A........#'));
    run(sim, 0.2);
    const e = sim.enemies[0];
    Object.assign(sim.player2!, { x: e.x, y: e.y });
    sim.step(IDLE, FIXED_DT, IDLE);
    expect(sim.player2!.dead).toBe(true);
    expect(sim.player.dead).toBe(false);

    const coop = start('coop', room('#..P................A........#'));
    run(coop, 0.2);
    Object.assign(coop.player2!, { x: coop.enemies[0].x, y: coop.enemies[0].y });
    coop.step(IDLE, FIXED_DT, IDLE);
    expect(coop.player2!.dead).toBe(false);
  });

  it('versus: when one falls, the other keeps their place', () => {
    const sim = start('versus');
    run(sim, 0.2);
    moveTo(sim.player2!, 20);
    run(sim, 0.2);
    sim.triggerDeath('spike');
    run(sim, 1.5);
    expect(sim.player.dead).toBe(false);
    expect(sim.player.x).toBeLessThan(6 * TILE_SIZE);
    expect(sim.player2!.x).toBeGreaterThan(19 * TILE_SIZE);
  });

  it('co-op: a fallen player comes back beside the partner, and both down means the start', () => {
    const sim = start('coop');
    run(sim, 0.2);
    moveTo(sim.player2!, 15);
    run(sim, 0.3);
    sim.triggerDeath('spike');
    run(sim, 1.5);
    expect(sim.player.dead).toBe(false);
    expect(Math.abs(sim.player.x - sim.player2!.x)).toBeLessThan(TILE_SIZE);

    sim.triggerDeath('spike');
    sim.killPlayer2('spike');
    run(sim, 1.5);
    expect([sim.player.dead, sim.player2!.dead]).toEqual([false, false]);
    expect(sim.player2!.x).toBeLessThan(6 * TILE_SIZE);
    expect(sim.reality2).not.toBe(sim.reality);
  });

  it('every Trial can be started by two, each standing safely in their own reality', () => {
    for (const level of CAMPAIGN_LEVELS) {
      for (const mode of ['coop', 'versus'] as const) {
        const sim = start(mode, level);
        run(sim, 0.5);
        for (const [p, reality] of [[sim.player, sim.reality], [sim.player2!, sim.reality2]] as const) {
          expect(p.dead, `${level.id} ${mode}`).toBe(false);
          expect(overlapsSolid(level, p.x, p.y, p.w, p.h, reality), `${level.id} ${mode}`).toBe(false);
        }
      }
    }
  });
});
