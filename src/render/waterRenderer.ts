import { TILE_SIZE } from '../engine/constants';
import { flowOf } from '../engine/physics';
import type { LevelData, Reality, TileType } from '../engine/types';
import { drawRivers, drawRiversFront } from './riverRenderer';

/**
 * Water in the Sun, ice in the Moon.
 *
 * Tiles that touch are drawn as one pool, so there are no seams. Water has two layers: most of it
 * behind the characters (drawPools), and a thin sheet with the surface in front of them
 * (drawWaterFront), so whoever swims is inside it. The ice itself never moves, so each pool of it
 * is painted once and then copied every frame, with moving light on top.
 *
 * Rivers are drawn in riverRenderer.ts.
 */

interface Pool {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Stretches with open air above, measured from the left side: waves, or a crust of snow */
  open: Array<[number, number]>;
  wallLeft: boolean;
  wallRight: boolean;
  /** The bank is level with the surface, so snow spills onto it instead of piling against a wall */
  flatLeft: boolean;
  flatRight: boolean;
  ice?: HTMLCanvasElement;
  /** The waves of this frame, shared by both layers of water */
  tops?: number[][];
  /** Where stone stands beside it, from the top of the pool: [from, to] for the left and the right side */
  stone: [Array<[number, number]>, Array<[number, number]>];
  /** All the water it is joined to. Its surface and its floor decide the colours */
  lake: Lake;
}
/** Pools that touch, as under a wall that hangs into the water: one body of water with one depth */
interface Lake {
  y: number;
  h: number;
  pools: Pool[];
}

/** Something that disturbs the surface */
export interface Swimmer {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
}

export interface WaterView {
  x: number;
  y: number;
  w: number;
  h: number;
}

const poolCache = new WeakMap<TileType[][], Pool[]>();

function findPools(level: LevelData, isWater: (c: number, r: number) => boolean): Pool[] {
  const known = poolCache.get(level.tiles);
  if (known) return known;
  const pools: Pool[] = [];
  const still = (c: number, r: number) => isWater(c, r) && flowOf(level.tiles[r][c]) === 0;
  // Neighbouring columns of the same height belong to one pool
  let open: Array<{ c0: number; c1: number; r0: number; r1: number }> = [];
  const finish = (p: { c0: number; c1: number; r0: number; r1: number }) => {
    const spans: Array<[number, number]> = [];
    for (let c = p.c0; c <= p.c1; c++) {
      if (covered(c, p.r0)) continue;
      const from = (c - p.c0) * TILE_SIZE;
      const last = spans[spans.length - 1];
      if (last && last[1] === from) last[1] += TILE_SIZE;
      else spans.push([from, from + TILE_SIZE]);
    }
    const beside = (c: number): Array<[number, number]> => {
      const out: Array<[number, number]> = [];
      for (let r = p.r0; r <= p.r1; r++) {
        if (isWater(c, r)) continue;
        const from = (r - p.r0) * TILE_SIZE;
        const last = out[out.length - 1];
        if (last && last[1] === from) last[1] += TILE_SIZE;
        else out.push([from, from + TILE_SIZE]);
      }
      return out;
    };
    const y = p.r0 * TILE_SIZE;
    const h = (p.r1 - p.r0 + 1) * TILE_SIZE;
    pools.push({
      stone: [beside(p.c0 - 1), beside(p.c1 + 1)],
      lake: { y, h, pools: [] },
      x: p.c0 * TILE_SIZE,
      y: p.r0 * TILE_SIZE,
      w: (p.c1 - p.c0 + 1) * TILE_SIZE,
      h: (p.r1 - p.r0 + 1) * TILE_SIZE,
      open: spans,
      wallLeft: !isWater(p.c0 - 1, p.r0),
      wallRight: !isWater(p.c1 + 1, p.r0),
      flatLeft: p.c0 > 0 && !covered(p.c0 - 1, p.r0) && covered(p.c0 - 1, p.r0 + 1),
      flatRight: p.c1 < level.cols - 1 && !covered(p.c1 + 1, p.r0) && covered(p.c1 + 1, p.r0 + 1),
    });
  };
  const covered = (c: number, r: number) => {
    const t = r > 0 ? level.tiles[r - 1][c] : 'UNIVERSAL_SOLID';
    return t === 'UNIVERSAL_SOLID' || t === 'CRUMBLE_BLOCK';
  };
  for (let c = 0; c <= level.cols; c++) {
    const next: typeof open = [];
    for (let r = 0; c < level.cols && r < level.rows; r++) {
      if (!still(c, r)) continue;
      const r0 = r;
      while (r + 1 < level.rows && still(c, r + 1)) r++;
      const same = open.find((p) => p.r0 === r0 && p.r1 === r);
      if (same) {
        same.c1 = c;
        open = open.filter((p) => p !== same);
        next.push(same);
      } else {
        next.push({ c0: c, c1: c, r0, r1: r });
      }
    }
    open.forEach(finish);
    open = next;
  }
  for (const p of pools) p.lake.pools.push(p);
  for (const a of pools) {
    for (const b of pools) {
      if (a.lake === b.lake || a.x + a.w !== b.x || a.y >= b.y + b.h || b.y >= a.y + a.h) continue;
      const [lake, gone] = [a.lake, b.lake];
      const floor = Math.max(lake.y + lake.h, gone.y + gone.h);
      lake.y = Math.min(lake.y, gone.y);
      lake.h = floor - lake.y;
      for (const p of gone.pools) {
        p.lake = lake;
        lake.pools.push(p);
      }
    }
  }
  poolCache.set(level.tiles, pools);
  return pools;
}

