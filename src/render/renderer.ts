import { getTrackById } from '../audio/tracks';
import {
  GRID_Y_OFFSET,
  INTERNAL_HEIGHT,
  INTERNAL_WIDTH,
  TILE_SIZE,
} from '../engine/constants';
import type { GameSimulation } from '../engine/simulation';
import type { LevelData, Reality, ShardCoord } from '../engine/types';
import { ROOM_BANNER_TIME } from '../engine/world';
import { getStyleById } from '../storage/cosmetics';
import {
  GRAPHICS_PRESETS,
  loadGraphicsPreset,
  type GraphicsPreset,
} from '../storage/graphicsConfig';
import { drawCharacter, drawGhostTraveler } from './characterRenderer';
import { drawEnemies } from './enemyRenderer';
import { drawLevelNpcs, type SpeechView } from './npcRenderer';
import { drawStatues } from './statueRenderer';
import { drawAtmosphericProps, hangingLights } from './propsRenderer';
import { drawRestSpot, drawSitPrompt } from './restSpotRenderer';
import { getPalette, type RealityPalette } from './palettes';
import { drawTiles } from './tileRenderer';
import { drawBackdropStill, drawPictureBackdrop, lookOf } from './biomes';
import { drawDarkness, type Light } from './darknessRenderer';
import { drawBreakables } from './breakablesRenderer';
import { drawFixtures } from './fixturesRenderer';
import { drawLife } from './lifeRenderer';
import { flowOf } from '../engine/physics';
import { drawShadowFront } from './passageRenderer';
import { drawWaterFront, type WaterView } from './waterRenderer';

/**
 * Dual-buffer HTML5 2D Canvas renderer for SOLSTICE.
 * Maintains two lightweight offscreen 960x540 world canvases so every phase shift
 * renders a true expanding radial circular clip() shockwave revealing the new reality
 * over the old one in real time (180ms).
 */
const TAU = Math.PI * 2;

