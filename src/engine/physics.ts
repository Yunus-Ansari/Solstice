import {
  AIR_ACCEL,
  AIR_DRAG,
  BOUNCE_COOLDOWN,
  BOUNCE_VEL,
  CORNER_CORRECTION_PX,
  COYOTE_TIME,
  DASH_BURST,
  DASH_COOLDOWN,
  DASH_DURATION,
  DASH_EASE,
  DASH_END_SPEED_RATIO,
  DASH_SPEED,
  GRAVITY_FALL,
  GRAVITY_RISE,
  GROUND_ACCEL,
  GROUND_FRICTION,
  ICE_ACCEL,
  ICE_FRICTION,
  JUMP_BUFFER_TIME,
  JUMP_VEL,
  MAX_FALL_SPEED,
  MAX_RUN_SPEED,
  PHASE_COOLDOWN,
  PHASE_NUDGE_PX,
  PLAYER_HEIGHT,
  PLAYER_WIDTH,
  SCARF_SEGMENTS,
  SCARF_SEGMENT_LENGTH,
  TILE_SIZE,
  UPDRAFT_ACCEL,
  UPDRAFT_MAX_RISE,
  VARIABLE_JUMP_CUT,
  WALL_COYOTE_TIME,
  WALL_JUMP_LOCK_TIME,
  WALL_JUMP_VX,
  WALL_JUMP_VY,
  WALL_SLIDE_MAX_SPEED,
  RIVER_AGAINST,
  RIVER_ALONG,
  RIVER_PULL,
  RIVER_SPEED,
  WATER_ACCEL,
  WATER_BREACH_VEL,
  WATER_DRAG,
  WATER_EDGE_STEP_PX,
  WATER_GRAVITY,
  WATER_DIVE_VEL,
  WATER_RISE_VEL,
  WATER_SINK,
  WATER_MAX_SPEED,
  WATER_SWIM_VEL,
} from './constants';
import { RUINS_STAND } from './ruins';
import type { Platform } from './statues';
import type {
  CrumbleBlockState,
  DashOrbState,
  InputState,
  LevelData,
  PhysicsEvents,
  PlayerState,
  Reality,
  ShardCoord,
  TileType,
} from './types';

export function isTileSolid(
  tile: TileType,
  reality: Reality,
  crumbleMap?: Map<string, CrumbleBlockState>,
  col?: number,
  row?: number
): boolean {
  if (tile === 'UNIVERSAL_SOLID' || tile === 'SEALED_GATE') return true;
  if (tile === 'CRUMBLE_BLOCK') {
    if (!crumbleMap || col === undefined || row === undefined) return true;
    const st = crumbleMap.get(`${col},${row}`);
    return !st || st.state !== 'broken';
  }
  if (tile === 'BREAKABLE_WALL') {
    if (!crumbleMap || col === undefined || row === undefined) return true;
    const st = crumbleMap.get(`${col},${row}`);
    return !st || st.state !== 'broken';
  }
  if (tile === 'LOCKED_GATE') {
    return !crumbleMap?.has('__gates_open__');
  }
  if (tile === 'SOLAR_SOLID') return reality === 'solar';
  if (tile === 'ECLIPSE_SOLID') return reality === 'eclipse';
  // Physically intuitive desert duality: Oasis Water in Solar <-> Glacial Solid Ice in Eclipse!
  if (isWater(tile)) return reality === 'eclipse';
  if (tile === 'SUN_DOOR') return reality === 'eclipse';
  if (tile === 'SHADOW_GAP') return reality === 'solar';
  if (tile === 'RUIN_STONE') return reality === 'eclipse' && Boolean(crumbleMap?.has(RUINS_STAND));
  return false;
}

/** Ponds and rivers alike: water in the Sun, ice in the Moon */
export function isWater(tile: TileType): boolean {
  return tile === 'WATER_ICE' || tile === 'RIVER_LEFT' || tile === 'RIVER_RIGHT';
}

/** Which way the water runs: -1 left, 1 right, 0 where it stands still */
export function flowOf(tile: TileType): -1 | 0 | 1 {
  return tile === 'RIVER_LEFT' ? -1 : tile === 'RIVER_RIGHT' ? 1 : 0;
}

export function isTileWater(tile: TileType, reality: Reality): boolean {
  return isWater(tile) && reality === 'solar';
}

export function isTileIce(tile: TileType, reality: Reality): boolean {
  return isWater(tile) && reality === 'eclipse';
}

export function isTileUpdraft(tile: TileType, reality: Reality): boolean {
  return tile === 'THERMAL_UPDRAFT' && reality === 'solar';
}

export function isTileSpike(tile: TileType, reality: Reality): boolean {
  if (tile === 'THORNS') return true;
  if (tile === 'SOLAR_SPIKE') return reality === 'solar';
  if (tile === 'ECLIPSE_SPIKE') return reality === 'eclipse';
  return false;
}

