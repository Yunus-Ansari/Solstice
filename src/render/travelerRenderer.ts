import type { PlayerState, Reality } from '../engine/types';
import { SEAT_HEIGHT } from './restSpotRenderer';

/**
 * The Traveler: a hooded pilgrim in an open cloak, carrying a lantern.
 *
 * Built from separate pieces (scarf, cloak, legs, arms, lantern, head) that move on their own.
 * Shapes and colors are prepared once and reused, so each frame only moves them.
 */

export interface TravelerColors {
  scarf: string;
  cloak: string;
}

/** How big the drawing is compared with the shapes below */
const SIZE = 0.9;
/** The body shapes are drawn squat, then stretched to a slimmer build */
const BODY_X = 0.96;
const BODY_Y = 1.17;
const HIP = -9.4;
const LEG = 4.45;

type Rgb = [number, number, number];
const toRgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const mix = (a: string, b: string, t: number): string => {
  const x = toRgb(a);
  const y = toRgb(b);
  return `#${x
    .map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0'))
    .join('')}`;
};

interface Paint {
  scarf: CanvasGradient;
  scarfLo: string;
  scarfDim: string;
  trim: string;
  hood: CanvasGradient;
  /** Inside of the hood, seen round the face */
  lining: CanvasGradient;
  /** Light along the top of the hood */
  rim: string;
  cloakOut: CanvasGradient;
  cloakIn: string;
  fold: string;
  tunic: CanvasGradient;
  tunicHi: string;
  tunicLo: string;
  leg: string;
  legBack: string;
  boot: string;
  bootBack: string;
  eye: string;
  glow: HTMLCanvasElement;
}

const paints = new Map<string, Paint>();

function paintFor(ctx: CanvasRenderingContext2D, c: TravelerColors, reality: Reality): Paint {
  const key = `${reality}${c.scarf}${c.cloak}`;
  const known = paints.get(key);
  if (known) return known;

  const sun = reality === 'solar';
  const hi = sun ? mix(c.cloak, '#D592A4', 0.38) : mix(c.cloak, '#FFFFFF', 0.72);
  const mid = sun ? mix(c.cloak, '#B0637F', 0.13) : mix(c.cloak, '#8FA8E0', 0.34);
  const lo = sun ? mix(c.cloak, '#05020A', 0.5) : mix(c.cloak, '#3F57A0', 0.66);
  const scarfLo = sun ? mix(c.scarf, '#8A3F10', 0.42) : mix(c.scarf, '#0B4F80', 0.5);
  const grad = (x0: number, y0: number, x1: number, y1: number, ...stops: string[]) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
  };

  const glow = document.createElement('canvas');
  glow.width = glow.height = 64;
  const g2 = glow.getContext('2d')!;
  const light = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
  const rgb = toRgb(c.scarf).join(',');
  light.addColorStop(0, `rgba(${rgb},0.62)`);
  light.addColorStop(0.45, `rgba(${rgb},0.2)`);
  light.addColorStop(1, `rgba(${rgb},0)`);
  g2.fillStyle = light;
  g2.fillRect(0, 0, 64, 64);

  const tunicHi = sun ? '#F3E2C2' : '#5573C4';
  const tunicLo = sun ? '#B98F72' : '#26376F';
  const paint: Paint = {
    scarf: grad(0, -24, 0, -17, c.scarf, scarfLo),
    scarfLo,
    scarfDim: sun ? '#A8896C' : '#4C7C8C',
    trim: sun ? mix(c.scarf, '#C98A32', 0.25) : c.scarf,
    hood: grad(-6, -39, 5, -21, hi, mid, lo),
    lining: grad(0, -34, 0, -21, sun ? '#4A1226' : '#1A2A74', sun ? '#93323C' : '#3F66CC'),
    rim: sun ? '#E9B98C' : '#FFFFFF',
    cloakOut: grad(-9, -19, -3, -5, hi, mid, lo),
    cloakIn: sun ? mix(c.cloak, '#3A1022', 0.3) : mix(c.cloak, '#33498F', 0.74),
    fold: lo,
    tunic: grad(-4, 0, 4, 0, tunicLo, tunicHi, tunicHi),
    tunicHi,
    tunicLo,
    leg: sun ? '#D9B793' : '#8BA2E0',
    legBack: sun ? '#A8806A' : '#5D76BC',
    boot: sun ? '#1C101D' : '#DCE7FF',
    bootBack: sun ? '#2A1828' : '#A9BBE6',
    eye: sun ? '#FFF4D0' : '#BFFFF9',
    glow,
  };
  if (paints.size > 24) paints.clear();
  paints.set(key, paint);
  return paint;
}

let shapes: Record<
  | 'hood' | 'hoodFolds' | 'hoodLight' | 'hoodRim' | 'lining' | 'face' | 'wrap' | 'wrapEdge' | 'gem' | 'torso' | 'boot'
  | 'roof' | 'cage' | 'base' | 'sunCore' | 'moonCore',
  Path2D
> | null = null;

