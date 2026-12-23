import {
  DERIVED_BOUNCE_APEX_TILES,
  DERIVED_FLAT_REACH_TILES,
  DERIVED_JUMP_APEX_TILES,
} from '../engine/constants';
import { isTileSolid } from '../engine/physics';
import type { LevelData, Reality } from '../engine/types';
import { validateLevel } from './levelSchema';

export interface ReachabilityReport {
  levelId: string;
  levelName: string;
  structuralValid: boolean;
  structuralErrors: string[];
  hasReachableExit: boolean;
  reachableShardCount: number;
  totalShardCount: number;
  hasRelic: boolean;
  relicReachable: boolean;
  waterContained: boolean;
  waterErrors: string[];
  maxFlatGapTilesUsed: number;
}

interface Node {
  col: number;
  row: number;
  reality: Reality;
}

/**
 * Strictly validates that EVERY WATER_ICE tile sits inside a real solid container/hole:
 * - Never floating in air (bottom neighbor must be UNIVERSAL_SOLID, WATER_ICE, or TIDE_JELLY)
 * - Never spilling out the left or right edge (left & right neighbors must be UNIVERSAL_SOLID, WATER_ICE, or TIDE_JELLY)
 * - Never has an empty air gap sandwiched inside a horizontal water basin!
 */
export function validateWaterContainment(level: LevelData): string[] {
  const errors: string[] = [];
  const isContainerOrWater = (c: number, r: number): boolean => {
    if (c < 0 || c >= level.cols || r < 0 || r >= level.rows) return true;
    const t = level.tiles[r][c];
    return t === 'UNIVERSAL_SOLID' || t === 'WATER_ICE' || t === 'TIDE_JELLY';
  };

  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      if (level.tiles[r][c] !== 'WATER_ICE') continue;
      if (!isContainerOrWater(c, r + 1)) {
        errors.push(`Water floating above air at (${c}, ${r})`);
      }
      if (!isContainerOrWater(c - 1, r)) {
        errors.push(`Water uncontained on left at (${c}, ${r})`);
      }
      if (!isContainerOrWater(c + 1, r)) {
        errors.push(`Water uncontained on right at (${c}, ${r})`);
      }
    }
  }
  return errors;
}

/**
 * Conservative tile-graph reachability sanity checker aligned with SOLSTICE physics:
 * - Walks left/right across solid & crumble tiles.
 * - Jumps up to 3 tiles high / 5 tiles horizontally (+ extra ~2.4 tiles for Air Dash / Dash Orb!).
 * - Uses opposite-reality spikes as upward bounce pads (up to 5 tiles high, 6 tiles horizontally).
 * - Wall-jumps upward inside alternating chimneys.
 * - Inside PHASE_LOCK_ZONE, cannot flip reality manually.
 */
