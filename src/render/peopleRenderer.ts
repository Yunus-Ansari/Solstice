import type { StoryNpcDef } from '../data/storyNpcs';
import type { Reality } from '../engine/types';

/**
 * The people you meet. Each has a shape of its own, so that you know who it is from far away:
 *  - the Lantern Keeper: broad and bent, lamps on the back, a crook with the light held high
 *  - the Relic Scholar: thin and upright, round lenses, scrolls behind, an open book
 *  - the spirits: a veil with a face and nothing inside it
 *  - the monoliths: a standing stone that still knows its words
 *
 * All are drawn around the point where they stand, looking to the right.
 */

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

interface Tone {
  /** Cloth: lit, middle, deep */
  hi: string;
  mid: string;
  lo: string;
  trim: string;
  pale: string;
  paleLo: string;
  dark: string;
  eye: string;
  glow: string;
}

const KEEPER: Record<Reality, Tone> = {
  solar: { hi: '#8A5A4A', mid: '#5A3436', lo: '#2C1820', trim: '#E9B052', pale: '#F2DCB2', paleLo: '#B08662', dark: '#0C070C', eye: '#FFE9A8', glow: '255,206,112' },
  eclipse: { hi: '#6E86C8', mid: '#37498F', lo: '#141C4A', trim: '#7FEDE8', pale: '#DDE9FF', paleLo: '#7E97D4', dark: '#050716', eye: '#C9FFFA', glow: '96,240,234' },
};
const SCHOLAR: Record<Reality, Tone> = {
  solar: { hi: '#8E62A0', mid: '#5B3A70', lo: '#2C1A3E', trim: '#E8B45C', pale: '#F6E6C8', paleLo: '#C09A7C', dark: '#140A1A', eye: '#FFF2C4', glow: '255,214,140' },
  eclipse: { hi: '#9A8CF0', mid: '#5647AE', lo: '#231B5E', trim: '#B9C8FF', pale: '#EAF0FF', paleLo: '#93A2DC', dark: '#0A0824', eye: '#D8FFFC', glow: '166,190,255' },
};
const SPIRIT: Record<Reality, Tone> = {
  solar: { hi: '#FFFBEC', mid: '#FFE3A6', lo: '#E9A650', trim: '#FFF1C8', pale: '#FFFFFF', paleLo: '#FFDFA0', dark: '#3A1C1C', eye: '#3A1C1C', glow: '255,222,140' },
  eclipse: { hi: '#F2FFFF', mid: '#A6F2F0', lo: '#3C8EC8', trim: '#D6FFFC', pale: '#FFFFFF', paleLo: '#9CEBEC', dark: '#0B1740', eye: '#0B1740', glow: '96,236,236' },
};
const STONE: Record<Reality, Tone> = {
  solar: { hi: '#9A6A56', mid: '#5E3A3A', lo: '#2B181F', trim: '#FFD27A', pale: '#E6B88A', paleLo: '#7E5046', dark: '#1A0D13', eye: '#FFF0C0', glow: '255,196,100' },
  eclipse: { hi: '#6C84CC', mid: '#2F4288', lo: '#121A48', trim: '#7FF4EC', pale: '#A9C0F6', paleLo: '#4A62B0', dark: '#080C28', eye: '#D4FFFB', glow: '90,238,232' },
};

const lights = new Map<string, HTMLCanvasElement>();
function light(g: Ctx, rgb: string, x: number, y: number, r: number, a: number): void {
  let c = lights.get(rgb);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 64;
    const p = c.getContext('2d')!;
    const s = p.createRadialGradient(32, 32, 0, 32, 32, 32);
    s.addColorStop(0, `rgba(${rgb},1)`);
    s.addColorStop(0.3, `rgba(${rgb},0.42)`);
    s.addColorStop(0.65, `rgba(${rgb},0.12)`);
    s.addColorStop(1, `rgba(${rgb},0)`);
    p.fillStyle = s;
    p.fillRect(0, 0, 64, 64);
    lights.set(rgb, c);
  }
  const before = g.globalAlpha;
  g.globalAlpha = before * a;
  g.drawImage(c, x - r, y - r, r * 2, r * 2);
  g.globalAlpha = before;
}

function fall(g: Ctx, x0: number, y0: number, x1: number, y1: number, ...stops: string[]): CanvasGradient {
  const p = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => p.addColorStop(i / (stops.length - 1), s));
  return p;
}

