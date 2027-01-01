import { TILE_SIZE } from '../engine/constants';
import { ruinsOf, type Ruin } from '../engine/ruins';
import type { LevelData, Reality } from '../engine/types';

/**
 * Ruins that build themselves up again. The whole piece is painted once for each side of the world
 * and then cut into stones that fit together exactly. After that every stone is only a small picture
 * that moves: a finished bridge is a single picture, and nothing is painted again while it builds.
 */

type Ctx = CanvasRenderingContext2D;
const T = TILE_SIZE;
/** Stones are half a block wide */
const S = T / 2;
/** Room beside it, above it for the railing and the posts, and below it for the arch */
const SIDE = 10;
const UP = 26;
const LOW = 46;
const SHARP = 2;
const TAU = Math.PI * 2;
/** How much of the time one stone takes; the rest is the wait for its turn */
const TRAVEL = 0.46;

interface Tone {
  body: string;
  deep: string;
  lip: string;
  light: string;
  joint: string;
  /** What shines in the joints, as r,g,b */
  glow: string;
}
const TONES: Record<Reality, Tone> = {
  solar: { body: '#5A3834', deep: '#26151A', lip: '#C48E68', light: '#FFDCA4', joint: '#1A0D12', glow: '255,196,112' },
  eclipse: { body: '#33457F', deep: '#111A42', lip: '#93AAEA', light: '#E2EEFF', joint: '#0A1030', glow: '120,240,240' },
};

interface Stone {
  /** Middle of the stone in its place, in the world */
  x: number;
  y: number;
  /** Where it lies when the ruin is broken */
  restX: number;
  restY: number;
  turn: number;
  wait: number;
  seed: number;
  w: number;
  h: number;
  /** As part of the whole, and lying about with every edge showing */
  picture: Record<Reality, HTMLCanvasElement>;
  loose: Record<Reality, HTMLCanvasElement>;
  /** Knocked about by somebody running through the rubble */
  hop: number;
  hopSpeed: number;
  roll: number;
  rollSpeed: number;
}
/** Someone the stones answer to */
interface Walker {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
}
interface Built {
  ruin: Ruin;
  x: number;
  y: number;
  w: number;
  h: number;
  whole: Record<Reality, HTMLCanvasElement>;
  /** What is still standing when the rest has fallen */
  stumps: Record<Reality, HTMLCanvasElement>;
  stones: Stone[];
  /** When it was last finished, in game time */
  doneAt: number;
  /** The blocks one walks on, and how brightly each still shines from the last step */
  walk: Array<{ x: number; y: number; warm: number }>;
  lights: Array<{ x: number; y: number }>;
  /** Broken edges that crumble when somebody comes near */
  edges: Array<{ x: number; y: number; side: number }>;
  seenAt: number;
}
const builtOf = new WeakMap<LevelData, Built[]>();

const chance = (a: number, b: number): number => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * SHARP);
  c.height = Math.ceil(h * SHARP);
  const g = c.getContext('2d')!;
  g.scale(SHARP, SHARP);
  return [c, g];
}

const isFlat = (ruin: Ruin): boolean => ruin.r0 === ruin.r1;

/** A light in a little cage of stone on top of a post */
function post(g: Ctx, tone: Tone, x: number, y: number, tall: number): void {
  const side = g.createLinearGradient(x - 4, 0, x + 4, 0);
  side.addColorStop(0, tone.lip);
  side.addColorStop(0.3, tone.body);
  side.addColorStop(1, tone.deep);
  g.fillStyle = side;
  g.beginPath();
  g.moveTo(x - 4.6, y);
  g.lineTo(x - 2.7, y - 4);
  g.lineTo(x - 2.3, y - tall + 8);
  g.lineTo(x + 2.3, y - tall + 8);
  g.lineTo(x + 2.7, y - 4);
  g.lineTo(x + 4.6, y);
  g.fill();
  g.fillRect(x - 3.8, y - tall + 6.4, 7.6, 2.2);
  const halo = g.createRadialGradient(x, y - tall + 3, 0, x, y - tall + 3, 10);
  halo.addColorStop(0, `rgba(${tone.glow},0.55)`);
  halo.addColorStop(1, `rgba(${tone.glow},0)`);
  g.fillStyle = halo;
  g.fillRect(x - 10, y - tall - 7, 20, 20);
  g.fillStyle = tone.light;
  g.beginPath();
  g.ellipse(x, y - tall + 3.2, 2.1, 3, 0, 0, TAU);
  g.fill();
}

