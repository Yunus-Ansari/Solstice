export type GamepadFamily = 'xbox' | 'playstation' | 'switch' | 'generic';

export type GamepadAction = 'jump' | 'shift' | 'dash' | 'map' | 'restart' | 'pause';

export interface GamepadMapping {
  jump: number[];
  shift: number[];
  dash: number[];
  /** Opens the map in Explore; in a Trial it starts over */
  map: number[];
  restart: number[];
  pause: number[];
}

export interface GamepadConfig {
  mapping: GamepadMapping;
  rumbleEnabled: boolean;
}

const STORAGE_KEY = 'solstice_gamepad_config_v1';

export const DEFAULT_GAMEPAD_MAPPING: GamepadMapping = {
  jump: [0], // A / Cross
  shift: [1, 2, 7], // B / X / RT
  dash: [4, 6], // LB / LT
  map: [5, 8], // RB, and View / Share / Select
  restart: [3], // Y / Triangle
  pause: [9], // Start / Options
};

export const DEFAULT_GAMEPAD_CONFIG: GamepadConfig = {
  mapping: {
    jump: [...DEFAULT_GAMEPAD_MAPPING.jump],
    shift: [...DEFAULT_GAMEPAD_MAPPING.shift],
    dash: [...DEFAULT_GAMEPAD_MAPPING.dash],
    map: [...DEFAULT_GAMEPAD_MAPPING.map],
    restart: [...DEFAULT_GAMEPAD_MAPPING.restart],
    pause: [...DEFAULT_GAMEPAD_MAPPING.pause],
  },
  rumbleEnabled: true,
};

export function detectGamepadFamily(rawId: string | null | undefined): GamepadFamily {
  if (!rawId) return 'generic';
  const id = rawId.toLowerCase();
  if (id.includes('xbox') || id.includes('xinput')) return 'xbox';
  if (
    id.includes('dualsense') ||
    id.includes('dualshock') ||
    id.includes('playstation') ||
    id.includes('sony')
  ) {
    return 'playstation';
  }
  if (id.includes('pro controller') || id.includes('nintendo') || id.includes('joy-con')) {
    return 'switch';
  }
  return 'generic';
}

export function getGamepadFamilyLabel(family: GamepadFamily): string {
  if (family === 'xbox') return 'Xbox';
  if (family === 'playstation') return 'PlayStation';
  if (family === 'switch') return 'Switch';
  return 'Controller';
}

export function formatGamepadButton(index: number, family: GamepadFamily): string {
  const tables: Record<GamepadFamily, Record<number, string>> = {
    xbox: {
      0: 'A',
      1: 'B',
      2: 'X',
      3: 'Y',
      4: 'LB',
      5: 'RB',
      6: 'LT',
      7: 'RT',
      8: 'View',
      9: 'Menu',
      10: 'L3',
      11: 'R3',
      12: 'D-Up',
      13: 'D-Down',
      14: 'D-Left',
      15: 'D-Right',
    },
    playstation: {
      0: '×',
      1: '○',
      2: '□',
      3: '△',
      4: 'L1',
      5: 'R1',
      6: 'L2',
      7: 'R2',
      8: 'Share',
      9: 'Options',
      10: 'L3',
      11: 'R3',
      12: 'D-Up',
      13: 'D-Down',
      14: 'D-Left',
      15: 'D-Right',
    },
    switch: {
      0: 'B',
      1: 'A',
      2: 'Y',
      3: 'X',
      4: 'L',
      5: 'R',
      6: 'ZL',
      7: 'ZR',
      8: '−',
      9: '+',
      10: 'L3',
      11: 'R3',
      12: 'D-Up',
      13: 'D-Down',
      14: 'D-Left',
      15: 'D-Right',
    },
    generic: {
      0: 'B0',
      1: 'B1',
      2: 'B2',
      3: 'B3',
      4: 'L1',
      5: 'R1',
      6: 'L2',
      7: 'R2',
      8: 'Select',
      9: 'Start',
      10: 'L3',
      11: 'R3',
      12: 'D-Up',
      13: 'D-Down',
      14: 'D-Left',
      15: 'D-Right',
    },
  };
  return tables[family][index] ?? `B${index}`;
}

export function formatActionLabel(
  buttons: number[],
  family: GamepadFamily,
  maxShow = 2
): string {
  if (!buttons || buttons.length === 0) return 'Unbound';
  return buttons
    .slice(0, maxShow)
    .map((b) => formatGamepadButton(b, family))
    .join(' / ');
}

export function loadGamepadConfig(): GamepadConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_GAMEPAD_CONFIG;
    const parsed = JSON.parse(raw) as Partial<GamepadConfig>;
    const m: Partial<GamepadMapping> = parsed.mapping ?? {};
    const norm = (val: unknown, fallback: number[]) =>
      Array.isArray(val) && val.every((n) => typeof n === 'number' && n >= 0 && n <= 20)
        ? val
        : [...fallback];
    // Before there was a map, Select also meant retry
    if (m.map === undefined && Array.isArray(m.restart) && m.restart.length > 1) m.restart = m.restart.filter((b) => b !== 8);
    // RB shifted as well until it got the map. Whoever never changed these two gets it too
    if (String(m.shift) === '1,2,5,7' && (m.map === undefined || String(m.map) === '8')) {
      m.shift = [...DEFAULT_GAMEPAD_MAPPING.shift];
      if (m.map) m.map = [...DEFAULT_GAMEPAD_MAPPING.map];
    }
    // Somebody may have given Select to another action already
    const taken = (['jump', 'shift', 'dash', 'restart', 'pause'] as const).flatMap((k) => (Array.isArray(m[k]) ? m[k] : DEFAULT_GAMEPAD_MAPPING[k]));
    return {
      mapping: {
        map: norm(m.map, DEFAULT_GAMEPAD_MAPPING.map.filter((b) => !taken.includes(b))),
        jump: norm(m.jump, DEFAULT_GAMEPAD_MAPPING.jump),
        shift: norm(m.shift, DEFAULT_GAMEPAD_MAPPING.shift),
        dash: norm(m.dash, DEFAULT_GAMEPAD_MAPPING.dash),
        restart: norm(m.restart, DEFAULT_GAMEPAD_MAPPING.restart),
        pause: norm(m.pause, DEFAULT_GAMEPAD_MAPPING.pause),
      },
      rumbleEnabled: typeof parsed.rumbleEnabled === 'boolean' ? parsed.rumbleEnabled : true,
    };
  } catch {
    return DEFAULT_GAMEPAD_CONFIG;
  }
}

/**
 * Gives a button to an action. Whatever had that button before gives it up; if that leaves it with
 * nothing, it takes over the buttons this action had, so nothing can end up without a button.
 */
export function rebind(mapping: GamepadMapping, action: GamepadAction, button: number): GamepadMapping {
  const next = { ...mapping, [action]: [button] };
  for (const other of Object.keys(mapping) as GamepadAction[]) {
    if (other === action || !mapping[other].includes(button)) continue;
    const left = mapping[other].filter((b) => b !== button);
    const given = mapping[action].filter((b) => b !== button);
    next[other] = left.length > 0 ? left : given;
  }
  return next;
}

export function saveGamepadConfig(cfg: GamepadConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota errors
  }
}
