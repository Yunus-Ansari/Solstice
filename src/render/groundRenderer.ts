import { TILE_SIZE } from '../engine/constants';
import { isWater } from '../engine/physics';
import type { LevelData, Reality, TileType } from '../engine/types';

/**
 * The stone of the world. It is painted as one mass instead of block by block: dark and quiet
 * inside, melting into the background, with light only where stone meets air. Every edge is a
 * little uneven, but the ground you stand on stays exactly where the game says it is.
 *
 * Painting is slow, so each patch of a room is painted once and then only copied.
 */

type Ctx = CanvasRenderingContext2D;
const T = TILE_SIZE;

export interface GroundTone {
  /** Far inside, where the stone falls into darkness */
  deep: string;
  body: string;
  edge: string;
  lip: string;
  lipLow: string;
  light: string;
  growth: string;
  growthLit: string;
  /** The light on the far side of the stone */
  back: string;
}
export const GROUND_TONES: Record<Reality, GroundTone> = {
  solar: {
    deep: '#120911', body: '#24141F', edge: '#4B2C36', lip: '#A8785A', lipLow: '#4E2F36', light: '#FFDCA4',
    growth: '#5A3A2C', growthLit: '#D9A35C', back: '#7B4238',
  },
  eclipse: {
    deep: '#04061A', body: '#0C1130', edge: '#22305F', lip: '#6C82C4', lipLow: '#253468', light: '#D3E4FF',
    growth: '#1E4A6A', growthLit: '#58D6DA', back: '#26336E',
  },
};

