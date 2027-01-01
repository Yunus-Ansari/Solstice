import { INTERNAL_HEIGHT as H, INTERNAL_WIDTH as W } from '../engine/constants';
import type { Reality } from '../engine/types';
import { farCity, middleCity, nearColumns, wellChains, wellWall, type CityTone } from './ruinsScenery';

/**
 * What lies far behind the rooms of the world. Each layer is painted once, as a strip
 * that repeats, and then only slid sideways: near layers faster than far ones.
 */

type Ctx = CanvasRenderingContext2D;
export type Scenery = 'ruins' | 'well' | 'canyon' | 'underworld' | 'heights';

/** Length of one strip before it repeats, and how tall it is */
const P = 1500;
/** Each strip runs on a little under the next one, so that no seam shows between them */
const LAP = 2;
const TALL = 700;
const TAU = Math.PI * 2;

const rand = (i: number, k: number): number => {
  const v = Math.sin(i * 91.7 + k * 269.3) * 43758.5453;
  return v - Math.floor(v);
};

const strips = new Map<string, HTMLCanvasElement>();
function strip(key: string, paint: (g: Ctx) => void): HTMLCanvasElement {
  let c = strips.get(key);
  if (!c) {
    // Room for two neighbouring scenes, each on both sides of the world
    if (strips.size >= 14) strips.clear();
    c = document.createElement('canvas');
    c.width = P + LAP;
    c.height = TALL;
    const g = c.getContext('2d')!;
    // Whatever crosses one end comes back in at the other
    for (const x of [-P, 0, P]) {
      g.save();
      g.translate(x, 0);
      paint(g);
      g.restore();
    }
    strips.set(key, c);
  }
  return c;
}

function slide(ctx: Ctx, picture: HTMLCanvasElement, x: number, y: number): void {
  let at = -(((x % P) + P) % P);
  for (; at < W; at += P) ctx.drawImage(picture, at, y);
}

