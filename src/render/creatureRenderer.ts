import type { EnemyState } from '../engine/types';

/**
 * The five creatures. Each is a soft, round shape lit from within, with a simple face.
 * Awake they glow and watch you. On the side of the world where they are harmless they sleep.
 *
 * Shapes and colors are prepared once; only movement is worked out each frame.
 */

type Ctx = CanvasRenderingContext2D;
type Kind = EnemyState['archetype'];

export interface CreaturePose {
  time: number;
  /** So that no two move in step */
  phase: number;
  dir: 1 | -1;
  asleep: boolean;
  /** 0 to 1: the crystal is about to fire */
  charge: number;
}

const TAU = Math.PI * 2;

const paths = new Map<string, Path2D>();
const path = (d: string): Path2D => {
  let p = paths.get(d);
  if (!p) paths.set(d, (p = new Path2D(d)));
  return p;
};

const paints = new Map<string, CanvasGradient>();
/** A gradient made once: `box` is x0,y0,x1,y1 for a straight one, or x0,y0,r0,x1,y1,r1 for a round one */
function shade(ctx: Ctx, box: number[], ...stops: string[]): CanvasGradient {
  const key = box.join() + stops.join();
  let g = paints.get(key);
  if (!g) {
    g =
      box.length === 4
        ? ctx.createLinearGradient(box[0], box[1], box[2], box[3])
        : ctx.createRadialGradient(box[0], box[1], box[2], box[3], box[4], box[5]);
    stops.forEach((s, i) => g!.addColorStop(i / (stops.length - 1), s));
    paints.set(key, g);
  }
  return g;
}

function blob(ctx: Ctx, fill: string | CanvasGradient, x: number, y: number, rx: number, ry = rx, turn = 0): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, TAU);
  ctx.fill();
}

function fill(ctx: Ctx, paint: string | CanvasGradient, d: string): void {
  ctx.fillStyle = paint;
  ctx.fill(path(d));
}

function halo(ctx: Ctx, rgb: string, r: number, strength: number): void {
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * strength;
  blob(ctx, shade(ctx, [0, 0, 0, 0, 0, 21], `rgba(${rgb},0.8)`, `rgba(${rgb},0.4)`, `rgba(${rgb},0.12)`, `rgba(${rgb},0)`), 0, 0, r);
  ctx.globalAlpha = a;
}

const blinking = (p: CreaturePose): boolean => (p.time * 0.27 + p.phase * 0.31) % 1 > 0.965;

/** A closed eye: one soft curve */
function closedEye(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y - r * 0.5, r, 0.35, Math.PI - 0.35);
  ctx.stroke();
}

/** Dark, wet eyes with a catch of light. `skin` tips the lids inward, which says enough without a mouth */
function darkEyes(ctx: Ctx, p: CreaturePose, x: number, y: number, gap: number, size: number, ink: string, skin = ''): void {
  if (p.asleep || blinking(p)) {
    closedEye(ctx, x - gap, y, size, ink);
    closedEye(ctx, x + gap, y, size, ink);
    return;
  }
  for (const s of [-1, 1]) {
    const ex = x + s * gap;
    blob(ctx, ink, ex, y, size * 0.82, size * 1.22);
    blob(ctx, 'rgba(255,255,255,0.95)', ex + size * 0.24, y - size * 0.5, size * 0.3);
    blob(ctx, 'rgba(255,255,255,0.45)', ex - size * 0.22, y + size * 0.55, size * 0.17);
    if (skin) {
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.moveTo(ex - s * size * 1.1, y - size * 0.42);
      ctx.lineTo(ex + s * size * 1.1, y - size * 1.12);
      ctx.lineTo(ex + s * size, y - size * 1.6);
      ctx.lineTo(ex - s * size * 1.1, y - size * 1.5);
      ctx.fill();
    }
  }
}

// ---------------------------------------------------------------- the Sunling

const PETAL = 'M-2.9 -7.4C-4 -10.4 -2.6 -13.4 1.2 -16.6C1 -13.8 3.8 -11.2 2.9 -7.4Z';
const PETAL_VEIN = 'M-.7 -8C-1.2 -10.6 -.4 -12.8 1 -15.2C.7 -12.8 .6 -10.4 .5 -8Z';