function getShapes() {
  if (shapes) return shapes;
  const moonCore = new Path2D();
  moonCore.arc(0, 4, 2.1, 0.6, 5.4);
  moonCore.arc(1.1, 3.6, 1.5, 5, 1, true);
  const sunCore = new Path2D();
  sunCore.ellipse(0, 4, 1.4, 2, 0, 0, Math.PI * 2);
  shapes = {
    hood: new Path2D(
      'M7.9 -25.2C8.9 -32 5.2 -37 -.4 -37C-6.2 -37 -9.4 -32.6 -9.4 -27.4C-9.4 -24.6 -9.8 -22 -11.2 -19.4C-8.4 -17.6 -5 -18.4 -3 -20.6L6 -21.8C7.1 -22.6 7.7 -23.6 7.9 -25.2Z'
    ),
    // Folds are areas of shade that narrow to a point, not lines
    hoodFolds: new Path2D(
      'M-8.9 -30C-8.2 -27 -8.4 -23.4 -10.6 -19.2C-9.6 -18.6 -8.8 -18.4 -8 -18.4C-6.8 -21.6 -6.8 -26 -7.2 -31.4C-7.7 -31.2 -8.4 -30.8 -8.9 -30ZM-5.2 -35.4C-6.4 -31 -5.6 -25.4 -6.6 -18.6C-5.6 -18.8 -4.8 -19.2 -4.2 -19.6C-3.8 -24.6 -4.6 -30 -3 -36C-3.8 -36 -4.6 -35.8 -5.2 -35.4Z'
    ),
    hoodLight: new Path2D(
      'M-6.8 -34.2C-7.4 -29.6 -6.4 -24.4 -7.4 -18.5L-6.4 -18.6C-5.6 -24.6 -6.4 -30 -5.4 -35.2C-5.9 -35 -6.4 -34.7 -6.8 -34.2Z'
    ),
    hoodRim: new Path2D(
      'M-8.8 -30.4C-7.6 -34.6 -4.3 -36.8 -.4 -36.7C2.8 -36.6 5.2 -35 6.6 -32.2C4.7 -34.6 2.4 -35.7 -.4 -35.9C-4 -36 -6.9 -34.2 -8.8 -30.4Z'
    ),
    lining: new Path2D(
      'M3.4 -21.9C-.2 -22 -2.7 -24 -2.7 -27.6C-2.7 -32 .6 -34 3.6 -33.7C6.9 -33 8.4 -29.8 8 -26.3C7.6 -23.5 5.6 -21.8 3.4 -21.9Z'
    ),
    face: new Path2D(
      'M-1.8 -27.4C-1.8 -31.8 1 -33.6 3.6 -33.2C6.8 -32.6 8.2 -29.6 7.8 -26.4C7.4 -23.6 5.4 -22.2 3.2 -22.3C.4 -22.4 -1.8 -24.4 -1.8 -27.4Z'
    ),
    wrap: new Path2D(
      'M-6.8 -20.2Q0 -15.8 7 -19.8Q7.9 -22.6 5.6 -23.6L-5.6 -23.6Q-7.9 -22.4 -6.8 -20.2Z'
    ),
    wrapEdge: new Path2D('M-6 -20.6Q0 -17.6 6.4 -20.8'),
    gem: new Path2D('M1.6 -20.4L3.3 -18.4L1.6 -16.2L-.1 -18.4Z'),
    torso: new Path2D('M-3.5 -21C-4.2 -17 -3.2 -14 -2.8 -11.6L3 -11.6C3.6 -14 4.4 -17 3.7 -21Z'),
    boot: new Path2D('M-1.3 -1.1L1.1 -1.1Q3.6 -.4 3.5 1.1L-1.3 1.1Z'),
    roof: new Path2D('M-2.6 1.6Q0 -1.8 2.6 1.6Z'),
    cage: new Path2D(
      'M-2.5 1.6Q-3.3 4 -1.8 6.6L1.8 6.6Q3.3 4 2.5 1.6'
    ),
    base: new Path2D('M-2.1 6.5h4.2v1h-4.2z'),
    sunCore,
    moonCore,
  };
  return shapes;
}

/** Remembers how far each movement has got, so poses melt into each other instead of snapping. */
interface Motion {
  time: number;
  still: number;
  run: number;
  rise: number;
  fall: number;
  dash: number;
  /** 1 while dashing, then fades: the short stop after a dash */
  brake: number;
  swim: number;
  /** In water: 1 while going somewhere, 0 while treading water */
  glide: number;
  /** In water: how far the body has tipped towards where it swims */
  aim: number;
  /** In water: where the arm and legs are in their stroke */
  stroke: number;
  wall: number;
  tilt: number;
  turn: number;
  think: number;
  sway: number;
  lift: number;
  swing: number;
  swingV: number;
}
const motions = new WeakMap<PlayerState, Motion>();

