import { TILE_SIZE } from '../engine/constants';
import { riversOf, type River } from '../engine/river';
import type { LevelData, Reality } from '../engine/types';

/**
 * Rivers. What makes it a river and not a pond with moving water: it falls in from the rock above,
 * runs downhill over steps in its bed, breaks white over them, carries leaves along and leaves
 * through an arch under the bank. In the Moon all of it stands frozen in the middle of its run.
 *
 * Like a pond it has a layer behind the characters and a thin one in front of them, and the ice is
 * painted once.
 */

type Ctx = CanvasRenderingContext2D;
type View = { x: number; y: number; w: number; h: number };
interface Swimmer {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
}
const T = TILE_SIZE;
const TAU = Math.PI * 2;
/** Distance between two points of the surface */
const STEP = 4;
const FALL_W = 84;
/** The opening of the tunnel it leaves by, measured from the face of the bank into the rock */
const OPEN_L = 0;
const OPEN_R = 50;

interface Course {
  river: River;
  x: number;
  w: number;
  y0: number;
  y1: number;
  flow: -1 | 1;
  /** Resting height of the surface, how steep and how white the water is, every STEP pixels */
  line: Float32Array;
  white: Float32Array;
  /** Where the bed drops, measured from the left, and the heights above and below */
  steps: Array<{ at: number; high: number; low: number }>;
  fall: { x: number; top: number; bottom: number } | null;
  stones: Array<{ body: Path2D; light: Path2D }>;
  mouth: Mouth;
  /** Surface of this frame, shared by both layers */
  top?: Float32Array;
  /** Whoever is in the water now: it breaks white around them. Distance from the left, and how strongly */
  wakes?: Array<{ at: number; force: number }>;
  ice?: { picture: HTMLCanvasElement; x: number; y: number; w: number; h: number };
}
/** The arch in the bank: highest point of the opening, where its sides become straight, water and bed */
interface Mouth {
  crown: number;
  spring: number;
  water: number;
  bed: number;
  art: Partial<Record<Reality, { back: HTMLCanvasElement; front: HTMLCanvasElement }>>;
}
const courses = new WeakMap<LevelData, Course[]>();

const chance = (a: number, b = 0): number => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
const smooth = (t: number): number => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};

function chart(level: LevelData, river: River): Course {
  const x = river.c0 * T;
  const w = river.cols * T;
  const { flow } = river;
  const steps: Course['steps'] = [];
  for (let k = 1; k < river.cols; k++) {
    if (river.tops[k] === river.tops[k - 1]) continue;
    const [a, b] = [river.tops[k - 1] * T, river.tops[k] * T];
    steps.push({ at: k * T, high: Math.min(a, b), low: Math.max(a, b) });
  }
  const n = Math.floor(w / STEP) + 1;
  const line = new Float32Array(n);
  const white = new Float32Array(n);
  const upper = river.tops[flow > 0 ? 0 : river.cols - 1] * T;
  for (let i = 0; i < n; i++) {
    const px = i * STEP;
    let y = upper;
    let foam = 0;
    for (const s of steps) {
      const past = (px - s.at) * flow;
      y += (s.low - s.high) * smooth((past + 12) / 44);
      if (past > -34) foam = Math.max(foam, smooth((past + 34) / 50) * Math.exp(-Math.max(0, past - 30) / 46));
    }
    line[i] = y;
    white[i] = foam;
  }
  const fall = river.spring === null ? null : { x: flow > 0 ? x + 8 : x + w - 8 - FALL_W, top: river.spring * T, bottom: upper };
  if (fall) {
    for (let i = 0; i < n; i++) {
      const away = Math.max(0, fall.x - x - i * STEP, x + i * STEP - fall.x - FALL_W);
      white[i] = Math.max(white[i], Math.exp(-away / 40));
    }
  }
  const last = flow > 0 ? river.cols - 1 : 0;
  const beyond = flow > 0 ? river.c0 + river.cols : river.c0 - 1;
  let bank = river.tops[last];
  while (bank > 0 && level.tiles[bank - 1]?.[beyond] === 'UNIVERSAL_SOLID') bank--;
  // The whole arch lies in the rock. Where the bank is no higher than the water, that is below the water
  const water = river.tops[last] * T;
  const bed = river.ends[last] * T;
  const crown = Math.max(water - 30, bank * T + 26);
  const mouth: Mouth = { crown, spring: crown + Math.min(40, (bed - crown) * 0.45), water, bed, art: {} };
  const course: Course = {
    mouth,
    river, x, w, flow, line, white, steps, fall,
    y0: Math.min(...river.tops) * T,
    y1: Math.max(...river.ends) * T,
    stones: [],
  };
  // Broken rock on the bed, in groups and never two alike; the biggest lie below the steps
  const places = [...steps.map((s) => s.at + flow * 30), ...steps.map((s) => s.at - flow * 92), w * 0.1];
  places.forEach((d, i) => {
    for (let j = 0; j < 3; j++) {
      const mid = d + (j - 1) * (30 + chance(i, j + 40) * 16);
      const k = Math.max(0, Math.min(river.cols - 1, Math.floor(mid / T)));
      const bed = river.ends[k] * T + 3;
      const tall = (bed - river.tops[k] * T) * (i < steps.length ? 0.42 : 0.26) * (j === 1 ? 1 : 0.62) * (0.8 + chance(i, j + 50) * 0.4);
      const wide = 17 + tall * 0.34 + chance(i, j + 60) * 10;
      const lean = (chance(i, j + 70) - 0.5) * wide * 0.7;
      const px = x + mid;
      const top = bed - tall;
      const corner = [
        [px - wide, bed],
        [px - wide * 0.84, bed - tall * (0.42 + chance(i, j + 80) * 0.2)],
        [px - wide * 0.36 + lean, top + tall * 0.07],
        [px + wide * 0.2 + lean, top],
        [px + wide * 0.72 + lean * 0.4, bed - tall * (0.5 + chance(i, j + 90) * 0.24)],
        [px + wide, bed],
      ];
      const body = new Path2D();
      corner.forEach(([cx, cy]) => body.lineTo(cx, cy));
      body.closePath();
      // The side that faces up catches the light
      const light = new Path2D();
      light.moveTo(corner[1][0], corner[1][1]);
      light.lineTo(corner[2][0], corner[2][1]);
      light.lineTo(corner[3][0], corner[3][1]);
      light.lineTo(corner[4][0], corner[4][1]);
      light.lineTo(px + wide * 0.16 + lean * 0.6, top + tall * 0.3);
      light.lineTo(px - wide * 0.4 + lean * 0.6, top + tall * 0.36);
      light.closePath();
      course.stones.push({ body, light });
    }
  });
  return course;
}

const coursesOf = (level: LevelData): Course[] => {
  let all = courses.get(level);
  if (!all) courses.set(level, (all = riversOf(level).map((river) => chart(level, river))));
  return all;
};
const seen = (c: Course, v: View): boolean =>
  c.x < v.x + v.w + 90 && c.x + c.w > v.x - 90 && (c.fall?.top ?? c.y0) < v.y + v.h + 60 && c.y1 > v.y - 60;

/** Height of the moving surface at a distance from the left side */
function surface(c: Course, px: number): number {
  const line = c.top ?? c.line;
  const i = Math.max(0, Math.min(line.length - 1.001, px / STEP));
  const k = Math.floor(i);
  return line[k] + (line[k + 1] - line[k]) * (i - k);
}

