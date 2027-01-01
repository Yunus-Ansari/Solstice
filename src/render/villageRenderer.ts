import { TILE_SIZE as T } from '../engine/constants';
import type { LevelData, Reality } from '../engine/types';

/**
 * The houses of Evenfall. They stand behind everything that can be walked on and are only a
 * picture: each house is painted once for the Sun and once for the Moon, and kept. What moves is
 * drawn on top: light in the windows, smoke, lamps on their strings and the sign of the store.
 */

type Ctx = CanvasRenderingContext2D;
type Box = { x: number; y: number; w: number; h: number };
const TAU = Math.PI * 2;

interface Tone {
  hi: string;
  wall: string;
  lo: string;
  trim: string;
  roofHi: string;
  roof: string;
  roofLo: string;
  wood: string;
  woodLo: string;
  dark: string;
  pane: string;
  glow: string;
  cloth: string;
  clothLo: string;
  paper: string;
  leaf: string;
  leafLo: string;
  smoke: string;
}
const TONES: Record<Reality, Tone> = {
  solar: {
    hi: '#A8704E', wall: '#7C4A40', lo: '#3E2230', trim: '#DDA15E', roofHi: '#C8753F', roof: '#8A4334', roofLo: '#43202A',
    wood: '#6B4030', woodLo: '#341C20', dark: '#1A0E16', pane: '#FFD58A', glow: '255,196,104', cloth: '#C8543E', clothLo: '#7A2E30',
    paper: '#F3DFB4', leaf: '#5E6A3C', leafLo: '#2A3326', smoke: '255,226,190',
  },
  eclipse: {
    hi: '#4D65AE', wall: '#2C3F80', lo: '#121A48', trim: '#8FB8F2', roofHi: '#4A7FB4', roof: '#264E88', roofLo: '#10204E',
    wood: '#2F4076', woodLo: '#131B44', dark: '#060A22', pane: '#FFE0A0', glow: '255,206,126', cloth: '#3FA6B0', clothLo: '#1B5476',
    paper: '#DDE8FF', leaf: '#2E6A74', leafLo: '#102E46', smoke: '190,214,255',
  },
};

type Kind = 'maker' | 'tall' | 'store' | 'dome';
interface House {
  kind: Kind;
  /** Left edge and ground line in tiles, size in pixels */
  c: number;
  row: number;
  w: number;
  h: number;
  /** Lit windows: middle and size, measured from the left edge and the ground */
  windows: Array<[number, number, number, number]>;
  chimney?: [number, number];
}
const HOUSES: House[] = [
  { kind: 'maker', c: 4, row: 16, w: 210, h: 104, windows: [[38, -52, 24, 34]], chimney: [168, -150] },
  { kind: 'tall', c: 29, row: 18, w: 168, h: 176, windows: [[40, -134, 22, 34], [84, -134, 22, 34], [128, -134, 22, 34], [38, -52, 24, 36]], chimney: [134, -232] },
  { kind: 'store', c: 42, row: 18, w: 300, h: 118, windows: [[262, -56, 24, 34]] },
  { kind: 'dome', c: 55, row: 18, w: 176, h: 92, windows: [[136, -48, 24, 32]], chimney: [36, -126] },
];
const WELL = { c: 38.6, row: 18 };
/** Strings of lamps, from one point to another, in pixels: x, y, x, y, how far they sag, lamps */
const STRINGS: Array<[number, number, number, number, number, number]> = [
  [10.4 * T, 16 * T - 150, 29.4 * T, 18 * T - 188, 62, 7],
  [34 * T, 18 * T - 190, 42.6 * T, 18 * T - 140, 34, 4],
  [51 * T, 18 * T - 140, 56 * T, 18 * T - 106, 24, 2],
];

