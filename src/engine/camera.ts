import {
  CAMERA_LOOKAHEAD_X,
  CAMERA_SMOOTH_X,
  CAMERA_SMOOTH_Y,
  INTERNAL_HEIGHT,
  INTERNAL_WIDTH,
  TILE_SIZE,
} from './constants';
import type { LevelData, PlayerState } from './types';

export interface CameraState {
  x: number;
  y: number;
  lookX: number;
  peekY: number;
}

export function createCamera(level: LevelData, player: PlayerState): CameraState {
  const cam: CameraState = {
    x: 0,
    y: 0,
    lookX: player.facing * CAMERA_LOOKAHEAD_X,
    peekY: 0,
  };
  snapCameraToPlayer(cam, level, player);
  return cam;
}

function getBounds(level: LevelData): { maxX: number; maxY: number } {
  const worldW = level.cols * TILE_SIZE;
  const worldH = level.rows * TILE_SIZE;
  return {
    maxX: Math.max(0, worldW - INTERNAL_WIDTH),
    maxY: Math.max(0, worldH - INTERNAL_HEIGHT),
  };
}

export function snapCameraToPlayer(
  cam: CameraState,
  level: LevelData,
  player: PlayerState
): void {
  const { maxX, maxY } = getBounds(level);
  cam.lookX = player.facing * (maxX > 0 ? CAMERA_LOOKAHEAD_X : 0);
  const targetX = player.x + player.w / 2 + cam.lookX - INTERNAL_WIDTH / 2;
  const targetY = player.y + player.h / 2 - INTERNAL_HEIGHT / 2;
  cam.x = Math.max(0, Math.min(maxX, targetX));
  cam.y = Math.max(0, Math.min(maxY, targetY));
}

export function updateCamera(
  cam: CameraState,
  level: LevelData,
  player: PlayerState,
  dt: number,
  lookYInput = 0,
  /** Shows more of what is above (less than 0) or below while nobody looks up or down on purpose */
  lift = 0
): void {
  const { maxX, maxY } = getBounds(level);
  if (maxX === 0 && maxY === 0) {
    cam.x = 0;
    cam.y = 0;
    cam.peekY = 0;
    return;
  }

  const desiredLook =
    Math.abs(player.vx) > 25
      ? Math.sign(player.vx) * CAMERA_LOOKAHEAD_X
      : player.facing * (CAMERA_LOOKAHEAD_X * 0.6);
  const lookBlend = 1 - Math.exp(-3.8 * dt);
  cam.lookX += (desiredLook - cam.lookX) * lookBlend;

  // Smooth Camera Look Up / Down Peek (±110px when holding Up/Down while standing still)
  const canPeek = player.grounded && Math.abs(player.vx) < 30 && Math.abs(lookYInput) > 0.25;
  const desiredPeekY = canPeek ? Math.sign(lookYInput) * 110 : lift;
  const peekBlend = 1 - Math.exp(-(canPeek ? 5.5 : lift ? 2.4 : Math.abs(lookYInput) > 0.25 ? 7.5 : 4.5) * dt);
  cam.peekY += (desiredPeekY - cam.peekY) * peekBlend;

  const targetX = Math.max(
    0,
    Math.min(maxX, player.x + player.w / 2 + cam.lookX - INTERNAL_WIDTH / 2)
  );
  const targetY = Math.max(
    0,
    Math.min(maxY, player.y + player.h / 2 + cam.peekY - INTERNAL_HEIGHT / 2)
  );

  const bx = 1 - Math.exp(-CAMERA_SMOOTH_X * dt);
  const by = 1 - Math.exp(-CAMERA_SMOOTH_Y * dt);
  cam.x += (targetX - cam.x) * bx;
  cam.y += (targetY - cam.y) * by;
}