/** The same number for the same spot, every time */
function rand(a: number, b: number, k = 0): number {
  let h = (a * 374761393 + b * 668265263 + k * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Slow, smooth ups and downs along a line, from -1 to 1 */
function drift(x: number, k: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const s = f * f * (3 - 2 * f);
  return (rand(i, k, 7) * (1 - s) + rand(i + 1, k, 7) * s) * 2 - 1;
}

const STONE: TileType = 'UNIVERSAL_SOLID';
/** A gap of shadow is plain stone while the sun shines */
const isStone = (t: TileType | undefined, reality: Reality): boolean =>
  t === STONE || (t === 'SHADOW_GAP' && reality === 'solar');
export type GroundStyle = 'rock' | 'ruin' | 'carved';

interface Run {
  a: number;
  b: number;
  at: number;
  startOpen: boolean;
  endOpen: boolean;
}

/** Paints the stone in columns c0..c1 and rows r0..r1, in world pixels */
export function paintGround(
  g: Ctx,
  level: LevelData,
  c0: number,
  r0: number,
  c1: number,
  r1: number,
  reality: Reality,
  style: GroundStyle,
  tone: GroundTone = GROUND_TONES[reality]
): void {
  const stone = (c: number, r: number) =>
    c < 0 || r < 0 || c >= level.cols || r >= level.rows || isStone(level.tiles[r][c], reality);
  const w = (c1 - c0 + 1) * T;
  const h = (r1 - r0 + 1) * T;
  const X = c0 * T;
  const Y = r0 * T;
  g.lineCap = 'round';
  g.lineJoin = 'round';

  // 1. The mass, with rough sides and undersides
  g.fillStyle = tone.body;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (stone(c, r)) g.fillRect(c * T - 0.4, r * T - 0.4, T + 0.8, T + 0.8);
    }
  }
  const lumps = (c: number, r: number, side: 'L' | 'R' | 'B') => {
    const n = style === 'carved' ? 1 : 3;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const q = rand(c, r, i + side.charCodeAt(0));
      const s = style === 'carved' ? 0 : style === 'ruin' ? 1.6 + q * 1.8 : 2 + q * 3.4;
      if (s === 0) continue;
      const len = (T / n) * (0.62 + q * 0.3);
      g.beginPath();
      if (side === 'B') g.ellipse(c * T + t * T, (r + 1) * T - 1, len, s + 2, 0, 0, Math.PI * 2);
      else g.ellipse(side === 'L' ? c * T + 1 : (c + 1) * T - 1, r * T + t * T, s + 1, len, 0, 0, Math.PI * 2);
      g.fill();
    }
  };
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (!stone(c, r)) continue;
      if (!stone(c - 1, r) && stone(c, r - 1)) lumps(c, r, 'L');
      if (!stone(c + 1, r) && stone(c, r - 1)) lumps(c, r, 'R');
      if (!stone(c, r + 1)) lumps(c, r, 'B');
    }
  }

  // 2. Dark inside, a little light near the air. A tiny picture stretched large gives a soft change
  const far = 5;
  const small = document.createElement('canvas');
  const pad = 1;
  small.width = c1 - c0 + 1 + pad * 2;
  small.height = r1 - r0 + 1 + pad * 2;
  const sg = small.getContext('2d')!;
  const reach = (c: number, r: number): number => {
    let best = far;
    for (let dr = -far + 1; dr < far; dr++) {
      for (let dc = -far + 1; dc < far; dc++) {
        // Light from above reaches further in than light from below
        const d = Math.hypot(dc, dr < 0 ? dr * 0.85 : dr * 1.2);
        if (d < best && !stone(c + dc, r + dr)) best = d;
      }
    }
    return best;
  };
  for (let y = 0; y < small.height; y++) {
    for (let x = 0; x < small.width; x++) {
      const c = c0 + x - pad;
      const r = r0 + y - pad;
      const d = stone(c, r) ? reach(c, r) : 0.4;
      sg.globalAlpha = 1;
      sg.fillStyle = tone.deep;
      sg.fillRect(x, y, 1, 1);
      sg.globalAlpha = Math.max(0, 1 - d / 3.1) ** 1.15;
      sg.fillStyle = tone.edge;
      sg.fillRect(x, y, 1, 1);
    }
  }
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(small, X - pad * T, Y - pad * T, w + pad * 2 * T, h + pad * 2 * T);

  // 3. Faint stones, only near the surface
  for (let r = r0 - 1; r <= r1 + 1; r++) {
    for (let c = c0 - 1; c <= c1 + 1; c++) {
      if (!stone(c, r)) continue;
      const d = reach(c, r);
      if (d > 3) continue;
      const strength = 1 - d / 3.4;
      if (style === 'rock') {
        // Long, slanting cracks and worn faces
        for (let i = 0; i < 2; i++) {
          if (rand(c, r, 20 + i) > 0.62) continue;
          const x = (c + rand(c, r, 21 + i)) * T;
          const y = (r + rand(c, r, 23 + i)) * T;
          const a = 0.7 + rand(c, r, 25 + i) * 1.1;
          const len = 16 + rand(c, r, 27 + i) * 30;
          const ex = x + Math.cos(a) * len;
          const ey = y + Math.sin(a) * len;
          const face = g.createLinearGradient(x, y, x + 15, y - 7);
          face.addColorStop(0, tone.lipLow);
          face.addColorStop(1, 'rgba(0,0,0,0)');
          g.globalAlpha = 0.34 * strength;
          g.fillStyle = face;
          g.beginPath();
          g.moveTo(x, y);
          g.quadraticCurveTo(x + 6, y + len * 0.4, ex, ey);
          g.lineTo(ex + 15, ey - 16);
          g.lineTo(x + 14, y - 8);
          g.fill();
          g.globalAlpha = 0.5 * strength;
          g.strokeStyle = tone.deep;
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(x, y);
          g.quadraticCurveTo(x + 6, y + len * 0.4, ex, ey);
          g.stroke();
        }
      } else if (r % 2 === 0 || style === 'carved') {
        // Big old blocks of different lengths; their joints are worn almost smooth
        const tall = style === 'carved' ? T : T * 2;
        const shift = Math.floor(rand(0, r, 31) * 3);
        if ((c + shift) % 3 !== 0) continue;
        const x = (c + 0.5 + (rand(c, r, 32) - 0.5) * 0.7) * T;
        const y = r * T;
        g.globalAlpha = (style === 'carved' ? 0.3 : 0.55) * strength;
        g.strokeStyle = tone.deep;
        g.lineWidth = 1.7;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + (rand(c, r, 33) - 0.5) * 7, y + tall / 2, x + (rand(c, r, 34) - 0.5) * 5, y + tall);
        g.moveTo(x - T * 1.4, y + drift(c, r) * 2);
        g.quadraticCurveTo(x, y + drift(c + 0.5, r) * 3, x + T * 1.4, y + drift(c + 1, r) * 2);
        g.stroke();
        g.globalAlpha *= 0.42;
        g.strokeStyle = tone.lip;
        g.lineWidth = 0.9;
        g.beginPath();
        g.moveTo(x + 2, y + 3.4);
        g.lineTo(x + T * 1.1, y + 3.4 + drift(c + 1, r) * 2);
        g.moveTo(x + 1.7, y + 4);
        g.lineTo(x + 1.7, y + tall * 0.6);
        g.stroke();
      }
    }
  }
  // 4. A thin edge of light on the walls that face the open
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (!stone(c, r)) continue;
      for (const side of [-1, 1]) {
        if (stone(c + side, r)) continue;
        const x = side < 0 ? c * T : (c + 1) * T;
        const soft = g.createLinearGradient(x, 0, x - side * 9, 0);
        soft.addColorStop(0, side < 0 ? tone.lip : tone.lipLow);
        soft.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalAlpha = side < 0 ? 0.42 : 0.6;
        g.fillStyle = soft;
        g.fillRect(side < 0 ? x - 5 : x - 9, r * T, 14, T);
      }
    }
  }
  g.restore();

  // 5. The top of the ground, and what hangs under it
  const runs = (r: number, open: (c: number) => boolean): Run[] => {
    const out: Run[] = [];
    for (let c = c0; c <= c1; c++) {
      if (!open(c)) continue;
      // Always the whole run, even past this patch, so that neighbouring patches agree
      let a = c;
      while (a > 0 && open(a - 1)) a--;
      let b = c;
      while (b + 1 < level.cols && open(b + 1)) b++;
      out.push({ a, b, at: r, startOpen: !stone(a - 1, r), endOpen: !stone(b + 1, r) });
      c = b;
    }
    return out;
  };
  for (let r = r0; r <= r1 + 1; r++) {
    for (const run of runs(r, (c) => stone(c, r) && !stone(c, r + 1))) under(g, run, tone, style, !stone(run.a - 1, r) && !stone(run.b + 1, r), stone(Math.floor((run.a + run.b) / 2), r - 1));
  }
  for (let r = r0; r <= r1 + 1; r++) {
    for (const run of runs(r, (c) => stone(c, r) && !stone(c, r - 1))) top(g, run, tone, style, (c) => isWater(level.tiles[run.at - 1]?.[c] ?? 'EMPTY'));
  }
  g.globalAlpha = 1;
}

