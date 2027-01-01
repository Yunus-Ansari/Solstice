import { CHAR_TO_TILE, TILE_TO_CHAR, validateLevel } from '../levels/levelSchema';
import type { GhostFrame, LevelData, Reality, TileType } from '../engine/types';
import { sanitizeWorldProgress, type WorldProgress } from '../engine/world';
import { SOLSTICE_WORLD } from '../levels/worldRooms';
import type { FullLocalSave } from './storage';

/**
 * Compact tuple format for ghost replays:
 * [timeMs, roundedX, roundedY, facing (1|-1 -> 1|0), reality ('solar'|'eclipse' -> 0|1)]
 * ~4x smaller than JSON objects with full keys! The first one also carries the mark of its layout.
 */
export type CompactGhostTuple = [number, number, number, 0 | 1, 0 | 1, string?];

export interface CompactLevel {
  id: string;
  name: string;
  subtitle?: string;
  startingReality: Reality;
  cols: number;
  rows: number;
  /** Compact ASCII rows (~20x smaller than 2D TileType string arrays) */
  grid: string[];
  isCustom?: boolean;
  audioRelicId?: string;
  parTimeMs?: number;
}

export interface CompactCloudSave {
  version: 2;
  records: FullLocalSave['records'];
  unlockedTracks: string[];
  activeTrackId: string;
  activeStyleId: string;
  volume: number;
  customLevels: Array<CompactLevel | LevelData>;
  /** Capped compact ghost tuples; personal full ghosts stay in localStorage */
  ghosts: Record<string, CompactGhostTuple[] | GhostFrame[]>;
  world?: WorldProgress;
}

const MAX_CLOUD_GHOST_POINTS = 120; // Keeps cloud ghosts under ~3 KB/level while remaining smooth
const MAX_CLOUD_GHOST_LEVELS = 13;

export function encodeGhostCompact(frames: GhostFrame[], maxPoints = MAX_CLOUD_GHOST_POINTS): CompactGhostTuple[] {
  if (!Array.isArray(frames) || frames.length === 0) return [];
  const stride = frames.length > maxPoints ? frames.length / maxPoints : 1;
  const out: CompactGhostTuple[] = [];
  for (let i = 0; i < maxPoints; i++) {
    const idx = Math.min(frames.length - 1, Math.floor(i * stride));
    const f = frames[idx];
    if (!f) continue;
    out.push([
      Math.round(f.t),
      Math.round(f.x),
      Math.round(f.y),
      f.facing === 1 ? 1 : 0,
      f.reality === 'solar' ? 0 : 1,
    ]);
    if (idx === frames.length - 1) break;
  }
  if (frames[0].level) out[0][5] = frames[0].level;
  return out;
}

export function decodeGhostCompact(raw: unknown): GhostFrame[] {
  if (!Array.isArray(raw)) return [];
  const out: GhostFrame[] = [];
  for (const item of raw) {
    if (Array.isArray(item) && item.length >= 5) {
      out.push({
        t: Number(item[0]) || 0,
        x: Number(item[1]) || 0,
        y: Number(item[2]) || 0,
        facing: item[3] === 1 ? 1 : -1,
        reality: item[4] === 0 ? 'solar' : 'eclipse',
        ...(typeof item[5] === 'string' ? { level: item[5] } : {}),
      });
    } else if (item && typeof item === 'object' && 't' in item) {
      // Legacy object format
      const obj = item as GhostFrame;
      out.push(obj);
    }
  }
  return out;
}

export function encodeLevelCompact(level: LevelData): CompactLevel {
  return {
    id: level.id,
    name: level.name,
    subtitle: level.subtitle,
    startingReality: level.startingReality,
    cols: level.cols,
    rows: level.rows,
    grid: level.tiles.map((row) => row.map((t) => TILE_TO_CHAR[t] ?? '.').join('')),
    isCustom: true,
    audioRelicId: level.audioRelicId,
    parTimeMs: level.parTimeMs,
  };
}

export function decodeLevelCompact(raw: unknown): LevelData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<CompactLevel & LevelData>;
  if (!obj.id || !obj.name) return null;
  if (Array.isArray(obj.grid) && obj.grid.length > 0) {
    const tiles: TileType[][] = obj.grid.map((line) =>
      Array.from(String(line)).map((ch) => CHAR_TO_TILE[ch] ?? 'EMPTY')
    );
    return {
      id: obj.id,
      name: obj.name,
      subtitle: obj.subtitle,
      startingReality: obj.startingReality === 'eclipse' ? 'eclipse' : 'solar',
      cols: tiles[0]?.length ?? obj.cols ?? 30,
      rows: tiles.length,
      tiles,
      isCustom: true,
      isScrolling: (tiles[0]?.length ?? 30) > 30 || tiles.length > 17,
      audioRelicId: obj.audioRelicId,
      parTimeMs: obj.parTimeMs,
    };
  }
  // Legacy full TileType[][] format
  if (Array.isArray(obj.tiles) && obj.tiles.length > 0) {
    return {
      ...(obj as LevelData),
      isCustom: true,
    };
  }
  return null;
}