function move(c: Course, time: number, swimmers: Swimmer[]): void {
  c.top ??= new Float32Array(c.line.length);
  c.wakes = swimmers
    .map((s) => ({ s, at: s.x + s.w / 2 - c.x }))
    .filter(({ s, at }) => at > 0 && at < c.w && s.y < restAt(c, at) + 20 && s.y + s.h > restAt(c, at) + 2)
    // Strongest for someone who stands against the current
    .map(({ s, at }) => ({ at, force: Math.min(1, 0.45 + Math.abs(s.vx - c.flow * 150) / 420) }));
  for (let i = 0; i < c.line.length; i++) {
    const px = i * STEP;
    const d = c.flow > 0 ? px : c.w - px;
    const rough = c.white[i];
    let v =
      Math.sin(d * 0.05 - time * 8.5) * 1.7 + Math.sin(d * 0.019 - time * 3.4) * 1.5 + Math.sin(d * 0.12 - time * 13) * (0.7 + rough * 1.6) +
      rough * Math.sin(time * 15 + d * 0.27) * 1.9;
    for (const s of swimmers) {
      const from = c.x + px - s.x - s.w / 2;
      if (Math.abs(from) < 70 && s.y < c.line[i] + 24 && s.y + s.h > c.line[i] - 8)
        v += Math.sin(time * 13 - Math.abs(from) * 0.24) * 2.4 * Math.exp((-from * from) / 1500) - 3 * Math.exp((-from * from) / 240);
    }
    c.top[i] = c.line[i] + 3 + v;
  }
}

/** The outline of the water: the surface, and the steps of the bed below */
function outline(ctx: Ctx, c: Course, raise = 0): void {
  const top = c.top!;
  ctx.beginPath();
  ctx.moveTo(c.x, top[0] - raise);
  for (let i = 1; i < top.length; i++) ctx.lineTo(c.x + i * STEP, top[i] - raise);
  for (let k = c.river.cols - 1; k >= 0; k--) {
    ctx.lineTo(c.x + (k + 1) * T, c.river.ends[k] * T);
    ctx.lineTo(c.x + k * T, c.river.ends[k] * T);
  }
  ctx.closePath();
}

/** A band that follows the surface between two depths */
function band(ctx: Ctx, c: Course, from: number, to: number): void {
  const top = c.top!;
  ctx.beginPath();
  for (let i = 0; i < top.length; i++) ctx.lineTo(c.x + i * STEP, top[i] + from);
  for (let i = top.length - 1; i >= 0; i--) ctx.lineTo(c.x + i * STEP, top[i] + to);
  ctx.closePath();
}

const bodies = new WeakMap<Course, [CanvasGradient, CanvasGradient]>();
function body(ctx: Ctx, c: Course): [CanvasGradient, CanvasGradient] {
  let pair = bodies.get(c);
  if (!pair) {
    const make = (front: boolean) => {
      const g = ctx.createLinearGradient(0, c.y0, 0, c.y1);
      g.addColorStop(0, `rgba(46,132,132,${front ? 0.2 : 0.66})`);
      g.addColorStop(0.45, `rgba(20,86,104,${front ? 0.28 : 0.8})`);
      g.addColorStop(1, `rgba(7,34,56,${front ? 0.36 : 0.94})`);
      return g;
    };
    pair = [make(false), make(true)];
    bodies.set(c, pair);
  }
  return pair;
}

let puff: HTMLCanvasElement | null = null;
/** One soft ball of mist */
function mist(): HTMLCanvasElement {
  if (puff) return puff;
  puff = document.createElement('canvas');
  puff.width = puff.height = 64;
  const g = puff.getContext('2d')!;
  const round = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  round.addColorStop(0, 'rgba(226,250,244,0.5)');
  round.addColorStop(0.5, 'rgba(206,242,236,0.18)');
  round.addColorStop(1, 'rgba(206,242,236,0)');
  g.fillStyle = round;
  g.fillRect(0, 0, 64, 64);
  return puff;
}

const SHEET_H = 256;
const SHEET_W = 512;
/** Picture points per pixel, the same for the sheets and the canvas they are bent on */
const FINE = 1.5;
type Sheet = { picture: HTMLCanvasElement; w: number; h: number };
/** Paints soft strokes that wrap around both ends, so the sheet can slide past forever */
function paintSheet(w: number, h: number, upright: boolean, count: number, stroke: (i: number) => { at: number; across: number; long: number; thick: number; tone: string; alpha: number; firm?: boolean }): Sheet {
  const scale = FINE;
  const picture = document.createElement('canvas');
  picture.width = w * scale;
  picture.height = h * scale;
  const g = picture.getContext('2d')!;
  const around = upright ? h : w;
  for (let i = 0; i < count; i++) {
    const s = stroke(i);
    const soft = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    soft.addColorStop(0, `rgba(${s.tone},${s.alpha})`);
    soft.addColorStop(s.firm ? 0.72 : 0.5, `rgba(${s.tone},${s.alpha * (s.firm ? 0.85 : 0.55)})`);
    soft.addColorStop(1, `rgba(${s.tone},0)`);
    g.fillStyle = soft;
    for (const turn of [-around, 0, around]) {
      const at = s.at + turn;
      if (at + s.long < 0 || at - s.long > around) continue;
      g.setTransform(scale * (upright ? s.thick : s.long), 0, 0, scale * (upright ? s.long : s.thick), scale * (upright ? s.across : at), scale * (upright ? at : s.across));
      g.fillRect(-1, -1, 2, 2);
    }
  }
  return { picture, w, h };
}
let sheets: { deep: Sheet; quick: Sheet; foam: Sheet; fall: Sheet } | null = null;
function painted(): NonNullable<typeof sheets> {
  sheets ??= {
    // Slow bodies of lighter and darker water
    deep: paintSheet(SHEET_W, 64, false, 74, (i) => ({
      at: chance(i, 1) * SHEET_W, across: chance(i, 2) * 64, long: 60 + chance(i, 3) * 130, thick: 3 + chance(i, 4) * 8,
      tone: i % 3 === 0 ? '4,42,60' : '118,206,192', alpha: i % 3 === 0 ? 0.3 : 0.07 + chance(i, 5) * 0.14,
    })),
    // Bright threads just under the surface
    quick: paintSheet(SHEET_W, 24, false, 26, (i) => {
      const down = chance(i, 12) ** 1.5;
      return { at: chance(i, 11) * SHEET_W, across: 3 + down * 17, long: 40 + chance(i, 13) * 100, thick: 1.3 + chance(i, 14) * 1.7, tone: '214,252,240', alpha: (0.26 + chance(i, 15) * 0.4) * (1 - down * 0.6) };
    }),
    // Foam: dense on top, torn below
    foam: paintSheet(256, 30, false, 420, (i) => {
      const down = chance(i, 21) ** 2.2;
      const r = 1.6 + chance(i, 22) * 4.6 * (1 - down * 0.6);
      return { at: chance(i, 23) * 256, across: 5 + down * 23, long: r * 1.35, thick: r, tone: '246,255,252', alpha: 0.7 * (1 - down * 0.72), firm: true };
    }),
    fall: paintSheet(FALL_W, SHEET_H, true, 90, (i) => ({
      at: chance(i, 31) * SHEET_H, across: chance(i, 32) * FALL_W, long: 40 + chance(i, 33) * 90, thick: 1.2 + chance(i, 34) ** 2 * 7,
      tone: i % 4 === 0 ? '8,52,70' : i % 4 === 1 ? '240,255,250' : '150,222,210', alpha: 0.2 + chance(i, 35) * 0.4,
    })),
  };
  return sheets;
}

/** One for the layer behind the characters and one for the layer in front: reusing one makes the browser copy it */
const benches: HTMLCanvasElement[] = [];
type Place = (px: number) => { y: number; h: number; alpha: number };
type Pull = (sheet: Sheet, travelled: number, cut: number, place: Place) => void;
/**
 * Pulls sheets along the river. They hang from the surface, so they bend over every step with it.
 * That is done in strips on a canvas of their own, where strips meet exactly on whole points and
 * lean with the slope: no seam and no stairs can show. Where the water runs level, one wide piece
 * does the work of all its strips.
 */