function sunling(ctx: Ctx, p: CreaturePose): void {
  if (!p.asleep) halo(ctx, '255,170,70', 23 + Math.sin(p.time * 3 + p.phase), 0.8);
  const turn = p.asleep ? 0.2 : p.time * 0.55 * p.dir + p.phase;
  // Little feet, tucked in under the mane
  const step = Math.sin(p.time * 7 + p.phase) * (p.asleep ? 0 : 1);
  for (const s of [-1, 1]) {
    blob(ctx, '#7A2B1C', s * 3.4 + step * s * 0.7, 11.6 - Math.max(0, step * s) * 1.3, 2.5, 1.7);
  }
  // A mane of flame petals in two layers, breathing in and out
  for (const layer of [0, 1]) {
    ctx.save();
    ctx.rotate(turn * (layer ? -0.8 : 1));
    const open = (layer ? 0.8 : 1) * (p.asleep ? 0.86 : 1 + Math.sin(p.time * 3.4 + p.phase + layer) * 0.035);
    ctx.scale(open, open);
    for (let i = 0; i < 9; i++) {
      ctx.rotate(TAU / 9);
      fill(ctx, layer ? shade(ctx, [0, -8, 0, -16], '#E8792A', '#FFC24D', '#FFF0B0') : shade(ctx, [0, -7, 0, -16], '#8E2A1C', '#DB5A24', '#FFA23E'), PETAL);
      fill(ctx, layer ? 'rgba(255,255,230,0.5)' : 'rgba(255,206,110,0.42)', PETAL_VEIN);
    }
    ctx.restore();
  }
  // The face
  blob(ctx, 'rgba(110,30,20,0.4)', 0, 1, 9.3);
  blob(ctx, shade(ctx, [-3, -4.4, 0.5, 0, 0, 9.8], '#FFFBE6', '#FFE09A', '#F7AE4A', '#C8622A'), 0, 0, 8.9);
  fill(ctx, 'rgba(255,255,255,0.55)', 'M-6.6 -3.4C-5.4 -6.4 -2.6 -7.9 .4 -7.7C-2 -7 -4.6 -5.6 -6.6 -3.4Z');
  const look = p.dir * 1.7;
  for (const s of [-1, 1]) blob(ctx, 'rgba(236,92,52,0.42)', look + s * 5.2, 3.4, 1.6, 1);
  darkEyes(ctx, p, look, 0.2, 3.1, 2.3, '#3B1220', '#FFE3A2');
}

// ---------------------------------------------------------------- the Mooncub