/**
 * Encodes a full local save into the ultra-compact v2 cloud save format:
 * - Custom levels stored as ASCII strings (~20x smaller!)
 * - Ghosts stored as capped compact tuples (~4x smaller!)
 * Zero impact on gameplay quality or localStorage personal ghosts.
 */
export function encodeCloudSave(save: FullLocalSave): CompactCloudSave {
  const ghostEntries = Object.entries(save.ghosts ?? {})
    // Recordings that know their layout first: the others are not shown any more
    .sort(([, a], [, b]) => Number(Boolean(b[0]?.level)) - Number(Boolean(a[0]?.level)))
    .slice(0, MAX_CLOUD_GHOST_LEVELS);
  const compactGhosts: Record<string, CompactGhostTuple[]> = {};
  for (const [id, frames] of ghostEntries) {
    if (Array.isArray(frames) && frames.length > 0) {
      compactGhosts[id] = encodeGhostCompact(frames);
    }
  }
  return {
    version: 2,
    records: save.records ?? {},
    unlockedTracks: Array.isArray(save.unlockedTracks) ? save.unlockedTracks : ['dawn-sanctum'],
    activeTrackId: save.activeTrackId || 'dawn-sanctum',
    activeStyleId: save.activeStyleId || 'classic',
    volume: typeof save.volume === 'number' ? save.volume : 0.85,
    customLevels: (save.customLevels ?? []).slice(0, 30).map(encodeLevelCompact),
    ghosts: compactGhosts,
    ...(save.world ? { world: save.world } : {}),
  };
}

/**
 * Decodes either a v2 compact cloud save or a legacy v1 save seamlessly.
 */
export function decodeCloudSave(raw: unknown): Partial<FullLocalSave> | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<CompactCloudSave>;
  const customLevels: LevelData[] = [];
  if (Array.isArray(obj.customLevels)) {
    for (const lvl of obj.customLevels) {
      const decoded = decodeLevelCompact(lvl);
      if (decoded) customLevels.push(decoded);
    }
  }
  const ghosts: Record<string, GhostFrame[]> = {};
  if (obj.ghosts && typeof obj.ghosts === 'object') {
    for (const [id, g] of Object.entries(obj.ghosts)) {
      const decoded = decodeGhostCompact(g);
      if (decoded.length > 0) ghosts[id] = decoded;
    }
  }
  return {
    records: obj.records ?? {},
    unlockedTracks: Array.isArray(obj.unlockedTracks) ? obj.unlockedTracks : ['dawn-sanctum'],
    activeTrackId: typeof obj.activeTrackId === 'string' ? obj.activeTrackId : 'dawn-sanctum',
    activeStyleId: typeof obj.activeStyleId === 'string' ? obj.activeStyleId : 'classic',
    volume: typeof obj.volume === 'number' ? obj.volume : 0.85,
    customLevels,
    ghosts,
    world: sanitizeWorldProgress(SOLSTICE_WORLD, obj.world),
  };
}

/**
 * Zero-DB Community Level Share Code (`SOL-...`)
 * Encodes a compact ASCII level directly into a copy-pasteable string with 0 MongoDB usage!
 */
export function encodeLevelShareCode(level: LevelData): string {
  const compact = encodeLevelCompact(level);
  const payload = JSON.stringify({
    n: compact.name,
    r: compact.startingReality === 'eclipse' ? 'e' : 's',
    g: compact.grid,
  });
  const bytes = new TextEncoder().encode(payload);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return `SOL-${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

export function decodeLevelShareCode(code: string): { level: LevelData | null; error: string | null } {
  try {
    const trimmed = code.trim();
    if (!trimmed.startsWith('SOL-')) {
      return { level: null, error: 'Share code must start with SOL-.' };
    }
    const b64 = trimmed.slice(4).replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as { n?: string; r?: string; g?: string[] };
    if (!Array.isArray(parsed.g) || parsed.g.length === 0) {
      return { level: null, error: 'Invalid share code grid.' };
    }
    const level = decodeLevelCompact({
      id: `shared-${Date.now()}`,
      name: (parsed.n || 'Shared Level').slice(0, 40),
      startingReality: parsed.r === 'e' ? 'eclipse' : 'solar',
      cols: parsed.g[0].length,
      rows: parsed.g.length,
      grid: parsed.g,
    });
    if (!level) return { level: null, error: 'Could not decode shared level.' };
    const check = validateLevel(level);
    if (!check.valid) return { level: null, error: check.errors.join(' ') };
    return { level, error: null };
  } catch {
    return { level: null, error: 'Invalid or corrupted share code.' };
  }
}