function flowing(ctx: Ctx, c: Course, view: View, layer: 0 | 1, fine: number, paint: (pull: Pull) => void): void {
  const from = Math.max(0, Math.floor((view.x - c.x) / 8) * 8);
  const to = Math.min(c.w, Math.ceil((view.x + view.w - c.x) / 8) * 8);
  if (to <= from) return;
  const y0 = c.y0 - 20;
  const h = c.y1 - y0;
  const bench = (benches[layer] ??= document.createElement('canvas'));
  const wide = (to - from) * fine;
  const high = Math.ceil(h * fine);
  if (bench.width < wide) bench.width = wide;
  if (bench.height < high) bench.height = high;
  const g = bench.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.clearRect(0, 0, wide, high);
  paint((sheet, travelled, cut, place) => {
    const full = sheet.picture.width;
    const shift = Math.round(travelled * FINE) * c.flow;
    let a = place(from);
    for (let px = from; px < to; ) {
      let end = px + cut;
      let b = place(end);
      if (a.y === b.y && a.h === b.h && a.alpha === b.alpha) {
        while (end < to) {
          const next = place(end + cut);
          if (next.y !== a.y || next.h !== a.h || next.alpha !== a.alpha) break;
          b = next;
          end += cut;
        }
      }
      const alpha = (a.alpha + b.alpha) / 2;
      if (alpha >= 0.02) {
        g.globalAlpha = Math.min(1, alpha);
        const size = (end - px) * FINE;
        const tall = (a.h + b.h) / 2;
        // From points of the sheet to points of the bench, across; from pixels, down
        g.setTransform(fine / FINE, ((b.y - a.y) * fine) / size, 0, fine, (px - from) * fine, (a.y - y0) * fine);
        let at = (((px * FINE - shift) % full) + full) % full;
        for (let done = 0; done < size; ) {
          const part = Math.min(size - done, full - at);
          g.drawImage(sheet.picture, at, 0, part, sheet.picture.height, done, 0, part, tall);
          done += part;
          at = 0;
        }
      }
      a = b;
      px = end;
    }
  });
  ctx.drawImage(bench, 0, 0, wide, high, c.x + from, y0, to - from, high / fine);
}
const bedAt = (c: Course, px: number): number => c.river.ends[Math.max(0, Math.min(c.river.cols - 1, Math.floor(px / T)))] * T;
const foamAt = (c: Course, px: number): number => {
  let white = c.white[Math.max(0, Math.min(c.white.length - 1, Math.round(px / STEP)))];
  for (const k of c.wakes ?? []) {
    const past = (px - k.at) * c.flow;
    if (past > -26 && past < 170) white = Math.max(white, k.force * 0.8 * smooth((past + 26) / 22) * Math.exp(-Math.max(0, past) / 52));
  }
  return white;
};
/** The resting surface. What lies below it follows this one, so the small waves on top do not shake the depths */
const restAt = (c: Course, px: number): number => c.line[Math.max(0, Math.min(c.line.length - 1, Math.round(px / STEP)))];
function drawDeep(ctx: Ctx, c: Course, time: number, view: View, effects: number): void {
  const { deep } = painted();
  const tall = (px: number) => Math.max(20, bedAt(c, px) - restAt(c, px));
  flowing(ctx, c, view, 0, effects > 0 ? FINE : 1, (pull) => {
    pull(deep, time * 130, 8, (px) => ({ y: restAt(c, px) + 3, h: tall(px), alpha: 1 }));
    if (effects > 0) pull(deep, time * 250 + 190, 8, (px) => ({ y: restAt(c, px) - 3, h: tall(px) * 0.75, alpha: 0.8 }));
  });
}

/** How deep the falling water still shows before it has become river */
const PLUNGE = 48;
const SIDE = 46;
let veil: HTMLCanvasElement | null = null;
function drawFall(ctx: Ctx, c: Course, time: number): void {
  const f = c.fall;
  if (!f) return;
  const h = f.bottom + PLUNGE - f.top;
  const wide = FALL_W + SIDE * 2;
  const scale = 1.5;
  veil ??= document.createElement('canvas');
  if (veil.width !== wide * scale || veil.height !== Math.ceil(h * scale)) {
    veil.width = wide * scale;
    veil.height = Math.ceil(h * scale);
  }
  const g = veil.getContext('2d')!;
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.clearRect(0, 0, wide, h);
  const meet = f.bottom - f.top;
  // Straight at the top; lower down it spreads and leans over into the current
  const bend = (y: number, side: number): number => {
    const k = y / meet;
    const sway = (Math.sin(y * 0.05 - time * 7 + side) * 2 + Math.sin(y * 0.021 - time * 4 + side * 2) * 1.5) * Math.min(1, k);
    const spread = (1 - Math.min(1, k)) * -9 + Math.max(0, Math.min(1, k) - 0.7) ** 2 * 130;
    return side * spread * ((side > 0) === c.flow > 0 ? 1 : 0.25) + sway;
  };
  g.save();
  g.beginPath();
  for (let y = 0; y <= h; y += 12) g.lineTo(SIDE + bend(y, -1), y);
  for (let y = h; y >= 0; y -= 12) g.lineTo(SIDE + FALL_W + bend(y, 1), y);
  g.closePath();
  g.clip();
  const back = g.createLinearGradient(0, 0, 0, h);
  back.addColorStop(0, 'rgba(16,58,76,0.9)');
  back.addColorStop(0.3, 'rgba(36,112,120,0.86)');
  back.addColorStop(meet / h, 'rgba(66,156,150,0.82)');
  back.addColorStop(1, 'rgba(66,156,150,0.5)');
  g.fillStyle = back;
  g.fillRect(0, 0, wide, h);
  for (const [speed, shift, alpha] of [[430, 0, 0.75], [640, 31, 0.9]]) {
    g.globalAlpha = alpha;
    const shiftY = (time * speed) % SHEET_H;
    for (let px = SIDE - FALL_W - shift; px < wide; px += FALL_W)
      for (let y = shiftY - SHEET_H; y < h; y += SHEET_H) g.drawImage(painted().fall.picture, px, y, FALL_W, SHEET_H);
  }
  g.restore();
  g.globalCompositeOperation = 'destination-in';
  const fade = g.createLinearGradient(0, meet - 26, 0, h);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.35, 'rgba(0,0,0,0.62)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, wide, h);
  g.globalCompositeOperation = 'source-over';
  ctx.drawImage(veil, f.x - SIDE, f.top, wide, h);
}

/** Foam churning where the water breaks: many small balls in one path */
function churn(ctx: Ctx, c: Course, time: number, from: number, wide: number, count: number, deep: number, seed: number, size = 1): void {
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const life = (time * (0.8 + chance(i, seed) * 0.9) + chance(i, seed + 1)) % 1;
    const px = from + c.flow * (chance(i, seed + 2) * wide * 0.5 + life * wide * 0.5);
    if (px < 1 || px > c.w - 1) continue;
    const y = surface(c, px) + 2 + chance(i, seed + 3) ** 2 * deep * Math.sin(life * Math.PI);
    const r = Math.sin(life * Math.PI) * (1.4 + chance(i, seed + 4) * 3.4) * size;
    ctx.moveTo(c.x + px + r, y);
    ctx.arc(c.x + px, y, r, 0, TAU);
  }
  ctx.fill();
}

