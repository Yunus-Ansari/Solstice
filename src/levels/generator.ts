import { GRID_COLS, GRID_ROWS } from '../engine/constants';
import type {
  GeneratorDifficulty,
  GeneratorTheme,
  LevelData,
  Reality,
  TileType,
} from '../engine/types';
import { createEmptyGrid } from './levelSchema';
import { analyzeLevelReachability } from './validator';

export interface GeneratorOptions {
  difficulty?: GeneratorDifficulty;
  theme?: GeneratorTheme;
  seed?: string;
  /** 'compact' = 30x17 single-screen, 'scrolling' = 54x17 adventure with Checkpoint & Oasis pools! */
  size?: 'compact' | 'scrolling';
  /** Optional collectible soundscape relic ID to embed mid-level */
  audioRelicId?: string;
}

const ADJECTIVES = [
  'Amber', 'Gilded', 'Hollow', 'Quiet', 'Azure',
  'Twilight', 'Sunken', 'Prism', 'Silent', 'Veiled',
  'Dusk', 'Solar', 'Lunar', 'Velvet', 'Shifting',
];

const NOUNS = [
  'Sanctum', 'Spire', 'Crossing', 'Vault', 'Bridge',
  'Echo', 'Archway', 'Passage', 'Citadel', 'Terrace',
  'Pavilion', 'Threshold', 'Gallery', 'Descent', 'Ascent',
];

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedNum: number): () => number {
  let a = seedNum >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateSeedString(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

/**
 * Deterministic UTC daily seed (100% client-side, 0 DB storage).
 */
export function getDailySeed(date = new Date()): string {
  const iso = date.toISOString().slice(0, 10);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let h = hashSeed(`SOLSTICE-DAILY-${iso}`);
  let out = 'D';
  for (let i = 0; i < 5; i++) {
    out += chars[h % chars.length];
    h = Math.abs(Math.floor(h / chars.length) ^ (h >>> 3));
  }
  return out;
}

function intBetween(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick<T>(rng: () => number, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

/**
 * Smart solvable-by-construction procedural level generator.
 * Builds a left-to-right chain of physics-verified dual-reality platforms,
 * bounce vaults, phase-lock segments, and wall steps, then verifies full
 * reachability with `analyzeLevelReachability()` (retrying with deterministic salt).
 */
export function generateSmartLevel(options?: GeneratorOptions): LevelData {
  const difficulty: GeneratorDifficulty = options?.difficulty ?? 'balanced';
  const theme: GeneratorTheme = options?.theme ?? 'mixed';
  const size = options?.size ?? 'compact';
  const baseSeed = options?.seed?.trim() ? options.seed.trim().toUpperCase() : generateSeedString();

  for (let attempt = 0; attempt < 24; attempt++) {
    const rng = createRng(hashSeed(`${baseSeed}#${attempt}`));
    const level = buildCandidateLevel(rng, baseSeed, difficulty, theme, size, options?.audioRelicId);
    const report = analyzeLevelReachability(level);
    if (
      report.structuralValid &&
      report.hasReachableExit &&
      report.totalShardCount >= 1 &&
      report.reachableShardCount === report.totalShardCount
    ) {
      return level;
    }
  }

  // Guaranteed safe fallback layout using the same seed aesthetic
  const fallbackRng = createRng(hashSeed(baseSeed));
  return buildGuaranteedFallback(fallbackRng, baseSeed, difficulty, theme, options?.audioRelicId);
}

function setTile(grid: TileType[][], col: number, row: number, tile: TileType): void {
  const rows = grid.length;
  const cols = grid[0]?.length ?? GRID_COLS;
  if (col >= 1 && col < cols - 1 && row >= 1 && row < rows - 1) {
    grid[row][col] = tile;
  }
}

function fillRect(
  grid: TileType[][],
  c1: number,
  r1: number,
  c2: number,
  r2: number,
  tile: TileType
): void {
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      setTile(grid, c, r, tile);
    }
  }
}

function buildCandidateLevel(
  rng: () => number,
  seed: string,
  difficulty: GeneratorDifficulty,
  theme: GeneratorTheme,
  size: 'compact' | 'scrolling',
  audioRelicId?: string
): LevelData {
  const cols = size === 'scrolling' ? 54 : GRID_COLS;
  const rows = GRID_ROWS;
  const grid = createEmptyGrid(true, cols, rows);
  const startingReality: Reality = rng() > 0.5 ? 'solar' : 'eclipse';
  const name = `${pick(rng, ADJECTIVES)} ${pick(rng, NOUNS)}`;

  const maxGap = difficulty === 'gentle' ? 2 : difficulty === 'balanced' ? 3 : 4;
  const minWidth = difficulty === 'gentle' ? 3 : 2;
  const shardTarget = size === 'scrolling' ? 3 : difficulty === 'gentle' ? 1 : difficulty === 'balanced' ? 2 : 3;
  const stopCol = cols - 8;
  const exitMaxCol = cols - 3;

  let curCol = 1;
  let curRow = intBetween(rng, 12, 14);
  const startEndCol = 4;
  fillRect(grid, 1, curRow, startEndCol, 15, 'UNIVERSAL_SOLID');
  setTile(grid, 2, curRow - 1, 'SPAWN');
  curCol = startEndCol;

  let activeReality: Reality = startingReality;
  let checkpointPlaced = false;
  const shardCandidates: Array<{ col: number; row: number; tile: TileType }> = [];
  const relicCandidates: Array<{ col: number; row: number }> = [];

  let safetyCounter = 0;
  while (curCol < stopCol && safetyCounter < 28) {
    safetyCounter++;
    const remaining = cols - 6 - curCol;
    if (remaining < 4) break;

    // Place a friendly Checkpoint Lantern mid-way in sprawling scrolling levels!
    if (size === 'scrolling' && !checkpointPlaced && curCol >= Math.floor(cols * 0.45)) {
      const kCol = curCol + 2;
      fillRect(grid, kCol - 1, curRow, kCol + 1, 15, 'UNIVERSAL_SOLID');
      setTile(grid, kCol, curRow - 1, 'CHECKPOINT');
      checkpointPlaced = true;
      curCol = kCol + 1;
      continue;
    }

    const chosenMode = pickSegmentMode(rng, theme, difficulty, remaining, curRow);

    if (size === 'scrolling' && rng() < 0.28 && remaining >= 10 && curRow >= 10) {
      // Strictly contained Oasis Water (Solar) <-> Frozen Glacial Ice (Eclipse) cistern with Tide Jelly!
      const wallLeft = curCol + 1;
      const poolStart = wallLeft + 1;
      const poolEnd = Math.min(cols - 8, poolStart + intBetween(rng, 4, 6));
      const wallRight = poolEnd + 1;
      const basinBottom = Math.min(14, curRow + 2);
      // Solid outer retaining walls on BOTH left & right + floor underneath (ZERO floating water!)
      fillRect(grid, wallLeft, curRow, wallLeft, 15, 'UNIVERSAL_SOLID');
      fillRect(grid, wallRight, curRow, wallRight, 15, 'UNIVERSAL_SOLID');
      fillRect(grid, poolStart, basinBottom + 1, poolEnd, 15, 'UNIVERSAL_SOLID');
      fillRect(grid, poolStart, curRow, poolEnd, basinBottom, 'WATER_ICE');
      const midP = Math.floor((poolStart + poolEnd) / 2);
      setTile(grid, midP, Math.min(basinBottom, curRow + 1), 'TIDE_JELLY');
      shardCandidates.push({ col: midP, row: Math.max(4, curRow - 2), tile: 'SHARD_SOLAR' });
      relicCandidates.push({ col: midP, row: Math.max(3, curRow - 4) });
      curCol = wallRight;
      continue;
    }

    if (chosenMode === 'bounce' && curRow >= 9) {
      // Bounce pad vault: launch up 3–5 tiles cleanly!
      const gap = Math.min(remaining - 4, intBetween(rng, 1, Math.min(2, maxGap)));
      const padStart = curCol + gap + 1;
      const padRow = Math.min(14, curRow + intBetween(rng, 0, 1));
      const spikeReality: Reality = rng() > 0.5 ? 'solar' : 'eclipse';
      const spikeTile: TileType = spikeReality === 'solar' ? 'SOLAR_SPIKE' : 'ECLIPSE_SPIKE';
      const landReality: Reality = spikeReality === 'solar' ? 'eclipse' : 'solar';

      fillRect(grid, padStart, padRow + 1, padStart + 1, 15, 'UNIVERSAL_SOLID');
      setTile(grid, padStart, padRow, spikeTile);
      setTile(grid, padStart + 1, padRow, spikeTile);

      const arcRow = Math.max(3, padRow - 3);
      shardCandidates.push({
        col: padStart + 1,
        row: arcRow,
        tile: landReality === 'solar' ? 'SHARD_SOLAR' : 'SHARD_ECLIPSE',
      });
      relicCandidates.push({ col: padStart + 2, row: Math.max(3, padRow - 4) });

      const rise = intBetween(rng, 3, Math.min(4, padRow - 5));
      const landRow = Math.max(6, padRow - rise);
      const landStart = Math.min(cols - 7, padStart + intBetween(rng, 3, 4));
      const landWidth = Math.min(cols - 5 - landStart, intBetween(rng, minWidth, 4));
      const blockTile: TileType =
        rng() > 0.25 ? (landReality === 'solar' ? 'SOLAR_SOLID' : 'ECLIPSE_SOLID') : 'UNIVERSAL_SOLID';

      fillRect(grid, landStart, landRow, landStart + Math.max(1, landWidth - 1), landRow, blockTile);
      if (blockTile === 'UNIVERSAL_SOLID' && landRow < 14 && rng() > 0.45) {
        fillRect(grid, landStart, landRow + 1, landStart + Math.max(1, landWidth - 1), 15, 'UNIVERSAL_SOLID');
      }

      curCol = landStart + Math.max(1, landWidth - 1);
      curRow = landRow;
      activeReality = landReality;
    } else if (chosenMode === 'chimney' && remaining >= 6) {
      const wallCol = curCol + 2;
      const topRow = Math.max(5, curRow - intBetween(rng, 2, 4));
      const wallType: TileType = activeReality === 'solar' ? 'ECLIPSE_SOLID' : 'SOLAR_SOLID';
      const stepLedgeCol = Math.min(cols - 7, wallCol + 3);

      fillRect(grid, wallCol, curRow + 1, stepLedgeCol, 15, 'UNIVERSAL_SOLID');
      const midRow = Math.round((curRow + topRow) / 2);
      setTile(grid, wallCol, midRow, wallType);
      setTile(grid, wallCol, midRow + 1, wallType);
      fillRect(grid, stepLedgeCol, topRow, Math.min(cols - 6, stepLedgeCol + 2), topRow, 'UNIVERSAL_SOLID');

      shardCandidates.push({
        col: wallCol + 1,
        row: Math.max(3, topRow - 1),
        tile: 'SHARD_UNIVERSAL',
      });
      relicCandidates.push({ col: wallCol + 2, row: Math.max(3, midRow - 1) });

      curCol = Math.min(cols - 6, stepLedgeCol + 2);
      curRow = topRow;
      activeReality = activeReality === 'solar' ? 'eclipse' : 'solar';
    } else if (chosenMode === 'phaselock' && remaining >= 6) {
      const lockStart = curCol + 1;
      const lockLen = Math.min(remaining - 2, intBetween(rng, 4, 6));
      const lockEnd = lockStart + lockLen - 1;
      const commitReality: Reality = rng() > 0.5 ? 'solar' : 'eclipse';
      const floorTile: TileType = commitReality === 'solar' ? 'SOLAR_SOLID' : 'ECLIPSE_SOLID';

      fillRect(grid, lockStart, Math.max(3, curRow - 3), lockEnd, curRow, 'PHASE_LOCK_ZONE');
      fillRect(grid, lockStart, curRow, lockEnd, curRow, floorTile);
      if (curRow - 4 >= 2) {
        fillRect(grid, lockStart, curRow - 4, lockEnd, curRow - 4, 'UNIVERSAL_SOLID');
      }

      const midCol = Math.floor((lockStart + lockEnd) / 2);
      shardCandidates.push({
        col: midCol,
        row: Math.max(2, curRow - 2),
        tile: commitReality === 'solar' ? 'SHARD_SOLAR' : 'SHARD_ECLIPSE',
      });
      relicCandidates.push({ col: midCol + 1, row: Math.max(2, curRow - 2) });

      curCol = lockEnd;
      activeReality = commitReality;
    } else {
      const gap = Math.min(remaining - 3, intBetween(rng, 2, maxGap));
      const nextStart = curCol + gap + 1;
      const width = Math.min(cols - 5 - nextStart, intBetween(rng, minWidth, 4));
      if (width < 2 || nextStart >= cols - 5) break;

      const deltaR =
        curRow <= 6
          ? intBetween(rng, 0, 2)
          : curRow >= 13
          ? intBetween(rng, -2, 0)
          : intBetween(rng, -2, 1);
      const nextRow = Math.max(6, Math.min(14, curRow + deltaR));

      activeReality =
        difficulty === 'gentle' && rng() < 0.35
          ? activeReality
          : activeReality === 'solar'
          ? 'eclipse'
          : 'solar';

      const tileRoll = rng();
      const tile: TileType =
        tileRoll < 0.14
          ? 'UNIVERSAL_SOLID'
          : tileRoll < 0.28 && difficulty !== 'gentle'
          ? 'CRUMBLE_BLOCK'
          : activeReality === 'solar'
          ? 'SOLAR_SOLID'
          : 'ECLIPSE_SOLID';

      const nextEnd = nextStart + width - 1;
      fillRect(grid, nextStart, nextRow, nextEnd, nextRow, tile);
      if (gap >= 3 && rng() < 0.55) {
        setTile(grid, curCol + Math.ceil(gap / 2), Math.max(4, curRow - 2), 'DASH_ORB');
      }
      if (nextRow < 14 && tile !== 'CRUMBLE_BLOCK' && rng() > 0.35) {
        const subTile: TileType = rng() > 0.5 ? tile : 'UNIVERSAL_SOLID';
        fillRect(grid, nextStart, nextRow + 1, nextEnd, Math.min(15, nextRow + 2), subTile);
      }

      const mid = Math.floor((nextStart + nextEnd) / 2);
      if (nextRow >= 5) {
        shardCandidates.push({
          col: mid,
          row: Math.max(3, nextRow - intBetween(rng, 2, 3)),
          tile:
            tile === 'SOLAR_SOLID'
              ? 'SHARD_SOLAR'
              : tile === 'ECLIPSE_SOLID'
              ? 'SHARD_ECLIPSE'
              : 'SHARD_UNIVERSAL',
        });
        relicCandidates.push({ col: mid, row: Math.max(2, nextRow - 4) });
      }

      curCol = nextEnd;
      curRow = nextRow;

      if (difficulty !== 'gentle' && mid >= 8 && mid <= cols - 8 && nextRow >= 5 && rng() < (difficulty === 'trial' ? 0.55 : 0.35)) {
        const enemyTypes: TileType[] = ['SOLAR_SENTINEL', 'ECLIPSE_WRAITH', 'SEEKER_WISP'];
        const enemyTile = pick(rng, enemyTypes);
        if (grid[nextRow - 2]?.[mid] === 'EMPTY') {
          setTile(grid, mid, nextRow - 2, enemyTile);
        }
      }
    }
  }

  // Exit plateau comfortably reachable
  const exitStart = Math.max(curCol + 2, Math.min(cols - 5, curCol + 2));
  const exitRow = Math.max(5, Math.min(13, curRow + (curRow <= 6 ? 1 : curRow >= 13 ? -1 : 0)));
  fillRect(grid, exitStart, exitRow, cols - 2, 15, 'UNIVERSAL_SOLID');
  setTile(grid, exitMaxCol, exitRow - 1, 'EXIT_PORTAL');

  const shuffledShards = [...shardCandidates].sort(() => rng() - 0.5);
  let placedShards = 0;
  for (const s of shuffledShards) {
    if (placedShards >= shardTarget) break;
    if (grid[s.row]?.[s.col] === 'EMPTY') {
      setTile(grid, s.col, s.row, s.tile);
      placedShards++;
    }
  }
  if (placedShards === 0) {
    const sc = Math.min(cols - 4, Math.max(5, Math.floor((4 + exitStart) / 2)));
    for (let r = 4; r < 14; r++) {
      if (grid[r][sc] === 'EMPTY') {
        setTile(grid, sc, r, 'SHARD_UNIVERSAL');
        placedShards++;
        break;
      }
    }
  }

  if (audioRelicId) {
    const highRelics = relicCandidates
      .filter((p) => p.col >= 8 && p.col <= cols - 8 && p.row <= 9 && grid[p.row]?.[p.col] === 'EMPTY')
      .sort((a, b) => a.row - b.row);
    const chosenRelic = highRelics.length > 0 ? highRelics[0] : null;
    if (chosenRelic) {
      setTile(grid, chosenRelic.col, chosenRelic.row, 'AUDIO_RELIC');
      if (chosenRelic.row <= 6 && grid[chosenRelic.row + 2]?.[chosenRelic.col - 1] === 'EMPTY') {
        setTile(grid, chosenRelic.col - 1, chosenRelic.row + 2, 'DASH_ORB');
      }
    } else {
      for (let c = 12; c <= cols - 10; c++) {
        for (let r = 3; r <= 9; r++) {
          if (grid[r][c] === 'EMPTY') {
            setTile(grid, c, r, 'AUDIO_RELIC');
            c = cols;
            break;
          }
        }
      }
    }
  }

  const parBase = (size === 'scrolling' ? 28000 : 14000) + (difficulty === 'trial' ? 7000 : difficulty === 'balanced' ? 3000 : 0);

  return {
    id: `random-${seed}`,
    name,
    subtitle: `${size === 'scrolling' ? 'Scrolling · ' : ''}${difficulty[0].toUpperCase() + difficulty.slice(1)} · Seed ${seed}`,
    startingReality,
    cols,
    rows,
    tiles: grid,
    isRandom: true,
    isScrolling: size === 'scrolling',
    randomSeed: seed,
    randomDifficulty: difficulty,
    randomTheme: theme,
    audioRelicId,
    parTimeMs: parBase,
  };
}

function pickSegmentMode(
  rng: () => number,
  theme: GeneratorTheme,
  difficulty: GeneratorDifficulty,
  remaining: number,
  curRow: number
): 'stepping' | 'bounce' | 'chimney' | 'phaselock' {
  if (theme === 'stepping') return 'stepping';
  if (theme === 'bounce') return curRow >= 9 && rng() < 0.72 ? 'bounce' : 'stepping';
  if (theme === 'chimney') return remaining >= 6 && rng() < 0.65 ? 'chimney' : 'stepping';
  if (theme === 'phaselock') return remaining >= 6 && rng() < 0.65 ? 'phaselock' : 'stepping';

  // Mixed theme scales richer mechanics with difficulty
  const roll = rng();
  if (difficulty === 'gentle') {
    if (roll < 0.25 && curRow >= 10) return 'bounce';
    return 'stepping';
  }
  if (roll < 0.42) return 'stepping';
  if (roll < 0.68 && curRow >= 9) return 'bounce';
  if (roll < 0.84 && remaining >= 6) return 'chimney';
  if (remaining >= 6) return 'phaselock';
  return 'stepping';
}

function buildGuaranteedFallback(
  rng: () => number,
  seed: string,
  difficulty: GeneratorDifficulty,
  theme: GeneratorTheme,
  audioRelicId?: string
): LevelData {
  const grid = createEmptyGrid(true);
  const name = `${pick(rng, ADJECTIVES)} ${pick(rng, NOUNS)}`;

  fillRect(grid, 1, 14, 5, 15, 'UNIVERSAL_SOLID');
  setTile(grid, 2, 13, 'SPAWN');
  fillRect(grid, 8, 13, 10, 15, 'SOLAR_SOLID');
  setTile(grid, 9, 10, 'SHARD_SOLAR');
  fillRect(grid, 13, 12, 15, 15, 'ECLIPSE_SOLID');
  if (audioRelicId) setTile(grid, 14, 10, 'AUDIO_RELIC');
  fillRect(grid, 18, 11, 20, 15, 'SOLAR_SOLID');
  setTile(grid, 19, 8, 'SHARD_UNIVERSAL');
  fillRect(grid, 23, 11, 28, 15, 'UNIVERSAL_SOLID');
  setTile(grid, 27, 10, 'EXIT_PORTAL');

  return {
    id: `random-${seed}`,
    name,
    subtitle: `${difficulty[0].toUpperCase() + difficulty.slice(1)} · Seed ${seed}`,
    startingReality: 'solar',
    cols: GRID_COLS,
    rows: GRID_ROWS,
    tiles: grid,
    isRandom: true,
    randomSeed: seed,
    randomDifficulty: difficulty,
    randomTheme: theme,
    audioRelicId,
    parTimeMs: 14000,
  };
}
