import { isTv } from './tv';

/**
 * Client-side Graphics Presets (100% localStorage, 0 DB bytes, 0 Vercel calls).
 * Strictly visual — NEVER alters physics, hitboxes, enemy AI, or timing.
 */
export type GraphicsPreset = 'low' | 'balanced' | 'high';

export interface GraphicsPresetConfig {
  id: GraphicsPreset;
  label: string;
  maxScale: number;
  maxDpr: number;
  weatherDensity: number; // 0 = off, 0.5 = half, 1 = full
  smoothingQuality: ImageSmoothingQuality;
}

const STORAGE_KEY = 'solstice_graphics_preset_v1';

export const GRAPHICS_PRESETS: Record<GraphicsPreset, GraphicsPresetConfig> = {
  low: {
    id: 'low',
    label: 'Low',
    maxScale: 1.0,
    maxDpr: 1.0,
    weatherDensity: 0,
    smoothingQuality: 'low',
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    maxScale: 1.25,
    maxDpr: 1.25,
    weatherDensity: 0.5,
    smoothingQuality: 'medium',
  },
  high: {
    id: 'high',
    label: 'High',
    maxScale: 2.5,
    maxDpr: 2.0,
    weatherDensity: 1.0,
    smoothingQuality: 'high',
  },
};

function defaultPreset(): GraphicsPreset {
  if (typeof window === 'undefined') return 'high';
  const isMobileLike =
    isTv() ||
    window.innerWidth < 900 ||
    Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  return isMobileLike ? 'balanced' : 'high';
}

export function loadGraphicsPreset(): GraphicsPreset {
  if (typeof window === 'undefined') return 'high';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === 'low' || raw === 'balanced' || raw === 'high') return raw;
  } catch {
    // Ignore storage error
  }
  return defaultPreset();
}

export function saveGraphicsPreset(preset: GraphicsPreset): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, preset);
  } catch {
    // Ignore storage error
  }
}

export function nextGraphicsPreset(current: GraphicsPreset): GraphicsPreset {
  if (current === 'low') return 'balanced';
  if (current === 'balanced') return 'high';
  return 'low';
}