function drawRunning(ctx: Ctx, c: Course, time: number, effects: number, view: View, swimmers: Swimmer[]): void {
  move(c, time, swimmers);
  const { x, w, flow } = c;
  // The far side of the stream, so there is water to look across and not only a cut through it
  ctx.fillStyle = 'rgba(58,138,134,0.55)';
  outline(ctx, c, 7);
  ctx.fill();

  ctx.save();
  outline(ctx, c);
  ctx.clip();
  ctx.fillStyle = body(ctx, c)[0];
  ctx.fillRect(x, c.y0 - 12, w, c.y1 - c.y0 + 12);
  ctx.fillStyle = 'rgba(110,204,184,0.16)';
  for (const deep of [9, 22, 42]) {
    band(ctx, c, -4, deep);
    ctx.fill();
  }

  for (const s of c.stones) {
    ctx.fillStyle = 'rgba(9,33,46,0.9)';
    ctx.fill(s.body);
    ctx.fillStyle = 'rgba(70,142,146,0.3)';
    ctx.fill(s.light);
  }
  // Water plants lie flat in the current and tremble
  ctx.fillStyle = 'rgba(5,24,36,0.8)';
  ctx.beginPath();
  for (let i = 0; i * 13 < w; i++) {
    const at = i * 13 + chance(i, 11) * 8;
    if (chance(Math.floor(at / 52), 12) < 0.45) continue;
    const bed = c.river.ends[Math.min(c.river.cols - 1, Math.floor(at / T))] * T;
    const tall = 10 + chance(i, 13) * 15;
    const lean = flow * (15 + chance(i, 14) * 14 + Math.sin(time * 8 + at * 0.09) * 3);
    ctx.moveTo(x + at - 1.8, bed);
    ctx.quadraticCurveTo(x + at, bed - tall, x + at + lean, bed - tall * 0.8 + Math.sin(time * 8 + at * 0.09 + 1) * 2);
    ctx.quadraticCurveTo(x + at + 3, bed - tall * 0.7, x + at + 2, bed);
  }
  ctx.fill();

  drawDeep(ctx, c, time, view, effects);

  // White water dragged under at the foot of every drop
  ctx.fillStyle = 'rgba(214,250,240,0.34)';
  if (effects > 0) for (const s of c.steps) churn(ctx, c, time, s.at + flow * 2, 90, 30, 40, 200 + s.at, 0.42);
  if (c.fall) churn(ctx, c, time, c.fall.x - x + (flow > 0 ? 0 : FALL_W), 150, 60, 84, 300, 0.5);
  ctx.restore();
  drawFall(ctx, c, time);
}

/** In front of the characters: a thin sheet of water, the bright surface, foam, leaves and spray */
function drawRunningFront(ctx: Ctx, c: Course, time: number, view: View, effects: number): void {
  if (!c.top) return;
  const { x, w, flow, top } = c;
  ctx.save();
  outline(ctx, c);
  ctx.fillStyle = body(ctx, c)[1];
  ctx.fill();
  // Threads of light in the quick water on top
  // White only where the water breaks: at the waterfall, below the steps, at the mouth of the tunnel.
  // Under the waterfall it is thick enough to hide where the falling ends and the running begins
  const { foam, quick } = painted();
  const within = (px: number): number => Math.max(0, Math.min(1, px / 16, (w - px) / 12));
  flowing(ctx, c, view, 1, effects > 0 ? FINE : 1, (pull) => {
    pull(quick, time * 380, 8, (px) => ({ y: restAt(c, px) + 2, h: 22, alpha: 0.8 }));
    for (const [speed, lift, scale] of effects > 0 ? [[320, 8, 1], [430, 4, 0.72]] : [[320, 8, 1]]) {
      // Narrow strips, so that the foam thins out without bars in it
      pull(foam, time * speed + lift * 20, effects > 0 ? 4 : 8, (px) => {
        const white = within(px) * foamAt(c, px);
        if (white < 0.015) return { y: 0, h: 0, alpha: 0 };
        return { y: surface(c, px) - lift * white - 1, h: (12 + white * 24) * scale, alpha: white * 1.2 };
      });
    }
  });
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < top.length; i++) ctx.lineTo(x + i * STEP, top[i] + 1);
  ctx.strokeStyle = 'rgba(214,250,238,0.28)';
  ctx.lineWidth = 4.5;
  ctx.stroke();
  ctx.fillStyle = 'rgba(250,255,253,0.8)';

  // Leaves and twigs carried along: nothing tells the speed of water better
  for (let i = 0; i < 7; i++) {
    const d = (time * (270 + chance(i, 141) * 70) + chance(i, 142) * w * 3) % (w * 1.6);
    if (d > w - 4) continue;
    const px = flow > 0 ? d : w - d;
    // Pushed up and spun round by whoever is in the way
    const shove = Math.max(0, ...(c.wakes ?? []).map((k) => 1 - Math.abs(px - k.at) / 34));
    const y = surface(c, px) - shove * 7;
    const tilt = Math.atan2(surface(c, px + 9) - surface(c, px - 9), 18) + Math.sin(time * 5 + i * 2) * 0.24 + shove * (i % 2 ? 2.4 : -2.4);
    const size = 5.5 + chance(i, 143) * 3.5;
    ctx.save();
    ctx.translate(x + px, y - 1);
    ctx.rotate(tilt);
    ctx.globalAlpha = Math.min(1, d / 50);
    if (i % 4 === 3) {
      ctx.fillStyle = '#3A2A22';
      ctx.fillRect(-size * 1.6, -1.1, size * 3.2, 2.2);
      ctx.fillRect(size * 0.3, -4, 1.4, 4);
    } else {
      ctx.fillStyle = ['#D9913C', '#B8622F', '#8FA24A'][i % 3];
      ctx.beginPath();
      ctx.moveTo(-size, 0);
      ctx.quadraticCurveTo(-size * 0.1, -size * 0.75, size, -1);
      ctx.quadraticCurveTo(0, size * 0.35, -size, 0);
      ctx.fill();
    }
    ctx.restore();
  }

  // Drops thrown up
  ctx.fillStyle = 'rgba(232,255,248,0.85)';
  ctx.beginPath();
  const throws = [...c.steps.map((s) => [s.at + flow * 26, 16]), ...(c.fall ? [[c.fall.x - x + FALL_W / 2, 26]] : []), [flow > 0 ? w - 4 : 4, 11]];
  throws.forEach(([at, high], j) => {
    for (let i = 0; i < 11; i++) {
      const life = (time * (1.1 + chance(i, 121 + j) * 0.8) + chance(i, 122 + j)) % 1;
      const px = at + (chance(i, 123 + j) - 0.5) * 46 + flow * life * 24;
      if (px < 2 || px > w - 2) continue;
      const y = surface(c, px) - Math.sin(life * Math.PI) * high * (0.4 + chance(i, 124 + j));
      const r = (1 - life * 0.5) * (0.6 + chance(i, 125 + j) * 1.2);
      ctx.moveTo(x + px + r, y);
      ctx.arc(x + px, y, r, 0, TAU);
    }
  });
  ctx.fill();

  if (effects > 0) {
    throws.forEach(([at, high], j) => {
      for (let i = 0; i < (high > 20 ? 7 : 3); i++) {
        const life = (time * (0.28 + chance(i, 151 + j) * 0.16) + i / 7 + chance(i, 152)) % 1;
        const size = (34 + high * 1.6) * (0.5 + life);
        ctx.globalAlpha = Math.sin(life * Math.PI) * (high > 20 ? 0.55 : 0.32);
        const px = x + at + (chance(i, 153 + j) - 0.5) * high * 4 + flow * life * 26;
        ctx.drawImage(mist(), px - size / 2, surface(c, at) - size * 0.45 - life * high * 1.5, size, size * 0.8);
      }
    });
  }
  ctx.restore();
}

