import { lanternColumn } from '../engine/props';
import { TILE_SIZE } from '../engine/constants';
import type { LevelData, Reality } from '../engine/types';

function isSolidStatic(level: LevelData, c: number, r: number): boolean {
  if (r < 0 || r >= level.rows || c < 0 || c >= level.cols) return false;
  const t = level.tiles[r][c];
  return t === 'UNIVERSAL_SOLID' || t === 'SOLAR_SOLID' || t === 'ECLIPSE_SOLID';
}

/** Size of the hanging lantern in the world, and how finely its picture is painted */
const LAMP_SIZE = 0.8;
const LAMP_W = 60 * LAMP_SIZE;
const LAMP_H = 72 * LAMP_SIZE;
const LAMP_SCALE = 4;

interface LampArt {
  lamp: HTMLCanvasElement;
  glow: HTMLCanvasElement;
  chain: string;
}
const lampArt: Partial<Record<Reality, LampArt>> = {};

/** The lantern and its light are painted once and then only copied, so they cost almost nothing */
function getLampArt(reality: Reality): LampArt {
  const known = lampArt[reality];
  if (known) return known;
  const sun = reality === 'solar';
  const ink = sun ? '#140B12' : '#070B1E';
  const trim = sun ? '#C08A48' : '#7F93D8';
  const rgb = sun ? '255,190,92' : '72,232,226';

  const lamp = document.createElement('canvas');
  lamp.width = LAMP_W * LAMP_SCALE;
  lamp.height = LAMP_H * LAMP_SCALE;
  const g = lamp.getContext('2d')!;
  g.scale(LAMP_SCALE * LAMP_SIZE, LAMP_SCALE * LAMP_SIZE);
  g.translate(30, 0);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const shape = (d: string, fill: string | CanvasGradient | null, stroke = ink, width = 1.1) => {
    const path = new Path2D(d);
    if (fill) {
      g.fillStyle = fill;
      g.fill(path);
    }
    g.strokeStyle = stroke;
    g.lineWidth = width;
    g.stroke(path);
  };
  const iron = g.createLinearGradient(-14, 0, 14, 0);
  iron.addColorStop(0, sun ? '#5B4250' : '#46558C');
  iron.addColorStop(0.45, sun ? '#34232F' : '#263060');
  iron.addColorStop(1, sun ? '#170E17' : '#0E1330');

  // Ring, curled roof, glass, base and a drop at the bottom
  shape('M-3.4 6A3.4 3.4 0 1 1 3.4 6A3.4 3.4 0 1 1 -3.4 6Z', null, ink, 3);
  shape('M-3.4 6A3.4 3.4 0 1 1 3.4 6A3.4 3.4 0 1 1 -3.4 6Z', null, trim, 1.3);
  shape('M0 9C2 14 8 16 14.6 21.6C16.6 23.2 18 22 17.4 20.2C19.4 23.6 16.4 26 13 25L-13 25C-16.4 26 -19.4 23.6 -17.4 20.2C-18 22 -16.6 23.2 -14.6 21.6C-8 16 -2 14 0 9Z', iron);
  shape('M-10.6 21.6C-6 17.6 -2 15.6 0 11.6C2 15.6 6 17.6 10.6 21.6', null, trim, 0.7);
  const glass = 'M-10.4 25.4L10.4 25.4L12.6 37L8 52L-8 52L-12.6 37Z';
  const lit = g.createRadialGradient(0, 42, 1, 0, 39, 17);
  lit.addColorStop(0, sun ? '#FFF6D8' : '#F0FFFE');
  lit.addColorStop(0.35, sun ? '#FFC65C' : '#7DF2EA');
  lit.addColorStop(1, sun ? '#8C3E20' : '#1C5C86');
  shape(glass, lit, ink, 3);
  shape(glass, null, trim, 1.3);
  // Flame
  const flame = g.createLinearGradient(0, 30, 0, 48);
  flame.addColorStop(0, sun ? '#FF9A3C' : '#48D6E6');
  flame.addColorStop(1, '#FFFFFF');
  g.fillStyle = flame;
  g.fill(new Path2D('M.4 29C1.4 34 6 37 5.6 42.4C5.2 46.4 2.8 48 0 48C-3 48 -5.4 46 -5.4 42.6C-5.4 39.4 -2.6 38 -2 34.8C-1 35.6 -.6 36.2 -.4 37.2C.6 35 1 32 .4 29Z'));
  shape('M-4.2 25.4L-5 37L-3.2 52M4.2 25.4L5 37L3.2 52M-12.6 37L12.6 37', null, ink, 1.5);
  shape('M-4.2 25.4L-5 37L-3.2 52M4.2 25.4L5 37L3.2 52M-12.6 37L12.6 37', null, trim, 0.55);
  shape('M-9.6 52L9.6 52L11 55.4L6 58L2.4 63L0 68L-2.4 63L-6 58L-11 55.4Z', iron);
  shape('M-9.6 54.6L9.6 54.6', null, trim, 0.7);

  const glow = document.createElement('canvas');
  glow.width = glow.height = 128;
  const l = glow.getContext('2d')!;
  const round = l.createRadialGradient(64, 64, 0, 64, 64, 64);
  round.addColorStop(0, `rgba(${rgb},0.5)`);
  round.addColorStop(0.3, `rgba(${rgb},0.2)`);
  round.addColorStop(1, `rgba(${rgb},0)`);
  l.fillStyle = round;
  l.fillRect(0, 0, 128, 128);

  const art = { lamp, glow, chain: sun ? '#7A5A4C' : '#5468A8' };
  lampArt[reality] = art;
  return art;
}