/** A steady pseudo-random number from 0 to 1 for a place in the world */
const chance = (a: number, b = 0): number => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

let shaft: HTMLCanvasElement | null = null;
function lightShaft(): HTMLCanvasElement {
  if (shaft) return shaft;
  shaft = document.createElement('canvas');
  shaft.width = 64;
  shaft.height = 64;
  const g = shaft.getContext('2d')!;
  const across = g.createLinearGradient(0, 0, 64, 0);
  across.addColorStop(0, 'rgba(255,232,178,0)');
  across.addColorStop(0.5, 'rgba(255,232,178,0.5)');
  across.addColorStop(1, 'rgba(255,232,178,0)');
  g.fillStyle = across;
  g.fillRect(0, 0, 64, 64);
  const down = g.createLinearGradient(0, 0, 0, 64);
  down.addColorStop(0, 'rgba(0,0,0,0)');
  down.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = down;
  g.fillRect(0, 0, 64, 64);
  return shaft;
}

/** Water plants along the floor of a pool. In the ice they stand frozen in the same places. */
function drawReeds(
  ctx: CanvasRenderingContext2D,
  pool: Pool,
  from: number,
  to: number,
  sway: (x: number) => number,
  color: string
): void {
  if (pool.h < TILE_SIZE * 1.5) return;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = Math.floor(from / 11); i <= to / 11; i++) {
    const at = pool.x + i * 11;
    // Plants grow in clumps, thicker towards the sides
    const side = Math.min(i * 11, pool.w - i * 11) / pool.w;
    if (chance(Math.floor(at / 44), pool.y) < 0.35 + side * 0.9 || i * 11 > pool.w - 5) continue;
    const x = at + chance(at, 1) * 8;
    const tall = Math.min(pool.h * 0.62, 11 + chance(at, 2) * 24);
    const bend = sway(x) * (tall / 20) + (chance(at, 3) - 0.5) * 9;
    const floor = pool.y + pool.h;
    const top = floor - tall;
    ctx.moveTo(x - 1.7, floor);
    ctx.quadraticCurveTo(x - 1.4 + bend * 0.15, floor - tall * 0.55, x + bend, top);
    ctx.quadraticCurveTo(x + 1.6 + bend * 0.2, floor - tall * 0.5, x + 1.8, floor);
    if (chance(at, 4) > 0.45) {
      const my = floor - tall * 0.42;
      const mx = x + bend * 0.2;
      const s = chance(at, 5) > 0.5 ? 1 : -1;
      ctx.moveTo(mx, my + 2.4);
      ctx.quadraticCurveTo(mx + s * 3.4, my, mx + s * 6 + bend * 0.2, my - 6);
      ctx.quadraticCurveTo(mx + s * 1.8, my - 2.6, mx, my - 1.4);
    }
  }
  ctx.fill();
}

