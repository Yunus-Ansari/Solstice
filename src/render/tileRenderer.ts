import { TILE_SIZE } from '../engine/constants';
import { drawBloom, drawThorns } from './bloomRenderer';
import { getTileAt, isShardActive, isTileBouncePad, isTileSpike, isWater } from '../engine/physics';
import type {
  CrumbleBlockState,
  DashOrbState,
  LevelData,
  Reality,
  RoomDoor,
  ShardCoord,
} from '../engine/types';
import { drawCrumblingBlock } from './crumbleRenderer';
import { drawRealmBlock, drawRisingAir } from './realmBlockRenderer';
import { drawEnemyThumbnail } from './enemyRenderer';
import { lookOf } from './biomes';
import { drawGates } from './fixturesRenderer';
import { drawGround, GROUND_TONES } from './groundRenderer';
import type { RealityPalette } from './palettes';
import { drawPassages } from './passageRenderer';
import { drawRiverMouths } from './riverRenderer';
import { drawRuins } from './ruinRenderer';
import { drawVillage } from './villageRenderer';
import { drawPools, type Swimmer } from './waterRenderer';
import { drawShard, type ShardKind } from './shardRenderer';

function isWaterCell(level: LevelData, c: number, r: number): boolean {
  const t = getTileAt(level, c, r);
  if (isWater(t)) return true;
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

/** Stone on the small pictures of levels: just its color and a bright top */
function drawThumbStone(ctx: CanvasRenderingContext2D, level: LevelData, c: number, r: number, reality: Reality): void {
  const tone = GROUND_TONES[reality];
  ctx.fillStyle = tone.body;
  ctx.fillRect(c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE + 0.5, TILE_SIZE + 0.5);
  if (getTileAt(level, c, r - 1) !== 'UNIVERSAL_SOLID') {
    ctx.fillStyle = tone.lip;
    ctx.fillRect(c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE + 0.5, 4);
  }
}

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
    /** Explore draws its lantern together with the bench beside it */
    ownRestSpot?: boolean;
    /** Seconds since each flower last threw somebody */
    bloomAges?: Map<string, number>;
    crumbleMap?: Map<string, CrumbleBlockState>;
    dashOrbs?: DashOrbState[];
    /** How far the ruins that rebuild themselves have come, 0 to 1 */
    ruins?: number;
    /** 0 on low graphics, 1 on high */
    effects?: number;
    /** Players, who ripple the water they touch */
    swimmers?: Swimmer[];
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
    drawVillage(ctx, level, reality, time, options?.effects ?? 1, view ?? null, options?.swimmers ?? []);
    for (const door of level.room?.doors ?? []) drawDoorLight(ctx, door, reality, time);
  }

  // Pass 1: Phase-lock & dual-reality media backgrounds (always behind solid geometry)
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const tile = level.tiles[r][c];
      if (tile === 'PHASE_LOCK_ZONE') {
        drawPhaseLockTile(ctx, level, c, r, pal, time, phaseLockDenyTimer, isThumb);
      } else if (tile === 'THERMAL_UPDRAFT') {
        drawRisingAir(ctx, level, c, r, reality === 'solar', time, isThumb);
      } else if (isThumb && isWaterCell(level, c, r) && reality === 'solar') {
        drawOasisWater(ctx, level, c, r);
      }
    }
  }

  if (!isThumb) {
    drawPools(
      ctx,
      level,
      (c, r) => isWaterCell(level, c, r),
      reality,
      time,
      options?.effects ?? 1,
      view ?? { x: 0, y: 0, w: level.cols * TILE_SIZE, h: level.rows * TILE_SIZE },
      options?.swimmers
    );
  }

  // Pass 2: Inactive wireframe blocks (slightly behind active solids)
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const tile = level.tiles[r][c];
      if (
        (tile === 'SOLAR_SOLID' && reality === 'eclipse') ||
        (tile === 'ECLIPSE_SOLID' && reality === 'solar')
      ) {
        drawRealmBlock(ctx, level, c, r, tile, false, time, isThumb);
      }
    }
  }

  // Pass 3: Active solid masonry blocks
  if (!isThumb) {
    drawGround(
      ctx,
      level,
      reality,
      lookOf(level),
      view ?? { x: 0, y: 0, w: level.cols * TILE_SIZE, h: level.rows * TILE_SIZE }
    );
  }
  if (!isThumb) {
    const seen = view ?? { x: 0, y: 0, w: level.cols * TILE_SIZE, h: level.rows * TILE_SIZE };
    drawRiverMouths(ctx, level, reality, time, seen, options?.effects ?? 1);
    drawGates(ctx, level, Boolean(crumbleMap?.has('__gates_open__')), reality, time);
    drawPassages(ctx, level, reality, time, options?.effects ?? 1, seen, options?.swimmers ?? []);
    drawRuins(ctx, level, reality, options?.ruins ?? 0, time, options?.effects ?? 1, seen, options?.swimmers ?? []);
  }
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const tile = level.tiles[r][c];
      if (tile === 'UNIVERSAL_SOLID') {
        if (isThumb) drawThumbStone(ctx, level, c, r, reality);
      } else if (isThumb && isWaterCell(level, c, r) && reality === 'eclipse') {
        drawGlacialIce(ctx, level, c, r);
      } else if (tile === 'CRUMBLE_BLOCK') {
        drawCrumblingBlock(ctx, level, c, r, crumbleMap, reality, time);
      } else if (tile === 'BREAKABLE_WALL') {
        const cb = crumbleMap?.get(`${c},${r}`);
        if (!cb || cb.state !== 'broken') {
          drawBreakableWall(ctx, level, c, r, reality, time, isThumb);
        }
      } else if (tile === 'LOCKED_GATE') {
        if (isThumb) {
          ctx.fillStyle = '#C08E58';
          for (let i = 0; i < 3; i++) ctx.fillRect(c * TILE_SIZE + 4 + i * 10, r * TILE_SIZE, 4, TILE_SIZE);
        }
      } else if (tile === 'SWITCH_PLATE') {
        const active = Boolean(crumbleMap?.has('__gates_open__'));
        drawSwitchPlate(ctx, c * TILE_SIZE, r * TILE_SIZE, active, time, isThumb);
      } else if (tile === 'PULL_RING') {
        drawPullRing(ctx, c * TILE_SIZE, r * TILE_SIZE, reality, time, isThumb);
      } else if (
        (tile === 'SOLAR_SOLID' && reality === 'solar') ||
        (tile === 'ECLIPSE_SOLID' && reality === 'eclipse')
      ) {
        drawRealmBlock(ctx, level, c, r, tile, true, time, isThumb);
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

  // Pass 4: Thorns, Flowers, Spawn Altar, Exit Portal, Shards
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const tile = level.tiles[r][c];
      const tx = c * TILE_SIZE;
      const ty = r * TILE_SIZE;

      if (tile === 'THORNS') drawThorns(ctx, c * TILE_SIZE, r * TILE_SIZE, reality, time, isThumb);
      if (tile === 'SOLAR_SPIKE' || tile === 'ECLIPSE_SPIKE') {
        if (isTileSpike(tile, reality)) {
          drawThorns(ctx, tx, ty, tile === 'SOLAR_SPIKE' ? 'solar' : 'eclipse', time, isThumb);
        } else if (isTileBouncePad(tile, reality)) {
          drawBloom(
            ctx,
            tx,
            ty,
            tile === 'SOLAR_SPIKE' ? 'night' : 'sun',
            time,
            isThumb,
            options?.bloomAges?.get(`${c},${r}`)
          );
        }
      } else if (tile === 'SPAWN' && !isThumb) {
        drawSpawnAltar(ctx, tx, ty, pal, time);
      } else if (tile === 'EXIT_PORTAL') {
        drawExitPortal(ctx, tx, ty, time, isThumb);
      } else if (tile === 'CHECKPOINT' && !options?.ownRestSpot) {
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
          if (isThumb) drawTinyShard(ctx, tx + TILE_SIZE / 2, ty + TILE_SIZE / 2, tile);
          else drawShard(ctx, tx + TILE_SIZE / 2, ty + TILE_SIZE / 2, tile, isShardActive(tile, reality), time, c * 0.7 + r * 1.1);
        }
      }
    }
  }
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

