import { GRID_COLS, GRID_ROWS } from '../engine/constants';
import type { LevelData, Reality, TileType } from '../engine/types';

export const CHAR_TO_TILE: Record<string, TileType> = {
  '.': 'EMPTY',
  '#': 'UNIVERSAL_SOLID',
  'S': 'SOLAR_SOLID',
  'E': 'ECLIPSE_SOLID',
  '^': 'SOLAR_SPIKE',
  'v': 'ECLIPSE_SPIKE',
  '!': 'THORNS',
  'L': 'PHASE_LOCK_ZONE',
  '~': 'WATER_ICE',
  'U': 'THERMAL_UPDRAFT',
  'K': 'CHECKPOINT',
  'C': 'CRUMBLE_BLOCK',
  'B': 'BREAKABLE_WALL',
  'D': 'SWITCH_PLATE',
  'G': 'LOCKED_GATE',
  'R': 'PULL_RING',
  'O': 'DASH_ORB',
  'A': 'SOLAR_SENTINEL',
  'W': 'ECLIPSE_WRAITH',
  'Q': 'SEEKER_WISP',
  'T': 'PRISM_TURRET',
  'J': 'TIDE_JELLY',
  '*': 'SHARD_UNIVERSAL',
  'o': 'SHARD_SOLAR',
  'e': 'SHARD_ECLIPSE',
  'M': 'AUDIO_RELIC',
  'P': 'SPAWN',
  'X': 'EXIT_PORTAL',
  '/': 'LEVER',
  'i': 'LAMP',
  'u': 'JAR',
  '<': 'RIVER_LEFT',
  '>': 'RIVER_RIGHT',
  'H': 'SUN_DOOR',
  '%': 'SHADOW_GAP',
  '=': 'RUIN_STONE',
};

export const TILE_TO_CHAR: Record<TileType, string> = {
  EMPTY: '.',
  UNIVERSAL_SOLID: '#',
  SOLAR_SOLID: 'S',
  ECLIPSE_SOLID: 'E',
  SOLAR_SPIKE: '^',
  ECLIPSE_SPIKE: 'v',
  THORNS: '!',
  PHASE_LOCK_ZONE: 'L',
  WATER_ICE: '~',
  THERMAL_UPDRAFT: 'U',
  CHECKPOINT: 'K',
  CRUMBLE_BLOCK: 'C',
  BREAKABLE_WALL: 'B',
  SWITCH_PLATE: 'D',
  LOCKED_GATE: 'G',
  PULL_RING: 'R',
  DASH_ORB: 'O',
  SOLAR_SENTINEL: 'A',
  ECLIPSE_WRAITH: 'W',
  SEEKER_WISP: 'Q',
  PRISM_TURRET: 'T',
  TIDE_JELLY: 'J',
  SHARD_UNIVERSAL: '*',
  SHARD_SOLAR: 'o',
  SHARD_ECLIPSE: 'e',
  AUDIO_RELIC: 'M',
  SPAWN: 'P',
  EXIT_PORTAL: 'X',
  LEVER: '/',
  LAMP: 'i',
  JAR: 'u',
  SEALED_GATE: 'G',
  RIVER_LEFT: '<',
  RIVER_RIGHT: '>',
  SUN_DOOR: 'H',
  SHADOW_GAP: '%',
  RUIN_STONE: '=',
  // World-room openings are never authored in the editor, so they export as plain air
  DOOR: '.',
};

const VALID_TILES = new Set<TileType>(Object.values(CHAR_TO_TILE));

export function createEmptyGrid(border = true, cols = GRID_COLS, rows = GRID_ROWS): TileType[][] {
  const grid: TileType[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: TileType[] = [];
    for (let c = 0; c < cols; c++) {
      if (border && (r === 0 || c === 0 || c === cols - 1 || r === rows - 1)) {
        row.push('UNIVERSAL_SOLID');
      } else {
        row.push('EMPTY');
      }
    }
    grid.push(row);
  }
  return grid;
}

export function parseAsciiLevel(
  id: string,
  name: string,
  startingReality: Reality,
  rows: string[],
  subtitle?: string,
  parTimeMs?: number
): LevelData {
  if (rows.length < GRID_ROWS) {
    throw new Error(`Level "${name}" has ${rows.length} rows, expected >= ${GRID_ROWS}`);
  }
  const cols = rows[0]?.length ?? 0;
  if (cols < GRID_COLS) {
    throw new Error(`Level "${name}" has ${cols} cols, expected >= ${GRID_COLS}`);
  }
  const tiles: TileType[][] = rows.map((line, r) => {
    if (line.length !== cols) {
      throw new Error(
        `Level "${name}" row ${r} has length ${line.length}, expected ${cols}: "${line}"`
      );
    }
    return Array.from(line).map((ch) => {
      const tile = CHAR_TO_TILE[ch];
      if (!tile) {
        throw new Error(`Level "${name}" unknown tile char "${ch}" at (${r})`);
      }
      return tile;
    });
  });

  return {
    id,
    name,
    subtitle,
    startingReality,
    cols,
    rows: rows.length,
    tiles,
    isScrolling: cols > GRID_COLS || rows.length > GRID_ROWS,
    parTimeMs,
  };
}