/** Color of the water by depth, how solid it is in all, and how much of that lies in front */
const DEPTHS: Array<[at: (h: number) => number, rgb: string, all: number, front: number]> = [
  [() => 0, '86,168,152', 0.62, 0.3],
  [(h) => Math.min(0.3, 14 / h), '38,122,124', 0.72, 0.34],
  [() => 0.55, '15,74,92', 0.86, 0.39],
  [() => 1, '9,34,56', 0.95, 0.43],
];
const bodies = new Map<number, [back: CanvasGradient, front: CanvasGradient]>();
function waterBody(ctx: CanvasRenderingContext2D, h: number): [CanvasGradient, CanvasGradient] {
  let pair = bodies.get(h);
  if (!pair) {
    pair = [ctx.createLinearGradient(0, 0, 0, h), ctx.createLinearGradient(0, 0, 0, h)];
    for (const [at, rgb, all, front] of DEPTHS) {
      // Together the two layers are exactly as solid as `all`
      pair[0].addColorStop(at(h), `rgba(${rgb},${1 - (1 - all) / (1 - front)})`);
      pair[1].addColorStop(at(h), `rgba(${rgb},${front})`);
    }
    bodies.set(h, pair);
  }
  return pair;
}

function traceTop(ctx: CanvasRenderingContext2D, top: number[], dy: number, back = false): void {
  if (back) {
    for (let i = top.length - 2; i >= 0; i -= 2) ctx.lineTo(top[i], top[i + 1] + dy);
    return;
  }
  ctx.moveTo(top[0], top[1] + dy);
  for (let i = 2; i < top.length; i += 2) ctx.lineTo(top[i], top[i + 1] + dy);
}

/** The part of a pool that is in view, from its left side */
const range = (pool: Pool, view: WaterView): [number, number] => [Math.max(0, view.x - pool.x - 40), Math.min(pool.w, view.x + view.w - pool.x + 40)];

/** All the water of a lake as one shape, so no line can show where its pools meet */
function traceLake(ctx: CanvasRenderingContext2D, lake: Lake, view: WaterView): void {
  ctx.beginPath();
  for (const pool of lake.pools) {
    const [from, to] = range(pool, view);
    if (to > from && inView(pool, view)) traceBody(ctx, pool, from, to);
  }
}

/** Everything below the waves, and right up to the stone where something covers the water */
function traceBody(ctx: CanvasRenderingContext2D, pool: Pool, from: number, to: number): void {
  const { x, y, w, h } = pool;
  ctx.rect(x + from, y + 9, to - from, h - 9);
  for (const top of pool.tops ?? []) {
    traceTop(ctx, top, 0);
    ctx.lineTo(top[top.length - 2], y + 10);
    ctx.lineTo(top[0], y + 10);
    ctx.closePath();
  }
  let covered = 0;
  for (const [a, b] of [...pool.open, [w, w]]) {
    if (a > covered) ctx.rect(x + covered, y, a - covered, 10);
    covered = b;
  }
}

function drawWater(ctx: CanvasRenderingContext2D, lake: Lake, time: number, effects: number, view: WaterView, swimmers: Swimmer[]): void {
  const near = lake.pools.filter((p) => inView(p, view));
  for (const pool of near) makeWaves(pool, time, view, swimmers);
  ctx.save();
  traceLake(ctx, lake, view);
  ctx.clip();
  const left = Math.max(view.x - 40, Math.min(...near.map((p) => p.x)));
  const right = Math.min(view.x + view.w + 40, Math.max(...near.map((p) => p.x + p.w)));
  ctx.translate(0, lake.y);
  ctx.fillStyle = waterBody(ctx, lake.h)[0];
  ctx.fillRect(left, -4, right - left, lake.h + 4);
  ctx.translate(0, -lake.y);
  for (const pool of near) drawInside(ctx, pool, time, effects, view);
  ctx.restore();
}