/** How far the body tips over in a dash: flat when level, head first when going down at an angle */
function dashLean(dirX: number, dirY: number): number {
  if (Math.abs(dirX) < 0.1) return 0;
  return Math.sign(dirX) * (dirY < -0.1 ? 0.62 : dirY > 0.1 ? 1.3 : 0.98);
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** 0 to 1 while `t` is between a and b, with soft ends */
const during = (t: number, a: number, b: number) =>
  t > a && t < b ? Math.min(1, (t - a) / 0.25, (b - t) / 0.25) : 0;

/** Seconds between two rounds of looking about while standing still */
const IDLE_LOOP = 11;

function updateMotion(player: PlayerState, time: number, look: number): Motion {
  let m = motions.get(player);
  if (!m || time < m.time || time - m.time > 1) {
    m = {
      time, still: 0, run: 0, rise: 0, fall: 0, dash: 0, brake: 0, swim: 0, glide: 0, aim: 0, stroke: 0, wall: 0,
      tilt: 0, turn: 1, think: 0, sway: 0, lift: 0, swing: 0, swingV: 0,
    };
    motions.set(player, m);
  }
  const dt = Math.min(0.05, time - m.time);
  m.time = time;
  if (dt <= 0) return m;

  const speed = Math.abs(player.vx);
  const sit = player.sitting ?? 0;
  const dashing = player.dashTimer > 0;
  const swimming = player.inWater && !dashing;
  const air = !player.grounded && !swimming && !dashing && !player.wallSliding;
  const still = player.grounded && speed < 14 && !swimming && !dashing && sit === 0;
  const ease = (now: number, want: number, rate: number) =>
    now + (want - now) * (1 - Math.exp(-rate * dt));

  m.still = still && Math.abs(look) < 0.1 ? m.still + dt : 0;
  m.run = ease(m.run, player.grounded && sit === 0 && !dashing ? clamp(speed / 110, 0, 1) : 0, 16);
  m.rise = ease(m.rise, air && player.vy < 0 ? 1 : 0, 18);
  m.fall = ease(m.fall, air && player.vy >= 0 ? clamp(0.35 + player.vy / 320, 0, 1) : 0, 11);
  m.dash = ease(m.dash, dashing ? 1 : 0, dashing ? 60 : 15);
  m.brake = dashing ? 1 : ease(m.brake, 0, player.grounded ? 9 : 14);
  const slide = dashing ? 0 : m.brake * Math.abs(player.dashDirX);
  m.swim = ease(m.swim, swimming ? 1 : 0, 10);
  // Drifting down slowly is not swimming
  const swimY = player.grounded || Math.abs(player.vy) < 85 ? 0 : player.vy;
  const going = swimming ? clamp((Math.hypot(player.vx, swimY) - 25) / 90, 0, 1) : 0;
  m.glide = ease(m.glide, going, 7);
  // Head towards the way it goes: upright going up, lying flat going across, tipped over going down
  const way = Math.abs(player.vx) < 20 ? (swimY > 0 ? player.facing * 2.5 : 0) : Math.atan2(player.vx, -swimY);
  const wade = player.grounded ? 0.3 : 1;
  m.aim = ease(m.aim, going * clamp(way, -2.5, 2.5) * 0.8 * wade + (1 - going) * player.facing * 0.1 * wade, 7);
  m.stroke += dt * (3.2 + m.glide * 4.4);
  m.wall = ease(m.wall, player.wallSliding ? 1 : 0, 18);

  // Standing still: look behind, look ahead, then lift a hand to the chin and think
  const t = m.still % IDLE_LOOP;
  const behind = Math.max(during(t, 1.8, 3.4), during(t, 9.2, 10.1));
  m.think = ease(m.think, during(t, 5, 8.2), 7);
  // On a wall: look over the shoulder, to where a jump would go
  m.turn = ease(m.turn, player.wallSliding ? -1 : 1 - 2 * behind, 13);
  // Up is negative, like the camera
  const headTilt = clamp(look, -1, 1) * 0.46;
  const airTilt = m.fall * 0.16 - m.rise * 0.12 + m.wall * 0.2;
  const lookAhead = m.swim * Math.max(0, m.aim * player.facing) * 0.5;
  m.tilt = ease(m.tilt, headTilt + airTilt - lookAhead - m.think * 0.14 + sit * 0.12 - (dashing ? Math.abs(dashLean(player.dashDirX, player.dashDirY)) * 0.6 : 0), dashing ? 34 : 11);

  // Cloth and lantern lag behind the movement
  const ahead = player.vx * player.facing;
  const inWater = 1 - m.swim * 0.75;
  m.sway = ease(m.sway, dashing ? Math.abs(player.dashDirX) * 0.74 : clamp(ahead / 330, -0.35, 0.78) * inWater - slide * 0.55 + m.wall * 0.42, dashing ? 40 : 9);
  m.lift = ease(m.lift, player.wallSliding ? 0.8 : clamp(player.grounded ? 0 : player.vy / 420, -0.35, 1), 8);
  const pull = clamp(-ahead / 260, -1, 1) * 0.75;
  m.swingV += ((pull - m.swing) * 90 - m.swingV * 7) * dt;
  m.swing = clamp(m.swing + m.swingV * dt, -1.3, 1.3);
  return m;
}

function line(ctx: CanvasRenderingContext2D, pts: number[], color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
}

interface Foot {
  x: number;
  y: number;
  angle: number;
}

function drawLeg(
  ctx: CanvasRenderingContext2D,
  paint: Paint,
  hipX: number,
  foot: Foot,
  back: boolean
): void {
  // Bend the knee forward so thigh and shin always meet
  const dx = foot.x - hipX;
  const dy = foot.y - HIP;
  const reach = Math.min(LEG * 1.98, Math.hypot(dx, dy) || 0.01);
  const a = Math.atan2(dy, dx);
  const bend = Math.acos(clamp(reach / (2 * LEG), -1, 1));
  const kx = hipX + Math.cos(a - bend) * LEG;
  const ky = HIP + Math.sin(a - bend) * LEG;
  const fx = hipX + Math.cos(a) * reach;
  const fy = HIP + Math.sin(a) * reach;
  const boot = back ? paint.bootBack : paint.boot;

  line(ctx, [hipX, HIP, kx, ky, fx, fy], back ? paint.legBack : paint.leg, 2.35);
  const cx = kx + (fx - kx) * 0.42;
  const cy = ky + (fy - ky) * 0.42;
  line(ctx, [cx, cy, fx, fy], boot, 2.7);
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(foot.angle);
  ctx.fillStyle = boot;
  ctx.fill(getShapes().boot);
  ctx.restore();
  const l = Math.hypot(fx - kx, fy - ky) || 1;
  const nx = (-(fy - ky) / l) * 1.5;
  const ny = ((fx - kx) / l) * 1.5;
  line(ctx, [cx + nx, cy + ny, cx - nx, cy - ny], paint.trim, 0.75);
}

function poseFeet(player: PlayerState, m: Motion, time: number): [Foot, Foot] {
  const sit = player.sitting ?? 0;
  const stride = (phase: number): Foot => {
    const x = Math.cos(phase) * 7.3;
    const lift = Math.max(0, -Math.sin(phase));
    return { x: x + 0.4, y: -1.1 - lift * 3.9, angle: lift * (0.55 - x / 11) };
  };
  const phase = player.runCycle * 1.55;
  const front: Foot = { x: 2.1, y: -1.1, angle: 0 };
  const back: Foot = { x: -2.4, y: -1.1, angle: 0 };
  const to = (f: Foot, g: Foot, k: number) => {
    f.x += (g.x - f.x) * k;
    f.y += (g.y - f.y) * k;
    f.angle += (g.angle - f.angle) * k;
  };
  to(front, stride(phase), m.run);
  to(back, stride(phase + Math.PI), m.run);
  to(front, { x: 4.2, y: -4.6, angle: 0.25 }, m.rise);
  to(back, { x: -4.6, y: -2.2, angle: 1 }, m.rise);
  const paddle = Math.sin(time * 9) * 0.7;
  to(front, { x: 3.4, y: -2.6 + paddle, angle: 0.35 }, m.fall);
  to(back, { x: -3.8, y: -3.4 - paddle, angle: 0.75 }, m.fall);
  // Swimming: quick kicks with pointed toes. Treading water: slow, wide circles
  const kick = Math.sin(m.stroke * 2) * 3.2;
  const round = m.stroke * 1.3;
  const g = m.glide;
  to(front, { x: (1.6 + Math.sin(round) * 2.6) * (1 - g) + (0.2 + kick) * g, y: (-3 + Math.cos(round) * 1.3) * (1 - g) - 0.7 * g, angle: 0.7 + g * 0.55 }, m.swim);
  to(back, { x: (-2.4 - Math.sin(round) * 2.6) * (1 - g) + (-1 - kick) * g, y: (-3 - Math.cos(round) * 1.3) * (1 - g) - 0.9 * g, angle: 0.8 + g * 0.5 }, m.swim);
  const wall = player.wallDir * player.facing || 1;
  // Both soles braced against the stone, shaking a little on the way down
  const rub = Math.sin(time * 31) * 0.35;
  to(front, { x: 8.3 * wall, y: -7 + rub, angle: -1.2 * wall }, m.wall);
  to(back, { x: 6.6 * wall, y: -2.8 - rub, angle: -1.05 * wall }, m.wall);
  // Dashing: legs stretched out behind. Afterwards the front foot plants to stop
  to(front, { x: 0.6, y: -2.2, angle: 1.1 }, m.dash);
  to(back, { x: -3.4, y: -1.2, angle: 1.4 }, m.dash);
  if (player.grounded) {
    const stop = m.brake * (1 - m.dash) * Math.abs(player.dashDirX) * (1 - m.run * 0.5);
    to(front, { x: 6.4, y: -1.1, angle: -0.2 }, stop);
    to(back, { x: -3.6, y: -1.1, angle: 0.3 }, stop);
  }
  if (sit > 0) {
    const swing = Math.sin(time * 1.7) * 0.9;
    to(front, { x: 2.8 + swing, y: -1.3, angle: 0.12 }, sit);
    to(back, { x: -1.2 - swing, y: -1.5, angle: 0.12 }, sit);
  }
  return [front, back];
}

/** Moves a point of the cloak: nothing at the shoulders, the most at the hem. */
type Bend = (x: number, y: number) => [number, number];

function makeBend(m: Motion, time: number, sit: number): Bend {
  // Under water the cloth floats up and rolls slowly
  const dry = 1 - m.swim;
  const afloat = m.swim * (1 - m.glide * 0.8);
  const wind = 0.55 + m.run * 0.7 + m.dash * 0.8 + m.fall * 0.8 + m.swim * (2.1 - m.glide * 0.6) + m.wall * 0.9;
  const speed = 2.1 + (m.run * 7 + m.dash * 9 + m.fall * 8 + m.wall * 11) * dry + m.swim * (0.9 + m.glide * 2.2);
  const flare = m.fall * 0.34 + afloat * 0.42 + sit * 0.12 - m.rise * 0.16;
  return (x, y) => {
    const h = clamp((-20.8 - y) / -18, 0, 1.1);
    const wave = Math.sin(time * speed - h * 2.6 + x * 0.32) * wind * h * h;
    return [
      x * (1 + flare * h) - m.sway * 17.5 * h * (0.55 + 0.45 * h) + wave,
      y - Math.max(0, m.lift * (1 - m.swim), afloat * 0.75) * 6.4 * h * h - m.sway * m.sway * 3.4 * h - sit * 5 * h + wave * 0.35,
    ];
  };
}

function cloth(ctx: CanvasRenderingContext2D, bend: Bend, pts: number[], close = true): void {
  // x,y pairs: the first is a start, then L (2 numbers) or Q (4 numbers) marked by NaN
  ctx.beginPath();
  let i = 2;
  const s = bend(pts[0], pts[1]);
  ctx.moveTo(s[0], s[1]);
  while (i < pts.length) {
    if (Number.isNaN(pts[i])) {
      const c = bend(pts[i + 1], pts[i + 2]);
      const e = bend(pts[i + 3], pts[i + 4]);
      ctx.quadraticCurveTo(c[0], c[1], e[0], e[1]);
      i += 5;
    } else {
      const e = bend(pts[i], pts[i + 1]);
      ctx.lineTo(e[0], e[1]);
      i += 2;
    }
  }
  if (close) ctx.closePath();
}

const Q = NaN;
const INSIDE = [
  -4, -20.6, Q, -9.4, -12, -11.4, -2.8, -8.6, -4.4, -6.4, -2.4, -3.6, -4.2, -1, -2.6, 2, -4.2,
  4.8, -2.6, 8.6, -3.6, Q, 8.4, -13, 4, -20.6,
];
const BACK_FLAP = [
  -4.4, -20.8, Q, -9.8, -12, -11.6, -2.6, -8.6, -4.4, -6.4, -2, -4, -4, Q, -4.4, -14, -1.2, -20.4,
];
const FLAP_FOLD = [-5, -19, Q, -8.6, -11, -9.6, -3.8, -8.6, -4.4, -7.9, -3.6, Q, -7.4, -11, -4.6, -19];

function drawScarf(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  paint: Paint,
  colors: TravelerColors,
  time: number,
  drop: number
): void {
  const nodes = player.scarf;
  const n = nodes.length;
  if (n < 3) return;
  const ready = player.dashAvailable;
  ctx.globalAlpha *= ready ? 1 : 0.7;
  // Two tails: the lower one hangs shorter, darker and a little behind
  for (const tail of [1, 0]) {
    const last = tail ? n - 2 : n - 1;
    const width = tail ? 3.8 : 5.2;
    const left: number[] = [];
    const right: number[] = [];
    for (let i = 0; i <= last; i++) {
      const p = nodes[i];
      const a = nodes[Math.max(0, i - 1)];
      const b = nodes[Math.min(n - 1, i + 1)];
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const u = i / last;
      const w = width * 0.5 * (1 - u) * (0.72 + 0.6 * Math.sin(Math.min(1, u * 1.5) * Math.PI));
      const nx = (-(b.y - a.y) / l) * w;
      const ny = ((b.x - a.x) / l) * w;
      const flutter = Math.sin(time * 6 - i * 0.9 + tail * 1.7) * u * 1.3;
      const y = p.y - 3.4 * (1 - u) + drop + tail * u * 4.6 + flutter;
      left.push(p.x + nx, y + ny);
      right.push(p.x - nx, y - ny);
    }
    ctx.beginPath();
    ctx.moveTo(left[0], left[1]);
    for (let i = 2; i < left.length - 2; i += 2) {
      ctx.quadraticCurveTo(left[i], left[i + 1], (left[i] + left[i + 2]) / 2, (left[i + 1] + left[i + 3]) / 2);
    }
    ctx.lineTo(left[left.length - 2], left[left.length - 1]);
    for (let i = right.length - 4; i > 0; i -= 2) {
      ctx.quadraticCurveTo(right[i], right[i + 1], (right[i] + right[i - 2]) / 2, (right[i + 1] + right[i - 1]) / 2);
    }
    ctx.lineTo(right[0], right[1]);
    ctx.closePath();
    ctx.fillStyle = !ready ? paint.scarfDim : tail ? paint.scarfLo : colors.scarf;
    ctx.fill();
  }
}

function drawLantern(
  ctx: CanvasRenderingContext2D,
  paint: Paint,
  reality: Reality,
  time: number
): void {
  const s = getShapes();
  const r = 10.5 + Math.sin(time * 5.1) * 0.5 + Math.sin(time * 12.7) * 0.25;
  ctx.drawImage(paint.glow, -r, 3.6 - r, r * 2, r * 2);
  line(ctx, [0, -2.4, 0, 0], paint.trim, 0.6);
  ctx.fillStyle = '#231728';
  ctx.strokeStyle = paint.trim;
  ctx.lineWidth = 0.45;
  ctx.fill(s.roof);
  ctx.stroke(s.roof);
  ctx.fillStyle = paint.eye;
  ctx.fill(reality === 'solar' ? s.sunCore : s.moonCore);
  ctx.strokeStyle = '#231728';
  ctx.lineWidth = 0.7;
  ctx.stroke(s.cage);
  ctx.fillStyle = '#231728';
  ctx.fill(s.base);
  ctx.strokeStyle = paint.trim;
  ctx.lineWidth = 0.35;
  ctx.stroke(s.base);
}

function drawHead(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  paint: Paint,
  m: Motion,
  time: number
): void {
  const s = getShapes();
  const sit = player.sitting ?? 0;
  ctx.save();
  ctx.translate(0.3, -24.2);
  ctx.scale(0.83, 0.83);
  ctx.translate(0, 20.6);

  ctx.fillStyle = paint.scarf;
  ctx.fill(s.wrap);
  ctx.strokeStyle = paint.scarfLo;
  ctx.lineWidth = 0.6;
  ctx.stroke(s.wrapEdge);

  // The head turns around the neck
  ctx.save();
  ctx.translate(-0.5, -22);
  ctx.rotate(m.tilt * (m.turn < 0 ? -1 : 1));
  const side = m.turn < 0 ? -1 : 1;
  const turned = Math.abs(m.turn);
  ctx.scale(side * (0.82 + turned * 0.18), 1);
  ctx.translate(0.5, 22);
  ctx.fillStyle = paint.hood;
  ctx.fill(s.hood);
  const full = ctx.globalAlpha;
  ctx.globalAlpha = full * 0.5;
  ctx.fillStyle = paint.fold;
  ctx.fill(s.hoodFolds);
  ctx.fillStyle = paint.rim;
  ctx.globalAlpha = full * 0.1;
  ctx.fill(s.hoodLight);
  ctx.globalAlpha = full * 0.75;
  ctx.fill(s.hoodRim);
  ctx.globalAlpha = full;

  // The face slides across the hood while turning, and up or down with the look
  ctx.translate((turned - 1) * 3.4, clamp(m.tilt, -0.5, 0.5) * 1.6);
  ctx.fillStyle = paint.lining;
  ctx.fill(s.lining);
  // The dark of the face sits a little deeper than the edge of the hood
  ctx.save();
  ctx.translate(0.82, -1.85);
  ctx.scale(0.9, 0.93);
  ctx.fillStyle = '#08060C';
  ctx.fill(s.face);
  ctx.restore();
  ctx.strokeStyle = paint.trim;
  ctx.lineWidth = 0.66;
  ctx.stroke(s.lining);

  const blink = time % 3.7 > 3.58 || (sit === 1 && time % 7 < 5.4);
  ctx.fillStyle = player.dashAvailable ? paint.eye : '#94A3B8';
  if (!blink) {
    ctx.globalAlpha *= 0.55;
    ctx.drawImage(paint.glow, -3.4, -34.2, 13.6, 13.6);
    ctx.globalAlpha /= 0.55;
  }
  const ey = -27.4 + m.tilt * 2.2;
  const open = blink ? 0.4 : 2.05 - m.think * 0.55;
  ctx.beginPath();
  ctx.ellipse(1.7, ey, 1.05, open, blink ? 0 : 0.12, 0, Math.PI * 2);
  ctx.ellipse(5.2, ey, 1.05, open, blink ? 0 : -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // The clasp glows while a dash is ready
  if (player.dashAvailable) ctx.drawImage(paint.glow, -3.4, -23.4, 10, 10);
  ctx.fillStyle = player.dashAvailable ? paint.eye : '#1A1020';
  ctx.fill(s.gem);
  ctx.strokeStyle = player.dashAvailable ? paint.trim : '#94A3B8';
  ctx.lineWidth = 0.5;
  ctx.stroke(s.gem);
  ctx.restore();
}

/**
 * Draws the Traveler standing at the bottom-center of the player's box.
 * `look` is -1 (looking up) to 1 (looking down).
 */
export function drawTraveler(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  colors: TravelerColors,
  reality: Reality,
  time: number,
  look = 0
): void {
  const paint = paintFor(ctx, colors, reality);
  const s = getShapes();
  const m = updateMotion(player, time, look);
  const sit = player.sitting ?? 0;
  const drop = sit * (8.2 - (SEAT_HEIGHT - 1));

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.save();
  drawScarf(ctx, player, paint, colors, time, drop);
  ctx.restore();

  const breath = Math.sin(time * 2.2) * (1 - m.run) * (1 - m.dash);
  const step = Math.abs(Math.sin(player.runCycle * 1.55)) * m.run;
  ctx.translate(player.x + player.w / 2, player.y + player.h);

  if (player.grounded && sit === 0) {
    ctx.fillStyle = player.onIce ? 'rgba(186, 230, 253, 0.5)' : 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(0, drop);
  // Lean into the movement
  let lean = clamp(player.vx / 1500, -0.17, 0.17) * (1 - m.dash);
  if (m.swim > 0.01) lean += m.swim * (m.aim + Math.sin(m.stroke) * 0.06);
  // Hanging close to the wall, a little away from it at the top
  const grip = player.wallDir * m.wall;
  ctx.translate(grip * 2.4, 0);
  lean += -grip * 0.07 + dashLean(player.dashDirX, player.dashDirY) * m.dash;
  if (player.grounded) lean -= player.dashDirX * 0.24 * m.brake * (1 - m.dash);
  // In the air the body turns around its middle, on the ground around the feet
  const pivot = Math.max(12 * m.swim, 13 * m.dash);
  ctx.translate(0, -pivot);
  if (m.dash > 0.01) {
    // Stretched along the way it flies
    const way = Math.atan2(player.dashDirY, player.dashDirX);
    ctx.rotate(way);
    ctx.scale(1 + m.dash * 0.16, 1 - m.dash * 0.1);
    ctx.rotate(-way);
  }
  ctx.rotate(lean);
  ctx.translate(0, pivot);
  ctx.scale(
    player.facing * SIZE * (1 + (player.squashX - 1) * (1 - m.dash)),
    SIZE * (1 + (player.squashY - 1) * (1 - m.dash))
  );

  // The body: everything between the neck and the ground
  const bend = makeBend(m, time, sit);
  const [front, back] = poseFeet(player, m, time);
  const bob = step * 1.5 + breath * 0.22;
  ctx.save();
  ctx.scale(BODY_X, BODY_Y);
  cloth(ctx, bend, INSIDE);
  ctx.fillStyle = paint.cloakIn;
  ctx.fill();
  ctx.strokeStyle = paint.trim;
  ctx.lineWidth = 0.4;
  ctx.stroke();

  // Far arm swings against the legs; one arm reaches up in a fall
  const swingArm = Math.cos(player.runCycle * 1.55) * m.run;
  // Swimming it pulls in full circles past the head and back to the hip
  const pull = m.stroke;
  const armX = (-4.6 + Math.cos(pull) * 3.4) * (1 - m.glide) + (-2.4 + Math.sin(pull) * 7.4) * m.glide;
  const armY = (-12 + Math.sin(pull) * 2) * (1 - m.glide) + (-17.4 - Math.cos(pull) * 8.6) * m.glide;
  let hx = -4.2 - m.wall * 2.6 - m.run * 1.6 + swingArm * 3.4 - m.fall * 4.2 - m.dash * 4;
  let hy = -10.8 - m.run * 1.4 - m.fall * 8.4 - m.dash * 2.4;
  hx += (armX - hx) * m.swim;
  hy += (armY - hy) * m.swim;
  line(ctx, [-2.8, -17.8 - bob, (-2.8 + hx) / 2 - 1.4, (-17.8 + hy) / 2 + 0.6, hx, hy], paint.tunicLo, 2.1);
  line(ctx, [hx, hy, hx + (hx + 2.8) * 0.12, hy + 0.7], paint.bootBack, 2.3);

  drawLeg(ctx, paint, -1.4, back, true);
  drawLeg(ctx, paint, 1.4, front, false);

  ctx.translate(0, -bob);
  ctx.fillStyle = paint.tunic;
  ctx.fill(s.torso);
  // Tunic skirt follows the knees
  const kick = m.run * Math.cos(player.runCycle * 1.55);
  const wide = Math.abs(kick) * 1.5 + m.fall * 1.2 + m.rise * 0.9;
  ctx.beginPath();
  ctx.moveTo(-2.9, -12);
  ctx.lineTo(-4.7 - wide - m.dash * 1.4, -7.2 - wide * 0.4);
  ctx.lineTo(-2.3 - m.dash, -7.9);
  ctx.lineTo(-0.1 - m.dash, -6.4 - m.fall * 0.6);
  ctx.lineTo(2.1, -7.9);
  ctx.lineTo(4.7 + wide * 0.5 - m.dash * 1.2, -7 - wide * 0.5);
  ctx.lineTo(3.1, -12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = paint.trim;
  ctx.lineWidth = 0.45;
  ctx.stroke();
  line(ctx, [1.4, -17, 1.3, -12.6], paint.trim, 0.6);
  ctx.fillStyle = '#1A1020';
  ctx.fillRect(-3, -12.6, 6.2, 1.4);
  ctx.strokeStyle = paint.trim;
  ctx.lineWidth = 0.6;
  ctx.strokeRect(0.4, -12.8, 1.9, 1.8);

  // The cloak in front of the body, open at the middle
  cloth(ctx, bend, BACK_FLAP);
  ctx.fillStyle = paint.cloakOut;
  ctx.fill();
  ctx.strokeStyle = paint.trim;
  ctx.lineWidth = 0.5;
  ctx.stroke();
  const full = ctx.globalAlpha;
  ctx.globalAlpha = full * 0.5;
  cloth(ctx, bend, FLAP_FOLD);
  ctx.fillStyle = paint.fold;
  ctx.fill();
  ctx.globalAlpha = full;
  // The near side blows away behind the body as soon as there is wind
  const near = clamp(1 - Math.abs(m.sway) * 4.5 - m.swim, 0, 1);
  if (near > 0.04) {
    const e = 4.4 + 4.6 * near;
    const f = 3.6 + 3 * near;
    cloth(ctx, bend, [4.6, -20.8, Q, e - 0.4, -12, e, -3.2, f, -4.8, Q, f - 0.2, -14, 3.4, -20.2]);
    ctx.fillStyle = paint.cloakOut;
    ctx.fill();
    ctx.strokeStyle = paint.trim;
    ctx.lineWidth = 0.55;
    ctx.stroke();
  }

  // Lantern arm. While thinking, the lantern is lowered and the hand goes to the chin
  const reach = m.wall * (player.wallDir === player.facing ? 1 : 0);
  // In water the light goes first
  const lead = m.swim * m.glide;
  const gx = 8.8 - lead * 1.6 + reach * 1.5 + m.dash * 0.4 - m.rise * 0.8 + m.fall * 0.6 - sit * 2;
  const gy = -15.6 - lead * 7.4 - reach * 7.6 - m.dash * 3.4 - m.fall * 4.4 + m.rise * 1.6 + Math.sin(player.runCycle * 3.1) * 0.5 * m.run + sit * 3.4;
  line(ctx, [2.6, -17.6, (2.6 + gx) / 2 - 0.6, (-17.6 + gy) / 2 + 2, gx, gy], paint.tunicLo, 2.8);
  line(ctx, [2.6, -17.7, (2.6 + gx) / 2 - 0.6, (-17.6 + gy) / 2 + 1.8, gx, gy - 0.2], paint.tunicHi, 1.9);
  line(ctx, [gx - 0.6, gy, gx + 0.5, gy - 0.1], paint.boot, 2.4);
  ctx.restore();

  // Lantern hangs from the hand and swings
  ctx.save();
  // On a wall the other hand takes it, so it doesn't scrape along the stone
  ctx.translate(
    (gx + (hx - gx) * reach) * BODY_X + 0.6,
    (gy + (hy + 1 - gy) * reach - bob) * BODY_Y + 1.6
  );
  ctx.rotate(m.swing * 0.7 - lean * player.facing + Math.sin(time * 1.9) * 0.05);
  ctx.translate(0, 1.6);
  drawLantern(ctx, paint, reality, time);
  ctx.restore();

  ctx.translate(0, -bob * BODY_Y);
  drawHead(ctx, player, paint, m, time);

  if (m.think > 0.03) {
    // The far hand comes up to the chin
    ctx.globalAlpha *= Math.min(1, m.think * 1.6);
    const px = 1 + m.think * 2.8;
    const py = -13 - m.think * 9.2;
    line(ctx, [-2.4, -19.6, 1.8, -15.4, px, py], paint.tunicLo, 2.7);
    line(ctx, [-2.4, -19.8, 1.8, -15.7, px, py], paint.tunicHi, 1.8);
    line(ctx, [px - 0.3, py + 0.4, px + 0.6, py - 0.5], paint.boot, 2.5);
  }
  ctx.restore();
}

let ghost: { body: Path2D; hood: Path2D } | null = null;

/** The Traveler as one flat shape, for the ghost replay. */
export function drawTravelerShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  color: string
): void {
  ghost ??= {
    body: new Path2D('M-4.2 -24.2Q-9.6 -14 -15 -4.6L-11 -5.6L-8.6 -2.6L-5 -4.6L-3.4 0L-.4 0L.6 -7L3 0L6 0L4.8 -9L4.2 -24.2Z'),
    hood: getShapes().hood,
  };
  ctx.save();
  ctx.translate(x + 10, y + 28);
  ctx.scale(facing * SIZE, SIZE);
  ctx.fillStyle = color;
  ctx.fill(ghost.body);
  ctx.translate(0.3, -24.2);
  ctx.scale(0.83, 0.83);
  ctx.translate(0, 20.6);
  ctx.fill(ghost.hood);
  ctx.restore();
}

