import { getTrackById } from '../audio/tracks';
import {
  GRID_Y_OFFSET,
  INTERNAL_HEIGHT,
  INTERNAL_WIDTH,
} from '../engine/constants';
import type { GameSimulation } from '../engine/simulation';
import type { LevelData, Reality, ShardCoord } from '../engine/types';
import { getStyleById } from '../storage/cosmetics';
import { drawCharacter, drawGhostTraveler } from './characterRenderer';
import { drawEnemies } from './enemyRenderer';
import { getPalette, type RealityPalette } from './palettes';
import { drawParallaxBackdrop } from './parallax';
import { drawTiles } from './tileRenderer';

/**
 * Dual-buffer HTML5 2D Canvas renderer for SOLSTICE.
 * Maintains two lightweight offscreen 960x540 world canvases so every phase shift
 * renders a true expanding radial circular clip() shockwave revealing the new reality
 * over the old one in real time (180ms).
 */
export class SolsticeRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private fromBuffer: HTMLCanvasElement;
  private fromCtx: CanvasRenderingContext2D;
  private toBuffer: HTMLCanvasElement;
  private toCtx: CanvasRenderingContext2D;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable');
    this.ctx = ctx;

    this.fromBuffer = document.createElement('canvas');
    this.fromBuffer.width = INTERNAL_WIDTH;
    this.fromBuffer.height = INTERNAL_HEIGHT;
    this.fromCtx = this.fromBuffer.getContext('2d')!;

    this.toBuffer = document.createElement('canvas');
    this.toBuffer.width = INTERNAL_WIDTH;
    this.toBuffer.height = INTERNAL_HEIGHT;
    this.toCtx = this.toBuffer.getContext('2d')!;

    this.resize();
  }

  public resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(INTERNAL_WIDTH * this.dpr);
    this.canvas.height = Math.round(INTERNAL_HEIGHT * this.dpr);
  }

  public render(sim: GameSimulation): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Subtle directional camera shake
    const shakeX =
      sim.shakeIntensity > 0
        ? (Math.random() - 0.5) * sim.shakeIntensity * 1.45 +
          sim.shakeDirX * sim.shakeIntensity * 0.45
        : 0;
    const shakeY =
      sim.shakeIntensity > 0
        ? (Math.random() - 0.5) * sim.shakeIntensity * 1.45 +
          sim.shakeDirY * sim.shakeIntensity * 0.45
        : 0;

    ctx.translate(Math.round(shakeX * 10) / 10, Math.round(shakeY * 10) / 10);

    const sw = sim.shockwave;
    if (sw.active) {
      // Render old reality to base buffer, new reality to target buffer
      this.renderWorldPass(
        this.fromCtx,
        sim.level,
        sw.fromReality,
        sim.time,
        sim.player.x,
        sim.player.y,
        sim.shards,
        sim.player.phaseLockDenyTimer,
        sim
      );
      this.renderWorldPass(
        this.toCtx,
        sim.level,
        sw.toReality,
        sim.time,
        sim.player.x,
        sim.player.y,
        sim.shards,
        sim.player.phaseLockDenyTimer,
        sim
      );

      ctx.drawImage(this.fromBuffer, 0, 0);

      // Ease-out radial expansion covering full screen diagonal (~1150px)
      const progress = Math.min(1, sw.elapsed / sw.duration);
      const eased = 1 - Math.pow(1 - progress, 2.4);
      const radius = eased * 1140;

      ctx.save();
      ctx.beginPath();
      ctx.arc(sw.originX, sw.originY, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(this.toBuffer, 0, 0);
      ctx.restore();

      // Glowing leading shockwave rim ring
      const rimColor = sw.toReality === 'solar' ? '#FFD166' : '#38F2E6';
      ctx.save();
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = Math.max(1.5, (1 - progress) * 8);
      ctx.globalAlpha = Math.max(0.15, 1 - progress * 0.72);
      ctx.shadowColor = rimColor;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(sw.originX, sw.originY, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      this.renderWorldPass(
        ctx,
        sim.level,
        sim.reality,
        sim.time,
        sim.player.x,
        sim.player.y,
        sim.shards,
        sim.player.phaseLockDenyTimer,
        sim
      );
    }

    // Crisp subtle atmospheric vignette
    const pal = getPalette(sim.reality);
    const vig = ctx.createRadialGradient(
      INTERNAL_WIDTH / 2,
      INTERNAL_HEIGHT / 2,
      INTERNAL_HEIGHT * 0.38,
      INTERNAL_WIDTH / 2,
      INTERNAL_HEIGHT / 2,
      INTERNAL_WIDTH * 0.65
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, pal.vignette);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, INTERNAL_WIDTH, INTERNAL_HEIGHT);

    ctx.restore();
  }

  private renderWorldPass(
    ctx: CanvasRenderingContext2D,
    level: LevelData,
    reality: Reality,
    time: number,
    _playerX: number,
    _playerY: number,
    shards: ShardCoord[],
    denyTimer: number,
    sim: GameSimulation
  ): void {
    const pal = getPalette(reality);
    drawParallaxBackdrop(ctx, pal, reality, time, sim.camera.x + INTERNAL_WIDTH / 2, sim.camera.y + INTERNAL_HEIGHT / 2);
    this.drawAmbientMotes(ctx, sim, pal);

    const relicTrack = level.audioRelicId ? getTrackById(level.audioRelicId) : null;

    ctx.save();
    ctx.translate(-Math.round(sim.camera.x), Math.round(GRID_Y_OFFSET - sim.camera.y));
    drawTiles(ctx, level, pal, reality, time, shards, denyTimer, {
      relicOwned: sim.relicAlreadyOwned,
      relicCollected: sim.relicCollected,
      relicAccent: relicTrack?.accent ?? '#C4B5FD',
      activeCheckpointKey: sim.activeCheckpointKey,
      crumbleMap: sim.crumbleMap,
      dashOrbs: sim.dashOrbs,
    });

    // Dash afterimage trail
    for (const a of sim.afterimages) {
      const ratio = 1 - a.life / a.maxLife;
      ctx.save();
      ctx.globalAlpha = ratio * 0.42;
      drawGhostTraveler(ctx, a.x, a.y, a.facing, a.reality);
      ctx.restore();
    }

    // All 5 dual-reality enemy archetypes + turret projectiles
    if (sim.enemies.length > 0 || sim.projectiles.length > 0) {
      drawEnemies(ctx, sim.enemies, sim.projectiles, reality, time);
    }

    // Personal-best Ghost Replay silhouette racing beside the player
    const ghost = sim.getGhostPose();
    if (ghost) {
      drawGhostTraveler(ctx, ghost.x, ghost.y, ghost.facing, ghost.reality);
    }

    drawCharacter(ctx, sim.player, pal, reality, time, getStyleById(sim.activeStyleId));
    this.drawParticles(ctx, sim);
    ctx.restore();
  }

  private drawAmbientMotes(
    ctx: CanvasRenderingContext2D,
    sim: GameSimulation,
    pal: RealityPalette
  ): void {
    ctx.save();
    ctx.fillStyle = pal.moteColor;
    for (const m of sim.particles.motes) {
      const pulse = 0.65 + 0.35 * Math.sin(sim.time * 2.2 + m.phase);
      ctx.globalAlpha = m.alpha * pulse;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, sim: GameSimulation): void {
    ctx.save();
    for (const p of sim.particles.particles) {
      const ratio = 1 - p.life / p.maxLife;
      ctx.globalAlpha = Math.max(0, ratio * p.alpha);

      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, ratio * 3.5);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'shatter' || p.kind === 'shard') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        const s = p.size * (0.45 + 0.55 * ratio);
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.72, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.72, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.45 + 0.55 * ratio), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

/**
 * Renders a crisp miniature preview of a level onto a small canvas for Level Select cards.
 */
export function renderLevelThumbnail(canvas: HTMLCanvasElement, level: LevelData): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  // Crop thumbnails cleanly to the first 960x540 screen for sprawling scrolling stages
  const viewW = Math.min(INTERNAL_WIDTH, level.cols * 32);
  const viewH = Math.min(INTERNAL_HEIGHT, level.rows * 32);
  ctx.save();
  ctx.scale(w / viewW, h / viewH);

  const pal = getPalette(level.startingReality);
  drawParallaxBackdrop(ctx, pal, level.startingReality, 0, viewW / 2, viewH / 2);

  ctx.save();
  ctx.translate(0, GRID_Y_OFFSET);
  drawTiles(ctx, level, pal, level.startingReality, 0, [], 0, { isThumbnail: true });
  ctx.restore();

  ctx.restore();
}