/** A line of light in the joints: wide and faint, then thin and bright */
function shine(g: Ctx, tone: Tone, strength: number, path: () => void): void {
  for (const [wide, alpha] of [[5, 0.1], [2.6, 0.18], [0.9, 0.8]]) {
    g.strokeStyle = `rgba(${tone.glow},${alpha * strength})`;
    g.lineWidth = wide;
    g.beginPath();
    path();
    g.stroke();
  }
}

/** The sun or the moon, cut into a round stone */
function emblem(g: Ctx, tone: Tone, x: number, y: number, r: number, sun: boolean): void {
  g.fillStyle = tone.joint;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.strokeStyle = tone.lip;
  g.lineWidth = 0.9;
  g.stroke();
  g.fillStyle = `rgb(${tone.glow})`;
  g.beginPath();
  if (sun) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const d = i % 2 === 0 ? r * 0.74 : r * 0.42;
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
  } else {
    g.arc(x, y, r * 0.66, 0.7, 5.6);
    g.arc(x + r * 0.3, y, r * 0.5, 5.3, 1, true);
  }
  g.fill();
}

/** Paints the finished piece, with SIDE, UP and LOW around the ruin's own blocks */
function paintWhole(ruin: Ruin, reality: Reality): HTMLCanvasElement {
  const tone = TONES[reality];
  const sun = reality === 'solar';
  const [c, g] = canvas((ruin.c1 - ruin.c0 + 1) * T + SIDE * 2, (ruin.r1 - ruin.r0 + 1) * T + UP + LOW);
  g.translate(SIDE - ruin.c0 * T, UP - ruin.r0 * T);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const own = new Set(ruin.cells.map((p) => p.join()));
  const has = (x: number, y: number) => own.has(`${x},${y}`);
  const flat = isFlat(ruin);
  const a = ruin.c0 * T;
  const b = (ruin.c1 + 1) * T;
  const deck = ruin.r0 * T;
  const mid = (a + b) / 2;
  // The arch under a bridge: where it starts to curve, and how wide and high it is inside
  const foot = deck + T + 38;
  const wide = (b - a) / 2 - 8;
  const high = foot - deck - T - 3;

  // Everything that is stone, as one shape
  const mass = new Path2D();
  for (const [x, y] of ruin.cells) mass.rect(x * T - 0.3, y * T, T + 0.6, T + 0.3);
  const brackets: Array<() => void> = [];
  if (flat) {
    mass.moveTo(a, deck + T - 1);
    mass.lineTo(a, foot + 2);
    mass.quadraticCurveTo(a + 1, foot + 7, a + 8, foot);
    mass.ellipse(mid, foot, wide, high, 0, Math.PI, TAU);
    mass.quadraticCurveTo(b - 1, foot + 7, b, foot + 2);
    mass.lineTo(b, deck + T - 1);
    mass.closePath();
  } else {
    // Under a stair every step rests on a curved bracket that leans against the next one
    for (const [x, y] of ruin.cells) {
      for (const side of [-1, 1]) {
        if (has(x + side, y) || !has(x + side, y - 1)) continue;
        const px = (side < 0 ? x : x + 1) * T;
        const py = y * T;
        mass.moveTo(px - side * 0.5, py - 1);
        mass.lineTo(px + side * 50, py - 1);
        mass.quadraticCurveTo(px + side * 12, py + 4, px, py + T - 2);
        mass.closePath();
        brackets.push(() => {
          g.moveTo(px + side * 46, py + 1);
          g.quadraticCurveTo(px + side * 12, py + 4.5, px + side * 0.5, py + T - 3);
        });
      }
    }
  }
  g.save();
  g.clip(mass, 'nonzero');
  for (const [x, y] of flat ? [[ruin.c0, ruin.r0]] : ruin.cells) {
    const face = g.createLinearGradient(0, y * T, 0, y * T + T + (flat ? LOW : 4));
    face.addColorStop(0, has(x, y - 1) ? tone.deep : tone.body);
    face.addColorStop(flat ? 0.55 : 0.8, tone.deep);
    g.fillStyle = face;
    if (flat) g.fillRect(a - 2, deck - 1, b - a + 4, T + LOW);
    else g.fillRect(x * T - 54, y * T - 1, T + 108, T + 2);
  }
  // Old blocks of different lengths, each with its own shade and a worn upper edge
  for (const [x, y] of ruin.cells) {
    for (let row = 0; row < (flat ? 4 : 2); row++) {
      const top = y * T + row * 16;
      const shift = (row % 2) * 11 + chance(x, row + y * 3) * 5;
      g.globalAlpha = 0.05 + chance(x * 3 + row, y + 7) * 0.13;
      g.fillStyle = chance(x + row, y + 17) > 0.5 ? tone.lip : tone.joint;
      g.fillRect(x * T + shift, top, T, 16);
      g.globalAlpha = 0.55;
      g.strokeStyle = tone.joint;
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(x * T + shift, top + 0.5);
      g.lineTo(x * T + shift + (chance(x, row) - 0.5) * 2, top + 16);
      g.moveTo(x * T - 1, top + 16);
      g.lineTo(x * T + T + 1, top + 16);
      g.stroke();
      g.globalAlpha = 0.2;
      g.strokeStyle = tone.lip;
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(x * T + shift + 2, top + 1.5);
      g.lineTo(x * T + shift + T - 5, top + 1.5);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  g.restore();

  if (flat) {
    // The ring of the arch, stone by stone
    const COUNT = 13;
    const thick = 11;
    for (let i = 0; i < COUNT; i++) {
      const key = i === (COUNT - 1) / 2;
      const a0 = Math.PI + (i / COUNT) * Math.PI + 0.012;
      const a1 = Math.PI + ((i + 1) / COUNT) * Math.PI - 0.012;
      const out = thick + (i % 2) * 1.2;
      const stone = new Path2D();
      stone.ellipse(mid, foot, wide, high, 0, a0, a1);
      stone.ellipse(mid, foot, wide + Math.min(7.6, out), high + out, 0, a1, a0, true);
      stone.closePath();
      const m = (a0 + a1) / 2;
      const ox = mid + Math.cos(m) * (wide + 8);
      const oy = foot + Math.sin(m) * (high + out);
      const shade = g.createLinearGradient(ox, oy, mid + Math.cos(m) * wide, foot + Math.sin(m) * high);
      shade.addColorStop(0, tone.lip);
      shade.addColorStop(0.28, tone.body);
      shade.addColorStop(1, tone.deep);
      g.fillStyle = tone.joint;
      g.fill(stone);
      g.globalAlpha = key ? 1 : 0.72 + chance(i, 3) * 0.24;
      g.fillStyle = shade;
      g.fill(stone);
      g.globalAlpha = 1;
      g.strokeStyle = tone.joint;
      g.lineWidth = 1;
      g.stroke(stone);
    }
    const lit = sun ? 0.5 : 1;
    shine(g, tone, lit, () => g.ellipse(mid, foot, wide, high, 0, Math.PI * 1.03, Math.PI * 1.97));
    // Round windows where the arch leaves room, as in old bridges
    for (const side of [-1, 1]) {
      const x = mid + side * (wide - 5.5);
      const y = deck + T - 9;
      g.fillStyle = tone.joint;
      g.beginPath();
      g.arc(x, y, 4.2, 0, TAU);
      g.fill();
      shine(g, tone, lit * 0.8, () => g.arc(x, y, 4.2, 0, TAU));
    }
  } else {
    for (const line of brackets) {
      g.globalAlpha = 0.6;
      g.strokeStyle = tone.lip;
      g.lineWidth = 2.4;
      g.beginPath();
      line();
      g.stroke();
      g.globalAlpha = 1;
      shine(g, tone, sun ? 0.4 : 0.8, line);
    }
  }

  // The railing of a bridge, low and behind whoever walks there
  if (flat) {
    for (let x = a + 12; x < b - 6; x += 8) {
      const body = g.createLinearGradient(x - 2.4, 0, x + 2.4, 0);
      body.addColorStop(0, tone.lip);
      body.addColorStop(0.4, tone.body);
      body.addColorStop(1, tone.deep);
      g.fillStyle = body;
      g.globalAlpha = 0.9;
      g.beginPath();
      g.moveTo(x - 1.2, deck - 12);
      g.bezierCurveTo(x - 1.2, deck - 8, x - 3, deck - 6, x - 2.2, deck);
      g.lineTo(x + 2.2, deck);
      g.bezierCurveTo(x + 3, deck - 6, x + 1.2, deck - 8, x + 1.2, deck - 12);
      g.fill();
    }
    g.globalAlpha = 1;
    const rail = g.createLinearGradient(0, deck - 15, 0, deck - 11);
    rail.addColorStop(0, tone.lip);
    rail.addColorStop(1, tone.deep);
    g.fillStyle = rail;
    g.fillRect(a + 5, deck - 15, b - a - 10, 3.6);
    post(g, tone, a + 5, deck, 23);
    post(g, tone, b - 5, deck, 23);
  }

  // The same cornice as the ledges beside it, so that it belongs to them
  const tops = ruin.cells.filter(([x, y]) => !has(x, y - 1));
  for (const [x, y] of tops) {
    const open = (side: number) => !flat && !has(x + side, y);
    const x0 = x * T - (open(-1) ? 3 : 0.3);
    const x1 = (x + 1) * T + (open(1) ? 3 : 0.3);
    const py = y * T;
    const face = g.createLinearGradient(0, py, 0, py + 8);
    face.addColorStop(0, tone.lip);
    face.addColorStop(0.55, tone.body);
    face.addColorStop(1, tone.deep);
    g.fillStyle = face;
    g.beginPath();
    g.roundRect(x0, py, x1 - x0, 8, [open(-1) ? 2.5 : 0, open(1) ? 2.5 : 0, open(1) ? 3 : 0, open(-1) ? 3 : 0]);
    g.fill();
    g.fillStyle = tone.joint;
    g.globalAlpha = 0.8;
    g.fillRect(x0 + (open(-1) ? 2 : 0), py + 8, x1 - x0 - (open(-1) ? 2 : 0) - (open(1) ? 2 : 0), 1.2);
    g.globalAlpha = 0.85;
    g.fillStyle = tone.light;
    g.fillRect(x0 + (open(-1) ? 2 : 0), py, x1 - x0 - (open(-1) ? 2 : 0) - (open(1) ? 2 : 0), 1.4);
    g.globalAlpha = 1;
    if (flat) continue;
    shine(g, tone, sun ? 0.35 : 0.75, () => {
      g.moveTo(x0 + (open(-1) ? 5 : 0), py + 12.4);
      g.lineTo(x1 - (open(1) ? 5 : 0), py + 12.4);
    });
    // A small light at the outer edge of every step shows the way up
    for (const side of [-1, 1]) if (open(side) && has(x + side, y + 1)) post(g, tone, side < 0 ? x * T + 5 : (x + 1) * T - 5, py, 19);
  }
  if (flat) emblem(g, tone, mid, deck + 20.5, 8, sun);
  return c;
}

/** The broken ends that never fell, still holding on to the stone beside them */
function paintStumps(level: LevelData, ruin: Ruin, whole: HTMLCanvasElement, reality: Reality): HTMLCanvasElement {
  const tone = TONES[reality];
  const [c, g] = canvas(whole.width / SHARP, whole.height / SHARP);
  g.translate(SIDE - ruin.c0 * T, UP - ruin.r0 * T);
  const flat = isFlat(ruin);
  for (const [x, y] of ruin.cells) {
    for (const side of [-1, 1]) {
      if (level.tiles[y]?.[x + side] !== 'UNIVERSAL_SOLID') continue;
      const wall = (side < 0 ? x : x + 1) * T;
      const top = y * T;
      // It slopes down from the edge at once: nobody should think of standing on it
      const jag: Array<[number, number]> = [[2, 0], [7, 4], [15, 10], [14, 16], [22, 21], [20, 30]];
      if (flat) jag.push([13, 36], [12, 46], [8, 51], [7, 62], [3, 68], [2, 78]);
      else jag.push([17, 34]);
      const line = jag.map(([dx, dy], i): [number, number] => [wall - side * (dx + (chance(x * 5 + i, side + 3) - 0.5) * 3), top + dy]);
      const shape = new Path2D();
      shape.moveTo(wall, top);
      line.forEach((p) => shape.lineTo(...p));
      shape.lineTo(wall, top + (flat ? 80 : 34));
      shape.closePath();
      g.save();
      g.clip(shape);
      g.drawImage(whole, ruin.c0 * T - SIDE, ruin.r0 * T - UP, whole.width / SHARP, whole.height / SHARP);
      // The fresh break is paler than the old face
      g.globalCompositeOperation = 'source-atop';
      g.beginPath();
      line.forEach((p) => g.lineTo(...p));
      g.strokeStyle = tone.joint;
      g.globalAlpha = 0.55;
      g.lineWidth = 7;
      g.stroke();
      g.strokeStyle = tone.lip;
      g.globalAlpha = 0.85;
      g.lineWidth = 2.2;
      g.stroke();
      g.restore();
    }
  }
  return c;
}

/** Where a stone that falls from here comes to lie */
function floorBelow(level: LevelData, x: number, row: number): number | null {
  const c = Math.max(0, Math.min(level.cols - 1, Math.floor(x / T)));
  for (let r = row + 1; r < level.rows; r++) if (level.tiles[r][c] === 'UNIVERSAL_SOLID') return r * T;
  return null;
}

function build(level: LevelData, ruin: Ruin): Built {
  const whole = { solar: paintWhole(ruin, 'solar'), eclipse: paintWhole(ruin, 'eclipse') };
  const stumps = { solar: paintStumps(level, ruin, whole.solar, 'solar'), eclipse: paintStumps(level, ruin, whole.eclipse, 'eclipse') };
  const left = ruin.c0 * T - SIDE;
  const up = ruin.r0 * T - UP;
  const own = new Set(ruin.cells.map((p) => p.join()));
  const inside = (i: number, j: number) => own.has(`${Math.floor(i / 2)},${Math.floor(j / 2)}`);
  // It grows from the stone that is still standing
  const far = new Map<string, number>();
  let edge = ruin.cells.filter(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => level.tiles[y + b]?.[x + a] === 'UNIVERSAL_SOLID'));
  if (edge.length === 0) edge = [ruin.cells[0]];
  for (let d = 0; edge.length > 0; d++) {
    const next: Array<[number, number]> = [];
    for (const [x, y] of edge) {
      if (far.has(`${x},${y}`)) continue;
      far.set(`${x},${y}`, d);
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (own.has(`${a},${b}`)) next.push([a, b]);
    }
    edge = next;
  }
  const most = Math.max(1, ...far.values());
  // Corners that four stones share are a little off, so no two stones are the same
  const corner = (i: number, j: number): [number, number] => {
    const all = inside(i, j) && inside(i - 1, j) && inside(i, j - 1) && inside(i - 1, j - 1);
    return [i * S + (all ? (chance(i, j) - 0.5) * 8 : 0), j * S + (all ? (chance(j, i + 9) - 0.5) * 8 : 0)];
  };
  const stones: Stone[] = [];
  const flat = isFlat(ruin);
  /** Whether anything is painted in this part, so that no empty stones are made */
  const ink = whole.solar.getContext('2d')!.getImageData(0, 0, whole.solar.width, whole.solar.height);
  const painted = (x0: number, y0: number, x1: number, y1: number): boolean => {
    for (let y = Math.max(0, Math.round((y0 - up) * SHARP)); y < Math.min(ink.height, (y1 - up) * SHARP); y += 3)
      for (let x = Math.max(0, Math.round((x0 - left) * SHARP)); x < Math.min(ink.width, (x1 - left) * SHARP); x += 3) if (ink.data[(y * ink.width + x) * 4 + 3] > 120) return true;
    return false;
  };
  /** One stone with these corners. `turnIn` is its place in the order, from 0 to 1 */
  const add = (corners: Array<[number, number]>, turnIn: number, i: number, j: number): void => {
    const xs = corners.map((p) => p[0]);
    const ys = corners.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    if (!painted(x0, y0, x1, y1)) return;
    const x = (x0 + x1) / 2;
    const y = (y0 + y1) / 2;
    const w = x1 - x0 + 4;
    const h = y1 - y0 + 4;
    const cut = (reality: Reality, loose: boolean): HTMLCanvasElement => {
      const tone = TONES[reality];
      const [pic, g] = canvas(w, h);
      g.translate(w / 2 - x, h / 2 - y);
      const shape = new Path2D();
      corners.forEach((p) => shape.lineTo(...p));
      shape.closePath();
      g.save();
      g.clip(shape);
      g.drawImage(whole[reality], left, up, whole[reality].width / SHARP, whole[reality].height / SHARP);
      if (loose) {
        // On its own a stone shows its edges: light above and to the left, dark below
        g.globalCompositeOperation = 'source-atop';
        const fall = g.createLinearGradient(x0, y0, x1, y1);
        fall.addColorStop(0, tone.lip);
        fall.addColorStop(0.4, tone.body);
        fall.addColorStop(1, tone.deep);
        g.globalAlpha = 0.62;
        g.fillStyle = fall;
        g.fillRect(x0, y0, w, h);
        g.globalAlpha = 1;
        g.strokeStyle = tone.joint;
        g.lineWidth = 2.4;
        g.stroke(shape);
        g.strokeStyle = tone.lip;
        // Worn, so the light breaks off along the edge
        g.globalAlpha = 0.6;
        g.lineWidth = 1.5;
        g.setLineDash([5 + chance(i, j) * 7, 2, 3, 3 + chance(j, i) * 5]);
        g.beginPath();
        g.moveTo(corners[0][0] + 1, corners[0][1] + 1.6);
        g.lineTo(corners[1][0] - 1, corners[1][1] + 1.6);
        g.stroke();
        g.setLineDash([]);
      }
      g.restore();
      return pic;
    };
    const seed = chance(i * 3 + 1, j * 7 + 2);
    const restX = x + (chance(i, j + 31) - 0.5) * 48;
    const floor = floorBelow(level, restX, ruin.r1);
    stones.push({
      x,
      y,
      restX,
      // With nothing below, the stones hang in the air where the sky let go of them
      restY: floor === null ? y + T * (4 + seed * 4) : floor - 4 - chance(i, j + 47) ** 2 * 11,
      turn: (chance(i, j + 53) - 0.5) * 5,
      wait: (Math.min(1, turnIn) * 0.86 + seed * 0.14) * (1 - TRAVEL),
      seed,
      w,
      h,
      picture: { solar: cut('solar', false), eclipse: cut('eclipse', false) },
      loose: { solar: cut('solar', true), eclipse: cut('eclipse', true) },
      hop: 0,
      hopSpeed: 0,
      roll: 0,
      rollSpeed: 0,
    });
  };
  for (const [cx, cy] of ruin.cells) {
    const d = (far.get(`${cx},${cy}`) ?? 0) / most;
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => [cx * 2 + a, cy * 2 + b])) {
      // First the arch from both sides, then the blocks on it, and the railing last
      add([corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)], flat ? 0.22 + d * 0.48 : d * 0.9, i, j);
      if (!inside(i, j + 1)) add([[i * S, (j + 1) * S], [(i + 1) * S, (j + 1) * S], [(i + 1) * S, (j + 1) * S + LOW], [i * S, (j + 1) * S + LOW]], flat ? d * 0.5 : d * 0.9, i, j + 400);
      if (!inside(i, j - 1)) add([[i * S, j * S - UP], [(i + 1) * S, j * S - UP], [(i + 1) * S, j * S], [i * S, j * S]], flat ? 0.74 + d * 0.26 : d * 0.9 + 0.1, i, j + 800);
    }
  }
  const walk: Built['walk'] = [];
  const lights: Built['lights'] = [];
  const edges: Built['edges'] = [];
  for (const [x, y] of ruin.cells) {
    const top = !own.has(`${x},${y - 1}`);
    if (top) walk.push({ x: (x + 0.5) * T, y: y * T, warm: 0 });
    for (const side of [-1, 1]) {
      if (level.tiles[y]?.[x + side] === 'UNIVERSAL_SOLID') edges.push({ x: (side < 0 ? x : x + 1) * T, y: y * T, side });
      if (!flat && top && !own.has(`${x + side},${y}`) && own.has(`${x + side},${y + 1}`)) lights.push({ x: side < 0 ? x * T + 5 : (x + 1) * T - 5, y: y * T - 16 });
    }
  }
  if (flat) lights.push({ x: ruin.c0 * T + 5, y: ruin.r0 * T - 20 }, { x: (ruin.c1 + 1) * T - 5, y: ruin.r0 * T - 20 });
  return {
    walk,
    lights,
    edges,
    seenAt: 0,
    ruin,
    x: left,
    y: up,
    w: whole.solar.width / SHARP,
    h: whole.solar.height / SHARP,
    whole,
    stumps,
    stones,
    doneAt: -99,
  };
}