/** Each hanging lantern swings on its own, and swings harder when someone brushes past */
interface Swing {
  angle: number;
  speed: number;
  time: number;
}
const swings = new WeakMap<LevelData, Map<number, Swing>>();

function swingOf(
  level: LevelData,
  col: number,
  time: number,
  x: number,
  y: number,
  people: Passer[]
): number {
  let all = swings.get(level);
  if (!all) swings.set(level, (all = new Map()));
  let s = all.get(col);
  if (!s || time < s.time || time - s.time > 0.5) {
    s = { angle: s?.angle ?? 0, speed: 0, time };
    all.set(col, s);
  }
  const dt = Math.min(0.04, time - s.time);
  s.time = time;
  if (dt > 0) {
    for (const p of people) {
      if (Math.abs(p.x + p.w / 2 - x) < 20 && Math.abs(p.y + p.h / 2 - y) < 40) {
        s.speed -= p.vx * 0.011 * dt;
      }
    }
    s.speed += (-s.angle * 9 - s.speed * 0.9) * dt;
    s.angle = Math.max(-0.5, Math.min(0.5, s.angle + s.speed * dt));
  }
  return s.angle + Math.sin(time * 1.1 + col * 0.7) * 0.022;
}

/** Where the hanging lanterns drawn in this picture are, for dark places */
export const hangingLights: Array<{ x: number; y: number }> = [];

/** Someone who can set a lantern swinging */
export interface Passer {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
}