const chance = (a: number, b: number): number => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const down = (g: Ctx, y0: number, y1: number, ...stops: string[]): CanvasGradient => {
  const p = g.createLinearGradient(0, y0, 0, y1);
  stops.forEach((s, i) => p.addColorStop(i / (stops.length - 1), s));
  return p;
};
const across = (g: Ctx, x0: number, x1: number, ...stops: string[]): CanvasGradient => {
  const p = g.createLinearGradient(x0, 0, x1, 0);
  stops.forEach((s, i) => p.addColorStop(i / (stops.length - 1), s));
  return p;
};
function shape(g: Ctx, d: string, fill: string | CanvasGradient | null, line?: string, wide = 1): void {
  const p = new Path2D(d);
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

const glows = new Map<string, HTMLCanvasElement>();
function glow(g: Ctx, rgb: string, x: number, y: number, rx: number, ry: number, a: number): void {
  let c = glows.get(rgb);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 64;
    const p = c.getContext('2d')!;
    const s = p.createRadialGradient(32, 32, 0, 32, 32, 32);
    s.addColorStop(0, `rgba(${rgb},1)`);
    s.addColorStop(0.35, `rgba(${rgb},0.36)`);
    s.addColorStop(1, `rgba(${rgb},0)`);
    p.fillStyle = s;
    p.fillRect(0, 0, 64, 64);
    glows.set(rgb, c);
  }
  g.globalAlpha = a;
  g.drawImage(c, x - rx, y - ry, rx * 2, ry * 2);
  g.globalAlpha = 1;
}

// ------------------------------------------------------------ what is painted once

/** Plastered stone: light from the left, a few stones showing where the plaster has come off */
function wall(g: Ctx, t: Tone, x: number, w: number, h: number, seed: number): void {
  g.fillStyle = across(g, x, x + w, t.hi, t.wall, t.lo);
  g.fillRect(x, -h, w, h);
  g.fillStyle = down(g, -h, 0, 'rgba(0,0,0,0.28)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.34)');
  g.fillRect(x, -h, w, h);
  for (let i = 0; i < (w * h) / 1500; i++) {
    const sx = x + 8 + chance(i, seed) * (w - 34);
    const sy = -h + 10 + chance(i, seed + 3) * (h - 26);
    const lit = chance(i, seed + 5) > 0.5;
    g.globalAlpha = 0.34;
    g.fillStyle = lit ? t.hi : t.lo;
    for (const [dx, dy, sw] of [[0, 0, 13], [14.5, 0, 9], [4, 6.5, 15]]) {
      g.beginPath();
      g.roundRect(sx + dx, sy + dy, sw, 5, 1.6);
      g.fill();
    }
  }
  g.globalAlpha = 1;
  // Corner stones, and a foot of larger ones
  for (let y = 0, i = 0; y < h - 8; y += 11, i++) {
    for (const s of [0, 1]) {
      const long = (i + s) % 2 ? 13 : 9;
      g.fillStyle = s ? t.lo : t.hi;
      g.beginPath();
      g.roundRect(s ? x + w - long : x, -y - 11, long, 10, 1.4);
      g.fill();
      g.strokeStyle = t.lo;
      g.lineWidth = 0.7;
      g.stroke();
    }
  }
  g.fillStyle = down(g, -12, 0, t.wall, t.lo);
  g.fillRect(x - 4, -10, w + 8, 10);
  g.fillStyle = t.trim;
  g.globalAlpha = 0.45;
  g.fillRect(x - 4, -10.6, w + 8, 1.2);
  g.globalAlpha = 1;
}

const arch = (x: number, y: number, w: number, h: number): string => {
  const r = w / 2;
  return `M${x - r} ${y}V${y - h + r}C${x - r} ${y - h - r * 0.1} ${x - r * 0.3} ${y - h - r * 0.1} ${x} ${y - h - r * 0.45}C${x + r * 0.3} ${y - h - r * 0.1} ${x + r} ${y - h - r * 0.1} ${x + r} ${y - h + r}V${y}Z`;
};

function door(g: Ctx, t: Tone, x: number, w: number, h: number): void {
  shape(g, arch(x, 0, w + 12, h + 6), down(g, -h - 10, 0, t.trim, t.wall), t.lo, 1);
  shape(g, arch(x, 0, w, h), across(g, x - w / 2, x + w / 2, t.wood, t.woodLo), t.dark, 1.4);
  g.strokeStyle = t.dark;
  g.lineWidth = 1;
  g.globalAlpha = 0.7;
  g.beginPath();
  for (let i = 1; i < 4; i++) {
    g.moveTo(x - w / 2 + (w * i) / 4, 0);
    g.lineTo(x - w / 2 + (w * i) / 4, -h + 3);
  }
  g.stroke();
  g.globalAlpha = 1;
  g.fillStyle = t.trim;
  g.fillRect(x - w / 2 + 2, -h * 0.72, w * 0.5, 1.8);
  g.fillRect(x - w / 2 + 2, -h * 0.24, w * 0.5, 1.8);
  g.beginPath();
  g.arc(x + w * 0.28, -h * 0.44, 1.9, 0, TAU);
  g.fill();
  // A worn step
  shape(g, `M${x - w / 2 - 9} 0V-4H${x + w / 2 + 9}V0Z`, down(g, -4, 0, t.hi, t.lo), t.lo, 0.7);
}