function shape(g: Ctx, d: string, fill: string | CanvasGradient | null, line?: string, wide = 0.8): void {
  const p = pathOf(d);
  if (fill) {
    g.fillStyle = fill;
    g.fill(p);
  }
  if (line) {
    g.strokeStyle = line;
    g.lineWidth = wide;
    g.stroke(p);
  }
}

const paths = new Map<string, Path2D>();
function pathOf(d: string): Path2D {
  let p = paths.get(d);
  if (!p) {
    p = new Path2D(d);
    paths.set(d, p);
  }
  return p;
}

function shadow(g: Ctx, w: number): void {
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath();
  g.ellipse(0, 0.5, w, 2.6, 0, 0, TAU);
  g.fill();
}

const blinks = (time: number, seed: number): boolean => (time + seed) % 4.3 > 4.16;

/** A small lamp hanging from the point it is drawn at */
function lamp(g: Ctx, t: Tone, size: number, lit: number, swing: number): void {
  g.save();
  g.rotate(swing);
  g.scale(size, size);
  if (lit > 0) light(g, t.glow, 0, 7, 20, 0.75 * lit);
  g.strokeStyle = t.trim;
  g.lineWidth = 0.8;
  g.beginPath();
  g.arc(0, 1, 1.2, 0, TAU);
  g.stroke();
  shape(g, 'M-3.6 4.4Q0 .6 3.6 4.4Z', t.lo, t.trim, 0.6);
  g.fillStyle = lit > 0 ? `rgba(${t.glow},0.35)` : t.dark;
  g.fill(pathOf('M-2.9 4.4Q-3.8 7.6 -2.2 10.6L2.2 10.6Q3.8 7.6 2.9 4.4Z'));
  if (lit > 0) {
    g.fillStyle = t.eye;
    g.beginPath();
    g.ellipse(0, 7.7, 1.3, 2.1, 0, 0, TAU);
    g.fill();
  }
  shape(g, 'M-2.9 4.4Q-3.8 7.6 -2.2 10.6M2.9 4.4Q3.8 7.6 2.2 10.6M0 4.4V5.4', null, t.trim, 0.7);
  shape(g, 'M-2.8 10.5h5.6v1.3h-5.6z', t.lo, t.trim, 0.5);
  g.restore();
}

