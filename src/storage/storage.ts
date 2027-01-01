import { DEFAULT_TRACK_ID, SOUNDSCAPE_TRACKS } from '../audio/tracks';
import type { GhostFrame, LevelData, LevelRecord, MedalTier } from '../engine/types';
import { ghostFits } from '../engine/ghosts';
import { createWorldProgress, sanitizeWorldProgress, type WorldProgress } from '../engine/world';
import { validateLevel } from '../levels/levelSchema';
import { SOLSTICE_WORLD } from '../levels/worldRooms';

const KEYS = {
  records: 'solstice.v1.records',
  customLevels: 'solstice.v1.customLevels',
  muted: 'solstice.v1.muted',
  volume: 'solstice.v1.volume',
  unlockedTracks: 'solstice.v1.unlockedTracks',
  activeTrack: 'solstice.v1.activeTrack',
  activeStyle: 'solstice.v1.activeStyle',
  touchControls: 'solstice.v1.touchControls',
  ghosts: 'solstice.v1.ghosts',
  world: 'solstice.v1.world',
};

const MAX_GHOST_FRAMES = 320;
const VALID_TRACK_IDS = new Set(SOUNDSCAPE_TRACKS.map((t) => t.id));

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function computeMedalTier(
  timeMs: number,
  deaths: number,
  shardsCollected: number,
  totalShards: number,
  parTimeMs?: number
): MedalTier {
  const underPar = parTimeMs !== undefined && timeMs <= parTimeMs;
  const allShards = totalShards === 0 || shardsCollected >= totalShards;
  if (underPar && allShards) return 'solar';
  if (underPar || deaths === 0) return 'eclipse';
  return 'bronze';
}

const MEDAL_RANK: Record<MedalTier, number> = {
  none: 0,
  bronze: 1,
  eclipse: 2,
  solar: 3,
};

export function loadAllRecords(): Record<string, LevelRecord> {
  return safeReadJson<Record<string, LevelRecord>>(KEYS.records, {});
}

export function getLevelRecord(levelId: string): LevelRecord | null {
  const all = loadAllRecords();
  return all[levelId] ?? null;
}

export function saveLevelCompletion(
  levelId: string,
  timeMs: number,
  deaths: number,
  shardsCollected: number,
  totalShards: number,
  parTimeMs?: number,
  ghostFrames?: GhostFrame[]
): {
  record: LevelRecord;
  isNewBestTime: boolean;
  isNewLowestDeaths: boolean;
  medal: MedalTier;
} {
  const all = loadAllRecords();
  const prev = all[levelId];

  const isNewBestTime = !prev || prev.bestTimeMs === null || timeMs < prev.bestTimeMs;
  const isNewLowestDeaths = !prev || prev.lowestDeaths === null || deaths < prev.lowestDeaths;
  const runMedal = computeMedalTier(timeMs, deaths, shardsCollected, totalShards, parTimeMs);
  const bestMedal: MedalTier =
    MEDAL_RANK[runMedal] >= MEDAL_RANK[prev?.medal ?? 'none']
      ? runMedal
      : prev?.medal ?? 'bronze';

  const updated: LevelRecord = {
    bestTimeMs: isNewBestTime ? timeMs : prev!.bestTimeMs,
    lowestDeaths: isNewLowestDeaths ? deaths : prev!.lowestDeaths,
    maxShardsCollected: Math.max(prev?.maxShardsCollected ?? 0, shardsCollected),
    totalShards,
    completed: true,
    flawless: Boolean(prev?.flawless || deaths === 0),
    medal: bestMedal,
  };

  all[levelId] = updated;
  safeWriteJson(KEYS.records, all);

  if (ghostFrames && ghostFrames.length > 2) {
    // A recording from an older layout makes room for a new one, even if that is not a best time
    const kept = readGhost(levelId);
    const stale = kept.length < 3 || kept[0].level !== ghostFrames[0].level;
    if (isNewBestTime || stale || timeMs < kept[kept.length - 1].t) saveGhostReplay(levelId, ghostFrames);
  }

  return { record: updated, isNewBestTime, isNewLowestDeaths, medal: runMedal };
}

