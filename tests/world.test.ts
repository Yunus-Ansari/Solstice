import { describe, expect, it } from 'vitest';
import { TILE_SIZE } from '../src/engine/constants';
import { GameSimulation } from '../src/engine/simulation';
import type { InputState } from '../src/engine/types';
import {
  createWorldProgress,
  findBench,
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

describe('Explore: climbing out of a floor opening', () => {
  const climb = (from: string, col: number, input: Partial<InputState>, before = 0) => {
    const { sim } = explore({ ...createWorldProgress(WORLD), room: from, door: '1' });
    run(sim, 0.3);
    if (before) run(sim, 0.1, { moveX: before });
    putAt(sim, col, 1);
    sim.player.vy = -300;
    run(sim, 0.6, input);
    expect(sim.level.id).not.toBe(from);
    run(sim, 0.5);
    expect(sim.player.grounded).toBe(true);
    const hole = sim.level.room!.doors.find((d) => d.side === 'bottom')!;
    const at = Math.floor((sim.player.x + sim.player.w / 2) / TILE_SIZE);
    return at < hole.c0 ? 'left' : at > hole.c1 ? 'right' : 'in the hole';
  };

  it.each(['old-well', 'lantern-rest'])('lands on the side you jump towards, from %s', (from) => {
    expect(climb(from, 24, { moveX: -1 })).toBe('left');
    expect(climb(from, 24, { moveX: 1 })).toBe('right');
  });

  it('uses the way you last faced when no direction is held', () => {
    expect(climb('old-well', 24, {}, -1)).toBe('left');
    expect(climb('old-well', 24, {}, 1)).toBe('right');
  });
});

describe('Explore: full tour', () => {
  // In four parts, so that none of them takes long
  const tours: Array<[string, string, Array<[string, string]>]> = [
    ['the start and up to the village', 'first-light', [
      ['1', 'dawnbreak-causeway'],
      ['3', 'evenfall'],
    ]],
    ['from the village back to the start', 'evenfall', [
      ['1', 'dawnbreak-causeway'],
      ['1', 'first-light'],
    ]],
    ['the bridge and Lantern Rest', 'dawnbreak-causeway', [
      ['2', 'lantern-rest'],
      ['1', 'dawnbreak-causeway'],
    ]],
    ['everything around Lantern Rest', 'lantern-rest', [
      ['2', 'split-caravan'],
      ['1', 'lantern-rest'],
      ['3', 'twin-minarets'],
      ['1', 'lantern-rest'],
      ['4', 'old-well'],
      ['1', 'lantern-rest'],
    ]],
  ];
  it.each(tours)('walks through every door in both directions in the running game: %s', (_part, begin, tour) => {
    // The route planner walks as if every cracked wall were already broken, so they have to be
    const broken = Object.values(WORLD.rooms).flatMap((room) =>
      room.tiles.flatMap((row, r) => row.flatMap((t, c) => (t === 'BREAKABLE_WALL' ? [`${room.id}:${c},${r}`] : [])))
    );
    const { sim, hearts } = explore({
      ...createWorldProgress(WORLD),
      broken,
      room: begin,
      door: begin === WORLD.startRoom ? null : '1',
    });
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
      // The statue waits for the traveler, where the way planned for it begins
      const [statue] = sim.statues;
      const ride = route!.find((m) => m.ride)?.ride;
      if (statue) Object.assign(statue, { x: (ride === -1 ? statue.def.to : statue.def.from) * TILE_SIZE, dir: ride ?? 1, wait: 999 });
      for (const m of route!) {
        if (m.ride) {
          const end = (m.ride === 1 ? statue.def.to : statue.def.from) * TILE_SIZE;
          statue.wait = 0;
          for (let i = 0; i < 3000 && statue.x !== end; i++) sim.step(IDLE, DT);
          expect(statue.x).toBe(end);
          statue.wait = 999;
          held = false;
          continue;
        }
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
    expect(sim.world!.progress.visited.sort()).toEqual([...new Set([WORLD.startRoom, begin, ...tour.map(([, next]) => next)])].sort());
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
    saved.rest = { room: 'lantern-rest', col: 9, row: 25 };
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

  it('remembers a lantern when touched, without refilling hearts', () => {
    const { sim, saves, hearts } = explore({
      ...createWorldProgress(WORLD),
      room: 'lantern-rest',
      door: '1',
      hearts: 1,
    });
    putAt(sim, 9, 25);
    run(sim, 0.2);
    expect(hearts()).toBe(1);
    expect(saves.at(-1)!.rest).toEqual({ room: 'lantern-rest', col: 9, row: 25 });
  });

  it('puts an open bench beside every lantern', () => {
    for (const room of Object.values(WORLD.rooms)) {
      const hasLantern = room.tiles.some((r) => r.includes('CHECKPOINT'));
      expect(findBench(room) !== null).toBe(hasLantern);
    }
  });

  for (const roomId of ['lantern-rest', 'twin-minarets']) {
    it(`sits on the bench in ${roomId} to refill hearts, then stands without jumping`, () => {
      const { sim, saves, hearts } = explore({ ...createWorldProgress(WORLD), room: roomId, door: '1', hearts: 1 });
      const bench = sim.world!.bench!;
      putAt(sim, 0, bench.row);
      sim.player.x = bench.x - 24;
      run(sim, 0.1);
      expect(sim.sitPrompt).toBe(1);
      // The up arrow is also jump: next to a bench it must sit instead
      run(sim, DT, { moveY: -1, jumpPressed: true, jumpHeld: true });
      run(sim, 2, { moveY: -1, jumpHeld: true });
      expect(sim.world!.sit).not.toBeNull();
      expect(sim.player.grounded).toBe(true);
      expect(Math.abs(sim.player.x + sim.player.w / 2 - bench.x)).toBeLessThan(1);
      expect(hearts()).toBe(MAX_HEARTS);
      expect(saves.at(-1)!.hearts).toBe(MAX_HEARTS);
      expect(saves.at(-1)!.rest).toEqual({ room: roomId, col: bench.col, row: bench.row });
      (sim as unknown as { loseHeart(cause: string): void }).loseHeart('enemy');
      expect(hearts()).toBe(MAX_HEARTS);
      run(sim, DT, { jumpPressed: true, jumpHeld: true });
      run(sim, 0.1);
      expect(sim.world!.sit).toBeNull();
      expect(sim.player.grounded).toBe(true);
      run(sim, 0.3, { moveX: 1 });
      expect(sim.player.x + sim.player.w / 2).toBeGreaterThan(bench.x + 20);
    });
  }

  it('still jumps beside a bench with Space, and with up while running', () => {
    const { sim } = explore({ ...createWorldProgress(WORLD), room: 'lantern-rest', door: '1' });
    const bench = sim.world!.bench!;
    for (const input of [{}, { moveY: -1, moveX: 1 }]) {
      putAt(sim, 0, bench.row);
      sim.player.x = bench.x - 10;
      run(sim, 0.1);
      run(sim, DT, { ...input, jumpPressed: true, jumpHeld: true });
      run(sim, 0.1, { ...input, jumpHeld: true });
      expect(sim.world!.sit).toBeNull();
      expect(sim.player.grounded).toBe(false);
      run(sim, 1.5);
    }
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
    expect(kept.rest).toEqual({ room: 'lantern-rest', col: 9, row: 25 });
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

describe('Explore: levers, lamps and jars', () => {
  const at = (room: string, more: Partial<WorldProgress> = {}) =>
    explore({ ...createWorldProgress(WORLD), room, door: '1', ...more });
  const spot = (room: string, tile: string) => {
    const { tiles } = WORLD.rooms[room];
    const row = tiles.findIndex((r) => r.includes(tile as never));
    return { col: tiles[row].indexOf(tile as never), row };
  };

  it('pulls the lever with up, without jumping, and the gate stays open for good', () => {
    const { sim, saves } = at('old-well');
    const lever = spot('old-well', 'LEVER');
    putAt(sim, lever.col, lever.row);
    run(sim, 0.7);
    expect(sim.leverPrompt).toBe(1);
    // On a keyboard up is also the jump key
    run(sim, DT, { moveY: -1, jumpHeld: true, jumpPressed: true });
    run(sim, 0.4, { moveY: -1, jumpHeld: true });
    expect(sim.world!.progress.opened).toEqual(['old-well']);
    expect(sim.leverPrompt).toBe(0);
    expect(sim.player.grounded).toBe(true);
    // In the Sun the warm air over the grate holds you up; in the Moon you drop through
    putAt(sim, 23, 57);
    run(sim, 1);
    expect(sim.level.id).toBe('old-well');
    putAt(sim, 26, 58);
    run(sim, 0.4);
    run(sim, DT, { shiftPressed: true });
    putAt(sim, 23, 57);
    run(sim, 1);
    expect(sim.level.id).toBe('hollow-gate');
    const saved = sanitizeWorldProgress(WORLD, JSON.parse(JSON.stringify(saves.at(-1))));
    expect(saved!.opened).toEqual(['old-well']);
  });

  it('opens a gate in another room from far away', () => {
    const { sim } = at('split-caravan');
    const lever = spot('split-caravan', 'LEVER');
    putAt(sim, lever.col, lever.row);
    run(sim, 0.7);
    run(sim, 0.1, { moveY: -1 });
    expect(sim.world!.progress.opened).toEqual(['first-light']);
    expect(sim.world!.notice?.text).toContain('Far away');
    const west = at('first-light', { opened: ['first-light'] }).sim;
    putAt(west, 6, 20);
    run(west, 1, { moveX: -1 });
    expect(west.level.id).toBe('mirror-canyon');
  });

  it('holds the pilgrim back while the gate is shut, and lets them out if they come from behind', () => {
    const shut = at('first-light').sim;
    putAt(shut, 6, 20);
    run(shut, 1, { moveX: -1 });
    expect(shut.level.id).toBe('first-light');
    const behind = at('mirror-canyon').sim;
    putAt(behind, 117, 31);
    run(behind, 0.7, { moveX: 1 });
    expect(behind.level.id).toBe('first-light');
    expect(behind.world!.progress.opened).toEqual(['first-light']);
  });

  it('opens the inner hall once every lamp burns', () => {
    const { sim } = at('starfall-vault');
    const { tiles } = WORLD.rooms['starfall-vault'];
    const lamps = tiles.flatMap((row, r) => row.flatMap((t, c) => (t === 'LAMP' ? [[c, r]] : [])));
    lamps.forEach(([c, r], i) => {
      expect(sim.world!.progress.opened).toEqual([]);
      putAt(sim, c, r);
      run(sim, 0.1);
      expect(sim.world!.progress.lamps).toHaveLength(i + 1);
    });
    expect(sim.world!.progress.opened).toEqual(['starfall-vault']);
    // Lit lamps are remembered
    const again = at('starfall-vault', { lamps: sim.world!.progress.lamps, opened: ['starfall-vault'] }).sim;
    putAt(again, 69, 33);
    run(again, 1, { moveX: 1 });
    expect(again.player.x).toBeGreaterThan(73 * TILE_SIZE);
  });

  it('breaks a jar with a dash but not by walking past', () => {
    const { sim } = at('starfall-vault');
    putAt(sim, 34, 33);
    run(sim, 0.7);
    run(sim, 0.7, { moveX: 1 });
    expect(sim.crumbleMap.has('36,33')).toBe(false);
    putAt(sim, 34, 33);
    run(sim, 0.3);
    run(sim, DT, { dashPressed: true, moveX: 1 });
    run(sim, 0.3, { moveX: 1 });
    expect(sim.crumbleMap.has('36,33')).toBe(true);
  });

  it('reads saves made before there were gates and lamps', () => {
    const { opened: _o, lamps: _l, ...old } = createWorldProgress(WORLD);
    const saved = sanitizeWorldProgress(WORLD, old);
    expect(saved!.opened).toEqual([]);
    expect(saved!.lamps).toEqual([]);
    expect(sanitizeWorldProgress(WORLD, { ...old, opened: ['nowhere', 7], lamps: ['old-well:0,0'] })).toMatchObject({ opened: [], lamps: [] });
  });
});

describe('Swimming', () => {
  const swim = (input: Partial<InputState>) => {
    const { sim } = explore({ ...createWorldProgress(WORLD), room: 'hollow-gate', door: '1' });
    putAt(sim, 105, 34);
    run(sim, 0.35, input);
    return sim.player;
  };
  it('dives with down, rises with up, and sinks slowly when left alone', () => {
    const start = 35 * TILE_SIZE - 28;
    const down = swim({ moveY: 1 });
    const up = swim({ moveY: -1 });
    const still = swim({});
    expect(still.inWater).toBe(true);
    expect(up.y).toBeLessThan(start - 20);
    expect(still.y).toBeGreaterThanOrEqual(start - 4);
    expect(down.y).toBeGreaterThan(still.y + 20);
  });
  it('stays at the surface while up is held, and leaves the water only with a jump', () => {
    const { sim } = explore({ ...createWorldProgress(WORLD), room: 'hollow-gate', door: '1' });
    putAt(sim, 105, 34);
    run(sim, 2, { moveY: -1 });
    expect(sim.player.inWater).toBe(true);
    expect(sim.player.y).toBeGreaterThan(31 * TILE_SIZE);
    run(sim, DT, { jumpPressed: true, jumpHeld: true });
    run(sim, 0.2, { jumpHeld: true });
    expect(sim.player.y).toBeLessThan(31 * TILE_SIZE);
  });
});