function keeper(g: Ctx, t: Tone, time: number, near: number): void {
  const breath = Math.sin(time * 1.5) * 0.5;
  shadow(g, 17);
  light(g, t.glow, 21, -52 - near * 3, 62, 0.3 + near * 0.12);

  // The lamps carried on the back, waiting for somewhere to hang
  g.save();
  g.translate(0, breath * 0.5);
  shape(g, 'M-8 -34C-14 -50 -23 -50 -26 -43', null, t.lo, 2);
  shape(g, 'M-8 -34C-14 -50 -23 -50 -26 -43', null, t.trim, 0.6);
  const sway = Math.sin(time * 1.3);
  for (const [x, y, s, k] of [[-25.6, -43, 0.78, 0], [-19.4, -47.4, 0.66, 1], [-13.6, -44.6, 0.72, 2]] as const) {
    g.save();
    g.translate(x, y);
    // One of them is not quite out
    lamp(g, t, s, k === 1 ? 0.35 + 0.2 * Math.sin(time * 5.3) * Math.sin(time * 2.1) : 0, sway * 0.09 + k * 0.03);
    g.restore();
  }
  g.restore();

  // Boots
  shape(g, 'M-5 -3L-1 -3L2.6 -.9L2.6 .4L-5 .4ZM4 -3L7.6 -3L11.2 -.9L11.2 .4L4 .4Z', t.lo);

  // The heavy coat, bent over at the shoulders
  g.save();
  g.translate(0, breath * 0.4);
  shape(
    g,
    'M-13 -1.6C-16.4 -14 -17 -27 -12.4 -36C-9 -42.4 -2 -44 5 -41.4C9.4 -38 9.8 -28 10.6 -19C11.2 -12 12.4 -7 12.6 -2.4L9 -4L6.4 -1L3 -3.8L-.6 -.8L-4 -3.6L-8 -.6L-10.2 -3.4Z',
    fall(g, -14, -40, 8, 0, t.hi, t.mid, t.lo),
    t.trim,
    0.7
  );
  const full = g.globalAlpha;
  g.globalAlpha = full * 0.55;
  shape(g, 'M-9 -22C-11.4 -14 -11 -8 -10 -3.6L-8 -1C-8.8 -9 -8 -15 -6 -22ZM-3 -22C-4.6 -14 -4.4 -8 -4 -3.8L-1.6 -2C-2.6 -9 -2 -15 0 -22Z', t.lo);
  g.globalAlpha = full;
  // Worn tunic where the coat falls open
  shape(g, 'M4.4 -30C5.6 -20 6 -12 6 -2L9 -4L11.4 -2.8C11 -12 9.8 -20 9 -31Z', fall(g, 4, 0, 11, 0, t.paleLo, t.pale), t.trim, 0.5);
  shape(g, 'M4.8 -18.6L10.6 -19.4L10.8 -17L5 -16.2Z', t.dark, t.trim, 0.45);
  // Keys on the belt
  shape(g, 'M2.6 -16.4a1.6 1.6 0 1 0 .1 0M2.2 -13L1.4 -8.6M3 -13L3.8 -9.2M1.4 -8.6l1.2 .3M3.8 -9.2l-1.1 .3', null, t.trim, 0.6);

  // Shoulder cape, in two layers
  shape(
    g,
    'M-13 -35C-17 -29 -17.6 -24 -17 -19.6L-13.4 -22L-10.6 -18.6L-7 -21.6L-3.6 -18.6L-.4 -21.8L3 -19.6L5.4 -23.4L9.4 -22.6C10.6 -29 9 -36 5 -41C-1 -45 -9.6 -43 -13 -35Z',
    fall(g, -14, -42, 6, -18, t.hi, t.mid, t.lo),
    t.trim,
    0.7
  );
  g.globalAlpha = full * 0.4;
  shape(g, 'M-10 -36C-13 -30 -13.4 -26 -13.2 -22.4L-11 -19.4C-11.4 -26 -10 -31 -7.4 -36ZM-2 -38C-4 -32 -4.2 -27 -3.8 -19.4L-1.6 -21.4C-1.8 -27 -.8 -32 1 -37Z', t.lo);
  g.globalAlpha = full;

  // The head hangs forward, and lifts a little when somebody comes
  g.save();
  g.translate(3, -40);
  g.rotate(0.12 - near * 0.2 + Math.sin(time * 0.6) * 0.03);
  shape(g, 'M-9.4 3C-12 -4 -9.6 -13.4 -1 -14.6C7.6 -15.4 12.4 -9.8 12.2 -3.4C12 1.4 8.4 4.8 3.6 4.8C-1.6 5.2 -6 6.6 -9.4 3Z', fall(g, -8, -14, 8, 5, t.hi, t.mid, t.lo), t.trim, 0.6);
  g.globalAlpha = full * 0.5;
  shape(g, 'M-7.6 -8C-8.8 -4 -8.6 0 -7.4 3.4L-4.4 4.4C-6.4 0 -6 -5 -3.6 -12Z', t.lo);
  g.globalAlpha = full;
  shape(g, 'M.6 -4C.4 -9 4 -11.6 7.4 -10.6C10.6 -9.4 11.4 -5.6 10.6 -2C9.6 1.6 6.8 3 4 2.2C1.6 1.4 .6 -1 .6 -4Z', t.dark, t.trim, 0.8);
  light(g, t.glow, 6.6, -4, 9, 0.35);
  g.fillStyle = t.eye;
  const open = blinks(time, 1.2) ? 0.3 : 1.15 + near * 0.6;
  g.beginPath();
  g.ellipse(4.6, -4, 1.05, open, 0.2, 0, TAU);
  g.ellipse(8.4, -4, 1.05, open, -0.2, 0, TAU);
  g.fill();
  g.restore();

  // A long pale scarf
  shape(g, 'M-2 -37.4C2 -34 7 -34 11 -37.6L11.6 -34.6C8 -30.6 2 -30.4 -2.6 -34Z', fall(g, 0, -38, 0, -30, t.pale, t.paleLo));
  const flutter = Math.sin(time * 1.7) * 0.9;
  g.fillStyle = fall(g, 0, -33, 0, -12, t.pale, t.paleLo);
  g.beginPath();
  g.moveTo(2, -33);
  g.quadraticCurveTo(1 - flutter, -24, 1.4 - flutter * 1.6, -13);
  g.lineTo(4 - flutter * 1.6, -15);
  g.lineTo(5.8 - flutter * 1.4, -12.6);
  g.quadraticCurveTo(5.4 - flutter, -24, 6.6, -32.6);
  g.fill();
  g.restore();

  // The crook, planted in the ground, with the light held up
  const lift = near * 3;
  g.save();
  g.translate(0, -lift);
  shape(g, 'M16.4 2L15.8 -56C15.6 -66 26 -67.6 27 -60.4C27.4 -56.6 23.4 -55.4 21.8 -57.6', null, t.lo, 3);
  shape(g, 'M15.6 1L15 -56C14.8 -67 26.6 -68.6 27.4 -60.4', null, t.trim, 0.7);
  g.save();
  g.translate(22.6, -57);
  lamp(g, t, 1.25, 1, Math.sin(time * 1.6) * 0.1);
  g.restore();
  // The arm that holds it
  shape(g, 'M5 -33C9 -32 13 -30 17.6 -27.4L16.6 -22.6C12 -23.4 7 -25 3 -27.4Z', fall(g, 4, -33, 8, -23, t.hi, t.mid), t.trim, 0.6);
  shape(g, 'M14.6 -28.2Q18.6 -28.6 19 -25.6Q18.6 -22.6 14.8 -23Z', t.dark, t.trim, 0.4);
  g.restore();
}

