import { afterEach, describe, expect, it, vi } from 'vitest';
import { activePad, menuButtons } from '../src/engine/gamepads';
import { DEFAULT_GAMEPAD_MAPPING as D, loadGamepadConfig, rebind } from '../src/storage/gamepadConfig';

afterEach(() => vi.unstubAllGlobals());

describe('controller mapping', () => {
  it('takes a button away from the action that had it', () => {
    const m = rebind(D, 'dash', 2);
    expect(m.dash).toEqual([2]);
    expect(m.shift).toEqual([1, 5, 7]);
  });

  it('swaps when the other action would be left with nothing', () => {
    const m = rebind(D, 'pause', 0);
    expect(m.pause).toEqual([0]);
    expect(m.jump).toEqual([9]);
  });

  it('never leaves an action without a button or a button on two actions', () => {
    let m = D;
    const actions = Object.keys(D) as Array<keyof typeof D>;
    for (let i = 0; i < 300; i++) m = rebind(m, actions[(i * 7) % actions.length], (i * 5) % 12);
    const all = Object.values(m).flat();
    expect(new Set(all).size).toBe(all.length);
    expect(Object.values(m).every((b) => b.length > 0)).toBe(true);
  });

  it('reads settings saved before there was a map button', () => {
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ mapping: { ...D, map: undefined, restart: [3, 8] }, rumbleEnabled: false }) });
    const c = loadGamepadConfig();
    expect(c.mapping.restart).toEqual([3]);
    expect(c.mapping.map).toEqual([8]);
    expect(c.rumbleEnabled).toBe(false);
  });

  it('can always confirm and go back in menus', () => {
    expect(menuButtons(D)).toEqual({ confirm: [0], back: [1] });
    expect(menuButtons({ ...D, jump: [1] })).toEqual({ confirm: [1], back: [0] });
    expect(menuButtons({ ...D, jump: [2] })).toEqual({ confirm: [2, 0], back: [1] });
  });

  it('listens to the controller that is being used', () => {
    const pad = (index: number, buttons: number, pressed = false) => ({
      index, connected: true, axes: [0, 0], buttons: Array.from({ length: buttons }, () => ({ pressed, value: pressed ? 1 : 0 })),
    });
    const pads = [pad(0, 0), pad(1, 16), pad(2, 16, true)];
    vi.stubGlobal('navigator', { getGamepads: () => pads });
    expect(activePad()?.index).toBe(2);
    pads[2] = pad(2, 16);
    expect(activePad()?.index).toBe(2);
  });
});