let spark: HTMLCanvasElement | null = null;
function glow(): HTMLCanvasElement {
  if (spark) return spark;
  spark = document.createElement('canvas');
  spark.width = spark.height = 48;
  const g = spark.getContext('2d')!;
  const round = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  round.addColorStop(0, 'rgba(190,255,252,0.9)');
  round.addColorStop(0.35, 'rgba(96,220,236,0.34)');
  round.addColorStop(1, 'rgba(96,220,236,0)');
  g.fillStyle = round;
  g.fillRect(0, 0, 48, 48);
  return spark;
}

/** How close somebody is to this point: 1 at it, 0 from `reach` away */
const nearness = (people: Walker[], x: number, y: number, reach: number): number => {
  let most = 0;
  for (const p of people) most = Math.max(most, 1 - Math.hypot(p.x + p.w / 2 - x, p.y + p.h / 2 - y) / reach);
  return most;
};

/** Steps leave light in the stone, and whoever runs through the rubble kicks it about */
function answer(b: Built, people: Walker[], time: number, whole: boolean, rubble: boolean): void {
  const dt = Math.max(0, Math.min(0.04, time - b.seenAt));
  b.seenAt = time;
  for (const w of b.walk) {
    w.warm = Math.max(0, w.warm - dt * 1.3);
    if (whole && people.some((p) => Math.abs(p.x + p.w / 2 - w.x) < T * 0.6 && Math.abs(p.y + p.h - w.y) < 4)) w.warm = Math.min(1, w.warm + dt * 9);
  }
  if (!rubble) return;
  for (const s of b.stones) {
    for (const p of people) {
      if (s.hop < 0 || Math.abs(p.vx) < 60 || Math.abs(p.x + p.w / 2 - s.restX) > 16 || Math.abs(p.y + p.h - s.restY) > 20) continue;
      s.hopSpeed = -(50 + chance(s.seed * 99, Math.floor(time * 3)) * 130);
      s.rollSpeed = Math.sign(p.vx) * (1.5 + s.seed * 5);
    }
    if (s.hopSpeed === 0 && s.hop === 0) continue;
    s.hopSpeed += 900 * dt;
    s.hop += s.hopSpeed * dt;
    s.roll += s.rollSpeed * dt;
    if (s.hop >= 0) {
      s.hop = 0;
      s.hopSpeed = s.hopSpeed > 110 ? s.hopSpeed * -0.35 : 0;
    }
  }
}

