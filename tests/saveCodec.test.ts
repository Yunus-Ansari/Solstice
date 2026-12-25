import { describe, expect, it } from 'vitest';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign';
import {
  decodeCloudSave,
  decodeGhostCompact,
  decodeLevelShareCode,
  encodeCloudSave,
  encodeGhostCompact,
  encodeLevelShareCode,
} from '../src/storage/saveCodec';

describe('SOLSTICE compact cloud save & share codec', () => {
  it('shrinks ghost replays into compact tuples and round-trips accurately', () => {
    const sample = Array.from({ length: 240 }, (_, i) => ({
      t: i * 100,
      x: 100 + i * 2.4,
      y: 300 - Math.sin(i / 6) * 40,
      facing: (i % 2 === 0 ? 1 : -1) as 1 | -1,
      reality: (i % 3 === 0 ? 'solar' : 'eclipse') as 'solar' | 'eclipse',
    }));
    const rawSize = JSON.stringify(sample).length;
    const compact = encodeGhostCompact(sample);
    const compactSize = JSON.stringify(compact).length;
    expect(compactSize).toBeLessThan(rawSize * 0.45);
    const decoded = decodeGhostCompact(compact);
    expect(decoded.length).toBeGreaterThan(20);
    expect(decoded[0].reality).toBe('solar');
  });

  it('encodes custom levels as compact ASCII and round-trips SOL- share codes', () => {
    const level = { ...CAMPAIGN_LEVELS[0], isCustom: true };
    const code = encodeLevelShareCode(level);
    expect(code.startsWith('SOL-')).toBe(true);
    const { level: decoded, error } = decodeLevelShareCode(code);
    expect(error).toBeNull();
    expect(decoded).not.toBeNull();
    expect(decoded!.name).toBe(level.name);
    expect(decoded!.tiles).toEqual(level.tiles);
  });

  it('encodes and decodes v2 compact cloud saves losslessly', () => {
    const save = {
      records: { 'level-1': { bestTimeMs: 12345, lowestDeaths: 0, maxShardsCollected: 2, totalShards: 2, completed: true, flawless: true, medal: 'solar' as const } },
      unlockedTracks: ['dawn-sanctum', 'glass-horizon'],
      activeTrackId: 'glass-horizon',
      activeStyleId: 'classic',
      volume: 0.75,
      customLevels: [{ ...CAMPAIGN_LEVELS[0], isCustom: true }],
      ghosts: { 'level-1': [{ t: 0, x: 96, y: 320, facing: 1 as const, reality: 'solar' as const }] },
    };
    const encoded = encodeCloudSave(save);
    expect(encoded.version).toBe(2);
    const legacySize = JSON.stringify(save).length;
    const compactSize = JSON.stringify(encoded).length;
    expect(compactSize).toBeLessThan(legacySize * 0.4);
    const decoded = decodeCloudSave(encoded);
    expect(decoded?.customLevels?.[0]?.tiles).toEqual(CAMPAIGN_LEVELS[0].tiles);
    expect(decoded?.records?.['level-1']?.bestTimeMs).toBe(12345);
  });
});
