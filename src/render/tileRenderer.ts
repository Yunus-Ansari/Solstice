import { TILE_SIZE } from '../engine/constants';
import { getTileAt, isShardActive, isTileBouncePad, isTileSpike } from '../engine/physics';
import type {
  CrumbleBlockState,
  DashOrbState,
  LevelData,
  Reality,
  RoomDoor,
  ShardCoord,
  TileType,
} from '../engine/types';
import { drawEnemyThumbnail } from './enemyRenderer';
import type { RealityPalette } from './palettes';

function sameSolidGroup(a: TileType, b: TileType): boolean {
  return a === b;
}

function isWaterCell(level: LevelData, c: number, r: number): boolean {
  const t = getTileAt(level, c, r);
  if (t === 'WATER_ICE') return true;
  if (t === 'TIDE_JELLY') {
    return (
      getTileAt(level, c - 1, r) === 'WATER_ICE' ||
      getTileAt(level, c + 1, r) === 'WATER_ICE' ||
      getTileAt(level, c, r - 1) === 'WATER_ICE' ||
      getTileAt(level, c, r + 1) === 'WATER_ICE'
    );
  }
  return false;
}

/** How far up a crumbling bridge looks for a ceiling to hang from */
const CHAIN_ROWS = 12;

/** Soft light spilling in through a room's openings, so ways out are easy to spot. */
function drawDoorLight(
  ctx: CanvasRenderingContext2D,
  door: RoomDoor,
  reality: Reality,
  time: number
): void {
  const x = door.c0 * TILE_SIZE;
  const y = door.r0 * TILE_SIZE;
  const w = (door.c1 - door.c0 + 1) * TILE_SIZE;
  const h = (door.r1 - door.r0 + 1) * TILE_SIZE;
  // A round glow centred on the opening's outer edge: no hard borders inside the room
  const sideways = door.side === 'left' || door.side === 'right';
  const cx = door.side === 'left' ? x : door.side === 'right' ? x + w : x + w / 2;
  const cy = door.side === 'top' ? y : door.side === 'bottom' ? y + h : y + h / 2;
  const radius = (sideways ? h : w) * 0.95;
  const rgb = reality === 'solar' ? '255, 224, 150' : '150, 246, 240';
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  grad.addColorStop(0, `rgba(${rgb}, ${0.62 + 0.08 * Math.sin(time * 2)})`);
  grad.addColorStop(0.5, `rgba(${rgb}, 0.2)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
}

/**
 * Renders the tile grid with neighbor-aware beveled temple masonry,
 * dashed wireframe outlines for inactive reality geometry, unmistakable
 * spike <-> bounce-pad duality, scanlined phase-lock fields, crystals,
 * spawn altar, and rotating astrolabe exit portal.
 */
export function drawTiles(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  pal: RealityPalette,
  reality: Reality,
  time: number,
  shards: ShardCoord[],
  phaseLockDenyTimer: number,
  options?: {
    isThumbnail?: boolean;
    relicOwned?: boolean;
    relicCollected?: boolean;
    relicAccent?: string;
    activeCheckpointKey?: string | null;
    crumbleMap?: Map<string, CrumbleBlockState>;
    dashOrbs?: DashOrbState[];
    /** Visible area in world pixels; tiles outside it are skipped */
    view?: { x: number; y: number; w: number; h: number };
  }
): void {
  const isThumb = options?.isThumbnail ?? false;
  const relicOwned = options?.relicOwned ?? false;
  const relicCollected = options?.relicCollected ?? false;
  const relicAccent = options?.relicAccent ?? '#C4B5FD';
  const activeCheckpointKey = options?.activeCheckpointKey ?? null;
  const crumbleMap = options?.crumbleMap;
  const dashOrbs = options?.dashOrbs;
  const view = options?.view;
  const c0 = view ? Math.max(0, Math.floor(view.x / TILE_SIZE) - 2) : 0;
  const c1 = view ? Math.min(level.cols - 1, Math.ceil((view.x + view.w) / TILE_SIZE) + 2) : level.cols - 1;
  const r0 = view ? Math.max(0, Math.floor(view.y / TILE_SIZE) - 2) : 0;
  const r1 = view ? Math.min(level.rows - 1, Math.ceil((view.y + view.h) / TILE_SIZE) + 2) : level.rows - 1;
  const collectedKeys = new Set<string>();
  for (const s of shards) {
    if (s.collected) collectedKeys.add(s.key);
  }

  if (!isThumb) {
    for (const door of level.room?.doors ?? []) drawDoorLight(ctx, door, reality, time);
  }

  // Pass 1: Phase-lock & dual-reality media backgrounds (always behind solid geometry)
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const tile = level.tiles[r][c];
      if (tile === 'PHASE_LOCK_ZONE') {
        drawPhaseLockTile(ctx, level, c, r, pal, time, phaseLockDenyTimer, isThumb);
      } else if (tile === 'THERMAL_UPDRAFT') {
        drawThermalUpdraft(ctx, c * TILE_SIZE, r * TILE_SIZE, reality, time, isThumb);
      } else if (isWaterCell(level, c, r) && reality === 'solar') {
        drawOasisWater(ctx, level, c, r, time, isThumb);
      }
    }
  }

  // Pass 2: Inactive wireframe blocks (slightly behind active solids)
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const tile = level.tiles[r][c];
      if (
        (tile === 'SOLAR_SOLID' && reality === 'eclipse') ||
        (tile === 'ECLIPSE_SOLID' && reality === 'solar')
      ) {
        drawInactiveSolid(ctx, level, c, r, tile, time, isThumb);
      }
    }
  }

  // Pass 3: Active solid masonry blocks
  for (let r = r0; r <= Math.min(level.rows - 1, r1 + CHAIN_ROWS); r++) {
    for (let c = c0; c <= c1; c++) {
      // Below the screen only crumbling bridges matter: their chains reach up into view
      if (r > r1 && level.tiles[r][c] !== 'CRUMBLE_BLOCK') continue;
      const tile = level.tiles[r][c];
      if (tile === 'UNIVERSAL_SOLID') {
        drawUniversalSolid(ctx, level, c, r, pal, reality, isThumb);
      } else if (isWaterCell(level, c, r) && reality === 'eclipse') {
        drawGlacialIce(ctx, level, c, r, isThumb);
      } else if (tile === 'CRUMBLE_BLOCK') {
        const cb = crumbleMap?.get(`${c},${r}`);
        if (!cb || cb.state !== 'broken') {
          drawCrumbleBlock(ctx, level, c, r, cb?.state === 'shaking', time, isThumb);
        }
      } else if (tile === 'BREAKABLE_WALL') {
        const cb = crumbleMap?.get(`${c},${r}`);
        if (!cb || cb.state !== 'broken') {
          drawBreakableWall(ctx, c * TILE_SIZE, r * TILE_SIZE, reality, time, isThumb);
        }
      } else if (tile === 'LOCKED_GATE') {
        const open = Boolean(crumbleMap?.has('__gates_open__'));
        drawLockedGate(ctx, c * TILE_SIZE, r * TILE_SIZE, open, time, isThumb);
      } else if (tile === 'SWITCH_PLATE') {
        const active = Boolean(crumbleMap?.has('__gates_open__'));
        drawSwitchPlate(ctx, c * TILE_SIZE, r * TILE_SIZE, active, time, isThumb);
      } else if (tile === 'PULL_RING') {
        drawPullRing(ctx, c * TILE_SIZE, r * TILE_SIZE, reality, time, isThumb);
      } else if (
        (tile === 'SOLAR_SOLID' && reality === 'solar') ||
        (tile === 'ECLIPSE_SOLID' && reality === 'eclipse')
      ) {
        drawActiveRealitySolid(ctx, level, c, r, pal, reality, isThumb);
      }
    }
  }

  // Pass 3.5: Subtle glowing tether connecting SWITCH_PLATE (D) -> LOCKED_GATE (G) so players instantly see the link!
  if (!isThumb) {
    const switches: Array<{ x: number; y: number }> = [];
    const gates: Array<{ x: number; y: number }> = [];
    for (let r = 0; r < level.rows; r++) {
      for (let c = 0; c < level.cols; c++) {
        if (level.tiles[r][c] === 'SWITCH_PLATE') {
          switches.push({ x: c * TILE_SIZE + TILE_SIZE / 2, y: r * TILE_SIZE + TILE_SIZE - 8 });
        } else if (level.tiles[r][c] === 'LOCKED_GATE') {
          gates.push({ x: c * TILE_SIZE + TILE_SIZE / 2, y: r * TILE_SIZE + TILE_SIZE / 2 });
        }
      }
    }
    if (switches.length > 0 && gates.length > 0) {
      const open = Boolean(crumbleMap?.has('__gates_open__'));
      const targetGate = gates[Math.floor(gates.length / 2)];
      ctx.save();
      ctx.strokeStyle = open ? '#34D399' : '#FFD166';
      ctx.globalAlpha = open ? 0.16 : 0.22 + 0.12 * Math.sin(time * 3.5);
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -time * 22;
      for (const sw of switches) {
        ctx.beginPath();
        ctx.moveTo(sw.x, sw.y);
        ctx.quadraticCurveTo(
          (sw.x + targetGate.x) / 2,
          Math.min(sw.y, targetGate.y) - 48,
          targetGate.x,
          targetGate.y
        );
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Pass 4: Spikes, Bounce Pads, Spawn Altar, Exit Portal, Shards
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const tile = level.tiles[r][c];
      const tx = c * TILE_SIZE;
      const ty = r * TILE_SIZE;

      if (tile === 'SOLAR_SPIKE' || tile === 'ECLIPSE_SPIKE') {
        if (isTileSpike(tile, reality)) {
          drawSpike(ctx, tx, ty, pal, tile === 'SOLAR_SPIKE' ? 'solar' : 'eclipse', time, isThumb);
        } else if (isTileBouncePad(tile, reality)) {
          drawBouncePad(ctx, tx, ty, pal, time, isThumb);
        }
      } else if (tile === 'SPAWN' && !isThumb) {
        drawSpawnAltar(ctx, tx, ty, pal, time);
      } else if (tile === 'EXIT_PORTAL') {
        drawExitPortal(ctx, tx, ty, time, isThumb);
      } else if (tile === 'CHECKPOINT') {
        drawCheckpointLantern(
          ctx,
          tx,
          ty,
          activeCheckpointKey === `${c},${r}`,
          time,
          isThumb
        );
      } else if (tile === 'SOLAR_SENTINEL' && isThumb) {
        drawEnemyThumbnail(ctx, tx, ty, 'sentinel', reality);
      } else if (tile === 'ECLIPSE_WRAITH' && isThumb) {
        drawEnemyThumbnail(ctx, tx, ty, 'wraith', reality);
      } else if (tile === 'SEEKER_WISP' && isThumb) {
        drawEnemyThumbnail(ctx, tx, ty, 'seeker', reality);
      } else if (tile === 'PRISM_TURRET' && isThumb) {
        drawEnemyThumbnail(ctx, tx, ty, 'turret', reality);
      } else if (tile === 'TIDE_JELLY' && isThumb) {
        drawEnemyThumbnail(ctx, tx, ty, 'jelly', reality);
      } else if (tile === 'DASH_ORB') {
        const orb = dashOrbs?.find((o) => o.col === c && o.row === r);
        drawDashOrb(ctx, tx, ty, !orb || orb.active, time, isThumb);
      } else if (tile === 'AUDIO_RELIC') {
        if (!relicCollected) {
          drawAudioRelic(ctx, tx, ty, time, relicAccent, relicOwned, isThumb);
        }
      } else if (
        tile === 'SHARD_SOLAR' ||
        tile === 'SHARD_ECLIPSE' ||
        tile === 'SHARD_UNIVERSAL'
      ) {
        if (!collectedKeys.has(`${c},${r}`)) {
          drawShard(ctx, tx, ty, tile, isShardActive(tile, reality), time, c * 0.7 + r * 1.1, isThumb);
        }
      }
    }
  }
}

function drawUniversalSolid(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  c: number,
  r: number,
  pal: RealityPalette,
  reality: Reality,
  isThumb: boolean
): void {
  const x = c * TILE_SIZE;
  const y = r * TILE_SIZE;
  const tile: TileType = 'UNIVERSAL_SOLID';

  const topOpen = !sameSolidGroup(getTileAt(level, c, r - 1), tile);
  const botOpen = !sameSolidGroup(getTileAt(level, c, r + 1), tile);
  const leftOpen = !sameSolidGroup(getTileAt(level, c - 1, r), tile);
  const rightOpen = !sameSolidGroup(getTileAt(level, c + 1, r), tile);

  ctx.fillStyle = pal.universalFill;
  ctx.fillRect(x, y, TILE_SIZE + 0.5, TILE_SIZE + 0.5);

  // Inner carved masonry bevel
  if (!isThumb) {
    ctx.fillStyle = pal.universalShade;
    ctx.fillRect(x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6);
    ctx.fillStyle = pal.universalFill;
    ctx.fillRect(x + 5, y + 5, TILE_SIZE - 10, TILE_SIZE - 10);

    // Subtle stone joint line
    if ((c + r) % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      ctx.fillRect(x + 6, y + 6, TILE_SIZE - 12, 3);
    }
  }

  // Exposed rim highlights with subtle gold/cyan dual trim
  ctx.fillStyle = reality === 'solar' ? 'rgba(230, 194, 139, 0.42)' : 'rgba(130, 152, 200, 0.42)';
  if (topOpen) ctx.fillRect(x, y, TILE_SIZE, 2.5);
  ctx.fillStyle = pal.universalShade;
  if (botOpen) ctx.fillRect(x, y + TILE_SIZE - 3, TILE_SIZE, 3);
  if (leftOpen) ctx.fillRect(x, y, 2.5, TILE_SIZE);
  if (rightOpen) ctx.fillRect(x + TILE_SIZE - 2.5, y, 2.5, TILE_SIZE);

  // Tiny corner rivets on exposed outer corners
  if (!isThumb) {
    ctx.fillStyle = pal.universalHighlight;
    if (topOpen && leftOpen) ctx.fillRect(x + 3, y + 3, 3, 3);
    if (topOpen && rightOpen) ctx.fillRect(x + TILE_SIZE - 6, y + 3, 3, 3);
    if (botOpen && leftOpen) ctx.fillRect(x + 3, y + TILE_SIZE - 6, 3, 3);
    if (botOpen && rightOpen) ctx.fillRect(x + TILE_SIZE - 6, y + TILE_SIZE - 6, 3, 3);
  }
}

function drawActiveRealitySolid(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  c: number,
  r: number,
  pal: RealityPalette,
  reality: Reality,
  isThumb: boolean
): void {
  const x = c * TILE_SIZE;
  const y = r * TILE_SIZE;
  const tile = level.tiles[r][c];

  const topOpen = !sameSolidGroup(getTileAt(level, c, r - 1), tile);
  const botOpen = !sameSolidGroup(getTileAt(level, c, r + 1), tile);
  const leftOpen = !sameSolidGroup(getTileAt(level, c - 1, r), tile);
  const rightOpen = !sameSolidGroup(getTileAt(level, c + 1, r), tile);

  ctx.fillStyle = pal.solidFill;
  ctx.fillRect(x, y, TILE_SIZE + 0.5, TILE_SIZE + 0.5);

  // Sunlit/electric recessed face
  if (!isThumb) {
    ctx.fillStyle = pal.solidShade;
    ctx.globalAlpha = reality === 'solar' ? 0.16 : 0.45;
    ctx.fillRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
    ctx.globalAlpha = 1;

    // Minimal geometric solar/eclipse glyph inside tile
    ctx.strokeStyle = pal.solidGlyph;
    ctx.lineWidth = 1.2;
    if (reality === 'solar') {
      ctx.beginPath();
      ctx.moveTo(x + 11, y + 16);
      ctx.lineTo(x + 16, y + 11);
      ctx.lineTo(x + 21, y + 16);
      ctx.lineTo(x + 16, y + 21);
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(x + 16, y + 16, 4.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Exposed outer edges
  if (topOpen) {
    ctx.fillStyle = pal.solidHighlight;
    ctx.fillRect(x, y, TILE_SIZE, reality === 'solar' ? 4 : 2.5);
  }
  if (botOpen) {
    ctx.fillStyle = reality === 'solar' ? pal.solidShade : pal.solidOutline;
    ctx.fillRect(x, y + TILE_SIZE - 3.5, TILE_SIZE, 3.5);
  }
  if (leftOpen) {
    ctx.fillStyle = reality === 'solar' ? pal.solidHighlight : pal.solidOutline;
    ctx.fillRect(x, y, 2.5, TILE_SIZE);
  }
  if (rightOpen) {
    ctx.fillStyle = pal.solidOutline;
    ctx.fillRect(x + TILE_SIZE - 2.5, y, 2.5, TILE_SIZE);
  }
}

function drawInactiveSolid(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  c: number,
  r: number,
  tile: TileType,
  time: number,
  isThumb: boolean
): void {
  const x = c * TILE_SIZE;
  const y = r * TILE_SIZE;
  const isSolarTile = tile === 'SOLAR_SOLID';
  const strokeColor = isSolarTile
    ? 'rgba(255, 209, 102, 0.52)'
    : 'rgba(56, 242, 230, 0.48)';
  const fillColor = isSolarTile
    ? 'rgba(255, 209, 102, 0.065)'
    : 'rgba(56, 242, 230, 0.055)';

  ctx.fillStyle = fillColor;
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

  // Faint diagonal ghost hatching for crisp readability
  if (!isThumb) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, TILE_SIZE, TILE_SIZE);
    ctx.clip();
    ctx.strokeStyle = isSolarTile ? 'rgba(255, 209, 102, 0.12)' : 'rgba(56, 242, 230, 0.1)';
    ctx.lineWidth = 1;
    for (let i = -TILE_SIZE; i < TILE_SIZE * 2; i += 10) {
      ctx.beginPath();
      ctx.moveTo(x + i, y);
      ctx.lineTo(x + i + TILE_SIZE, y + TILE_SIZE);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Only draw dashed wireframe outline along exposed outer edges
  const topOpen = !sameSolidGroup(getTileAt(level, c, r - 1), tile);
  const botOpen = !sameSolidGroup(getTileAt(level, c, r + 1), tile);
  const leftOpen = !sameSolidGroup(getTileAt(level, c - 1, r), tile);
  const rightOpen = !sameSolidGroup(getTileAt(level, c + 1, r), tile);

  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.lineDashOffset = isThumb ? 0 : -time * 12;

  ctx.beginPath();
  if (topOpen) {
    ctx.moveTo(x + 1, y + 1);
    ctx.lineTo(x + TILE_SIZE - 1, y + 1);
  }
  if (botOpen) {
    ctx.moveTo(x + 1, y + TILE_SIZE - 1);
    ctx.lineTo(x + TILE_SIZE - 1, y + TILE_SIZE - 1);
  }
  if (leftOpen) {
    ctx.moveTo(x + 1, y + 1);
    ctx.lineTo(x + 1, y + TILE_SIZE - 1);
  }
  if (rightOpen) {
    ctx.moveTo(x + TILE_SIZE - 1, y + 1);
    ctx.lineTo(x + TILE_SIZE - 1, y + TILE_SIZE - 1);
  }
  ctx.stroke();
  ctx.restore();
}

function drawSpike(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  pal: RealityPalette,
  spikeType: 'solar' | 'eclipse',
  time: number,
  isThumb: boolean
): void {
  const pulse = isThumb ? 1 : 0.85 + Math.sin(time * 6 + tx * 0.1) * 0.15;
  ctx.save();
  // Lightweight translucent glow halo instead of expensive shadowBlur
  if (!isThumb) {
    ctx.fillStyle = pal.spikeGlow;
    ctx.globalAlpha = 0.25 * pulse;
    ctx.beginPath();
    ctx.ellipse(tx + TILE_SIZE / 2, ty + TILE_SIZE - 10, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Base metallic plate
  ctx.fillStyle = spikeType === 'solar' ? '#7D3221' : '#571A38';
  ctx.fillRect(tx + 2, ty + TILE_SIZE - 5, TILE_SIZE - 4, 5);

  // Three razor crystalline thorns
  const peaks = [
    { x: tx + 7, h: 17 },
    { x: tx + 16, h: 22 },
    { x: tx + 25, h: 17 },
  ];

  for (const p of peaks) {
    ctx.fillStyle = pal.spikeFill;
    ctx.beginPath();
    ctx.moveTo(p.x - 5.5, ty + TILE_SIZE - 3);
    ctx.lineTo(p.x, ty + TILE_SIZE - p.h);
    ctx.lineTo(p.x + 5.5, ty + TILE_SIZE - 3);
    ctx.closePath();
    ctx.fill();

    // Hot glowing edge
    ctx.fillStyle = pal.spikeCore;
    ctx.beginPath();
    ctx.moveTo(p.x - 1.5, ty + TILE_SIZE - 5);
    ctx.lineTo(p.x, ty + TILE_SIZE - p.h + 2);
    ctx.lineTo(p.x + 1.5, ty + TILE_SIZE - 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawBouncePad(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  pal: RealityPalette,
  time: number,
  isThumb: boolean
): void {
  const lift = isThumb ? 0 : (Math.sin(time * 8 + tx * 0.08) * 0.5 + 0.5) * 4;
  ctx.save();

  // Base spring cushion with zero-blur soft halo
  if (!isThumb) {
    ctx.fillStyle = pal.padGlow;
    ctx.globalAlpha = 0.34;
    ctx.beginPath();
    ctx.ellipse(tx + TILE_SIZE / 2, ty + TILE_SIZE - 7, 17, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = pal.padBase;
  ctx.beginPath();
  ctx.roundRect(tx + 2, ty + TILE_SIZE - 10, TILE_SIZE - 4, 8, 3);
  ctx.fill();

  // Bright top energy strip
  ctx.fillStyle = pal.padChevron;
  ctx.fillRect(tx + 5, ty + TILE_SIZE - 9, TILE_SIZE - 10, 2.5);

  // Animated upward chevrons signaling "BOUNCE UP!" unmistakably
  ctx.strokeStyle = pal.padChevron;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 2; i++) {
    const cy = ty + TILE_SIZE - 14 - i * 6 - lift;
    ctx.globalAlpha = isThumb ? 0.85 : 0.9 - i * 0.35;
    ctx.beginPath();
    ctx.moveTo(tx + 9, cy + 4);
    ctx.lineTo(tx + 16, cy - 1);
    ctx.lineTo(tx + 23, cy + 4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPhaseLockTile(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  c: number,
  r: number,
  pal: RealityPalette,
  time: number,
  denyTimer: number,
  isThumb: boolean
): void {
  const x = c * TILE_SIZE;
  const y = r * TILE_SIZE;
  const flash = denyTimer > 0 ? Math.min(1, denyTimer / 0.35) : 0;

  ctx.fillStyle = flash > 0 ? `rgba(255, 85, 110, ${0.18 + flash * 0.28})` : pal.lockTint;
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

  // Subtle vertical drifting scanlines
  if (!isThumb) {
    const shift = (time * 18) % 8;
    ctx.fillStyle = flash > 0 ? 'rgba(255, 120, 140, 0.25)' : 'rgba(255, 255, 255, 0.045)';
    ctx.fillRect(x, y + shift, TILE_SIZE, 1.5);
    ctx.fillRect(x, y + ((shift + 16) % TILE_SIZE), TILE_SIZE, 1.5);
  }

  // Border edges around contiguous lock zone
  const same = (nc: number, nr: number) => getTileAt(level, nc, nr) === 'PHASE_LOCK_ZONE';
  ctx.strokeStyle = flash > 0 ? '#FF6B8A' : pal.lockBorder;
  ctx.lineWidth = flash > 0 ? 2.2 : 1.5;
  ctx.beginPath();
  if (!same(c, r - 1)) {
    ctx.moveTo(x, y + 0.75);
    ctx.lineTo(x + TILE_SIZE, y + 0.75);
  }
  if (!same(c, r + 1)) {
    ctx.moveTo(x, y + TILE_SIZE - 0.75);
    ctx.lineTo(x + TILE_SIZE, y + TILE_SIZE - 0.75);
  }
  if (!same(c - 1, r)) {
    ctx.moveTo(x + 0.75, y);
    ctx.lineTo(x + 0.75, y + TILE_SIZE);
  }
  if (!same(c + 1, r)) {
    ctx.moveTo(x + TILE_SIZE - 0.75, y);
    ctx.lineTo(x + TILE_SIZE - 0.75, y + TILE_SIZE);
  }
  ctx.stroke();

  // Tiny center diamond lock glyph every other cell
  if (!isThumb && (c + r) % 2 === 0) {
    ctx.strokeStyle = flash > 0 ? 'rgba(255, 150, 170, 0.8)' : pal.lockBorder;
    ctx.globalAlpha = 0.35 + flash * 0.45;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + 16, y + 11);
    ctx.lineTo(x + 21, y + 16);
    ctx.lineTo(x + 16, y + 21);
    ctx.lineTo(x + 11, y + 16);
    ctx.closePath();
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawShard(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  tile: 'SHARD_SOLAR' | 'SHARD_ECLIPSE' | 'SHARD_UNIVERSAL',
  active: boolean,
  time: number,
  bobOffset: number,
  isThumb: boolean
): void {
  const cx = tx + TILE_SIZE / 2;
  const cy = ty + TILE_SIZE / 2 + (isThumb ? 0 : Math.sin(time * 3.6 + bobOffset) * 3.8);

  const color =
    tile === 'SHARD_SOLAR'
      ? '#FFD166'
      : tile === 'SHARD_ECLIPSE'
      ? '#38F2E6'
      : '#FFFFFF';

  ctx.save();
  ctx.translate(cx, cy);
  if (!active) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.35;
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 0);
    ctx.lineTo(0, 10);
    ctx.lineTo(-7, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (!isThumb) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.24;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  const scaleX = isThumb ? 1 : 0.72 + Math.abs(Math.cos(time * 2.5 + bobOffset)) * 0.32;
  ctx.scale(scaleX, 1);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(8.5, 0);
  ctx.lineTo(0, 11);
  ctx.lineTo(-8.5, 0);
  ctx.closePath();
  ctx.fill();

  // Inner facet highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(4, -1);
  ctx.lineTo(0, 2);
  ctx.lineTo(-4, -1);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawSpawnAltar(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  pal: RealityPalette,
  time: number
): void {
  const cx = tx + TILE_SIZE / 2;
  const by = ty + TILE_SIZE - 2;
  ctx.save();
  ctx.fillStyle = pal.scarfColor;
  ctx.globalAlpha = 0.25 + Math.sin(time * 3) * 0.08;
  ctx.beginPath();
  ctx.ellipse(cx, by, 13, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.55;
  ctx.fillRect(cx - 10, by - 1, 20, 2);
  ctx.restore();
}

function drawOasisWater(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  c: number,
  r: number,
  time: number,
  isThumb: boolean
): void {
  const x = c * TILE_SIZE;
  const y = r * TILE_SIZE;
  const tileAbove = getTileAt(level, c, r - 1);
  // Only render a wave crest when exposed to OPEN AIR (never under a solid stone overhang!)
  const isSurface =
    !isWaterCell(level, c, r - 1) &&
    tileAbove !== 'UNIVERSAL_SOLID' &&
    tileAbove !== 'CRUMBLE_BLOCK';
  const leftEdge = !isWaterCell(level, c - 1, r);
  const rightEdge = !isWaterCell(level, c + 1, r);

  // Find true vertical distance from the top water surface for smooth unified depth gradient
  let depth = 0;
  let rr = r - 1;
  while (rr >= 0 && isWaterCell(level, c, rr)) {
    depth++;
    rr--;
  }

  // Smooth continuous translucent depth gradient (zero grid seams!)
  const bodyGrad = ctx.createLinearGradient(x, y, x, y + TILE_SIZE);
  if (depth === 0) {
    bodyGrad.addColorStop(0, 'rgba(94, 234, 212, 0.50)');
    bodyGrad.addColorStop(1, 'rgba(20, 184, 166, 0.62)');
  } else if (depth === 1) {
    bodyGrad.addColorStop(0, 'rgba(20, 184, 166, 0.62)');
    bodyGrad.addColorStop(1, 'rgba(13, 130, 138, 0.72)');
  } else {
    bodyGrad.addColorStop(0, 'rgba(13, 130, 138, 0.72)');
    bodyGrad.addColorStop(1, 'rgba(10, 82, 98, 0.84)');
  }
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

  if (!isThumb) {
    // Soft slanting golden-aqua sun-ray caustic shafts through the oasis
    const rayPulse = 0.08 + 0.05 * Math.sin(time * 1.8 + c * 0.9);
    if ((c + r) % 2 === 0) {
      ctx.fillStyle = `rgba(204, 251, 241, ${rayPulse})`;
      ctx.beginPath();
      ctx.moveTo(x + 4, y);
      ctx.lineTo(x + 15, y);
      ctx.lineTo(x + 26, y + TILE_SIZE);
      ctx.lineTo(x + 12, y + TILE_SIZE);
      ctx.closePath();
      ctx.fill();
    }

    // Gentle rising shimmering bubbles inside deeper water
    if (depth >= 1 && (c * 3 + r) % 2 === 0) {
      const by = (time * 18 + c * 13 + r * 7) % (TILE_SIZE - 4);
      const bx = x + 10 + ((c * 7) % 14) + Math.sin(time * 2.5 + c) * 2.5;
      ctx.strokeStyle = 'rgba(224, 255, 250, 0.48)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(bx, y + TILE_SIZE - by, 1.8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Soft basin wall contact shading ONLY on actual outer rock walls
    ctx.fillStyle = 'rgba(6, 38, 48, 0.30)';
    if (leftEdge) ctx.fillRect(x, y, 2, TILE_SIZE);
    if (rightEdge) ctx.fillRect(x + TILE_SIZE - 2, y, 2, TILE_SIZE);
  }

  // Multi-layered animated surface crest & sparkling foam highlight
  if (isSurface) {
    if (isThumb) {
      ctx.fillStyle = 'rgba(224, 255, 252, 0.85)';
      ctx.fillRect(x, y, TILE_SIZE, 3);
      return;
    }
    const w0 = Math.sin(time * 2.8 + c * 0.95) * 2.2;
    const w1 = Math.sin(time * 2.8 + (c + 0.5) * 0.95) * 2.2;
    const w2 = Math.sin(time * 2.8 + (c + 1) * 0.95) * 2.2;
    // Soft translucent under-wave
    ctx.fillStyle = 'rgba(153, 246, 228, 0.42)';
    ctx.beginPath();
    ctx.moveTo(x, y + 4 + w0 * 0.8);
    ctx.quadraticCurveTo(x + TILE_SIZE / 2, y + 4 + w1 * 0.8, x + TILE_SIZE, y + 4 + w2 * 0.8);
    ctx.lineTo(x + TILE_SIZE, y + 9 + w2 * 0.6);
    ctx.quadraticCurveTo(x + TILE_SIZE / 2, y + 9 + w1 * 0.6, x, y + 9 + w0 * 0.6);
    ctx.closePath();
    ctx.fill();
    // Bright crisp surface crest
    ctx.fillStyle = 'rgba(240, 255, 254, 0.92)';
    ctx.beginPath();
    ctx.moveTo(x, y + 1.5 + w0);
    ctx.quadraticCurveTo(x + TILE_SIZE / 2, y + 1.5 + w1, x + TILE_SIZE, y + 1.5 + w2);
    ctx.lineTo(x + TILE_SIZE, y + 4.2 + w2);
    ctx.quadraticCurveTo(x + TILE_SIZE / 2, y + 4.2 + w1, x, y + 4.2 + w0);
    ctx.closePath();
    ctx.fill();
    // Tiny sparkling sun glint along crest
    if (Math.sin(time * 3.5 + c * 2.1) > 0.45) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(x + TILE_SIZE * 0.5, y + 2.8 + w1, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawGlacialIce(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  c: number,
  r: number,
  isThumb: boolean
): void {
  const x = c * TILE_SIZE;
  const y = r * TILE_SIZE;
  const tileAbove = getTileAt(level, c, r - 1);
  const topOpen =
    !isWaterCell(level, c, r - 1) &&
    tileAbove !== 'UNIVERSAL_SOLID' &&
    tileAbove !== 'CRUMBLE_BLOCK';
  const botOpen = !isWaterCell(level, c, r + 1);
  const leftOpen = !isWaterCell(level, c - 1, r);
  const rightOpen = !isWaterCell(level, c + 1, r);

  // Seamless unified glacial slab (ZERO overlapping seams or checkerboard stripes!)
  const grad = ctx.createLinearGradient(x, y, x, y + TILE_SIZE);
  if (topOpen) {
    grad.addColorStop(0, '#7CEAF7');
    grad.addColorStop(1, '#2FB3C8');
  } else {
    grad.addColorStop(0, '#27A8BE');
    grad.addColorStop(1, '#146C85');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

  if (!isThumb) {
    // Subtle organic hairline frost glint (never tiled boxy diagonals)
    if ((c * 5 + r * 7) % 4 === 0) {
      ctx.strokeStyle = 'rgba(236, 254, 255, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + 6, y + 12);
      ctx.lineTo(x + 15, y + 7);
      ctx.lineTo(x + 22, y + 14);
      ctx.stroke();
    }
  }

  // Crisp glossy snow/frost crust ONLY on exposed air edges
  if (topOpen) {
    ctx.fillStyle = '#F0FDFF';
    ctx.fillRect(x, y, TILE_SIZE, 3.5);
    ctx.fillStyle = 'rgba(186, 244, 255, 0.55)';
    ctx.fillRect(x, y + 3.5, TILE_SIZE, 2);
  }
  ctx.fillStyle = 'rgba(207, 250, 254, 0.48)';
  if (leftOpen) ctx.fillRect(x, y, 2, TILE_SIZE);
  ctx.fillStyle = 'rgba(8, 51, 68, 0.36)';
  if (rightOpen) ctx.fillRect(x + TILE_SIZE - 2, y, 2, TILE_SIZE);
  if (botOpen) ctx.fillRect(x, y + TILE_SIZE - 2, TILE_SIZE, 2);
}

function drawThermalUpdraft(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  reality: Reality,
  time: number,
  isThumb: boolean
): void {
  if (reality === 'eclipse') {
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 247, 240, 0.14)';
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.moveTo(x + TILE_SIZE / 2, y);
    ctx.lineTo(x + TILE_SIZE / 2, y + TILE_SIZE);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.fillStyle = 'rgba(255, 209, 102, 0.11)';
  ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

  if (!isThumb) {
    const scroll = (time * 88) % TILE_SIZE;
    ctx.strokeStyle = 'rgba(255, 232, 163, 0.52)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const y1 = y + TILE_SIZE - scroll;
    ctx.moveTo(x + 9, y1 + 4);
    ctx.lineTo(x + 16, y1 - 2);
    ctx.lineTo(x + 23, y1 + 4);
    ctx.stroke();
  }
}

function drawCheckpointLantern(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  active: boolean,
  time: number,
  isThumb: boolean
): void {
  const cx = tx + TILE_SIZE / 2;
  ctx.save();
  ctx.fillStyle = '#52495C';
  ctx.fillRect(cx - 2, ty + 10, 4, TILE_SIZE - 10);
  ctx.fillRect(cx - 7, ty + TILE_SIZE - 4, 14, 4);

  if (active && !isThumb) {
    ctx.fillStyle = 'rgba(255, 209, 102, 0.28)';
    ctx.beginPath();
    ctx.arc(cx, ty + 9, 14 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = active ? '#FFD166' : '#475569';
  ctx.beginPath();
  ctx.moveTo(cx, ty + 2);
  ctx.lineTo(cx + 6, ty + 9);
  ctx.lineTo(cx, ty + 15);
  ctx.lineTo(cx - 6, ty + 9);
  ctx.closePath();
  ctx.fill();

  if (active) {
    ctx.fillStyle = '#FFF7DF';
    ctx.beginPath();
    ctx.arc(cx, ty + 9, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCrumbleBlock(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  c: number,
  r: number,
  shaking: boolean,
  time: number,
  isThumb: boolean
): void {
  const x = c * TILE_SIZE;
  const y = r * TILE_SIZE;
  const ox = shaking && !isThumb ? Math.sin(time * 75) * 2.2 : 0;
  const oy = shaking && !isThumb ? Math.cos(time * 65) * 1.4 : 0;

  const isBridgeOrSolid = (t: TileType) =>
    t === 'CRUMBLE_BLOCK' ||
    t === 'UNIVERSAL_SOLID' ||
    t === 'SOLAR_SOLID' ||
    t === 'ECLIPSE_SOLID';

  const leftConnected = c > 0 && isBridgeOrSolid(level.tiles[r][c - 1]);
  const rightConnected = c < level.cols - 1 && isBridgeOrSolid(level.tiles[r][c + 1]);
  const isEdgeOrSolo = !leftConnected || !rightConnected;

  // Draw hanging iron chains connecting edge/solo bridge spans up to the ceiling (never hangs in thin air!)
  if (!isThumb && isEdgeOrSolo) {
    let anchorRow = -1;
    for (let rr = r - 1; rr >= 0 && r - rr <= CHAIN_ROWS; rr--) {
      if (isBridgeOrSolid(level.tiles[rr][c])) {
        anchorRow = rr;
        break;
      }
    }
    const chainTop = anchorRow >= 0 ? (anchorRow + 1) * TILE_SIZE : Math.max(0, y - TILE_SIZE * 10);
    const chainX = !leftConnected && rightConnected ? x + 6 : !rightConnected && leftConnected ? x + TILE_SIZE - 6 : x + TILE_SIZE / 2;

    ctx.save();
    ctx.strokeStyle = shaking ? '#F4A261' : 'rgba(190, 185, 205, 0.52)';
    ctx.lineWidth = 2;
    // Vertical chain links
    for (let cy = chainTop; cy < y + 4; cy += 7) {
      ctx.beginPath();
      ctx.ellipse(chainX + ox * 0.35, cy + 3, 2.2, 3.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Iron anchor shackle bolted onto the bridge deck
    ctx.fillStyle = '#3A3647';
    ctx.fillRect(chainX - 3.5 + ox * 0.5, y - 2 + oy, 7, 5);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x + ox, y + oy);

  // Underside horizontal iron tie-rod connecting neighboring bridge tiles
  if (leftConnected || rightConnected) {
    ctx.fillStyle = '#2B2430';
    const rx = leftConnected ? 0 : 4;
    const rw = (rightConnected ? TILE_SIZE : TILE_SIZE - 4) - rx;
    ctx.fillRect(rx, TILE_SIZE - 7, rw, 4);
    if (!isThumb) {
      ctx.strokeStyle = 'rgba(255, 214, 165, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rx, TILE_SIZE - 7);
      ctx.lineTo(rx + rw, TILE_SIZE - 7);
      ctx.stroke();
    }
  }

  // Carved amber-terracotta fragile bridge stone deck
  ctx.fillStyle = shaking ? '#C96A53' : '#7A5448';
  const bx = leftConnected ? 0 : 1;
  const bw = TILE_SIZE - bx - (rightConnected ? 0 : 1);
  ctx.fillRect(bx, 1, bw, TILE_SIZE - 6);
  ctx.fillStyle = shaking ? '#F4A261' : '#B58874';
  ctx.fillRect(bx + 1, 2, bw - 2, 5);

  // Distinct jagged fault-line cracks
  if (!isThumb) {
    ctx.strokeStyle = shaking ? '#2D0F0C' : '#3E251F';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(8, 2);
    ctx.lineTo(13, 11);
    ctx.lineTo(10, 19);
    ctx.lineTo(15, 25);
    ctx.moveTo(13, 11);
    ctx.lineTo(24, 16);
    ctx.lineTo(28, 22);
    ctx.stroke();
  }

  // Rivets on connected edges
  if (!isThumb) {
    ctx.fillStyle = shaking ? '#FFD166' : 'rgba(255, 232, 198, 0.45)';
    if (leftConnected) {
      ctx.beginPath();
      ctx.arc(3, TILE_SIZE - 5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (rightConnected) {
      ctx.beginPath();
      ctx.arc(TILE_SIZE - 3, TILE_SIZE - 5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = shaking ? '#FFD166' : 'rgba(255, 224, 194, 0.32)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(bx + 0.5, 1.5, bw - 1, TILE_SIZE - 7);
  ctx.restore();
}

function drawBreakableWall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  reality: Reality,
  time: number,
  isThumb: boolean
): void {
  const crackGlow = reality === 'solar' ? '#FFD166' : '#38F2E6';
  const pulse = isThumb ? 0.72 : 0.55 + 0.35 * Math.sin(time * 3.8 + y * 0.06);

  ctx.save();
  ctx.translate(x, y);

  // Heavy chiseled dark monolith
  const grad = ctx.createLinearGradient(0, 0, TILE_SIZE, TILE_SIZE);
  grad.addColorStop(0, '#362D42');
  grad.addColorStop(1, '#1C1726');
  ctx.fillStyle = grad;
  ctx.fillRect(1, 1, TILE_SIZE - 2, TILE_SIZE - 2);

  // Recessed stone bevel
  ctx.strokeStyle = 'rgba(255,243,214,0.22)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(2, 2, TILE_SIZE - 4, TILE_SIZE - 4);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(5, 5, TILE_SIZE - 10, TILE_SIZE - 10);

  // Glowing inner core fissure (unmistakable "dash to shatter!" signifier)
  if (!isThumb) {
    const cg = ctx.createRadialGradient(16, 16, 1, 16, 16, 14);
    cg.addColorStop(0, reality === 'solar' ? 'rgba(255,209,102,0.32)' : 'rgba(56,242,230,0.32)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
  }

  ctx.strokeStyle = crackGlow;
  ctx.globalAlpha = pulse;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(5, 4);
  ctx.lineTo(13, 13);
  ctx.lineTo(19, 19);
  ctx.lineTo(27, 28);
  ctx.moveTo(26, 5);
  ctx.lineTo(18, 14);
  ctx.lineTo(13, 18);
  ctx.lineTo(6, 27);
  ctx.stroke();

  // Bright diamond fracture node at center
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#FFF7DF';
  ctx.beginPath();
  ctx.moveTo(16, 12.5);
  ctx.lineTo(19.5, 16);
  ctx.lineTo(16, 19.5);
  ctx.lineTo(12.5, 16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSwitchPlate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  active: boolean,
  time: number,
  isThumb: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  const color = active ? '#34D399' : '#FFD166';
  const h = active ? 3 : 8;

  // Soft vertical beacon beam hinting interactive switch
  if (!isThumb) {
    const bg = ctx.createLinearGradient(0, TILE_SIZE - 8, 0, TILE_SIZE - 42);
    bg.addColorStop(0, active ? 'rgba(52,211,153,0.28)' : 'rgba(255,209,102,0.32)');
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bg;
    ctx.fillRect(6, TILE_SIZE - 42, TILE_SIZE - 12, 34);
  }

  // Beveled dark temple pedestal base
  ctx.fillStyle = '#1E1A2D';
  ctx.beginPath();
  ctx.moveTo(2, TILE_SIZE);
  ctx.lineTo(5, TILE_SIZE - 6);
  ctx.lineTo(TILE_SIZE - 5, TILE_SIZE - 6);
  ctx.lineTo(TILE_SIZE - 2, TILE_SIZE);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,243,214,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Glowing pressure rune pad
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(6, TILE_SIZE - 6 - h, TILE_SIZE - 12, h, 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.globalAlpha = active ? 0.55 : 0.7;
  ctx.fillRect(9, TILE_SIZE - 6 - h + 1, TILE_SIZE - 18, 1.5);

  if (!isThumb && !active) {
    // Floating key-diamond icon directly above the switch
    const bob = Math.sin(time * 4.2) * 2;
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(16, 10 + bob);
    ctx.lineTo(20, 14 + bob);
    ctx.lineTo(16, 18 + bob);
    ctx.lineTo(12, 14 + bob);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawLockedGate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  open: boolean,
  time: number,
  isThumb: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  if (open) {
    // Sleek open emerald archway posts
    ctx.fillStyle = 'rgba(52, 211, 153, 0.25)';
    ctx.fillRect(2, 0, 3, TILE_SIZE);
    ctx.fillRect(TILE_SIZE - 5, 0, 3, TILE_SIZE);
    ctx.restore();
    return;
  }

  // Translucent amber energy field
  const shimmer = isThumb ? 0.22 : 0.16 + 0.1 * Math.sin(time * 4.5 + y * 0.08);
  ctx.fillStyle = `rgba(255, 209, 102, ${shimmer})`;
  ctx.fillRect(5, 0, TILE_SIZE - 10, TILE_SIZE);

  // Heavy iron outer posts
  ctx.fillStyle = '#252036';
  ctx.fillRect(2, 0, 5, TILE_SIZE);
  ctx.fillRect(TILE_SIZE - 7, 0, 5, TILE_SIZE);
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.6)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(2.5, 0.5, 4, TILE_SIZE - 1);
  ctx.strokeRect(TILE_SIZE - 6.5, 0.5, 4, TILE_SIZE - 1);

  // Glowing horizontal seal bars
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(7, 8);
  ctx.lineTo(TILE_SIZE - 7, 8);
  ctx.moveTo(7, 16);
  ctx.lineTo(TILE_SIZE - 7, 16);
  ctx.moveTo(7, 24);
  ctx.lineTo(TILE_SIZE - 7, 24);
  ctx.stroke();

  // Matching lock diamond emblem (pairs visually with the Switch Plate!)
  ctx.fillStyle = '#141122';
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(16, 10);
  ctx.lineTo(22, 16);
  ctx.lineTo(16, 22);
  ctx.lineTo(10, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.arc(16, 16, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPullRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  reality: Reality,
  time: number,
  isThumb: boolean
): void {
  const cx = x + TILE_SIZE / 2;
  const cy = y + TILE_SIZE / 2 + (isThumb ? 0 : Math.sin(time * 3.8 + x * 0.04) * 2.2);
  const accent = reality === 'solar' ? '#FFD166' : '#38F2E6';

  ctx.save();
  ctx.translate(cx, cy);

  if (!isThumb) {
    // Soft radial celestial halo
    const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 20);
    glow.addColorStop(0, reality === 'solar' ? 'rgba(255,209,102,0.38)' : 'rgba(56,242,230,0.38)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();

    // Outer rotating dashed astrolabe orbit
    ctx.save();
    ctx.rotate(time * 1.4);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Primary glowing ring
  ctx.fillStyle = 'rgba(10, 14, 30, 0.72)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crisp double upward boost chevron
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, 1);
  ctx.lineTo(0, -3.5);
  ctx.lineTo(4, 1);
  ctx.moveTo(-3, 5);
  ctx.lineTo(0, 1.5);
  ctx.lineTo(3, 5);
  ctx.stroke();
  ctx.restore();
}

function drawDashOrb(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  active: boolean,
  time: number,
  isThumb: boolean
): void {
  const cx = tx + TILE_SIZE / 2;
  const cy = ty + TILE_SIZE / 2 + (isThumb ? 0 : Math.sin(time * 4.2 + tx * 0.05) * 2.5);
  ctx.save();
  ctx.translate(cx, cy);

  if (!active) {
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.32)';
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Distinct circular Dash Refill Orb (clearly NOT a collectible shard!)
  if (!isThumb) {
    ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, 14 + Math.sin(time * 4.8) * 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting outer recharge ring
    ctx.save();
    ctx.rotate(time * 2.4);
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 10.5, 0, Math.PI * 1.35);
    ctx.stroke();
    ctx.restore();
  }

  // Smooth circular emerald core
  ctx.fillStyle = '#10B981';
  ctx.beginPath();
  ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#A7F3D0';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Crisp inner white double-dash chevron (») so players immediately read it as Dash Refill
  ctx.strokeStyle = '#ECFDF5';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-3.2, -2.8);
  ctx.lineTo(-0.4, 0);
  ctx.lineTo(-3.2, 2.8);
  ctx.moveTo(0.8, -2.8);
  ctx.lineTo(3.6, 0);
  ctx.lineTo(0.8, 2.8);
  ctx.stroke();
  ctx.restore();
}

function drawAudioRelic(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  time: number,
  accent: string,
  owned: boolean,
  isThumb: boolean
): void {
  const cx = tx + TILE_SIZE / 2;
  const cy = ty + TILE_SIZE / 2 + (isThumb ? 0 : Math.sin(time * 3.1) * 3.2);

  ctx.save();
  ctx.translate(cx, cy);

  if (!isThumb) {
    // Pulsing soundwave resonance rings
    const p1 = (time * 0.7) % 1;
    ctx.strokeStyle = accent;
    ctx.globalAlpha = (owned ? 0.16 : 0.45) * (1 - p1);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 10 + p1 * 14, 0, Math.PI * 2);
    ctx.stroke();

    // Soft halo core
    ctx.fillStyle = accent;
    ctx.globalAlpha = owned ? 0.12 : 0.25;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = owned ? 0.42 : 1;

  // Stylized eighth-note silhouette
  ctx.fillStyle = accent;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Note head
  ctx.beginPath();
  ctx.ellipse(-2.5, 4.5, 4.4, 3.3, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Stem & graceful flag
  ctx.beginPath();
  ctx.moveTo(1.2, 3.5);
  ctx.lineTo(1.2, -7.5);
  ctx.quadraticCurveTo(8, -5.5, 6.2, 0.2);
  ctx.stroke();

  // Inner bright glint dot
  if (!owned) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-3.6, 3.5, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawExitPortal(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  time: number,
  isThumb: boolean
): void {
  const cx = tx + TILE_SIZE / 2;
  const cy = ty + TILE_SIZE / 2;

  ctx.save();
  ctx.translate(cx, cy);

  if (!isThumb) {
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
    glow.addColorStop(0, 'rgba(255, 243, 214, 0.85)');
    glow.addColorStop(0.45, 'rgba(56, 242, 230, 0.42)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer Solar ring
  ctx.rotate(time * 1.4);
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 1.45);
  ctx.stroke();

  // Inner Eclipse counter-ring
  ctx.rotate(-time * 3.1);
  ctx.strokeStyle = '#38F2E6';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.arc(0, 0, 10.5, 0, Math.PI * 1.45);
  ctx.stroke();

  // Bright dual-reality core
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
