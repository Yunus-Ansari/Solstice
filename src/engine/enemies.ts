import { TILE_SIZE } from './constants';
import { getTileAt, isTileSolid } from './physics';
import type { EnemyProjectile, EnemyState, LevelData, PlayerState, Reality } from './types';

export const ENEMY_WIDTH = 20;
export const ENEMY_HEIGHT = 20;
const ENEMY_SPEED_SOLAR = 78;
const ENEMY_SPEED_ECLIPSE = 92;
const SEEKER_SPEED = 66;
const SEEKER_AGGRO_RANGE = 270;
const TURRET_INTERVAL = 2.35;
const ORB_SPEED = 148;
const JELLY_SPEED = 42;

/**
 * Extracts all 5 dual-reality enemy archetypes from a level grid:
 * - 'A' SOLAR_SENTINEL (Solar lethal / Eclipse ghost): horizontal drone patrol
 * - 'W' ECLIPSE_WRAITH (Eclipse lethal / Solar ghost): horizontal phantom patrol
 * - 'Q' SEEKER_WISP    (Solar lethal / Eclipse ghost): slowly drifts toward player, freezes on shift
 * - 'T' PRISM_TURRET   (Eclipse lethal / Solar ghost): fires slow telegraphed glowing orbs
 * - 'J' TIDE_JELLY     (Solar lethal / Eclipse ghost): vertical oasis jellyfish pulse
 */
export function createEnemiesFromLevel(level: LevelData): EnemyState[] {
  const enemies: EnemyState[] = [];
  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      const tile = level.tiles[r][c];
      let archetype: EnemyState['archetype'] | null = null;
      let kind: 'solar' | 'eclipse' = 'solar';
      let speed = ENEMY_SPEED_SOLAR;

      if (tile === 'SOLAR_SENTINEL') {
        archetype = 'sentinel';
        kind = 'solar';
        speed = ENEMY_SPEED_SOLAR;
      } else if (tile === 'ECLIPSE_WRAITH') {
        archetype = 'wraith';
        kind = 'eclipse';
        speed = ENEMY_SPEED_ECLIPSE;
      } else if (tile === 'SEEKER_WISP') {
        archetype = 'seeker';
        kind = 'solar';
        speed = SEEKER_SPEED;
      } else if (tile === 'PRISM_TURRET') {
        archetype = 'turret';
        kind = 'eclipse';
        speed = 0;
      } else if (tile === 'TIDE_JELLY') {
        archetype = 'jelly';
        kind = 'solar';
        speed = JELLY_SPEED;
      }

      if (!archetype) continue;

      const x = c * TILE_SIZE + (TILE_SIZE - ENEMY_WIDTH) / 2;
      const y = r * TILE_SIZE + (TILE_SIZE - ENEMY_HEIGHT) / 2;
      const dir: 1 | -1 = (c + r) % 2 === 0 ? 1 : -1;
      enemies.push({
        id: `${c},${r}`,
        archetype,
        kind,
        spawnX: x,
        spawnY: y,
        x,
        y,
        w: ENEMY_WIDTH,
        h: ENEMY_HEIGHT,
        vx: archetype === 'turret' || archetype === 'jelly' ? 0 : dir * speed,
        vy: 0,
        dir,
        speed,
        phaseOffset: (c * 1.1 + r * 0.7) % (Math.PI * 2),
        fireTimer: 1.0 + ((c * 0.4) % 1.2),
        dodgedThisPass: false,
      });
    }
  }
  return enemies;
}

export function resetEnemies(enemies: EnemyState[]): void {
  for (const e of enemies) {
    e.x = e.spawnX;
    e.y = e.spawnY;
    e.vx = e.archetype === 'turret' || e.archetype === 'jelly' ? 0 : e.dir * e.speed;
    e.vy = 0;
    e.fireTimer = 1.1;
    e.dodgedThisPass = false;
  }
}

export function isEnemyActive(enemy: EnemyState, reality: Reality): boolean {
  return enemy.kind === reality;
}

/** Somebody the enemies can see, and the reality that person is in */
export interface Prey {
  player: PlayerState;
  reality: Reality;
}

export interface EnemyStep {
  hitPlayer: boolean;
  /** Who was hit */
  hit: PlayerState[];
  phaseDodges: Array<{ x: number; y: number }>;
  firedTurret: boolean;
}

export function stepEnemies(
  enemies: EnemyState[],
  projectiles: EnemyProjectile[],
  level: LevelData,
  player: PlayerState,
  reality: Reality,
  dt: number
): EnemyStep {
  return stepEnemiesFor(enemies, projectiles, level, [{ player, reality }], dt);
}

const nearest = (e: EnemyState, prey: readonly Prey[]): PlayerState | null => {
  let best: PlayerState | null = null;
  let least = Infinity;
  for (const { player: p } of prey) {
    const d = Math.hypot(p.x + p.w / 2 - (e.x + e.w / 2), p.y + p.h / 2 - (e.y + e.h / 2));
    if (d < least) {
      least = d;
      best = p;
    }
  }
  return best;
};