/** The whole frozen river, painted once: every line in it still shows the way it ran */
function paintFrozen(c: Course): NonNullable<Course['ice']> {
  const { w, flow, river } = c;
  const pad = 20;
  const up = c.y0 - (c.fall ? c.fall.top : c.y0 - 14);
  const width = w + pad * 2;
  const height = up + c.y1 - c.y0;
  const scale = Math.min(2, Math.sqrt(3_200_000 / (width * height)));
  const picture = document.createElement('canvas');
  picture.width = Math.ceil(width * scale);
  picture.height = Math.ceil(height * scale);
  const g = picture.getContext('2d')!;
  g.scale(scale, scale);
  const ox = c.x - pad;
  const oy = c.y0 - up;
  g.translate(-ox, -oy);
  g.lineCap = 'round';
  g.lineJoin = 'round';

  const shape = new Path2D();
  shape.moveTo(c.x, river.tops[0] * T);
  for (let k = 0; k < river.cols; k++) {
    shape.lineTo(c.x + k * T, river.tops[k] * T);
    shape.lineTo(c.x + (k + 1) * T, river.tops[k] * T);
  }
  for (let k = river.cols - 1; k >= 0; k--) {
    shape.lineTo(c.x + (k + 1) * T, river.ends[k] * T);
    shape.lineTo(c.x + k * T, river.ends[k] * T);
  }
  shape.closePath();
  g.save();
  g.clip(shape);
  const ice = g.createLinearGradient(0, c.y0, 0, c.y1);
  ice.addColorStop(0, '#397CA4');
  ice.addColorStop(0.45, '#1F5482');
  ice.addColorStop(1, '#0D2145');
  g.fillStyle = ice;
  g.fillRect(c.x, c.y0, w, c.y1 - c.y0);
  const base = (px: number): number => c.line[Math.max(0, Math.min(c.line.length - 1, Math.round(px / STEP)))];
  for (const [deep, alpha] of [[5, 0.4], [13, 0.2], [26, 0.1]]) {
    g.fillStyle = `rgba(190,238,250,${alpha})`;
    for (let k = 0; k < river.cols; k++) g.fillRect(c.x + k * T, river.tops[k] * T, T, deep);
  }
  for (const s of c.stones) {
    g.fillStyle = 'rgba(12,28,62,0.72)';
    g.fill(s.body);
    g.fillStyle = 'rgba(150,212,238,0.2)';
    g.fill(s.light);
  }
  // Clear ice: wide pale planes of light in it, as in a frozen pond, and nothing else that moves the eye
  for (let i = 0; i * 74 < w; i++) {
    const at = c.x + i * 74 + chance(i, 131) * 50;
    const k = Math.min(river.cols - 1, Math.floor((at - c.x) / T));
    const top = river.tops[k] * T;
    const down = (river.ends[k] * T - top) * (0.55 + chance(i, 132) * 0.45);
    const wide = 12 + chance(i, 133) * 30;
    const lean = 12 + chance(i, 134) * 18;
    const plane = g.createLinearGradient(0, top, 0, top + down);
    plane.addColorStop(0, `rgba(214,244,255,${0.16 + chance(i, 135) * 0.14})`);
    plane.addColorStop(1, 'rgba(214,244,255,0)');
    g.fillStyle = plane;
    g.beginPath();
    g.moveTo(at, top);
    g.lineTo(at + wide, top);
    g.lineTo(at + wide - lean * 0.4, top + down * 0.7);
    g.lineTo(at - lean, top + down);
    g.fill();
  }
  // Air that never reached the surface
  g.fillStyle = 'rgba(214,244,255,0.3)';
  for (let i = 0; i * 34 < w; i++) {
    if (chance(i, 141) < 0.5) continue;
    const at = c.x + i * 34 + chance(i, 142) * 26;
    const k = Math.min(river.cols - 1, Math.floor((at - c.x) / T));
    const y = river.tops[k] * T + 14 + chance(i, 143) * (river.ends[k] - river.tops[k]) * T * 0.7;
    for (let n = 0; n < 3; n++) {
      g.beginPath();
      g.ellipse(at + (chance(n, i) - 0.5) * 7, y - n * 4.6, 1 + chance(i + n, 144), 0.9 + chance(i + n, 145) * 0.7, 0, 0, TAU);
      g.fill();
    }
  }
  // Cracks
  for (let i = 0; i * 190 < w; i++) {
    let px = i * 190 + 20 + chance(i, 31) * 80;
    let y = river.tops[Math.min(river.cols - 1, Math.floor(px / T))] * T + 3;
    g.strokeStyle = 'rgba(236,252,255,0.6)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(c.x + px, y);
    for (let k = 0; k < 4; k++) {
      px += (chance(i * 9 + k, 33) - 0.5) * 30;
      y += 8 + chance(i * 9 + k, 34) * 20;
      g.lineTo(c.x + px, y);
    }
    g.stroke();
  }
  g.fillStyle = 'rgba(6,16,42,0.4)';
  for (let k = 0; k < river.cols; k++) g.fillRect(c.x + k * T, river.ends[k] * T - 3, T, 3);
  g.restore();

  if (c.fall) {
    const f = c.fall;
    const meet = f.bottom;
    // Pillars that grew together. At the foot each one leans over and runs on into the ice
    for (let i = 0; i < 15; i++) {
      const order = (i * 7) % 15;
      const mid = f.x + 7 + ((FALL_W - 14) * order) / 14;
      const wide = 4.5 + chance(i, 161) * 6.5;
      const short = i % 5 === 2;
      const end = short ? f.top + (meet - f.top) * (0.45 + chance(i, 162) * 0.3) : meet;
      const run = 8 + chance(i, 163) * 16;
      const deep = 2 + chance(i, 164) * 5;
      const rough = (y: number, s: number) => 1 + 0.15 * Math.sin(y * 0.11 + i * s);
      const pillar = new Path2D();
      pillar.moveTo(mid - wide * 0.7, f.top);
      const left: Array<[number, number]> = [];
      const right: Array<[number, number]> = [];
      for (let y = f.top; y < end - 20; y += 20) {
        const k = short ? 1 - (y - f.top) / (end - f.top) : 0.75 + 0.35 * ((y - f.top) / (end - f.top));
        left.push([mid - wide * k * rough(y, 1), y]);
        right.push([mid + wide * k * rough(y, 2), y]);
      }
      left.forEach((p) => pillar.lineTo(...p));
      if (short) pillar.lineTo(mid, end);
      else {
        const tip = mid + flow * run;
        const tipY = base(tip - c.x) + deep;
        if (flow < 0) {
          pillar.quadraticCurveTo(mid - wide, meet + deep * 0.5, tip, tipY);
          pillar.quadraticCurveTo(mid + wide, meet + deep + wide * 1.6, mid + wide * 1.1, meet - 20);
        } else {
          pillar.quadraticCurveTo(mid - wide, meet + deep + wide * 1.6, tip, tipY);
          pillar.quadraticCurveTo(mid + wide, meet + deep * 0.5, mid + wide * 1.1, meet - 20);
        }
      }
      right.reverse().forEach((p) => pillar.lineTo(...p));
      pillar.closePath();
      const tone = g.createLinearGradient(0, f.top, 0, meet + 46);
      tone.addColorStop(0, 'rgba(30,68,112,0.95)');
      tone.addColorStop(0.5, 'rgba(63,130,174,0.92)');
      tone.addColorStop(0.84, 'rgba(160,216,234,0.95)');
      tone.addColorStop(1, 'rgba(190,232,244,0.9)');
      g.fillStyle = tone;
      g.fill(pillar);
      g.save();
      g.clip(pillar);
      const shine = g.createLinearGradient(mid - wide, 0, mid + wide, 0);
      shine.addColorStop(0, 'rgba(236,252,255,0.6)');
      shine.addColorStop(0.3, 'rgba(236,252,255,0.05)');
      shine.addColorStop(0.75, 'rgba(8,26,62,0.05)');
      shine.addColorStop(1, 'rgba(8,26,62,0.5)');
      g.fillStyle = shine;
      g.fillRect(mid - wide * 1.3, f.top, wide * 2.6, meet - f.top - 8);
      g.restore();
    }
    // The light of the curtain goes on into the ice below it
    const under = g.createRadialGradient(f.x + FALL_W / 2, meet, 4, f.x + FALL_W / 2, meet, 96);
    under.addColorStop(0, 'rgba(206,242,252,0.42)');
    under.addColorStop(1, 'rgba(206,242,252,0)');
    g.save();
    g.clip(shape);
    g.fillStyle = under;
    g.fillRect(f.x - 60, meet, FALL_W + 120, 96);
    g.restore();
  }

  // The water that ran over each step, caught as it fell: a smooth drape with folds in it
  for (const s of c.steps) {
    const edge = c.x + s.at;
    const drop = s.low - s.high;
    const reach = (k: number) => edge + flow * k;
    const drape = new Path2D();
    drape.moveTo(reach(-16), s.high);
    drape.bezierCurveTo(reach(6), s.high, reach(11), s.high + 5, reach(14), s.high + drop * 0.5);
    drape.bezierCurveTo(reach(17), s.low - 7, reach(24), s.low - 1, reach(38), s.low + 1);
    drape.lineTo(reach(-1), s.low + 1);
    drape.lineTo(reach(-1), s.high + 9);
    drape.closePath();
    const sheen = g.createLinearGradient(0, s.high, 0, s.low);
    sheen.addColorStop(0, '#F4FCFF');
    sheen.addColorStop(0.3, '#B5E2F2');
    sheen.addColorStop(0.75, '#79B9D8');
    sheen.addColorStop(1, '#E2F5FC');
    g.fillStyle = sheen;
    g.fill(drape);
    g.save();
    g.clip(drape);
    for (let i = 0; i < 6; i++) {
      const k = 1 + i * 2.6;
      g.strokeStyle = i % 2 ? 'rgba(255,255,255,0.75)' : 'rgba(34,92,142,0.4)';
      g.lineWidth = 0.8 + chance(i, 171) * 0.9;
      g.beginPath();
      g.moveTo(reach(k - 12), s.high + 1 + i * 0.4);
      g.bezierCurveTo(reach(k - 1), s.high + 3, reach(k), s.high + 9, reach(k + 0.6), s.high + drop * 0.56);
      g.bezierCurveTo(reach(k + 2), s.low - 5, reach(k + 6), s.low, reach(k + 20), s.low + 1);
      g.stroke();
    }
    g.restore();
  }

  // Polished edge with a little snow on top of every level
  let k0 = 0;
  for (let k = 1; k <= river.cols; k++) {
    if (k < river.cols && river.tops[k] === river.tops[k0]) continue;
    const a = c.x + k0 * T;
    const b = c.x + k * T;
    const y = river.tops[k0] * T;
    const foot = (px: number): number => {
      if (!c.fall || y !== c.fall.bottom) return 0;
      const away = Math.max(0, c.fall.x - px, px - c.fall.x - FALL_W);
      const reach = (px < c.fall.x) === flow < 0 ? 2600 : 500;
      return 7 * Math.exp(-(away * away) / reach) * (0.75 + 0.25 * Math.sin(px * 0.22));
    };
    const crust = g.createLinearGradient(0, y - 1, 0, y + 7);
    crust.addColorStop(0, '#F6FDFF');
    crust.addColorStop(0.45, '#CDEFF8');
    crust.addColorStop(1, 'rgba(150,214,232,0)');
    g.fillStyle = crust;
    g.fillRect(a, y, b - a, 7);
    g.fillStyle = '#F4FCFF';
    g.beginPath();
    g.moveTo(a, y + 1);
    for (let px = a; px <= b; px += 3) g.lineTo(px, y - (0.5 + 0.9 * (1 + Math.sin(px * 0.11) * Math.sin(px * 0.047)) + foot(px)) * Math.min(1, (px - a) / 12, (b - px) / 12));
    g.lineTo(b, y + 1.5);
    for (let px = b; px >= a; px -= 7) g.lineTo(px, y + 1.6 + chance(px, 52) * 1.9);
    g.fill();
    k0 = k;
  }
  return { picture, x: ox, y: oy, w: width, h: height };
}

