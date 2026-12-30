import { TILE_SIZE } from '../engine/constants';
import { getTileAt } from '../engine/physics';
import type { LevelData, TileType } from '../engine/types';

/**
 * Pillars and slabs that stand on one side of the world only: pale sunstone inlaid with gold, and
 * moonglass with light running through it. On the other side a faint outline of the same piece is
 * left, so you always know what a shift will put there.
 *
 * Neighbouring blocks are drawn as one piece. Each kind of block is painted once and then stamped.
 */

type Ctx = CanvasRenderingContext2D;
type Side = 'sun' | 'moon';
const T = TILE_SIZE;
/** Room round the block for the light it gives off */
const PAD = 12;
const SHARP = 3;
const TAU = Math.PI * 2;

const L = 1;
const R = 2;
const U = 4;
const D = 8;

const LOOK = {
  sun: { body: '#D9B67C', deep: '#C39A62', lit: '#FFF6DC', shade: '#87552F', carve: '#A3703F', inlay: '#FFF3C0', gold: '#F2A233', glow: '255,196,92' },
  moon: { body: '#1C3A86', deep: '#142C6E', lit: '#CFFFFC', shade: '#0A1644', carve: '#3C7CC4', inlay: '#E2FFFD', gold: '#4FE6E6', glow: '86,236,240' },
};

const stamps = new Map<string, HTMLCanvasElement>();

function rgba(rgb: string, a: number): string {
  return `rgba(${rgb},${a})`;
}

/** A soft band of light or shadow along each side that has no neighbour */
function along(g: Ctx, mask: number, wide: number, color: (side: number) => [string, string], outside: boolean): void {
  const sides: Array<[number, number, number, number, number, number, number]> = [
    [L, 0, 0, 1, 0, 0, 0],
    [R, T, 0, -1, 0, 0, 0],
    [U, 0, 0, 0, 1, 0, 0],
    [D, 0, T, 0, -1, 0, 0],
  ];
  for (const [side, ox, oy, nx, ny] of sides) {
    if (mask & side) continue;
    const dir = outside ? -1 : 1;
    const x1 = ox + nx * wide * dir;
    const y1 = oy + ny * wide * dir;
    const band = g.createLinearGradient(ox, oy, x1, y1);
    const [a, b] = color(side);
    band.addColorStop(0, a);
    band.addColorStop(1, b);
    g.fillStyle = band;
    if (nx) g.fillRect(Math.min(ox, x1), 0, wide, T);
    else g.fillRect(0, Math.min(oy, y1), T, wide);
  }
}

/** Lines that follow the open sides at a distance, joined at the corners */
function frame(g: Ctx, mask: number, inset: number): void {
  const x0 = mask & L ? 0 : inset;
  const x1 = mask & R ? T : T - inset;
  const y0 = mask & U ? 0 : inset;
  const y1 = mask & D ? T : T - inset;
  g.beginPath();
  if (!(mask & L)) {
    g.moveTo(x0, y0);
    g.lineTo(x0, y1);
  }
  if (!(mask & R)) {
    g.moveTo(x1, y0);
    g.lineTo(x1, y1);
  }
  if (!(mask & U)) {
    g.moveTo(x0, y0);
    g.lineTo(x1, y0);
  }
  if (!(mask & D)) {
    g.moveTo(x0, y1);
    g.lineTo(x1, y1);
  }
  g.stroke();
}