function windowFrame(g: Ctx, t: Tone, x: number, y: number, w: number, h: number): void {
  const b = y + h / 2;
  shape(g, arch(x, b + 2, w + 8, h + 5), t.lo, t.trim, 1.1);
  shape(g, arch(x, b, w, h), t.dark);
  // Shutters, folded open
  for (const s of [-1, 1]) {
    const sx = x + s * (w / 2 + 4);
    shape(g, `M${sx} ${b}L${sx + s * 8} ${b + 2}V${b - h * 0.72}L${sx} ${b - h * 0.78}Z`, s < 0 ? t.wood : t.woodLo, t.dark, 0.8);
  }
  // Sill with something growing on it
  shape(g, `M${x - w / 2 - 6} ${b + 2}H${x + w / 2 + 6}V${b + 6}H${x - w / 2 - 6}Z`, t.hi, t.lo, 0.7);
  for (let i = 0; i < 7; i++) {
    const px = x - w / 2 + (i / 6) * w;
    const up = 4 + chance(i, x) * 5;
    shape(g, `M${px} ${b + 2}q${-3 + chance(i, 2) * 6} ${-up} ${-2 + chance(i, 4) * 4} ${-up - 3}`, null, i % 2 ? t.leaf : t.leafLo, 1.8);
    if (i % 3 === 1) {
      g.fillStyle = t.cloth;
      g.beginPath();
      g.arc(px, b - up, 1.7, 0, TAU);
      g.fill();
    }
  }
}

/** Rows of round tiles between two slopes */
function gable(g: Ctx, t: Tone, x: number, w: number, y: number, h: number): void {
  const body = `M${x - 14} ${y}L${x + w * 0.5} ${y - h}L${x + w + 14} ${y}Q${x + w / 2} ${y - 7} ${x - 14} ${y}Z`;
  shape(g, body, across(g, x, x + w, t.roofHi, t.roof, t.roofLo), t.lo, 1.4);
  g.save();
  g.clip(new Path2D(body));
  g.strokeStyle = t.roofLo;
  g.lineWidth = 1;
  for (let r = 0; r * 9 < h; r++) {
    g.globalAlpha = 0.55;
    g.beginPath();
    for (let tx = x - 20 + (r % 2) * 6; tx < x + w + 20; tx += 12) {
      g.moveTo(tx, y - r * 9 - 9);
      g.quadraticCurveTo(tx + 6, y - r * 9 - 1, tx + 12, y - r * 9 - 9);
    }
    g.stroke();
  }
  g.restore();
  shape(g, `M${x - 14} ${y}L${x + w * 0.5} ${y - h}`, null, t.trim, 1.6);
  ball(g, t, x + w / 2, y - h);
}

function ball(g: Ctx, t: Tone, x: number, y: number): void {
  shape(g, `M${x} ${y + 2}V${y - 15}`, null, t.trim, 1.6);
  g.fillStyle = t.trim;
  for (const [dy, r] of [[-1, 3.2], [-7, 2.1]]) {
    g.beginPath();
    g.arc(x, y + dy, r, 0, TAU);
    g.fill();
  }
  shape(g, `M${x + 3.2} ${y - 20}A4.6 4.6 0 1 1 ${x - 3.4} ${y - 20.6}A3.8 3.8 0 1 0 ${x + 3.2} ${y - 20}Z`, t.trim);
}