export interface LevelValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  spawnCount: number;
  exitCount: number;
  shardCount: number;
}

export function validateLevel(level: LevelData): LevelValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  let spawnCount = 0;
  let exitCount = 0;
  let shardCount = 0;

  if (!level.name || level.name.trim().length === 0) {
    warnings.push('Level has no name.');
  }
  if (level.cols < GRID_COLS || level.rows < GRID_ROWS || level.cols > 120 || level.rows > 40) {
    errors.push(`Grid must be between ${GRID_COLS}×${GRID_ROWS} and 120×40 (got ${level.cols}×${level.rows}).`);
  }
  if (level.startingReality !== 'solar' && level.startingReality !== 'eclipse') {
    errors.push('Starting reality must be "solar" or "eclipse".');
  }
  if (!Array.isArray(level.tiles) || level.tiles.length !== level.rows) {
    errors.push(`Level tiles array must have ${level.rows} rows.`);
    return { valid: false, errors, warnings, spawnCount, exitCount, shardCount };
  }

  for (let r = 0; r < level.rows; r++) {
    const row = level.tiles[r];
    if (!Array.isArray(row) || row.length !== level.cols) {
      errors.push(`Row ${r} must have ${level.cols} columns.`);
      continue;
    }
    for (let c = 0; c < level.cols; c++) {
      const t = row[c];
      if (!VALID_TILES.has(t)) {
        errors.push(`Invalid tile "${String(t)}" at (${c}, ${r}).`);
        continue;
      }
      if (t === 'SPAWN') spawnCount++;
      if (t === 'EXIT_PORTAL') exitCount++;
      if (t === 'SHARD_SOLAR' || t === 'SHARD_ECLIPSE' || t === 'SHARD_UNIVERSAL') {
        shardCount++;
      }
    }
  }

  if (spawnCount === 0) errors.push('Place at least 1 Spawn (P).');
  if (spawnCount > 1) errors.push(`Only 1 Spawn allowed (found ${spawnCount}).`);
  if (exitCount === 0) errors.push('Place at least 1 Exit Portal (X).');

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    spawnCount,
    exitCount,
    shardCount,
  };
}

export function cloneLevel(level: LevelData): LevelData {
  return {
    ...level,
    tiles: level.tiles.map((row) => [...row]),
  };
}

export function serializeLevelToJson(level: LevelData): string {
  const compact = {
    version: 1,
    id: level.id,
    name: level.name,
    subtitle: level.subtitle,
    startingReality: level.startingReality,
    audioRelicId: level.audioRelicId,
    cols: level.cols,
    rows: level.rows,
    grid: level.tiles.map((row) => row.map((t) => TILE_TO_CHAR[t]).join('')),
  };
  return JSON.stringify(compact, null, 2);
}

export function deserializeLevelFromJson(raw: string): {
  level: LevelData | null;
  error: string | null;
} {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return { level: null, error: 'Invalid JSON object.' };
    }
    const name = typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : 'Imported Level';
    const id =
      typeof parsed.id === 'string' && parsed.id.trim()
        ? parsed.id.trim()
        : `custom-${Date.now()}`;
    const startingReality: Reality =
      parsed.startingReality === 'eclipse' ? 'eclipse' : 'solar';

    let level: LevelData;
    if (Array.isArray(parsed.grid)) {
      level = parseAsciiLevel(
        id,
        name,
        startingReality,
        parsed.grid.map(String),
        typeof parsed.subtitle === 'string' ? parsed.subtitle : undefined
      );
    } else if (Array.isArray(parsed.tiles)) {
      level = {
        id,
        name,
        subtitle: typeof parsed.subtitle === 'string' ? parsed.subtitle : undefined,
        startingReality,
        cols: GRID_COLS,
        rows: GRID_ROWS,
        tiles: parsed.tiles as TileType[][],
      };
    } else {
      return { level: null, error: 'Missing "grid" or "tiles" field.' };
    }

    if (typeof parsed.audioRelicId === 'string' && parsed.audioRelicId.trim()) {
      level.audioRelicId = parsed.audioRelicId.trim();
    }
    level.isCustom = true;
    const validation = validateLevel(level);
    if (!validation.valid) {
      return { level: null, error: validation.errors.join(' ') };
    }
    return { level, error: null };
  } catch (err) {
    return {
      level: null,
      error: err instanceof Error ? err.message : 'Failed to parse JSON.',
    };
  }
}
