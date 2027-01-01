import { TILE_SIZE } from '../engine/constants';
import type { LevelData, Reality, TileType } from '../engine/types';

/**
 * Two ways through a wall: a door that the sun holds open, and a shadow that is stone by day.
 * Both stir when somebody comes near.
 */

type Ctx = CanvasRenderingContext2D;
const T = TILE_SIZE;
const TAU = Math.PI * 2;

interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}
type Person = View;
const blocksOf = new WeakMap<TileType[][], Record<'SUN_DOOR' | 'SHADOW_GAP', Block[]>>();

function blocks(level: LevelData, kind: 'SUN_DOOR' | 'SHADOW_GAP'): Block[] {
  let all = blocksOf.get(level.tiles);
  if (!all) {
    all = { SUN_DOOR: [], SHADOW_GAP: [] };
    for (const k of ['SUN_DOOR', 'SHADOW_GAP'] as const) {
      const is = (c: number, r: number) => level.tiles[r]?.[c] === k;
      for (let r = 0; r < level.rows; r++) {
        for (let c = 0; c < level.cols; c++) {
          if (!is(c, r) || is(c - 1, r) || is(c, r - 1)) continue;
          let w = 1;
          while (is(c + w, r)) w++;
          let h = 1;
          while (is(c, r + h)) h++;
          all[k].push({ x: c * T, y: r * T, w: w * T, h: h * T });
        }
      }
    }
    blocksOf.set(level.tiles, all);
  }
  return all[kind];
}

const seen = (b: Block, v: View): boolean =>
  b.x < v.x + v.w + 120 && b.x + b.w > v.x - 120 && b.y < v.y + v.h + 60 && b.y + b.h > v.y - 60;
const chance = (a: number, b: number): number => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The sun carved into the door */
function sunDisc(g: Ctx, x: number, y: number, r: number, line: string, fill: string): void {
  g.strokeStyle = line;
  g.fillStyle = fill;
  g.lineWidth = 1.3;
  g.beginPath();
  g.arc(x, y, r * 0.5, 0, TAU);
  g.fill();
  g.stroke();
  g.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const far = i % 2 ? 0.82 : 1;
    g.moveTo(x + Math.cos(a) * r * 0.64, y + Math.sin(a) * r * 0.64);
    g.lineTo(x + Math.cos(a) * r * far, y + Math.sin(a) * r * far);
  }
  g.stroke();
}

