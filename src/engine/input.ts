import { GAMEPAD_DEADZONE } from './constants';
import { activePad, realPads } from './gamepads';
import {
  DEFAULT_GAMEPAD_CONFIG,
  detectGamepadFamily,
  type GamepadConfig,
  type GamepadFamily,
} from '../storage/gamepadConfig';
import type { InputState } from './types';

export type PlayerInputSource = 'wasd' | 'arrows' | 'pad0' | 'pad1';

interface SourceEdgeState {
  jump: boolean;
  dash: boolean;
  shift: boolean;
}

const JUMP_KEYS = new Set(['Space', 'KeyZ', 'KeyW', 'ArrowUp']);
const SHIFT_KEYS = new Set(['ShiftLeft', 'ShiftRight', 'KeyX', 'KeyJ', 'KeyK']);
const DASH_KEYS = new Set(['KeyC', 'KeyL', 'KeyE']);
const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);
const UP_KEYS = new Set(['ArrowUp', 'KeyW']);
const DOWN_KEYS = new Set(['ArrowDown', 'KeyS']);
const RESTART_KEYS = new Set(['KeyR']);
const PAUSE_KEYS = new Set(['Escape', 'KeyP']);

export class InputManager {
  private keysHeld = new Set<string>();
  private jumpQueued = false;
  private jumpReleaseQueued = false;
  private dashQueued = false;
  private shiftQueued = false;
  private restartQueued = false;
  private pauseQueued = false;
  private anyActionQueued = false;

  // Player input source assignments ('any' in 1P mode; isolated sources in 2P mode!)
  public p1Source: PlayerInputSource | 'any' = 'any';
  public p2Source: PlayerInputSource = 'arrows';
  private p1Edge: SourceEdgeState = { jump: false, dash: false, shift: false };
  private p2Edge: SourceEdgeState = { jump: false, dash: false, shift: false };

  // Gamepad edge tracking
  private gpJumpWasHeld = false;
  private gpDashWasHeld = false;
  private gpShiftWasHeld = false;
  private gpRestartWasHeld = false;
  private gpPauseWasHeld = false;
  private gpMapWasHeld = false;
  private mapQueued = false;
  public gamepadConnected = false;
  public gamepadName: string | null = null;
  public gamepadFamily: GamepadFamily = 'generic';
  private gamepadConfig: GamepadConfig = DEFAULT_GAMEPAD_CONFIG;
  private onGamepadChange?: (connected: boolean, family: GamepadFamily, name: string | null) => void;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundGpConnected: () => void;
  private boundGpDisconnected: () => void;

  // Touch virtual control state (for mobile/tablets)
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchJumpHeld = false;
  private touchJumpWasHeld = false;
  private touchDashHeld = false;
  private touchDashWasHeld = false;
  private touchShiftHeld = false;
  private touchShiftWasHeld = false;

  private enabled = true;
  private onUserGesture?: () => void;

  constructor(
    onUserGesture?: () => void,
    options?: {
      gamepadConfig?: GamepadConfig;
      onGamepadChange?: (connected: boolean, family: GamepadFamily, name: string | null) => void;
    }
  ) {
    this.onUserGesture = onUserGesture;
    if (options?.gamepadConfig) this.gamepadConfig = options.gamepadConfig;
    this.onGamepadChange = options?.onGamepadChange;
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundBlur = this.handleBlur.bind(this);
    this.boundGpConnected = () => {
      this.refreshGamepadConnection();
    };
    this.boundGpDisconnected = () => {
      this.refreshGamepadConnection();
    };
  }

  public setGamepadConfig(config: GamepadConfig): void {
    this.gamepadConfig = config;
  }

  public attach(): void {
    window.addEventListener('keydown', this.boundKeyDown, { passive: false });
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    window.addEventListener('gamepadconnected', this.boundGpConnected);
    window.addEventListener('gamepaddisconnected', this.boundGpDisconnected);
    this.refreshGamepadConnection();
  }

