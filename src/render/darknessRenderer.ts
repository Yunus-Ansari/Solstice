import { INTERNAL_HEIGHT as H, INTERNAL_WIDTH as W } from '../engine/constants';
import type { Reality } from '../engine/types';

/** The dark of places under the ground, with soft holes in it wherever something gives light. */

type Ctx = CanvasRenderingContext2D;
export interface Light {
  /** In screen units, like the picture: 960 by 540 */
  x: number;
  y: number;
  r: number;
  /** 0 to 1 */
  power: number;
}

const SHRINK = 4;
let cover: HTMLCanvasElement | null = null;
let hole: HTMLCanvasElement | null = null;

export function drawDarkness(ctx: Ctx, amount: number, reality: Reality, lights: Light[]): void {
  if (amount <= 0) return;
  if (!cover || !hole) {
    cover = document.createElement('canvas');
    cover.width = W / SHRINK + 2;
    cover.height = H / SHRINK + 2;
    hole = document.createElement('canvas');
    hole.width = hole.height = 128;
    const h = hole.getContext('2d')!;
    const p = h.createRadialGradient(64, 64, 0, 64, 64, 64);
    p.addColorStop(0, 'rgba(0,0,0,1)');
    p.addColorStop(0.34, 'rgba(0,0,0,0.86)');
    p.addColorStop(0.68, 'rgba(0,0,0,0.36)');
    p.addColorStop(1, 'rgba(0,0,0,0)');
    h.fillStyle = p;
    h.fillRect(0, 0, 128, 128);
  }
  const g = cover.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.clearRect(0, 0, cover.width, cover.height);
  g.globalAlpha = amount;
  g.fillStyle = reality === 'solar' ? '#0A0710' : '#02080F';
  g.fillRect(0, 0, cover.width, cover.height);
  g.globalCompositeOperation = 'destination-out';
  for (const l of lights) {
    if (l.x + l.r < 0 || l.x - l.r > W || l.y + l.r < 0 || l.y - l.r > H) continue;
    g.globalAlpha = l.power;
    g.drawImage(hole, (l.x - l.r) / SHRINK + 1, (l.y - l.r) / SHRINK + 1, (l.r * 2) / SHRINK, (l.r * 2) / SHRINK);
  }
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(cover, -SHRINK, -SHRINK, cover.width * SHRINK, cover.height * SHRINK);
  ctx.restore();
}