export function isTileBouncePad(tile: TileType, reality: Reality): boolean {
  if (tile === 'SOLAR_SPIKE') return reality === 'eclipse';
  if (tile === 'ECLIPSE_SPIKE') return reality === 'solar';
  return false;
}

export function isShardActive(
  tile: 'SHARD_SOLAR' | 'SHARD_ECLIPSE' | 'SHARD_UNIVERSAL',
  reality: Reality
): boolean {
  if (tile === 'SHARD_UNIVERSAL') return true;
  if (tile === 'SHARD_SOLAR') return reality === 'solar';
  return reality === 'eclipse';
}

export function getTileAt(level: LevelData, col: number, row: number): TileType {
  if (col < 0 || col >= level.cols) return 'UNIVERSAL_SOLID';
  if (row < 0) return 'UNIVERSAL_SOLID';
  if (row >= level.rows) return 'EMPTY'; // Falling out bottom causes pit death
  return level.tiles[row]?.[col] ?? 'EMPTY';
}

export function findSpawnTile(level: LevelData): { col: number; row: number } {
  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      if (level.tiles[r][c] === 'SPAWN') return { col: c, row: r };
    }
  }
  return { col: 2, row: level.rows - 3 };
}

export function createPlayerAt(spawnCol: number, spawnRow: number): PlayerState {
  const x = spawnCol * TILE_SIZE + (TILE_SIZE - PLAYER_WIDTH) / 2;
  const y = (spawnRow + 1) * TILE_SIZE - PLAYER_HEIGHT;
  const scarf = [];
  for (let i = 0; i < SCARF_SEGMENTS; i++) {
    scarf.push({ x: x + PLAYER_WIDTH / 2 - i * SCARF_SEGMENT_LENGTH, y: y + 10 });
  }
  return {
    x,
    y,
    w: PLAYER_WIDTH,
    h: PLAYER_HEIGHT,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: false,
    wallDir: 0,
    wallSliding: false,
    coyoteTimer: 0,
    wallCoyoteTimer: 0,
    lastWallDir: 0,
    jumpBufferTimer: 0,
    wallJumpLockTimer: 0,
    wallJumpDir: 0,
    phaseCooldownTimer: 0,
    bounceCooldownTimer: 0,
    thrown: false,
    dashAvailable: true,
    dashTimer: 0,
    dashCooldownTimer: 0,
    dashDirX: 1,
    dashDirY: 0,
    inPhaseLock: false,
    inWater: false,
    onIce: false,
    inUpdraft: false,
    phaseLockDenyTimer: 0,
    dead: false,
    deathTimer: 0,
    deathCause: null,
    deathX: x + PLAYER_WIDTH / 2,
    deathY: y + PLAYER_HEIGHT / 2,
    squashX: 1,
    squashY: 1,
    runCycle: 0,
    footstepTimer: 0,
    wallSparkTimer: 0,
    scarf,
  };
}

function aabbOverlaps(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export function overlapsSolid(
  level: LevelData,
  x: number,
  y: number,
  w: number,
  h: number,
  reality: Reality,
  crumbleMap?: Map<string, CrumbleBlockState>
): boolean {
  const minCol = Math.floor(x / TILE_SIZE);
  const maxCol = Math.floor((x + w - 0.001) / TILE_SIZE);
  const minRow = Math.floor(y / TILE_SIZE);
  const maxRow = Math.floor((y + h - 0.001) / TILE_SIZE);

  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      if (isTileSolid(getTileAt(level, c, r), reality, crumbleMap, c, r)) {
        return true;
      }
    }
  }
  return false;
}

export function isInsidePhaseLock(
  level: LevelData,
  x: number,
  y: number,
  w: number,
  h: number
): boolean {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const col = Math.floor(cx / TILE_SIZE);
  const row = Math.floor(cy / TILE_SIZE);
  return getTileAt(level, col, row) === 'PHASE_LOCK_ZONE';
}

export interface PhaseShiftResult {
  status: 'shifted' | 'nudged' | 'shattered' | 'blocked_lock' | 'blocked_cooldown';
  newReality: Reality;
  dx: number;
  dy: number;
}

/**
 * Attempts to flip reality with the mandatory anti-stuck / phase-crush rule:
 * - Overlap <= 6px from nearest open edge: smoothly nudge out.
 * - Overlap > 6px (deeply inside solid): trigger phase-shatter death.
 */
