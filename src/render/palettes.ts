import type { Reality } from '../engine/types';

export interface RealityPalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  celestialCore: string;
  celestialGlow: string;
  celestialRing: string;
  ruinFar: string;
  ruinMid: string;
  ruinNear: string;
  solidFill: string;
  solidShade: string;
  solidHighlight: string;
  solidOutline: string;
  solidGlyph: string;
  inactiveOutline: string;
  inactiveFill: string;
  spikeFill: string;
  spikeGlow: string;
  spikeCore: string;
  padBase: string;
  padGlow: string;
  padChevron: string;
  universalFill: string;
  universalShade: string;
  universalHighlight: string;
  moteColor: string;
  scarfColor: string;
  scarfGlow: string;
  cloakBody: string;
  cloakShade: string;
  eyeColor: string;
  lockTint: string;
  lockBorder: string;
  vignette: string;
}

export const SOLAR_PALETTE: RealityPalette = {
  skyTop: '#2D1B2E',
  skyMid: '#7B3E3E',
  skyBottom: '#D97B48',
  celestialCore: '#FFF3D6',
  celestialGlow: 'rgba(255, 209, 102, 0.36)',
  celestialRing: 'rgba(255, 232, 173, 0.45)',
  ruinFar: 'rgba(65, 31, 44, 0.46)',
  ruinMid: 'rgba(79, 39, 39, 0.62)',
  ruinNear: 'rgba(54, 26, 26, 0.72)',
  solidFill: '#E6C28B',
  solidShade: '#5C342B',
  solidHighlight: '#FFF3D6',
  solidOutline: '#7D4735',
  solidGlyph: 'rgba(92, 52, 43, 0.35)',
  inactiveOutline: 'rgba(255, 219, 153, 0.42)',
  inactiveFill: 'rgba(230, 194, 139, 0.06)',
  spikeFill: '#FF7849',
  spikeGlow: 'rgba(255, 110, 64, 0.55)',
  spikeCore: '#FFF0C2',
  padBase: '#38F2E6',
  padGlow: 'rgba(56, 242, 230, 0.55)',
  padChevron: '#E8FFFD',
  universalFill: '#3B303A',
  universalShade: '#1F1821',
  universalHighlight: '#9C8A8E',
  moteColor: '#FFE08A',
  scarfColor: '#FFD166',
  scarfGlow: 'rgba(255, 209, 102, 0.55)',
  cloakBody: '#2A1D29',
  cloakShade: '#160E17',
  eyeColor: '#FFF3D6',
  lockTint: 'rgba(255, 145, 90, 0.14)',
  lockBorder: 'rgba(255, 180, 110, 0.55)',
  vignette: 'rgba(26, 11, 20, 0.42)',
};

export const ECLIPSE_PALETTE: RealityPalette = {
  skyTop: '#070914',
  skyMid: '#0F1330',
  skyBottom: '#1B1F4A',
  celestialCore: '#0C1026',
  celestialGlow: 'rgba(56, 242, 230, 0.3)',
  celestialRing: 'rgba(130, 247, 240, 0.72)',
  ruinFar: 'rgba(12, 16, 40, 0.55)',
  ruinMid: 'rgba(14, 18, 46, 0.74)',
  ruinNear: 'rgba(9, 11, 28, 0.85)',
  solidFill: '#161B33',
  solidShade: '#0B0E1D',
  solidHighlight: '#38F2E6',
  solidOutline: '#2998A3',
  solidGlyph: 'rgba(56, 242, 230, 0.25)',
  inactiveOutline: 'rgba(56, 242, 230, 0.36)',
  inactiveFill: 'rgba(56, 242, 230, 0.045)',
  spikeFill: '#FF4E79',
  spikeGlow: 'rgba(255, 78, 121, 0.6)',
  spikeCore: '#FFD1DC',
  padBase: '#FFD166',
  padGlow: 'rgba(255, 209, 102, 0.55)',
  padChevron: '#FFF7DF',
  universalFill: '#242942',
  universalShade: '#0E1122',
  universalHighlight: '#7684B0',
  moteColor: '#38F2E6',
  scarfColor: '#38F2E6',
  scarfGlow: 'rgba(56, 242, 230, 0.65)',
  cloakBody: '#DCEBFF',
  cloakShade: '#8FA7CC',
  eyeColor: '#38F2E6',
  lockTint: 'rgba(255, 92, 138, 0.14)',
  lockBorder: 'rgba(255, 118, 156, 0.55)',
  vignette: 'rgba(3, 5, 14, 0.52)',
};

export function getPalette(reality: Reality): RealityPalette {
  return reality === 'solar' ? SOLAR_PALETTE : ECLIPSE_PALETTE;
}
