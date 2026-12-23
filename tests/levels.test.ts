import { describe, expect, it } from 'vitest';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign';
import {
  deserializeLevelFromJson,
  serializeLevelToJson,
  validateLevel,
} from '../src/levels/levelSchema';
import { analyzeLevelReachability } from '../src/levels/validator';

describe('SOLSTICE campaign levels & schema', () => {
  it('contains 13 handcrafted levels (including 3 scrolling worlds) with valid structure', () => {
    expect(CAMPAIGN_LEVELS.length).toBe(13);
    for (const lvl of CAMPAIGN_LEVELS) {
      const res = validateLevel(lvl);
      expect(res.valid, `${lvl.name}: ${res.errors.join(', ')}`).toBe(true);
      expect(res.spawnCount).toBe(1);
      expect(res.exitCount).toBeGreaterThanOrEqual(1);
      expect(res.shardCount).toBeGreaterThanOrEqual(1);
      expect(res.shardCount).toBeLessThanOrEqual(3);
    }
  });

  it.each(CAMPAIGN_LEVELS.map((l) => [l.name, l] as const))(
    '%s passes strict water containment and reachability checks',
    (name, lvl) => {
      const report = analyzeLevelReachability(lvl);
      expect(report.structuralValid, name).toBe(true);
      expect(report.waterContained, `${name} water: ${report.waterErrors.join('; ')}`).toBe(true);
      expect(report.hasReachableExit, `${name} exit unreachable`).toBe(true);
      expect(report.reachableShardCount, `${name} shards`).toBe(report.totalShardCount);
      if (report.hasRelic) {
        expect(report.relicReachable, `${name} audio relic unreachable`).toBe(true);
      }
    }
  );

  it('round-trips JSON serialization cleanly', () => {
    for (const lvl of CAMPAIGN_LEVELS) {
      const json = serializeLevelToJson(lvl);
      const { level, error } = deserializeLevelFromJson(json);
      expect(error).toBeNull();
      expect(level).not.toBeNull();
      expect(level!.name).toBe(lvl.name);
      expect(level!.startingReality).toBe(lvl.startingReality);
      expect(level!.tiles).toEqual(lvl.tiles);
    }
  });
});