  public detach(): void {
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    window.removeEventListener('gamepadconnected', this.boundGpConnected);
    window.removeEventListener('gamepaddisconnected', this.boundGpDisconnected);
  }

  public setTouchInput(partial: {
    moveX?: number;
    moveY?: number;
    jumpHeld?: boolean;
    dashHeld?: boolean;
    shiftHeld?: boolean;
  }): void {
    this.onUserGesture?.();
    if (partial.moveX !== undefined) this.touchMoveX = partial.moveX;
    if (partial.moveY !== undefined) this.touchMoveY = partial.moveY;
    // Queue presses like the keyboard does, so a tap shorter than one game step still counts
    if (partial.jumpHeld !== undefined) {
      if (this.enabled && partial.jumpHeld && !this.touchJumpHeld) this.jumpQueued = true;
      if (this.enabled && !partial.jumpHeld && this.touchJumpHeld) this.jumpReleaseQueued = true;
      this.touchJumpHeld = partial.jumpHeld;
    }
    if (partial.dashHeld !== undefined) {
      if (this.enabled && partial.dashHeld && !this.touchDashHeld) this.dashQueued = true;
      this.touchDashHeld = partial.dashHeld;
    }
    if (partial.shiftHeld !== undefined) {
      if (this.enabled && partial.shiftHeld && !this.touchShiftHeld) this.shiftQueued = true;
      this.touchShiftHeld = partial.shiftHeld;
    }
  }

  public clearTouchInput(): void {
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchJumpHeld = false;
    this.touchDashHeld = false;
    this.touchShiftHeld = false;
    this.touchJumpWasHeld = false;
    this.touchDashWasHeld = false;
    this.touchShiftWasHeld = false;
  }

  public setEnabled(enabled: boolean): void {
    if (enabled && !this.enabled) {
      this.syncHeldButtons();
    }
    this.enabled = enabled;
    if (!enabled) {
      this.clearQueues();
    }
  }

  /**
   * Snapshots currently held gamepad buttons so transitioning from menu -> gameplay
   * never phantom-triggers Pause, Jump, Shift, Dash, or Retry on the first tick.
   */
  public syncHeldButtons(): void {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pad = activePad();
    if (!pad) {
      this.gpJumpWasHeld = false;
      this.gpDashWasHeld = false;
      this.gpShiftWasHeld = false;
      this.gpRestartWasHeld = false;
      this.gpPauseWasHeld = false;
      return;
    }
    const btnVal = (idx: number) =>
      (pad.buttons[idx]?.value ?? 0) > 0.35 || Boolean(pad.buttons[idx]?.pressed);
    const anyBound = (indices: number[]) => indices.some((idx) => btnVal(idx));
    const m = this.gamepadConfig.mapping;
    this.gpJumpWasHeld = anyBound(m.jump);
    this.gpDashWasHeld = anyBound(m.dash);
    this.gpShiftWasHeld = anyBound(m.shift);
    this.gpRestartWasHeld = anyBound(m.restart);
    this.gpPauseWasHeld = anyBound(m.pause);
    this.gpMapWasHeld = anyBound(m.map);
  }

  /** True once for every press of the map button */
  public takeMapPress(): boolean {
    const pressed = this.mapQueued;
    this.mapQueued = false;
    return pressed;
  }

  public clearQueues(): void {
    this.jumpQueued = false;
    this.jumpReleaseQueued = false;
    this.dashQueued = false;
    this.shiftQueued = false;
    this.restartQueued = false;
    this.pauseQueued = false;
    this.mapQueued = this.mapQueued && this.enabled;
    this.anyActionQueued = false;
  }