function scholar(g: Ctx, t: Tone, time: number, near: number): void {
  const breath = Math.sin(time * 1.7) * 0.45;
  shadow(g, 12);
  // Rolled maps and scrolls, tied behind
  g.save();
  g.translate(-6, -24 + breath * 0.5);
  for (const [a, l, c] of [[-0.62, 27, t.paleLo], [-0.36, 32, t.pale], [-0.1, 25, t.paleLo]] as const) {
    g.save();
    g.rotate(a);
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(-2.2, -l, 4.4, l + 8, 1.6);
    g.fill();
    g.strokeStyle = t.lo;
    g.lineWidth = 0.6;
    g.stroke();
    g.fillStyle = t.trim;
    g.fillRect(-2.4, -l + 4, 4.8, 1.1);
    g.fillStyle = t.lo;
    g.beginPath();
    g.ellipse(0, -l + 0.4, 1.3, 0.6, 0, 0, TAU);
    g.fill();
    g.restore();
  }
  g.restore();

  shape(g, 'M-3.4 -2L-.6 -2L2.2 -.6L2.2 .4L-3.4 .4ZM2.6 -2L5.2 -2L8 -.6L8 .4L2.6 .4Z', t.dark);
  g.save();
  g.translate(0, breath * 0.4);
  // Narrow robe, buttoned to the chin
  shape(g, 'M-5.4 -35C-7.6 -26 -7.4 -14 -9.4 -1.6L-6 -3.2L-3 -1L.4 -3L3.8 -1L8.4 -2.4C7.4 -14 7 -26 5 -35Z', fall(g, -8, -34, 8, 0, t.hi, t.mid, t.lo), t.trim, 0.65);
  const full = g.globalAlpha;
  g.globalAlpha = full * 0.5;
  shape(g, 'M-3.6 -20C-5 -12 -5.4 -7 -5.8 -3.2L-3.4 -1.4C-3 -9 -2.4 -14 -1.2 -20ZM3.6 -20C4.6 -12 4.6 -7 4.4 -1.4L6.6 -2C6.2 -10 6 -15 5.4 -20Z', t.lo);
  g.globalAlpha = full;
  shape(g, 'M1.4 -34V-4', null, t.trim, 0.7);
  g.fillStyle = t.trim;
  for (const y of [-31, -27.6, -16, -12, -8]) {
    g.beginPath();
    g.arc(1.4, y, 0.8, 0, TAU);
    g.fill();
  }
  // Sash, tied at the side
  shape(g, 'M-6.6 -23.6L5.8 -23.6L6 -20L-6.8 -20Z', fall(g, 0, -24, 0, -20, t.pale, t.paleLo));
  shape(g, 'M-4.4 -20.4L-6.6 -9L-4.4 -10L-3 -8L-1.8 -20.4Z', fall(g, 0, -20, 0, -8, t.pale, t.paleLo));
  // High collar
  shape(g, 'M-5.4 -35L-6.4 -40L-1 -37.4L4.8 -40L5 -35Q0 -32.6 -5.4 -35Z', t.mid, t.trim, 0.6);

  // Head: a pale smooth face under wound cloth, and lenses that catch the light
  g.save();
  g.translate(0.4, -39);
  g.rotate(0.1 - near * 0.14 + Math.sin(time * 0.8) * 0.035);
  const wave = Math.sin(time * 1.9) * 1.2;
  g.fillStyle = t.paleLo;
  g.beginPath();
  g.moveTo(-5, -9);
  g.bezierCurveTo(-11, -7, -11 - wave, 2, -13 - wave, 8);
  g.lineTo(-9.6 - wave, 6.6);
  g.bezierCurveTo(-8, 1, -7, -3, -4, -5);
  g.fill();
  shape(g, 'M-5 -7C-5.4 -1 -2 3.4 1.8 3.2C5.6 2.8 7 -1.6 6.6 -7Z', fall(g, -4, 0, 6, 0, t.paleLo, t.pale), t.lo, 0.4);
  shape(g, 'M-7 -6C-8.4 -13 -3.4 -17 1 -16.6C6.6 -16.2 9 -11.6 7.8 -6.4C3 -8.4 -2 -8.4 -7 -6Z', fall(g, -6, -16, 6, -6, t.pale, t.paleLo), t.lo, 0.5);
  shape(g, 'M-6.8 -9.4C-2 -12.4 4 -12 8 -9M-5.4 -13C-1 -15 3.6 -14.6 7 -12', null, t.lo, 0.55);
  shape(g, 'M2 -13.4L3.8 -11.2L2 -9L.2 -11.2Z', t.trim, t.lo, 0.4);
  for (const x of [-0.4, 5]) {
    g.fillStyle = t.dark;
    g.beginPath();
    g.arc(x, -4.4, 2.75, 0, TAU);
    g.fill();
    if (blinks(time, 3)) {
      g.fillStyle = t.trim;
      g.fillRect(x - 1.5, -4.7, 3, 0.7);
    } else {
      light(g, t.glow, x, -4.4, 4.5, 0.8);
      g.fillStyle = t.eye;
      g.beginPath();
      g.arc(x + 0.35, -4.1 + near * -0.3, 1.25, 0, TAU);
      g.fill();
    }
    g.strokeStyle = t.trim;
    g.lineWidth = 0.8;
    g.beginPath();
    g.arc(x, -4.4, 2.75, 0, TAU);
    g.stroke();
  }
  g.restore();

  // The open book, and what it lets go of
  const by = -23 + Math.sin(time * 1.4) * 0.6 - near * 1.2;
  light(g, t.glow, 13, by - 3, 25, 0.5 + near * 0.2);
  shape(g, 'M2 -32C6 -30.6 9 -28 11 -24.6L8.4 -21C5 -23 2.6 -25 .4 -28Z', fall(g, 2, -32, 8, -22, t.hi, t.mid), t.trim, 0.55);
  g.save();
  g.translate(13, by);
  shape(g, 'M-8 1.8L0 4L8 1.8L8 3.4L0 5.8L-8 3.4Z', t.lo, t.trim, 0.45);
  shape(g, 'M-7.6 1.8C-5 -1.6 -2 -1.4 0 1.4C2 -1.4 5 -1.6 7.6 1.8L0 4Z', fall(g, 0, -1, 0, 4, t.eye, t.paleLo), t.lo, 0.4);
  g.strokeStyle = t.lo;
  g.lineWidth = 0.4;
  g.globalAlpha = full * 0.6;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * 5.6, 0.9);
    g.lineTo(s * 1.8, 1.4);
    g.moveTo(s * 5.4, 1.9);
    g.lineTo(s * 1.8, 2.5);
    g.stroke();
  }
  g.fillStyle = t.eye;
  for (let i = 0; i < 4; i++) {
    const p = (time * 0.3 + i / 4) % 1;
    g.globalAlpha = full * Math.sin(p * Math.PI) * 0.95;
    const nx = Math.sin(p * 5 + i * 2.4) * 5;
    const ny = -2 - p * 22;
    if (i % 2) {
      // A note
      g.beginPath();
      g.ellipse(nx, ny, 1.5, 1.1, -0.4, 0, TAU);
      g.fill();
      g.fillRect(nx + 1, ny - 5, 0.6, 5);
    } else {
      g.beginPath();
      g.moveTo(nx, ny - 1.8);
      g.lineTo(nx + 1.2, ny);
      g.lineTo(nx, ny + 1.8);
      g.lineTo(nx - 1.2, ny);
      g.fill();
    }
  }
  g.globalAlpha = full;
  g.restore();
  shape(g, 'M8.6 -24.6Q11.6 -25.4 12.2 -22.6Q11.6 -20.4 8.4 -21Z', t.pale, t.lo, 0.4);
  g.restore();
}

