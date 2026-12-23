import { TILE_SIZE } from '../engine/constants';
import { getTileAt, isShardActive, isTileBouncePad, isTileSpike } from '../engine/physics';
import type {
  CrumbleBlockState,
  DashOrbState,
  LevelData,
  Reality,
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

/**
 * Renders the full tile grid with neighbor-aware beveled temple masonry,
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
  }
): void {
  const isThumb = options?.isThumbnail ?? false;
  const relicOwned = options?.relicOwned ?? false;
  const relicCollected = options?.relicCollected ?? false;
  const relicAccent = options?.relicAccent ?? '#C4B5FD';
  const activeCheckpointKey = options?.activeCheckpointKey ?? null;
  const crumbleMap = options?.crumbleMap;
  const dashOrbs = options?.dashOrbs;
  const collectedKeys = new Set<string>();
  for (const s of shards) {
    if (s.collected) collectedKeys.add(s.key);
  }

  // Pass 1: Phase-lock & dual-reality media backgrounds (always behind solid geometry)
  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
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
  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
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
  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      const tile = level.tiles[r][c];
      if (tile === 'UNIVERSAL_SOLID') {
        drawUniversalSolid(ctx, level, c, r, pal, reality, isThumb);
      } else if (isWaterCell(level, c, r) && reality === 'eclipse') {
        drawGlacialIce(ctx, level, c, r, isThumb);
      } else if (tile === 'CRUMBLE_BLOCK') {
        const cb = crumbleMap?.get(`${c},${r}`);
        if (!cb || cb.state !== 'broken') {
          drawCrumbleBlock(ctx, c * TILE_SIZE, r * TILE_SIZE, cb?.state === 'shaking', time, isThumb);
        }
      } else if (
        (tile === 'SOLAR_SOLID' && reality === 'solar') ||
        (tile === 'ECLIPSE_SOLID' && reality === 'eclipse')
      ) {
        drawActiveRealitySolid(ctx, level, c, r, pal, reality, isThumb);
      }
    }
  }

  // Pass 4: Spikes, Bounce Pads, Spawn Altar, Exit Portal, Shards
  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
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
  const isSurface = !isWaterCell(level, c, r - 1);
  const leftEdge = !isWaterCell(level, c - 1, r);
  const rightEdge = !isWaterCell(level, c + 1, r);

  // Compute depth tier cheaply (0 = surface, 1 = mid, 2+ = deep oasis teal)
  let depth = 0;
  if (!isSurface) {
    depth = isWaterCell(level, c, r - 2) ? 2 : 1;
  }

  // Seamless flat layered fills (zero grid seams, super efficient!)
  ctx.fillStyle =
    depth === 0
      ? 'rgba(45, 212, 191, 0.56)'
      : depth === 1
      ? 'rgba(20, 158, 158, 0.68)'
      : 'rgba(13, 108, 118, 0.78)';
  ctx.fillRect(x, y, TILE_SIZE + 0.5, TILE_SIZE + 0.5);

  if (!isThumb) {
    // Soft sun-dappled caustic ribbons on surface/shallow tiles
    if (depth === 0) {
      const causticShift = Math.sin(time * 2.2 + c * 0.85) * 4;
      ctx.fillStyle = 'rgba(204, 251, 241, 0.22)';
      ctx.fillRect(x + 4 + causticShift * 0.4, y + 8, TILE_SIZE * 0.55, 2.5);
    } else if ((c + r) % 2 === 0) {
      // Gentle rising bubbles inside deep basin
      const by = (time * 18 + c * 11 + r * 7) % (TILE_SIZE - 4);
      ctx.fillStyle = 'rgba(224, 255, 250, 0.34)';
      ctx.beginPath();
      ctx.arc(x + 10 + ((c * 7) % 12), y + TILE_SIZE - by, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle dark water-wall contact shading on basin edges
    ctx.fillStyle = 'rgba(8, 47, 56, 0.32)';
    if (leftEdge) ctx.fillRect(x, y, 2.5, TILE_SIZE);
    if (rightEdge) ctx.fillRect(x + TILE_SIZE - 2.5, y, 2.5, TILE_SIZE);
  }

  // Smooth continuous sinusoidal surface crest & glowing foam highlight
  if (isSurface) {
    if (isThumb) {
      ctx.fillStyle = 'rgba(224, 255, 252, 0.82)';
      ctx.fillRect(x, y, TILE_SIZE + 0.5, 3);
      return;
    }
    const w0 = Math.sin(time * 3.2 + c * 1.15) * 2.4;
    const w1 = Math.sin(time * 3.2 + (c + 0.5) * 1.15) * 2.4;
    const w2 = Math.sin(time * 3.2 + (c + 1) * 1.15) * 2.4;
    ctx.fillStyle = 'rgba(224, 255, 252, 0.86)';
    ctx.beginPath();
    ctx.moveTo(x, y + 2 + w0);
    ctx.quadraticCurveTo(x + TILE_SIZE / 2, y + 2 + w1, x + TILE_SIZE + 0.5, y + 2 + w2);
    ctx.lineTo(x + TILE_SIZE + 0.5, y + 5.2 + w2);
    ctx.quadraticCurveTo(x + TILE_SIZE / 2, y + 5.2 + w1, x, y + 5.2 + w0);
    ctx.closePath();
    ctx.fill();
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
  const topOpen = !isWaterCell(level, c, r - 1);
  const botOpen = !isWaterCell(level, c, r + 1);
  const leftOpen = !isWaterCell(level, c - 1, r);
  const rightOpen = !isWaterCell(level, c + 1, r);

  // Seamless translucent glacial slab (no boxy tile borders!)
  ctx.fillStyle = topOpen ? '#67E8F9' : '#22A6B8';
  ctx.fillRect(x, y, TILE_SIZE + 0.5, TILE_SIZE + 0.5);

  if (!isThumb) {
    // Deep sapphire crystal core on interior cells
    ctx.fillStyle = 'rgba(14, 116, 144, 0.34)';
    ctx.fillRect(x, y + (topOpen ? 4 : 0), TILE_SIZE + 0.5, TILE_SIZE - (topOpen ? 4 : 0));

    // Sparse diagonal crystalline reflection facets spanning nicely across pool
    if ((c + r) % 2 === 0) {
      ctx.fillStyle = 'rgba(236, 254, 255, 0.24)';
      ctx.beginPath();
      ctx.moveTo(x + 4, y + TILE_SIZE);
      ctx.lineTo(x + 18, y);
      ctx.lineTo(x + 25, y);
      ctx.lineTo(x + 11, y + TILE_SIZE);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Crisp frost crust only on exposed edges
  ctx.fillStyle = '#ECFEFF';
  if (topOpen) ctx.fillRect(x, y, TILE_SIZE + 0.5, 4);
  ctx.fillStyle = 'rgba(207, 250, 254, 0.55)';
  if (leftOpen) ctx.fillRect(x, y, 2.5, TILE_SIZE);
  ctx.fillStyle = 'rgba(8, 51, 68, 0.42)';
  if (rightOpen) ctx.fillRect(x + TILE_SIZE - 2.5, y, 2.5, TILE_SIZE);
  if (botOpen) ctx.fillRect(x, y + TILE_SIZE - 2.5, TILE_SIZE, 2.5);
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
  x: number,
  y: number,
  shaking: boolean,
  time: number,
  isThumb: boolean
): void {
  const ox = shaking && !isThumb ? Math.sin(time * 75) * 2.2 : 0;
  const oy = shaking && !isThumb ? Math.cos(time * 65) * 1.4 : 0;

  ctx.save();
  ctx.translate(x + ox, y + oy);

  // Cracked amber-terracotta fragile stone
  ctx.fillStyle = shaking ? '#C96A53' : '#7A5448';
  ctx.fillRect(1, 1, TILE_SIZE - 2, TILE_SIZE - 2);
  ctx.fillStyle = shaking ? '#F4A261' : '#A67A68';
  ctx.fillRect(3, 3, TILE_SIZE - 6, 4);

  // Distinct jagged fault-line cracks
  if (!isThumb) {
    ctx.strokeStyle = shaking ? '#2D0F0C' : '#3E251F';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(8, 2);
    ctx.lineTo(13, 12);
    ctx.lineTo(10, 21);
    ctx.lineTo(16, 30);
    ctx.moveTo(13, 12);
    ctx.lineTo(24, 17);
    ctx.lineTo(29, 24);
    ctx.stroke();
  }

  ctx.strokeStyle = shaking ? '#FFD166' : 'rgba(255, 224, 194, 0.32)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(1.5, 1.5, TILE_SIZE - 3, TILE_SIZE - 3);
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

  // Emerald halo
  if (!isThumb) {
    ctx.fillStyle = 'rgba(52, 211, 153, 0.25)';
    ctx.beginPath();
    ctx.arc(0, 0, 14 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(isThumb ? Math.PI / 4 : Math.PI / 4 + Math.sin(time * 2.5) * 0.15);
  ctx.fillStyle = '#34D399';
  ctx.fillRect(-6.5, -6.5, 13, 13);
  ctx.fillStyle = '#ECFDF5';
  ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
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