/** `done` is how far the ruins have come, from 0 to 1 */
export function drawRuins(
  ctx: Ctx,
  level: LevelData,
  reality: Reality,
  done: number,
  time: number,
  effects: number,
  view: { x: number; y: number; w: number; h: number },
  people: Walker[] = []
): void {
  const ruins = ruinsOf(level);
  if (ruins.length === 0) return;
  let all = builtOf.get(level);
  if (!all) builtOf.set(level, (all = ruins.map((r) => build(level, r))));
  for (const b of all) {
    if (done < 1) b.doneAt = -99;
    else if (b.doneAt < 0 || b.doneAt > time) b.doneAt = time;
    // Stones may lie far below the place they belong to
    if (b.x > view.x + view.w + 60 || b.x + b.w < view.x - 60 || b.y > view.y + view.h + 60) continue;
    answer(b, people, time, done >= 1, done === 0);
    ctx.save();
    if (done >= 1) {
      const warm = Math.max(...b.walk.map((w) => w.warm));
      if (effects > 0 && isFlat(b.ruin)) {
        // The moon in the keystone breathes
        ctx.globalAlpha = 0.34 + 0.1 * Math.sin(time * 1.7) + warm * 0.5;
        const size = 88 + warm * 44;
        ctx.drawImage(glow(), b.x + b.w / 2 - size / 2, b.y + UP + 21 - size * 0.37, size, size * 0.75);
        ctx.globalAlpha = 1;
      }
      ctx.drawImage(b.whole[reality], b.x, b.y, b.w, b.h);
      // The light of the last stone runs through all of it and fades
      const since = time - b.doneAt;
      if (since < 0.7 && effects > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (1 - since / 0.7) ** 2 * 0.9;
        ctx.drawImage(b.whole[reality], b.x, b.y, b.w, b.h);
      }
      if (effects > 0) {
        ctx.globalCompositeOperation = 'lighter';
        // The block under each step lights up and cools again
        for (const w of b.walk) {
          if (w.warm < 0.02) continue;
          ctx.globalAlpha = w.warm * 0.75;
          ctx.drawImage(glow(), w.x - 30, w.y - 7, 60, 30);
          for (let i = 0; i < 2; i++) {
            const life = (time * (0.9 + chance(w.x, i) * 0.5) + chance(w.x, i + 5)) % 1;
            ctx.globalAlpha = w.warm * (1 - life) * 0.8;
            ctx.drawImage(glow(), w.x + (chance(w.x, i + 9) - 0.5) * 26 - 3, w.y - life * 26 - 3, 6, 6);
          }
        }
        for (const l of b.lights) {
          const near = nearness(people, l.x, l.y, 110);
          if (near <= 0) continue;
          const size = 26 + near * 44;
          ctx.globalAlpha = Math.min(1, near * 1.3) * (0.9 + 0.1 * Math.sin(time * 11 + l.x));
          ctx.drawImage(glow(), l.x - size / 2, l.y - size / 2, size, size);
        }
      }
      ctx.restore();
      continue;
    }
    if (reality === 'solar' && done === 0) {
      // A trace in the air of what once stood here, and dust that keeps its shape
      ctx.globalAlpha = 0.15 + 0.04 * Math.sin(time * 1.4);
      ctx.drawImage(b.whole.solar, b.x, b.y, b.w, b.h);
      if (effects > 0) {
        ctx.fillStyle = '#FFE2B0';
        for (let i = 0; i < b.ruin.cells.length * 3; i++) {
          const life = (time * (0.16 + chance(i, 71) * 0.14) + chance(i, 72)) % 1;
          const [cx, cy] = b.ruin.cells[i % b.ruin.cells.length];
          ctx.globalAlpha = Math.sin(life * Math.PI) * 0.6;
          const size = 1 + chance(i, 73) * 1.3;
          ctx.fillRect((cx + chance(i, 74)) * T + Math.sin(time + i) * 3, (cy + chance(i, 75)) * T - life * 16, size, size);
        }
      }
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(b.stumps[reality], b.x, b.y, b.w, b.h);
    if (effects > 0) {
      // Pebbles come loose at the edge under somebody's feet
      ctx.fillStyle = TONES[reality].lip;
      for (const e of b.edges) {
        const near = nearness(people, e.x, e.y, 72);
        if (near <= 0) continue;
        for (let i = 0; i < 7; i++) {
          const life = (time * (0.7 + chance(i, 81) * 0.5) + chance(i, 82)) % 1;
          const size = 1.2 + chance(i, 83) * 2;
          ctx.globalAlpha = Math.min(1, near * 2) * (1 - life) * 0.9;
          ctx.fillRect(e.x - e.side * (3 + chance(i, 84) * 15 + life * 5), e.y + 8 + chance(i, 85) * 16 + life * life * 130, size, size);
        }
      }
      ctx.globalAlpha = 1;
    }
    for (const s of b.stones) {
      const t = Math.max(0, Math.min(1, (done - s.wait) / TRAVEL));
      // Quick off the ground and gentle into place; the other way round it falls like a stone
      const up = 1 - (1 - t) * (1 - t);
      const over = t * t * (3 - 2 * t);
      const air = Math.sin(t * Math.PI);
      const x = s.restX + (s.x - s.restX) * over + Math.sin(t * 5 + s.seed * 9) * air * 12;
      const y = s.restY + (s.y - s.restY) * up + s.hop * (1 - over);
      if (y < view.y - 50 || y > view.y + view.h + 50 || x < view.x - 50 || x > view.x + view.w + 50) continue;
      if (air > 0.02 && effects > 0 && reality === 'eclipse') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = air * 0.5;
        ctx.drawImage(glow(), x - 22, y - 22, 44, 44);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }
      const turn = (s.turn + s.roll) * (1 - over);
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      ctx.save();
      ctx.transform(cos, sin, -sin, cos, x, y);
      const picture = (t < 0.6 ? s.loose : s.picture)[reality];
      ctx.drawImage(picture, -s.w / 2, -s.h / 2, s.w, s.h);
      // It flashes as it meets its neighbour
      const snap = 1 - Math.abs(t - 0.96) / 0.14;
      if (snap > 0 && t < 1 && effects > 0 && reality === 'eclipse') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = snap * 0.85;
        ctx.drawImage(picture, -s.w / 2, -s.h / 2, s.w, s.h);
      }
      ctx.restore();
    }
    ctx.restore();
  }
}