function spirit(g: Ctx, t: Tone, time: number, near: number, crown: boolean): void {
  const y = -30 + Math.sin(time * 1.9) * 3;
  const full = g.globalAlpha;
  // What it says comes back from the ground below it
  g.strokeStyle = `rgba(${t.glow},1)`;
  for (let i = 0; i < 2; i++) {
    const p = (time * 0.4 + i * 0.5) % 1;
    g.globalAlpha = full * (1 - p) * 0.42;
    g.lineWidth = 1.2;
    g.beginPath();
    g.ellipse(0, -1, 4 + p * 20, 1 + p * 3.6, 0, 0, TAU);
    g.stroke();
  }
  g.globalAlpha = full;
  light(g, t.glow, 0, y, 46, 0.5 + near * 0.15);

  g.save();
  g.translate(0, y);
  g.rotate(Math.sin(time * 0.9) * 0.05);
  // Long sheets of veil, one behind the other, narrowing to nothing just above the ground
  const wave = (k: number, d: number): number => Math.sin(time * 1.6 - d * 0.9 + k) * d * 1.5;
  const sheet = (k: number, x: number, wide: number, long: number, top: string, a: number): void => {
    g.globalAlpha = full * a;
    g.fillStyle = fall(g, 0, -6, 0, long, top, t.lo, `rgba(${t.glow},0)`);
    g.beginPath();
    g.moveTo(x - wide * 0.55, -5);
    g.bezierCurveTo(x - wide * 1.15 + wave(k, 1), long * 0.25, x - wide * 0.7 + wave(k, 2), long * 0.62, x * 1.5 + wave(k, 3.4), long);
    g.bezierCurveTo(x + wide * 0.35 + wave(k, 2.2), long * 0.66, x + wide * 1.2 + wave(k, 1), long * 0.25, x + wide * 0.55, -5);
    g.fill();
  };
  sheet(0.4, -5.4, 5.4, 25, t.mid, 0.5);
  sheet(1.8, 5.2, 5, 23, t.mid, 0.5);
  sheet(1, 0, 8.4, 31, t.hi, 0.92);
  g.globalAlpha = full;
  // A fold of light down the middle
  g.strokeStyle = t.pale;
  g.lineWidth = 0.7;
  g.globalAlpha = full * 0.7;
  g.beginPath();
  g.moveTo(-1.6, 2);
  g.bezierCurveTo(-3 + wave(1, 1), 9, -1 + wave(1, 2), 17, wave(1, 3), 26);
  g.moveTo(3.4, 2);
  g.bezierCurveTo(4.6 + wave(1, 1), 8, 3 + wave(1, 2), 14, 1 + wave(1, 2.6), 21);
  g.stroke();
  g.globalAlpha = full;
  // Two thin sleeves, folded as if listening
  shape(g, 'M-7 -3.6C-9.6 2 -7.6 7 -1 7.6L4 6.4L.6 4.6C-3 4.4 -4 1.6 -3.4 -2.6Z', fall(g, -8, -4, 2, 8, t.hi, t.mid), t.pale, 0.5);
  shape(g, 'M7.4 -3.6C10 1.6 8.6 6 3 7.4L-1.4 6.6L2 4.6C4.8 4 5.4 1.4 4.6 -2.6Z', fall(g, 8, -4, 0, 8, t.hi, t.mid), t.pale, 0.5);
  // The hood is deep, and there is nobody in it: only a mask
  shape(g, 'M-8.6 -3C-11 -8.6 -9.4 -17.6 -3.6 -21.4C1.6 -24.4 8.4 -20.6 9.6 -13.6C10.2 -9.4 9.6 -5.8 8.6 -3C5.6 -.2 3.6 1.4 .6 3.4C-2.6 1.4 -5.6 -.2 -8.6 -3Z', fall(g, -6, -22, 5, 2, t.hi, t.mid, t.lo), t.pale, 0.8);
  shape(g, 'M-5.8 -8.6C-6.4 -14.6 -3 -18.8 1 -18.6C5.6 -18.4 7.6 -14 7.2 -8.8C6.6 -4 3.4 -1 .8 .8C-2.4 -1.2 -5.2 -4 -5.8 -8.6Z', t.dark);
  light(g, t.glow, 0.8, -9.6, 11, 0.4);
  shape(g, 'M-3.4 -10C-3.6 -14.4 -1.4 -16.4 1.2 -16.2C4 -16 5.8 -13.8 5.4 -9.8C5 -6 2.8 -3 1 -1.6C-1 -3 -3.2 -6 -3.4 -10Z', fall(g, -3, -15, 4, -2, t.pale, t.pale, t.paleLo));
  // Closed eyes. They open when somebody comes near
  g.strokeStyle = t.eye;
  g.fillStyle = t.eye;
  g.lineWidth = 0.85;
  g.lineCap = 'round';
  const open = blinks(time, 0.4) ? 0 : Math.max(0, near - 0.12) * 1.5;
  g.beginPath();
  if (open > 0.12) {
    g.ellipse(-0.9, -9.4, 1.15, Math.min(1.9, open * 1.9), -0.26, 0, TAU);
    g.ellipse(3.3, -9.4, 1.15, Math.min(1.9, open * 1.9), 0.26, 0, TAU);
    g.fill();
  } else {
    g.moveTo(-2.2, -9.6);
    g.quadraticCurveTo(-0.9, -8.1, 0.2, -9);
    g.moveTo(4.5, -9.6);
    g.quadraticCurveTo(3.3, -8.1, 2.2, -9);
    g.stroke();
  }
  shape(g, 'M3.4 -15.6L2.6 -13.4L3.6 -12.2L3 -10.8', null, t.lo, 0.5);
  shape(g, 'M1.1 -14.2L1.9 -12.8L1.1 -11.4L.3 -12.8Z', t.lo);

  // A broken ring over its head
  g.strokeStyle = t.trim;
  g.lineWidth = 1.2;
  g.save();
  g.translate(0.4, -26 + Math.sin(time * 1.9 + 1) * 0.8);
  g.beginPath();
  g.ellipse(0, 0, 8.4, 2.5, 0, 0.5, 2.8);
  g.stroke();
  g.beginPath();
  g.ellipse(0, 0, 8.4, 2.5, 0, 3.3, 5.9);
  g.stroke();
  if (crown) {
    g.fillStyle = t.trim;
    for (const [x, h] of [[-6.6, 4], [-3.4, 6], [0, 8], [3.4, 6], [6.6, 4]]) {
      g.beginPath();
      g.moveTo(x - 1, 0.6);
      g.lineTo(x, -h);
      g.lineTo(x + 1, 0.6);
      g.fill();
    }
  }
  g.restore();
  // Motes that circle it
  g.fillStyle = t.trim;
  for (let i = 0; i < 4; i++) {
    const a = time * 0.9 + (i * TAU) / 4;
    g.globalAlpha = full * (0.5 + 0.4 * Math.sin(a));
    g.beginPath();
    g.arc(Math.cos(a) * 16, -5 + Math.sin(a) * 5 + i * 2, 1.1, 0, TAU);
    g.fill();
  }
  g.globalAlpha = full;
  g.restore();
}