/** One step for every enemy. Two players may be in different realities: an enemy is awake for either */
export function stepEnemiesFor(
  enemies: EnemyState[],
  projectiles: EnemyProjectile[],
  level: LevelData,
  prey: readonly Prey[],
  dt: number
): EnemyStep {
  const hit = new Set<PlayerState>();
  const phaseDodges: Array<{ x: number; y: number }> = [];
  let firedTurret = false;

  for (const e of enemies) {
    const sees = prey.filter((p) => isEnemyActive(e, p.reality));
    const active = sees.length > 0;
    const target = nearest(e, active ? sees : prey);
    const pcx = target ? target.x + target.w / 2 : e.x + e.w / 2;
    const pcy = target ? target.y + target.h / 2 : e.y + e.h / 2;

    if (e.archetype === 'sentinel' || e.archetype === 'wraith') {
      const speedFactor = active ? 1 : 0.45;
      const nextX = e.x + e.dir * e.speed * speedFactor * dt;
      const probeX = e.dir > 0 ? nextX + e.w + 2 : nextX - 2;
      const probeCol = Math.floor(probeX / TILE_SIZE);
      const midRow = Math.floor((e.y + e.h / 2) / TILE_SIZE);
      const wallAhead = isTileSolid(getTileAt(level, probeCol, midRow), e.kind);
      const distFromSpawn = nextX - e.spawnX;
      if (wallAhead || Math.abs(distFromSpawn) > 135) {
        e.dir = e.dir === 1 ? -1 : 1;
        e.vx = e.dir * e.speed;
      } else {
        e.x = nextX;
        e.vx = e.dir * e.speed * speedFactor;
      }
    } else if (e.archetype === 'seeker') {
      // Gently chases player when active in Solar; freezes cleanly in Eclipse!
      if (active) {
        const dx = pcx - (e.x + e.w / 2);
        const dy = pcy - (e.y + e.h / 2);
        const dist = Math.hypot(dx, dy);
        if (dist < SEEKER_AGGRO_RANGE && dist > 6) {
          e.vx = (dx / dist) * e.speed;
          e.vy = (dy / dist) * e.speed;
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.dir = dx >= 0 ? 1 : -1;
        } else {
          // Drift softly back toward spawn anchor
          const sx = e.spawnX - e.x;
          const sy = e.spawnY - e.y;
          const sd = Math.hypot(sx, sy);
          if (sd > 4) {
            e.x += (sx / sd) * e.speed * 0.45 * dt;
            e.y += (sy / sd) * e.speed * 0.45 * dt;
          }
        }
      }
    } else if (e.archetype === 'turret') {
      // Track player horizontal facing & fire slow telegraphed orbs in Eclipse
      e.dir = pcx >= e.x + e.w / 2 ? 1 : -1;
      if (active) {
        const dist = Math.hypot(pcx - (e.x + e.w / 2), pcy - (e.y + e.h / 2));
        if (dist < 460) {
          e.fireTimer -= dt;
          if (e.fireTimer <= 0) {
            e.fireTimer = TURRET_INTERVAL;
            projectiles.push({
              x: e.x + e.w / 2 + e.dir * 10,
              y: e.y + e.h / 2,
              vx: e.dir * ORB_SPEED,
              vy: 0,
              radius: 5.5,
              kind: 'eclipse',
              life: 0,
              maxLife: 3.6,
            });
            firedTurret = true;
          }
        }
      }
    } else if (e.archetype === 'jelly') {
      // Graceful vertical water/oasis pulse
      const spd = active ? e.speed : e.speed * 0.35;
      const amp = 52;
      const nextY = e.y + e.dir * spd * dt;
      const probeRow = Math.floor((nextY + (e.dir > 0 ? e.h : 0)) / TILE_SIZE);
      const midCol = Math.floor((e.x + e.w / 2) / TILE_SIZE);
      const hitWall = isTileSolid(getTileAt(level, midCol, probeRow), e.kind);
      if (hitWall || Math.abs(nextY - e.spawnY) > amp) {
        e.dir = e.dir === 1 ? -1 : 1;
      } else {
        e.y = nextY;
      }
    }

    // Forgiving overlap check against everyone (slightly inset hitbox)
    let passing = false;
    for (const { player, reality } of prey) {
      const overlaps =
        player.x + 2 < e.x + e.w - 1 &&
        player.x + player.w - 2 > e.x + 1 &&
        player.y + 2 < e.y + e.h - 1 &&
        player.y + player.h - 2 > e.y + 1;
      if (!overlaps) continue;
      if (isEnemyActive(e, reality)) {
        hit.add(player);
        continue;
      }
      passing = true;
      if (!e.dodgedThisPass) {
        e.dodgedThisPass = true;
        phaseDodges.push({ x: e.x + e.w / 2, y: e.y + e.h / 2 });
      }
    }
    if (!passing) e.dodgedThisPass = false;
  }

  // Step Prism Turret orbs (active in Eclipse, safely ghosted in Solar!)
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const col = Math.floor(p.x / TILE_SIZE);
    const row = Math.floor(p.y / TILE_SIZE);
    if (p.life >= p.maxLife || isTileSolid(getTileAt(level, col, row), p.kind)) {
      const last = projectiles.length - 1;
      if (i !== last) projectiles[i] = projectiles[last];
      projectiles.pop();
      continue;
    }

    const struck = prey.find(({ player, reality }) => {
      const pcx = player.x + player.w / 2;
      const pcy = player.y + player.h / 2;
      return (
        p.kind === reality &&
        pcx > p.x - p.radius - 7 &&
        pcx < p.x + p.radius + 7 &&
        pcy > p.y - p.radius - 10 &&
        pcy < p.y + p.radius + 10
      );
    });
    if (struck) {
      hit.add(struck.player);
      const last = projectiles.length - 1;
      if (i !== last) projectiles[i] = projectiles[last];
      projectiles.pop();
    }
  }

  return { hitPlayer: hit.size > 0, hit: [...hit], phaseDodges, firedTurret };
}