/** The wavy top edge of each open stretch that is in view */
function makeWaves(pool: Pool, time: number, view: WaterView, swimmers: Swimmer[]): void {
  const { x, y, w } = pool;
  const [from, to] = range(pool, view);
  const near = swimmers.filter(
    (s) => s.x + s.w > x - 60 && s.x < x + w + 60 && s.y + s.h > y - 10 && s.y < y + 26
  );
  const wave = (px: number): number => {
    let v = Math.sin(time * 1.5 + px * 0.031) * 1.35 + Math.sin(time * 2.3 - px * 0.067) * 0.75;
    for (const s of near) {
      const d = px - (s.x + s.w / 2);
      const push = Math.min(3.4, 0.7 + Math.hypot(s.vx, s.vy) / 90);
      v += Math.sin(time * 13 - Math.abs(d) * 0.24) * push * Math.exp((-d * d) / 1500);
    }
    return v;
  };

  const tops: number[][] = [];
  for (const [a, b] of pool.open) {
    const start = Math.max(a, from);
    const end = Math.min(b, to);
    if (end <= start) continue;
    const top: number[] = [];
    for (let px = start; px < end; px += 8) top.push(x + px, y + 3 + wave(x + px));
    top.push(x + end, y + 3 + wave(x + end));
    tops.push(top);
  }
  pool.tops = tops;
}