/** A small sun, or a small moon */
function medallion(g: Ctx, side: Side, faint: boolean): void {
  const look = LOOK[side];
  g.save();
  g.translate(T / 2, T / 2);
  if (!faint) {
    const halo = g.createRadialGradient(0, 0, 0, 0, 0, 13);
    halo.addColorStop(0, rgba(look.glow, side === 'sun' ? 0.95 : 0.6));
    halo.addColorStop(1, rgba(look.glow, 0));
    g.fillStyle = halo;
    g.fillRect(-13, -13, 26, 26);
  }
  g.strokeStyle = faint ? rgba(look.glow, 0.5) : side === 'sun' ? look.carve : look.gold;
  g.fillStyle = faint ? rgba(look.glow, 0.32) : look.inlay;
  g.lineWidth = 1;
  g.beginPath();
  g.arc(0, 0, 8.6, 0, TAU);
  g.stroke();
  g.beginPath();
  if (side === 'sun') {
    g.arc(0, 0, 3, 0, TAU);
    g.fill();
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      g.moveTo(Math.cos(a - 0.2) * 4, Math.sin(a - 0.2) * 4);
      g.lineTo(Math.cos(a) * 7.4, Math.sin(a) * 7.4);
      g.lineTo(Math.cos(a + 0.2) * 4, Math.sin(a + 0.2) * 4);
    }
    g.fill();
  } else {
    g.arc(0, 0, 5.4, 0.9, TAU - 0.9);
    g.arc(2.6, 0, 4.2, TAU - 1.35, 1.35, true);
    g.fill();
  }
  g.restore();
}

function outer(g: Ctx, mask: number, cut: number): void {
  const c = (a: number, b: number) => (mask & a || mask & b ? 0 : cut);
  g.beginPath();
  g.roundRect(0, 0, T, T, [c(L, U), c(R, U), c(R, D), c(L, D)]);
}

