import { describe, expect, it } from 'vitest';
import {
  BOUNCE_VEL,
  COYOTE_TIME,
  DERIVED_BOUNCE_APEX_TILES,
  DERIVED_FLAT_REACH_TILES,
  DERIVED_JUMP_APEX_TILES,
  FIXED_DT,
  PHASE_COOLDOWN,
  TILE_SIZE,
  WALL_SLIDE_MAX_SPEED,
} from '../src/engine/constants';
import {
  attemptPhaseShift,
  createPlayerAt,
  stepPlayerPhysics,
} from '../src/engine/physics';
import type { InputState, LevelData, Reality } from '../src/engine/types';
import { parseAsciiLevel } from '../src/levels/levelSchema';

function emptyInput(overrides?: Partial<InputState>): InputState {
  return {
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
    ...overrides,
  };
}

function makeFlatLevel(): LevelData {
  const rows = Array.from({ length: 17 }, (_, r) => {
    if (r === 0 || r === 16) return '#'.repeat(30);
    if (r === 14) return '#P' + '.'.repeat(27) + '#';
    if (r === 15) return '#'.repeat(30);
    return '#' + '.'.repeat(28) + '#';
  });
  return parseAsciiLevel('flat', 'Flat', 'solar', rows);
}

describe('SOLSTICE physics baseline', () => {
  it('matches documented analytical jump apex, bounce apex, and horizontal reach', () => {
    expect(DERIVED_JUMP_APEX_TILES).toBeGreaterThan(3.0);
    expect(DERIVED_JUMP_APEX_TILES).toBeLessThan(3.2);
    expect(DERIVED_BOUNCE_APEX_TILES).toBeGreaterThan(6.8);
    expect(DERIVED_BOUNCE_APEX_TILES).toBeLessThan(7.1);
    expect(DERIVED_FLAT_REACH_TILES).toBeGreaterThan(5.0);
  });

  it('reaches ~3.1 tiles height on a full jump and cuts height on early release', () => {
    const level = makeFlatLevel();
    const player = createPlayerAt(3, 14);
    const realityRef: { value: Reality } = { value: 'solar' };
    // Settle on ground
    for (let i = 0; i < 5; i++) {
      stepPlayerPhysics(player, emptyInput(), level, realityRef, [], FIXED_DT);
    }
    const startY = player.y;
    let minY = startY;
    stepPlayerPhysics(
      player,
      emptyInput({ jumpPressed: true, jumpHeld: true }),
      level,
      realityRef,
      [],
      FIXED_DT
    );
    for (let i = 0; i < 60; i++) {
      stepPlayerPhysics(player, emptyInput({ jumpHeld: true }), level, realityRef, [], FIXED_DT);
      minY = Math.min(minY, player.y);
    }
    const peakTiles = (startY - minY) / TILE_SIZE;
    expect(peakTiles).toBeGreaterThan(2.9);
    expect(peakTiles).toBeLessThan(3.25);

    // Variable jump height cut
    const shortPlayer = createPlayerAt(3, 14);
    for (let i = 0; i < 5; i++) {
      stepPlayerPhysics(shortPlayer, emptyInput(), level, realityRef, [], FIXED_DT);
    }
    let shortMinY = shortPlayer.y;
    stepPlayerPhysics(
      shortPlayer,
      emptyInput({ jumpPressed: true, jumpHeld: true }),
      level,
      realityRef,
      [],
      FIXED_DT
    );
    for (let i = 0; i < 4; i++) {
      stepPlayerPhysics(shortPlayer, emptyInput({ jumpHeld: true }), level, realityRef, [], FIXED_DT);
      shortMinY = Math.min(shortMinY, shortPlayer.y);
    }
    stepPlayerPhysics(
      shortPlayer,
      emptyInput({ jumpReleased: true, jumpHeld: false }),
      level,
      realityRef,
      [],
      FIXED_DT
    );
    for (let i = 0; i < 35; i++) {
      stepPlayerPhysics(shortPlayer, emptyInput(), level, realityRef, [], FIXED_DT);
      shortMinY = Math.min(shortMinY, shortPlayer.y);
    }
    expect((startY - shortMinY) / TILE_SIZE).toBeLessThan(peakTiles * 0.78);
  });

  it('supports coyote time (100ms) and jump buffering (100ms)', () => {
    const level = makeFlatLevel();
    const realityRef: { value: Reality } = { value: 'solar' };
    const player = createPlayerAt(3, 14);
    player.grounded = true;
    player.coyoteTimer = COYOTE_TIME;
    // Leave ground without jumping
    player.grounded = false;
    for (let i = 0; i < 4; i++) {
      // ~66ms < 100ms
      stepPlayerPhysics(player, emptyInput(), level, realityRef, [], FIXED_DT);
    }
    const ev = stepPlayerPhysics(
      player,
      emptyInput({ jumpPressed: true, jumpHeld: true }),
      level,
      realityRef,
      [],
      FIXED_DT
    );
    expect(ev.jumped).toBe(true);

    // Jump buffer slightly above ground (row 15 is the floor) fires upon landing
    const airPlayer = createPlayerAt(5, 14);
    airPlayer.y = 15 * TILE_SIZE - 4 - airPlayer.h; // 4px above floor
    airPlayer.vy = 200;
    const ev1 = stepPlayerPhysics(
      airPlayer,
      emptyInput({ jumpPressed: true, jumpHeld: true }),
      level,
      realityRef,
      [],
      FIXED_DT
    );
    expect(ev1.landed).toBe(true);
    const ev2 = stepPlayerPhysics(
      airPlayer,
      emptyInput({ jumpHeld: true }),
      level,
      realityRef,
      [],
      FIXED_DT
    );
    expect(ev2.jumped).toBe(true);
  });

  it('nudges player around ceiling corners within 6px', () => {
    const rows = Array.from({ length: 17 }, (_, r) => {
      if (r === 0 || r === 16) return '#'.repeat(30);
      if (r === 10) return '#' + '.'.repeat(4) + '#' + '.'.repeat(23) + '#';
      if (r === 15) return '#'.repeat(30);
      return '#' + '.'.repeat(28) + '#';
    });
    const level = parseAsciiLevel('corner', 'Corner', 'solar', rows);
    const player = createPlayerAt(4, 11);
    // Align player so right 4px clips under solid tile at col 5 (x=160)
    player.x = 5 * TILE_SIZE - player.w + 4;
    player.y = 11 * TILE_SIZE + 1;
    player.vy = -400;
    const realityRef: { value: Reality } = { value: 'solar' };
    stepPlayerPhysics(player, emptyInput({ jumpHeld: true }), level, realityRef, [], FIXED_DT);
    expect(player.vy).toBeLessThan(-300); // Momentum preserved!
    expect(player.x + player.w).toBeLessThanOrEqual(5 * TILE_SIZE);
  });

  it('caps wall-slide fall speed at 110 px/s', () => {
    const rows = Array.from({ length: 17 }, (_, r) => {
      if (r === 0 || r === 16) return '#'.repeat(30);
      if (r === 15) return '#'.repeat(30);
      return '#' + '.'.repeat(5) + '#' + '.'.repeat(22) + '#';
    });
    const level = parseAsciiLevel('wall', 'Wall', 'solar', rows);
    const player = createPlayerAt(5, 6);
    player.x = 6 * TILE_SIZE - player.w; // Flush against wall on right
    player.vy = 200;
    const realityRef: { value: Reality } = { value: 'solar' };
    for (let i = 0; i < 15; i++) {
      stepPlayerPhysics(
        player,
        emptyInput({ moveX: 1 }),
        level,
        realityRef,
        [],
        FIXED_DT
      );
    }
    expect(player.wallSliding).toBe(true);
    expect(player.vy).toBeLessThanOrEqual(WALL_SLIDE_MAX_SPEED + 0.01);
  });

  it('nudges <=6px phase clips safely and shatters >6px deep clips', () => {
    const rows = Array.from({ length: 17 }, (_, r) => {
      if (r === 0 || r === 16) return '#'.repeat(30);
      if (r === 15) return '#'.repeat(30);
      if (r === 12) return '#....EEE' + '.'.repeat(21) + '#';
      return '#' + '.'.repeat(28) + '#';
    });
    const level = parseAsciiLevel('phase', 'Phase', 'solar', rows);
    const pShallow = createPlayerAt(4, 12);
    // Clip 5px into left edge of col 5 ECLIPSE_SOLID (x = 160)
    pShallow.x = 5 * TILE_SIZE - pShallow.w + 5;
    pShallow.y = 12 * TILE_SIZE;
    const shallowRes = attemptPhaseShift(pShallow, level, 'solar');
    expect(shallowRes.status).toBe('nudged');
    expect(Math.hypot(shallowRes.dx, shallowRes.dy)).toBeLessThanOrEqual(6);

    // Deeply embedded inside col 6 ECLIPSE_SOLID -> phase shatter death
    const pDeep = createPlayerAt(6, 12);
    pDeep.y = 12 * TILE_SIZE;
    const deepRes = attemptPhaseShift(pDeep, level, 'solar');
    expect(deepRes.status).toBe('shattered');
  });

  it('enforces phase cooldown and phase-lock zones', () => {
    const rows = Array.from({ length: 17 }, (_, r) => {
      if (r === 0 || r === 16) return '#'.repeat(30);
      if (r === 15) return '#'.repeat(30);
      if (r === 13) return '#....LLL' + '.'.repeat(21) + '#';
      return '#' + '.'.repeat(28) + '#';
    });
    const level = parseAsciiLevel('lock', 'Lock', 'solar', rows);
    const player = createPlayerAt(5, 13);
    expect(attemptPhaseShift(player, level, 'solar').status).toBe('blocked_lock');

    const freePlayer = createPlayerAt(10, 13);
    freePlayer.phaseCooldownTimer = PHASE_COOLDOWN;
    expect(attemptPhaseShift(freePlayer, level, 'solar').status).toBe('blocked_cooldown');
  });

  it('turns opposite-reality spikes into flowers that throw you 1.5x', () => {
    const rows = Array.from({ length: 17 }, (_, r) => {
      if (r === 0 || r === 16) return '#'.repeat(30);
      if (r === 14) return '#....^' + '.'.repeat(23) + '#';
      if (r === 15) return '#'.repeat(30);
      return '#' + '.'.repeat(28) + '#';
    });
    const level = parseAsciiLevel('bounce', 'Bounce', 'eclipse', rows);
    const player = createPlayerAt(5, 13);
    player.y = 14 * TILE_SIZE - player.h + 16;
    player.vy = 180;
    const realityRef: { value: Reality } = { value: 'eclipse' };
    const ev = stepPlayerPhysics(player, emptyInput(), level, realityRef, [], FIXED_DT);
    expect(ev.bounced).toBe(true);
    expect(player.vy).toBeCloseTo(BOUNCE_VEL + 1700 * 0, -2); // just launched upward
    expect(player.vy).toBeLessThan(-700);
  });

  it('keeps the full height of a flower throw when the jump button is let go on the way up', () => {
    const rows = Array.from({ length: 17 }, (_, r) => {
      if (r === 0 || r === 16 || r === 15) return '#'.repeat(30);
      if (r === 14) return '#....^' + '.'.repeat(23) + '#';
      return '#' + '.'.repeat(28) + '#';
    });
    const level = parseAsciiLevel('throw', 'Throw', 'eclipse', rows);
    const rise = (letGo: boolean): number => {
      const player = createPlayerAt(5, 13);
      player.y = 14 * TILE_SIZE - player.h + 16;
      player.vy = 180;
      const start = player.y;
      const realityRef: { value: Reality } = { value: 'eclipse' };
      stepPlayerPhysics(player, emptyInput(), level, realityRef, [], FIXED_DT);
      let top = start;
      for (let i = 0; i < 90; i++) {
        const input = { ...emptyInput(), jumpReleased: letGo && i === 15 };
        stepPlayerPhysics(player, input, level, realityRef, [], FIXED_DT);
        top = Math.min(top, player.y);
        if (player.vy > 0) break;
      }
      return (start - top) / TILE_SIZE;
    };
    expect(rise(false)).toBeGreaterThan(6.5);
    expect(rise(true)).toBeCloseTo(rise(false), 5);
  });

  it('supports 8-way air dash and Dash Refill Orb recharge', () => {
    const rows = Array.from({ length: 17 }, (_, r) => {
      if (r === 0 || r === 16) return '#'.repeat(30);
      if (r === 13) return '#.....O' + '.'.repeat(22) + '#';
      if (r === 15) return '#'.repeat(30);
      return '#' + '.'.repeat(28) + '#';
    });
    const level = parseAsciiLevel('dash', 'Dash', 'solar', rows);
    const player = createPlayerAt(3, 13);
    const realityRef: { value: Reality } = { value: 'solar' };
    const ev = stepPlayerPhysics(
      player,
      emptyInput({ dashPressed: true, moveX: 1, moveY: 0 }),
      level,
      realityRef,
      [],
      FIXED_DT
    );
    expect(ev.dashed).toBe(true);
    expect(player.dashAvailable).toBe(false);
    expect(player.vx).toBeGreaterThan(450);

    // Passing through Dash Orb refills dashAvailable immediately
    player.x = 6 * TILE_SIZE;
    player.y = 13 * TILE_SIZE;
    const orb = { key: '6,13', col: 6, row: 13, active: true, respawnTimer: 0 };
    const ev2 = stepPlayerPhysics(player, emptyInput(), level, realityRef, [], FIXED_DT, {
      dashOrbs: [orb],
    });
    expect(ev2.refilledOrb).not.toBeNull();
    expect(player.dashAvailable).toBe(true);
    expect(orb.active).toBe(false);
  });

  it('triggers crumbling blocks underfoot', () => {
    const rows = Array.from({ length: 17 }, (_, r) => {
      if (r === 0 || r === 16) return '#'.repeat(30);
      if (r === 15) return '#...C' + '.'.repeat(24) + '#';
      return '#' + '.'.repeat(28) + '#';
    });
    const level = parseAsciiLevel('crumble', 'Crumble', 'solar', rows);
    const player = createPlayerAt(4, 14);
    player.y = 15 * TILE_SIZE - player.h;
    player.grounded = true;
    const realityRef: { value: Reality } = { value: 'solar' };
    const map = new Map([
      ['4,15', { key: '4,15', col: 4, row: 15, state: 'solid' as const, timer: 0 }],
    ]);
    const ev = stepPlayerPhysics(player, emptyInput(), level, realityRef, [], FIXED_DT, {
      crumbleMap: map,
    });
    expect(ev.crumbledKeys).toContain('4,15');
  });

  it('leaps cleanly out of water over a 1-tile bank edge without getting stuck', () => {
    const rows = Array.from({ length: 17 }, (_, r) => {
      if (r === 0 || r === 16) return '#'.repeat(30);
      if (r === 14) return '#...~~~###' + '.'.repeat(19) + '#';
      if (r === 15) return '#'.repeat(30);
      return '#' + '.'.repeat(28) + '#';
    });
    const level = parseAsciiLevel('water-edge', 'Water Edge', 'solar', rows);
    const realityRef: { value: Reality } = { value: 'solar' };
    // Position player in water right next to the solid right bank (col 7 = x: 224)
    const player = createPlayerAt(6, 14);
    player.x = 7 * TILE_SIZE - player.w;
    player.y = 15 * TILE_SIZE - player.h;
    // Settle in water
    for (let i = 0; i < 3; i++) {
      stepPlayerPhysics(player, emptyInput(), level, realityRef, [], FIXED_DT);
    }
    // Jump and hold Right to climb out over the bank edge
    stepPlayerPhysics(
      player,
      emptyInput({ moveX: 1, jumpPressed: true, jumpHeld: true }),
      level,
      realityRef,
      [],
      FIXED_DT
    );
    let minY = player.y;
    for (let i = 0; i < 35; i++) {
      stepPlayerPhysics(player, emptyInput({ moveX: 1, jumpHeld: true }), level, realityRef, [], FIXED_DT);
      minY = Math.min(minY, player.y);
    }
    // Player should clear the top of the row 14 bank (y = 14 * TILE_SIZE = 448) and move onto it
    expect(minY).toBeLessThan(14 * TILE_SIZE - player.h);
    expect(player.x).toBeGreaterThanOrEqual(7 * TILE_SIZE - 4);
  });
});
