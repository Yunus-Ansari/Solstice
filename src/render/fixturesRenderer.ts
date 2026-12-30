import { TILE_SIZE } from '../engine/constants';
import type { CrumbleBlockState, LevelData, Reality, TileType } from '../engine/types';

/** Things in the rooms that answer to the pilgrim: gates, levers, lamps and jars. */

type Ctx = CanvasRenderingContext2D;
const T = TILE_SIZE;
const TAU = Math.PI * 2;

const LOOK = {
  solar: {
    iron: '#1C1118', ironMid: '#3A2530', ironLit: '#C08E58', lit: '#FFDCA4', glow: '255,178,84', core: '#FFF4D2',
    stone: '#4B2C36', stoneDeep: '#1E1119', stoneLit: '#A8785A', clay: ['#B8775A', '#5A2F30'], band: '#F0C98A',
  },
  eclipse: {
    iron: '#070A20', ironMid: '#1B2450', ironLit: '#7C94D8', lit: '#D3E4FF', glow: '88,236,228', core: '#EFFFFD',
    stone: '#22305F', stoneDeep: '#080C26', stoneLit: '#6C82C4', clay: ['#6A7EC4', '#1F2A5E'], band: '#A9C6FF',
  },
};
type Look = (typeof LOOK)['solar'];

const hash = (c: number, r: number, k: number): number => {
  const v = Math.sin(c * 127.1 + r * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

interface Block {
  c0: number;
  r0: number;
  c1: number;
  r1: number;
}
const blocksOf = new WeakMap<LevelData, Map<TileType, Block[]>>();

/** Tiles of one kind that touch, as whole rectangles */
function blocks(level: LevelData, kind: TileType): Block[] {
  let all = blocksOf.get(level);
  if (!all) blocksOf.set(level, (all = new Map()));
  let list = all.get(kind);
  if (list) return list;
  list = [];
  const is = (c: number, r: number) => level.tiles[r]?.[c] === kind;
  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      if (!is(c, r) || is(c - 1, r) || is(c, r - 1)) continue;
      let c1 = c;
      while (is(c1 + 1, r)) c1++;
      let r1 = r;
      while (is(c, r1 + 1)) r1++;
      list.push({ c0: c, r0: r, c1, r1 });
    }
  }
  all.set(kind, list);
  return list;
}

/** One iron grille, standing or lying */
function grille(g: Ctx, look: Look, w: number, h: number): void {
  const upright = h >= w;
  const long = upright ? h : w;
  const wide = upright ? w : h;
  g.save();
  if (!upright) {
    g.translate(0, h);
    g.rotate(-Math.PI / 2);
  }
  const n = Math.max(3, Math.round(wide / 9));
  const step = wide / n;
  for (let i = 0; i < n; i++) {
    const x = step * (i + 0.5);
    g.fillStyle = look.iron;
    g.beginPath();
    g.moveTo(x - 2.1, 0);
    g.lineTo(x + 2.1, 0);
    g.lineTo(x + 2.1, long - 8);
    g.lineTo(x + 3.2, long - 7);
    g.lineTo(x, long);
    g.lineTo(x - 3.2, long - 7);
    g.lineTo(x - 2.1, long - 8);
    g.fill();
    g.fillStyle = look.ironLit;
    g.globalAlpha = 0.6;
    g.fillRect(x - 1.7, 0, 0.9, long - 8);
    g.globalAlpha = 1;
  }
  for (let y = 9; y < long - 10; y += 21) {
    g.fillStyle = look.iron;
    g.fillRect(0, y, wide, 5);
    g.fillStyle = look.ironLit;
    g.globalAlpha = 0.7;
    g.fillRect(0, y, wide, 1);
    g.globalAlpha = 1;
    for (let i = 0; i < n; i++) {
      g.beginPath();
      g.arc(step * (i + 0.5), y + 2.5, 1.3, 0, TAU);
      g.fill();
    }
  }
  g.restore();
}

const lifts = new WeakMap<LevelData, { lift: number; time: number }>();