/** Light, plants and bubbles in one pool */
function drawInside(ctx: CanvasRenderingContext2D, pool: Pool, time: number, effects: number, view: WaterView): void {
  const { x, y, w, h } = pool;
  const [from, to] = range(pool, view);
  const tops = pool.tops ?? [];
  // Sunlight falling through, slowly breathing. None under a roof
  if (effects > 0 && pool.open.length > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = Math.floor(from / 78) - 1; i * 78 < to; i++) {
      const breath = 0.5 + 0.5 * Math.sin(time * 0.55 + i * 2.1);
      ctx.globalAlpha = (0.12 + 0.24 * breath) * (0.5 + effects * 0.5);
      const width = 22 + chance(i, x) * 30;
      const at = x + i * 78 + chance(i, y) * 40 + Math.sin(time * 0.23 + i) * 9;
      ctx.save();
      ctx.transform(1, 0, 0.42, 1, at, y);
      ctx.drawImage(lightShaft(), 0, 0, width, Math.min(h, 150));
      ctx.restore();
    }
    ctx.restore();
  }

  drawReeds(
    ctx,
    pool,
    from,
    to,
    (px) => Math.sin(time * 1.1 + px * 0.05) * 3.2,
    'rgba(6,24,38,0.72)'
  );

  // Warm glints of sky, broken up by the waves
  if (tops.length > 0) {
    ctx.strokeStyle = '#FFDFA0';
    ctx.lineCap = 'round';
    for (let i = Math.floor(from / 23); i * 23 < to; i++) {
      const depth = 5 + chance(i, 7) * 17;
      const shine = Math.sin(time * (0.9 + chance(i, 8) * 0.8) + i * 1.9);
      if (shine <= 0.05 || !pool.open.some(([a, b]) => i * 23 > a + 8 && i * 23 < b - 8)) continue;
      ctx.globalAlpha = shine * 0.42 * (1 - depth / 30);
      ctx.lineWidth = 1.1;
      const at = x + i * 23 + Math.sin(time * 0.6 + i) * 5;
      const long = 4 + chance(i, 9) * 11 * shine;
      ctx.beginPath();
      ctx.moveTo(at - long / 2, y + depth);
      ctx.lineTo(at + long / 2, y + depth);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // A few small bubbles
  ctx.fillStyle = 'rgba(214,250,240,0.5)';
  for (let i = Math.floor(from / 90); i * 90 < to; i++) {
    const life = (time * (0.16 + chance(i, 11) * 0.12) + chance(i, 12)) % 1;
    const bx = x + i * 90 + 20 + chance(i, 13) * 50 + Math.sin(time * 2 + i) * 2.4;
    const rise = h - 6 - life * (h - 14);
    ctx.globalAlpha = Math.sin(life * Math.PI);
    ctx.beginPath();
    ctx.arc(bx, y + rise, 0.9 + life * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Stone keeps its shadow on the water beside it
  ctx.fillStyle = 'rgba(5,20,34,0.34)';
  for (const [a, b] of pool.stone[0]) ctx.fillRect(x, y + a, 4, b - a);
  for (const [a, b] of pool.stone[1]) ctx.fillRect(x + w - 4, y + a, 4, b - a);
  ctx.fillRect(x + from, y + h - 4, to - from, 4);
}

function drawFront(ctx: CanvasRenderingContext2D, lake: Lake, view: WaterView): void {
  ctx.save();
  traceLake(ctx, lake, view);
  ctx.translate(0, lake.y);
  ctx.fillStyle = waterBody(ctx, lake.h)[1];
  ctx.fill();
  ctx.translate(0, -lake.y);

  // Clear lip under the surface, then the bright line itself
  ctx.fillStyle = 'rgba(176,236,214,0.3)';
  ctx.strokeStyle = 'rgba(236,255,244,0.88)';
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  for (const top of lake.pools.flatMap((p) => (inView(p, view) ? p.tops ?? [] : []))) {
    ctx.beginPath();
    traceTop(ctx, top, 0);
    traceTop(ctx, top, 4.5, true);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    traceTop(ctx, top, 0);
    ctx.stroke();
  }
  ctx.restore();
}

/** Room around the ice for snow that piles up or spills over the bank */
const RISE = 9;
const SPILL = 18;

function paintIce(pool: Pool): HTMLCanvasElement {
  const { w, h } = pool;
  const scale = Math.min(2, Math.sqrt(1_600_000 / ((w + SPILL * 2) * (h + RISE))));
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((w + SPILL * 2) * scale);
  canvas.height = Math.ceil((h + RISE) * scale);
  const g = canvas.getContext('2d')!;
  g.scale(scale, scale);
  g.translate(SPILL, RISE);

  // Measured from the surface of all the ice it belongs to
  const roof = pool.lake.y - pool.y;
  const full = pool.lake.h;
  // A little over the edge where the ice goes on, so the two pieces overlap
  const x0 = pool.stone[0].length > 0 && pool.stone[0][0][1] === h ? 0 : -1;
  const x1 = pool.stone[1].length > 0 && pool.stone[1][0][1] === h ? w : w + 1;
  const body = g.createLinearGradient(0, roof, 0, roof + full);
  body.addColorStop(0, '#8FD3E6');
  body.addColorStop(Math.min(0.2, 9 / full), '#4C97BC');
  body.addColorStop(0.5, '#23588C');
  body.addColorStop(1, '#13284F');
  g.fillStyle = body;
  g.fillRect(x0, 0, x1 - x0, h);

  g.save();
  g.beginPath();
  g.rect(x0, 0, x1 - x0, h);
  g.clip();
  g.save();
  g.translate(-pool.x, -pool.y);
  drawReeds(g, pool, 0, w, (px) => Math.sin(px * 0.05) * 3.2, 'rgba(8,22,50,0.6)');
  g.restore();

  // Large pale planes inside the ice
  g.save();
  g.translate(-pool.x, roof);
  for (let i = Math.floor(pool.x / 46) - 1; i * 46 < pool.x + w + 40; i++) {
    const at = i * 46 + chance(i, 20) * 34;
    const wide = 10 + chance(i, 21) * 26;
    const down = full * (0.45 + chance(i, 22) * 0.55);
    const lean = 14 + chance(i, 23) * 16;
    const plane = g.createLinearGradient(0, 0, 0, down);
    plane.addColorStop(0, `rgba(222,247,255,${0.2 + chance(i, 24) * 0.16})`);
    plane.addColorStop(1, 'rgba(222,247,255,0)');
    g.fillStyle = plane;
    g.beginPath();
    g.moveTo(at, 0);
    g.lineTo(at + wide, 0);
    g.lineTo(at + wide - lean * 0.4, down * 0.7);
    g.lineTo(at - lean, down);
    g.closePath();
    g.fill();
  }
  g.restore();

  // Cracks run down from the surface and branch
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let i = 0; i * 88 < w; i++) {
    let px = i * 88 + 18 + chance(i, pool.x + 31) * 56;
    let py = 2;
    if (!pool.open.some(([a, b]) => px > a && px < b)) continue;
    const steps = 3 + Math.floor(chance(i, 32) * 4);
    const path = new Path2D();
    path.moveTo(px, py);
    for (let k = 0; k < steps && py < h - 6; k++) {
      px += (chance(i * 9 + k, 33) - 0.5) * 24;
      py += 5 + chance(i * 9 + k, 34) * (h / steps) * 0.8;
      path.lineTo(px, py);
      if (chance(i * 9 + k, 35) > 0.45) {
        const s = chance(i * 9 + k, 36) > 0.5 ? 1 : -1;
        path.lineTo(px + s * (5 + chance(k, 37) * 11), py + 3 + chance(k, 38) * 7);
        path.moveTo(px, py);
      }
    }
    g.strokeStyle = 'rgba(8,30,66,0.4)';
    g.lineWidth = 1.6;
    g.save();
    g.translate(0.9, 0.7);
    g.stroke(path);
    g.restore();
    g.strokeStyle = 'rgba(232,251,255,0.62)';
    g.lineWidth = 0.7;
    g.stroke(path);
  }

  // Air trapped on the way up
  for (let i = 0; i * 30 < w; i++) {
    if (chance(i, 41) < 0.5) continue;
    const bx = i * 30 + chance(i, 42) * 26;
    const by = 12 + chance(i, 43) * (h - 18);
    for (let k = 0; k < 3; k++) {
      const r = 0.7 + chance(i + k, 44) * 1.2;
      g.fillStyle = 'rgba(214,244,255,0.34)';
      g.beginPath();
      g.ellipse(bx + (chance(k, i) - 0.5) * 7, by - k * 4.6, r * 1.25, r, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.fillStyle = 'rgba(7,18,44,0.42)';
  for (const [a, b] of pool.stone[0]) g.fillRect(0, a, 3, b - a);
  for (const [a, b] of pool.stone[1]) g.fillRect(w - 3, a, 3, b - a);
  g.fillRect(x0, h - 3, x1 - x0, 3);
  g.restore();

  // Hard, polished top edge with a little drifted snow at the sides
  const crust = g.createLinearGradient(0, -1, 0, 6);
  crust.addColorStop(0, '#F6FDFF');
  crust.addColorStop(0.45, '#CDEFF8');
  crust.addColorStop(1, 'rgba(150,214,232,0)');
  const snow = g.createLinearGradient(0, -6, 0, 4);
  snow.addColorStop(0, '#FFFFFF');
  snow.addColorStop(0.6, '#E8F7FD');
  snow.addColorStop(1, '#B9DDEF');
  for (const [a, b] of pool.open) {
    g.fillStyle = crust;
    g.fillRect(a, 0, b - a, 6);
    // On a level bank the snow runs out over the stone; against a wall it leans up; under a block
    // it thins away. Nowhere does it end in a cut edge.
    const flatA = a === 0 && pool.flatLeft;
    const flatB = b === w && pool.flatRight;
    const left = flatA ? a - SPILL + 3 : a;
    const right = flatB ? b + SPILL - 3 : b;
    const bank = (d: number, flat: boolean, wall: boolean): number => {
      if (flat) return 2.3 * Math.sin(Math.min(1, Math.max(0, d / 58)) ** 0.62 * Math.PI) ** 1.2;
      return wall ? 5.2 * Math.max(0, 1 - d / 40) ** 2 : 0;
    };
    const height = (px: number) =>
      Math.max(
        bank(px - left, flatA, a === 0 && pool.wallLeft),
        bank(right - px, flatB, b === w && pool.wallRight)
      ) + 0.5 * Math.min(1, (px - left) / 8, (right - px) / 8) * (1 + Math.sin(px * 0.19) * Math.sin(px * 0.07));
    g.fillStyle = snow;
    g.beginPath();
    g.moveTo(left, 0.6);
    for (let px = left; px <= right; px += 2) g.lineTo(px, -height(px));
    g.lineTo(right, 0.6);
    g.lineTo(b, 1);
    for (let px = b; px >= a; px -= 8) g.lineTo(px, 2 + chance(px, 52) * 1.8);
    g.lineTo(a, 1);
    g.closePath();
    g.fill();
  }
  return canvas;
}

let softLight: HTMLCanvasElement | null = null;
function iceLight(): HTMLCanvasElement {
  if (softLight) return softLight;
  softLight = document.createElement('canvas');
  softLight.width = 64;
  softLight.height = 64;
  const g = softLight.getContext('2d')!;
  const round = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  round.addColorStop(0, 'rgba(190,255,250,0.85)');
  round.addColorStop(0.4, 'rgba(120,226,240,0.32)');
  round.addColorStop(1, 'rgba(120,226,240,0)');
  g.fillStyle = round;
  g.fillRect(0, 0, 64, 64);
  return softLight;
}

function drawIce(
  ctx: CanvasRenderingContext2D,
  pool: Pool,
  time: number,
  effects: number,
  view: WaterView,
  swimmers: Swimmer[]
): void {
  const { x, y, w, h } = pool;
  pool.ice ??= paintIce(pool);
  ctx.drawImage(pool.ice, x - SPILL, y - RISE, w + SPILL * 2, h + RISE);
  if (effects === 0) return;

  const from = Math.max(0, view.x - x);
  const to = Math.min(w, view.x + view.w - x);
  if (to <= from) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + from, y + 2, to - from, h - 2);
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';

  // The lantern shines into the ice and moves with whoever carries it
  for (const s of swimmers) {
    const cx = s.x + s.w / 2;
    const gap = Math.max(0, y - (s.y + s.h), x - cx, cx - x - w);
    if (gap > 90 || s.y > y + h) continue;
    const size = 150 + Math.sin(time * 2.6) * 8;
    ctx.globalAlpha = 0.34 * (1 - gap / 90);
    ctx.drawImage(iceLight(), cx - size / 2, y - size * 0.32, size, size * 0.86);
  }

  // Moonlight passes slowly through the whole block
  const wide = 90;
  const sweep = x + ((time * 0.07 + chance(x)) % 1) * (w + 500) - 250;
  ctx.globalAlpha = 0.34;
  for (const [shift, size] of [[0, wide], [wide * 1.25, wide * 0.35]]) {
    ctx.save();
    ctx.transform(1, 0, -0.45, 1, sweep + shift, y);
    ctx.drawImage(lightShaft(), 0, 0, size, h * 1.4);
    ctx.restore();
  }
  ctx.restore();

  // Frost glitters here and there, on the snow and deeper down
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  for (let i = Math.floor(from / 26); i * 26 < to; i++) {
    const shine = Math.sin(time * (0.7 + chance(i, 61) * 1.1) + chance(i, 62) * 6.3);
    if (shine < 0.55) continue;
    const px = i * 26 + chance(i, 63) * 22;
    if (px > w - 3 || !pool.open.some(([a, b]) => px > a && px < b)) continue;
    const deep = chance(i, 64) > 0.5;
    const py = y + (deep ? 8 + chance(i, 65) * (h - 18) : 0.6);
    const r = (shine - 0.55) * (deep ? 5 : 7.5);
    const cx = x + px;
    ctx.moveTo(cx, py - r);
    ctx.quadraticCurveTo(cx, py, cx + r, py);
    ctx.quadraticCurveTo(cx, py, cx, py + r);
    ctx.quadraticCurveTo(cx, py, cx - r, py);
    ctx.quadraticCurveTo(cx, py, cx, py - r);
  }
  ctx.globalAlpha = 0.9;
  ctx.fill();

  // Cold breath creeping over the surface
  for (let i = 0; i * 150 < w; i++) {
    const drift = ((time * 0.035 + chance(i, 71)) % 1) * (w + 120) - 60;
    if (drift < from - 80 || drift > to + 80) continue;
    const edge = Math.min(1, (drift + 20) / 70, (w + 20 - drift) / 70);
    if (edge <= 0) continue;
    ctx.globalAlpha = 0.2 * edge * (0.7 + 0.3 * Math.sin(time * 0.9 + i * 2));
    ctx.drawImage(iceLight(), x + drift - 60, y - 9, 120, 15);
  }
  ctx.restore();
}

/** The sheet of water in front of the characters, with the surface. Call after drawing them. */
export function drawWaterFront(ctx: CanvasRenderingContext2D, level: LevelData, view: WaterView, time: number, effects: number): void {
  const lakes = new Set((poolCache.get(level.tiles) ?? []).filter((p) => p.tops && inView(p, view)).map((p) => p.lake));
  for (const lake of lakes) drawFront(ctx, lake, view);
  drawRiversFront(ctx, level, view, time, effects);
}

const inView = (pool: Pool, view: WaterView): boolean =>
  pool.x <= view.x + view.w + 40 && pool.x + pool.w >= view.x - 40 &&
  pool.y <= view.y + view.h + 40 && pool.y + pool.h >= view.y - 40;

export function drawPools(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  isWater: (c: number, r: number) => boolean,
  reality: Reality,
  time: number,
  effects: number,
  view: WaterView,
  swimmers: Swimmer[] = []
): void {
  const near = findPools(level, isWater).filter((p) => inView(p, view));
  if (reality === 'solar') for (const lake of new Set(near.map((p) => p.lake))) drawWater(ctx, lake, time, effects, view, swimmers);
  else for (const pool of near) drawIce(ctx, pool, time, effects, view, swimmers);
  drawRivers(ctx, level, reality, time, effects, view, swimmers);
}