export class SolsticeRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private fromBuffer: HTMLCanvasElement;
  private fromCtx: CanvasRenderingContext2D;
  private toBuffer: HTMLCanvasElement;
  private toCtx: CanvasRenderingContext2D;
  private scale = 1;
  private graphicsPreset: GraphicsPreset = loadGraphicsPreset();
  private mobileFocusX = INTERNAL_WIDTH / 2;
  private mobileFocusY = INTERNAL_HEIGHT / 2;
  private mobileLookAheadX = 0;
  private lastLevelId = '';
  private cssPerUnit = 1;
  private canvasCssW = INTERNAL_WIDTH;
  private canvasCssH = INTERNAL_HEIGHT;
  /** What the player sees, before the camera is added */
  private speechFrame: SpeechView | null = null;
  /** Vertical mode shows character speech in the control deck instead of over the picture */
  public speechOutsidePicture = false;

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

  private computeDesiredScale(cssWidth: number): number {
    const cfg = GRAPHICS_PRESETS[this.graphicsPreset];
    const dpr = Math.min(window.devicePixelRatio || 1, cfg.maxDpr);
    return Math.max(1, Math.min(cfg.maxScale, (cssWidth / INTERNAL_WIDTH) * dpr));
  }

  public setGraphicsPreset(preset: GraphicsPreset): void {
    if (this.graphicsPreset === preset) return;
    this.graphicsPreset = preset;
    this.resize();
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const cssWidth = rect.width > 0 ? rect.width : window.innerWidth || INTERNAL_WIDTH;
    const cfg = GRAPHICS_PRESETS[this.graphicsPreset];
    this.scale = this.computeDesiredScale(cssWidth);
    const targetW = Math.round(INTERNAL_WIDTH * this.scale);
    const targetH = Math.round(INTERNAL_HEIGHT * this.scale);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
      this.fromBuffer.width = targetW;
      this.fromBuffer.height = targetH;
      this.toBuffer.width = targetW;
      this.toBuffer.height = targetH;
    }
    this.ctx.imageSmoothingEnabled = this.graphicsPreset !== 'low';
    this.ctx.imageSmoothingQuality = cfg.smoothingQuality;
  }

  public render(sim: GameSimulation): void {
    // Re-check backing size lazily if layout changed (skip mid-shockwave to prevent flicker/zoom)
    if (!sim.shockwave.active) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width > 0) {
        this.canvasCssW = rect.width;
        this.canvasCssH = rect.height;
        const desiredScale = this.computeDesiredScale(rect.width);
        if (Math.abs(desiredScale - this.scale) > 0.12) {
          this.resize();
        }
      }
    }

    const scaleX = this.canvas.width / INTERNAL_WIDTH;
    const scaleY = this.canvas.height / INTERNAL_HEIGHT;
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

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

    const sx = Math.round(shakeX * 10) / 10;
    const sy = Math.round(shakeY * 10) / 10;

    const isMobileViewport =
      typeof window !== 'undefined' &&
      (window.innerWidth < 900 || Boolean(window.matchMedia?.('(pointer: coarse)').matches));
    const isPortraitViewport =
      typeof window !== 'undefined' && window.innerHeight > window.innerWidth && window.innerWidth < 768;
    // Portrait handheld uses crisp 1.55x sweet-spot zoom with smooth directional look-ahead; landscape keeps 1.25x!
    // On a computer the big Explore rooms made the Traveler tiny, so it gets the landscape view too.
    // Trials keep the full picture for their arenas, and two players need room to spread out.
    const isExploring = Boolean(sim.world) && sim.twoPlayerMode === 'off';
    const zoom = isMobileViewport ? (isPortraitViewport ? 1.55 : 1.25) : isExploring ? 1.25 : 1;

    // Compute mobile zoom state once so BOTH normal frames AND shockwave frames match 1:1 (zero zoom snap on shift!)
    let activeZoom = 1;
    let clampedFocusX = INTERNAL_WIDTH / 2;
    let clampedFocusY = INTERNAL_HEIGHT / 2;
    if (zoom > 1) {
      const px = sim.player.x + sim.player.w / 2 - sim.camera.x;
      const py = sim.player.y + sim.player.h / 2 - sim.camera.y;
      const viewW = INTERNAL_WIDTH / zoom;
      const viewH = INTERNAL_HEIGHT / zoom;
      // Gentle smooth look-ahead: walking right shows more ahead on the right; walking left shows more on the left!
      const desiredLook =
        Math.abs(sim.player.vx) > 25 ? Math.sign(sim.player.vx) * 58 : sim.player.facing * 26;
      this.mobileLookAheadX += (desiredLook - this.mobileLookAheadX) * 0.055;
      const targetX = Math.max(
        viewW / 2,
        Math.min(INTERNAL_WIDTH - viewW / 2, px + this.mobileLookAheadX)
      );
      // Looking up or down moves the camera; without this the zoomed view would follow the player back
      const targetY = Math.max(
        viewH / 2,
        Math.min(INTERNAL_HEIGHT - viewH / 2, py + sim.camera.peekY)
      );
      if (sim.world && this.lastLevelId !== sim.level.id) {
        // New room: cut straight to the player instead of panning across
        this.mobileFocusX = targetX;
        this.mobileFocusY = targetY;
      }
      this.mobileFocusX += (targetX - this.mobileFocusX) * 0.1;
      this.mobileFocusY += (targetY - this.mobileFocusY) * 0.12;
      clampedFocusX = Math.max(viewW / 2, Math.min(INTERNAL_WIDTH - viewW / 2, this.mobileFocusX));
      clampedFocusY = Math.max(viewH / 2, Math.min(INTERNAL_HEIGHT - viewH / 2, this.mobileFocusY));
      activeZoom = zoom;
      ctx.translate(INTERNAL_WIDTH / 2, INTERNAL_HEIGHT / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-clampedFocusX, -clampedFocusY);
    }

    // On phones the picture is cropped to fill the screen, so work out what is really visible
    const cover = Math.max(this.canvasCssW / INTERNAL_WIDTH, this.canvasCssH / INTERNAL_HEIGHT);
    const cssPerUnit = cover * activeZoom;
    this.cssPerUnit = cssPerUnit;
    const seenW = this.canvasCssW / cssPerUnit;
    const seenH = this.canvasCssH / cssPerUnit;
    this.speechFrame = this.speechOutsidePicture
      ? null
      : {
          left: clampedFocusX - seenW / 2,
          right: clampedFocusX + seenW / 2,
          top: clampedFocusY - seenH / 2,
          bottom: clampedFocusY + seenH / 2,
          cssPerUnit,
          hudPx: isPortraitViewport ? 0 : this.canvasCssW < 900 ? 38 : 60,
        };

    const sw = sim.shockwave;
    if (sim.twoPlayerMode === 'versus' && sim.player2) {
      // Dedicated Top / Bottom Split-Screen with accurate per-player vertical centering (never clips players!)
      const halfH = INTERNAL_HEIGHT / 2;
      const worldH = Math.max(INTERNAL_HEIGHT, sim.level.rows * 32);
      const renderPane = (
        topY: number,
        cam: { x: number; y: number },
        focusCenterY: number,
        label: string,
        accent: string,
        reality: Reality,
        denyTimer: number
      ) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, topY, INTERNAL_WIDTH, halfH);
        ctx.clip();
        const maxVertOffset = Math.max(0, worldH - halfH);
        const vertOffset = Math.max(
          0,
          Math.min(maxVertOffset, focusCenterY - cam.y - halfH * 0.52)
        );
        ctx.translate(sx, topY - vertOffset + sy);
        const origCamX = sim.camera.x;
        const origCamY = sim.camera.y;
        sim.camera.x = cam.x;
        sim.camera.y = cam.y;
        this.renderWorldPass(
          ctx,
          sim.level,
          reality,
          sim.time,
          sim.player.x,
          sim.player.y,
          sim.shards,
          denyTimer,
          sim
        );
        sim.camera.x = origCamX;
        sim.camera.y = origCamY;
        ctx.restore();

        // Crisp subtle pane pill
        ctx.save();
        ctx.fillStyle = 'rgba(7, 9, 20, 0.78)';
        ctx.beginPath();
        ctx.roundRect(12, topY + 10, 48, 18, 9);
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        ctx.fillStyle = accent;
        ctx.textAlign = 'center';
        ctx.fillText(label, 36, topY + 22);
        ctx.restore();
      };

      renderPane(0, sim.camera, sim.player.y + sim.player.h / 2, 'P1', '#FFD166', sim.reality, sim.player.phaseLockDenyTimer);
      renderPane(halfH, sim.camera2, sim.player2.y + sim.player2.h / 2, 'P2', '#38F2E6', sim.reality2, sim.player2.phaseLockDenyTimer);

      // Sleek Solar -> Eclipse glowing split divider line
      ctx.save();
      const divGrad = ctx.createLinearGradient(0, 0, INTERNAL_WIDTH, 0);
      divGrad.addColorStop(0, '#FFD166');
      divGrad.addColorStop(0.5, '#FFF7DF');
      divGrad.addColorStop(1, '#38F2E6');
      ctx.fillStyle = divGrad;
      ctx.fillRect(0, halfH - 1.5, INTERNAL_WIDTH, 3);
      ctx.restore();
    } else if (sw.active) {
      // Ensure offscreen buffers match main canvas backing pixels 1:1
      if (
        this.fromBuffer.width !== this.canvas.width ||
        this.fromBuffer.height !== this.canvas.height
      ) {
        this.fromBuffer.width = this.canvas.width;
        this.fromBuffer.height = this.canvas.height;
        this.toBuffer.width = this.canvas.width;
        this.toBuffer.height = this.canvas.height;
      }

      // Render old reality to fromBuffer in exact 1:1 canvas space
      this.fromCtx.save();
      this.fromCtx.setTransform(1, 0, 0, 1, 0, 0);
      this.fromCtx.clearRect(0, 0, this.fromBuffer.width, this.fromBuffer.height);
      this.fromCtx.setTransform(scaleX, 0, 0, scaleY, sx * scaleX, sy * scaleY);
      this.renderShared(this.fromCtx, sim, sw.fromReality);
      this.fromCtx.restore();

      // Render new reality to toBuffer in exact 1:1 canvas space
      this.toCtx.save();
      this.toCtx.setTransform(1, 0, 0, 1, 0, 0);
      this.toCtx.clearRect(0, 0, this.toBuffer.width, this.toBuffer.height);
      this.toCtx.setTransform(scaleX, 0, 0, scaleY, sx * scaleX, sy * scaleY);
      this.renderShared(this.toCtx, sim, sw.toReality);
      this.toCtx.restore();

      // Blit 1:1 pixel-aligned buffers WITH the active mobile zoom applied (zero zoom snap on shift!)
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (activeZoom > 1) {
        const cxPx = (INTERNAL_WIDTH / 2) * scaleX;
        const cyPx = (INTERNAL_HEIGHT / 2) * scaleY;
        ctx.translate(cxPx, cyPx);
        ctx.scale(activeZoom, activeZoom);
        ctx.translate(-clampedFocusX * scaleX, -clampedFocusY * scaleY);
      }
      ctx.drawImage(this.fromBuffer, 0, 0);

      // Ease-out radial expansion covering full screen diagonal (~1150px)
      const progress = Math.min(1, sw.elapsed / sw.duration);
      const eased = 1 - Math.pow(1 - progress, 2.4);
      const ox = (sw.originX + sx) * scaleX;
      const oy = (sw.originY + sy) * scaleY;
      const radius = eased * 1140 * Math.max(scaleX, scaleY);

      ctx.save();
      ctx.beginPath();
      ctx.arc(ox, oy, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(this.toBuffer, 0, 0);
      ctx.restore();

      // Crisp double-stroke shockwave rim (avoids GPU clip+shadowBlur glitches on Windows)
      const rimColor = sw.toReality === 'solar' ? '#FFD166' : '#38F2E6';
      ctx.strokeStyle = rimColor;
      ctx.globalAlpha = Math.max(0.08, (1 - progress * 0.78) * 0.35);
      ctx.lineWidth = Math.max(3, (1 - progress) * 14 * scaleX);
      ctx.beginPath();
      ctx.arc(ox, oy, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = Math.max(0.18, 1 - progress * 0.72);
      ctx.lineWidth = Math.max(1.5, (1 - progress) * 5.5 * scaleX);
      ctx.beginPath();
      ctx.arc(ox, oy, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.translate(sx, sy);
      this.renderShared(ctx, sim, sim.reality);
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
    this.lastLevelId = sim.level.id;

    if (sim.world) {
      ctx.save();
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
      this.drawWorldOverlay(ctx, sim, activeZoom);
      ctx.restore();
    }
  }

  /** Room-name banner and the fade between rooms (screen space, unaffected by zoom or shake). */
  private drawWorldOverlay(ctx: CanvasRenderingContext2D, sim: GameSimulation, zoom: number): void {
    const w = sim.world;
    if (!w) return;
    if (w.bannerTimer > 0) {
      const t = w.bannerTimer / ROOM_BANNER_TIME;
      const alpha = Math.min(1, (1 - t) / 0.15, t / 0.3);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.textAlign = 'center';
      // Low enough to clear the top bar on a phone held sideways, where the picture is cropped
      const y = 115 + 48 * zoom;
      // Dark band so the name reads over the bright sun
      const band = ctx.createLinearGradient(INTERNAL_WIDTH * 0.2, 0, INTERNAL_WIDTH * 0.8, 0);
      band.addColorStop(0, 'rgba(7, 9, 20, 0)');
      band.addColorStop(0.3, 'rgba(7, 9, 20, 0.72)');
      band.addColorStop(0.7, 'rgba(7, 9, 20, 0.72)');
      band.addColorStop(1, 'rgba(7, 9, 20, 0)');
      ctx.fillStyle = band;
      ctx.fillRect(0, y - 48 * zoom, INTERNAL_WIDTH, 64 * zoom);
      ctx.font = `700 ${11 * zoom}px "JetBrains Mono", monospace`;
      ctx.fillStyle = sim.reality === 'solar' ? '#FFD166' : '#38F2E6';
      ctx.fillText((sim.level.room?.biome ?? '').toUpperCase(), INTERNAL_WIDTH / 2, y - 30 * zoom);
      ctx.font = `700 ${28 * zoom}px "Cinzel", Georgia, serif`;
      ctx.fillStyle = '#FFF7DF';
      ctx.fillText(sim.level.name, INTERNAL_WIDTH / 2, y);
      ctx.restore();
    }
    if (w.notice) {
      const left = w.notice.t;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, left / 0.6));
      ctx.textAlign = 'center';
      const y = INTERNAL_HEIGHT - 92;
      const band = ctx.createLinearGradient(INTERNAL_WIDTH * 0.24, 0, INTERNAL_WIDTH * 0.76, 0);
      band.addColorStop(0, 'rgba(7, 9, 20, 0)');
      band.addColorStop(0.3, 'rgba(7, 9, 20, 0.74)');
      band.addColorStop(0.7, 'rgba(7, 9, 20, 0.74)');
      band.addColorStop(1, 'rgba(7, 9, 20, 0)');
      ctx.fillStyle = band;
      ctx.fillRect(0, y - 24 * zoom, INTERNAL_WIDTH, 36 * zoom);
      ctx.font = `600 ${17 * zoom}px "Cinzel", Georgia, serif`;
      ctx.fillStyle = '#FFF7DF';
      ctx.fillText(w.notice.text, INTERNAL_WIDTH / 2, y);
      ctx.restore();
    }
    const fade = sim.fadeAlpha;
    if (fade > 0) {
      ctx.fillStyle = `rgba(5, 7, 16, ${fade})`;
      ctx.fillRect(0, 0, INTERNAL_WIDTH, INTERNAL_HEIGHT);
    }
  }

  /**
   * The world as player 1 sees it. In co-op player 2 is in the other reality, so they carry a
   * circle of it with them. Where the two stand close together each keeps their own side.
   */
  private renderShared(ctx: CanvasRenderingContext2D, sim: GameSimulation, reality: Reality): void {
    const pass = (r: Reality, deny: number): void =>
      this.renderWorldPass(ctx, sim.level, r, sim.time, sim.player.x, sim.player.y, sim.shards, deny, sim);
    pass(reality, sim.player.phaseLockDenyTimer);
    const p2 = sim.player2;
    if (sim.twoPlayerMode !== 'coop' || !p2 || p2.dead) return;
    const other: Reality = reality === 'solar' ? 'eclipse' : 'solar';
    const ox = -Math.round(sim.camera.x);
    const oy = Math.round(GRID_Y_OFFSET - sim.camera.y);
    const x = p2.x + p2.w / 2 + ox;
    const y = p2.y + p2.h / 2 + oy;
    const radius = 158 + Math.sin(sim.time * 1.7) * 3;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.clip();
    const dx = sim.player.x + sim.player.w / 2 + ox - x;
    const dy = sim.player.y + sim.player.h / 2 + oy - y;
    const apart = Math.hypot(dx, dy);
    const shared = !sim.player.dead && apart < radius * 2;
    // Half the way to player 1, drawn as a line across the circle
    const turn = apart > 1 ? Math.atan2(dy, dx) : 0;
    if (shared) {
      ctx.translate(x, y);
      ctx.rotate(turn);
      ctx.beginPath();
      ctx.rect(-radius - 4, -radius - 4, radius + 4 + Math.max(7, apart / 2), radius * 2 + 8);
      ctx.clip();
      ctx.rotate(-turn);
      ctx.translate(-x, -y);
    }
    pass(other, p2.phaseLockDenyTimer);
    ctx.restore();

    // A thin rim of light in the colour of player 2's side
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    const cut = shared ? Math.max(7, apart / 2) : radius;
    const open = cut < radius ? Math.acos(cut / radius) : 0;
    ctx.beginPath();
    ctx.arc(0, 0, radius, open, TAU - open);
    if (open > 0) ctx.closePath();
    ctx.strokeStyle = other === 'solar' ? '#FFD98A' : '#8FF3EC';
    for (const [wide, strong] of [[9, 0.12], [4, 0.22], [1.4, 0.75]]) {
      ctx.globalAlpha = strong;
      ctx.lineWidth = wide;
      ctx.stroke();
    }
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
    const look = lookOf(level);
    drawPictureBackdrop(ctx, look.scenery, reality, time, sim.camera.x, sim.camera.y, look.along, look.up);
    this.drawAmbientMotes(ctx, sim, pal);

    const relicTrack = level.audioRelicId ? getTrackById(level.audioRelicId) : null;

    ctx.save();
    ctx.translate(-Math.round(sim.camera.x), Math.round(GRID_Y_OFFSET - sim.camera.y));
    const people = sim.player2 ? [sim.player, sim.player2] : [sim.player];
    // Hollow Knight-style atmospheric background props (lanterns, pillars, droplets) across ALL 20 levels!
    drawAtmosphericProps(ctx, level, reality, time, sim.camera.x, INTERNAL_WIDTH, people);
    // Split-screen panes shift the picture vertically, so they keep every row
    const view: WaterView =
      sim.twoPlayerMode === 'versus'
        ? { x: sim.camera.x, y: 0, w: INTERNAL_WIDTH, h: level.rows * 32 }
        : { x: sim.camera.x, y: sim.camera.y, w: INTERNAL_WIDTH, h: INTERNAL_HEIGHT };
    // They stand in a chasm, so its walls and the ground go in front of them
    drawStatues(ctx, sim.statues, reality, time, view);
    drawTiles(ctx, level, pal, reality, time, shards, denyTimer, {
      relicOwned: sim.relicAlreadyOwned,
      relicCollected: sim.relicCollected,
      relicAccent: relicTrack?.accent ?? '#C4B5FD',
      activeCheckpointKey: sim.activeCheckpointKey,
      ownRestSpot: Boolean(sim.world?.bench),
      bloomAges: sim.bloomAges,
      crumbleMap: sim.crumbleMap,
      dashOrbs: sim.dashOrbs,
      ruins: sim.ruins,
      effects: GRAPHICS_PRESETS[this.graphicsPreset].weatherDensity,
      swimmers: people,
      view,
    });

    const world = sim.world;
    if (world) {
      const lively = GRAPHICS_PRESETS[this.graphicsPreset].weatherDensity > 0;
      if (lively) drawLife(ctx, level, look.stone, look.tones[reality], reality, time, view, people);
      drawBreakables(ctx, level, sim.props, reality, time, view, (key) => sim.crumbleMap.has(key));
      drawFixtures(ctx, level, {
        reality,
        time,
        view,
        lamps: world.progress.lamps,
        leverPulled: Boolean(world.lever && world.progress.opened.includes(world.lever.opens)),
        leverAt: world.leverAt,
        broken: sim.crumbleMap,
      });
      if (world.lever) drawSitPrompt(ctx, world.lever, sim.leverPrompt, this.cssPerUnit, 'Pull');
    }

    // Phase 1 Story Mode: friendly NPCs & non-blocking lore whispers (0 DB bytes)
    if (sim.world?.bench) {
      const spot = sim.world.bench;
      const lit = sim.activeCheckpointKey === `${spot.col},${spot.row}`;
      drawRestSpot(ctx, spot, reality, time, lit, sim.player.sitting ?? 0, GRAPHICS_PRESETS[this.graphicsPreset].weatherDensity);
      drawSitPrompt(ctx, sim.world.bench, sim.sitPrompt, this.cssPerUnit);
    }
    if (sim.talkPrompt > 0) {
      const floorY = Math.round((sim.player.y + sim.player.h) / TILE_SIZE) * TILE_SIZE;
      drawSitPrompt(ctx, { x: sim.player.x + sim.player.w / 2, floorY }, sim.talkPrompt, this.cssPerUnit, 'Next');
    }
    const frame = this.speechFrame;
    const camX = Math.round(sim.camera.x);
    const camY = Math.round(sim.camera.y - GRID_Y_OFFSET);
    drawLevelNpcs(
      ctx,
      level,
      sim.player.x,
      sim.player.y,
      reality,
      time,
      frame && {
        ...frame,
        left: frame.left + camX,
        right: frame.right + camX,
        top: frame.top + camY,
        bottom: frame.bottom + camY,
      },
      [sim.player, ...(sim.player2 ? [sim.player2] : []), ...sim.enemies],
      sim.makerTalk
    );

    // All 5 dual-reality enemy archetypes + turret projectiles
    if (sim.enemies.length > 0 || sim.projectiles.length > 0) {
      drawEnemies(ctx, sim.enemies, sim.projectiles, reality, time);
    }

    // Multi-phase interactive bosses (only rendered once player enters the Arena!)
    if ((level.id === 'level-16' || level.id === 'level-20') && sim.bossIntroTriggered && !sim.bossDefeated) {
      const isLeviathan = level.id === 'level-20';
      const bx = sim.bossX;
      const by = sim.bossY;

      // Sealed LEFT Arena energy barrier while fighting so player cannot flee!
      if (sim.bossState === 'intro' || sim.bossState === 'fighting') {
        ctx.save();
        ctx.strokeStyle = isLeviathan ? 'rgba(45, 212, 191, 0.72)' : 'rgba(255, 209, 102, 0.72)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sim.bossArenaLeftX, 0);
        ctx.lineTo(sim.bossArenaLeftX, level.rows * 32);
        ctx.stroke();
        ctx.fillStyle = isLeviathan ? 'rgba(45, 212, 191, 0.12)' : 'rgba(255, 209, 102, 0.12)';
        ctx.fillRect(sim.bossArenaLeftX - 8, 0, 16, level.rows * 32);
        ctx.restore();
      }

      // Telegraphed Horizontal Solar Laser Beam (Eclipse Sovereign Phase II/III)
      if (!isLeviathan && sim.bossLaserTelegraphTimer > 0) {
        ctx.save();
        ctx.strokeStyle = '#FFD166';
        ctx.globalAlpha = 0.45 + 0.45 * Math.sin(time * 28);
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(sim.bossArenaLeftX, sim.bossLaserY);
        ctx.lineTo(level.cols * 32, sim.bossLaserY);
        ctx.stroke();
        ctx.restore();
      } else if (!isLeviathan && sim.bossLaserActiveTimer > 0) {
        ctx.save();
        const beamH = 26 + Math.sin(time * 40) * 4;
        ctx.fillStyle = 'rgba(255, 123, 47, 0.55)';
        ctx.fillRect(sim.bossArenaLeftX, sim.bossLaserY - beamH / 2, level.cols * 32, beamH);
        ctx.fillStyle = '#FFF7DF';
        ctx.fillRect(sim.bossArenaLeftX, sim.bossLaserY - 6, level.cols * 32, 12);
        ctx.restore();
      }

      const charging = sim.bossFireTimer < 0.6;
      const chargeT = charging ? 1 - sim.bossFireTimer / 0.6 : 0;
      const phase = sim.bossHp <= 2 ? 3 : sim.bossHp <= 4 ? 2 : 1;
      const accent =
        sim.bossHitFlash > 0
          ? '#FFFFFF'
          : isLeviathan
          ? phase === 3
            ? '#38F2E6'
            : '#2DD4BF'
          : phase === 3
          ? '#FB7185'
          : reality === 'solar'
          ? '#FF7B2F'
          : '#38F2E6';
      const gold =
        sim.bossHitFlash > 0
          ? '#FFFFFF'
          : isLeviathan
          ? '#A5F3FC'
          : reality === 'solar'
          ? '#FFD166'
          : '#A5F3FC';

      // Unique Tide Leviathan seamless coiled sea-serpent body behind head!
      if (isLeviathan && sim.bossState !== 'dying') {
        const dirSign = sim.player.x < bx ? 1 : -1;
        for (let seg = 5; seg >= 1; seg--) {
          const sx = bx + dirSign * seg * 24;
          const sy = by + seg * 8 + Math.sin(time * 4.2 + seg * 0.85) * 16;
          const r = 22 - seg * 2.5;
          ctx.save();
          // Connecting armor plate
          ctx.fillStyle = sim.bossStunTimer > 0 ? '#1E3A5F' : '#0B363A';
          ctx.strokeStyle = sim.bossStunTimer > 0 ? '#93C5FD' : '#2DD4BF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Dorsal glowing fin spine
          ctx.fillStyle = sim.bossStunTimer > 0 ? '#BAE6FD' : '#38F2E6';
          ctx.beginPath();
          ctx.moveTo(sx - 4, sy - r + 2);
          ctx.lineTo(sx + dirSign * 6, sy - r - 9);
          ctx.lineTo(sx + 6, sy - r + 2);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.save();
      ctx.translate(bx, by);

      // Slow-motion dying multi-ring radial explosion!
      if (sim.bossState === 'dying') {
        const dp = 1 - Math.max(0, sim.bossDeathTimer / 1.2);
        ctx.strokeStyle = isLeviathan ? '#38F2E6' : '#FFD166';
        ctx.globalAlpha = 1 - dp;
        ctx.lineWidth = Math.max(1, 8 * (1 - dp));
        ctx.beginPath();
        ctx.arc(0, 0, 20 + dp * 160, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, 28 * (1 - dp * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }

      // Vertical sky stun beam when Switch Plate cracks the boss shield! (drawn in local boss X = 0)
      if (sim.bossBeamTimer > 0) {
        ctx.save();
        const beamAlpha = Math.min(1, sim.bossBeamTimer / 0.65);
        const beamGrad = ctx.createLinearGradient(-24, 0, 24, 0);
        beamGrad.addColorStop(0, 'rgba(56,242,230,0)');
        beamGrad.addColorStop(0.5, `rgba(255,247,223,${0.75 * beamAlpha})`);
        beamGrad.addColorStop(1, 'rgba(56,242,230,0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(-24, -180, 48, 520);
        ctx.restore();
      }

      // Subtle vulnerability ring reminding players they can Dash / Stomp the core
      if (sim.bossInvulnTimer <= 0) {
        const stunned = sim.bossStunTimer > 0;
        ctx.save();
        ctx.strokeStyle = stunned ? '#FFFFFF' : gold;
        ctx.globalAlpha = stunned ? 0.85 : 0.28 + 0.18 * Math.sin(time * 5);
        ctx.lineWidth = stunned ? 2.8 : 1.6;
        ctx.setLineDash(stunned ? [] : [6, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, (stunned ? 44 : 38) + Math.sin(time * (stunned ? 10 : 3)) * 2, 0, Math.PI * 2);
        ctx.stroke();
        if (stunned) {
          ctx.font = '800 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#FFD166';
          ctx.fillText('STRIKE!', 0, 56);
        }
        ctx.restore();
      }

      if (isLeviathan) {
        // Unique Tide Leviathan — fierce emerald/cyan SEA-SERPENT DRAGON HEAD (zero eyeball, zero sun spikes!)
        const frozen = reality === 'eclipse';
        const bodyFill = sim.bossHitFlash > 0 ? '#FFF7DF' : frozen ? '#1B3B5A' : '#0E4246';
        const crestColor = sim.bossHitFlash > 0 ? '#FFFFFF' : frozen ? '#93C5FD' : '#2DD4BF';
        const jawOpen = 4 + chargeT * 8;

        // Pulsing abyssal aura
        const auraR = 48 + Math.sin(time * 4) * 4 + chargeT * 16;
        const auraGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, auraR);
        auraGrad.addColorStop(0, frozen ? 'rgba(125,211,252,0.42)' : 'rgba(45,212,191,0.42)');
        auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(0, 0, auraR, 0, Math.PI * 2);
        ctx.fill();

        // Face toward the player
        const facing = sim.player.x < bx ? -1 : 1;
        ctx.save();
        ctx.scale(facing, 1);

        // Sweeping back dorsal crest fins & horns
        ctx.fillStyle = crestColor;
        ctx.beginPath();
        ctx.moveTo(-6, -16);
        ctx.lineTo(-34, -36 + Math.sin(time * 4) * 3);
        ctx.lineTo(-18, -12);
        ctx.lineTo(-42, -16 + Math.sin(time * 4 + 1) * 3);
        ctx.lineTo(-16, -2);
        ctx.closePath();
        ctx.fill();

        // Upper armored serpent head & snout
        ctx.fillStyle = bodyFill;
        ctx.strokeStyle = crestColor;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-24, -14);
        ctx.lineTo(14, -18);
        ctx.lineTo(34, -4);
        ctx.lineTo(26, 4);
        ctx.lineTo(-22, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Articulated lower jaw with sharp fangs
        ctx.beginPath();
        ctx.moveTo(-18, 6);
        ctx.lineTo(24, 6 + jawOpen);
        ctx.lineTo(18, 16 + jawOpen);
        ctx.lineTo(-20, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 4 gleaming white fangs
        ctx.fillStyle = '#FFFFFF';
        for (const fx of [4, 14, 22]) {
          ctx.beginPath();
          ctx.moveTo(fx, 4);
          ctx.lineTo(fx + 3, 10);
          ctx.lineTo(fx + 6, 4);
          ctx.closePath();
          ctx.fill();
        }
        ctx.beginPath();
        ctx.moveTo(10, 6 + jawOpen);
        ctx.lineTo(13, jawOpen);
        ctx.lineTo(16, 6 + jawOpen);
        ctx.closePath();
        ctx.fill();

        // Fierce slanted serpent eye (icy crystalline when frozen in Eclipse!)
        ctx.fillStyle = charging ? '#FFFFFF' : frozen ? '#BAE6FD' : '#FFD166';
        ctx.beginPath();
        ctx.moveTo(2, -11);
        ctx.lineTo(16, -9);
        ctx.lineTo(12, -3);
        ctx.lineTo(4, -5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#07111C';
        ctx.fillRect(9, -9, 2.5, 5);

        ctx.restore();
      } else {
        // Unique Eclipse Sovereign — sweeping shadowy wings + golden solar blades + slit eye
        ctx.fillStyle = reality === 'solar' ? '#2A1018' : '#0B162C';
        for (const side of [-1, 1]) {
          const flap = Math.sin(time * 2.8) * 10;
          ctx.beginPath();
          ctx.moveTo(side * 10, -8);
          ctx.quadraticCurveTo(side * 56, -24 + flap, side * 78, 8 + flap * 0.6);
          ctx.quadraticCurveTo(side * 42, 16, side * 12, 16);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = accent;
          ctx.globalAlpha = 0.5;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // Pulsing threat aura (swells brighter during charge telegraph!)
        const auraR = 46 + Math.sin(time * 4) * 4 + chargeT * 18;
        const auraGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, auraR);
        auraGrad.addColorStop(0, charging ? `${accent}AA` : `${accent}44`);
        auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(0, 0, auraR, 0, Math.PI * 2);
        ctx.fill();

        // Counter-rotating jagged outer crown blades
        ctx.save();
        ctx.rotate(time * 0.9);
        ctx.fillStyle = gold;
        for (let i = 0; i < 8; i++) {
          ctx.rotate(Math.PI / 4);
          ctx.beginPath();
          ctx.moveTo(-4, -26);
          ctx.lineTo(0, -39 - (charging ? chargeT * 6 : 0));
          ctx.lineTo(4, -26);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Inner obsidian sovereign armored shell
        ctx.fillStyle = sim.bossHitFlash > 0 ? '#FFF3D6' : '#090915';
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = gold;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Fierce glowing slit eye tracking the player (flares white right before firing!)
        const lookX = Math.sign(sim.player.x - bx) * 4.5;
        const lookY = Math.max(-3, Math.min(3, (sim.player.y - by) * 0.015));
        ctx.fillStyle = charging ? '#FFFFFF' : accent;
        ctx.beginPath();
        ctx.ellipse(lookX, lookY, 11 + chargeT * 3, 3.8 + chargeT * 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#05050D';
        ctx.beginPath();
        ctx.ellipse(lookX, lookY, 2.2, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // Draw crisp screen-space Boss HP Bar in Level 16 (outside world camera transform)

    // Personal-best Ghost Replay silhouette racing beside the player
    const ghost = sim.getGhostPose();
    if (ghost) {
      drawGhostTraveler(ctx, ghost.x, ghost.y, ghost.facing, ghost.reality);
    }

    // Render Player 2 when Local 2-Player Co-Op / Versus is active
    if (sim.player2 && sim.twoPlayerMode !== 'off') {
      drawCharacter(ctx, sim.player2, pal, reality, time, getStyleById(sim.p2StyleId), 'moonlet');
      if (!sim.player2.dead) {
        ctx.save();
        ctx.font = 'bold 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#38F2E6';
        ctx.fillText('P2', sim.player2.x + sim.player2.w / 2, sim.player2.y - 16);
        ctx.restore();
      }
    }

    // Flicker while protected after losing a heart
    const blinking =
      sim.world?.blink && sim.world.invulnTimer > 0 && Math.floor(time * 14) % 2 === 0;
    ctx.save();
    if (blinking) ctx.globalAlpha = 0.35;
    drawCharacter(
      ctx,
      sim.player,
      pal,
      reality,
      time,
      getStyleById(sim.activeStyleId),
      sim.activePetId,
      sim.camera.peekY / 110
    );
    ctx.restore();
    // The near side of the water covers whoever is in it
    if (reality === 'solar') drawWaterFront(ctx, level, view, time, GRAPHICS_PRESETS[this.graphicsPreset].weatherDensity);
    else drawShadowFront(ctx, level, time, view, people);
    if (sim.twoPlayerMode !== 'off' && !sim.player.dead) {
      ctx.save();
      ctx.font = 'bold 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFD166';
      ctx.fillText('P1', sim.player.x + sim.player.w / 2, sim.player.y - 16);
      ctx.restore();
    }
    this.drawParticles(ctx, sim);
    ctx.restore();
    if (world && look.dark > 0) drawDarkness(ctx, look.dark, reality, this.lightsOf(sim, reality, time));

    // Dramatic Boss Intro Title Banner (slams across screen during 1.6s freeze!)
    if ((level.id === 'level-16' || level.id === 'level-20') && sim.bossState === 'intro') {
      const isLeviathan = level.id === 'level-20';
      const p = 1 - Math.max(0, sim.bossIntroTimer / 1.6);
      const alpha = p < 0.15 ? p / 0.15 : p > 0.85 ? (1 - p) / 0.15 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = 'rgba(7, 10, 22, 0.78)';
      ctx.fillRect(0, INTERNAL_HEIGHT / 2 - 44, INTERNAL_WIDTH, 88);
      ctx.strokeStyle = isLeviathan ? '#2DD4BF' : '#FFD166';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, INTERNAL_HEIGHT / 2 - 44);
      ctx.lineTo(INTERNAL_WIDTH, INTERNAL_HEIGHT / 2 - 44);
      ctx.moveTo(0, INTERNAL_HEIGHT / 2 + 44);
      ctx.lineTo(INTERNAL_WIDTH, INTERNAL_HEIGHT / 2 + 44);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillStyle = isLeviathan ? '#38F2E6' : '#FFD166';
      ctx.fillText(
        isLeviathan ? 'TERROR OF THE ABYSS' : 'MASTER OF THE BROKEN SKY',
        INTERNAL_WIDTH / 2,
        INTERNAL_HEIGHT / 2 - 14
      );
      ctx.font = '800 30px "Cinzel", Georgia, serif';
      ctx.fillStyle = '#FFF7DF';
      ctx.fillText(
        isLeviathan ? 'TIDE LEVIATHAN' : 'ECLIPSE SOVEREIGN',
        INTERNAL_WIDTH / 2,
        INTERNAL_HEIGHT / 2 + 20
      );
      ctx.restore();
    }

    // Screen-space Boss HP Bar in Level 16 & Level 20 (only visible inside the Arena, positioned below progress bar!)
    if ((level.id === 'level-16' || level.id === 'level-20') && sim.bossState === 'fighting') {
      const isLeviathan = level.id === 'level-20';
      const phase = sim.bossHp <= 2 ? 3 : sim.bossHp <= 4 ? 2 : 1;
      const barW = 280;
      const barH = 10;
      const bx = (INTERNAL_WIDTH - barW) / 2;
      const by = 78;
      const hpPct = Math.max(0, Math.min(1, sim.bossHp / sim.bossMaxHp));

      ctx.save();
      // Glass pill backing
      ctx.fillStyle = 'rgba(7, 10, 22, 0.82)';
      ctx.strokeStyle = isLeviathan
        ? 'rgba(45, 212, 191, 0.55)'
        : phase === 3
        ? 'rgba(251, 113, 133, 0.55)'
        : 'rgba(255, 209, 102, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx - 14, by - 20, barW + 28, 42, 12);
      ctx.fill();
      ctx.stroke();

      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFF3D6';
      ctx.fillText(isLeviathan ? 'TIDE LEVIATHAN' : 'ECLIPSE SOVEREIGN', bx, by - 6);

      ctx.textAlign = 'right';
      ctx.fillStyle = isLeviathan ? '#38F2E6' : phase === 3 ? '#FB7185' : '#FFD166';
      ctx.fillText(`PHASE ${phase === 3 ? 'III' : phase === 2 ? 'II' : 'I'}`, bx + barW, by - 6);

      // Bar track
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.beginPath();
      ctx.roundRect(bx, by, barW, barH, 99);
      ctx.fill();

      // Bar fill
      if (hpPct > 0) {
        const grad = ctx.createLinearGradient(bx, 0, bx + barW, 0);
        if (phase === 3) {
          grad.addColorStop(0, '#FB7185');
          grad.addColorStop(1, '#FFD166');
        } else {
          grad.addColorStop(0, '#FFD166');
          grad.addColorStop(1, '#38F2E6');
        }
        ctx.fillStyle = sim.bossHitFlash > 0 ? '#FFFFFF' : grad;
        ctx.beginPath();
        ctx.roundRect(bx, by, Math.max(8, barW * hpPct), barH, 99);
        ctx.fill();
      }

      // Micro-hint
      const stunned = sim.bossStunTimer > 0;
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = stunned ? '#38F2E6' : 'rgba(255, 243, 214, 0.6)';
      ctx.fillText(
        stunned ? 'STUNNED — STRIKE CORE!' : 'DASH / STOMP CORE OR HIT SWITCH',
        INTERNAL_WIDTH / 2,
        by + barH + 10
      );
      ctx.restore();
    }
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

    // Dynamic atmospheric weather (golden sand gusts in Solar, drifting aurora snow in Eclipse!)
    // Scaled by active Graphics Preset (0 = off on Low for cooler phones!)
    const weatherDensity = GRAPHICS_PRESETS[this.graphicsPreset].weatherDensity;
    if (weatherDensity > 0) {
      if (sim.reality === 'solar') {
        const count = Math.round(10 * weatherDensity);
        ctx.strokeStyle = 'rgba(255, 224, 150, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.lineCap = 'round';
        for (let i = 0; i < count; i++) {
          const wx = ((sim.time * (145 + (i % 4) * 38) + i * 137) % (INTERNAL_WIDTH + 120)) - 60;
          const wy = ((i * 59 + Math.sin(sim.time * 1.1 + i) * 18) % INTERNAL_HEIGHT + INTERNAL_HEIGHT) % INTERNAL_HEIGHT;
          const len = 26 + (i % 3) * 16;
          ctx.globalAlpha = 0.14 + 0.1 * Math.sin(sim.time * 2 + i);
          ctx.beginPath();
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + len, wy + 2.5);
          ctx.stroke();
        }
      } else {
        const count = Math.round(20 * weatherDensity);
        ctx.fillStyle = 'rgba(186, 250, 255, 0.65)';
        for (let i = 0; i < count; i++) {
          const sx =
            ((i * 83 - sim.time * (14 + (i % 3) * 7) + Math.sin(sim.time * 1.3 + i) * 16) %
              INTERNAL_WIDTH +
              INTERNAL_WIDTH) %
            INTERNAL_WIDTH;
          const sy = (sim.time * (28 + (i % 4) * 12) + i * 67) % INTERNAL_HEIGHT;
          const r = 0.9 + (i % 3) * 0.55;
          ctx.globalAlpha = 0.28 + 0.32 * Math.abs(Math.sin(sim.time * 1.9 + i));
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  /** Everything in view that gives light, for places under the ground */
  private lightsOf(sim: GameSimulation, reality: Reality, time: number): Light[] {
    const ox = -Math.round(sim.camera.x);
    const oy = Math.round(GRID_Y_OFFSET - sim.camera.y);
    const lights: Light[] = [];
    const add = (x: number, y: number, r: number, power: number) => {
      if (x + ox > -r && x + ox < INTERNAL_WIDTH + r && y + oy > -r && y + oy < INTERNAL_HEIGHT + r) {
        lights.push({ x: x + ox, y: y + oy, r, power });
      }
    };
    const breath = 1 + Math.sin(time * 2.3) * 0.015;
    const p = sim.player;
    if (!p.dead) add(p.x + p.w / 2 + p.facing * 8, p.y + p.h / 2, 250 * breath, 1);
    for (const l of hangingLights) add(l.x, l.y + 14, 140, 0.8);
    for (const d of sim.level.room?.doors ?? []) add(((d.c0 + d.c1 + 1) / 2) * 32, ((d.r0 + d.r1 + 1) / 2) * 32, 170, 0.85);
    for (const e of sim.enemies) add(e.x + e.w / 2, e.y + e.h / 2, e.kind === reality ? 84 : 46, e.kind === reality ? 0.8 : 0.4);
    for (const o of sim.projectiles) add(o.x, o.y, 60, 0.7);
    const world = sim.world;
    if (world) {
      if (world.bench) add(world.bench.lanternX, world.bench.floorY - 40, 220, 0.95);
      for (const key of world.progress.lamps) {
        const [room, spot] = key.split(':');
        if (room !== sim.level.id) continue;
        const [c, r] = spot.split(',').map(Number);
        add((c + 0.5) * 32, r * 32 + 2, 210 * breath, 0.95);
      }
      if (world.lever) add(world.lever.x, world.lever.floorY - 28, 80, 0.7);
    }
    const c0 = Math.max(0, Math.floor(sim.camera.x / 32) - 1);
    const r0 = Math.max(0, Math.floor(sim.camera.y / 32) - 1);
    for (let r = r0; r < Math.min(sim.level.rows, r0 + 20); r++) {
      for (let c = c0; c < Math.min(sim.level.cols, c0 + 33); c++) {
        const t = sim.level.tiles[r][c];
        const x = (c + 0.5) * 32;
        const y = (r + 0.5) * 32;
        if (t === 'SOLAR_SPIKE' || t === 'ECLIPSE_SPIKE' || t === 'THORNS') add(x, y + 8, 58, 0.6);
        else if (t === 'LAMP') add(x, y, 40, 0.4);
        else if (t === 'LOCKED_GATE' || t === 'SEALED_GATE' || t === 'BREAKABLE_WALL') add(x, y, 58, 0.42);
        else if (t === 'THERMAL_UPDRAFT') add(x, y, 56, 0.3);
        else if (t === 'SOLAR_SOLID' || t === 'ECLIPSE_SOLID' || t === 'CRUMBLE_BLOCK') add(x, y, 44, 0.4);
        // Running water carries some light of its own
        else if (flowOf(t) !== 0 && flowOf(sim.level.tiles[r - 1][c]) === 0) add(x, y + 22, 88, reality === 'solar' ? 0.34 : 0.28);
        else if (t === 'SUN_DOOR') add(x, y, reality === 'solar' ? 110 : 54, reality === 'solar' ? 0.55 : 0.4);
        else if (t === 'SHADOW_GAP') add(x, y, 52, 0.36);
      }
    }
    for (const s of sim.shards) if (!s.collected) add((s.col + 0.5) * 32, (s.row + 0.5) * 32, 74, 0.8);
    return lights;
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
  drawBackdropStill(ctx, lookOf(level).scenery, level.startingReality, viewW, viewH);

  ctx.save();
  ctx.translate(0, GRID_Y_OFFSET);
  drawTiles(ctx, level, pal, level.startingReality, 0, [], 0, { isThumbnail: true });
  ctx.restore();

  ctx.restore();
}