/** What hangs below: hanging rock, broken masonry or carved brackets */
function under(g: Ctx, run: Run, tone: GroundTone, style: GroundStyle, floating: boolean, thick: boolean): void {
  const x0 = run.a * T;
  const x1 = (run.b + 1) * T;
  const y = (run.at + 1) * T;
  const len = x1 - x0;
  const fade = g.createLinearGradient(0, y - 10, 0, y + 22);
  fade.addColorStop(0, tone.body);
  fade.addColorStop(1, tone.deep);
  g.fillStyle = fade;
  g.globalAlpha = 1;
  if (style === 'carved') {
    // A moulding, and a bracket under each end of a ledge
    g.fillRect(x0 + (run.startOpen ? 3 : 0), y - 2, len - (run.startOpen ? 3 : 0) - (run.endOpen ? 3 : 0), 4.5);
    if (floating && !thick) {
      for (const s of [1, -1]) {
        const ex = s > 0 ? x0 + 4 : x1 - 4;
        const reach = Math.min(30, len * 0.42);
        g.save();
        g.translate(ex, y + 2);
        g.scale(s, 1);
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(1, 9, reach * 0.35, 12, reach * 0.5, 17);
        g.bezierCurveTo(reach * 0.62, 11, reach * 0.8, 5, reach, 0);
        g.fill();
        g.strokeStyle = tone.lip;
        g.lineWidth = 1;
        g.globalAlpha = 0.5;
        g.beginPath();
        g.moveTo(1, 1);
        g.bezierCurveTo(2, 9, reach * 0.35, 11, reach * 0.5, 16);
        g.stroke();
        g.beginPath();
        g.arc(reach * 0.42, 5.4, 3, 0.4, 5.6);
        g.stroke();
        g.restore();
      }
      g.globalAlpha = 1;
      if (len > 100) {
        g.fillStyle = tone.deep;
        g.beginPath();
        const m = (x0 + x1) / 2;
        g.moveTo(m - 9, y + 2);
        g.quadraticCurveTo(m - 2, y + 6, m, y + 15);
        g.quadraticCurveTo(m + 2, y + 6, m + 9, y + 2);
        g.fill();
      }
    }
    return;
  }
  // The underside of a ledge swells towards the middle, like a piece broken from something larger
  g.beginPath();
  g.moveTo(x0, y - 4);
  const steps = Math.max(4, Math.round(len / 11));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + len * t;
    const swell = floating && !thick ? Math.sin(t * Math.PI) ** 0.7 * Math.min(13, len * 0.13) : 1.5;
    const tooth = style === 'rock' ? rand(Math.round(x / 11), run.at, 41) ** 2.4 * 12 : (i % 3 === 0 ? 0 : 3) + rand(Math.round(x / 11), run.at, 42) * 2;
    const edge = (run.startOpen && i === 0) || (run.endOpen && i === steps) ? -3 : 0;
    if (style === 'rock') g.quadraticCurveTo(x - len / steps / 2, y + swell * 0.8, x, y + swell + tooth + edge);
    else {
      g.lineTo(x - len / steps, y + swell + tooth + edge);
      g.lineTo(x, y + swell + tooth + edge);
    }
  }
  g.lineTo(x1, y - 4);
  g.fill();
  // Roots
  if (style === 'rock') {
    g.strokeStyle = tone.growth;
    for (let c = run.a; c <= run.b; c++) {
      if (rand(c, run.at, 51) > 0.38) continue;
      const x = (c + 0.2 + rand(c, run.at, 52) * 0.6) * T;
      const l = 12 + rand(c, run.at, 53) * 24;
      g.globalAlpha = 0.8;
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x + 4, y + l * 0.4, x - 5, y + l * 0.7, x + 1, y + l);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
}

