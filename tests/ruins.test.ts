import { describe, expect, it } from 'vitest';
import { FIXED_DT, TILE_SIZE } from '../src/engine/constants';
import { createPlayerAt, overlapsSolid } from '../src/engine/physics';
import { RUIN_BUILD, ruinsOf, stepRuins } from '../src/engine/ruins';
import type { CrumbleBlockState, PlayerState, Reality } from '../src/engine/types';
import { SOLSTICE_WORLD as WORLD } from '../src/levels/worldRooms';
import { exploreRoom } from './helpers/roomBot';

const room = WORLD.rooms['dawnbreak-causeway'];
const bridge = ruinsOf(room).find((r) => r.r0 === r.r1)!;
const away = createPlayerAt(3, 23);
const solid = (map: Map<string, CrumbleBlockState>, reality: Reality) =>
  overlapsSolid(room, bridge.c0 * TILE_SIZE + 4, bridge.r0 * TILE_SIZE + 4, 8, 8, reality, map);

function run(from: number, seconds: number, reality: Reality, map: Map<string, CrumbleBlockState>, p: PlayerState = away): number {
  let now = from;
  for (let t = 0; t < seconds; t += FIXED_DT) now = stepRuins(now, FIXED_DT, room, reality, p, map);
  return now;
}

describe('ruins that remember', () => {
  it('can be stood on only once they are whole', () => {
    const map = new Map<string, CrumbleBlockState>();
    const half = run(0, RUIN_BUILD * 0.8, 'eclipse', map);
    expect(half).toBeGreaterThan(0.5);
    expect(solid(map, 'eclipse')).toBe(false);
    expect(run(half, RUIN_BUILD * 0.3, 'eclipse', map)).toBe(1);
    expect(solid(map, 'eclipse')).toBe(true);
  });

  it('come apart at once in the Sun', () => {
    const map = new Map<string, CrumbleBlockState>();
    run(0, 2, 'eclipse', map);
    expect(run(1, FIXED_DT, 'solar', map)).toBeLessThan(1);
    expect(solid(map, 'solar')).toBe(false);
    // Going straight back to the Moon does not bring them back whole
    expect(solid(map, 'eclipse')).toBe(false);
  });

  it('wait for somebody in the way instead of closing around them', () => {
    const map = new Map<string, CrumbleBlockState>();
    const inside = createPlayerAt(bridge.c0, bridge.r0);
    const now = run(0, 4, 'eclipse', map, inside);
    expect(now).toBeLessThan(1);
    expect(solid(map, 'eclipse')).toBe(false);
    expect(run(now, 0.1, 'eclipse', map)).toBe(1);
  });

  it('are the only way up to the ledge with the shard', () => {
    // From the bridge below it, which the bot reaches on both sides
    const from = { col: 42, row: 13, reality: 'eclipse' as const };
    const shard = '18,6';
    expect(exploreRoom(room, from, { maxStates: 60000 }).shards.has(shard)).toBe(true);
    expect(exploreRoom(room, from, { maxStates: 60000, noRuins: true }).shards.has(shard)).toBe(false);
  }, 60000);
});