export function attemptPhaseShift(
  player: PlayerState,
  level: LevelData,
  currentReality: Reality,
  crumbleMap?: Map<string, CrumbleBlockState>
): PhaseShiftResult {
  if (player.phaseCooldownTimer > 0) {
    return { status: 'blocked_cooldown', newReality: currentReality, dx: 0, dy: 0 };
  }
  if (isInsidePhaseLock(level, player.x, player.y, player.w, player.h)) {
    return { status: 'blocked_lock', newReality: currentReality, dx: 0, dy: 0 };
  }

  const nextReality: Reality = currentReality === 'solar' ? 'eclipse' : 'solar';

  if (!overlapsSolid(level, player.x, player.y, player.w, player.h, nextReality, crumbleMap)) {
    return { status: 'shifted', newReality: nextReality, dx: 0, dy: 0 };
  }

  // Search nearest open edge within PHASE_NUDGE_PX (prefer shortest cardinal nudge, then corner)
  let bestDx = 0;
  let bestDy = 0;
  let bestDist = Infinity;
  let found = false;

  for (let d = 1; d <= PHASE_NUDGE_PX; d++) {
    const candidates: Array<[number, number]> = [
      [0, -d], // up
      [-d, 0], // left
      [d, 0], // right
      [0, d], // down
    ];
    for (const [dx, dy] of candidates) {
      if (
        !overlapsSolid(
          level,
          player.x + dx,
          player.y + dy,
          player.w,
          player.h,
          nextReality,
          crumbleMap
        )
      ) {
        return { status: 'nudged', newReality: nextReality, dx, dy };
      }
    }
  }

  // Small combined corner nudge (both axes <= PHASE_NUDGE_PX)
  for (let dy = -PHASE_NUDGE_PX; dy <= PHASE_NUDGE_PX; dy++) {
    for (let dx = -PHASE_NUDGE_PX; dx <= PHASE_NUDGE_PX; dx++) {
      if (dx === 0 && dy === 0) continue;
      const dist = Math.hypot(dx, dy);
      if (dist > PHASE_NUDGE_PX || dist >= bestDist) continue;
      if (
        !overlapsSolid(
          level,
          player.x + dx,
          player.y + dy,
          player.w,
          player.h,
          nextReality,
          crumbleMap
        )
      ) {
        bestDist = dist;
        bestDx = dx;
        bestDy = dy;
        found = true;
      }
    }
  }

  if (found) {
    return { status: 'nudged', newReality: nextReality, dx: bestDx, dy: bestDy };
  }

  return { status: 'shattered', newReality: nextReality, dx: 0, dy: 0 };
}

function approach(current: number, target: number, maxDelta: number): number {
  if (current < target) return Math.min(current + maxDelta, target);
  if (current > target) return Math.max(current - maxDelta, target);
  return target;
}

export function createEmptyEvents(): PhysicsEvents {
  return {
    jumped: false,
    wallJumped: false,
    landed: false,
    landImpact: 0,
    bounced: false,
    bounceX: 0,
    bounceY: 0,
    dashed: false,
    dashDirX: 0,
    dashDirY: 0,
    crumbledKeys: [],
    refilledOrb: null,
    checkpointHit: null,
    enteredWater: false,
    exitedWater: false,
    shifted: false,
    shiftDenied: false,
    shiftNudged: false,
    died: false,
    deathCause: null,
    collectedShards: [],
    collectedRelic: null,
    reachedPortal: false,
    footstep: false,
    wallSpark: false,
  };
}