/** Shards in the small level pictures; the game itself uses the ones in shardRenderer */
function drawTinyShard(ctx: CanvasRenderingContext2D, cx: number, cy: number, tile: ShardKind): void {
  ctx.fillStyle = tile === 'SHARD_SOLAR' ? '#FFD166' : tile === 'SHARD_ECLIPSE' ? '#38F2E6' : '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 11);
  ctx.lineTo(cx + 8.5, cy);
  ctx.lineTo(cx, cy + 11);
  ctx.lineTo(cx - 8.5, cy);
  ctx.fill();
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

/** Flat water for the small level pictures; the game itself uses drawPools */
function drawOasisWater(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  c: number,
  r: number
): void {
  const x = c * TILE_SIZE;
  const y = r * TILE_SIZE;
  const tileAbove = getTileAt(level, c, r - 1);
  // Only render a wave crest when exposed to OPEN AIR (never under a solid stone overhang!)
  const isSurface =
    !isWaterCell(level, c, r - 1) &&
    tileAbove !== 'UNIVERSAL_SOLID' &&
    tileAbove !== 'CRUMBLE_BLOCK';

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

  if (isSurface) {
    ctx.fillStyle = 'rgba(224, 255, 252, 0.85)';
    ctx.fillRect(x, y, TILE_SIZE, 3);
  }
}

/** Flat ice for the small level pictures */
function drawGlacialIce(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  c: number,
  r: number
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

/** Rock that a dash can break: loose stones with light behind them */
function drawBreakableWall(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  c: number,
  r: number,
  reality: Reality,
  time: number,
  isThumb: boolean
): void {
  const tone = lookOf(level).tones[reality];
  const glow = reality === 'solar' ? '255,178,84' : '88,236,228';
  const rnd = (k: number) => {
    const v = Math.sin(c * 127.1 + r * 311.7 + k * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  ctx.save();
  ctx.translate(c * TILE_SIZE, r * TILE_SIZE);
  ctx.fillStyle = tone.body;
  ctx.fillRect(-0.3, 0, TILE_SIZE + 0.6, TILE_SIZE);
  // Where the cracks meet, and where they leave the block: the same height on both neighbours
  const side = (k: number, a: number, b: number) => {
    const v = Math.sin(a * 91.3 + b * 47.9 + k) * 9631.7;
    return 9 + (v - Math.floor(v)) * 14;
  };
  const x = 11 + rnd(1) * 10;
  const y = 11 + rnd(2) * 10;
  const L = side(1, c, r);
  const R = side(1, c + 1, r);
  const U = side(2, c, r);
  const D = side(2, c, r + 1);
  const stones: Array<[number[], number]> = [
    [[0, 0, U, 0, x, y, 0, L], 0.95],
    [[U, 0, TILE_SIZE, 0, TILE_SIZE, R, x, y], 0.7],
    [[TILE_SIZE, R, TILE_SIZE, TILE_SIZE, D, TILE_SIZE, x, y], 0.32],
    [[D, TILE_SIZE, 0, TILE_SIZE, 0, L, x, y], 0.5],
  ];
  for (const [p, light] of stones) {
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    for (let k = 2; k < p.length; k += 2) ctx.lineTo(p[k], p[k + 1]);
    ctx.closePath();
    ctx.fillStyle = tone.edge;
    ctx.globalAlpha = light;
    ctx.fill();
  }
  if (getTileAt(level, c, r - 1) !== 'UNIVERSAL_SOLID' && getTileAt(level, c, r - 1) !== 'BREAKABLE_WALL') {
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = tone.lip;
    ctx.fillRect(0, 0, TILE_SIZE, 2.4);
  }
  const heat = isThumb ? 0.8 : 0.62 + 0.24 * Math.sin(time * 2.4 + c * 0.9 + r);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const [ex, ey] of [[U, 0], [TILE_SIZE, R], [D, TILE_SIZE], [0, L]]) {
    ctx.moveTo(x, y);
    ctx.lineTo((x + ex) / 2 + (rnd(ex + 3) - 0.5) * 5, (y + ey) / 2 + (rnd(ey + 5) - 0.5) * 5);
    ctx.lineTo(ex, ey);
  }
  ctx.globalAlpha = heat * 0.3;
  ctx.strokeStyle = `rgb(${glow})`;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.globalAlpha = heat;
  ctx.lineWidth = 1.7;
  ctx.stroke();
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
