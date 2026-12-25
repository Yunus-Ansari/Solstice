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
    id: 'sable',
    name: 'Sable · Eclipse Runner',
    description: 'Sleek silver-cyan shadow walker of the night spires',
    requiredShards: 10,
    solarScarf: '#94A3B8',
    eclipseScarf: '#22D3EE',
    solarCloak: '#1E293B',
    eclipseCloak: '#CFFAFE',
    swatch: 'linear-gradient(135deg, #1E293B 50%, #22D3EE 50%)',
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
    id: 'kael',
    name: 'Kael · Dune Warden',
    description: 'Sandstone guardian forged in the amber wastes',
    requiredShards: 14,
    solarScarf: '#F59E0B',
    eclipseScarf: '#FCD34D',
    solarCloak: '#451A03',
    eclipseCloak: '#FEF3C7',
    swatch: 'linear-gradient(135deg, #451A03 50%, #F59E0B 50%)',
  },
  {
    id: 'vesper',
    name: 'Vesper · Tide Dancer',
    description: 'Gliding oasis spirit with crystalline sea-silk veil',
    requiredShards: 16,
    solarScarf: '#5EEAD4',
    eclipseScarf: '#38BDF8',
    solarCloak: '#042F2E',
    eclipseCloak: '#E0F2FE',
    swatch: 'linear-gradient(135deg, #042F2E 50%, #5EEAD4 50%)',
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

export interface CompanionPet {
  id: 'firefly' | 'jelly' | 'moonlet' | 'prism' | 'none';
  name: string;
  description: string;
  swatch: string;
  requiredShards: number;
}

export const COMPANION_PETS: CompanionPet[] = [
  {
    id: 'firefly',
    name: 'Firefly Spark',
    description: 'Warm sunlit ember spirit hovering above your shoulder',
    swatch: 'radial-gradient(circle, #FFFBEB 20%, #FFD166 75%, #B45309 100%)',
    requiredShards: 0,
  },
  {
    id: 'jelly',
    name: 'Tide Jelly',
    description: 'Glowing miniature oasis jellyfish with swaying tentacles',
    swatch: 'radial-gradient(circle, #CCFBF1 20%, #2DD4BF 70%, #0F766E 100%)',
    requiredShards: 0,
  },
  {
    id: 'moonlet',
    name: 'Crescent Moonlet',
    description: 'Orbiting cyan eclipse crescent casting soft starlight',
    swatch: 'radial-gradient(circle, #ECFEFF 20%, #38F2E6 70%, #1E293B 100%)',
    requiredShards: 0,
  },
  {
    id: 'prism',
    name: 'Golden Prism',
    description: 'Spinning crystalline shard radiating solar rings',
    swatch: 'radial-gradient(circle, #FEF9C3 20%, #F59E0B 70%, #78350F 100%)',
    requiredShards: 0,
  },
  {
    id: 'none',
    name: 'No Companion',
    description: 'Travel solo without an orbiting spirit',
    swatch: 'linear-gradient(135deg, #1E293B, #0F172A)',
    requiredShards: 0,
  },
];

const PET_STORAGE_KEY = 'solstice_active_pet_v1';

export function loadActivePetId(): CompanionPet['id'] {
  try {
    const val = localStorage.getItem(PET_STORAGE_KEY);
    if (val && COMPANION_PETS.some((p) => p.id === val)) {
      return val as CompanionPet['id'];
    }
  } catch {
    // Ignore storage errors
  }
  return 'firefly';
}

export function saveActivePetId(id: CompanionPet['id']): void {
  try {
    localStorage.setItem(PET_STORAGE_KEY, id);
  } catch {
    // Ignore storage errors
  }
}