export function stepPlayerPhysics(
  player: PlayerState,
  input: InputState,
  level: LevelData,
  realityRef: { value: Reality },
  shards: ShardCoord[],
  dt: number,
  world?: {
    crumbleMap?: Map<string, CrumbleBlockState>;
    dashOrbs?: DashOrbState[];
    /** Things that can be stood on from above, such as a walking statue */
    platforms?: Platform[];
  }
): PhysicsEvents {
  const events = createEmptyEvents();
  const crumbleMap = world?.crumbleMap;
  const dashOrbs = world?.dashOrbs;

  if (player.dead) {
    return events;
  }

  // Tick timers
  if (player.phaseCooldownTimer > 0) player.phaseCooldownTimer = Math.max(0, player.phaseCooldownTimer - dt);
  if (player.bounceCooldownTimer > 0) player.bounceCooldownTimer = Math.max(0, player.bounceCooldownTimer - dt);
  if (player.dashCooldownTimer > 0) player.dashCooldownTimer = Math.max(0, player.dashCooldownTimer - dt);
  if (player.phaseLockDenyTimer > 0) player.phaseLockDenyTimer = Math.max(0, player.phaseLockDenyTimer - dt);
  if (player.wallJumpLockTimer > 0) player.wallJumpLockTimer = Math.max(0, player.wallJumpLockTimer - dt);
  if (player.coyoteTimer > 0) player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  if (player.wallCoyoteTimer > 0) player.wallCoyoteTimer = Math.max(0, player.wallCoyoteTimer - dt);
  if (player.jumpBufferTimer > 0) player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);

  player.inPhaseLock = isInsidePhaseLock(level, player.x, player.y, player.w, player.h);
  const wasInWater = player.inWater;

  // Handle phase shift first so players can shift & jump/dash/bounce seamlessly on the same tick
  if (input.shiftPressed) {
    const result = attemptPhaseShift(player, level, realityRef.value, crumbleMap);
    if (result.status === 'blocked_lock') {
      player.phaseLockDenyTimer = 0.35;
      events.shiftDenied = true;
    } else if (result.status === 'shifted' || result.status === 'nudged') {
      realityRef.value = result.newReality;
      player.x += result.dx;
      player.y += result.dy;
      player.phaseCooldownTimer = PHASE_COOLDOWN;
      player.squashX = 0.86;
      player.squashY = 1.16;
      events.shifted = true;
      events.shiftNudged = result.status === 'nudged';
      player.grounded = overlapsSolid(
        level,
        player.x,
        player.y + 1,
        player.w,
        player.h,
        realityRef.value,
        crumbleMap
      );
      if (player.grounded) {
        player.coyoteTimer = COYOTE_TIME;
        player.dashAvailable = true;
        if (player.vy > 0) player.vy = 0;
      }
    } else if (result.status === 'shattered') {
      realityRef.value = result.newReality;
      events.died = true;
      events.deathCause = 'phase_shatter';
      return events;
    }
  }

  const reality = realityRef.value;

  // Query dual-reality media at player center / feet / head
  const medCol = Math.floor((player.x + player.w / 2) / TILE_SIZE);
  const medRow = Math.floor((player.y + player.h / 2) / TILE_SIZE);
  const headRow = Math.floor((player.y + 3) / TILE_SIZE);
  const footRow = Math.floor((player.y + player.h - 3) / TILE_SIZE);
  const footTile = getTileAt(
    level,
    medCol,
    Math.floor((player.y + player.h + 1.5) / TILE_SIZE)
  );
  const centerTile = getTileAt(level, medCol, medRow);
  const headTile = getTileAt(level, medCol, headRow);
  const lowerBodyTile = getTileAt(level, medCol, footRow);
  const centerInWater = isTileWater(centerTile, reality);
  const headInWater = isTileWater(headTile, reality);
  const feetInWater = isTileWater(lowerBodyTile, reality);
  // Keep player considered in water when wading/entering, but cleanly release on an upward breach leap
  player.inWater = centerInWater || (feetInWater && player.vy > -180);
  const stream = player.inWater ? flowOf(centerTile) || flowOf(lowerBodyTile) : 0;
  const aboveCenterRow = medRow - 1;
  const tileAboveWater = getTileAt(level, medCol, aboveCenterRow);
  const atWaterSurface =
    player.inWater &&
    (!headInWater || (!isTileWater(tileAboveWater, reality) && !isTileSolid(tileAboveWater, reality, crumbleMap, medCol, aboveCenterRow) && (player.y - aboveCenterRow * TILE_SIZE) <= TILE_SIZE + 8));
  player.onIce = player.grounded && isTileIce(footTile, reality);
  player.inUpdraft = isTileUpdraft(centerTile, reality) || isTileUpdraft(getTileAt(level, medCol, Math.floor((player.y + player.h - 2) / TILE_SIZE)), reality);

  if (player.inWater && !wasInWater) {
    events.enteredWater = true;
    // A river gives no new dash, or one could dash across it bit by bit
    if (stream === 0) player.dashAvailable = true;
    if (player.vy > -120) {
      player.vy *= 0.45; // Soft splash deceleration only when entering, never killing a breach leap
    }
  } else if (!player.inWater && wasInWater) {
    events.exitedWater = true;
  }

  // Handle crisp 8-way Air Dash (C / L / E / LB / LT)
  if (input.dashPressed && player.dashAvailable && player.dashCooldownTimer <= 0 && player.dashTimer <= 0) {
    let dx = Math.abs(input.moveX) > 0.15 ? Math.sign(input.moveX) : 0;
    let dy = Math.abs(input.moveY) > 0.15 ? Math.sign(input.moveY) : 0;
    if (dx === 0 && dy === 0) dx = player.facing;
    const len = Math.hypot(dx, dy) || 1;
    player.dashDirX = dx / len;
    player.dashDirY = dy / len;
    player.dashTimer = DASH_DURATION;
    player.dashCooldownTimer = DASH_COOLDOWN;
    player.dashAvailable = false;
    player.vx = player.dashDirX * DASH_SPEED * DASH_BURST;
    player.vy = player.dashDirY * DASH_SPEED * DASH_BURST;
    if (dx !== 0) player.facing = dx > 0 ? 1 : -1;
    player.squashX = Math.abs(dx) > Math.abs(dy) ? 1.38 : 0.72;
    player.squashY = Math.abs(dx) > Math.abs(dy) ? 0.72 : 1.38;
    player.grounded = false;
    player.wallSliding = false;
    events.dashed = true;
    events.dashDirX = player.dashDirX;
    events.dashDirY = player.dashDirY;
  }

  const isDashing = player.dashTimer > 0;
  if (isDashing) {
    player.dashTimer = Math.max(0, player.dashTimer - dt);
    // Bursts forward, then eases off
    const progress = Math.max(0, 1 - player.dashTimer / DASH_DURATION);
    const speed = DASH_SPEED * (DASH_BURST - DASH_EASE * progress);
    player.vx = player.dashDirX * speed;
    player.vy = player.dashDirY * speed;
    if (player.dashTimer === 0) {
      // Smooth carry-over velocity out of dash
      player.vx = player.dashDirX * DASH_SPEED * DASH_END_SPEED_RATIO;
      player.vy = player.dashDirY * DASH_SPEED * (player.dashDirY < 0 ? 0.56 : 0.72);
    }
  } else {
    // Buffer jump input
    if (input.jumpPressed) {
      player.jumpBufferTimer = JUMP_BUFFER_TIME;
    }

    // Horizontal velocity update (brief momentum blend after wall jump; ice slide; water damping)
    const maxHoriz = player.inWater ? WATER_MAX_SPEED : MAX_RUN_SPEED;
    const targetVx = input.moveX * maxHoriz;
    if (Math.abs(input.moveX) > 0.05 && player.wallJumpLockTimer <= 0.04) {
      player.facing = input.moveX > 0 ? 1 : -1;
    }

    if (player.wallJumpLockTimer > 0) {
      const blendFactor = 1 - player.wallJumpLockTimer / WALL_JUMP_LOCK_TIME;
      if (Math.abs(input.moveX) > 0.05) {
        player.vx = approach(player.vx, targetVx, AIR_ACCEL * (0.25 + 0.75 * blendFactor) * dt);
      }
    } else if (stream !== 0) {
      const along = input.moveX * stream > 0;
      player.vx = approach(player.vx, stream * RIVER_SPEED + input.moveX * (along ? RIVER_ALONG : RIVER_AGAINST), RIVER_PULL * dt);
    } else if (player.inWater) {
      const rate = Math.abs(input.moveX) > 0.05 ? WATER_ACCEL : WATER_DRAG;
      player.vx = approach(player.vx, targetVx, rate * dt);
    } else if (player.onIce) {
      const rate = Math.abs(input.moveX) > 0.05 ? ICE_ACCEL : ICE_FRICTION;
      player.vx = approach(player.vx, targetVx, rate * dt);
    } else if (player.grounded) {
      const rate = Math.abs(input.moveX) > 0.05 ? GROUND_ACCEL : GROUND_FRICTION;
      player.vx = approach(player.vx, targetVx, rate * dt);
    } else {
      const rate = Math.abs(input.moveX) > 0.05 ? AIR_ACCEL : AIR_DRAG;
      player.vx = approach(player.vx, targetVx, rate * dt);
    }

    // Wall detection (before jumping so wall-jumps respond cleanly)
    const touchingLeft = overlapsSolid(level, player.x - 1.5, player.y + 3, 2, player.h - 6, reality, crumbleMap);
    const touchingRight = overlapsSolid(
      level,
      player.x + player.w - 0.5,
      player.y + 3,
      2,
      player.h - 6,
      reality,
      crumbleMap
    );
    player.wallDir = touchingLeft ? -1 : touchingRight ? 1 : 0;
    if (player.wallDir !== 0 && !player.grounded) {
      player.wallCoyoteTimer = WALL_COYOTE_TIME;
      player.lastWallDir = player.wallDir;
    }

    // Consume jump buffer (water breach leap / swim stroke / ground jump / wall jump)
    if (player.inWater && (input.jumpPressed || input.jumpHeld || player.jumpBufferTimer > 0)) {
      const pressingIntoEdge =
        (input.moveX > 0.1 && player.wallDir === 1) ||
        (input.moveX < -0.1 && player.wallDir === -1);
      // There is nothing to push off from in a river, except its banks
      const canBreachLeap =
        (atWaterSurface || player.grounded || (pressingIntoEdge && !headInWater)) &&
        (stream === 0 || player.wallDir !== 0);

      if (canBreachLeap && (input.jumpPressed || player.jumpBufferTimer > 0 || pressingIntoEdge || (input.jumpHeld && player.vy > -180 && atWaterSurface))) {
        player.vy = WATER_BREACH_VEL;
        player.grounded = false;
        player.coyoteTimer = 0;
        player.jumpBufferTimer = 0;
        player.inWater = false;
        player.squashX = 0.78;
        player.squashY = 1.24;
        events.jumped = true;
      } else {
        player.vy = approach(player.vy, stream !== 0 && atWaterSurface ? 0 : WATER_SWIM_VEL, 1950 * dt);
        player.grounded = false;
        player.jumpBufferTimer = 0;
        if (input.jumpPressed) {
          player.squashX = 0.85;
          player.squashY = 1.18;
          events.jumped = true;
        }
      }
    } else if (player.jumpBufferTimer > 0) {
      if (player.grounded || player.coyoteTimer > 0) {
        player.vy = JUMP_VEL;
        player.thrown = false;
        player.grounded = false;
        player.coyoteTimer = 0;
        player.jumpBufferTimer = 0;
        player.squashX = 0.76;
        player.squashY = 1.28;
        events.jumped = true;
      } else if (player.wallDir !== 0 || player.wallCoyoteTimer > 0) {
        const wDir = player.wallDir !== 0 ? player.wallDir : player.lastWallDir;
        if (wDir !== 0) {
          const launchDir: 1 | -1 = wDir === 1 ? -1 : 1;
          player.vx = launchDir * WALL_JUMP_VX;
          player.vy = WALL_JUMP_VY;
          player.thrown = false;
          player.facing = launchDir;
          player.wallJumpLockTimer = WALL_JUMP_LOCK_TIME;
          player.wallJumpDir = launchDir;
          player.wallCoyoteTimer = 0;
          player.jumpBufferTimer = 0;
          player.wallSliding = false;
          player.squashX = 0.74;
          player.squashY = 1.26;
          events.wallJumped = true;
        }
      }
    }

    // Variable jump height cut. A flower's throw is never cut: letting go of the jump that
    // landed on it used to take three quarters of the height away
    if (player.vy >= 0) player.thrown = false;
    if (input.jumpReleased && player.vy < 0 && !player.thrown) {
      player.vy *= VARIABLE_JUMP_CUT;
    }

    // Determine wall slide state
    const pressingIntoWall =
      (player.wallDir === -1 && input.moveX < -0.1) || (player.wallDir === 1 && input.moveX > 0.1);
    player.wallSliding =
      !player.grounded && player.wallDir !== 0 && player.vy > 0 && (pressingIntoWall || player.wallSliding);

    // Gravity (Oasis water buoyancy / Solar thermal updraft / normal asymmetric fall)
    if (player.inWater) {
      if (!input.jumpHeld) {
        if (input.moveY > 0.3) {
          player.vy = approach(player.vy, WATER_DIVE_VEL, 1300 * dt);
        } else if (input.moveY < -0.3) {
          // Up brings you to the surface and keeps you there; only a jump leaves the water
          player.vy = approach(player.vy, atWaterSurface ? 0 : WATER_RISE_VEL, 1500 * dt);
        } else {
          player.vy = approach(player.vy, WATER_SINK, WATER_GRAVITY * dt);
        }
      }
    } else if (player.inUpdraft) {
      player.vy = Math.max(UPDRAFT_MAX_RISE, player.vy - UPDRAFT_ACCEL * dt);
      player.dashAvailable = true;
    } else {
      const gravity = player.vy < 0 ? GRAVITY_RISE : GRAVITY_FALL;
      player.vy = Math.min(player.vy + gravity * dt, MAX_FALL_SPEED);
    }

    if (player.wallSliding && player.vy > WALL_SLIDE_MAX_SPEED) {
      player.vy = WALL_SLIDE_MAX_SPEED;
    }
  }

  // Horizontal move & collision resolution (with forgiving lip step-up when leaving water)
  const moveDx = player.vx * dt;
  const xStepDir = Math.sign(moveDx);
  player.x += moveDx;
  if (overlapsSolid(level, player.x, player.y, player.w, player.h, reality, crumbleMap)) {
    let steppedUp = false;
    if ((wasInWater || player.inWater || atWaterSurface) && xStepDir !== 0 && (player.vy < 0 || input.jumpHeld)) {
      for (let step = 1; step <= WATER_EDGE_STEP_PX; step++) {
        if (!overlapsSolid(level, player.x, player.y - step, player.w, player.h, reality, crumbleMap)) {
          player.y -= step;
          steppedUp = true;
          break;
        }
      }
    }
    if (!steppedUp) {
      if (xStepDir > 0) {
        const col = Math.floor((player.x + player.w - 0.001) / TILE_SIZE);
        player.x = col * TILE_SIZE - player.w;
      } else if (xStepDir < 0) {
        const col = Math.floor(player.x / TILE_SIZE);
        player.x = (col + 1) * TILE_SIZE;
      }
      player.vx = 0;
    }
  }

  // Clamp inside horizontal world bounds
  if (player.x < 0) {
    player.x = 0;
    player.vx = Math.max(0, player.vx);
  }
  const maxWorldX = level.cols * TILE_SIZE - player.w;
  if (player.x > maxWorldX) {
    player.x = maxWorldX;
    player.vx = Math.min(0, player.vx);
  }

  // Vertical move & collision resolution (with ceiling corner correction)
  const wasGrounded = player.grounded;
  const prevVy = player.vy;
  const moveDy = player.vy * dt;
  const yStepDir = Math.sign(moveDy);
  const feet = player.y + player.h;
  player.y += moveDy;
  player.grounded = false;
  const land = (floorY: number): void => {
    player.y = floorY - player.h;
    player.vy = 0;
    player.grounded = true;
    // The bed of a river gives no new dash either, except beside the bank
    if (stream === 0 || player.wallDir !== 0) player.dashAvailable = true;
    if (!wasGrounded) {
      events.landed = true;
      events.landImpact = Math.max(0, prevVy);
      const squashAmt = Math.min(0.28, prevVy / 2200);
      player.squashX = 1 + squashAmt * 1.15;
      player.squashY = 1 - squashAmt;
    }
  };
  const under =
    yStepDir >= 0
      ? world?.platforms?.find((q) => feet <= q.y + 1 && player.y + player.h >= q.y && player.x + player.w > q.x0 && player.x < q.x1)
      : undefined;
  if (under && !overlapsSolid(level, player.x, under.y - player.h, player.w, player.h, reality, crumbleMap)) land(under.y);

  if (overlapsSolid(level, player.x, player.y, player.w, player.h, reality, crumbleMap)) {
    if (yStepDir > 0) {
      land(Math.floor((player.y + player.h - 0.001) / TILE_SIZE) * TILE_SIZE);
    } else if (yStepDir < 0) {
      let corrected = false;
      for (let d = 1; d <= CORNER_CORRECTION_PX; d++) {
        if (!overlapsSolid(level, player.x - d, player.y, player.w, player.h, reality, crumbleMap)) {
          player.x -= d;
          corrected = true;
          break;
        }
        if (!overlapsSolid(level, player.x + d, player.y, player.w, player.h, reality, crumbleMap)) {
          player.x += d;
          corrected = true;
          break;
        }
      }
      if (!corrected) {
        const row = Math.floor(player.y / TILE_SIZE);
        player.y = (row + 1) * TILE_SIZE;
        player.vy = 0;
      }
    }
  }

  // Trigger Crumbling Blocks directly underfoot when standing
  if (player.grounded && crumbleMap) {
    const footRow = Math.floor((player.y + player.h + 1.5) / TILE_SIZE);
    const minC = Math.floor((player.x + 1) / TILE_SIZE);
    const maxC = Math.floor((player.x + player.w - 1) / TILE_SIZE);
    for (let c = minC; c <= maxC; c++) {
      const key = `${c},${footRow}`;
      const st = crumbleMap.get(key);
      if (st && st.state === 'solid') {
        events.crumbledKeys.push(key);
      }
    }
  }

  if (player.grounded) {
    player.coyoteTimer = COYOTE_TIME;
    player.wallSliding = false;
    if (Math.abs(player.vx) > 40) {
      player.runCycle += dt * (Math.abs(player.vx) / 26);
      player.footstepTimer -= dt;
      if (player.footstepTimer <= 0) {
        player.footstepTimer = 0.21;
        events.footstep = true;
      }
    } else {
      player.footstepTimer = 0.06;
    }
  } else if (player.wallSliding) {
    player.wallSparkTimer -= dt;
    if (player.wallSparkTimer <= 0) {
      player.wallSparkTimer = 0.075;
      events.wallSpark = true;
    }
  }

  // Smooth squash-and-stretch recovery
  const recoverRate = Math.min(1, dt * 14);
  player.squashX += (1 - player.squashX) * recoverRate;
  player.squashY += (1 - player.squashY) * recoverRate;

  // Check pit fall death (dynamic for taller scrolling worlds!)
  if (player.y > level.rows * TILE_SIZE + 48) {
    events.died = true;
    events.deathCause = 'fall';
    return events;
  }

  // Check tile interactions: Bounce Pads, Spikes, Exit Portal
  const minCol = Math.max(0, Math.floor((player.x - 2) / TILE_SIZE));
  const maxCol = Math.min(level.cols - 1, Math.floor((player.x + player.w + 2) / TILE_SIZE));
  const minRow = Math.max(0, Math.floor((player.y - 2) / TILE_SIZE));
  const maxRow = Math.min(level.rows - 1, Math.floor((player.y + player.h + 2) / TILE_SIZE));

  let bouncedThisTick = false;
  let hitSpike = false;

  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      const tile = getTileAt(level, c, r);
      const tx = c * TILE_SIZE;
      const ty = r * TILE_SIZE;

      if (isTileBouncePad(tile, reality)) {
        // Generous bounce pad region in bottom 18px of tile
        if (
          player.bounceCooldownTimer <= 0 &&
          player.vy >= -120 &&
          aabbOverlaps(player.x, player.y, player.w, player.h, tx + 1, ty + 14, TILE_SIZE - 2, 18)
        ) {
          player.vy = BOUNCE_VEL;
          player.grounded = false;
          player.coyoteTimer = 0;
          player.dashAvailable = true;
          player.dashTimer = 0;
          player.bounceCooldownTimer = BOUNCE_COOLDOWN;
          player.thrown = true;
          player.squashX = 0.6;
          player.squashY = 1.5;
          events.bounced = true;
          events.bounceX = tx + TILE_SIZE / 2;
          events.bounceY = ty + 20;
          bouncedThisTick = true;
        }
      } else if (isTileSpike(tile, reality)) {
        // Slightly forgiving lethal spike hitbox
        if (
          aabbOverlaps(player.x, player.y, player.w, player.h, tx + 6, ty + 18, TILE_SIZE - 12, 14)
        ) {
          hitSpike = true;
        }
      } else if (tile === 'CHECKPOINT') {
        const kcx = tx + TILE_SIZE / 2;
        const kcy = ty + TILE_SIZE / 2;
        if (Math.hypot(player.x + player.w / 2 - kcx, player.y + player.h / 2 - kcy) < 26) {
          events.checkpointHit = { col: c, row: r };
        }
      } else if (tile === 'AUDIO_RELIC') {
        const rcx = tx + TILE_SIZE / 2;
        const rcy = ty + TILE_SIZE / 2;
        if (Math.hypot(player.x + player.w / 2 - rcx, player.y + player.h / 2 - rcy) < 23) {
          events.collectedRelic = { col: c, row: r };
        }
      } else if (tile === 'EXIT_PORTAL') {
        const pcx = tx + TILE_SIZE / 2;
        const pcy = ty + TILE_SIZE / 2;
        const dx = player.x + player.w / 2 - pcx;
        const dy = player.y + player.h / 2 - pcy;
        if (Math.hypot(dx, dy) < 22) {
          events.reachedPortal = true;
        }
      }
    }
  }

  if (hitSpike && !bouncedThisTick) {
    events.died = true;
    events.deathCause = 'spike';
    return events;
  }

  // Check Dash Refill Orbs
  const playerCx = player.x + player.w / 2;
  const playerCy = player.y + player.h / 2;
  if (dashOrbs) {
    for (const orb of dashOrbs) {
      if (!orb.active) continue;
      const ox = orb.col * TILE_SIZE + TILE_SIZE / 2;
      const oy = orb.row * TILE_SIZE + TILE_SIZE / 2;
      if (Math.hypot(playerCx - ox, playerCy - oy) < 22) {
        orb.active = false;
        player.dashAvailable = true;
        player.dashCooldownTimer = 0;
        events.refilledOrb = { col: orb.col, row: orb.row };
      }
    }
  }

  // Check shard pickups
  for (const s of shards) {
    if (s.collected) continue;
    if (!isShardActive(s.tile, reality)) continue;
    const sx = s.col * TILE_SIZE + TILE_SIZE / 2;
    const sy = s.row * TILE_SIZE + TILE_SIZE / 2;
    if (Math.hypot(playerCx - sx, playerCy - sy) < 21) {
      s.collected = true;
      events.collectedShards.push(s);
    }
  }

  // Update trailing scarf chain (always flows softly opposite velocity)
  updateScarf(player, dt);

  return events;
}

export function updateScarf(player: PlayerState, dt: number, time = 0): void {
  const anchorX = player.x + player.w / 2 - player.facing * 4;
  const anchorY = player.y + 11;

  if (player.scarf.length === 0) return;
  player.scarf[0].x = anchorX;
  player.scarf[0].y = anchorY;

  for (let i = 1; i < player.scarf.length; i++) {
    const prev = player.scarf[i - 1];
    const curr = player.scarf[i];

    // Gentle wind + gravity bias behind player
    const windX = -player.facing * 48 - player.vx * 0.12;
    const windY = 26 + Math.sin(time * 7 + i * 0.9) * 18 - player.vy * 0.08;
    curr.x += windX * dt;
    curr.y += windY * dt;

    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    const dist = Math.hypot(dx, dy) || 0.001;
    if (dist > SCARF_SEGMENT_LENGTH) {
      const ratio = SCARF_SEGMENT_LENGTH / dist;
      curr.x = prev.x + dx * ratio;
      curr.y = prev.y + dy * ratio;
    }
  }
}
