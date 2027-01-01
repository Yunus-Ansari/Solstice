import { describe, expect, it } from 'vitest';
import { createWorldProgress, mergeWorldProgress } from '../src/engine/world';
import { SOLSTICE_WORLD as W } from '../src/levels/worldRooms';
import { mergeSaves } from '../src/storage/cloudSync';
import { decodeCloudSave, encodeCloudSave } from '../src/storage/saveCodec';
import type { FullLocalSave } from '../src/storage/storage';

const shard = (() => {
  for (const [id, room] of Object.entries(W.rooms)) {
    for (let r = 0; r < room.rows; r++) {
      const c = room.tiles[r].findIndex((t) => t.startsWith('SHARD_'));
      if (c >= 0) return `${id}:${c},${r}`;
    }
  }
  throw new Error('no shard');
})();
const save = (world: FullLocalSave['world']): FullLocalSave => ({
  records: {}, unlockedTracks: ['dawn-sanctum'], activeTrackId: 'dawn-sanctum', activeStyleId: 'classic',
  volume: 0.8, customLevels: [], ghosts: {}, world,
});

describe('Explore in the cloud save', () => {
  it('survives the trip to the cloud and back', () => {
    const world = { ...createWorldProgress(W), shards: [shard], visited: Object.keys(W.rooms), timeMs: 5000 };
    const back = decodeCloudSave(JSON.parse(JSON.stringify(encodeCloudSave(save(world)))));
    expect(back?.world?.shards).toEqual([shard]);
    expect(back?.world?.visited).toHaveLength(Object.keys(W.rooms).length);
  });

  it('reads saves from before Explore joined, and never loses what is on the device', () => {
    const old = encodeCloudSave(save(null));
    expect('world' in old).toBe(false);
    const world = { ...createWorldProgress(W), shards: [shard] };
    expect(mergeSaves(save(world), decodeCloudSave(old)).world?.shards).toEqual([shard]);
  });

  it('keeps what was found on both devices, and the place played longest', () => {
    const a = { ...createWorldProgress(W), shards: ['x'], visited: ['first-light'], timeMs: 10, hearts: 1 };
    const b = { ...createWorldProgress(W), shards: ['y'], visited: ['old-well'], timeMs: 20, hearts: 3 };
    const m = mergeWorldProgress(a, b)!;
    expect(m.shards.sort()).toEqual(['x', 'y']);
    expect(m.visited.sort()).toEqual(['first-light', 'old-well']);
    expect(m.hearts).toBe(3);
  });

  it('does not bring an old run back after starting over', () => {
    const old = { ...createWorldProgress(W), shards: ['x'], timeMs: 99999 };
    const again = { ...createWorldProgress(W), restartedAt: 1000 };
    expect(mergeWorldProgress(old, again)).toBe(again);
    expect(mergeWorldProgress(again, old)).toBe(again);
  });
});