function shutDoor(ctx: Ctx, b: Block, time: number, near: number): void {
  const { x, y, w, h } = b;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const slab = ctx.createLinearGradient(x, 0, x + w, 0);
  slab.addColorStop(0, '#5C7096');
  slab.addColorStop(0.16, '#33456E');
  slab.addColorStop(0.8, '#1E2B4E');
  slab.addColorStop(1, '#101833');
  ctx.fillStyle = slab;
  ctx.fillRect(x, y, w, h);
  // Two leaves of stone that meet in the middle
  ctx.strokeStyle = 'rgba(6,10,28,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 4.5, y + 5, w - 9, h / 2 - 10);
  ctx.strokeRect(x + 4.5, cy + 5, w - 9, h / 2 - 10);
  ctx.strokeStyle = 'rgba(150,176,224,0.34)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 5.7, y + 6.2, w - 9, h / 2 - 10);
  ctx.strokeRect(x + 5.7, cy + 6.2, w - 9, h / 2 - 10);
  // Fluting
  ctx.strokeStyle = 'rgba(8,13,34,0.6)';
  ctx.beginPath();
  for (const px of [11, 16, 21]) {
    ctx.moveTo(x + px, y + 10);
    ctx.lineTo(x + px, cy - 20);
    ctx.moveTo(x + px, cy + 20);
    ctx.lineTo(x + px, y + h - 10);
  }
  ctx.stroke();
  // The day is still behind it: a thread of gold in the joint
  const glow = 0.4 + 0.15 * Math.sin(time * 1.7) + near * 0.55;
  const warm = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
  warm.addColorStop(0, `rgba(255,190,96,${0.42 * glow})`);
  warm.addColorStop(1, 'rgba(255,190,96,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(x - 18, cy - 34, w + 36, 68);
  ctx.fillStyle = `rgba(255,206,122,${0.55 + glow * 0.4})`;
  ctx.fillRect(x + 1, cy - 0.7, w - 2, 1.4);
  ctx.fillStyle = '#26355C';
  ctx.beginPath();
  ctx.arc(cx, cy, 13.5, 0, TAU);
  ctx.fill();
  sunDisc(ctx, cx, cy, 12, `rgba(240,186,104,${0.6 + glow * 0.3})`, '#16203F');
  ctx.fillStyle = 'rgba(190,210,250,0.5)';
  ctx.fillRect(x, y, 1.4, h);
}

function openDoor(ctx: Ctx, b: Block, time: number, effects: number, near: number): void {
  const { x, y, w, h } = b;
  const cx = x + w / 2;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const breath = 0.84 + 0.1 * Math.sin(time * 1.3) + near * 0.36;
  // Sunlight falls out of the doorway on both sides, and has no edge anywhere
  ctx.save();
  ctx.translate(cx, y + h * 0.56);
  ctx.scale(0.86, 1);
  const spill = ctx.createRadialGradient(0, 0, 4, 0, 0, h * 0.72);
  spill.addColorStop(0, `rgba(255,196,104,${0.34 * breath})`);
  spill.addColorStop(0.5, `rgba(255,180,88,${0.1 * breath})`);
  spill.addColorStop(1, 'rgba(255,180,88,0)');
  ctx.fillStyle = spill;
  ctx.fillRect(-h * 0.72, -h * 0.5, h * 1.44, h * 0.94);
  ctx.restore();
  const beam = ctx.createLinearGradient(x, 0, x + w, 0);
  beam.addColorStop(0, 'rgba(255,206,122,0)');
  beam.addColorStop(0.3, `rgba(255,214,136,${0.34 * breath})`);
  beam.addColorStop(0.5, `rgba(255,240,196,${0.6 * breath})`);
  beam.addColorStop(0.7, `rgba(255,214,136,${0.34 * breath})`);
  beam.addColorStop(1, 'rgba(255,206,122,0)');
  ctx.fillStyle = beam;
  ctx.fillRect(x, y + 13, w, h - 15);
  if (effects > 0) {
    ctx.fillStyle = '#FFF0C4';
    for (let i = 0; i < 18; i++) {
      // The dust rises faster when somebody walks through it
      const life = (time * (0.1 + chance(i, x) * 0.1) + chance(i, 3)) % 1;
      ctx.globalAlpha = Math.sin(life * Math.PI) * (0.55 + near * 0.45);
      ctx.beginPath();
      ctx.arc(cx + (chance(i, 5) - 0.5) * (40 + near * 46) + Math.sin(time + i) * 3, y + h - life * h * 0.94, 0.7 + chance(i, 7), 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  // The two leaves have drawn back into the wall
  for (const [top, s] of [[y, 1], [y + h, -1]] as const) {
    ctx.save();
    ctx.translate(x, top);
    ctx.scale(1, s);
    const leaf = ctx.createLinearGradient(0, 0, w, 0);
    leaf.addColorStop(0, '#E8C48C');
    leaf.addColorStop(0.25, '#A8744A');
    leaf.addColorStop(1, '#5A3526');
    ctx.fillStyle = leaf;
    const deep = s > 0 ? 13 : 3;
    ctx.fillRect(0, 0, w, deep);
    ctx.fillStyle = '#FFE7B0';
    ctx.fillRect(0, deep - 1.3, w, 1.3);
    ctx.restore();
  }
  ctx.fillStyle = '#7C4E32';
  ctx.beginPath();
  ctx.arc(cx, y + 13, 11, 0, Math.PI);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 10, y + 10, w + 20, 30);
  ctx.clip();
  sunDisc(ctx, cx, y + 13, 10.5, '#FFDE9A', '#FFF3CF');
  ctx.restore();
}

/** In the Sun: stone like all the rest, but for a hairline crack with something dark behind it */
function crack(ctx: Ctx, b: Block, time: number, near: number): void {
  const { x, y, w, h } = b;
  const points: Array<[number, number]> = [];
  for (let i = 0; i <= 11; i++) {
    const t = i / 11;
    points.push([x + w / 2 + (chance(i, x) - 0.5) * 13 + Math.sin(t * 4) * 4, y + 10 + t * (h - 11)]);
  }
  const breath = (0.5 + 0.5 * Math.sin(time * 1.2)) * 0.25 + near * 0.75;
  ctx.save();
  // Something breathes behind the stone, more so when you stand before it
  ctx.translate(x + w / 2, y + h * 0.58);
  ctx.scale(0.5, 1);
  const haze = ctx.createRadialGradient(0, 0, 2, 0, 0, h * 0.5);
  haze.addColorStop(0, `rgba(124,98,232,${0.1 + breath * 0.24})`);
  haze.addColorStop(1, 'rgba(124,98,232,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(-h * 0.5, -h * 0.5, h, h * 0.92);
  ctx.restore();
  ctx.save();
  // Widest near the floor, and gone to nothing at the top
  ctx.fillStyle = '#06040B';
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  points.forEach(([px, py], i) => ctx.lineTo(px + 0.3 + (i / 11) ** 1.3 * 3.2, py));
  [...points].reverse().forEach(([px, py], i) => ctx.lineTo(px - 0.3 - ((11 - i) / 11) ** 1.3 * 2.2, py));
  ctx.fill();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(6,4,11,0.85)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const i of [3, 5, 8]) {
    const [px, py] = points[i];
    const side = i % 2 ? 1 : -1;
    ctx.moveTo(px, py);
    ctx.lineTo(px + side * (5 + chance(i, 9) * 4), py + 4);
    ctx.lineTo(px + side * (8 + chance(i, 8) * 9), py + 11);
  }
  ctx.stroke();
  ctx.strokeStyle = `rgba(186,168,255,${0.16 + breath * 0.6})`;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  points.slice(4).forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.stroke();
  ctx.restore();
}

let puff: HTMLCanvasElement | null = null;
function smoke(): HTMLCanvasElement {
  if (puff) return puff;
  puff = document.createElement('canvas');
  puff.width = puff.height = 64;
  const g = puff.getContext('2d')!;
  const round = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  round.addColorStop(0, 'rgba(13,7,38,0.95)');
  round.addColorStop(0.5, 'rgba(15,8,44,0.55)');
  round.addColorStop(1, 'rgba(15,8,44,0)');
  g.fillStyle = round;
  g.fillRect(0, 0, 64, 64);
  return puff;
}

/** In the Moon the same piece of wall is only shadow: still and deep inside, smoking at its edges */
function shadow(ctx: Ctx, b: Block, time: number, near: number, front: boolean): void {
  const { x, y, w, h } = b;
  const cx = x + w / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 50, y, w + 100, h);
  ctx.clip();
  const dark = ctx.createLinearGradient(x, 0, x + w, 0);
  const a = front ? 0.3 : 0.96;
  dark.addColorStop(0, `rgba(13,7,38,${a * 0.55})`);
  dark.addColorStop(0.24, `rgba(8,4,26,${a})`);
  dark.addColorStop(0.76, `rgba(8,4,26,${a})`);
  dark.addColorStop(1, `rgba(13,7,38,${a * 0.55})`);
  ctx.fillStyle = dark;
  ctx.fillRect(x, y, w, h);
  // Smoke climbs along both sides, and is stirred up by whoever passes
  const n = front ? 9 : 20;
  for (let i = 0; i < n; i++) {
    const life = (time * (0.13 + chance(i, 31) * 0.12) + chance(i, 32)) % 1;
    const side = i % 2 ? 1 : -1;
    const size = 26 + chance(i, 33) * 26 + life * 12;
    const out = w / 2 - 6 + chance(i, 34) * 12 + Math.sin(time * 0.9 + i * 2) * 4 + near * 12 * Math.sin(life * Math.PI);
    ctx.globalAlpha = Math.sin(life * Math.PI) * (front ? 0.55 : 0.9);
    ctx.drawImage(smoke(), cx + side * out - size / 2, y + h - life * (h + 14) - size * 0.3, size, size);
  }
  if (!front) {
    // Cold light caught on the smoke
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const life = (time * (0.16 + chance(i, 41) * 0.1) + chance(i, 42)) % 1;
      const side = i % 2 ? 1 : -1;
      const px = cx + side * (w * 0.2 + chance(i, 43) * w * 0.3);
      const py = y + h - life * h;
      const bend = Math.sin(time * 1.3 + i * 2) * 6;
      ctx.globalAlpha = Math.sin(life * Math.PI) * (0.34 + near * 0.4);
      ctx.strokeStyle = i % 3 ? '#8D7CFF' : '#7FD6F2';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, py + 20);
      ctx.bezierCurveTo(px + bend, py + 8, px - bend, py - 4, px + bend * 0.5, py - 18);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** 1 for somebody right beside it, 0 for everybody far away */
function nearness(b: Block, people: Person[]): number {
  let best = 0;
  for (const p of people) {
    const dx = Math.max(0, b.x - (p.x + p.w), p.x - (b.x + b.w));
    const dy = Math.max(0, b.y - (p.y + p.h), p.y - (b.y + b.h));
    best = Math.max(best, 1 - Math.hypot(dx, dy) / 110);
  }
  return best * best * (3 - 2 * best);
}

/** Call after the stone is drawn and before the people */
export function drawPassages(ctx: Ctx, level: LevelData, reality: Reality, time: number, effects: number, view: View, people: Person[]): void {
  for (const b of blocks(level, 'SUN_DOOR')) {
    if (!seen(b, view)) continue;
    if (reality === 'solar') openDoor(ctx, b, time, effects, nearness(b, people));
    else shutDoor(ctx, b, time, nearness(b, people));
  }
  for (const b of blocks(level, 'SHADOW_GAP')) {
    if (!seen(b, view)) continue;
    if (reality === 'solar') crack(ctx, b, time, nearness(b, people));
    else shadow(ctx, b, time, nearness(b, people), false);
  }
}

/** Whoever slips through a gap is half hidden in it. Call after the people */
export function drawShadowFront(ctx: Ctx, level: LevelData, time: number, view: View, people: Person[]): void {
  for (const b of blocks(level, 'SHADOW_GAP')) if (seen(b, view)) shadow(ctx, b, time, nearness(b, people), true);
}