  private refreshGamepadConnection(): void {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) {
      this.gamepadConnected = false;
      this.gamepadName = null;
      this.gamepadFamily = 'generic';
      this.onGamepadChange?.(false, 'generic', null);
      return;
    }
    const active = activePad();
    const nextConnected = Boolean(active);
    const nextFamily = active ? detectGamepadFamily(active.id) : 'generic';
    const nextName = active ? this.formatGamepadName(active.id) : null;
    const changed =
      nextConnected !== this.gamepadConnected ||
      nextFamily !== this.gamepadFamily ||
      nextName !== this.gamepadName;
    this.gamepadConnected = nextConnected;
    this.gamepadFamily = nextFamily;
    this.gamepadName = nextName;
    if (changed) {
      this.onGamepadChange?.(nextConnected, nextFamily, nextName);
    }
  }

  private formatGamepadName(rawId: string): string {
    const fam = detectGamepadFamily(rawId);
    if (fam === 'xbox') return 'Xbox';
    if (fam === 'playstation') return 'PlayStation';
    if (fam === 'switch') return 'Switch';
    return 'Gamepad';
  }

  public rumble(weak = 0.28, strong = 0.16, durationMs = 65): void {
    if (!this.gamepadConfig.rumbleEnabled) return;
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pad = activePad();
    const actuator = (pad as (Gamepad & {
      vibrationActuator?: {
        playEffect?: (type: string, params: Record<string, number>) => Promise<unknown>;
      };
    }) | undefined)?.vibrationActuator;
    if (actuator?.playEffect) {
      void actuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          weakMagnitude: Math.max(0, Math.min(1, weak)),
          strongMagnitude: Math.max(0, Math.min(1, strong)),
        })
        .catch(() => {});
    }
  }

  private isTypingInField(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    this.onUserGesture?.();

    if (this.isTypingInField(e.target)) return;

    const code = e.code;
    if (
      this.enabled &&
      (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight')
    ) {
      e.preventDefault();
    }

    const isFresh = !this.keysHeld.has(code);
    this.keysHeld.add(code);

    if (!this.enabled) return;

    if (isFresh) {
      if (JUMP_KEYS.has(code)) {
        this.jumpQueued = true;
        this.anyActionQueued = true;
      }
      if (DASH_KEYS.has(code)) {
        this.dashQueued = true;
        this.anyActionQueued = true;
      }
      if (SHIFT_KEYS.has(code)) {
        this.shiftQueued = true;
        this.anyActionQueued = true;
      }
      if (RESTART_KEYS.has(code)) {
        this.restartQueued = true;
      }
      if (PAUSE_KEYS.has(code)) {
        this.pauseQueued = true;
      }
      if (LEFT_KEYS.has(code) || RIGHT_KEYS.has(code)) {
        this.anyActionQueued = true;
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    const code = e.code;
    this.keysHeld.delete(code);
    if (this.enabled && JUMP_KEYS.has(code)) {
      const stillHoldingJump = Array.from(JUMP_KEYS).some((k) => this.keysHeld.has(k));
      if (!stillHoldingJump) {
        this.jumpReleaseQueued = true;
      }
    }
  }

  private handleBlur(): void {
    this.keysHeld.clear();
    this.clearQueues();
  }

  private readGamepad(): {
    moveX: number;
    moveY: number;
    jumpHeld: boolean;
    jumpPressed: boolean;
    jumpReleased: boolean;
    dashPressed: boolean;
    shiftPressed: boolean;
    restartPressed: boolean;
    pausePressed: boolean;
  } {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) {
      return {
        moveX: 0,
        moveY: 0,
        jumpHeld: false,
        jumpPressed: false,
        jumpReleased: false,
        dashPressed: false,
        shiftPressed: false,
        restartPressed: false,
        pausePressed: false,
      };
    }

    const pad = activePad();
    const prevConnected = this.gamepadConnected;
    const prevFamily = this.gamepadFamily;
    this.gamepadConnected = Boolean(pad);
    this.gamepadFamily = pad ? detectGamepadFamily(pad.id) : 'generic';
    this.gamepadName = pad ? this.formatGamepadName(pad.id) : null;
    if (prevConnected !== this.gamepadConnected || prevFamily !== this.gamepadFamily) {
      this.onGamepadChange?.(this.gamepadConnected, this.gamepadFamily, this.gamepadName);
    }

    if (!pad) {
      this.gpJumpWasHeld = false;
      this.gpDashWasHeld = false;
      this.gpShiftWasHeld = false;
      this.gpRestartWasHeld = false;
      this.gpPauseWasHeld = false;
      return {
        moveX: 0,
        moveY: 0,
        jumpHeld: false,
        jumpPressed: false,
        jumpReleased: false,
        dashPressed: false,
        shiftPressed: false,
        restartPressed: false,
        pausePressed: false,
      };
    }

    let moveX = 0;
    let moveY = 0;
    const axisX = pad.axes[0] ?? 0;
    const axisY = pad.axes[1] ?? 0;
    if (Math.abs(axisX) > GAMEPAD_DEADZONE) {
      const sign = Math.sign(axisX);
      moveX = sign * Math.min(1, (Math.abs(axisX) - GAMEPAD_DEADZONE) / (1 - GAMEPAD_DEADZONE));
    }
    if (Math.abs(axisY) > GAMEPAD_DEADZONE) {
      const sign = Math.sign(axisY);
      moveY = sign * Math.min(1, (Math.abs(axisY) - GAMEPAD_DEADZONE) / (1 - GAMEPAD_DEADZONE));
    }
    if (pad.buttons[14]?.pressed) moveX = -1;
    if (pad.buttons[15]?.pressed) moveX = 1;
    if (pad.buttons[12]?.pressed) moveY = -1;
    if (pad.buttons[13]?.pressed) moveY = 1;

    const btnVal = (idx: number) => (pad.buttons[idx]?.value ?? 0) > 0.35 || Boolean(pad.buttons[idx]?.pressed);
    const anyBound = (indices: number[]) => indices.some((idx) => btnVal(idx));
    const m = this.gamepadConfig.mapping;
    const jumpHeld = anyBound(m.jump);
    const dashHeld = anyBound(m.dash);
    const shiftHeld = anyBound(m.shift);
    const restartHeld = anyBound(m.restart);
    const pauseHeld = anyBound(m.pause);
    const mapHeld = anyBound(m.map);
    if (this.enabled && mapHeld && !this.gpMapWasHeld) this.mapQueued = true;
    this.gpMapWasHeld = mapHeld;

    const jumpPressed = jumpHeld && !this.gpJumpWasHeld;
    const jumpReleased = !jumpHeld && this.gpJumpWasHeld;
    const dashPressed = dashHeld && !this.gpDashWasHeld;
    const shiftPressed = shiftHeld && !this.gpShiftWasHeld;
    const restartPressed = restartHeld && !this.gpRestartWasHeld;
    const pausePressed = pauseHeld && !this.gpPauseWasHeld;

    this.gpJumpWasHeld = jumpHeld;
    this.gpDashWasHeld = dashHeld;
    this.gpShiftWasHeld = shiftHeld;
    this.gpRestartWasHeld = restartHeld;
    this.gpPauseWasHeld = pauseHeld;

    if (jumpPressed || dashPressed || shiftPressed || Math.abs(moveX) > 0.1) {
      this.onUserGesture?.();
    }

    return {
      moveX,
      moveY,
      jumpHeld,
      jumpPressed,
      jumpReleased,
      dashPressed,
      shiftPressed,
      restartPressed,
      pausePressed,
    };
  }

  public setTwoPlayerSources(p1: PlayerInputSource | 'any', p2: PlayerInputSource): void {
    this.p1Source = p1;
    this.p2Source = p2;
    this.p1Edge = { jump: false, dash: false, shift: false };
    this.p2Edge = { jump: false, dash: false, shift: false };
    this.clearQueues();
  }

  private readIsolatedSource(source: PlayerInputSource, edge: SourceEdgeState): InputState {
    if (!this.enabled) {
      edge.jump = false;
      edge.dash = false;
      edge.shift = false;
      return {
        moveX: 0,
        moveY: 0,
        jumpHeld: false,
        jumpPressed: false,
        jumpReleased: false,
        dashPressed: false,
        shiftPressed: false,
        restartPressed: false,
        pausePressed: false,
        anyActionPressed: false,
      };
    }

    let moveX = 0;
    let moveY = 0;
    let jumpHeld = false;
    let dashHeld = false;
    let shiftHeld = false;
    let restartPressed = false;
    let pausePressed = false;

    if (source === 'wasd') {
      moveX = (this.keysHeld.has('KeyD') ? 1 : 0) - (this.keysHeld.has('KeyA') ? 1 : 0);
      moveY = (this.keysHeld.has('KeyS') ? 1 : 0) - (this.keysHeld.has('KeyW') ? 1 : 0);
      jumpHeld = this.keysHeld.has('Space') || this.keysHeld.has('KeyZ') || this.keysHeld.has('KeyW');
      shiftHeld = this.keysHeld.has('ShiftLeft') || this.keysHeld.has('KeyX');
      dashHeld = this.keysHeld.has('KeyC') || this.keysHeld.has('KeyE');
    } else if (source === 'arrows') {
      moveX = (this.keysHeld.has('ArrowRight') ? 1 : 0) - (this.keysHeld.has('ArrowLeft') ? 1 : 0);
      moveY = (this.keysHeld.has('ArrowDown') ? 1 : 0) - (this.keysHeld.has('ArrowUp') ? 1 : 0);
      jumpHeld =
        this.keysHeld.has('ArrowUp') ||
        this.keysHeld.has('Enter') ||
        this.keysHeld.has('Period');
      shiftHeld = this.keysHeld.has('ShiftRight') || this.keysHeld.has('KeyK');
      dashHeld = this.keysHeld.has('KeyL') || this.keysHeld.has('Semicolon');
    } else {
      const targetSlot = source === 'pad0' ? 0 : 1;
      const pad = realPads()[targetSlot];
      if (pad) {
        const ax = pad.axes[0] ?? 0;
        const ay = pad.axes[1] ?? 0;
        if (Math.abs(ax) > GAMEPAD_DEADZONE) {
          moveX = Math.sign(ax) * Math.min(1, (Math.abs(ax) - GAMEPAD_DEADZONE) / (1 - GAMEPAD_DEADZONE));
        }
        if (Math.abs(ay) > GAMEPAD_DEADZONE) {
          moveY = Math.sign(ay) * Math.min(1, (Math.abs(ay) - GAMEPAD_DEADZONE) / (1 - GAMEPAD_DEADZONE));
        }
        if (pad.buttons[14]?.pressed) moveX = -1;
        if (pad.buttons[15]?.pressed) moveX = 1;
        if (pad.buttons[12]?.pressed) moveY = -1;
        if (pad.buttons[13]?.pressed) moveY = 1;

        const btnVal = (idx: number) =>
          (pad.buttons[idx]?.value ?? 0) > 0.35 || Boolean(pad.buttons[idx]?.pressed);
        const m = this.gamepadConfig.mapping;
        jumpHeld = m.jump.some(btnVal);
        shiftHeld = m.shift.some(btnVal);
        dashHeld = m.dash.some(btnVal);
        if (source === 'pad0') {
          const rHeld = m.restart.some(btnVal);
          const pHeld = m.pause.some(btnVal);
          restartPressed = rHeld && !this.gpRestartWasHeld;
          pausePressed = pHeld && !this.gpPauseWasHeld;
          this.gpRestartWasHeld = rHeld;
          this.gpPauseWasHeld = pHeld;
        }
      }
    }

    const jumpPressed = jumpHeld && !edge.jump;
    const jumpReleased = !jumpHeld && edge.jump;
    const shiftPressed = shiftHeld && !edge.shift;
    const dashPressed = dashHeld && !edge.dash;
    edge.jump = jumpHeld;
    edge.shift = shiftHeld;
    edge.dash = dashHeld;

    if (jumpPressed || dashPressed || shiftPressed || Math.abs(moveX) > 0.1) {
      this.onUserGesture?.();
    }

    return {
      moveX,
      moveY,
      jumpHeld,
      jumpPressed,
      jumpReleased,
      dashPressed,
      shiftPressed,
      restartPressed,
      pausePressed,
      anyActionPressed: jumpPressed || dashPressed || shiftPressed || Math.abs(moveX) > 0.1,
    };
  }

  public consumeTickP2(): InputState {
    return this.readIsolatedSource(this.p2Source, this.p2Edge);
  }

  public consumeTick(): InputState {
    // In 2-player mode, isolate Player 1 strictly to their chosen input source!
    if (this.p1Source !== 'any') {
      const p1 = this.readIsolatedSource(this.p1Source, this.p1Edge);
      p1.restartPressed = p1.restartPressed || this.restartQueued;
      p1.pausePressed = p1.pausePressed || this.pauseQueued;
      this.clearQueues();
      return p1;
    }
    const left = Array.from(LEFT_KEYS).some((k) => this.keysHeld.has(k));
    const right = Array.from(RIGHT_KEYS).some((k) => this.keysHeld.has(k));
    const up = Array.from(UP_KEYS).some((k) => this.keysHeld.has(k));
    const down = Array.from(DOWN_KEYS).some((k) => this.keysHeld.has(k));
    const kbMoveX = (right ? 1 : 0) - (left ? 1 : 0);
    const kbMoveY = (down ? 1 : 0) - (up ? 1 : 0);
    const kbJumpHeld = Array.from(JUMP_KEYS).some((k) => this.keysHeld.has(k));

    const touchJumpPressed = this.touchJumpHeld && !this.touchJumpWasHeld;
    const touchJumpReleased = !this.touchJumpHeld && this.touchJumpWasHeld;
    const touchDashPressed = this.touchDashHeld && !this.touchDashWasHeld;
    const touchShiftPressed = this.touchShiftHeld && !this.touchShiftWasHeld;
    this.touchJumpWasHeld = this.touchJumpHeld;
    this.touchDashWasHeld = this.touchDashHeld;
    this.touchShiftWasHeld = this.touchShiftHeld;

    const gp = this.enabled
      ? this.readGamepad()
      : {
          moveX: 0,
          moveY: 0,
          jumpHeld: false,
          jumpPressed: false,
          jumpReleased: false,
          dashPressed: false,
          shiftPressed: false,
          restartPressed: false,
          pausePressed: false,
        };
    const moveX =
      Math.abs(kbMoveX) > 0
        ? kbMoveX
        : Math.abs(this.touchMoveX) > 0
        ? this.touchMoveX
        : gp.moveX;
    const moveY =
      Math.abs(kbMoveY) > 0
        ? kbMoveY
        : Math.abs(this.touchMoveY) > 0
        ? this.touchMoveY
        : gp.moveY;
    const jumpHeld = kbJumpHeld || this.touchJumpHeld || gp.jumpHeld;
    const jumpPressed = this.jumpQueued || touchJumpPressed || gp.jumpPressed;
    const jumpReleased = this.jumpReleaseQueued || touchJumpReleased || gp.jumpReleased;
    const dashPressed = this.dashQueued || touchDashPressed || gp.dashPressed;
    const shiftPressed = this.shiftQueued || touchShiftPressed || gp.shiftPressed;
    const restartPressed = this.restartQueued || gp.restartPressed;
    const pausePressed = this.pauseQueued || gp.pausePressed;
    const anyActionPressed =
      this.anyActionQueued ||
      jumpPressed ||
      dashPressed ||
      shiftPressed ||
      Math.abs(moveX) > 0.1;

    this.clearQueues();

    return {
      moveX,
      moveY,
      jumpHeld,
      jumpPressed,
      jumpReleased,
      dashPressed,
      shiftPressed,
      restartPressed,
      pausePressed,
      anyActionPressed,
    };
  }
}