/** A lantern on a long chain, low enough to walk past. It is only a picture: nothing bumps into it. */
function drawHangingLantern(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  col: number,
  ceilingRow: number,
  seed: number,
  reality: Reality,
  time: number,
  people: Passer[]
): void {
  // Down to the ground, or to where it gets too narrow. Over a pit it stays high, so it never
  // makes a deadly drop look like a safe place.
  const roomy = (r: number) => [col - 1, col, col + 1].every((c) => level.tiles[r][c] === 'EMPTY');
  let floorRow = ceilingRow + 1;
  while (floorRow < level.rows && roomy(floorRow)) floorRow++;
  if (floorRow === level.rows) floorRow = Math.min(floorRow, ceilingRow + 7);
  const lit = level.tiles[floorRow][col] !== 'EMPTY';
  const x = col * TILE_SIZE + TILE_SIZE / 2;
  const top = (ceilingRow + 1) * TILE_SIZE;
  const free = floorRow * TILE_SIZE - top;
  // Ends around two blocks over the ground, unless the ceiling is very high
  const chain = Math.min(230 + (seed % 5) * 14, free - LAMP_H - 34 - (seed % 4) * 9);
  if (chain < 12) return;
  const art = getLampArt(reality);
  const angle = swingOf(level, col, time, x, top + chain + LAMP_H / 2, people);

  // A pool of light on the ground below
  const flicker = 1 + Math.sin(time * 5.3 + col) * 0.03 + Math.sin(time * 8.9 + col * 2) * 0.02;
  const lampX = x - Math.sin(angle) * (chain + LAMP_H / 2);
  const gap = free - chain - LAMP_H;
  if (lit && gap < 150) {
    ctx.globalAlpha = 0.62 * (1 - gap / 190) * flicker;
    ctx.drawImage(art.glow, lampX - 62, top + free - 11, 124, 22);
  }

  ctx.save();
  ctx.translate(x, top);
  ctx.rotate(angle);
  // Chain: links seen from the front and from the side in turn
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = art.chain;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let y = 0; y < chain + 2; y += 9) {
    ctx.moveTo(1.7, y + 3);
    ctx.ellipse(0, y + 3, 1.7, 3.2, 0, 0, Math.PI * 2);
    ctx.moveTo(0, y + 5.4);
    ctx.lineTo(0, y + 9.6);
  }
  ctx.stroke();
  hangingLights.push({ x: lampX, y: top + chain + LAMP_H * 0.56 });
  const size = 130 * flicker;
  ctx.globalAlpha = 0.8;
  ctx.drawImage(art.glow, -size / 2, chain + LAMP_H * 0.56 - size / 2, size, size);
  ctx.globalAlpha = 0.92;
  ctx.drawImage(art.lamp, -LAMP_W / 2, chain, LAMP_W, LAMP_H);
  ctx.restore();
  ctx.globalAlpha = 1;
}

/**
 * Hollow Knight-inspired zero-DB atmospheric props drawn across ALL 20 levels.
 * Deterministic hash placement anchored strictly to real ceilings & floors so
 * props NEVER float in midair and NEVER interfere with collision or physics!
 */
export function drawAtmosphericProps(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  reality: Reality,
  time: number,
  camX: number,
  viewW: number,
  people: Passer[] = []
): void {
  hangingLights.length = 0;
  const minCol = Math.max(1, Math.floor(camX / TILE_SIZE) - 3);
  const maxCol = Math.min(level.cols - 2, Math.ceil((camX + viewW) / TILE_SIZE) + 3);

  ctx.save();

  for (let c = minCol; c <= maxCol; c++) {
    // Deterministic hash per column
    const h = ((c * 2654435761 + level.cols * 31) >>> 0) % 100;
    const hung = lanternColumn(level, c);

    // 1. Hanging glowing temple lanterns from solid ceilings (every ~7-9 cols)
    if (hung !== null) {
      for (let r = 0; r < level.rows - 4; r++) {
        if (isSolidStatic(level, c, r) && level.tiles[r + 1][c] === 'EMPTY' && level.tiles[r + 2][c] === 'EMPTY') {
          drawHangingLantern(ctx, level, c, r, hung, reality, time, people);
          break;
        }
      }
    }

    // 2. Subtle falling water droplets in subterranean / oasis levels (removed noisy pillar overlapping sun)
    if (h >= 82 && h < 92) {
      for (let r = 0; r < level.rows - 5; r++) {
        if (isSolidStatic(level, c, r) && level.tiles[r + 1][c] === 'EMPTY' && level.tiles[r + 2][c] === 'EMPTY') {
          const period = 2.4 + (h % 10) * 0.15;
          const phase = ((time + c * 0.43) % period) / period;
          if (phase < 0.72) {
            const p = phase / 0.72;
            const dx = c * TILE_SIZE + TILE_SIZE / 2;
            const dy = (r + 1) * TILE_SIZE + p * p * 110;
            ctx.fillStyle = reality === 'solar' ? 'rgba(114, 239, 221, 0.38)' : 'rgba(186, 250, 255, 0.42)';
            ctx.beginPath();
            ctx.ellipse(dx, dy, 1.2, 2.8, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
      }
    }
  }

  ctx.restore();
}
