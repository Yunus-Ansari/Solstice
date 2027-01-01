import { DEFAULT_TRACK_ID } from '../audio/tracks';
import { betterGhost } from '../engine/ghosts';
import type { GhostFrame, LevelData, LevelRecord, MedalTier } from '../engine/types';
import { mergeWorldProgress } from '../engine/world';
import { apiUrl, isPackagedApp } from './apiUrl';
import { decodeCloudSave, encodeCloudSave } from './saveCodec';
import type { FullLocalSave } from './storage';

const TOKEN_STORAGE_KEY = 'solstice_session_token_v1';

function getStoredToken(): string | null {
  if (!isPackagedApp() || typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function setStoredToken(token?: string): void {
  if (!isPackagedApp() || typeof window === 'undefined') return;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra ?? {}) };
  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export interface CloudUser {
  id: string;
  username: string;
  email: string;
}

const MEDAL_RANK: Record<MedalTier, number> = {
  none: 0,
  bronze: 1,
  eclipse: 2,
  solar: 3,
};

/**
 * Lossless merge of local guest progress and cloud progress so players
 * NEVER lose a single medal, shard, Soundscape relic, or custom level
 * when switching between PC and phone!
 */
export function mergeSaves(
  local: FullLocalSave,
  cloud: Partial<FullLocalSave> | null
): FullLocalSave {
  if (!cloud) return local;

  const mergedRecords: Record<string, LevelRecord> = { ...local.records };
  const mergedGhosts: Record<string, GhostFrame[]> = { ...local.ghosts };

  for (const [id, cRec] of Object.entries(cloud.records ?? {})) {
    const lRec = mergedRecords[id];
    if (!lRec) {
      mergedRecords[id] = cRec;
      if (cloud.ghosts?.[id]) mergedGhosts[id] = cloud.ghosts[id];
      continue;
    }
    const cloudBetterTime =
      cRec.bestTimeMs !== null &&
      (lRec.bestTimeMs === null || cRec.bestTimeMs < lRec.bestTimeMs);
    const bestTimeMs = cloudBetterTime ? cRec.bestTimeMs : lRec.bestTimeMs;
    const lowestDeaths =
      lRec.lowestDeaths === null
        ? cRec.lowestDeaths
        : cRec.lowestDeaths === null
        ? lRec.lowestDeaths
        : Math.min(lRec.lowestDeaths, cRec.lowestDeaths);
    const bestMedal: MedalTier =
      MEDAL_RANK[cRec.medal ?? 'none'] > MEDAL_RANK[lRec.medal ?? 'none']
        ? cRec.medal ?? 'bronze'
        : lRec.medal ?? 'bronze';

    mergedRecords[id] = {
      bestTimeMs,
      lowestDeaths,
      maxShardsCollected: Math.max(lRec.maxShardsCollected ?? 0, cRec.maxShardsCollected ?? 0),
      totalShards: Math.max(lRec.totalShards ?? 0, cRec.totalShards ?? 0),
      completed: Boolean(lRec.completed || cRec.completed),
      flawless: Boolean(lRec.flawless || cRec.flawless),
      medal: bestMedal,
    };

    const ghost = betterGhost(mergedGhosts[id], cloud.ghosts?.[id]);
    if (ghost) mergedGhosts[id] = ghost;
  }

  const unlockedTracks = Array.from(
    new Set([DEFAULT_TRACK_ID, ...local.unlockedTracks, ...(cloud.unlockedTracks ?? [])])
  );

  // Merge custom levels by ID (prefer local draft on collision)
  const levelMap = new Map<string, LevelData>();
  for (const lvl of cloud.customLevels ?? []) {
    if (lvl && lvl.id) levelMap.set(lvl.id, { ...lvl, isCustom: true });
  }
  for (const lvl of local.customLevels) {
    if (lvl && lvl.id) levelMap.set(lvl.id, { ...lvl, isCustom: true });
  }

  return {
    records: mergedRecords,
    unlockedTracks,
    activeTrackId: unlockedTracks.includes(local.activeTrackId)
      ? local.activeTrackId
      : cloud.activeTrackId ?? DEFAULT_TRACK_ID,
    activeStyleId: local.activeStyleId !== 'classic'
      ? local.activeStyleId
      : cloud.activeStyleId ?? 'classic',
    volume: local.volume ?? cloud.volume ?? 0.85,
    customLevels: Array.from(levelMap.values()),
    ghosts: mergedGhosts,
    world: mergeWorldProgress(local.world ?? null, cloud.world ?? null),
  };
}

export async function fetchCloudSession(): Promise<{
  user: CloudUser | null;
  save: Partial<FullLocalSave> | null;
  error?: string;
}> {
  try {
    const res = await fetch(apiUrl('/api/auth/me'), {
      headers: authHeaders(),
      credentials: 'include',
    });
    if (!res.ok) {
      return { user: null, save: null };
    }
    const data = (await res.json()) as {
      user: CloudUser | null;
      save: unknown;
    };
    if (!data.user) {
      setStoredToken(undefined);
    }
    return { user: data.user ?? null, save: decodeCloudSave(data.save) };
  } catch {
    return { user: null, save: null };
  }
}

export async function registerCloudAccount(
  username: string,
  email: string,
  password: string,
  initialSave: FullLocalSave
): Promise<{ user?: CloudUser; save?: Partial<FullLocalSave> | null; error?: string }> {
  try {
    const res = await fetch(apiUrl('/api/auth/register'), {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      credentials: 'include',
      body: JSON.stringify({
        username,
        email,
        password,
        initialSave: encodeCloudSave(initialSave),
      }),
    });
    const data = (await res.json()) as {
      user?: CloudUser;
      save?: unknown;
      token?: string;
      error?: string;
    };
    if (!res.ok) return { error: data.error ?? 'Could not create account.' };
    if (data.token) setStoredToken(data.token);
    return { user: data.user, save: decodeCloudSave(data.save) };
  } catch {
    return { error: 'Network error — could not reach server.' };
  }
}

export async function loginCloudAccount(
  identifier: string,
  password: string
): Promise<{ user?: CloudUser; save?: Partial<FullLocalSave> | null; error?: string }> {
  try {
    const res = await fetch(apiUrl('/api/auth/login'), {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      credentials: 'include',
      body: JSON.stringify({ identifier, password }),
    });
    const data = (await res.json()) as {
      user?: CloudUser;
      save?: unknown;
      token?: string;
      error?: string;
    };
    if (!res.ok) return { error: data.error ?? 'Invalid credentials.' };
    if (data.token) setStoredToken(data.token);
    return { user: data.user, save: decodeCloudSave(data.save) };
  } catch {
    return { error: 'Network error — could not reach server.' };
  }
}

export async function logoutCloudAccount(): Promise<void> {
  try {
    await fetch(apiUrl('/api/auth/logout'), {
      method: 'POST',
      headers: authHeaders(),
      credentials: 'include',
    });
  } catch {
    // Ignore
  } finally {
    setStoredToken(undefined);
  }
}

export async function pushCloudSave(
  save: FullLocalSave
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(apiUrl('/api/save'), {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      credentials: 'include',
      body: JSON.stringify(encodeCloudSave(save)),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, error: data.error ?? 'Sync failed.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Offline — saved locally.' };
  }
}

export async function submitLeaderboardEntry(
  levelId: string,
  timeMs: number,
  deaths: number,
  shards: number
): Promise<void> {
  try {
    await fetch(apiUrl('/api/leaderboard'), {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      credentials: 'include',
      body: JSON.stringify({ levelId, timeMs, deaths, shards }),
    });
  } catch {
    // Non-blocking best-effort
  }
}