function dome(g: Ctx, t: Tone, x: number, w: number, y: number, h: number): void {
  const cx = x + w / 2;
  const body = `M${x} ${y}C${x - 7} ${y - h * 0.62} ${cx - w * 0.2} ${y - h * 0.84} ${cx} ${y - h}C${cx + w * 0.2} ${y - h * 0.84} ${x + w + 7} ${y - h * 0.62} ${x + w} ${y}Z`;
  shape(g, body, across(g, x, x + w, t.roofHi, t.roof, t.roofLo), t.lo, 1.3);
  g.save();
  g.clip(new Path2D(body));
  g.strokeStyle = t.roofLo;
  g.lineWidth = 1.1;
  g.globalAlpha = 0.6;
  for (const k of [0.16, 0.34, 0.5, 0.66, 0.84]) {
    const bx = x + w * k;
    shape(g, `M${bx} ${y}C${bx + (k - 0.5) * 16} ${y - h * 0.55} ${cx + (bx - cx) * 0.4} ${y - h * 0.84} ${cx} ${y - h}`, null, t.roofLo, 1.1);
  }
  g.globalAlpha = 0.34;
  shape(g, `M${x + w * 0.1} ${y}C${x + w * 0.06} ${y - h * 0.5} ${x + w * 0.2} ${y - h * 0.72} ${cx - w * 0.08} ${y - h * 0.9}`, null, t.trim, 5);
  g.restore();
  shape(g, `M${x - 6} ${y - 7}H${x + w + 6}V${y + 2}H${x - 6}Z`, across(g, x, x + w, t.trim, t.wall, t.lo), t.lo, 0.9);
  ball(g, t, cx, y - h);
}

function flat(g: Ctx, t: Tone, x: number, w: number, y: number): void {
  shape(g, `M${x - 8} ${y - 8}H${x + w + 8}L${x + w + 4} ${y + 3}H${x - 4}Z`, across(g, x, x + w, t.trim, t.wall, t.lo), t.lo, 1);
  for (let i = 0; i < 9; i++) {
    const bx = x - 4 + (i * (w - 8)) / 8;
    shape(g, `M${bx} ${y - 8}V${y - 17}L${bx + 8} ${y - 23}L${bx + 16} ${y - 17}V${y - 8}Z`, across(g, bx, bx + 16, t.hi, t.wall), t.lo, 0.8);
  }
}

function chimney(g: Ctx, t: Tone, x: number, top: number, foot: number): void {
  shape(g, `M${x - 7} ${foot}V${top + 5}H${x + 7}V${foot}Z`, across(g, x - 7, x + 7, t.hi, t.lo), t.lo, 1);
  shape(g, `M${x - 9.5} ${top + 7}V${top}H${x + 9.5}V${top + 7}Z`, across(g, x - 9, x + 9, t.trim, t.wall), t.lo, 0.9);
}

