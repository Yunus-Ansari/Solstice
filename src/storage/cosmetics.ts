export interface TravelerStyle {
  id: string;
  name: string;
  description: string;
  requiredShards: number;
  solarScarf: string;
  eclipseScarf: string;
  solarCloak: string;
  eclipseCloak: string;
  swatch: string;
}

export const TRAVELER_STYLES: TravelerStyle[] = [
  {
    id: 'classic',
    name: 'Classic Pilgrim',
    description: 'Signature dual-reality traveler',
    requiredShards: 0,
    solarScarf: '#FFD166',
    eclipseScarf: '#38F2E6',
    solarCloak: '#2A1D29',
    eclipseCloak: '#DCEBFF',
    swatch: 'linear-gradient(135deg, #FFD166 50%, #38F2E6 50%)',
  },
  {
    id: 'ember',
    name: 'Solar Ember',
    description: 'Blazing desert flame scarf',
    requiredShards: 3,
    solarScarf: '#FF6B35',
    eclipseScarf: '#F472B6',
    solarCloak: '#3D1510',
    eclipseCloak: '#FCE7F3',
    swatch: 'linear-gradient(135deg, #FF6B35 50%, #F472B6 50%)',
  },
  {
    id: 'oasis',
    name: 'Oasis Tide',
    description: 'Shimmering lagoon aqua weave',
    requiredShards: 7,
    solarScarf: '#2DD4BF',
    eclipseScarf: '#7DD3FC',
    solarCloak: '#13383B',
    eclipseCloak: '#E0F2FE',
    swatch: 'linear-gradient(135deg, #2DD4BF 50%, #7DD3FC 50%)',
  },
  {
    id: 'astral',
    name: 'Astral Violet',
    description: 'Starlit amethyst cloak & tail',
    requiredShards: 12,
    solarScarf: '#C4B5FD',
    eclipseScarf: '#A78BFA',
    solarCloak: '#23163D',
    eclipseCloak: '#EDE9FE',
    swatch: 'linear-gradient(135deg, #C4B5FD 50%, #7C3AED 50%)',
  },
  {
    id: 'crown',
    name: 'Solstice Crown',
    description: 'Mythic aurora gold & pearl mantle',
    requiredShards: 20,
    solarScarf: '#FEF08A',
    eclipseScarf: '#67E8F9',
    solarCloak: '#3A2D18',
    eclipseCloak: '#FFFFFF',
    swatch: 'linear-gradient(135deg, #FEF08A 50%, #FFFFFF 50%)',
  },
];

export const DEFAULT_STYLE_ID = 'classic';

export function getStyleById(id: string): TravelerStyle {
  return TRAVELER_STYLES.find((s) => s.id === id) ?? TRAVELER_STYLES[0];
}