/** The ghost to race against, or none if the level has changed since it was recorded */
export function loadGhostReplay(level: LevelData): GhostFrame[] {
  const frames = readGhost(level.id);
  return ghostFits(level, frames) ? frames : [];
}

function readGhost(levelId: string): GhostFrame[] {
  const all = safeReadJson<Record<string, GhostFrame[]>>(KEYS.ghosts, {});
  const frames = all[levelId];
  return Array.isArray(frames) ? frames : [];
}

export function saveGhostReplay(levelId: string, frames: GhostFrame[]): void {
  const all = safeReadJson<Record<string, GhostFrame[]>>(KEYS.ghosts, {});
  // Thin out cleanly if a long run exceeded cap
  let compact = frames;
  if (frames.length > MAX_GHOST_FRAMES) {
    const step = Math.ceil(frames.length / MAX_GHOST_FRAMES);
    compact = frames.filter((_, idx) => idx % step === 0 || idx === frames.length - 1);
  }
  all[levelId] = compact;
  safeWriteJson(KEYS.ghosts, all);
}

/** Permanent collectible Audio Relic unlocks */
export function loadUnlockedTracks(): string[] {
  const saved = safeReadJson<string[]>(KEYS.unlockedTracks, [DEFAULT_TRACK_ID]);
  const set = new Set<string>([DEFAULT_TRACK_ID]);
  if (Array.isArray(saved)) {
    for (const id of saved) {
      if (VALID_TRACK_IDS.has(id)) set.add(id);
    }
  }
  return Array.from(set);
}

export function unlockTrackForever(trackId: string): { unlocked: string[]; isNew: boolean } {
  const current = loadUnlockedTracks();
  if (!VALID_TRACK_IDS.has(trackId)) {
    return { unlocked: current, isNew: false };
  }
  if (current.includes(trackId)) {
    return { unlocked: current, isNew: false };
  }
  const updated = [...current, trackId];
  safeWriteJson(KEYS.unlockedTracks, updated);
  return { unlocked: updated, isNew: true };
}

export function loadActiveTrackId(): string {
  try {
    const id = window.localStorage.getItem(KEYS.activeTrack);
    const unlocked = loadUnlockedTracks();
    if (id && unlocked.includes(id)) return id;
  } catch {
    // Ignore
  }
  return DEFAULT_TRACK_ID;
}

export function saveActiveTrackId(trackId: string): void {
  try {
    if (VALID_TRACK_IDS.has(trackId)) {
      window.localStorage.setItem(KEYS.activeTrack, trackId);
    }
  } catch {
    // Ignore
  }
}

export function getTotalShardsCollected(records: Record<string, LevelRecord>): number {
  let total = 0;
  for (const r of Object.values(records)) {
    total += r.maxShardsCollected ?? 0;
  }
  return total;
}

export function loadActiveStyleId(): string {
  try {
    return window.localStorage.getItem(KEYS.activeStyle) || 'classic';
  } catch {
    return 'classic';
  }
}

export function saveActiveStyleId(styleId: string): void {
  try {
    window.localStorage.setItem(KEYS.activeStyle, styleId);
  } catch {
    // Ignore
  }
}

export function loadTouchControlsPreference(): 'auto' | 'on' | 'off' {
  try {
    const val = window.localStorage.getItem(KEYS.touchControls);
    if (val === 'on' || val === 'off') return val;
  } catch {
    // Ignore
  }
  return 'auto';
}

export function saveTouchControlsPreference(pref: 'auto' | 'on' | 'off'): void {
  try {
    window.localStorage.setItem(KEYS.touchControls, pref);
  } catch {
    // Ignore
  }
}

export interface FullLocalSave {
  records: Record<string, LevelRecord>;
  unlockedTracks: string[];
  activeTrackId: string;
  activeStyleId: string;
  volume: number;
  customLevels: LevelData[];
  ghosts: Record<string, GhostFrame[]>;
  /** Explore; missing in saves made before it joined the cloud */
  world?: WorldProgress | null;
}