function paintHouse(g: Ctx, t: Tone, v: House): void {
  const { w, h } = v;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  if (v.chimney) chimney(g, t, v.chimney[0], v.chimney[1], -h + 4);
  if (v.kind === 'maker') {
    wall(g, t, 0, w, h, 3);
    dome(g, t, 14, 122, -h, 74);
    shape(g, `M128 ${-h - 8}H${w + 8}V${-h + 3}H128Z`, across(g, 128, w, t.trim, t.wall, t.lo), t.lo, 1);
    door(g, t, 92, 34, 58);
    // His best map, hung up outside
    shape(g, 'M128 -90H194', null, t.woodLo, 4);
    shape(g, 'M128 -90H194', null, t.trim, 1.2);
    shape(g, 'M132 -89H190V-38Q176 -31 161 -36T132 -35Z', down(g, -90, -34, t.paper, t.paper, t.trim), t.lo, 1);
    shape(g, 'M139 -80H153V-70H160V-64H139ZM166 -82H184V-70H166ZM160 -67H172V-70M146 -64V-54M140 -54H158V-44H140ZM169 -60H184V-50L177 -46H169Z', null, t.wall, 1.5);
    g.setLineDash([2, 3.4]);
    shape(g, 'M158 -49Q164 -56 169 -55M176 -70V-60', null, t.cloth, 1.5);
    g.setLineDash([]);
    shape(g, 'M176 -80L177.6 -77L176 -74L174.4 -77Z', t.cloth);
    for (const x of [131, 191]) {
      g.fillStyle = t.trim;
      g.beginPath();
      g.arc(x, -90, 3, 0, TAU);
      g.fill();
    }
  } else if (v.kind === 'tall') {
    wall(g, t, 0, w, h, 11);
    gable(g, t, 0, w, -h, 62);
    // A wooden gallery under the upper windows
    shape(g, `M-9 -100H${w + 9}V-94H-9Z`, across(g, 0, w, t.trim, t.wood, t.woodLo), t.dark, 0.9);
    for (let x = -4; x <= w + 4; x += 11) shape(g, `M${x} -100V-113`, null, t.wood, 2.4);
    shape(g, `M-9 -114H${w + 9}`, null, t.trim, 2.6);
    for (const x of [14, w / 2, w - 14]) shape(g, `M${x - 7} -94Q${x} -84 ${x} -74Q${x} -84 ${x + 7} -94Z`, t.woodLo, t.wood, 0.9);
    door(g, t, 106, 36, 60);
    // Cloth drying over the rail
    shape(g, 'M20 -114H42V-90Q36 -87 31 -90T20 -89Z', down(g, -114, -88, t.cloth, t.clothLo), t.dark, 0.7);
    shape(g, 'M20 -98H42M20 -101H42', null, t.paper, 1.4);
  } else if (v.kind === 'store') {
    wall(g, t, 0, w, h, 23);
    flat(g, t, 0, w, -h);
    // The counter, shut behind its boards
    shape(g, 'M28 -78H168V-22H28Z', t.dark, t.trim, 2.4);
    for (let i = 0; i < 7; i++) {
      const y = -77 + i * 7.8;
      shape(g, `M30 ${y}H166V${y + 7}H30Z`, down(g, y, y + 7, t.wood, t.woodLo), t.dark, 0.7);
    }
    shape(g, 'M44 -77V-23M152 -77V-23', null, t.woodLo, 5);
    shape(g, 'M44 -77V-23M152 -77V-23', null, t.trim, 0.8);
    // Chain and lock
    shape(g, 'M44 -60Q98 -36 152 -60', null, t.dark, 3.6);
    g.setLineDash([3.4, 2.2]);
    shape(g, 'M44 -60Q98 -36 152 -60', null, t.trim, 2);
    g.setLineDash([]);
    shape(g, 'M93.4 -49V-53A4.6 4.6 0 0 1 102.6 -53V-49', null, t.trim, 1.8);
    shape(g, 'M90.6 -49H105.4V-38H90.6Z', t.trim, t.dark, 1);
    shape(g, 'M98 -45.4V-41.4', null, t.dark, 2);
    shape(g, 'M20 -22H176V-15H20Z', down(g, -22, -15, t.trim, t.wood), t.dark, 1);
    shape(g, 'M30 -15L34 0H40L38 -15ZM158 -15L156 0H162L166 -15Z', t.woodLo);
    // The awning, striped and a little torn
    for (let i = 0; i < 10; i++) {
      const x = 18 + i * 16;
      const torn = i === 6 ? 7 : 0;
      shape(g, `M${x + 4} -99H${x + 20 - 4 + 4}L${x + 16} ${-79 - torn}Q${x + 8} ${-71 - torn * 0.4} ${x} -79Z`, down(g, -99, -72, i % 2 ? t.paper : t.cloth, i % 2 ? t.trim : t.clothLo), t.dark, 0.7);
    }
    shape(g, 'M18 -99H186', null, t.trim, 2.4);
    door(g, t, 214, 36, 60);
    // What could not be put away
    shape(g, 'M4 0V-20H26V0Z', across(g, 4, 26, t.wood, t.woodLo), t.dark, 1);
    shape(g, 'M4 -10H26M4 -20L26 0M26 -20L4 0', null, t.dark, 0.8);
    shape(g, 'M8 -20V-34H24V-20Z', across(g, 8, 24, t.hi, t.woodLo), t.dark, 1);
    shape(g, 'M8 -27H24', null, t.trim, 1);
  } else {
    wall(g, t, 0, w, h, 37);
    dome(g, t, 26, w - 52, -h, 66);
    shape(g, `M-7 ${-h - 7}H28V${-h + 3}H-7ZM${w - 28} ${-h - 7}H${w + 7}V${-h + 3}H${w - 28}Z`, across(g, 0, w, t.trim, t.wall, t.lo), t.lo, 1);
    door(g, t, 74, 36, 60);
    // A climber that has claimed the corner
    for (let i = 0; i < 46; i++) {
      const y = -chance(i, 9) * (h + 4);
      const x = 2 + chance(i, 7) * (30 + y * 0.16);
      shape(g, `M${x} ${y}q5 -6 9 -1q-3 6 -9 1Z`, chance(i, 1) > 0.45 ? t.leaf : t.leafLo);
    }
  }
  for (const [x, y, ww, wh] of v.windows) windowFrame(g, t, x, y, ww, wh);
  // The far side falls into shade, so the houses stay behind whoever walks by
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = across(g, 0, w, 'rgba(10,6,18,0.1)', 'rgba(10,6,18,0.36)');
  g.fillRect(-40, -h - 120, w + 80, h + 124);
  g.globalCompositeOperation = 'source-over';
}