function mooncub(ctx: Ctx, p: CreaturePose): void {
  if (!p.asleep) halo(ctx, '150,96,255', 23, 0.75);
  ctx.save();
  ctx.scale(p.dir, 1);
  const t = p.time * (p.asleep ? 1.2 : 5) + p.phase;
  const w = (k: number, amp: number) => Math.sin(t - k) * amp;
  // A body of night that thins out into three soft tails
  const tail = (y0: number, x: number, y: number, y1: number, k: number, paint: string | CanvasGradient) => {
    const tip = y + w(k + 1.4, 1.8);
    ctx.fillStyle = paint;
    ctx.beginPath();
    ctx.moveTo(1, y0);
    ctx.bezierCurveTo(-8, y0 + w(k, 1) - 0.4, x + 7, tip + 1.6, x, tip - 1.4);
    ctx.bezierCurveTo(x + 3, tip + 4.4, -7, y1 + w(k + 0.5, 0.8) + 0.6, 1, y1);
    ctx.closePath();
    ctx.fill();
  };
  const night = shade(ctx, [-19, 0, 2, 0], 'rgba(154,92,255,0.05)', '#6B45C4', '#35206E');
  tail(0, -14, 9.6, 9, 0.6, night);
  tail(-9, -16.5, -5.4, 2, 0, night);
  tail(-7, -21, 2.4, 7.4, 1.1, shade(ctx, [-21, 0, 2, 0], 'rgba(186,140,255,0.1)', '#8A62E6', '#3C2580'));
  blob(ctx, shade(ctx, [3.4, -4.4, 0.6, 0, 0, 10.4], '#7B5BD0', '#46308E', '#25154F', '#180D38'), 0, 0, 9.4, 9.1);
  // Stars caught inside
  for (const [x, y, r, k] of [[-12.4, 2.6, 0.8, 0], [-9.4, -3.4, 0.6, 2], [-6.4, 4.8, 0.7, 4], [-15.4, 3.6, 0.5, 5]]) {
    const a = ctx.globalAlpha;
    ctx.globalAlpha = a * (0.45 + 0.55 * Math.abs(Math.sin(p.time * 1.6 + k + p.phase)));
    blob(ctx, '#EDE4FF', x, y + w(-x * 0.1, 1.1), r);
    ctx.globalAlpha = a;
  }
  // Moonlight along the top of the head
  fill(ctx, 'rgba(206,186,255,0.75)', 'M6.4 -6.4C8.4 -4.4 9.4 -1.8 9.2 1.2C8.8 -1.6 7.8 -4 5.6 -6ZM-8.6 -2.6C-7.8 -5.2 -6.4 -7 -4.6 -8C-6.2 -6.4 -7.6 -4.6 -8.6 -2.6Z');
  // The crescent it wears
  ctx.save();
  ctx.translate(0.6, -6.4);
  ctx.rotate(0.1);
  fill(ctx, 'rgba(12,6,32,0.4)', 'M-7.8 -8.2C-8.8 -2 -4.6 2 0 2C4.6 2 8.8 -2 7.8 -8.2C6.6 -4 3.6 -1.6 0 -1.6C-3.6 -1.6 -6.6 -4 -7.8 -8.2Z');
  ctx.translate(0, -0.8);
  fill(ctx, shade(ctx, [-6, -8, 5, 2], '#FFFFFF', '#DDE2FF', '#93A2EC'), 'M-7.8 -8.2C-8.8 -2 -4.6 2 0 2C4.6 2 8.8 -2 7.8 -8.2C6.6 -4 3.6 -1.6 0 -1.6C-3.6 -1.6 -6.6 -4 -7.8 -8.2Z');
  ctx.restore();
  // Wide, glowing eyes with the outer corners swept up like the crescent
  const ex = 2.2;
  const ey = 1.5;
  if (p.asleep || blinking(p)) {
    closedEye(ctx, ex - 3.4, ey, 2, '#A8FFF6');
    closedEye(ctx, ex + 3.4, ey, 2, '#A8FFF6');
  } else {
    blob(ctx, shade(ctx, [2.2, 1.5, 0, 2.2, 1.5, 7], 'rgba(90,255,240,0.38)', 'rgba(90,255,240,0.12)', 'rgba(90,255,240,0)'), ex, ey, 7, 6);
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(ex + s * 3.4, ey);
      ctx.scale(s, 1);
      fill(ctx, shade(ctx, [0, -3, 0, 3], '#E9FFFD', '#7CF6EC', '#35C4D8'), 'M-1.9 .3C-1.7 -1.2 .4 -2.6 2.6 -3.3C3.1 -1 2.7 1.6 1.4 2.8C-.2 3.7 -2 2.4 -1.9 .3Z');
      ctx.restore();
      blob(ctx, '#FFFFFF', ex + s * 3.4 + 0.5, ey - 0.6, 0.7);
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- the Wisp

function flame(ctx: Ctx, p: CreaturePose, size: number, k: number, paint: CanvasGradient): void {
  const t = p.time * (p.asleep ? 1.6 : 6.5) + p.phase - k * 0.7;
  const a = Math.sin(t) * 1.9;
  const b = Math.sin(t * 1.3 + 1) * 1.1;
  ctx.save();
  ctx.translate(0, 9.6);
  ctx.scale(size, size * (1 + Math.sin(t * 0.9) * 0.03));
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-7.4, 0, -10.6, -5.2, -8.9, -10.6);
  ctx.bezierCurveTo(-7.9, -13.4, -6.9 + b, -14.6, -7.4 + b, -18.4);
  ctx.bezierCurveTo(-4.4 + b, -17, -3.4, -15.4, -3, -13.6);
  ctx.bezierCurveTo(-1.6, -17, -1.4 + a, -21.4, 2.4 + a * 1.5, -26);
  ctx.bezierCurveTo(2.6 + a, -20.6, 5.2, -17.6, 6.6, -14);
  ctx.bezierCurveTo(7 - b * 0.4, -15.4, 7.6 - b, -16.4, 8.6 - b, -17.4);
  ctx.bezierCurveTo(8.6, -14.4, 10.4, -11, 9.6, -7);
  ctx.bezierCurveTo(8.6, -2.4, 5, 0, 0, 0);
  ctx.fill();
  ctx.restore();
}

function wisp(ctx: Ctx, p: CreaturePose): void {
  if (!p.asleep) halo(ctx, '255,140,60', 24 + Math.sin(p.time * 5 + p.phase) * 1.2, 0.85);
  flame(ctx, p, 1, 0, shade(ctx, [0, -25, 0, 0], '#FF8A3A', '#E8481F', '#A8241E'));
  flame(ctx, p, 0.78, 1, shade(ctx, [0, -25, 0, 0], '#FFC65A', '#FF9430', '#EE5A22'));
  flame(ctx, p, 0.54, 2, shade(ctx, [0, -25, 0, 0], '#FFFBE0', '#FFE79A', '#FFC04A'));
  // Sparks that leave the tip
  if (!p.asleep) {
    for (let i = 0; i < 3; i++) {
      const life = (p.time * 0.8 + i / 3 + p.phase) % 1;
      const a = ctx.globalAlpha;
      ctx.globalAlpha = a * Math.sin(life * Math.PI);
      blob(ctx, '#FFD37A', Math.sin(life * 5 + i * 2) * 4 + (i - 1) * 3, -9 - life * 12, 0.9 * (1 - life * 0.5));
      ctx.globalAlpha = a;
    }
  }
  // One big, curious eye
  const y = 1.6;
  if (p.asleep || blinking(p)) {
    closedEye(ctx, 0, y, 3.6, '#7A2414');
    return;
  }
  blob(ctx, 'rgba(150,40,16,0.35)', 0, y + 0.5, 5.7, 5.5);
  blob(ctx, shade(ctx, [-1, -1, 1, 0, 1, 6.6], '#FFFFFF', '#FFF6DC', '#F3CF92'), 0, y, 5.4, 5.2);
  const lx = p.dir * 1.7;
  blob(ctx, shade(ctx, [0, 0, 0.4, 0, 1, 5.6], '#FF9A3C', '#B8401C', '#571510'), lx, y + 0.1, 3.3);
  blob(ctx, '#2A0A10', lx + p.dir * 0.2, y + 0.1, 1.75, 2.05);
  blob(ctx, '#FFFFFF', lx + 1.1, y - 1.3, 0.95);
  blob(ctx, 'rgba(255,255,255,0.6)', lx - 1.1, y + 1.4, 0.45);
  fill(ctx, 'rgba(226,84,32,0.92)', 'M-6 -.2C-5 -4.2 -1.8 -5.2 .6 -4.8C3.4 -4.4 5.4 -2.8 6 -.2C3.8 -2.4 1.4 -2.8 -.6 -2.6C-2.8 -2.4 -4.6 -1.6 -6 -.2Z');
}

// ---------------------------------------------------------------- the Geode

/** angle, distance, length and width of each crystal around the eye */
const CRYSTALS = [
  [-1.57, 5.4, 9.6, 3.4], [-0.62, 6, 7.6, 3], [-2.52, 6, 7.6, 3],
  [0.42, 6.2, 6.4, 2.7], [2.72, 6.2, 6.4, 2.7], [1.57, 5.4, 7.4, 3.2],
];

function geode(ctx: Ctx, p: CreaturePose): void {
  if (!p.asleep) halo(ctx, p.charge > 0.05 ? '255,110,170' : '150,140,255', 23 + p.charge * 4, 0.7 + p.charge * 0.3);
  const breathe = p.asleep ? -0.6 : Math.sin(p.time * 2 + p.phase) * 0.4 + p.charge * 2;
  for (const [angle, at, len, wide] of CRYSTALS) {
    ctx.save();
    ctx.rotate(angle);
    ctx.translate(at + breathe, 0);
    // Two faces of one crystal: one catches the moon, the other doesn't
    ctx.fillStyle = shade(ctx, [-2, 0, 9, 0], '#3B2F8C', '#8C84F2', '#F3F0FF');
    ctx.beginPath();
    ctx.moveTo(-2, -wide);
    ctx.lineTo(len * 0.62, -wide * 0.86);
    ctx.lineTo(len, 0);
    ctx.lineTo(-2, 0.2);
    ctx.fill();
    ctx.fillStyle = shade(ctx, [-2, 1, 9, 1], '#1D164E', '#4B3FB0', '#A9A2FA');
    ctx.beginPath();
    ctx.moveTo(-2, wide);
    ctx.lineTo(len * 0.62, wide * 0.86);
    ctx.lineTo(len, 0);
    ctx.lineTo(-2, 0);
    ctx.fill();
    ctx.restore();
  }
  // A rounded stone, dark outside and velvet inside
  blob(ctx, shade(ctx, [-3, -4, 1, 0, 0, 10], '#6A63B4', '#37307A', '#1B1546'), 0, 0, 9.2, 8.9);
  fill(ctx, 'rgba(214,208,255,0.6)', 'M-7.6 -3.8C-5.8 -7.4 -2 -8.9 1.8 -8.2C-1.6 -7.8 -5 -6.4 -7.6 -3.8Z');
  const lid = p.asleep || blinking(p) ? 1 : p.charge > 0.05 ? 0 : 0.34;
  if (lid === 1) {
    closedEye(ctx, 0, 0.8, 4.4, '#CFC9FF');
    return;
  }
  const hot = p.charge > 0.4;
  blob(ctx, '#0D0828', 0, 0.3, 6.6, 6.1);
  blob(ctx, hot ? shade(ctx, [0, 0, 0.5, 0, 0, 5.6], '#FFF2F7', '#FF8FB9', '#D93678') : shade(ctx, [0, 0, 0.5, 0, 0, 5.6], '#F2FFFE', '#7DEBEA', '#2C74C4'), p.dir * 1.2, 0.3, 4.9 + p.charge * 0.7);
  blob(ctx, '#0D0828', p.dir * 1.8, 0.3, 1.7 - p.charge * 0.6, 2.7 - p.charge * 0.5);
  blob(ctx, '#FFFFFF', p.dir * 1.2 + 1.7, -1.5, 1.05);
  blob(ctx, 'rgba(255,255,255,0.5)', p.dir * 1.2 - 1.7, 2, 0.5);
  if (lid > 0) {
    // Half asleep until it wakes up to fire
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0.3, 6.8, 6.3, 0, 0, TAU);
    ctx.clip();
    blob(ctx, shade(ctx, [0, -10, 0, 0], '#6A63B4', '#2E2768'), 0, -9.8 + lid * 6, 9.5, 6.6);
    ctx.restore();
  }
}

