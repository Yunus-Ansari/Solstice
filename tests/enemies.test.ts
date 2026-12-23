import { describe, expect, it } from 'vitest';
import { FIXED_DT, TILE_SIZE } from '../src/engine/constants';
import {
  createEnemiesFromLevel,
  isEnemyActive,
  resetEnemies,
  stepEnemies,
} from '../src/engine/enemies';
import { createPlayerAt, isTileIce, isTileSolid, isTileUpdraft, isTileWater } from '../src/engine/physics';
import type { EnemyProjectile } from '../src/engine/types';
import { CAMPAIGN_LEVELS } from '../src/levels/campaign';
import {
  deserializeLevelFromJson,
  parseAsciiLevel,
  serializeLevelToJson,
} from '../src/levels/levelSchema';

function makeEnemyTestLevel() {
  const rows = Array.from({ length: 17 }, (_, r) => {
    if (r === 0 || r === 16) return '#'.repeat(30);
    if (r === 13) return '#..P...A......W...Q..T..J..X.#';
    if (r === 15) return '#'.repeat(30);
    return '#' + '.'.repeat(28) + '#';
  });
  return parseAsciiLevel('enemy-test', 'Enemy Test', 'solar', rows);
}

describe('Dual-reality enemies, Oasis Water/Ice & Thermal Updrafts', () => {
  it('supports Oasis Water in Solar <-> Glacial Solid Ice in Eclipse & Solar Updrafts', () => {
    expect(isTileWater('WATER_ICE', 'solar')).toBe(true);
    expect(isTileIce('WATER_ICE', 'solar')).toBe(false);
    expect(isTileSolid('WATER_ICE', 'solar')).toBe(false);

    expect(isTileWater('WATER_ICE', 'eclipse')).toBe(false);
    expect(isTileIce('WATER_ICE', 'eclipse')).toBe(true);
    expect(isTileSolid('WATER_ICE', 'eclipse')).toBe(true);

    expect(isTileUpdraft('THERMAL_UPDRAFT', 'solar')).toBe(true);
    expect(isTileUpdraft('THERMAL_UPDRAFT', 'eclipse')).toBe(false);
  });

  it('activates all 5 enemy archetypes only in matching reality and allows safe phasing', () => {
    const level = makeEnemyTestLevel();
    const enemies = createEnemiesFromLevel(level);
    expect(enemies.length).toBe(5);

    const solarSentinel = enemies.find((e) => e.archetype === 'sentinel')!;
    const eclipseWraith = enemies.find((e) => e.archetype === 'wraith')!;
    const seeker = enemies.find((e) => e.archetype === 'seeker')!;
    const turret = enemies.find((e) => e.archetype === 'turret')!;
    const jelly = enemies.find((e) => e.archetype === 'jelly')!;

    expect(isEnemyActive(solarSentinel, 'solar')).toBe(true);
    expect(isEnemyActive(solarSentinel, 'eclipse')).toBe(false);
    expect(isEnemyActive(eclipseWraith, 'eclipse')).toBe(true);
    expect(isEnemyActive(seeker, 'solar')).toBe(true);
    expect(isEnemyActive(turret, 'eclipse')).toBe(true);
    expect(isEnemyActive(jelly, 'solar')).toBe(true);

    const projectiles: EnemyProjectile[] = [];
    const player = createPlayerAt(3, 13);
    player.x = solarSentinel.x;
    player.y = solarSentinel.y;
    expect(stepEnemies([solarSentinel], projectiles, level, player, 'solar', FIXED_DT).hitPlayer).toBe(true);

    resetEnemies([solarSentinel]);
    player.x = solarSentinel.x;
    player.y = solarSentinel.y;
    const dodge = stepEnemies([solarSentinel], projectiles, level, player, 'eclipse', FIXED_DT);
    expect(dodge.hitPlayer).toBe(false);
    expect(dodge.phaseDodges.length).toBe(1);

    // Prism Turret fires orb in Eclipse after timer expires
    turret.fireTimer = 0.01;
    player.x = turret.x - 120;
    const fireRes = stepEnemies([turret], projectiles, level, player, 'eclipse', FIXED_DT);
    expect(fireRes.firedTurret).toBe(true);
    expect(projectiles.length).toBe(1);
  });

  it('reverses patrol cleanly when approaching walls', () => {
    const rows = Array.from({ length: 17 }, (_, r) => {
      if (r === 0 || r === 16) return '#'.repeat(30);
      if (r === 13) return '#..#..A..#' + '.'.repeat(19) + '#';
      if (r === 15) return '#'.repeat(30);
      return '#' + '.'.repeat(28) + '#';
    });
    const level = parseAsciiLevel('wall-patrol', 'Wall Patrol', 'solar', rows);
    const enemies = createEnemiesFromLevel(level);
    const e = enemies[0];
    let reversals = 0;
    let prevDir = e.dir;
    const player = createPlayerAt(18, 13);
    for (let i = 0; i < 90; i++) {
      stepEnemies(enemies, [], level, player, 'solar', FIXED_DT);
      if (e.dir !== prevDir) {
        reversals++;
        prevDir = e.dir;
      }
    }
    expect(reversals).toBeGreaterThanOrEqual(1);
    expect(e.x).toBeGreaterThanOrEqual(4 * TILE_SIZE);
    expect(e.x + e.w).toBeLessThanOrEqual(9 * TILE_SIZE);
  });

  it('populates enemies across campaign levels and round-trips JSON cleanly', () => {
    let totalCampaignEnemies = 0;
    for (const lvl of CAMPAIGN_LEVELS) {
      totalCampaignEnemies += createEnemiesFromLevel(lvl).length;
    }
    expect(totalCampaignEnemies).toBeGreaterThanOrEqual(15);

    const sample = makeEnemyTestLevel();
    const { level: parsed, error } = deserializeLevelFromJson(serializeLevelToJson(sample));
    expect(error).toBeNull();
    expect(createEnemiesFromLevel(parsed!).length).toBe(5);
  });
});