function paintWell(g: Ctx, t: Tone): void {
  shape(g, 'M-24 0V-20H24V0Z', across(g, -24, 24, t.hi, t.wall, t.lo), t.lo, 1);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) shape(g, `M${-24 + i * 10 - (r % 2) * 4} ${-r * 6.6}v-6.2h9.4v6.2Z`, null, t.lo, 0.9);
  shape(g, 'M-28 -19V-26H28V-19Z', across(g, -28, 28, t.trim, t.wall), t.lo, 1);
  shape(g, 'M-21 -26V-66H-17V-26ZM17 -26V-66H21V-26Z', t.wood, t.dark, 0.8);
  shape(g, 'M-32 -62L0 -84L32 -62Q0 -68 -32 -62Z', across(g, -30, 30, t.roofHi, t.roof, t.roofLo), t.lo, 1.1);
  shape(g, 'M-20 -54H24M24 -54V-46H29', null, t.trim, 2);
}

/** Dark slender trees behind the roofs */
function paintTree(g: Ctx, t: Tone, h: number, seed: number): void {
  shape(g, `M-2 0V${-h * 0.3}H2V0Z`, t.woodLo);
  shape(g, `M0 ${-h}C${13} ${-h * 0.66} 17 ${-h * 0.3} 9 ${-h * 0.12}Q0 ${-h * 0.05} -9 ${-h * 0.12}C-17 ${-h * 0.3} -13 ${-h * 0.66} 0 ${-h}Z`, across(g, -14, 14, t.leaf, t.leafLo), t.leafLo, 1);
  for (let i = 0; i < 20; i++) {
    const k = 0.16 + chance(i, seed) * 0.7;
    const x = (chance(i, seed + 2) - 0.5) * 20 * (1 - k * 0.7);
    shape(g, `M${x} ${-h * k}q2 -9 0 -15`, null, i % 3 ? t.leafLo : t.leaf, 1.3);
  }
}

// ------------------------------------------------------------ kept pictures

const SCALE = 2;
const kept = new Map<string, HTMLCanvasElement>();
/** A picture with room of `side` left and right and `up` above its foot */
function keep(key: string, w: number, side: number, up: number, paint: (g: Ctx) => void): HTMLCanvasElement {
  let c = kept.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = (w + side * 2) * SCALE;
    c.height = (up + 6) * SCALE;
    const g = c.getContext('2d')!;
    g.scale(SCALE, SCALE);
    g.translate(side, up);
    paint(g);
    kept.set(key, c);
  }
  return c;
}
const show = (ctx: Ctx, c: HTMLCanvasElement, x: number, y: number, side: number, up: number): void =>
  ctx.drawImage(c, x - side, y - up, c.width / SCALE, c.height / SCALE);

// ------------------------------------------------------------ what moves

/** How much each lamp string is swinging, and when somebody last passed under it */
const swings = STRINGS.map(() => ({ push: 0, at: 0 }));
let signPush = 0;
let lastTime = 0;