export function drawGates(ctx: Ctx, level: LevelData, open: boolean, reality: Reality, time: number): void {
  const gates = blocks(level, 'LOCKED_GATE');
  const sealed = blocks(level, 'SEALED_GATE');
  if (gates.length + sealed.length === 0) return;
  const look = LOOK[reality];

  let s = lifts.get(level);
  // A gate that was already open when you came in is simply open
  if (!s || time < s.time || time - s.time > 0.5) lifts.set(level, (s = { lift: open ? 1 : 0, time }));
  s.lift = Math.max(0, Math.min(1, s.lift + (time - s.time) * (open ? 0.9 : -4)));
  s.time = time;
  const lift = s.lift * s.lift * (3 - 2 * s.lift);

  for (const b of gates) {
    const x = b.c0 * T;
    const y = b.r0 * T;
    const w = (b.c1 - b.c0 + 1) * T;
    const h = (b.r1 - b.r0 + 1) * T;
    const shake = s.lift > 0 && s.lift < 1 ? Math.sin(time * 70) * 0.8 : 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y - 1, w, h + 2);
    ctx.clip();
    if (h >= w) {
      ctx.translate(x + shake, y - lift * (h - 9));
      grille(ctx, look, w, h);
    } else {
      for (const side of [0, 1]) {
        ctx.save();
        ctx.translate(side ? x + w / 2 + (lift * w) / 2.3 : x + w / 2 - (lift * w) / 2.3, y + shake);
        ctx.scale(side ? -1 : 1, 1);
        ctx.translate(-w / 2, 0);
        grille(ctx, look, w / 2, h);
        ctx.restore();
      }
    }
    ctx.restore();
    if (lift < 1) {
      // The lock: a small sun that goes out as the gate lets go
      const cx = x + w / 2;
      const cy = y + h / 2 - (h >= w ? lift * h : 0);
      ctx.save();
      ctx.globalAlpha = 1 - lift;
      const shine = ctx.createRadialGradient(cx, cy, 5, cx, cy, 24);
      shine.addColorStop(0, `rgba(${look.glow},${0.42 + Math.sin(time * 2.2) * 0.1})`);
      shine.addColorStop(1, `rgba(${look.glow},0)`);
      ctx.fillStyle = shine;
      ctx.fillRect(cx - 24, cy - 24, 48, 48);
      ctx.fillStyle = look.iron;
      ctx.beginPath();
      ctx.arc(cx, cy, 8.4, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = look.ironLit;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = `rgba(${look.glow},0.95)`;
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = `rgba(${look.glow},0.8)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        ctx.moveTo(cx + Math.cos(a) * 4.6, cy + Math.sin(a) * 4.6);
        ctx.lineTo(cx + Math.cos(a) * 6.3, cy + Math.sin(a) * 6.3);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  for (const b of sealed) drawSealedDoor(ctx, b, look, time);
}

/** Old stone doors with a broken sun on them. What is behind them comes later. */
function drawSealedDoor(ctx: Ctx, b: Block, look: Look, time: number): void {
  const x = b.c0 * T;
  const y = b.r0 * T;
  const w = (b.c1 - b.c0 + 1) * T;
  const h = (b.r1 - b.r0 + 1) * T;
  ctx.save();
  ctx.translate(x, y);
  const face = ctx.createLinearGradient(0, 0, w, h);
  face.addColorStop(0, look.stone);
  face.addColorStop(1, look.stoneDeep);
  ctx.fillStyle = face;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = look.stoneLit;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(3.5, 3.5, w - 7, h - 7);
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = look.stoneDeep;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (h >= w) {
    ctx.moveTo(w / 2, 2);
    ctx.lineTo(w / 2, h - 2);
  } else {
    ctx.moveTo(2, h / 2);
    ctx.lineTo(w - 2, h / 2);
  }
  ctx.stroke();
  ctx.translate(w / 2, h / 2);
  const r = Math.min(11, Math.min(w, h) * 0.36);
  ctx.fillStyle = look.stoneDeep;
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r + 2.5, 0, TAU);
  ctx.fill();
  ctx.lineCap = 'round';
  ctx.strokeStyle = `rgba(${look.glow},${0.32 + Math.sin(time * 1.3) * 0.12})`;
  ctx.lineWidth = 1.6;
  // The two halves of the sun no longer meet
  ctx.beginPath();
  ctx.arc(-1.6, -1, r - 1.5, 2.2, 5.1);
  ctx.moveTo(1.6 + Math.cos(-0.9) * (r - 1.5), 1 + Math.sin(-0.9) * (r - 1.5));
  ctx.arc(1.6, 1, r - 1.5, -0.9, 1.9);
  ctx.moveTo(2, -r + 2);
  ctx.lineTo(-1.5, -2);
  ctx.lineTo(1.8, 1.5);
  ctx.lineTo(-1.6, r - 2);
  ctx.stroke();
  ctx.restore();
}

function drawLever(ctx: Ctx, look: Look, pulled: number, time: number): void {
  // At 0,0 on the floor. The handle leans left, and right once pulled
  const angle = -0.72 + pulled * 1.44;
  ctx.save();
  ctx.translate(0, -6);
  ctx.rotate(angle);
  ctx.strokeStyle = look.iron;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -25);
  ctx.stroke();
  ctx.strokeStyle = look.ironLit;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-0.9, -2);
  ctx.lineTo(-0.9, -24);
  ctx.stroke();
  const live = 1 - pulled;
  if (live > 0.02) {
    const shine = ctx.createRadialGradient(0, -29, 3, 0, -29, 19);
    shine.addColorStop(0, `rgba(${look.glow},${live * (0.5 + Math.sin(time * 2.6) * 0.12)})`);
    shine.addColorStop(1, `rgba(${look.glow},0)`);
    ctx.fillStyle = shine;
    ctx.fillRect(-19, -48, 38, 38);
  }
  ctx.fillStyle = look.iron;
  ctx.beginPath();
  ctx.arc(0, -29, 5.6, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = look.ironLit;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = live > 0.5 ? look.core : look.ironMid;
  ctx.beginPath();
  ctx.arc(0, -29, 2.7, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Stone foot with an iron slot
  const foot = ctx.createLinearGradient(0, -11, 0, 0);
  foot.addColorStop(0, look.stoneLit);
  foot.addColorStop(0.3, look.stone);
  foot.addColorStop(1, look.stoneDeep);
  ctx.fillStyle = foot;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(-11, -8);
  ctx.quadraticCurveTo(-10.5, -10.5, -7, -10.5);
  ctx.lineTo(7, -10.5);
  ctx.quadraticCurveTo(10.5, -10.5, 11, -8);
  ctx.lineTo(14, 0);
  ctx.fill();
  ctx.fillStyle = look.iron;
  ctx.beginPath();
  ctx.ellipse(0, -9.4, 7, 1.7, 0, 0, TAU);
  ctx.fill();
}

const flames = new Map<Reality, HTMLCanvasElement>();
function flameGlow(reality: Reality): HTMLCanvasElement {
  let c = flames.get(reality);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const paint = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    const rgb = LOOK[reality].glow;
    paint.addColorStop(0, `rgba(${rgb},0.6)`);
    paint.addColorStop(0.35, `rgba(${rgb},0.2)`);
    paint.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = paint;
    g.fillRect(0, 0, 128, 128);
    flames.set(reality, c);
  }
  return c;
}

function drawLamp(ctx: Ctx, look: Look, reality: Reality, lit: boolean, time: number, seed: number): void {
  // A bowl on a slender stand, at 0,0 on the floor
  ctx.fillStyle = look.iron;
  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.quadraticCurveTo(-3, -1.5, -1.7, -6);
  ctx.lineTo(-1.5, -20);
  ctx.lineTo(1.5, -20);
  ctx.lineTo(1.7, -6);
  ctx.quadraticCurveTo(3, -1.5, 8, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -13, 3.1, 1.7, 0, 0, TAU);
  ctx.fill();
  if (lit) {
    const flick = Math.sin(time * 9 + seed * 9) * 0.6 + Math.sin(time * 15.7 + seed * 4) * 0.4;
    const size = 118 + flick * 5;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(flameGlow(reality), -size / 2, -34 - size / 2, size, size);
    ctx.globalCompositeOperation = 'source-over';
    for (const [k, color] of [[1, `rgba(${look.glow},0.95)`], [0.58, look.core]] as const) {
      const h = (17 + flick * 1.6) * k;
      const w = 5.4 * k;
      const bend = flick * 1.3;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(bend, -26 - h);
      ctx.bezierCurveTo(w * 0.4, -26 - h * 0.62, w * 1.25, -26 - h * 0.36, w * 0.82, -26);
      ctx.quadraticCurveTo(0, -22.5, -w * 0.82, -26);
      ctx.bezierCurveTo(-w * 1.25, -26 - h * 0.4, -w * 0.2, -26 - h * 0.55, bend, -26 - h);
      ctx.fill();
    }
  } else {
    // A thread of old smoke
    ctx.strokeStyle = look.ironLit;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -27);
    ctx.bezierCurveTo(Math.sin(time * 1.1 + seed) * 4, -33, Math.sin(time * 0.9 + seed + 1) * 6, -38, Math.sin(time * 0.8 + seed + 2) * 7, -45);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = look.iron;
  ctx.beginPath();
  ctx.moveTo(-9, -27);
  ctx.quadraticCurveTo(-7.5, -19.5, 0, -19);
  ctx.quadraticCurveTo(7.5, -19.5, 9, -27);
  ctx.quadraticCurveTo(0, -24.6, -9, -27);
  ctx.fill();
  ctx.strokeStyle = lit ? look.lit : look.ironLit;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-9, -27);
  ctx.quadraticCurveTo(0, -24.6, 9, -27);
  ctx.stroke();
}

function drawJar(ctx: Ctx, look: Look, seed: number, time: number): void {
  const tall = seed > 0.62;
  const h = tall ? 25 : 18 + seed * 5;
  const w = tall ? 7.4 : 9.6;
  const clay = ctx.createLinearGradient(-w, 0, w, 0);
  clay.addColorStop(0, look.clay[1]);
  clay.addColorStop(0.36, look.clay[0]);
  clay.addColorStop(1, look.clay[1]);
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, 0);
    ctx.bezierCurveTo(-w * 1.15, -h * 0.28, -w * 1.12, -h * 0.66, -w * 0.42, -h * 0.82);
    ctx.lineTo(-w * 0.4, -h * 0.93);
    ctx.lineTo(w * 0.4, -h * 0.93);
    ctx.lineTo(w * 0.42, -h * 0.82);
    ctx.bezierCurveTo(w * 1.12, -h * 0.66, w * 1.15, -h * 0.28, w * 0.42, 0);
    ctx.closePath();
  };
  body();
  ctx.fillStyle = clay;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = look.band;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-w, -h * 0.62);
  ctx.quadraticCurveTo(0, -h * 0.57, w, -h * 0.62);
  ctx.moveTo(-w, -h * 0.34);
  ctx.quadraticCurveTo(0, -h * 0.29, w, -h * 0.34);
  for (let x = -w; x < w; x += 4) {
    ctx.moveTo(x, -h * 0.36);
    ctx.lineTo(x + 2, -h * 0.54);
    ctx.lineTo(x + 4, -h * 0.36);
  }
  ctx.stroke();
  ctx.restore();
  if (tall) {
    ctx.strokeStyle = look.clay[1];
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-w * 0.4, -h * 0.86);
    ctx.quadraticCurveTo(-w * 1.3, -h * 0.86, -w * 0.86, -h * 0.58);
    ctx.moveTo(w * 0.4, -h * 0.86);
    ctx.quadraticCurveTo(w * 1.3, -h * 0.86, w * 0.86, -h * 0.58);
    ctx.stroke();
  }
  ctx.fillStyle = look.clay[1];
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.94, w * 0.56, 1.9, 0, 0, TAU);
  ctx.fill();
  // Something glimmers inside
  ctx.fillStyle = `rgba(${look.glow},${0.4 + Math.sin(time * 2 + seed * 20) * 0.25})`;
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.94, w * 0.36, 1.1, 0, 0, TAU);
  ctx.fill();
}

export function drawFixtures(
  ctx: Ctx,
  level: LevelData,
  opts: {
    reality: Reality;
    time: number;
    view: { x: number; y: number; w: number; h: number };
    /** "room:col,row" keys */
    lamps: string[];
    leverPulled: boolean;
    leverAt: number;
    broken: Map<string, CrumbleBlockState>;
  }
): void {
  const { view, reality, time } = opts;
  const look = LOOK[reality];
  const c0 = Math.max(0, Math.floor(view.x / T) - 2);
  const c1 = Math.min(level.cols - 1, Math.ceil((view.x + view.w) / T) + 2);
  const r0 = Math.max(0, Math.floor(view.y / T) - 2);
  const r1 = Math.min(level.rows - 1, Math.ceil((view.y + view.h) / T) + 2);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const tile = level.tiles[r][c];
      if (tile !== 'LEVER' && tile !== 'LAMP' && tile !== 'JAR') continue;
      if (tile === 'JAR' && opts.broken.has(`${c},${r}`)) continue;
      ctx.save();
      ctx.translate((c + 0.5) * T, (r + 1) * T);
      if (tile === 'LEVER') {
        const t = Math.min(1, Math.max(0, (time - opts.leverAt) / 0.32));
        drawLever(ctx, look, opts.leverPulled ? 1 - (1 - t) ** 3 : 0, time);
      } else if (tile === 'LAMP') {
        drawLamp(ctx, look, reality, opts.lamps.includes(`${level.id}:${c},${r}`), time, hash(c, r, 1));
      } else {
        ctx.translate((hash(c, r, 2) - 0.5) * 8, 0);
        drawJar(ctx, look, hash(c, r, 3), time);
      }
      ctx.restore();
    }
  }
}