function paintSolid(g: Ctx, side: Side, mask: number, touching: number, kind: number, mark: boolean): void {
  const look = LOOK[side];
  const upright = !(mask & L) && !(mask & R);
  along(g, mask | touching, 11, () => [rgba(look.glow, side === 'sun' ? 0.3 : 0.34), rgba(look.glow, 0)], true);
  g.save();
  outer(g, mask, 4);
  g.clip();
  g.fillStyle = look.body;
  g.fillRect(-1, -1, T + 2, T + 2);
  // Worn patches, different on each of the kinds
  g.fillStyle = look.deep;
  for (let i = 0; i < 4; i++) {
    const v = Math.sin(kind * 37 + i * 91) * 43758.5;
    const q = v - Math.floor(v);
    g.globalAlpha = 0.22 + q * 0.25;
    g.beginPath();
    g.ellipse(6 + ((q * 97) % 20), 6 + ((q * 61) % 20), 3 + q * 4, 2 + q * 2.4, q * 3, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  // Lit from above and the left, in shadow below and on the right
  along(g, mask, 13, (s) => (s === R || s === D ? [look.shade, rgba('0,0,0', 0)] : [rgba(side === 'sun' ? '255,246,220' : '110,220,250', 0.75), rgba(side === 'sun' ? '255,246,220' : '110,220,250', 0)]), false);
  // A carved border runs round the whole piece
  g.lineWidth = 1.5;
  g.strokeStyle = look.shade;
  g.globalAlpha = 0.6;
  frame(g, mask, 6);
  g.globalAlpha = 0.85;
  g.lineWidth = 1;
  g.strokeStyle = side === 'sun' ? look.gold : look.carve;
  frame(g, mask, 7.2);
  g.globalAlpha = 1;
  // Where one stone ends and the next begins
  if (kind === 1 && side === 'sun') {
    g.strokeStyle = look.shade;
    g.globalAlpha = 0.5;
    g.lineWidth = 1;
    g.beginPath();
    if (upright && mask & D) {
      g.moveTo(0, T - 0.5);
      g.lineTo(T, T - 0.5);
    } else if (!upright && mask & R) {
      g.moveTo(T - 0.5, 0);
      g.lineTo(T - 0.5, T);
    }
    g.stroke();
    g.globalAlpha = 1;
  }
  if (side === 'moon') {
    // Light caught inside the glass
    g.strokeStyle = 'rgba(170,240,255,0.2)';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(9 + kind * 3, 26);
    g.lineTo(20 + kind * 3, 9);
    g.stroke();
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(14 + kind * 3, 27);
    g.lineTo(23 + kind * 2, 13);
    g.stroke();
  }
  // The inlay that joins one medallion to the next
  g.strokeStyle = side === 'sun' ? look.gold : look.gold;
  g.lineWidth = 1.4;
  const gap = mark ? 9 : 0;
  g.beginPath();
  if (upright) {
    if (mask & U) {
      g.moveTo(T / 2, 0);
      g.lineTo(T / 2, T / 2 - gap);
    }
    if (mask & D) {
      g.moveTo(T / 2, T);
      g.lineTo(T / 2, T / 2 + gap);
    }
  } else if (!(mask & U) && !(mask & D)) {
    if (mask & L) {
      g.moveTo(0, T / 2);
      g.lineTo(T / 2 - gap, T / 2);
    }
    if (mask & R) {
      g.moveTo(T, T / 2);
      g.lineTo(T / 2 + gap, T / 2);
    }
  }
  g.stroke();
  g.restore();
  if (mark) medallion(g, side, false);
  // The bright edge
  g.save();
  outer(g, mask, 4);
  g.clip();
  g.lineWidth = side === 'sun' ? 3 : 3.4;
  g.strokeStyle = side === 'sun' ? look.lit : look.gold;
  if (side === 'sun') {
    // Only the lit sides are bright
    frame(g, mask | R | D, 0.4);
    g.strokeStyle = look.shade;
    g.globalAlpha = 0.8;
    frame(g, mask | L | U, 0.2);
  } else {
    frame(g, mask, 0.2);
    g.strokeStyle = look.lit;
    g.lineWidth = 1.6;
    frame(g, mask | R | D, 0.2);
  }
  g.restore();
}

function paintGhost(g: Ctx, side: Side, mask: number, mark: boolean): void {
  const look = LOOK[side];
  g.save();
  outer(g, mask, 4);
  g.clip();
  g.fillStyle = rgba(look.glow, 0.05);
  g.fillRect(-1, -1, T + 2, T + 2);
  along(g, mask, 10, () => [rgba(look.glow, 0.26), rgba(look.glow, 0)], false);
  g.lineWidth = 2.4;
  g.strokeStyle = rgba(look.glow, 0.72);
  frame(g, mask, 0.2);
  g.restore();
  if (mark) medallion(g, side, true);
}

function stamp(side: Side, solid: boolean, mask: number, touching: number, kind: number, mark: boolean): HTMLCanvasElement {
  const key = `${side}${solid ? 1 : 0}${mask},${touching},${kind}${mark ? 'm' : ''}`;
  let c = stamps.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = (T + PAD * 2) * SHARP;
    const g = c.getContext('2d')!;
    g.setTransform(SHARP, 0, 0, SHARP, PAD * SHARP, PAD * SHARP);
    if (solid) paintSolid(g, side, mask, touching, kind, mark);
    else paintGhost(g, side, mask, mark);
    stamps.set(key, c);
  }
  return c;
}

/** One block of a pillar or slab, solid on this side of the world or only its outline */
export function drawRealmBlock(
  ctx: Ctx,
  level: LevelData,
  c: number,
  r: number,
  tile: TileType,
  solid: boolean,
  time: number,
  isThumb: boolean
): void {
  const side: Side = tile === 'SOLAR_SOLID' ? 'sun' : 'moon';
  const same = (dc: number, dr: number): boolean => getTileAt(level, c + dc, r + dr) === tile;
  const mask = (same(-1, 0) ? L : 0) | (same(1, 0) ? R : 0) | (same(0, -1) ? U : 0) | (same(0, 1) ? D : 0);

  // A medallion near each end of a thin piece, then every fourth block
  let mark = false;
  const upright = !(mask & (L | R));
  const flat = !(mask & (U | D));
  if (upright || flat) {
    const dc = upright ? 0 : 1;
    const dr = upright ? 1 : 0;
    let before = 0;
    while (before < 60 && same(-dc * (before + 1), -dr * (before + 1))) before++;
    let after = 0;
    while (after < 60 && same(dc * (after + 1), dr * (after + 1))) after++;
    const long = before + after + 1;
    mark = long < 4 ? before === Math.floor((long - 1) / 2) && long % 2 === 1 : before % 4 === Math.floor(((long - 1) % 4) / 2);
  }

  // No light falls into the stone it stands against
  const stone = (dc: number, dr: number): boolean => getTileAt(level, c + dc, r + dr) === 'UNIVERSAL_SOLID';
  const touching = solid ? (stone(-1, 0) ? L : 0) | (stone(1, 0) ? R : 0) | (stone(0, -1) ? U : 0) | (stone(0, 1) ? D : 0) : 0;
  const picture = stamp(side, solid, mask, touching, solid ? (c + r) % 3 : 0, mark);
  const x = c * T;
  const y = r * T;
  if (solid) {
    ctx.drawImage(picture, x - PAD, y - PAD, T + PAD * 2, T + PAD * 2);
    return;
  }
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * (isThumb ? 1 : 0.74 + Math.sin(time * 1.8 + (c + r) * 0.35) * 0.2);
  ctx.drawImage(picture, x - PAD, y - PAD, T + PAD * 2, T + PAD * 2);
  // Dust that has kept the shape of it
  if (!isThumb) {
    const v = Math.sin(c * 71.3 + r * 193.7) * 43758.5;
    const q = v - Math.floor(v);
    const p = (time * 0.22 + q) % 1;
    ctx.globalAlpha = before * Math.sin(p * Math.PI) * 0.85;
    ctx.fillStyle = rgba(LOOK[side].glow, 1);
    ctx.beginPath();
    ctx.arc(x + 5 + q * 22 + Math.sin(p * 6 + q * 9) * 3, y + T - p * T, 1.1, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = before;
}

/** Warm air rising in the Sun. In the Moon only a little dust hangs where it was */
export function drawRisingAir(ctx: Ctx, level: LevelData, c: number, r: number, inSun: boolean, time: number, isThumb: boolean): void {
  const x = c * T;
  const y = r * T;
  const open = (dc: number): boolean => getTileAt(level, c + dc, r) !== 'THERMAL_UPDRAFT';
  const v = Math.sin(c * 12.9 + r * 78.2) * 43758.5;
  const q = v - Math.floor(v);
  if (inSun) {
    // The column is brightest in the middle and has no hard sides
    const side = open(-1) ? 1 : open(1) ? -1 : 0;
    if (side) {
      const g = ctx.createLinearGradient(side > 0 ? x : x + T, 0, side > 0 ? x + T : x, 0);
      g.addColorStop(0, 'rgba(255,214,130,0)');
      g.addColorStop(1, 'rgba(255,214,130,0.15)');
      ctx.fillStyle = g;
    } else ctx.fillStyle = 'rgba(255,214,130,0.15)';
    ctx.fillRect(x, y, T, T);
  }
  if (isThumb) return;
  const before = ctx.globalAlpha;
  if (inSun) {
    // Threads of air, winding upwards
    const p = (time * 1.5 + q * 3) % 1;
    ctx.strokeStyle = '#FFE9B4';
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = before * Math.sin(p * Math.PI) * 0.55;
    const ax = x + 6 + q * 20;
    const ay = y + T - p * T * 1.4;
    const bend = Math.sin(time * 2 + q * 20) * 5;
    ctx.beginPath();
    ctx.moveTo(ax, ay + 15);
    ctx.bezierCurveTo(ax + bend, ay + 7, ax - bend, ay - 5, ax + bend * 0.4, ay - 15);
    ctx.stroke();
  }
  const p2 = (time * (inSun ? 1.1 : 0.08) + q * 7) % 1;
  ctx.globalAlpha = before * Math.sin(p2 * Math.PI) * (inSun ? 0.9 : 0.4);
  ctx.fillStyle = inSun ? '#FFF3CF' : '#9CEFF0';
  ctx.beginPath();
  ctx.arc(x + ((q * 57) % 1) * T, y + T - p2 * T, inSun ? 1.5 : 1.1, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = before;
}