function drawFrozen(ctx: Ctx, c: Course, time: number, effects: number, view: View, people: Swimmer[]): void {
  c.ice ??= paintFrozen(c);
  ctx.drawImage(c.ice.picture, c.ice.x, c.ice.y, c.ice.w, c.ice.h);
  if (effects === 0) return;
  // The lantern of whoever walks on it shines down into the ice
  for (const p of people) {
    const at = p.x + p.w / 2 - c.x;
    const k = Math.floor(at / T);
    if (k < 0 || k >= c.river.cols) continue;
    const top = c.river.tops[k] * T;
    const near = 1 - Math.abs(p.y + p.h - top) / 60;
    if (near <= 0) continue;
    ctx.save();
    ctx.beginPath();
    for (let q = Math.max(0, k - 3); q <= Math.min(c.river.cols - 1, k + 3); q++) ctx.rect(c.x + q * T, c.river.tops[q] * T, T, (c.river.ends[q] - c.river.tops[q]) * T);
    ctx.clip();
    ctx.globalAlpha = near * (0.8 + 0.08 * Math.sin(time * 6));
    ctx.drawImage(mist(), c.x + at - 80, top - 54, 160, 108);
    ctx.restore();
  }
  // Frost glitters along the surface and up the frozen fall
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  for (let i = 0; i < c.w / 20; i++) {
    const shine = Math.sin(time * (0.7 + chance(i, 61) * 1.1) + chance(i, 62) * 6.3);
    if (shine < 0.55) continue;
    const high = c.fall && i % 4 === 0;
    const px = high ? c.fall!.x - c.x + chance(i, 63) * FALL_W : chance(i, 63) * c.w;
    const y = high
      ? c.fall!.top + chance(i, 64) * (c.fall!.bottom - c.fall!.top)
      : c.river.tops[Math.min(c.river.cols - 1, Math.floor(px / T))] * T + (chance(i, 65) > 0.5 ? 1 : 10 + chance(i, 66) * 90);
    if (c.x + px < view.x || c.x + px > view.x + view.w) continue;
    const r = (shine - 0.55) * 6.5;
    const cx = c.x + px;
    ctx.moveTo(cx, y - r);
    ctx.quadraticCurveTo(cx, y, cx + r, y);
    ctx.quadraticCurveTo(cx, y, cx, y + r);
    ctx.quadraticCurveTo(cx, y, cx - r, y);
    ctx.quadraticCurveTo(cx, y, cx, y - r);
  }
  ctx.fill();
  // Cold breath, lying still where the spray once stood
  for (const [i, s] of c.steps.entries()) {
    ctx.globalAlpha = 0.3 + 0.12 * Math.sin(time * 0.8 + i * 2);
    ctx.drawImage(mist(), c.x + s.at + c.flow * 22 - 60, s.low - 20, 120, 30);
  }
  ctx.restore();
}

/**
 * The opening of the tunnel. It faces the river, so from here it is seen from the side and looks
 * narrow. `on` moves it further into the rock, `wide` and `high` make it bigger.
 */
function opening(ctx: Ctx, m: Mouth, on = 0, wide = 0, high = wide): void {
  const half = (OPEN_R - OPEN_L) / 2 + wide;
  const mid = (OPEN_L + OPEN_R) / 2 + on;
  ctx.moveTo(mid - half, m.bed);
  ctx.lineTo(mid - half, m.spring);
  ctx.ellipse(mid, m.spring, half, m.spring - m.crown + high, 0, Math.PI, TAU);
  ctx.lineTo(mid + half, m.bed);
  ctx.closePath();
}

const ART = { left: -16, right: 84, over: 26, under: 12 };
const BARS = [13, 24, 35];
/** Width of the ring of stones seen at this angle, its real height, and how thick the wall is */
const RING = 8;
const RING_HIGH = 14;
const THICK = 15;
/**
 * The arch, painted once for each side of the world. `back` is what one sees inside: the far wall,
 * arch behind arch, until it is dark. `front` is the ring of cut stones with its keystone. Its near
 * side stands in front of the water, its far side behind it.
 */