function monolith(g: Ctx, t: Tone, time: number, near: number): void {
  const full = g.globalAlpha;
  shadow(g, 19);
  light(g, t.glow, 0, -40, 50, 0.24 + near * 0.3);
  // The step it stands on
  shape(g, 'M-18 0L-17 -5.4L17.4 -5.4L18.4 0Z', fall(g, 0, -6, 0, 0, t.mid, t.lo), t.paleLo, 0.6);
  // The stone, broken at one corner
  shape(g, 'M-12.6 -5L-11.6 -50C-11 -58 -6 -63.4 1 -64L4.4 -59.4L7.4 -60.6L11 -51L12.6 -5Z', fall(g, -12, -60, 12, -4, t.hi, t.mid, t.lo));
  shape(g, 'M-12.6 -5L-11.6 -50C-11 -58 -6 -63.4 1 -64', null, t.pale, 1.1);
  shape(g, 'M4.4 -59.4L7.4 -60.6L11 -51L12.6 -5', null, t.lo, 1);
  shape(g, 'M-9.6 -8L-8.8 -49C-8 -55.6 -4 -59.6 .6 -60M8.4 -50L9.6 -8M-9.6 -8L9.6 -8', null, t.dark, 1);
  shape(g, 'M10 -36L5.4 -32L7 -27L3.8 -22M-11.6 -20L-8 -17.6L-9 -12', null, t.dark, 0.8);

  // Sun and moon, one inside the other: how the sky used to be
  const pulse = 0.5 + 0.3 * Math.sin(time * 1.7) + near * 0.3;
  g.save();
  g.translate(-0.2, -44.6);
  light(g, t.glow, 0, 0, 14, pulse * 0.7);
  g.globalAlpha = full * Math.min(1, 0.55 + pulse * 0.5);
  g.strokeStyle = t.trim;
  g.fillStyle = t.trim;
  g.lineWidth = 0.9;
  g.beginPath();
  g.arc(0, 0, 6.2, 0, TAU);
  g.stroke();
  g.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    g.moveTo(Math.cos(a) * 7.2, Math.sin(a) * 7.2);
    g.lineTo(Math.cos(a) * (i % 3 ? 8.4 : 9.4), Math.sin(a) * (i % 3 ? 8.4 : 9.4));
  }
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 4.4, 0.8, TAU - 0.8);
  g.arc(1.9, 0, 3.5, TAU - 1.2, 1.2, true);
  g.fill();
  g.restore();

  // The words light up one after another, all of them when you are close
  g.strokeStyle = t.trim;
  g.lineWidth = 1.05;
  g.lineCap = 'round';
  // Signs, not letters: phases, paths and stars
  const words = [
    'M1.8 0a1.8 1.8 0 1 1 -.1 -.6M0 0v.1',
    'M-2 1.6Q0 -3.4 2 1.6M0 .6v1.4',
    'M0 -2.2L1.5 0L0 2.2L-1.5 0Z',
    'M-2 -1Q0 1 2 -1M-2 1.4Q0 3 2 1.4',
    'M1.2 -2A2.2 2.2 0 1 0 1.2 2A1.7 1.7 0 0 1 1.2 -2Z',
    'M0 -2.2V2.2M-1.8 -.6L0 -2.2L1.8 -.6',
    'M-1.8 0h3.6M0 -1.8v.1M0 1.8v.1',
    'M-1.9 1.7L0 -1.8L1.9 1.7',
    'M-1.8 -1.4C.6 -2.4 -.6 2.4 1.8 1.4',
  ];
  for (let i = 0; i < 9; i++) {
    const wait = (time * 1.1 - i * 0.42) % 5;
    const lit = Math.max(near * 0.8, wait > 0 && wait < 1.4 ? Math.sin((wait / 1.4) * Math.PI) : 0);
    g.save();
    g.translate(-5.4 + (i % 3) * 5.4, -29.6 + Math.floor(i / 3) * 7.2);
    g.globalAlpha = full * (0.24 + lit * 0.76);
    g.stroke(pathOf(words[i]));
    g.restore();
  }
  g.globalAlpha = full;
  // Pieces that broke off, and never fell
  for (const [x, y, s, k] of [[9.4, -65, 2.6, 0], [14, -58.6, 1.8, 1.7], [5.4, -70, 1.7, 3.1]]) {
    g.save();
    g.translate(x, y + Math.sin(time * 1.2 + k) * 1.8);
    g.rotate(Math.sin(time * 0.5 + k) * 0.4);
    g.scale(s, s);
    shape(g, 'M-1 -.6L.2 -1.2L1.1 -.1L.5 1.1L-.8 .8Z', t.mid, t.pale, 0.3);
    g.restore();
  }
  // Something green has moved in
  shape(g, 'M-14 -5.4q-1 -4 -3 -5.4M-12 -5.4q0 -5 1.4 -7.4M13 -5.4q1.4 -4 3.4 -5M11.4 -5.4q0 -3 -1 -5.4', null, t.paleLo, 0.9);
}

export function drawPerson(
  ctx: Ctx,
  npc: StoryNpcDef,
  x: number,
  y: number,
  /** 1 when looking right, -1 when looking left */
  facing: number,
  reality: Reality,
  time: number,
  near: number
): void {
  // Nobody moves in step with anybody else
  const own = time + ((x * 0.37) % 7);
  ctx.save();
  ctx.translate(x, y);
  if (npc.kind !== 'monolith') ctx.scale(facing, 1);
  ctx.lineJoin = 'round';
  if (npc.kind === 'monolith') monolith(ctx, STONE[reality], own, near);
  else if (npc.kind === 'spirit') spirit(ctx, SPIRIT[reality], own, near, npc.name.startsWith('Crown'));
  else if (npc.kind === 'scholar') scholar(ctx, SCHOLAR[reality], own, near);
  else keeper(ctx, KEEPER[reality], own, near);
  ctx.restore();
}