/** The surface: exactly level where feet touch it, uneven below */
function top(g: Ctx, run: Run, tone: GroundTone, style: GroundStyle, wet: (c: number) => boolean): void {
  const x0 = run.a * T - (run.startOpen ? (style === 'carved' ? 4 : 2) : 0);
  const x1 = (run.b + 1) * T + (run.endOpen ? (style === 'carved' ? 4 : 2) : 0);
  const y = run.at * T;
  const lip = g.createLinearGradient(0, y, 0, y + 13);
  lip.addColorStop(0, tone.lip);
  lip.addColorStop(0.35, tone.lipLow);
  lip.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = 1;
  if (style === 'carved') {
    // A cornice: a rounded edge, a groove, and a row of small arches under it
    g.fillStyle = tone.body;
    g.beginPath();
    g.roundRect(x0, y, x1 - x0, 8, [2.5, 2.5, 3, 3]);
    g.fill();
    const face = g.createLinearGradient(0, y, 0, y + 8);
    face.addColorStop(0, tone.lip);
    face.addColorStop(0.55, tone.lipLow);
    face.addColorStop(1, tone.body);
    g.fillStyle = face;
    g.fill();
    g.strokeStyle = tone.deep;
    g.globalAlpha = 0.8;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x0 + 3, y + 8.6);
    g.lineTo(x1 - 3, y + 8.6);
    g.stroke();
    g.globalAlpha = 0.36;
    g.strokeStyle = tone.lip;
    g.lineWidth = 1;
    g.beginPath();
    for (let x = run.a * T + 8; x < (run.b + 1) * T - 4; x += 16) {
      g.moveTo(x - 6, y + 19);
      g.quadraticCurveTo(x - 6, y + 11.5, x, y + 11.5);
      g.quadraticCurveTo(x + 6, y + 11.5, x + 6, y + 19);
    }
    g.stroke();
  } else {
    g.fillStyle = lip;
    g.beginPath();
    g.moveTo(x0, y + 2);
    g.quadraticCurveTo(x0 + 1, y, x0 + 4, y);
    g.lineTo(x1 - 4, y);
    g.quadraticCurveTo(x1 - 1, y, x1, y + 2);
    const n = Math.max(3, Math.round((x1 - x0) / 9));
    for (let i = 0; i <= n; i++) {
      const x = x1 - ((x1 - x0) * i) / n;
      g.lineTo(x, y + 9 + drift(x / 17, run.at) * 3.4);
    }
    g.fill();
  }
  // Light catches the edge here and there, not in one ruled line
  for (let x = x0 + 2; x < x1 - 3; x += 7) {
    const a = 0.42 + drift(x / 38, run.at + 90) * 0.5;
    if (a <= 0.04) continue;
    g.globalAlpha = Math.min(0.9, a);
    g.fillStyle = tone.light;
    g.fillRect(x, y, Math.min(7.4, x1 - 2 - x), 1.5);
  }
  g.globalAlpha = 1;
  if (style === 'carved') return;
  // Tufts of grass, each a small fan of blades
  for (let x = run.a * T + 5; x < (run.b + 1) * T - 4; x += 8) {
    // None of it grows on the bottom of the water, which has plants of its own
    if (wet(Math.floor(x / T))) continue;
    const patch = drift(x / 58, run.at + 60);
    if (patch < (style === 'rock' ? -0.15 : 0.35)) continue;
    const q = rand(Math.round(x), run.at, 61);
    if (q < 0.25) continue;
    const size = (4 + q * 8) * Math.min(1, patch + 0.6);
    const blades = 3 + Math.floor(q * 4);
    for (let i = 0; i < blades; i++) {
      const spread = (i / (blades - 1) - 0.5) * 2;
      const tall = size * (1 - Math.abs(spread) * 0.45);
      const bx = x + (q - 0.5) * 6 + spread * 2;
      const tip = bx + spread * size * 0.62 + drift(x / 30, run.at + 70) * 2;
      g.fillStyle = (i + Math.round(q * 9)) % 3 === 0 ? tone.growthLit : tone.growth;
      g.globalAlpha = 0.9;
      g.beginPath();
      g.moveTo(bx - 1, y + 1.5);
      g.quadraticCurveTo(bx - 0.8 + spread, y - tall * 0.6, tip, y - tall);
      g.quadraticCurveTo(bx + 1 + spread, y - tall * 0.5, bx + 1, y + 1.5);
      g.fill();
    }
  }
  g.globalAlpha = 1;
}

