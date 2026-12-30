import type { GamepadMapping } from '../storage/gamepadConfig';

/**
 * Phones and TVs list things as controllers that are none: fingerprint readers, remotes. The one
 * that counts is the one somebody is holding, so whichever was touched last is used.
 */
export function realPads(): Gamepad[] {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return [];
  return Array.from(navigator.getGamepads()).filter((p): p is Gamepad => p !== null && p.connected && p.buttons.length >= 4);
}

export const buttonDown = (pad: Gamepad, i: number, limit = 0.35): boolean =>
  Boolean(pad.buttons[i]?.pressed) || (pad.buttons[i]?.value ?? 0) > limit;

/** True while a button is down or the left stick is pushed */
export function padTouched(pad: Gamepad): boolean {
  return pad.buttons.some((b) => b.pressed) || Math.abs(pad.axes[0] ?? 0) > 0.5 || Math.abs(pad.axes[1] ?? 0) > 0.5;
}

let lastUsed = -1;
export function activePad(): Gamepad | null {
  const pads = realPads();
  const now = pads.find((p) => p.index === lastUsed);
  if (now && padTouched(now)) return now;
  const other = pads.find(padTouched);
  if (other) lastUsed = other.index;
  return other ?? now ?? pads[0] ?? null;
}

/**
 * In menus the bottom button always confirms and the right one always goes back, wherever Jump
 * has been moved to; with Jump on the right button the two change places.
 */
export function menuButtons(m: GamepadMapping): { confirm: number[]; back: number[] } {
  const back = m.jump.includes(1) ? 0 : 1;
  return { confirm: [...new Set([...m.jump, ...(back === 0 ? [] : [0])])], back: [back] };
}