function paintMouth(m: Mouth, sun: boolean): { back: HTMLCanvasElement; front: HTMLCanvasElement } {
  const scale = 2;
  const top = m.crown - ART.over;
  const sheet = (): [HTMLCanvasElement, Ctx] => {
    const picture = document.createElement('canvas');
    picture.width = (ART.right - ART.left) * scale;
    picture.height = Math.ceil((m.bed + ART.under - top) * scale);
    const g = picture.getContext('2d')!;
    g.scale(scale, scale);
    g.translate(-ART.left, -top);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    return [picture, g];
  };
  const mid = (OPEN_L + OPEN_R) / 2;
  const half = (OPEN_R - OPEN_L) / 2;
  const rise = m.spring - m.crown;
  const stone = sun ? ['#6B5140', '#5E4636', '#755A46', '#644B3B'] : ['#34588A', '#2B4B78', '#3C6497', '#2F517F'];
  const joint = sun ? '#1A110D' : '#0A1830';
  const light = sun ? 'rgba(244,202,142,0.6)' : 'rgba(190,232,252,0.62)';
  const shade = sun ? 'rgba(20,10,6,0.42)' : 'rgba(4,12,34,0.42)';
  const STONES = 11;
  const at = (i: number): number => Math.PI + (i / STONES) * Math.PI;
  const rows = Math.max(2, Math.round((m.bed - 4 - m.spring) / 18));
  const each = (m.bed - 4 - m.spring) / rows;

  const [back, b] = sheet();
  b.beginPath();
  opening(b, m);
  b.clip();
  // Each length of the tunnel shows a sickle of its far wall, darker than the one before
  const tones = sun ? ['#4A372B', '#33251D', '#221813', '#150F0D'] : ['#254370', '#193256', '#10223F', '#0A162C'];
  tones.forEach((tone, i) => {
    b.save();
    b.beginPath();
    opening(b, m, i * 11, i * -0.8);
    b.clip();
    b.fillStyle = tone;
    b.fillRect(ART.left, top, 200, 400);
    b.strokeStyle = 'rgba(0,0,0,0.38)';
    b.lineWidth = 1;
    b.beginPath();
    for (let k = 1; k < STONES; k++) {
      const a = at(k);
      const x0 = mid + i * 11 + Math.cos(a) * half;
      const y = m.spring + Math.sin(a) * rise;
      b.moveTo(x0, y);
      b.lineTo(x0 + 11, y + 0.6);
    }
    for (let k = 0; k < rows; k++) {
      b.moveTo(OPEN_L + i * 11, m.spring + k * each);
      b.lineTo(OPEN_L + i * 11 + 12, m.spring + k * each);
    }
    b.stroke();
    b.strokeStyle = sun ? 'rgba(236,186,128,0.16)' : 'rgba(170,220,246,0.18)';
    b.beginPath();
    opening(b, m, i * 11 + 0.8, i * -0.8);
    b.stroke();
    b.restore();
  });
  b.beginPath();
  opening(b, m, tones.length * 11, -3);
  b.fillStyle = '#04080E';
  b.fill();

  const [front, g] = sheet();
  const block = (path: Path2D, tone: number, x0: number, y0: number, x1: number, y1: number, dark = 0) => {
    g.fillStyle = stone[tone % stone.length];
    g.fill(path);
    g.save();
    g.clip(path);
    if (dark > 0) {
      g.fillStyle = sun ? `rgba(14,8,6,${dark})` : `rgba(3,9,26,${dark})`;
      g.fillRect(ART.left, top, 200, 400);
    }
    const fall = g.createLinearGradient(x0, y0, x1, y1);
    fall.addColorStop(0, sun ? 'rgba(255,220,168,0.22)' : 'rgba(206,238,255,0.22)');
    fall.addColorStop(0.45, 'rgba(0,0,0,0)');
    fall.addColorStop(1, shade);
    g.fillStyle = fall;
    g.fillRect(ART.left, top, 200, 400);
    // Chisel marks
    g.strokeStyle = shade;
    g.lineWidth = 0.7;
    g.beginPath();
    for (let i = 0; i < 2; i++) {
      const px = Math.min(x0, x1) + chance(tone, i + 200) * Math.max(6, Math.abs(x1 - x0));
      const y = Math.min(y0, y1) + (0.2 + chance(tone, i + 210) * 0.6) * Math.max(8, Math.abs(y1 - y0));
      g.moveTo(px, y);
      g.lineTo(px + 1.5 + chance(tone, i + 220) * 2.5, y + 1.3);
    }
    g.stroke();
    g.restore();
  };
  // Mortar behind everything: the ring, and the thickness of the wall on the near side
  g.fillStyle = joint;
  g.beginPath();
  for (let i = 0; i <= THICK; i += 3) opening(g, m, i, RING, RING_HIGH);
  g.fill();

  // The outer side of the wall, turned away from the water and darker
  for (let i = 0; i < STONES; i++) {
    const key = i === 5;
    const a0 = at(i) + 0.014 - (key ? 0.03 : 0);
    const a1 = at(i + 1) - 0.014 + (key ? 0.03 : 0);
    const [ox, oy] = [half + RING, rise + RING_HIGH];
    const path = new Path2D();
    path.ellipse(mid, m.spring, ox, oy, 0, a0, a1);
    path.ellipse(mid + THICK, m.spring, ox, oy, 0, a1, a0, true);
    path.closePath();
    const a = (a0 + a1) / 2;
    const y = m.spring + Math.sin(a) * oy;
    block(path, i + 2, mid + ox, y - 6, mid + ox, y + 12, 0.16 + 0.3 * Math.max(0, Math.cos(a)));
  }
  for (let i = 0; i < rows; i++) {
    const y = m.spring + i * each;
    const long = i % 2 === 0 ? THICK : THICK - 4;
    const path = new Path2D();
    path.roundRect(OPEN_R + RING + 0.5, y + 0.8, long, each - 1.6, 1.5);
    block(path, i * 2 + 1, OPEN_R + RING, y, OPEN_R + RING, y + each, 0.44);
  }

  // The face of the ring, towards the river. The near side is a little wider than the far one
  for (let i = 0; i < rows; i++) {
    const y = m.spring + i * each;
    for (const near of [false, true]) {
      const path = new Path2D();
      const [x0, wide] = near ? [OPEN_R, RING] : [OPEN_L - RING + 1, RING - 1];
      path.roundRect(x0 + 0.4, y + 0.8, wide - 0.6, each - 1.6, 1.4);
      block(path, i * 2 + (near ? 1 : 0), x0, y, x0, y + each);
      g.strokeStyle = light;
      g.globalAlpha = near ? 0.55 : 0.3;
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(x0 + 1.5, y + 1.4);
      g.lineTo(x0 + wide - 1.6, y + 1.4);
      g.stroke();
      g.globalAlpha = 1;
    }
  }
  for (let i = 0; i < STONES; i++) {
    const key = i === 5;
    const a0 = at(i) + 0.014 - (key ? 0.03 : 0);
    const a1 = at(i + 1) - 0.014 + (key ? 0.03 : 0);
    const [ox, oy] = [half + RING + (key ? 2 : 0), rise + RING_HIGH + (key ? 5 : (i % 2) * 1.4)];
    const path = new Path2D();
    path.ellipse(mid, m.spring, half, rise - (key ? 3 : 0), 0, a0, a1);
    path.ellipse(mid, m.spring, ox, oy, 0, a1, a0, true);
    path.closePath();
    const a = (a0 + a1) / 2;
    block(path, i + 3, mid + Math.cos(a) * ox, m.spring + Math.sin(a) * oy, mid + Math.cos(a) * half, m.spring + Math.sin(a) * rise);
    g.strokeStyle = light;
    g.lineWidth = key ? 1.4 : 1;
    g.globalAlpha = 0.35 + 0.65 * -Math.sin(a);
    g.beginPath();
    g.ellipse(mid, m.spring, ox - 0.7, oy - 0.8, 0, a0 + 0.02, a1 - 0.02);
    g.stroke();
    g.globalAlpha = 1;
  }
  // The opening itself stays clear
  g.globalCompositeOperation = 'destination-out';
  g.beginPath();
  opening(g, m);
  g.fill();
  // The far side stands behind the water
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(ART.left, Math.max(top, m.water + 3), mid - ART.left, 400);
  g.globalCompositeOperation = 'source-over';
  const sill = new Path2D();
  sill.roundRect(OPEN_L - RING - 3, m.bed - 3, OPEN_R - OPEN_L + RING * 2 + THICK + 6, 9, 3);
  block(sill, 2, 0, m.bed - 4, 0, m.bed + 8, 0.12);

  // Iron bars, a little way in
  g.save();
  g.beginPath();
  opening(g, m);
  g.clip();
  const bar = (x0: number, y0: number, w: number, h: number) => {
    g.fillStyle = sun ? '#0A0B0E' : '#071226';
    g.fillRect(x0, y0, w, h);
    g.fillStyle = sun ? 'rgba(206,150,98,0.42)' : 'rgba(160,214,244,0.44)';
    if (w < h) g.fillRect(x0 + 0.4, y0, 0.8, h);
    else g.fillRect(x0, y0 + 0.4, w, 0.9);
  };
  for (const px of BARS) bar(px, m.crown, 2.8, m.bed - m.crown);
  bar(OPEN_L, m.spring + 8, OPEN_R - OPEN_L, 3.2);
  // Shadow of the arch on whatever is inside
  const hood = g.createLinearGradient(0, m.crown, 0, m.crown + 26);
  hood.addColorStop(0, 'rgba(2,5,10,0.55)');
  hood.addColorStop(1, 'rgba(2,5,10,0)');
  g.fillStyle = hood;
  g.fillRect(OPEN_L, m.crown, OPEN_R - OPEN_L, 26);
  g.restore();
  if (!sun && m.crown < m.water - 12) {
    // Icicles where it used to drip
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (1.2 + (i / 5) * 0.6);
      const px = mid + Math.cos(a) * half;
      const y = m.spring + Math.sin(a) * rise - 1;
      const long = Math.min(m.water - 4 - y, 6 + chance(i, 231) * 15);
      if (long < 4) continue;
      const ice = g.createLinearGradient(0, y, 0, y + long);
      ice.addColorStop(0, 'rgba(160,216,240,0.9)');
      ice.addColorStop(1, 'rgba(236,252,255,0.95)');
      g.fillStyle = ice;
      g.beginPath();
      g.moveTo(px - 2, y);
      g.quadraticCurveTo(px - 0.5, y + long * 0.5, px, y + long);
      g.quadraticCurveTo(px + 0.7, y + long * 0.5, px + 2, y);
      g.fill();
    }
  }
  return { back, front };
}