function paperLamp(g: Ctx, t: Tone, x: number, y: number, turn: number, i: number, time: number, lit: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  const flicker = 0.9 + 0.1 * Math.sin(time * 5 + i * 2.1);
  glow(g, t.glow, 0, 13, 30, 30, 0.5 * lit * flicker);
  shape(g, 'M0 0V4', null, t.woodLo, 1.2);
  const round = i % 3 === 1;
  g.fillStyle = i % 2 ? t.pane : t.cloth;
  g.beginPath();
  g.ellipse(0, 12, round ? 7.4 : 5.6, round ? 7 : 8.4, 0, 0, TAU);
  g.fill();
  g.globalAlpha = 0.75 * flicker;
  g.fillStyle = t.pane;
  g.beginPath();
  g.ellipse(0, 13, 3, 4.6, 0, 0, TAU);
  g.fill();
  g.globalAlpha = 1;
  g.fillStyle = t.woodLo;
  g.fillRect(-3, 3.4, 6, 1.9);
  g.fillRect(-3, 18.6, 6, 1.9);
  shape(g, 'M0 20.5V25', null, t.cloth, 1.4);
  g.restore();
}

export function drawVillage(ctx: Ctx, level: LevelData, reality: Reality, time: number, effects: number, view: Box | null, people: Array<Box & { vx?: number }>): void {
  if (level.id !== 'evenfall') return;
  const t = TONES[reality];
  const moon = reality === 'eclipse';
  const seen = (x: number, w: number): boolean => !view || (x + w > view.x - 60 && x < view.x + view.w + 60);
  const dt = Math.max(0, Math.min(0.05, time - lastTime));
  // The two sides of a shift are drawn in the same frame: only the first one moves things
  const moves = time !== lastTime;
  lastTime = time;

  for (const [c, h, row] of [[2.9, 176, 16], [13.6, 132, 16], [26.2, 150, 18], [35.7, 196, 18], [41.2, 148, 18], [53.4, 170, 18], [62, 138, 18]]) {
    const x = c * T;
    if (!seen(x - 30, 60)) continue;
    const pic = keep(`tree${h}${reality}`, 36, 6, h + 6, (g) => {
      g.translate(18, 0);
      paintTree(g, t, h, h);
    });
    ctx.save();
    ctx.translate(x, row * T);
    ctx.transform(1, 0, Math.sin(time * 0.7 + c) * 0.012 * effects, 1, 0, 0);
    ctx.globalAlpha = 0.85;
    show(ctx, pic, -18, 0, 6, h + 6);
    ctx.restore();
  }

  for (const v of HOUSES) {
    const x = v.c * T;
    const y = v.row * T;
    if (!seen(x - 40, v.w + 80)) continue;
    const up = v.h + 110;
    show(ctx, keep(`${v.kind}${reality}`, v.w, 40, up, (g) => paintHouse(g, t, v)), x, y, 40, up);
    if (v.chimney && effects > 0) {
      for (let i = 0; i < 5; i++) {
        const p = (time * 0.13 + i / 5 + v.c * 0.1) % 1;
        const drift = Math.sin(p * 4 + i + time * 0.2) * 6 + p * p * 34;
        glow(ctx, t.smoke, x + v.chimney[0] + drift, y + v.chimney[1] - 4 - p * 74, 7 + p * 19, 6 + p * 15, Math.sin(Math.min(1, p * 4) * (Math.PI / 2)) * (1 - p) * 0.3);
      }
    }
    v.windows.forEach(([wx, wy, ww, wh], i) => {
      const px = x + wx;
      const py = y + wy;
      // Somebody is home: a light goes up when you walk by
      const near = Math.max(0, ...people.map((p) => 1 - Math.hypot(p.x + p.w / 2 - px, (p.y - py) * 0.6) / 190));
      const lit = Math.min(1, (moon ? 0.72 : 0.4) + near * 0.5) * (0.93 + 0.07 * Math.sin(time * 2.3 + i * 2 + v.c));
      ctx.globalAlpha = lit;
      shape(ctx, arch(px, py + wh / 2 - 1, ww - 3, wh - 3), t.pane);
      // A shadow that crosses the room now and then
      const walk = ((time * 0.05 + chance(i, v.c)) % 1) * 6 - 0.5;
      if (walk > 0 && walk < 1) {
        ctx.save();
        ctx.clip(new Path2D(arch(px, py + wh / 2 - 1, ww - 3, wh - 3)));
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = t.lo;
        ctx.beginPath();
        ctx.ellipse(px - ww + walk * ww * 2, py + 10, 7, 13, 0, 0, TAU);
        ctx.arc(px - ww + walk * ww * 2, py - 5, 4.6, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      shape(ctx, `M${px} ${py + wh / 2 - 1}V${py - wh / 2 - 3}M${px - ww / 2 + 1} ${py + 1}H${px + ww / 2 - 1}`, null, t.woodLo, 1.6);
      glow(ctx, t.glow, px, py, 46, 46, 0.34 * lit);
      if (wy > -70) glow(ctx, t.glow, px, y - 1, 52, 7, 0.34 * lit);
    });
  }

  // The store's sign hangs over its door and swings when somebody runs past
  const store = HOUSES[2];
  const sx = store.c * T + 186;
  const sy = store.row * T - 88;
  if (seen(sx - 60, 120)) {
    if (moves) {
      for (const p of people) if (Math.abs(p.x + p.w / 2 - sx) < 46 && Math.abs(p.vx ?? 0) > 60) signPush = Math.min(1, signPush + dt * 5);
      signPush *= 1 - dt * 0.8;
    }
    shape(ctx, `M${sx - 4} ${sy - 7}H${sx + 46}M${sx - 2} ${sy + 8}Q${sx + 6} ${sy + 4} ${sx + 12} ${sy - 7}`, null, t.dark, 3.4);
    shape(ctx, `M${sx - 4} ${sy - 7.6}H${sx + 46}`, null, t.trim, 1);
    ctx.save();
    ctx.translate(sx + 27, sy - 6);
    ctx.rotate(Math.sin(time * 1.2) * 0.03 + Math.sin(time * 5.4) * 0.3 * signPush);
    shape(ctx, 'M-13 0V7M13 0V7', null, t.trim, 1.1);
    shape(ctx, 'M-22 7H22V25Q0 30 -22 25Z', down(ctx, 7, 28, t.wood, t.woodLo), t.trim, 1.3);
    ctx.fillStyle = t.paper;
    ctx.font = '700 9.5px Cinzel, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('CLOSED', 0, 20);
    ctx.restore();
  }

  // The well, with its bucket
  const wx = WELL.c * T;
  const wy = WELL.row * T;
  if (seen(wx - 40, 80)) {
    show(ctx, keep(`well${reality}`, 70, 2, 90, (g) => {
      g.translate(35, 0);
      paintWell(g, t);
    }), wx - 35, wy, 2, 90);
    ctx.save();
    ctx.translate(wx, wy - 54);
    ctx.rotate(Math.sin(time * 1.1) * 0.05);
    shape(ctx, 'M0 0V12M-5 15Q0 8 5 15', null, t.paper, 1.1);
    shape(ctx, 'M-6.4 14H6.4L5 25H-5Z', across(ctx, -6, 6, t.hi, t.woodLo), t.dark, 0.9);
    shape(ctx, 'M-6 18H6', null, t.trim, 1);
    ctx.restore();
  }

  STRINGS.forEach(([x0, y0, x1, y1, sag, n], k) => {
    if (!seen(x0, x1 - x0)) return;
    const s = swings[k];
    if (moves) {
      for (const p of people) {
        const px = p.x + p.w / 2;
        if (px > x0 && px < x1 && Math.abs(p.vx ?? 0) > 90) {
          s.push = Math.min(1, s.push + dt * 1.6);
          s.at = px;
        }
      }
      s.push *= 1 - dt * 0.55;
    }
    const mx = (x0 + x1) / 2;
    const my = (y0 + y1) / 2 + sag * 2;
    shape(ctx, `M${x0} ${y0}Q${mx} ${my} ${x1} ${y1}`, null, t.woodLo, 1.5);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.7) / (n + 0.4);
      const x = (1 - u) ** 2 * x0 + 2 * u * (1 - u) * mx + u * u * x1;
      const y = (1 - u) ** 2 * y0 + 2 * u * (1 - u) * my + u * u * y1;
      const close = Math.max(0, 1 - Math.abs(x - s.at) / 260);
      paperLamp(ctx, t, x, y, Math.sin(time * 1.1 + x * 0.02) * 0.05 + Math.sin(time * 4.2 - x * 0.03) * 0.26 * s.push * close, i + k, time, moon ? 1 : 0.6);
    }
  });
}