export function analyzeLevelReachability(level: LevelData): ReachabilityReport {
  const structural = validateLevel(level);
  if (!structural.valid) {
    return {
      levelId: level.id,
      levelName: level.name,
      structuralValid: false,
      structuralErrors: structural.errors,
      hasReachableExit: false,
      reachableShardCount: 0,
      totalShardCount: structural.shardCount,
      hasRelic: false,
      relicReachable: true,
      waterContained: false,
      waterErrors: [],
      maxFlatGapTilesUsed: 0,
    };
  }
  const waterErrors = validateWaterContainment(level);

  let spawn = { col: 1, row: level.rows - 3 };
  const exitSet = new Set<string>();
  const shardSet = new Set<string>();
  const relicSet = new Set<string>();

  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      const t = level.tiles[r][c];
      if (t === 'SPAWN') spawn = { col: c, row: r };
      if (t === 'EXIT_PORTAL') exitSet.add(`${c},${r}`);
      if (t === 'AUDIO_RELIC') relicSet.add(`${c},${r}`);
      if (t === 'SHARD_SOLAR' || t === 'SHARD_ECLIPSE' || t === 'SHARD_UNIVERSAL') {
        shardSet.add(`${c},${r}`);
      }
    }
  }

  const maxJumpH = Math.floor(DERIVED_JUMP_APEX_TILES) + 1; // jump + air dash margin (~4 tiles)
  const maxFlatW = Math.floor(DERIVED_FLAT_REACH_TILES) + 1; // flat jump + air dash (~6 tiles)
  const maxBounceH = Math.floor(DERIVED_BOUNCE_APEX_TILES) + 1; // bounce + air dash (~6 tiles)

  const tileAt = (c: number, r: number) => {
    if (c < 0 || c >= level.cols || r < 0 || r >= level.rows) return 'UNIVERSAL_SOLID';
    return level.tiles[r][c];
  };

  const canOccupy = (c: number, r: number, reality: Reality) => {
    if (c < 0 || c >= level.cols || r < 0 || r >= level.rows) return false;
    return !isTileSolid(tileAt(c, r), reality);
  };

  const isBouncePad = (c: number, r: number, reality: Reality) => {
    const t = tileAt(c, r);
    return (
      (t === 'SOLAR_SPIKE' && reality === 'eclipse') ||
      (t === 'ECLIPSE_SPIKE' && reality === 'solar')
    );
  };

  const isHazard = (c: number, r: number, reality: Reality) => {
    const t = tileAt(c, r);
    return (
      (t === 'SOLAR_SPIKE' && reality === 'solar') ||
      (t === 'ECLIPSE_SPIKE' && reality === 'eclipse')
    );
  };

  const isWallAdjacent = (c: number, r: number, reality: Reality) => {
    return isTileSolid(tileAt(c - 1, r), reality) || isTileSolid(tileAt(c + 1, r), reality);
  };

  const visited = new Set<string>();
  const reachableShards = new Set<string>();
  let reachedExit = false;
  let reachedRelic = relicSet.size === 0;
  let maxGap = 0;

  const keyOf = (n: Node) => `${n.col},${n.row},${n.reality}`;
  const queue: Node[] = [{ col: spawn.col, row: spawn.row, reality: level.startingReality }];
  visited.add(keyOf(queue[0]));

  const enqueue = (c: number, r: number, reality: Reality, gapDist = 0) => {
    if (!canOccupy(c, r, reality)) return;
    if (isHazard(c, r, reality)) return;
    const k = `${c},${r},${reality}`;
    if (visited.has(k)) return;
    visited.add(k);
    if (gapDist > maxGap) maxGap = gapDist;
    if (exitSet.has(`${c},${r}`)) reachedExit = true;
    if (relicSet.has(`${c},${r}`)) reachedRelic = true;
    if (shardSet.has(`${c},${r}`)) reachableShards.add(`${c},${r}`);
    queue.push({ col: c, row: r, reality });
  };

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const { col, row, reality } = curr;
    const inLock = tileAt(col, row) === 'PHASE_LOCK_ZONE';

    if (exitSet.has(`${col},${row}`)) reachedExit = true;
    if (relicSet.has(`${col},${row}`)) reachedRelic = true;
    const shardTile = tileAt(col, row);
    if (
      shardTile === 'SHARD_UNIVERSAL' ||
      (shardTile === 'SHARD_SOLAR' && reality === 'solar') ||
      (shardTile === 'SHARD_ECLIPSE' && reality === 'eclipse')
    ) {
      reachableShards.add(`${col},${row}`);
    }

    if (!inLock) {
      const other: Reality = reality === 'solar' ? 'eclipse' : 'solar';
      enqueue(col, row, other);
    }

    const standing = isTileSolid(tileAt(col, row + 1), reality);
    const onBounce = isBouncePad(col, row, reality);
    const onOrb = tileAt(col, row) === 'DASH_ORB';
    const inWater = tileAt(col, row) === 'WATER_ICE' && reality === 'solar';
    const inUpdraft = tileAt(col, row) === 'THERMAL_UPDRAFT' && reality === 'solar';
    const nextToWall = isWallAdjacent(col, row, reality);

    enqueue(col - 1, row, reality);
    enqueue(col + 1, row, reality);

    if (inWater || inUpdraft) {
      // Swim / float upward gracefully through Oasis Water or Solar Thermal Updrafts
      enqueue(col, row - 1, reality);
      enqueue(col - 1, row - 1, reality);
      enqueue(col + 1, row - 1, reality);
    }

    if (!standing) {
      enqueue(col, row + 1, reality);
      enqueue(col - 1, row + 1, reality);
      enqueue(col + 1, row + 1, reality);
    }

    if (standing || onBounce || onOrb || nextToWall) {
      const vReach = onBounce ? maxBounceH : maxJumpH;
      const hReach = onBounce ? 7 : maxFlatW;
      for (let dy = 0; dy >= -vReach; dy--) {
        for (let dx = -hReach; dx <= hReach; dx++) {
          if (dx === 0 && dy === 0) continue;
          const dist = Math.hypot(dx, dy);
          if (dist > (onBounce ? 7.8 : 6.4)) continue;
          const nc = col + dx;
          const nr = row + dy;
          if (!canOccupy(nc, nr, reality)) continue;
          const gapEstimate = dy === 0 ? Math.max(0, Math.abs(dx) - 1) : 0;
          enqueue(nc, nr, reality, gapEstimate);
        }
      }
    }
  }

  return {
    levelId: level.id,
    levelName: level.name,
    structuralValid: true,
    structuralErrors: [],
    hasReachableExit: reachedExit,
    reachableShardCount: reachableShards.size,
    totalShardCount: shardSet.size,
    hasRelic: relicSet.size > 0,
    relicReachable: reachedRelic,
    waterContained: waterErrors.length === 0,
    waterErrors,
    maxFlatGapTilesUsed: maxGap,
  };
}
