import { useEffect, useRef } from 'react';
import { GAMEPAD_DEADZONE } from '../engine/constants';
import { activePad, buttonDown, menuButtons } from '../engine/gamepads';
import { DEFAULT_GAMEPAD_MAPPING, type GamepadMapping } from '../storage/gamepadConfig';

interface UseGamepadNavOptions {
  enabled: boolean;
  mapping?: GamepadMapping;
  onBack?: () => void;
  onStart?: () => void;
  onMap?: () => void;
}

function getActiveScope(): HTMLElement {
  const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]')).filter(
    (el) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed'
  );
  if (dialogs.length > 0) {
    return dialogs[dialogs.length - 1];
  }
  return document.body;
}

function getNavigableElements(scope: HTMLElement): HTMLElement[] {
  const selector = 'button:not([disabled]), a[href], [role="button"]:not([aria-disabled="true"]), input:not([disabled]), select:not([disabled])';
  return Array.from(scope.querySelectorAll<HTMLElement>(selector)).filter((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.width < 6 || rect.height < 6) return false;
    const style = getComputedStyle(el);
    return style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.05;
  });
}

function pickNextInDirection(
  elements: HTMLElement[],
  current: HTMLElement | null,
  dx: number,
  dy: number
): HTMLElement | null {
  if (elements.length === 0) return null;
  if (!current || !elements.includes(current)) {
    return elements[0];
  }

  const cRect = current.getBoundingClientRect();
  const cx = cRect.left + cRect.width / 2;
  const cy = cRect.top + cRect.height / 2;

  let best: HTMLElement | null = null;
  let bestScore = Infinity;

  for (const el of elements) {
    if (el === current) continue;
    const r = el.getBoundingClientRect();
    const ex = r.left + r.width / 2;
    const ey = r.top + r.height / 2;
    const vx = ex - cx;
    const vy = ey - cy;

    // Must lie generally in the pressed direction
    const dot = vx * dx + vy * dy;
    if (dot <= 8) continue;

    // Weight perpendicular offset heavier so row/column navigation feels natural
    const perp = Math.abs(vx * dy - vy * dx);
    const score = dot + perp * 2.2;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  if (best) return best;

  // Fallback linear cycle so players never get stuck at edges
  const idx = elements.indexOf(current);
  const step = dx > 0 || dy > 0 ? 1 : -1;
  return elements[(idx + step + elements.length) % elements.length];
}

/**
 * Enables smooth D-Pad / Left Stick navigation, A/Cross confirm, B/Circle back,
 * and Start/Options toggle across all Solstice menus and modals.
 */
export function useGamepadNav({
  enabled,
  mapping = DEFAULT_GAMEPAD_MAPPING,
  onBack,
  onStart,
  onMap,
}: UseGamepadNavOptions): void {
  const onBackRef = useRef(onBack);
  const onStartRef = useRef(onStart);
  const onMapRef = useRef(onMap);
  const mappingRef = useRef(mapping);
  onBackRef.current = onBack;
  onStartRef.current = onStart;
  onMapRef.current = onMap;
  mappingRef.current = mapping;

  useEffect(() => {
    if (!enabled) {
      document.querySelectorAll('.gp-focus').forEach((el) => el.classList.remove('gp-focus'));
      return;
    }

    let rafId = 0;
    let lastDir = '';
    let repeatTimer = 0;
    // CRITICAL: Seed as held so pressing Start/A/B to open a menu NEVER instantly triggers/closes inside it!
    let confirmWasHeld = true;
    let backWasHeld = true;
    let startWasHeld = true;
    let mapWasHeld = true;
    const guardUntil = performance.now() + 240;
    let currentEl: HTMLElement | null = null;
    let lastTime = performance.now();

    const setFocused = (next: HTMLElement | null) => {
      if (currentEl && currentEl !== next) {
        currentEl.classList.remove('gp-focus');
      }
      currentEl = next;
      if (next) {
        next.classList.add('gp-focus');
        next.focus({ preventScroll: false });
        next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const pad = activePad();

      if (pad) {
        let dx = 0;
        let dy = 0;
        const ax = pad.axes[0] ?? 0;
        const ay = pad.axes[1] ?? 0;
        if (Math.abs(ax) > GAMEPAD_DEADZONE + 0.18) dx = Math.sign(ax);
        if (Math.abs(ay) > GAMEPAD_DEADZONE + 0.18) dy = Math.sign(ay);
        if (pad.buttons[14]?.pressed) dx = -1;
        if (pad.buttons[15]?.pressed) dx = 1;
        if (pad.buttons[12]?.pressed) dy = -1;
        if (pad.buttons[13]?.pressed) dy = 1;

        // Prioritize dominant axis when diagonal
        if (dx !== 0 && dy !== 0) {
          if (Math.abs(ax) > Math.abs(ay)) dy = 0;
          else dx = 0;
        }

        const dirKey = `${dx},${dy}`;
        const scope = getActiveScope();
        const elements = getNavigableElements(scope);

        if (dx !== 0 || dy !== 0) {
          if (dirKey !== lastDir) {
            setFocused(pickNextInDirection(elements, currentEl, dx, dy));
            lastDir = dirKey;
            repeatTimer = 0.28;
          } else {
            repeatTimer -= dt;
            if (repeatTimer <= 0) {
              setFocused(pickNextInDirection(elements, currentEl, dx, dy));
              repeatTimer = 0.14;
            }
          }
        } else {
          lastDir = '';
          repeatTimer = 0;
        }

        const m = mappingRef.current;
        const btnDown = (idx: number) => buttonDown(pad, idx);
        const menu = menuButtons(m);
        const confirmHeld = menu.confirm.some(btnDown);
        const backHeld = menu.back.some(btnDown);
        const mapHeld = m.map.some(btnDown);
        const startHeld = m.pause.some(btnDown);

        const canTrigger = now >= guardUntil;
        if (canTrigger && confirmHeld && !confirmWasHeld) {
          if (!currentEl || !scope.contains(currentEl)) {
            setFocused(elements[0] ?? null);
          } else if (currentEl.tagName === 'SELECT') {
            const sel = currentEl as HTMLSelectElement;
            if (sel.options.length > 0) {
              const nextIdx = (sel.selectedIndex + 1) % sel.options.length;
              const setter = Object.getOwnPropertyDescriptor(
                window.HTMLSelectElement.prototype,
                'value'
              )?.set;
              setter?.call(sel, sel.options[nextIdx].value);
              sel.dispatchEvent(new Event('change', { bubbles: true }));
            }
          } else if (currentEl.tagName === 'INPUT') {
            currentEl.focus();
          } else {
            currentEl.click();
          }
        }

        if (canTrigger && backHeld && !backWasHeld) {
          onBackRef.current?.();
        }

        if (canTrigger && startHeld && !startWasHeld) {
          onStartRef.current?.();
        }

        if (canTrigger && mapHeld && !mapWasHeld) {
          onMapRef.current?.();
        }

        mapWasHeld = mapHeld;
        confirmWasHeld = confirmHeld;
        backWasHeld = backHeld;
        startWasHeld = startHeld;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      document.querySelectorAll('.gp-focus').forEach((el) => el.classList.remove('gp-focus'));
    };
  }, [enabled]);
}