function sky(ctx: Ctx, stops: Array<[number, string]>): void {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  for (const [t, c] of stops) g.addColorStop(t, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function glow(ctx: Ctx, x: number, y: number, r: number, rgb: string, a: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.4, `rgba(${rgb},${a * 0.36})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function down(g: Ctx, y0: number, y1: number, a: string, b: string): CanvasGradient {
  const p = g.createLinearGradient(0, y0, 0, y1);
  p.addColorStop(0, a);
  p.addColorStop(1, b);
  return p;
}

// ------------------------------------------------------------------- Dawn Ruins

const CITY: Record<Reality, [CityTone, CityTone, CityTone]> = {
  solar: [
    { top: '#B4604F', low: '#E8A06A', rim: '#FFD7A0', line: '#8E4643', lamp: '255,232,170' },
    { top: '#6E2F3C', low: '#B2604C', rim: '#F5AE76', line: '#4A1E30', lamp: '255,214,130' },
    { top: '#552633', low: '#8C4640', rim: '#B8644E', line: '#3A1824', lamp: '255,200,110' },
  ],
  eclipse: [
    { top: '#20316F', low: '#3C5CA0', rim: '#7FA6E6', line: '#182458', lamp: '140,250,240' },
    { top: '#121B4C', low: '#263C80', rim: '#5C86D6', line: '#0A1036', lamp: '120,246,238' },
    { top: '#0D1440', low: '#1C2F6C', rim: '#33539C', line: '#080C2C', lamp: '110,240,232' },
  ],
};

function stars(ctx: Ctx, n: number, time: number, x: number): void {
  ctx.fillStyle = '#DCEBFF';
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = (0.25 + 0.6 * Math.abs(Math.sin(time * (0.5 + rand(i, 3)) + i))) * 0.8;
    const s = i % 9 === 0 ? 2 : 1.2;
    ctx.fillRect((((rand(i, 1) * W - x * 0.008) % W) + W) % W, rand(i, 2) * H * 0.62, s, s);
  }
  ctx.globalAlpha = 1;
}

/** The great sun and the great moon, inside the ring the old builders measured them with */
function greatLight(ctx: Ctx, sun: boolean, time: number, sx: number, sy: number): void {
  const rad = sun ? 92 : 84;
  const rgb = sun ? '255,206,130' : '86,226,236';
  glow(ctx, sx, sy, 400, rgb, sun ? 0.62 : 0.34);
  if (sun) {
    const face = ctx.createLinearGradient(0, sy - rad, 0, sy + rad);
    face.addColorStop(0, '#FFFBEA');
    face.addColorStop(0.55, '#FFEBB8');
    face.addColorStop(1, '#FFC27A');
    ctx.fillStyle = face;
  } else {
    // Light escaping round the edge of the dark disc, never quite still
    ctx.save();
    ctx.translate(sx, sy);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + time * 0.012;
      const long = 14 + 30 * rand(i, 8) * (0.75 + 0.25 * Math.sin(time * 0.7 + i * 1.9));
      ctx.fillStyle = 'rgba(130,244,240,0.1)';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.13) * rad, Math.sin(a - 0.13) * rad);
      ctx.lineTo(Math.cos(a) * (rad + long), Math.sin(a) * (rad + long));
      ctx.lineTo(Math.cos(a + 0.13) * rad, Math.sin(a + 0.13) * rad);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#050818';
  }
  ctx.beginPath();
  ctx.arc(sx, sy, rad, 0, TAU);
  ctx.fill();
  if (!sun) {
    for (const [w, c] of [[9, 'rgba(110,240,238,0.2)'], [4.5, 'rgba(120,244,240,0.4)'], [1.8, '#C4FFFA']] as const) {
      ctx.lineWidth = w;
      ctx.strokeStyle = c;
      ctx.stroke();
    }
  }
  // The measuring ring: fine lines, marks, and a small body travelling round it
  ctx.save();
  ctx.translate(sx, sy);
  ctx.strokeStyle = sun ? '#FFE9BE' : '#8FF4EE';
  ctx.globalAlpha = 0.34;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, rad + 30, 0, TAU);
  ctx.moveTo(rad + 36, 0);
  ctx.arc(0, 0, rad + 36, 0, TAU);
  ctx.stroke();
  ctx.rotate(time * (sun ? 0.02 : -0.025));
  ctx.beginPath();
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU;
    const r1 = rad + (i % 5 ? 33 : 26);
    ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.lineTo(Math.cos(a) * (rad + 36), Math.sin(a) * (rad + 36));
  }
  ctx.stroke();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = sun ? '#FFF6DC' : '#CFFFFB';
  ctx.beginPath();
  ctx.arc(rad + 33, 0, 4, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Long thin clouds lying across the sky */
function streaks(g: Ctx, color: string): void {
  g.fillStyle = color;
  for (let i = 0; i < 15; i++) {
    const cx = rand(i, 21) * P;
    const cy = 70 + rand(i, 22) * 250;
    const long = 90 + rand(i, 23) * 210;
    g.globalAlpha = 0.1 + rand(i, 24) * 0.2;
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.ellipse(cx + (k - 1) * long * 0.4, cy + (rand(i * 3 + k, 25) - 0.5) * 9, long * (0.75 - k * 0.16), 2.2 + rand(i * 3 + k, 26) * 3.4, 0, 0, TAU);
      g.fill();
    }
  }
  g.globalAlpha = 1;
}

function ruins(ctx: Ctx, re: Reality, time: number, camX: number, camY: number, along = 0, up = 0): void {
  const sun = re === 'solar';
  sky(ctx, sun
    ? [[0, '#331530'], [0.3, '#74303F'], [0.58, '#C2604A'], [0.8, '#F0A266'], [1, '#FBD494']]
    : [[0, '#03051A'], [0.42, '#0A113C'], [0.76, '#1B2D72'], [1, '#3558A2']]);
  if (!sun) stars(ctx, 70, time, camX);
  greatLight(ctx, sun, time, W * 0.56 - camX * 0.014, H * 0.4 - camY * 0.02);
  const x = camX + along;
  const y = camY;
  const [far, middle, near] = CITY[re];
  const k = re + 'r';
  slide(ctx, strip(k + 1, (g) => {
    streaks(g, sun ? '#FFE0AE' : '#5C7FCC');
    farCity(g, far);
  }), x * 0.045, 44 - up * 0.7 - y * 0.03);
  glow(ctx, W / 2, H * 0.94, 520, sun ? '255,190,120' : '80,140,220', 0.3);
  // A few birds, a long way off
  ctx.strokeStyle = sun ? 'rgba(60,20,30,0.6)' : 'rgba(170,220,255,0.4)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const bx = (((i * 23 + (i % 3) * 14 + time * 9 - x * 0.05) % 1300) + 1300) % 1300 - 150;
    const by = 120 + (i % 4) * 11 + Math.sin(time * 0.5 + i) * 5 - y * 0.03;
    const flap = Math.sin(time * 5 + i * 1.3) * 3;
    ctx.moveTo(bx - 6, by - flap);
    ctx.quadraticCurveTo(bx - 2, by - 2, bx, by);
    ctx.quadraticCurveTo(bx + 2, by - 2, bx + 6, by - flap);
  }
  ctx.stroke();
  slide(ctx, strip(k + 2, (g) => middleCity(g, middle)), x * 0.1, 40 - up - y * 0.05);
  glow(ctx, W / 2, H + 60, 560, sun ? '255,170,110' : '70,120,210', 0.26);
  slide(ctx, strip(k + 3, (g) => nearColumns(g, near)), x * 0.19, 60 - up - y * 0.075);
  // Below the end of the pictures
  const end = TALL + 59 - up - y * 0.075;
  if (end < H) {
    ctx.fillStyle = near.low;
    ctx.fillRect(0, end, W, H - end);
  }
}

/** Down in the Old Well there is no sky: only the round wall, and light from far above */
function well(ctx: Ctx, re: Reality, time: number, x: number, y: number): void {
  const sun = re === 'solar';
  sky(ctx, sun ? [[0, '#5A2E30'], [0.5, '#3A1C26'], [1, '#22101A']] : [[0, '#1D3270'], [0.5, '#101B48'], [1, '#070B26']]);
  const tone: CityTone = sun
    ? { top: '#7A4238', low: '#4A242A', rim: '#F0B07A', line: '#1C0C14', lamp: '255,196,110' }
    : { top: '#2A4590', low: '#16245C', rim: '#8CB8F4', line: '#050920', lamp: '110,244,236' };
  const k = re + 'w';
  slide(ctx, strip(k + 1, (g) => wellWall(g, tone)), x * 0.08, -y * 0.07);
  // The wall is round: it falls into shadow on both sides
  const round = ctx.createLinearGradient(0, 0, W, 0);
  const dark = sun ? '20,8,14' : '4,6,24';
  round.addColorStop(0, `rgba(${dark},0.82)`);
  round.addColorStop(0.3, `rgba(${dark},0.12)`);
  round.addColorStop(0.7, `rgba(${dark},0.12)`);
  round.addColorStop(1, `rgba(${dark},0.82)`);
  ctx.fillStyle = round;
  ctx.fillRect(0, 0, W, H);
  // Daylight, weaker the deeper you are
  const depth = Math.max(0.25, 1 - y / 1700);
  const rgb = sun ? '255,214,150' : '130,220,246';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) {
    const lx = W * (0.36 + i * 0.09) - x * 0.03 + Math.sin(time * 0.2 + i * 2) * 14;
    const ray = ctx.createLinearGradient(0, -20, 0, H);
    ray.addColorStop(0, `rgba(${rgb},${(0.13 + 0.03 * Math.sin(time * 0.5 + i)) * depth})`);
    ray.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(lx, -20);
    ctx.lineTo(lx + 46, -20);
    ctx.lineTo(lx + 20 + i * 26, H);
    ctx.lineTo(lx - 90 + i * 26, H);
    ctx.fill();
  }
  ctx.restore();
  slide(ctx, strip(k + 2, (g) => wellChains(g, { ...tone, top: sun ? '#1E0D15' : '#060A24' })), x * 0.17, -20 - y * 0.05);
}

// ---------------------------------------------------------------- Mirror Canyon

/** Flat-topped mountains with worn sides and bands of stone */
function mesas(g: Ctx, seed: number, n: number, base: number, high: number, top: string, low: string, band: string): void {
  for (let i = 0; i < n; i++) {
    const cx = ((i + 0.5 + (rand(i, seed) - 0.5) * 0.7) / n) * P;
    const w = (P / n) * (0.42 + rand(i, seed + 1) * 0.5);
    const h = high * (0.5 + rand(i, seed + 2) * 0.5);
    const y = base - h;
    const shape = () => {
      g.beginPath();
      g.moveTo(cx - w * 0.78, TALL);
      g.bezierCurveTo(cx - w * 0.64, base - h * 0.2, cx - w * 0.52, base - h * 0.34, cx - w * 0.5, base - h * 0.52);
      g.lineTo(cx - w * 0.47, y + 20);
      g.quadraticCurveTo(cx - w * 0.46, y + 3, cx - w * 0.4, y);
      g.lineTo(cx - w * 0.06, y + 3);
      g.lineTo(cx - w * 0.03, y - h * 0.07);
      g.lineTo(cx + w * 0.34, y - h * 0.07);
      g.quadraticCurveTo(cx + w * 0.43, y - h * 0.05, cx + w * 0.44, y + 14);
      g.lineTo(cx + w * 0.49, base - h * 0.5);
      g.bezierCurveTo(cx + w * 0.55, base - h * 0.3, cx + w * 0.68, base - h * 0.18, cx + w * 0.82, TALL);
      g.closePath();
    };
    shape();
    g.fillStyle = down(g, y, base + 90, top, low);
    g.fill();
    g.save();
    shape();
    g.clip();
    g.strokeStyle = band;
    // Bands of stone lean a little and gather in groups
    const dip = (rand(i, seed + 8) - 0.5) * 34;
    for (let b = 0; b < 7; b++) {
      const by = y + h * (0.08 + rand(i * 9 + b, seed) ** 1.3 * 0.95);
      g.lineWidth = 1.5 + rand(b + i, seed + 5) * 9;
      g.globalAlpha = 0.08 + rand(b, seed + 6) * 0.13;
      g.beginPath();
      g.moveTo(cx - w, by - dip);
      g.bezierCurveTo(cx - w * 0.3, by - dip * 0.2 + 5, cx + w * 0.3, by + dip * 0.4 - 5, cx + w, by + dip);
      g.stroke();
    }
    // Where rain has cut into the edge: long shadows, wide at the top and gone by the foot
    g.fillStyle = low;
    for (let k = 0; k < 4; k++) {
      const x = cx - w * 0.4 + rand(k * 3 + i, seed + 9) * w * 0.8;
      const wide = 5 + rand(k + i, seed + 10) * 16;
      const len = h * (0.3 + rand(k, seed + i) * 0.5);
      g.globalAlpha = 0.3;
      g.beginPath();
      g.moveTo(x, y - h * 0.08);
      g.lineTo(x + wide, y - h * 0.08);
      g.quadraticCurveTo(x + wide * 0.8, y + len * 0.5, x + wide * 0.5 + (x - cx) * 0.12, y + len);
      g.quadraticCurveTo(x + 2, y + len * 0.4, x, y - h * 0.08);
      g.fill();
    }
    g.restore();
    g.globalAlpha = 1;
  }
}

/** Great slabs of polished stone, left standing in the sand. They show a sky that isn't there. */
function mirrors(g: Ctx, seed: number, n: number, base: number, frame: string, stops: string[], shine: string): void {
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5 + (rand(i, seed) - 0.5) * 0.6) / n) * P;
    const h = 130 + rand(i, seed + 1) * 190;
    const w = 26 + rand(i, seed + 2) * 34;
    const lean = (rand(i, seed + 3) - 0.5) * 0.24;
    g.save();
    g.translate(x, base + 30);
    g.rotate(lean);
    const shape = (e: number) => {
      g.beginPath();
      g.moveTo(-w / 2 - e, 90);
      g.lineTo(-w / 2 - e, -h * 0.86);
      g.lineTo(-w * 0.12, -h - e * 1.6);
      g.lineTo(w / 2 + e, -h * 0.8);
      g.lineTo(w / 2 + e, 90);
      g.closePath();
    };
    shape(3);
    g.fillStyle = frame;
    g.fill();
    shape(0);
    const p = g.createLinearGradient(-w / 2, -h, w / 2, 40);
    stops.forEach((s, k) => p.addColorStop(k / (stops.length - 1), s));
    g.fillStyle = p;
    g.fill();
    g.clip();
    g.fillStyle = shine;
    g.beginPath();
    g.moveTo(-w / 2, -h * 0.5);
    g.lineTo(w / 2, -h * 0.86);
    g.lineTo(w / 2, -h * 0.7);
    g.lineTo(-w / 2, -h * 0.32);
    g.fill();
    g.globalAlpha = 0.5;
    g.fillRect(-w / 2, -h, 1.6, h + 90);
    g.restore();
  }
}

function canyon(ctx: Ctx, re: Reality, time: number, x: number, y: number): void {
  const sun = re === 'solar';
  sky(ctx, sun
    ? [[0, '#3A1626'], [0.34, '#7E2F34'], [0.62, '#C9603C'], [0.84, '#F2A65A'], [1, '#F7C67C']]
    : [[0, '#04061A'], [0.45, '#0D1440'], [0.8, '#23357A'], [1, '#3A5AA0']]);
  const sx = W * 0.64 - x * 0.012;
  const sy = H * 0.5 - y * 0.02;
  if (!sun) {
    ctx.fillStyle = '#DCEBFF';
    for (let i = 0; i < 60; i++) {
      ctx.globalAlpha = (0.25 + 0.6 * Math.abs(Math.sin(time * (0.5 + rand(i, 3)) + i))) * 0.8;
      const s = i % 9 === 0 ? 2 : 1.2;
      ctx.fillRect((((rand(i, 1) * W - x * 0.008) % W) + W) % W, rand(i, 2) * H * 0.6, s, s);
    }
    ctx.globalAlpha = 1;
  }
  glow(ctx, sx, sy, 330, sun ? '255,214,140' : '96,214,236', sun ? 0.7 : 0.36);
  ctx.beginPath();
  ctx.arc(sx, sy, sun ? 62 : 52, 0, TAU);
  ctx.fillStyle = sun ? '#FFF0C8' : '#070B24';
  ctx.fill();
  if (!sun) {
    ctx.strokeStyle = 'rgba(120,244,240,0.35)';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = '#A8FBF6';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  const k = re + 'c';
  slide(ctx, strip(k + 1, (g) => mesas(g, 11, 7, 430, 190, sun ? '#B9553F' : '#2A3F8A', sun ? '#E28E54' : '#3F62AE', sun ? '#F0A868' : '#5C80D0')), x * 0.05, 26 - y * 0.03);
  slide(ctx, strip(k + 2, (g) => {
    mesas(g, 23, 5, 470, 270, sun ? '#7C3033' : '#17235E', sun ? '#B8583E' : '#2B4690', sun ? '#D07A4E' : '#3E5CAE');
    mirrors(g, 31, 6, 460, sun ? '#4A1B24' : '#0A1038', sun ? ['#FFE9BE', '#F0A05C', '#8C3A3A', '#FBD08A'] : ['#D8FFFF', '#58B8DC', '#1C3A8A', '#A0F0F2'], sun ? 'rgba(255,255,240,0.5)' : 'rgba(230,255,255,0.42)');
  }), x * 0.11, 34 - y * 0.05);
  glow(ctx, W / 2, H + 40, 560, sun ? '255,190,120' : '90,150,220', 0.22);
  slide(ctx, strip(k + 3, (g) => mesas(g, 47, 6, 560, 190, sun ? '#4A1B25' : '#0B1240', sun ? '#6E2C2C' : '#152258', sun ? '#8E4036' : '#24387C')), x * 0.2, 48 - y * 0.08);
}

// ------------------------------------------------------------ Hollow Underworld

function spikesOfStone(g: Ctx, seed: number, n: number, fromTop: boolean, long: number, color: string, tip: string): void {
  for (let i = 0; i < n; i++) {
    const x = ((i + rand(i, seed)) / n) * P;
    const l = long * (0.3 + rand(i, seed + 1) ** 2 * 0.9);
    const w = 14 + rand(i, seed + 2) * 44;
    g.save();
    if (!fromTop) {
      g.translate(0, TALL);
      g.scale(1, -1);
    }
    g.fillStyle = down(g, 0, l, color, tip);
    g.beginPath();
    g.moveTo(x - w, -2);
    g.bezierCurveTo(x - w * 0.36, l * 0.16, x - w * 0.22, l * 0.5, x + (rand(i, seed + 3) - 0.5) * 8, l);
    g.bezierCurveTo(x + w * 0.2, l * 0.5, x + w * 0.34, l * 0.2, x + w, -2);
    g.fill();
    g.restore();
  }
}

/** Buried halls: rows of arches, the nearest too large to have been made for people */
function arches(g: Ctx, seed: number, n: number, base: number, high: number, color: string, low: string, light: string): void {
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * P + (rand(i, seed) - 0.5) * 50;
    const w = (P / n) * 0.36;
    const h = high * (0.72 + rand(i, seed + 1) * 0.28);
    g.fillStyle = down(g, base - h, base + 60, color, low);
    g.beginPath();
    g.moveTo(x - w, TALL);
    g.lineTo(x - w, base - h * 0.7);
    g.quadraticCurveTo(x - w, base - h, x, base - h * 1.12);
    g.quadraticCurveTo(x + w, base - h, x + w, base - h * 0.7);
    g.lineTo(x + w, TALL);
    g.lineTo(x + w * 0.62, TALL);
    g.lineTo(x + w * 0.62, base - h * 0.58);
    g.quadraticCurveTo(x + w * 0.6, base - h * 0.82, x, base - h * 0.92);
    g.quadraticCurveTo(x - w * 0.6, base - h * 0.82, x - w * 0.62, base - h * 0.58);
    g.lineTo(x - w * 0.62, TALL);
    g.closePath();
    g.fill();
    g.strokeStyle = light;
    g.globalAlpha = 0.32;
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x - w * 0.62, base);
    g.lineTo(x - w * 0.62, base - h * 0.58);
    g.quadraticCurveTo(x - w * 0.6, base - h * 0.82, x, base - h * 0.92);
    g.quadraticCurveTo(x + w * 0.6, base - h * 0.82, x + w * 0.62, base - h * 0.58);
    g.stroke();
    g.globalAlpha = 1;
  }
}

function mushrooms(g: Ctx, seed: number, n: number, base: number, cap: string, stem: string, rgb: string): void {
  for (let i = 0; i < n; i++) {
    const x = rand(i, seed) * P;
    const h = 26 + rand(i, seed + 1) * 74;
    const w = 12 + rand(i, seed + 2) * 24;
    const y = base + rand(i, seed + 3) * 40;
    glow(g, x, y - h, w * 3.6, rgb, 0.3);
    g.strokeStyle = stem;
    g.lineWidth = 3 + w * 0.12;
    g.beginPath();
    g.moveTo(x + 6, y + 60);
    g.quadraticCurveTo(x - 5, y - h * 0.4, x, y - h);
    g.stroke();
    g.fillStyle = cap;
    g.beginPath();
    g.moveTo(x - w, y - h + 4);
    g.bezierCurveTo(x - w * 0.9, y - h - w * 0.9, x + w * 0.9, y - h - w * 0.9, x + w, y - h + 4);
    g.quadraticCurveTo(x, y - h - 3, x - w, y - h + 4);
    g.fill();
  }
}

function underworld(ctx: Ctx, re: Reality, time: number, x: number, y: number): void {
  const sun = re === 'solar';
  sky(ctx, sun
    ? [[0, '#17111A'], [0.5, '#33231F'], [1, '#57382A']]
    : [[0, '#03080F'], [0.5, '#08222E'], [1, '#0F4048']]);
  const rgb = sun ? '255,190,110' : '96,240,206';
  glow(ctx, W * 0.5 - x * 0.02, H * 0.86, 480, rgb, 0.26);
  const k = re + 'u';
  slide(ctx, strip(k + 1, (g) => {
    arches(g, 5, 5, 470, 330, sun ? '#2E1F22' : '#0A2A38', sun ? '#4A3028' : '#124652', sun ? '#E0A868' : '#7CF0DC');
    spikesOfStone(g, 8, 18, true, 190, sun ? '#20161B' : '#061720', sun ? '#33231F' : '#0A2A36');
  }), x * 0.06, -10 - y * 0.03);
  // Light falls through cracks far above
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const lx = ((((i * 390 + 160 - x * 0.09) % 1170) + 1170) % 1170) - 100;
    ctx.globalAlpha = 0.07 + 0.025 * Math.sin(time * 0.6 + i * 2);
    ctx.fillStyle = `rgb(${rgb})`;
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx + 34, 0);
    ctx.lineTo(lx - 40, H);
    ctx.lineTo(lx - 150, H);
    ctx.fill();
  }
  ctx.restore();
  slide(ctx, strip(k + 2, (g) => {
    mushrooms(g, 14, 15, 500, sun ? '#E8A860' : '#5CE8C8', sun ? '#5A3C30' : '#17545A', rgb);
    spikesOfStone(g, 17, 14, false, 190, sun ? '#1A1217' : '#04121A', sun ? '#241A1C' : '#08202A');
    spikesOfStone(g, 21, 13, true, 240, sun ? '#120D13' : '#030D14', sun ? '#1E1519' : '#06181F');
  }), x * 0.16, 4 - y * 0.07);
  // Embers, or spores
  ctx.fillStyle = `rgba(${rgb},0.8)`;
  for (let i = 0; i < 26; i++) {
    const sp = 6 + rand(i, 4) * 12;
    const px = (((rand(i, 5) * W - x * 0.2 + Math.sin(time * 0.4 + i) * 22) % W) + W) % W;
    const py = (((rand(i, 6) * H - time * sp - y * 0.1) % H) + H) % H;
    ctx.globalAlpha = 0.2 + 0.5 * Math.abs(Math.sin(time * 0.9 + i * 1.7));
    ctx.beginPath();
    ctx.arc(px, py, 0.8 + rand(i, 7) * 1.2, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// --------------------------------------------------------------- Aurora Heights

function clouds(g: Ctx, seed: number, n: number, base: number, size: number, top: string, low: string): void {
  g.fillStyle = down(g, base - size * 1.1, base + size * 1.4, top, low);
  g.beginPath();
  g.rect(-10, base, P + 20, TALL - base);
  for (let i = 0; i < n; i++) {
    const x = ((i + rand(i, seed) * 0.8) / n) * P;
    const r = size * (0.45 + rand(i, seed + 1) * 0.6);
    g.moveTo(x + r * 1.5, base + 4);
    g.ellipse(x, base + 4, r * 1.5, r * 0.8, 0, 0, TAU);
    g.moveTo(x + r * 0.9, base - r * 0.4);
    g.ellipse(x + r * 0.2, base - r * 0.4, r * 0.8, r * 0.6, 0, 0, TAU);
  }
  g.fill();
}

function islands(g: Ctx, seed: number, n: number, color: string, low: string, light: string): void {
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5 + (rand(i, seed) - 0.5) * 0.6) / n) * P;
    const y = 160 + rand(i, seed + 1) * 220;
    const w = 40 + rand(i, seed + 2) * 74;
    g.fillStyle = down(g, y, y + w * 1.2, color, low);
    g.beginPath();
    g.moveTo(x - w, y);
    g.quadraticCurveTo(x, y - 7, x + w, y);
    g.bezierCurveTo(x + w * 0.7, y + w * 0.4, x + w * 0.25, y + w * 0.6, x + w * 0.1, y + w * 1.15);
    g.bezierCurveTo(x - w * 0.12, y + w * 0.7, x - w * 0.6, y + w * 0.45, x - w, y);
    g.fill();
    // A broken tower on some of them
    if (i % 2 === 0) {
      g.beginPath();
      g.moveTo(x - 9, y);
      g.lineTo(x - 7, y - w * 0.9);
      g.lineTo(x - 2, y - w * 1.02);
      g.lineTo(x + 2, y - w * 0.8);
      g.lineTo(x + 8, y - w * 0.86);
      g.lineTo(x + 10, y);
      g.fill();
    }
    g.strokeStyle = light;
    g.globalAlpha = 0.5;
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x - w + 3, y);
    g.quadraticCurveTo(x, y - 7, x + w - 3, y);
    g.stroke();
    g.globalAlpha = 1;
  }
}

const VEIL_W = 98;
const VEIL_H = 42;
let veil: HTMLCanvasElement | null = null;
/** What the veil shows now, so that slow curtains are not repainted sixty times a second */
let veilFor = '';

function paintVeil(v: Ctx, bands: Array<[string, number]>, time: number, x: number, y: number, u: number): void {
  v.globalCompositeOperation = 'source-over';
  v.clearRect(0, 0, VEIL_W, VEIL_H);
  v.globalCompositeOperation = 'lighter';
  bands.forEach(([rgb, a], b) => {
    const base = 150 + b * 46 - y * 0.02;
    for (let i = 0; i < VEIL_W; i++) {
      const px = (i - 1) * u;
      const e = base + Math.sin(px * 0.0058 + time * 0.13 + b * 1.9 + x * 0.0006) * 46 + Math.sin(px * 0.015 - time * 0.21 + b) * 15;
      const tall = 130 + 60 * Math.sin(px * 0.013 + time * 0.35 + b * 2.4);
      const p = v.createLinearGradient(0, (e - tall) / u, 0, (e + 22) / u);
      p.addColorStop(0, `rgba(${rgb},0)`);
      p.addColorStop(0.74, `rgba(${rgb},${a * (0.55 + 0.3 * Math.sin(px * 0.021 + time * 0.5 + b) + 0.15 * Math.sin(px * 0.07 + time * 0.9))})`);
      p.addColorStop(1, `rgba(${rgb},0)`);
      v.fillStyle = p;
      v.fillRect(i, (e - tall) / u, 1, (tall + 22) / u);
    }
  });
}

function heights(ctx: Ctx, re: Reality, time: number, x: number, y: number): void {
  const sun = re === 'solar';
  sky(ctx, sun
    ? [[0, '#4C3A72'], [0.4, '#A4688C'], [0.7, '#EFA489'], [1, '#FFD9A6']]
    : [[0, '#03041C'], [0.5, '#0C1250'], [1, '#26398E']]);
  if (sun) {
    const sx = W * 0.3 - x * 0.01;
    glow(ctx, sx, H * 0.62, 380, '255,236,190', 0.8);
    ctx.fillStyle = '#FFF6DC';
    ctx.beginPath();
    ctx.arc(sx, H * 0.62, 44, 0, TAU);
    ctx.fill();
  } else {
    ctx.fillStyle = '#F0F4FF';
    for (let i = 0; i < 90; i++) {
      ctx.globalAlpha = 0.2 + 0.65 * Math.abs(Math.sin(time * (0.4 + rand(i, 3)) + i));
      const s = i % 11 === 0 ? 2.2 : 1.2;
      ctx.fillRect((((rand(i, 1) * W - x * 0.006) % W) + W) % W, rand(i, 2) * H * 0.75, s, s);
    }
    ctx.globalAlpha = 1;
  }
  // The aurora: curtains of light. By day only a hint of them is left
  const bands: Array<[string, number]> = sun
    ? [['255,240,214', 0.16], ['255,196,214', 0.14]]
    : [['88,244,190', 0.44], ['98,180,255', 0.34], ['196,120,255', 0.3]];
  // Worked out on a tiny picture and stretched, which also makes it soft
  if (!veil) {
    veil = document.createElement('canvas');
    veil.width = VEIL_W;
    veil.height = VEIL_H;
  }
  const u = W / (VEIL_W - 2);
  const moment = re + Math.floor(time * 12);
  if (moment !== veilFor) {
    veilFor = moment;
    paintVeil(veil.getContext('2d')!, bands, time, x, y, u);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(veil, -u, 0, VEIL_W * u, VEIL_H * u);
  ctx.restore();
  const k = re + 'h';
  slide(ctx, strip(k + 1, (g) => islands(g, 7, 5, sun ? '#9A6A92' : '#1E2C78', sun ? '#D893A0' : '#3448A0', sun ? '#FFE6C8' : '#A8C4FF')), x * 0.05, 20 - y * 0.03);
  slide(ctx, strip(k + 2, (g) => clouds(g, 3, 16, 470, 74, sun ? '#FFE3C4' : '#4258B4', sun ? '#E79C94' : '#1C2A78')), x * 0.09 + time * 4, 20 - y * 0.05);
  slide(ctx, strip(k + 3, (g) => islands(g, 19, 4, sun ? '#6E4A78' : '#111A58', sun ? '#A8708E' : '#223082', sun ? '#FFD8B8' : '#86A6F4')), x * 0.14, 70 - y * 0.07);
  slide(ctx, strip(k + 4, (g) => clouds(g, 29, 13, 545, 96, sun ? '#FFF2DC' : '#5870CC', sun ? '#F0B0A0' : '#263690')), x * 0.2 + time * 9, 24 - y * 0.08);
}

type Scene = typeof ruins;
const shifted = (scene: (ctx: Ctx, re: Reality, time: number, x: number, y: number) => void): Scene =>
  (ctx, re, time, x, y, along = 0) => scene(ctx, re, time, x + along, y);

const SCENES: Record<string, Scene> = {
  ruins,
  well,
  canyon: shifted(canyon),
  underworld: shifted(underworld),
  heights: shifted(heights),
};

/** `x` and `y` are where the camera is in the room, `along` where the room lies in the scenery, `up` how far to raise it */
export function drawPictureBackdrop(ctx: Ctx, scenery: Scenery, reality: Reality, time: number, x: number, y: number, along = 0, up = 0): void {
  // The first time, paint the other side too, while the screen is still dark: shifting must not wait
  const other: Reality = reality === 'solar' ? 'eclipse' : 'solar';
  if (!strips.has(other + scenery[0] + 1)) SCENES[scenery](ctx, other, time, x, y, along, up);
  SCENES[scenery](ctx, reality, time, x, y, along, up);
}

const stills = new Map<string, HTMLCanvasElement>();

/** One small picture of a scenery that doesn't move, for level cards and the editor */
export function drawBackdropStill(ctx: Ctx, scenery: Scenery, reality: Reality, w = W, h = H): void {
  const key = scenery + reality;
  let c = stills.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = W / 2;
    c.height = H / 2;
    const g = c.getContext('2d')!;
    g.scale(0.5, 0.5);
    SCENES[scenery](g, reality, 0, 0, 0, 0, 0);
    stills.set(key, c);
  }
  ctx.drawImage(c, 0, 0, w, h);
}
