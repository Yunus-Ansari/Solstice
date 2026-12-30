import type { PlayerState, Reality } from '../engine/types';

/**
 * What a dash leaves behind: copies of the Traveler exactly as they were, cloak and lantern
 * included, tinted by the light of that reality. They fade from the tail and break into embers.
 */

const COPY_LIFE = 0.42;
const FLASH_LIFE = 0.24;
/** World pixels between two copies, and the size of the picture each one is kept in */
const SPACING = 25;
const SIZE = 104;
const SCALE = 2;

interface Copy {
  picture: HTMLCanvasElement;
  x: number;
  y: number;
  time: number;
  reality: Reality;
}

interface Trail {
  copies: Copy[];
  next: number;
  startX: number;
  startY: number;
  startTime: number;
  dirX: number;
  dirY: number;
  dashing: boolean;
}
const trails = new WeakMap<PlayerState, Trail>();

const COLORS = {
  solar: { light: '#FFE3A0', deep: '#FFA63D', edge: '#FFD166' },
  eclipse: { light: '#C9FFFA', deep: '#3CA8F0', edge: '#6EEEE8' },
};

/** Keeps the Traveler as they look right now, in one color with the details still showing */
function takeCopy(
  trail: Trail,
  cx: number,
  cy: number,
  time: number,
  reality: Reality,
  draw: (ctx: CanvasRenderingContext2D) => void
): void {
  let copy = trail.copies[trail.next];
  if (!copy) {
    const picture = document.createElement('canvas');
    picture.width = SIZE * SCALE;
    picture.height = SIZE * SCALE;
    copy = { picture, x: 0, y: 0, time: 0, reality };
    trail.copies[trail.next] = copy;
  }
  trail.next = (trail.next + 1) % 6;
  copy.x = cx;
  copy.y = cy;
  copy.time = time;
  copy.reality = reality;

  const g = copy.picture.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, SIZE * SCALE, SIZE * SCALE);
  g.save();
  g.setTransform(SCALE, 0, 0, SCALE, (SIZE / 2 - cx) * SCALE, (SIZE / 2 - cy) * SCALE);
  draw(g);
  g.restore();

  // Bright at the head of the movement, deeper towards the tail
  const color = COLORS[reality];
  g.setTransform(SCALE, 0, 0, SCALE, (SIZE / 2) * SCALE, (SIZE / 2) * SCALE);
  const reach = 22;
  const tint = g.createLinearGradient(
    trail.dirX * reach, trail.dirY * reach, -trail.dirX * reach, -trail.dirY * reach
  );
  tint.addColorStop(0, color.light);
  tint.addColorStop(1, color.deep);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = 0.68;
  g.fillStyle = tint;
  g.fillRect(-SIZE / 2, -SIZE / 2, SIZE, SIZE);
  // The back of each copy is already dissolving
  const fade = g.createLinearGradient(
    trail.dirX * 2, trail.dirY * 2, -trail.dirX * 42, -trail.dirY * 42
  );
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(1, 'rgba(0,0,0,0.9)');
  g.globalCompositeOperation = 'destination-out';
  g.globalAlpha = 1;
  g.fillStyle = fade;
  g.fillRect(-SIZE / 2, -SIZE / 2, SIZE, SIZE);
}

export function drawDashTrail(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  reality: Reality,
  time: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): void {
  let trail = trails.get(player);
  const dashing = player.dashTimer > 0 && !player.dead;
  if (!trail) {
    if (!dashing) return;
    trail = {
      copies: [], next: 0, startX: 0, startY: 0, startTime: 0, dirX: 1, dirY: 0, dashing: false,
    };
    trails.set(player, trail);
  }

  const cx = player.x + player.w / 2;
  const cy = player.y + player.h / 2;
  if (dashing) {
    if (!trail.dashing) {
      trail.startX = cx;
      trail.startY = cy;
      trail.startTime = time;
      trail.dirX = player.dashDirX;
      trail.dirY = player.dashDirY;
    }
    const last = trail.copies[(trail.next + 5) % 6];
    if (!trail.dashing || !last || Math.hypot(cx - last.x, cy - last.y) >= SPACING) {
      takeCopy(trail, cx, cy, time, reality, draw);
    }
  }
  trail.dashing = dashing;

  ctx.save();
  // A crescent of pushed air where the dash began
  const age = (time - trail.startTime) / FLASH_LIFE;
  if (age >= 0 && age < 1) {
    const grow = 1 - (1 - age) * (1 - age);
    ctx.save();
    ctx.translate(trail.startX, trail.startY);
    ctx.rotate(Math.atan2(trail.dirY, trail.dirX));
    ctx.globalAlpha = (1 - age) * 0.7;
    ctx.strokeStyle = COLORS[reality].edge;
    ctx.lineCap = 'round';
    ctx.lineWidth = 2 * (1 - age) + 0.4;
    ctx.beginPath();
    ctx.ellipse(-4 - grow * 7, 0, 3 + grow * 5, 8 + grow * 13, 0, Math.PI * 0.56, Math.PI * 1.44);
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < trail.copies.length; i++) {
    const copy = trail.copies[i];
    const t = (time - copy.time) / COPY_LIFE;
    if (t < 0 || t >= 1) continue;
    // Not while it still sits right under the Traveler
    const apart = Math.min(1, Math.hypot(cx - copy.x, cy - copy.y) / 16);
    const left = 1 - t;
    // Each copy lags behind a little, as if held back by the air
    const slip = t * 7;
    const x = copy.x - trail.dirX * slip;
    const y = copy.y - trail.dirY * slip;
    ctx.globalAlpha = 0.85 * left * Math.sqrt(left) * apart;
    ctx.drawImage(copy.picture, x - SIZE / 2, y - SIZE / 2, SIZE, SIZE);

    // Embers leave it as it goes
    ctx.fillStyle = COLORS[copy.reality].edge;
    ctx.globalAlpha = 0.95 * Math.sin(Math.min(1, t * 1.15) * Math.PI) * apart;
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const seed = Math.sin((i + 1) * 12.99 + k * 78.23 + copy.time * 7) * 43758.5;
      const a = seed - Math.floor(seed);
      const ex = x - 9 + a * 18 - trail.dirX * t * (8 + k * 4);
      const ey = y + 10 - k * 7 - t * (10 + a * 14);
      const r = (0.8 + a * 1.1) * left + 0.3;
      ctx.moveTo(ex, ey - r * 1.5);
      ctx.lineTo(ex + r, ey);
      ctx.lineTo(ex, ey + r * 1.5);
      ctx.lineTo(ex - r, ey);
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.restore();
}

/** Fingers dragging down a wall leave short lines of light above them */
export function drawWallScratch(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  reality: Reality,
  time: number
): void {
  if (!player.wallSliding || player.dead) return;
  const pull = Math.min(1, player.vy / 110);
  const x = player.x + player.w / 2 + player.wallDir * (player.w / 2 - 0.4);
  const y = player.y + 4;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = COLORS[reality].light;
  for (let i = 0; i < 3; i++) {
    const long = (9 + i * 4 + Math.sin(time * 23 + i * 2.1) * 3) * pull;
    ctx.globalAlpha = 0.75 - i * 0.2;
    ctx.lineWidth = 1.1 - i * 0.22;
    ctx.beginPath();
    ctx.moveTo(x - player.wallDir * i * 1.5, y - i);
    ctx.lineTo(x - player.wallDir * i * 1.5, y - i - long);
    ctx.stroke();
  }
  ctx.restore();
}
