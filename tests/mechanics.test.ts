import { describe, expect, it } from 'vitest';
import { TILE_SIZE } from '../src/engine/constants';
import { isTileSolid } from '../src/engine/physics';
import { GameSimulation } from '../src/engine/simulation';
import type { InputState } from '../src/engine/types';
import { parseAsciiLevel } from '../src/levels/levelSchema';

const EMPTY_INPUT: InputState = {
  moveX: 0,
  moveY: 0,
  jumpHeld: false,
  jumpPressed: false,
  jumpReleased: false,
  dashPressed: false,
  shiftPressed: false,
  restartPressed: false,
  pausePressed: false,
  anyActionPressed: false,
};

function makeTestLevel() {
  return parseAsciiLevel(
    'mech-test',
    'Mechanics Test',
    'solar',
    [
      '##############################',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#..P..B...D...G...R...*...X..#',
      '##############################',
      '##############################',
      '##############################',
    ]
  );
}

describe('Interactive exploration mechanics (#4b & #E)', () => {
  it('BREAKABLE_WALL starts solid and shatters when dashed into', () => {
    const level = makeTestLevel();
    const sim = new GameSimulation(level, { initialMode: 'playing' });
    expect(isTileSolid('BREAKABLE_WALL', 'solar', sim.crumbleMap, 6, 13)).toBe(true);

    // Position player right next to the breakable wall and dash into it
    sim.player.x = 5 * TILE_SIZE + 8;
    sim.player.y = 13 * TILE_SIZE;
    sim.player.dashTimer = 0.12;
    sim.player.dashDirX = 1;
    sim.player.dashDirY = 0;

    sim.step(EMPTY_INPUT, 1 / 60);
    expect(isTileSolid('BREAKABLE_WALL', 'solar', sim.crumbleMap, 6, 13)).toBe(false);
  });

  it('SWITCH_PLATE unlocks all LOCKED_GATE tiles in the level', () => {
    const level = makeTestLevel();
    const sim = new GameSimulation(level, { initialMode: 'playing' });
    expect(isTileSolid('LOCKED_GATE', 'solar', sim.crumbleMap, 14, 13)).toBe(true);

    // Step player onto SWITCH_PLATE at (10, 13)
    sim.player.x = 10 * TILE_SIZE;
    sim.player.y = 13 * TILE_SIZE;
    sim.step(EMPTY_INPUT, 1 / 60);

    expect(sim.crumbleMap.has('__gates_open__')).toBe(true);
    expect(isTileSolid('LOCKED_GATE', 'solar', sim.crumbleMap, 14, 13)).toBe(false);
  });

  it('PULL_RING launches player upward and refills air dash', () => {
    const level = makeTestLevel();
    const sim = new GameSimulation(level, { initialMode: 'playing' });
    sim.player.x = 18 * TILE_SIZE;
    sim.player.y = 13 * TILE_SIZE;
    sim.player.dashAvailable = false;
    sim.player.vy = 100;

    sim.step(EMPTY_INPUT, 1 / 60);
    expect(sim.player.vy).toBeLessThan(-300);
    expect(sim.player.dashAvailable).toBe(true);
  });

  it('Level 16 Boss Arena: intro freeze, left seal, Switch stun, dying explosion & exit unlock', async () => {
    const { CAMPAIGN_LEVELS } = await import('../src/levels/campaign');
    const lvl16 = CAMPAIGN_LEVELS.find((l) => l.id === 'level-16')!;
    const sim = new GameSimulation(lvl16, { initialMode: 'playing' });

    // 1. Before entering Arena: boss is dormant
    sim.step(EMPTY_INPUT, 1 / 60);
    expect(sim.bossState).toBe('dormant');

    // 2. Enter Arena: triggers dramatic 1.6s intro freeze & left arena wall lock
    sim.player.x = 62 * TILE_SIZE;
    sim.player.y = 13 * TILE_SIZE;
    sim.step(EMPTY_INPUT, 1 / 60);
    expect(sim.bossState).toBe('intro');
    expect(sim.bossArenaLeftX).toBeGreaterThan(0);

    // Advance past intro freeze into active fight
    for (let i = 0; i < 110; i++) sim.step(EMPTY_INPUT, 1 / 60);
    expect(sim.bossState).toBe('fighting');

    // 3. Left wall clamps player inside Arena during fight
    sim.player.x = 40 * TILE_SIZE;
    sim.step(EMPTY_INPUT, 1 / 60);
    expect(sim.player.x).toBeGreaterThanOrEqual(sim.bossArenaLeftX);

    // 4. Step on Arena Switch Plate (63, 10): stuns boss & keeps exit gate LOCKED!
    sim.player.x = 63 * TILE_SIZE;
    sim.player.y = 10 * TILE_SIZE;
    sim.step(EMPTY_INPUT, 1 / 60);
    expect(sim.bossStunTimer).toBeGreaterThan(0);
    expect(sim.crumbleMap.has('__gates_open__')).toBe(false);

    // Let stunned boss smoothly sink down into strike range, then deliver final hit!
    for (let i = 0; i < 30; i++) sim.step(EMPTY_INPUT, 1 / 60);
    sim.bossHp = 1;
    sim.bossInvulnTimer = 0;
    sim.player.x = sim.bossX - sim.player.w / 2;
    sim.player.y = sim.bossY - sim.player.h / 2;
    sim.step(EMPTY_INPUT, 1 / 60);
    expect(sim.bossState).toBe('dying');

    // Advance past hit-stop + 1.2s slow-mo explosion
    for (let i = 0; i < 120; i++) sim.step(EMPTY_INPUT, 1 / 60);
    expect(sim.bossState).toBe('defeated');
    expect(sim.bossDefeated).toBe(true);
    expect(sim.crumbleMap.has('__gates_open__')).toBe(true);
  });

  it('Level 20 Tide Leviathan Arena: intro freeze, left seal, dying explosion & exit unlock', async () => {
    const { CAMPAIGN_LEVELS } = await import('../src/levels/campaign');
    const lvl20 = CAMPAIGN_LEVELS.find((l) => l.id === 'level-20')!;
    const sim = new GameSimulation(lvl20, { initialMode: 'playing' });

    sim.step(EMPTY_INPUT, 1 / 60);
    expect(sim.bossState).toBe('dormant');

    sim.player.x = 49 * TILE_SIZE;
    sim.player.y = 11 * TILE_SIZE;
    sim.step(EMPTY_INPUT, 1 / 60);
    expect(sim.bossState).toBe('intro');

    for (let i = 0; i < 110; i++) sim.step(EMPTY_INPUT, 1 / 60);
    expect(sim.bossState).toBe('fighting');
    expect(sim.bossX).toBeGreaterThan(46 * TILE_SIZE);

    // Strike frozen Leviathan in Eclipse (level-20 starts in Eclipse!)
    sim.bossHp = 1;
    sim.bossInvulnTimer = 0;
    sim.player.x = sim.bossX - sim.player.w / 2;
    sim.player.y = 285 - sim.player.h / 2;
    sim.step(EMPTY_INPUT, 1 / 60);
    expect(sim.bossState).toBe('dying');

    for (let i = 0; i < 120; i++) sim.step(EMPTY_INPUT, 1 / 60);
    expect(sim.bossState).toBe('defeated');
    expect(sim.crumbleMap.has('__gates_open__')).toBe(true);
  });
});
