import type { LevelData, Reality } from '../engine/types';
import { drawBackdropStill, drawPictureBackdrop, type Scenery } from './biomeBackdrop';
import { GROUND_TONES, type GroundStyle, type GroundTone } from './groundRenderer';

/** How each part of the world looks: its stone, what lies behind it, and how dark it is. */
export interface BiomeLook {
  stone: GroundStyle;
  tones: Record<Reality, GroundTone>;
  scenery: Scenery;
  /** Where along the scenery the room lies, so two rooms never show the same view */
  along?: number;
  /** Raises the scenery where the floor of the room would hide it */
  up?: number;
  /** 0 bright, 1 pitch black away from any light */
  dark: number;
}

const RUINS: BiomeLook = { stone: 'carved', tones: GROUND_TONES, dark: 0, scenery: 'ruins' };

/** Rooms that differ from the rest of their area */
const ROOMS: Record<string, BiomeLook> = {
  'first-light': { ...RUINS, along: 3400 },
  'dawnbreak-causeway': { ...RUINS, along: 1500, up: 130 },
  'lantern-rest': { ...RUINS, along: 15100, up: 40 },
  'split-caravan': { ...RUINS, along: 9200, up: 170 },
  'twin-minarets': { ...RUINS, along: 7000, up: 30 },
  'old-well': { ...RUINS, scenery: 'well' },
  evenfall: { ...RUINS, along: 12300, up: 40 },
};

const BIOMES: Record<string, BiomeLook> = {
  'Dawn Ruins': RUINS,
  'Mirror Canyon': {
    stone: 'rock',
    scenery: 'canyon',
    dark: 0,
    tones: {
      solar: {
        deep: '#1A0A0E', body: '#32151A', edge: '#6B2F2A', lip: '#D08A58', lipLow: '#6E352E', light: '#FFE2A8',
        growth: '#6E4526', growthLit: '#E8B45C', back: '#A85A3C',
      },
      eclipse: {
        deep: '#050820', body: '#101A44', edge: '#2B3F80', lip: '#7F9CE0', lipLow: '#2C4186', light: '#DCEBFF',
        growth: '#24527E', growthLit: '#66DCE2', back: '#2C3F86',
      },
    },
  },
  'Hollow Underworld': {
    stone: 'rock',
    scenery: 'underworld',
    dark: 0.72,
    tones: {
      solar: {
        deep: '#0B0A10', body: '#1B1820', edge: '#43352F', lip: '#94785A', lipLow: '#3E322F', light: '#F2D3A0',
        growth: '#3C4A34', growthLit: '#A5B86A', back: '#4E3E36',
      },
      eclipse: {
        deep: '#040A12', body: '#0A1826', edge: '#17394A', lip: '#5AA0A8', lipLow: '#193F50', light: '#C6FFF6',
        growth: '#1A5A56', growthLit: '#5CE8C4', back: '#1B4654',
      },
    },
  },
  'Aurora Heights': {
    stone: 'ruin',
    scenery: 'heights',
    dark: 0,
    tones: {
      solar: {
        deep: '#2A1B36', body: '#45304E', edge: '#7E5A7A', lip: '#F0C6B4', lipLow: '#8A6484', light: '#FFF4E0',
        growth: '#5E5A72', growthLit: '#F0C48C', back: '#B08AA0',
      },
      eclipse: {
        deep: '#080A2A', body: '#171C52', edge: '#3A4699', lip: '#A9B8F8', lipLow: '#3C4A9E', light: '#F0F4FF',
        growth: '#2C5A94', growthLit: '#7CF0D8', back: '#3E4EA6',
      },
    },
  },
};

/** The five chapters of the Trials, four levels each. Precision comes first there: never dark */
const CHAPTERS: BiomeLook[] = [
  RUINS,
  BIOMES['Mirror Canyon'],
  { ...RUINS, along: 10400 },
  BIOMES['Aurora Heights'],
  { ...BIOMES['Hollow Underworld'], dark: 0 },
];

export function lookOf(level: LevelData): BiomeLook {
  if (level.room) return ROOMS[level.id] ?? BIOMES[level.room.biome] ?? RUINS;
  const trial = /^level-(\d+)$/.exec(level.id);
  if (!trial) return RUINS;
  const n = Number(trial[1]) - 1;
  const look = CHAPTERS[Math.floor(n / 4)] ?? RUINS;
  // Each Trial of a chapter stands somewhere else in it
  return { ...look, along: (look.along ?? 0) + (n % 4) * 2300 };
}
export { drawBackdropStill, drawPictureBackdrop };