// ---------------------------------------------------------------- the Lantern Jelly

function ribbon(ctx: Ctx, p: CreaturePose, x: number, len: number, wide: number, k: number, paint: CanvasGradient): void {
  const t = p.time * (p.asleep ? 1 : 3.1) + p.phase + k;
  const at = (u: number) => x + Math.sin(t - u * 3.2) * 2.6 * u;
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.moveTo(x - wide, 2);
  for (let i = 1; i <= 5; i++) ctx.lineTo(at(i / 5) - wide * (1 - i / 5), 2 + (len * i) / 5);
  for (let i = 4; i >= 0; i--) ctx.lineTo(at(i / 5) + wide * (1 - i / 5), 2 + (len * i) / 5);
  ctx.fill();
}

const BELL = 'M-10.8 2.4C-11.4 -6.4 -6.4 -11.6 0 -11.6C6.4 -11.6 11.4 -6.4 10.8 2.4C9.8 4.4 8.2 4.4 7.2 2.8C6 4.8 4.4 4.8 3.4 3C2.4 5 .8 5.2 0 3.4C-.8 5.2 -2.4 5 -3.4 3C-4.4 4.8 -6 4.8 -7.2 2.8C-8.2 4.4 -9.8 4.4 -10.8 2.4Z';

function lanternJelly(ctx: Ctx, p: CreaturePose): void {
  const pulse = Math.sin(p.time * (p.asleep ? 1.2 : 3.1) + p.phase);
  if (!p.asleep) halo(ctx, '255,150,120', 24 + pulse, 0.8);
  const long = shade(ctx, [0, 2, 0, 17], 'rgba(255,196,150,0.95)', 'rgba(255,150,130,0.6)', 'rgba(255,170,150,0)');
  const wide = shade(ctx, [0, 2, 0, 15], 'rgba(255,238,206,0.95)', 'rgba(255,184,140,0.7)', 'rgba(255,184,140,0.05)');
  ribbon(ctx, p, -7, 11.5, 0.9, 0, long);
  ribbon(ctx, p, 7, 11.5, 0.9, 2.2, long);
  ribbon(ctx, p, -3, 14, 1.9, 0.9, wide);
  ribbon(ctx, p, 3, 13, 1.9, 2.9, wide);
  ribbon(ctx, p, 0, 16, 1, 1.7, long);
  ctx.save();
  ctx.scale(1 + pulse * 0.045, 1 - pulse * 0.055);
  // Glassy bell: you can see the light inside it
  fill(ctx, shade(ctx, [0, -2, 1, 0, -3, 14], '#FFF4DA', '#FFC79A', '#F58A6C', '#C24E5E'), BELL);
  fill(ctx, 'rgba(140,34,66,0.28)', 'M-10.8 2.4C-9.8 4.4 -8.2 4.4 -7.2 2.8C-6 4.8 -4.4 4.8 -3.4 3C-2.4 5 -.8 5.2 0 3.4C.8 5.2 2.4 5 3.4 3C4.4 4.8 6 4.8 7.2 2.8C8.2 4.4 9.8 4.4 10.8 2.4C10.8 1.4 10.7 .6 10.5 -.2C5 2 -5 2 -10.5 -.2C-10.7 .6 -10.8 1.4 -10.8 2.4Z');
  fill(ctx, 'rgba(255,255,255,0.7)', 'M-8.8 -3.6C-7.8 -7.6 -4.8 -10.2 -1 -10.5C-4 -9.2 -6.8 -7 -8.8 -3.6Z');
  blob(ctx, 'rgba(255,255,255,0.75)', 4.4, -8.4, 1.1, 0.7, 0.6);
  // Freckles of light
  for (const [x, y, r] of [[-1.4, -8, 0.7], [1.6, -7, 0.5], [6.8, -4.4, 0.6]]) blob(ctx, 'rgba(255,250,220,0.8)', x, y, r);
  for (const s of [-1, 1]) blob(ctx, 'rgba(232,70,92,0.38)', s * 5.6, -0.7, 1.6, 1);
  darkEyes(ctx, p, 0, -2.4, 3.3, 1.9, '#4A1530');
  ctx.restore();
}