/** The water inside the tunnel, until the dark takes it. Drawn with the stream running to the right */
function drawInside(ctx: Ctx, c: Course, sun: boolean, time: number, effects: number): void {
  const m = c.mouth;
  const wide = OPEN_R - OPEN_L;
  const drowned = m.crown > m.water;
  ctx.save();
  ctx.beginPath();
  opening(ctx, m);
  ctx.clip();
  const swell = (px: number) => (sun ? m.water + 3 + Math.sin(px * 0.11 - time * 10) * 1.7 + Math.sin(px * 0.05 - time * 6) * 1.2 : m.water + 1);
  ctx.beginPath();
  for (let px = OPEN_L - 4; px <= OPEN_R + 4; px += 6) ctx.lineTo(px, swell(px));
  ctx.lineTo(OPEN_R + 4, m.bed);
  ctx.lineTo(OPEN_L - 4, m.bed);
  ctx.closePath();
  if (sun) {
    for (const layer of body(ctx, c)) {
      ctx.fillStyle = layer;
      ctx.fill();
    }
    ctx.save();
    ctx.clip();
    const { deep, quick } = painted();
    const slide = (sheet: Sheet, travelled: number, y: number, h: number, alpha: number) => {
      const full = sheet.picture.width;
      ctx.globalAlpha = alpha;
      let at = (((-travelled * FINE) % full) + full) % full;
      for (let done = 0; done < wide * FINE - 0.5; ) {
        const part = Math.min(wide * FINE - done, full - at);
        ctx.drawImage(sheet.picture, at, 0, part, sheet.picture.height, OPEN_L + done / FINE, y, part / FINE, h);
        done += part;
        at = 0;
      }
    };
    slide(deep, time * 130, m.water + 3, m.bed - m.water, 1);
    if (effects > 0) slide(deep, time * 250 + 190, m.water - 3, (m.bed - m.water) * 0.75, 0.8);
    if (!drowned) slide(quick, time * 380, m.water + 2, 22, 0.8);
    ctx.restore();
  } else {
    const ice = ctx.createLinearGradient(0, c.y0, 0, c.y1);
    ice.addColorStop(0, '#397CA4');
    ice.addColorStop(0.45, '#1F5482');
    ice.addColorStop(1, '#0D2145');
    ctx.fillStyle = ice;
    ctx.fill();
    for (const [deep, alpha] of [[2, 0.8], [5, 0.4], [13, 0.2], [26, 0.1]]) {
      ctx.fillStyle = `rgba(206,242,252,${alpha})`;
      ctx.fillRect(OPEN_L, m.water, wide, deep);
    }
  }
  const fade = ctx.createLinearGradient(OPEN_L, 0, OPEN_R, 0);
  fade.addColorStop(0, 'rgba(4,8,14,0)');
  fade.addColorStop(0.4, 'rgba(4,8,14,0.34)');
  fade.addColorStop(1, 'rgba(4,8,14,0.94)');
  ctx.fillStyle = fade;
  ctx.fillRect(OPEN_L, m.crown, wide, m.bed - m.crown);
  ctx.restore();
}

/** The crack it falls out of and the arch it leaves by. Drawn over the stone around them */
export function drawRiverMouths(ctx: Ctx, level: LevelData, reality: Reality, time: number, view: View, effects: number): void {
  for (const c of coursesOf(level)) {
    if (!seen(c, view)) continue;
    const sun = reality === 'solar';
    const m = c.mouth;
    const side = c.flow > 0 ? c.x + c.w : c.x;
    if (side + ART.right > view.x && side - ART.right < view.x + view.w) {
      const art = (m.art[reality] ??= paintMouth(m, sun));
      const at = [ART.left, m.crown - ART.over, art.back.width / 2, art.back.height / 2] as const;
      ctx.save();
      ctx.translate(side, 0);
      ctx.scale(c.flow, 1);
      ctx.drawImage(art.back, ...at);
      drawInside(ctx, c, sun, time, effects);
      ctx.drawImage(art.front, ...at);
      if (sun && m.crown < m.water) {
        // The water piles up against the bars
        ctx.fillStyle = 'rgba(232,255,248,0.55)';
        ctx.beginPath();
        for (const px of BARS) {
          const y = m.water + 3 + Math.sin(px * 0.11 - time * 10) * 1.7 + Math.sin(px * 0.05 - time * 6) * 1.2;
          const r = 3.2 + Math.sin(time * 9 + px) * 0.8;
          ctx.moveTo(px + 1 + r, y);
          ctx.ellipse(px + 1, y, r, 1.7, 0, 0, TAU);
        }
        ctx.globalAlpha = 0.6;
        ctx.fill();
      }
      ctx.restore();
    }

    const f = c.fall;
    if (!f) continue;
    // Worn rock where the water breaks through the roof
    ctx.fillStyle = '#04090F';
    ctx.beginPath();
    ctx.moveTo(f.x - 3, f.top + 1);
    ctx.quadraticCurveTo(f.x + 7, f.top - 20, f.x + FALL_W * 0.42, f.top - 23);
    ctx.quadraticCurveTo(f.x + FALL_W - 4, f.top - 24, f.x + FALL_W + 4, f.top + 1);
    ctx.fill();
    const lip = ctx.createLinearGradient(0, f.top - 20, 0, f.top + 4);
    lip.addColorStop(0, sun ? 'rgba(20,70,88,0)' : 'rgba(40,90,140,0)');
    lip.addColorStop(1, sun ? 'rgba(34,104,116,0.95)' : 'rgba(64,130,174,0.95)');
    ctx.fillStyle = lip;
    ctx.fillRect(f.x + 11, f.top - 20, FALL_W - 22, 22);
  }
}

export function drawRivers(ctx: Ctx, level: LevelData, reality: Reality, time: number, effects: number, view: View, swimmers: Swimmer[]): void {
  for (const c of coursesOf(level)) {
    if (!seen(c, view)) continue;
    if (reality === 'solar') drawRunning(ctx, c, time, effects, view, swimmers);
    else drawFrozen(ctx, c, time, effects, view, swimmers);
  }
}

export function drawRiversFront(ctx: Ctx, level: LevelData, view: View, time: number, effects: number): void {
  for (const c of coursesOf(level)) if (seen(c, view)) drawRunningFront(ctx, c, time, view, effects);
}
