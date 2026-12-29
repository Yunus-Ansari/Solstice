import { describe, expect, it } from 'vitest';
import { TILE_SIZE } from '../src/engine/constants';
import { GameSimulation } from '../src/engine/simulation';
import type { InputState } from '../src/engine/types';
import {
  createWorldProgress,
  HURT_INVULN,
  MAX_HEARTS,
  sanitizeWorldProgress,
  type WorldProgress,
} from '../src/engine/world';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign';
import { SOLSTICE_WORLD as WORLD } from '../src/levels/worldRooms';
import { exploreRoom, TICKS_PER_MOVE } from './helpers/roomBot';

const IDLE: InputState = {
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
const DT = 1 / 60;

function run(sim: GameSimulation, seconds: number, input: Partial<InputState> = {}) {
  for (let i = 0; i < Math.round(seconds / DT); i++) sim.step({ ...IDLE, ...input }, DT);
}

function explore(saved: WorldProgress | null = null) {
  const saves: WorldProgress[] = [];
  const sim = new GameSimulation(CAMPAIGN_LEVELS[0], {
    onWorldChange: (p) => saves.push(JSON.parse(JSON.stringify(p))),
  });
  sim.startWorld(WORLD, saved);
  return { sim, saves, hearts: () => sim.world!.progress.hearts };
}

function putAt(sim: GameSimulation, col: number, row: number) {
  sim.player.x = col * TILE_SIZE + 6;
  sim.player.y = (row + 1) * TILE_SIZE - sim.player.h;
  sim.player.vx = 0;
  sim.player.vy = 0;
}

describe('Explore: doors', () => {
  it('starts in First Light and walks right into the next room and back', () => {
    const { sim } = explore();
    expect(sim.level.id).toBe('first-light');
    putAt(sim, 59, 20);
    run(sim, 0.8, { moveX: 1 });
    expect(sim.level.id).toBe('dawnbreak-causeway');
    expect(sim.player.x).toBeLessThan(8 * TILE_SIZE);
    run(sim, 1.2, { moveX: -1 });
    expect(sim.level.id).toBe('first-light');
    expect(sim.player.x).toBeGreaterThan(50 * TILE_SIZE);
    expect(sim.world!.progress.visited).toEqual(['first-light', 'dawnbreak-causeway']);
  });

  it('keeps the current reality, hearts and time when changing rooms', () => {
    const { sim, hearts } = explore();
    sim.world!.progress.hearts = 2;
    run(sim, 0.4);
    run(sim, DT, { shiftPressed: true });
    expect(sim.reality).toBe('eclipse');
    putAt(sim, 61, 20);
    run(sim, 0.6, { moveX: 1 });
    expect(sim.level.id).toBe('dawnbreak-causeway');
    expect(sim.reality).toBe('eclipse');
    expect(hearts()).toBe(2);
    expect(sim.timerMs).toBeGreaterThan(500);
  });

  it('goes up and down between rooms', () => {
    const up = explore({ ...createWorldProgress(WORLD), room: 'lantern-rest', door: '1' }).sim;
    run(up, 0.3);
    putAt(up, 24, 0);
    run(up, 0.4);
    expect(up.level.id).toBe('twin-minarets');
    run(up, 0.5);
    expect(up.level.id).toBe('twin-minarets'); // does not fall straight back
    expect(up.player.grounded).toBe(true);

    const down = explore({ ...createWorldProgress(WORLD), room: 'lantern-rest', door: '1' }).sim;
    run(down, 0.3);
    putAt(down, 37, 25);
    run(down, 0.2);
    run(down, DT, { dashPressed: true, moveX: 1 });
    run(down, 1.2);
    expect(down.world!.progress.broken).toHaveLength(3);
    putAt(down, 37, 27);
    run(down, 0.8);
    expect(down.level.id).toBe('old-well');
  });
});

describe('Explore: full tour', () => {
  it('walks through every door in both directions in the running game', () => {
    const { sim, hearts } = explore({ ...createWorldProgress(WORLD), broken: ['36,26', '37,26', '38,26'].map((k) => `lantern-rest:${k}`) });
    const tour: Array<[string, string]> = [
      ['1', 'dawnbreak-causeway'],
      ['2', 'lantern-rest'],
      ['2', 'split-caravan'],
      ['1', 'lantern-rest'],
      ['3', 'twin-minarets'],
      ['1', 'lantern-rest'],
      ['4', 'old-well'],
      ['1', 'lantern-rest'],
      ['1', 'dawnbreak-causeway'],
      ['1', 'first-light'],
    ];
    for (const [door, next] of tour) {
      sim.enemies = [];
      for (let i = 0; i < 240 && !sim.player.grounded; i++) run(sim, DT);
      run(sim, 0.4);
      const start = {
        col: Math.floor((sim.player.x + 10) / TILE_SIZE),
        row: Math.floor((sim.player.y + 14) / TILE_SIZE),
        reality: sim.reality,
      };
      putAt(sim, start.col, start.row);
      const route = exploreRoom(sim.level, start).routes.get(door);
      expect(route, `${sim.level.id} door ${door}`).toBeDefined();
      const from = sim.level.id;
      let held = false;
      for (const m of route!) {
        for (let t = 0; t < TICKS_PER_MOVE && sim.level.id === from; t++) {
          // Hit-stop freezes the game for a moment; hold the next input until it ends
          while (sim.hitstopTimer > 0) sim.step(IDLE, DT);
          sim.step(
            {
              ...IDLE,
              moveX: m.x,
              jumpHeld: m.jump,
              jumpPressed: t === 0 && m.jump && !held,
              jumpReleased: t === 0 && !m.jump && held,
              dashPressed: t === 0 && m.dash,
              shiftPressed: t === 0 && m.shift,
              anyActionPressed: true,
            },
            DT
          );
        }
        held = m.jump;
      }
      run(sim, 0.4);
      expect(sim.level.id, `from ${from} by door ${door}`).toBe(next);
    }
    expect(sim.world!.progress.visited).toHaveLength(6);
    expect(hearts()).toBe(MAX_HEARTS);
  }, 30000);
});

describe('Explore: hearts', () => {
  it('loses one heart to an enemy, then is briefly protected', () => {
    const { sim, hearts } = explore({ ...createWorldProgress(WORLD), room: 'dawnbreak-causeway', door: '2' });
    run(sim, 0.8);
    const foe = sim.enemies[0];
    const touch = () => {
      foe.x = sim.player.x;
      foe.y = sim.player.y;
    };
    touch();
    run(sim, DT);
    expect(hearts()).toBe(3);
    expect(sim.player.dead).toBe(false);
    for (let i = 0; i < 30; i++) {
      touch();
      run(sim, DT);
    }
    expect(hearts()).toBe(3);
    foe.x = 0;
    run(sim, HURT_INVULN + 0.2);
    touch();
    run(sim, DT);
    expect(hearts()).toBe(2);
  });

  it('loses one heart to a fall and returns to the last safe ground in the same room', () => {
    const { sim, hearts } = explore({ ...createWorldProgress(WORLD), room: 'split-caravan', door: '1' });
    putAt(sim, 70, 23);
    run(sim, 0.7);
    const safeX = sim.player.x;
    putAt(sim, 76, 28);
    run(sim, 1.2);
    expect(hearts()).toBe(3);
    expect(sim.level.id).toBe('split-caravan');
    expect(sim.player.x).toBeCloseTo(safeX, 0);
    expect(sim.player.grounded).toBe(true);
    expect(sim.deaths).toBe(0);
  });

  it('returns to the last rest point with full hearts after the last one', () => {
    const saved = createWorldProgress(WORLD);
    saved.rest = { room: 'lantern-rest', col: 12, row: 25 };
    saved.room = 'split-caravan';
    saved.door = '1';
    saved.hearts = 1;
    const { sim, hearts } = explore(saved);
    run(sim, 0.6);
    putAt(sim, 76, 28);
    run(sim, 1.5);
    expect(sim.level.id).toBe('lantern-rest');
    expect(hearts()).toBe(MAX_HEARTS);
    expect(sim.deaths).toBe(1);
    expect(sim.player.dead).toBe(false);
  });

  it('refills hearts at a rest point and remembers it', () => {
    const { sim, saves, hearts } = explore({
      ...createWorldProgress(WORLD),
      room: 'lantern-rest',
      door: '1',
      hearts: 1,
    });
    putAt(sim, 12, 25);
    run(sim, 0.2);
    expect(hearts()).toBe(MAX_HEARTS);
    expect(saves.at(-1)!.rest).toEqual({ room: 'lantern-rest', col: 12, row: 25 });
  });

  it('leaves Trials on one hit', () => {
    const { sim } = explore();
    sim.loadLevel(CAMPAIGN_LEVELS[0], { mode: 'playing', levelIndex: 0 });
    expect(sim.world).toBeNull();
    expect(sim.getSnapshot().world).toBeNull();
    sim.triggerDeath('spike');
    expect(sim.deaths).toBe(1);
  });
});

describe('Explore: saved progress', () => {
  it('keeps broken floors, shards and the room after a reload', () => {
    const first = explore({ ...createWorldProgress(WORLD), room: 'lantern-rest', door: '1' });
    putAt(first.sim, 37, 25);
    run(first.sim, 0.6);
    run(first.sim, DT, { dashPressed: true, moveX: 1 });
    run(first.sim, 0.1);
    const saved = sanitizeWorldProgress(WORLD, JSON.parse(JSON.stringify(first.saves.at(-1))));
    const again = explore(saved).sim;
    expect(again.level.id).toBe('lantern-rest');
    putAt(again, 37, 25);
    run(again, 1);
    expect(again.level.id).toBe('old-well');
  });

  it('ignores damaged saves instead of crashing', () => {
    for (const bad of [null, 5, 'x', {}, { v: 1 }, { v: 1, room: 'nowhere' }]) {
      expect(sanitizeWorldProgress(WORLD, bad)).toBeNull();
    }
    const fixed = sanitizeWorldProgress(WORLD, {
      v: 1,
      room: 'old-well',
      door: '9',
      rest: { room: 'gone', col: 1, row: 1 },
      hearts: 99,
      shards: ['old-well:5,22', 'old-well:0,0', 7],
      broken: 'no',
    })!;
    expect(fixed.room).toBe('first-light');
    expect(fixed.hearts).toBe(MAX_HEARTS);
    expect(fixed.shards).toEqual(['old-well:5,22']);
    expect(fixed.broken).toEqual([]);
    expect(() => explore(fixed)).not.toThrow();
  });
});

describe('Explore: saves from an older room layout', () => {
  it('keeps you in the same room and moves the rest point to where the lantern is now', () => {
    const kept = sanitizeWorldProgress(WORLD, {
      ...createWorldProgress(WORLD),
      room: 'old-well',
      door: '1',
      rest: { room: 'lantern-rest', col: 9, row: 19 },
    })!;
    expect(kept.room).toBe('old-well');
    expect(kept.rest).toEqual({ room: 'lantern-rest', col: 12, row: 25 });
  });
});

describe('breakable walls', () => {
  it('can be broken again after dying in a Trial', () => {
    const { sim } = explore();
    const room = WORLD.rooms['lantern-rest'];
    sim.loadLevel({ ...room, room: undefined }, { mode: 'playing' });
    for (let attempt = 0; attempt < 2; attempt++) {
      putAt(sim, 37, 25);
      run(sim, 0.4);
      run(sim, DT, { dashPressed: true, moveX: 1 });
      run(sim, 0.05);
      expect(sim.crumbleMap.get('37,26')?.state).toBe('broken');
      sim.triggerDeath('spike');
      run(sim, 0.5);
      expect(sim.crumbleMap.get('37,26')?.state).toBe('solid');
    }
  });
});