const DRAW: Record<Kind, (ctx: Ctx, p: CreaturePose) => void> = {
  sentinel: sunling,
  wraith: mooncub,
  seeker: wisp,
  turret: geode,
  jelly: lanternJelly,
};
/** Sleepers take on a little of the light of the world they are asleep in */
const DREAM: Record<Kind, string> = {
  sentinel: '#B9A9D8',
  seeker: '#C2A0C8',
  jelly: '#A9B4E0',
  wraith: '#E8C3B0',
  turret: '#E0C6C0',
};

let still: HTMLCanvasElement | null = null;
const STILL = 160;
const STILL_SCALE = 3;

/** Draws a creature centred on 0,0, a little over one block across */
export function drawCreature(ctx: Ctx, kind: Kind, p: CreaturePose): void {
  if (!p.asleep) {
    DRAW[kind](ctx, p);
    return;
  }
  // See-through as one piece, so that its parts don't show through each other
  if (!still) {
    still = document.createElement('canvas');
    still.width = still.height = STILL;
  }
  const g = still.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, STILL, STILL);
  g.setTransform(STILL_SCALE, 0, 0, STILL_SCALE, STILL / 2, STILL / 2);
  DRAW[kind](g, p);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = 0.45;
  g.fillStyle = DREAM[kind];
  g.fillRect(0, 0, STILL, STILL);
  g.globalAlpha = 1;
  const size = STILL / STILL_SCALE;
  ctx.globalAlpha *= 0.42;
  ctx.drawImage(still, -size / 2, -size / 2, size, size);
  ctx.globalAlpha /= 0.42;
}
