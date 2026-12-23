import { describe, expect, it } from 'vitest';
import { SOUNDSCAPE_TRACKS } from '../src/audio/tracks';
import type { GeneratorDifficulty, GeneratorTheme } from '../src/engine/types';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign';
import { generateSmartLevel } from '../src/levels/generator';
import { analyzeLevelReachability } from '../src/levels/validator';
import { computeMedalTier } from '../src/storage/storage';

describe('Smart random level generator, soundscape relics & medals', () => {
  it('generates deterministic, solvable levels across all difficulties and themes', () => {
    const diffs: GeneratorDifficulty[] = ['gentle', 'balanced', 'trial'];
    const themes: GeneratorTheme[] = ['mixed', 'stepping', 'bounce', 'chimney', 'phaselock'];

    for (const difficulty of diffs) {
      for (const theme of themes) {
        const seed = `TEST-${difficulty[0].toUpperCase()}-${theme[0].toUpperCase()}`;
        const lvl = generateSmartLevel({ difficulty, theme, seed });
        const report = analyzeLevelReachability(lvl);
        expect(report.structuralValid, `${seed}: ${report.structuralErrors.join(', ')}`).toBe(true);
        expect(report.hasReachableExit, `${seed} exit unreachable`).toBe(true);
        expect(report.totalShardCount, `${seed} shards`).toBeGreaterThanOrEqual(1);
        expect(report.reachableShardCount, `${seed} unreachable shard`).toBe(report.totalShardCount);
      }
    }
  });

  it('reproduces the exact same level for the same seed', () => {
    const a = generateSmartLevel({ difficulty: 'balanced', theme: 'mixed', seed: 'SOL42X' });
    const b = generateSmartLevel({ difficulty: 'balanced', theme: 'mixed', seed: 'SOL42X' });
    expect(a.name).toBe(b.name);
    expect(a.startingReality).toBe(b.startingReality);
    expect(a.tiles).toEqual(b.tiles);
  });

  it('embeds collectible AUDIO_RELIC tiles matching all 7 collectible tracks', () => {
    expect(SOUNDSCAPE_TRACKS.length).toBe(8);
    const seenRelics = new Set<string>();

    for (const lvl of CAMPAIGN_LEVELS) {
      let relicCount = 0;
      for (const row of lvl.tiles) {
        for (const t of row) {
          if (t === 'AUDIO_RELIC') relicCount++;
        }
      }
      if (lvl.audioRelicId) {
        expect(seenRelics.has(lvl.audioRelicId), `${lvl.audioRelicId} duplicated`).toBe(false);
        seenRelics.add(lvl.audioRelicId);
        const track = SOUNDSCAPE_TRACKS.find((t) => t.id === lvl.audioRelicId);
        expect(track, `Track ${lvl.audioRelicId} missing`).toBeDefined();
        expect(relicCount, `${lvl.name} relic tile count`).toBe(1);
      } else {
        expect(relicCount, `${lvl.name} unexpected relic tile`).toBe(0);
      }
    }
    expect(seenRelics.size).toBe(7);
  });

  it('places an AUDIO_RELIC tile in generated levels when requested', () => {
    const lvl = generateSmartLevel({
      difficulty: 'balanced',
      theme: 'mixed',
      seed: 'RELIC9',
      audioRelicId: 'amber-rain',
    });
    let count = 0;
    for (const row of lvl.tiles) {
      for (const t of row) {
        if (t === 'AUDIO_RELIC') count++;
      }
    }
    expect(count).toBe(1);
    expect(lvl.audioRelicId).toBe('amber-rain');
  });

  it('generates solvable scrolling 54x17 random levels with strictly contained oasis pools', () => {
    const lvl = generateSmartLevel({
      difficulty: 'balanced',
      theme: 'mixed',
      size: 'scrolling',
      seed: 'SCROLL7',
    });
    expect(lvl.cols).toBe(54);
    expect(lvl.isScrolling).toBe(true);
    const report = analyzeLevelReachability(lvl);
    expect(report.structuralValid).toBe(true);
    expect(report.waterContained, report.waterErrors.join('; ')).toBe(true);
    expect(report.hasReachableExit).toBe(true);
  });

  it('computes medal tiers accurately', () => {
    expect(computeMedalTier(10000, 1, 2, 2, 12000)).toBe('solar'); // Under par + all shards
    expect(computeMedalTier(11000, 2, 1, 2, 12000)).toBe('eclipse'); // Under par
    expect(computeMedalTier(25000, 0, 0, 2, 12000)).toBe('eclipse'); // Flawless 0 deaths
    expect(computeMedalTier(25000, 3, 1, 2, 12000)).toBe('bronze'); // Standard clear
  });
});