/** One patch is this many blocks across */
const PATCH = 8;
/** Painted patches kept at once. A big screen shows about 24 */
const KEEP = 84;
const MAX_SCALE = 2;

interface Patch {
  /** null where the patch holds no stone at all */
  picture: HTMLCanvasElement | null;
  c: number;
  r: number;
}
let patches = new Map<string, Patch>();
let patchesOf: LevelData | null = null;
let patchScale = 0;
/** How many of them hold a picture */
let pictures = 0;

/** The stone of one area, on both sides of the world */
export interface Stone {
  stone: GroundStyle;
  tones: Record<Reality, GroundTone>;
}

function paintPatch(level: LevelData, pc: number, pr: number, reality: Reality, look: Stone, spare?: HTMLCanvasElement): HTMLCanvasElement | null {
  const c0 = pc * PATCH;
  const r0 = pr * PATCH;
  let empty = true;
  // Edges, roots and grass reach a little past their own block
  for (let r = r0 - 2; empty && r < r0 + PATCH + 1; r++) {
    for (let c = c0 - 1; c < c0 + PATCH + 1; c++) {
      if (isStone(level.tiles[r]?.[c], reality)) {
        empty = false;
        break;
      }
    }
  }
  if (empty) return null;
  const picture = spare ?? document.createElement('canvas');
  picture.width = picture.height = Math.ceil(PATCH * T * patchScale) + 2; // two spare pixels, laid over by the next patch
  const g = picture.getContext('2d')!;
  g.setTransform(patchScale, 0, 0, patchScale, -c0 * T * patchScale, -r0 * T * patchScale);
  paintGround(g, level, c0 - 2, r0 - 2, c0 + PATCH + 1, r0 + PATCH + 1, reality, look.stone, look.tones[reality]);
  return picture;
}