export function exportFullLocalSave(): FullLocalSave {
  return {
    records: loadAllRecords(),
    unlockedTracks: loadUnlockedTracks(),
    activeTrackId: loadActiveTrackId(),
    activeStyleId: loadActiveStyleId(),
    volume: loadVolumePreference(),
    customLevels: loadCustomLevels(),
    ghosts: safeReadJson<Record<string, GhostFrame[]>>(KEYS.ghosts, {}),
    world: loadWorldProgress(),
  };
}

export function applyFullLocalSave(save: FullLocalSave): void {
  safeWriteJson(KEYS.records, save.records);
  safeWriteJson(KEYS.unlockedTracks, save.unlockedTracks);
  saveActiveTrackId(save.activeTrackId);
  saveActiveStyleId(save.activeStyleId);
  saveVolumePreference(save.volume);
  safeWriteJson(KEYS.customLevels, save.customLevels);
  safeWriteJson(KEYS.ghosts, save.ghosts);
  if (save.world) saveWorldProgress(save.world);
}

export function loadCustomLevels(): LevelData[] {
  const list = safeReadJson<LevelData[]>(KEYS.customLevels, []);
  if (!Array.isArray(list)) return [];
  return list
    .filter((lvl) => lvl && validateLevel(lvl).valid)
    .map((lvl) => ({ ...lvl, isCustom: true }));
}

export function saveCustomLevel(level: LevelData): LevelData[] {
  const list = loadCustomLevels();
  const normalized: LevelData = { ...level, isCustom: true };
  const idx = list.findIndex((l) => l.id === normalized.id);
  if (idx >= 0) {
    list[idx] = normalized;
  } else {
    list.unshift(normalized);
  }
  safeWriteJson(KEYS.customLevels, list);
  return list;
}

export function deleteCustomLevel(levelId: string): LevelData[] {
  const list = loadCustomLevels().filter((l) => l.id !== levelId);
  safeWriteJson(KEYS.customLevels, list);
  // Clean up orphaned ghost/record cleanly
  const allGhosts = safeReadJson<Record<string, GhostFrame[]>>(KEYS.ghosts, {});
  if (allGhosts[levelId]) {
    delete allGhosts[levelId];
    safeWriteJson(KEYS.ghosts, allGhosts);
  }
  return list;
}

/** Explore-mode progress. Kept on this device, and in the cloud save of players who are signed in. */
export function loadWorldProgress(): WorldProgress | null {
  return sanitizeWorldProgress(SOLSTICE_WORLD, safeReadJson<unknown>(KEYS.world, null));
}

export function saveWorldProgress(progress: WorldProgress): void {
  safeWriteJson(KEYS.world, progress);
}

/** Starts Explore again from nothing, and marks it so the cloud save doesn't bring the old run back */
export function startWorldOver(): void {
  saveWorldProgress({ ...createWorldProgress(SOLSTICE_WORLD), restartedAt: Date.now() });
}

export function loadMutedPreference(): boolean {
  try {
    return window.localStorage.getItem(KEYS.muted) === 'true';
  } catch {
    return false;
  }
}

export function saveMutedPreference(muted: boolean): void {
  try {
    window.localStorage.setItem(KEYS.muted, muted ? 'true' : 'false');
  } catch {
    // Ignore gracefully
  }
}

export function loadVolumePreference(): number {
  try {
    const raw = window.localStorage.getItem(KEYS.volume);
    if (raw === null) return 0.85;
    const n = parseFloat(raw);
    if (!Number.isFinite(n)) return 0.85;
    return Math.max(0, Math.min(1, n));
  } catch {
    return 0.85;
  }
}

export function saveVolumePreference(volume: number): void {
  try {
    window.localStorage.setItem(KEYS.volume, String(Math.max(0, Math.min(1, volume))));
  } catch {
    // Ignore gracefully
  }
}

export function formatTimeMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '--:--.--';
  const totalSec = ms / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}