/**
 * Puts the stone of a level on screen. Patches in view are painted when first needed; then one
 * more each frame, nearby or for the other side of the world, so that shifting never has to wait.
 */
export function drawGround(
  ctx: Ctx,
  level: LevelData,
  reality: Reality,
  look: Stone,
  view: { x: number; y: number; w: number; h: number }
): void {
  const m = ctx.getTransform();
  const scale = Math.min(MAX_SCALE, Math.max(0.5, Math.round(Math.hypot(m.a, m.b) * 20) / 20));
  // While shifting, the picture is drawn a little smaller for a moment: larger patches do fine for that
  if (patchesOf !== level || scale > patchScale + 0.001 || scale < patchScale * 0.5) {
    patches = new Map();
    pictures = 0;
    patchesOf = level;
    patchScale = scale;
  }
  const size = PATCH * T;
  const lastC = Math.ceil(level.cols / PATCH) - 1;
  const lastR = Math.ceil(level.rows / PATCH) - 1;
  const a0 = Math.max(0, Math.floor(view.x / size));
  const a1 = Math.min(lastC, Math.floor((view.x + view.w) / size));
  const b0 = Math.max(0, Math.floor(view.y / size));
  const b1 = Math.min(lastR, Math.floor((view.y + view.h) / size));
  // How many patches away from the middle of the picture
  const away = (c: number, r: number): number => Math.max(Math.abs(c - (a0 + a1) / 2), Math.abs(r - (b0 + b1) / 2));
  const paint = (c: number, r: number, side: Reality): Patch => {
    let spare: HTMLCanvasElement | undefined;
    if (pictures >= KEEP) {
      // Give up the one farthest away: the nearest are the next to be seen
      let farthest = '';
      let most = away(c, r);
      for (const [k, q] of patches) {
        const d = q.picture ? away(q.c, q.r) : 0;
        if (d > most) {
          most = d;
          farthest = k;
        }
      }
      if (farthest) {
        spare = patches.get(farthest)!.picture!;
        patches.delete(farthest);
        pictures--;
      }
    }
    const p: Patch = { picture: paintPatch(level, c, r, side, look, spare), c, r };
    if (p.picture) pictures++;
    patches.set(`${side}${c},${r}`, p);
    return p;
  };
  let painted = false;
  for (let r = b0; r <= b1; r++) {
    for (let c = a0; c <= a1; c++) {
      let p = patches.get(`${reality}${c},${r}`);
      if (!p) {
        p = paint(c, r, reality);
        painted = true;
      }
      const { picture } = p;
      if (picture) ctx.drawImage(picture, c * size, r * size, picture.width / patchScale, picture.height / patchScale);
    }
  }
  if (painted) return;
  const other: Reality = reality === 'solar' ? 'eclipse' : 'solar';
  for (const [side, ring] of [[other, 0], [reality, 1], [other, 1]] as const) {
    for (let r = Math.max(0, b0 - ring); r <= Math.min(lastR, b1 + ring); r++) {
      for (let c = Math.max(0, a0 - ring); c <= Math.min(lastC, a1 + ring); c++) {
        if (patches.has(`${side}${c},${r}`)) continue;
        paint(c, r, side);
        // Where there is no stone nothing was painted, so there is time for the next
        if (patches.get(`${side}${c},${r}`)!.picture) return;
      }
    }
  }
}
