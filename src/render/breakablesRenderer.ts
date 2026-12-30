import { MATERIAL, PIECE_TIME, propsOf, type Material, type Prop, type PropKind, type PropWorld } from '../engine/props';
import type { LevelData, Reality } from '../engine/types';

/** Pots, crates, mirrors, crystals, bells: everything in props.ts. Each picture is painted once. */

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const SCALE = 3;
/** Picture size, and where the floor (or the hook) lies in it */
const W = 56;
const H = 64;
const BASE = 58;
const HOOK = 6;

interface Tone {
  hi: string;
  mid: string;
  lo: string;
  line: string;
  rim: string;
  glow: string;
}
const TONES: Record<Reality, Record<Material, Tone>> = {
  solar: {
    clay: { hi: '#E0A077', mid: '#A8624A', lo: '#56292E', line: '#2A1118', rim: '#FFDCA4', glow: '255,190,96' },
    wood: { hi: '#B98A5A', mid: '#7A4C36', lo: '#3E2224', line: '#1E0F14', rim: '#F2C98C', glow: '255,190,96' },
    glass: { hi: '#FFF6DC', mid: '#F2BE7C', lo: '#A8623E', line: '#43202A', rim: '#FFFBEC', glow: '255,214,140' },
    crystal: { hi: '#FFE9C8', mid: '#F09A5C', lo: '#9C3F42', line: '#4A1B2A', rim: '#FFF6E2', glow: '255,170,96' },
    cap: { hi: '#FFE3A0', mid: '#E8963E', lo: '#8A4426', line: '#36190F', rim: '#FFF3CE', glow: '255,190,90' },
    bronze: { hi: '#F4CB84', mid: '#A8703E', lo: '#4E2C26', line: '#21100F', rim: '#FFEBC0', glow: '255,206,130' },
  },
  eclipse: {
    clay: { hi: '#93AAF0', mid: '#4C62B0', lo: '#1C2660', line: '#080C2A', rim: '#D3E4FF', glow: '96,232,232' },
    wood: { hi: '#7084C4', mid: '#37488C', lo: '#161F50', line: '#060A22', rim: '#A9C6FF', glow: '96,232,232' },
    glass: { hi: '#F0FFFE', mid: '#86DCE8', lo: '#2C64A4', line: '#0B1A44', rim: '#FFFFFF', glow: '130,240,240' },
    crystal: { hi: '#DDFBFF', mid: '#62B8F0', lo: '#3440A4', line: '#0E1448', rim: '#F4FFFF', glow: '100,214,255' },
    cap: { hi: '#C8FFF0', mid: '#3CC8AC', lo: '#15605E', line: '#06242C', rim: '#EAFFF9', glow: '90,244,206' },
    bronze: { hi: '#B4C8FF', mid: '#5468B4', lo: '#202C66', line: '#080C2C', rim: '#E4EEFF', glow: '130,220,255' },
  },
};

function shape(g: Ctx, d: string, fill: string | CanvasGradient | null, line?: string, w = 0.9): void {
  const p = new Path2D(d);
  if (fill) {
    g.fillStyle = fill;
    g.fill(p);
  }
  if (line) {
    g.strokeStyle = line;
    g.lineWidth = w;
    g.stroke(p);
  }
}

const across = (g: Ctx, t: Tone, w: number): CanvasGradient => {
  const c = g.createLinearGradient(-w, 0, w, 0);
  c.addColorStop(0, t.lo);
  c.addColorStop(0.34, t.hi);
  c.addColorStop(0.62, t.mid);
  c.addColorStop(1, t.lo);
  return c;
};

function halo(g: Ctx, t: Tone, y: number, r: number, a: number): void {
  const c = g.createRadialGradient(0, y, 0, 0, y, r);
  c.addColorStop(0, `rgba(${t.glow},${a})`);
  c.addColorStop(1, `rgba(${t.glow},0)`);
  g.fillStyle = c;
  g.fillRect(-r, y - r, r * 2, r * 2);
}

function pot(g: Ctx, t: Tone, x: number, y: number, s: number): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  shape(g, 'M-4.4 0C-12.6 -5 -12 -15 -4.6 -18L-4.2 -20.4H4.2L4.6 -18C12 -15 12.6 -5 4.4 0Z', across(g, t, 11), t.line);
  shape(g, 'M-10 -12.4Q0 -10 10 -12.4M-9.8 -6Q0 -3.4 9.8 -6', null, t.rim, 0.8);
  shape(g, 'M-9 -7.4L-6 -10.6L-3 -7L0 -10.2L3 -7L6 -10.6L9 -7.4', null, t.lo, 1);
  shape(g, 'M-5.6 -20.4H5.6L5 -22.4H-5Z', t.mid, t.line, 0.7);
  g.fillStyle = `rgba(${t.glow},0.75)`;
  g.beginPath();
  g.ellipse(0, -22.4, 4.4, 1.1, 0, 0, TAU);
  g.fill();
  shape(g, 'M-7.6 -13.6C-6.8 -15.6 -5.6 -16.6 -4 -17.2', null, t.rim, 1.1);
  g.restore();
}

/** Drawn with the floor at 0, or for things that hang, with the end of the chain at 0 */
const PAINT: Record<PropKind, (g: Ctx, t: Tone, all: Record<Material, Tone>) => void> = {
  pot: (g, t) => pot(g, t, 0, 0, 1),
  vase: (g, t) => {
    shape(g, 'M-3.6 -19C-12 -18 -11 -26 -3.4 -25.6M3.6 -19C12 -18 11 -26 3.4 -25.6', null, t.line, 3);
    shape(g, 'M-3.6 -19C-12 -18 -11 -26 -3.4 -25.6M3.6 -19C12 -18 11 -26 3.4 -25.6', null, t.mid, 1.7);
    shape(g, 'M-3.6 0L-4.4 -2C-10.6 -8 -9 -17 -3 -20.6L-2.6 -27H2.6L3 -20.6C9 -17 10.6 -8 4.4 -2L3.6 0Z', across(g, t, 8.6), t.line);
    shape(g, 'M-8 -13.6Q0 -11.4 8 -13.6M-7.4 -7Q0 -4.8 7.4 -7', null, t.rim, 0.8);
    shape(g, 'M0 -11.6A2 2 0 1 0 .1 -11.6M0 -10.4V-7.2', null, t.lo, 0.9);
    shape(g, 'M-4.4 -27H4.4L3.6 -29H-3.6Z', t.hi, t.line, 0.7);
  },
  stack: (g, t) => {
    pot(g, t, -7.4, 0, 0.72);
    pot(g, t, 7.6, 0, 0.66);
    pot(g, t, 0.2, -14, 0.62);
  },
  crate: (g, t) => {
    const w = 11.6;
    g.fillStyle = across(g, t, w);
    g.fillRect(-w, -22, w * 2, 22);
    shape(g, `M${-w} -14.6H${w}M${-w} -7.4H${w}`, null, t.line, 0.8);
    shape(g, `M${-w} -22H${w}V0H${-w}Z`, null, t.line, 1.2);
    shape(g, `M${-w + 1.6} -2L${w - 4.6} -20.4H${w - 1.4}V-19L${-w + 4.4} -1.6H${-w + 1.6}Z`, t.mid, t.line, 0.8);
    for (const x of [-w, w - 3.4]) {
      g.fillStyle = t.mid;
      g.fillRect(x, -22, 3.4, 22);
      shape(g, `M${x} -22h3.4V0h-3.4Z`, null, t.line, 0.7);
    }
    shape(g, `M${-w - 0.8} -22.4H${w + 0.8}`, null, t.rim, 1.2);
    g.fillStyle = t.rim;
    for (const x of [-w + 1.7, w - 1.7]) for (const y of [-19.4, -2.6]) g.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
  },
  barrel: (g, t, all) => {
    shape(g, 'M-7.4 0C-11 -8 -11 -17 -7.4 -25H7.4C11 -17 11 -8 7.4 0Z', across(g, t, 10), t.line);
    shape(g, 'M-3.4 -25C-4.8 -17 -4.8 -8 -3.4 0M3.4 -25C4.8 -17 4.8 -8 3.4 0', null, t.line, 0.6);
    for (const [y, w] of [[-20, 9.3], [-5.6, 9.4]]) {
      shape(g, `M${-w} ${y}Q0 ${y + 2.2} ${w} ${y}V${y + 2.4}Q0 ${y + 4.6} ${-w} ${y + 2.4}Z`, all.bronze.mid, t.line, 0.6);
      shape(g, `M${-w} ${y}Q0 ${y + 2.2} ${w} ${y}`, null, all.bronze.rim, 0.6);
    }
    g.fillStyle = t.lo;
    g.beginPath();
    g.ellipse(0, -25, 7.4, 1.9, 0, 0, TAU);
    g.fill();
    g.strokeStyle = t.rim;
    g.lineWidth = 0.8;
    g.stroke();
  },
  mirror: (g, t, all) => {
    halo(g, t, -18, 22, 0.24);
    shape(g, 'M-8 0L-5.4 -5H5.4L8 0Z', all.bronze.mid, t.line);
    shape(g, 'M-9.4 -6C-12 -20 -7 -33 0 -36.6C7 -33 12 -20 9.4 -6Q0 -2.6 -9.4 -6Z', across(g, all.bronze, 11), t.line);
    const face = g.createLinearGradient(-8, -34, 8, -6);
    face.addColorStop(0, t.hi);
    face.addColorStop(0.45, t.mid);
    face.addColorStop(0.55, t.hi);
    face.addColorStop(1, t.lo);
    shape(g, 'M-7.2 -7.6C-9.2 -19.4 -5.4 -30 0 -33.4C5.4 -30 9.2 -19.4 7.2 -7.6Q0 -5 -7.2 -7.6Z', face, t.line, 0.6);
    shape(g, 'M2.6 -29L-1 -22L2.4 -18.4L-2.4 -11M-1 -22L-6.4 -20M2.4 -18.4L7 -16', null, t.rim, 0.7);
    shape(g, 'M0 -40L1.8 -37L0 -34.6L-1.8 -37Z', all.bronze.hi, t.line, 0.6);
  },
  crystal: (g, t) => {
    halo(g, t, -12, 22, 0.4);
    const spike = (x: number, h: number, w: number, lean: number) => {
      shape(g, `M${x - w} 0L${x + lean - w * 0.9} ${-h * 0.72}L${x + lean * 1.4} ${-h}L${x + lean * 0.8} 0Z`, t.hi);
      shape(g, `M${x + lean * 0.8} 0L${x + lean * 1.4} ${-h}L${x + lean + w * 0.9} ${-h * 0.66}L${x + w} 0Z`, t.lo);
      shape(g, `M${x - w * 0.2} 0L${x + lean - w * 0.2} ${-h * 0.7}L${x + lean * 1.4} ${-h}L${x + lean + w * 0.3} ${-h * 0.66}L${x + w * 0.4} 0Z`, t.mid);
      shape(g, `M${x - w} 0L${x + lean - w * 0.9} ${-h * 0.72}L${x + lean * 1.4} ${-h}L${x + lean + w * 0.9} ${-h * 0.66}L${x + w} 0`, null, t.rim, 0.7);
    };
    spike(-7, 15, 3, -4);
    spike(7, 18, 3.2, 4);
    spike(0, 28, 4.4, 0.6);
    spike(-3.6, 9, 2.4, -1.4);
    spike(4.4, 8, 2.2, 1.4);
  },
  glowcap: (g, t) => {
    halo(g, t, -18, 24, 0.44);
    const cap = (x: number, h: number, w: number) => {
      shape(g, `M${x - 1.6} 0C${x - 2.4} ${-h * 0.5} ${x - 0.8} ${-h * 0.7} ${x - 1.2} ${-h}H${x + 1.2}C${x + 1.6} ${-h * 0.6} ${x + 1} ${-h * 0.4} ${x + 2} 0Z`, t.rim, t.line, 0.6);
      const f = g.createLinearGradient(0, -h - w, 0, -h + 2);
      f.addColorStop(0, t.hi);
      f.addColorStop(0.5, t.mid);
      f.addColorStop(1, t.lo);
      shape(g, `M${x - w} ${-h + 1}C${x - w} ${-h - w * 0.9} ${x + w} ${-h - w * 0.9} ${x + w} ${-h + 1}Q${x} ${-h - w * 0.24} ${x - w} ${-h + 1}Z`, f, t.line, 0.8);
      g.fillStyle = t.rim;
      for (const [a, b, r] of [[-0.42, 0.24, 0.12], [0.1, 0.44, 0.14], [0.5, 0.2, 0.1]]) {
        g.beginPath();
        g.arc(x + a * w, -h - b * w, r * w, 0, TAU);
        g.fill();
      }
    };
    cap(-7, 9, 6);
    cap(8, 12, 6.4);
    cap(0.4, 21, 10);
  },
  skyglass: (g, t, all) => {
    halo(g, t, -21, 22, 0.36);
    shape(g, 'M-7 0C-4 -3 -2.4 -5 -2 -10H2C2.4 -5 4 -3 7 0Z', across(g, all.bronze, 7), t.line);
    const f = g.createRadialGradient(-3, -24, 1, 0, -20, 11);
    f.addColorStop(0, t.hi);
    f.addColorStop(0.55, t.mid);
    f.addColorStop(1, t.lo);
    g.globalAlpha = 0.86;
    shape(g, 'M0 -10A10 10 0 1 0 -.1 -10Z', f);
    g.globalAlpha = 1;
    shape(g, 'M0 -10A10 10 0 1 0 -.1 -10Z', null, t.rim, 0.8);
    // A small sky turning inside
    shape(g, 'M-6 -18C-2 -22 2 -15 6.4 -20M-4 -14.6C0 -17 2 -13 5 -15', null, t.rim, 0.9);
    shape(g, 'M2.6 -27L3.3 -25.2L5 -24.6L3.3 -24L2.6 -22.2L1.9 -24L.2 -24.6L1.9 -25.2Z', '#FFFFFF');
    shape(g, 'M-10.8 -18.4A11.4 5 -18 0 0 10.8 -22', null, all.bronze.hi, 1.5);
  },
  glassLamp: (g, t, all) => {
    halo(g, t, 12, 22, 0.5);
    shape(g, 'M-3 3L0 0L3 3L6 5H-6Z', all.bronze.mid, t.line, 0.7);
    const f = g.createRadialGradient(0, 13, 1, 0, 12, 9);
    f.addColorStop(0, '#FFFFFF');
    f.addColorStop(0.5, t.hi);
    f.addColorStop(1, t.mid);
    shape(g, 'M-6 5C-9.4 11 -7 18 0 21C7 18 9.4 11 6 5Z', f, t.line, 0.8);
    shape(g, 'M-2 5C-3.6 11 -2.6 17 0 21M2 5C3.6 11 2.6 17 0 21M-7.6 11H7.6', null, all.bronze.lo, 0.8);
    shape(g, 'M0 20.4L1.6 23L0 26L-1.6 23Z', all.bronze.hi, t.line, 0.5);
  },
  hangPot: (g, t) => {
    shape(g, 'M0 0L-7 8M0 0L7 8M0 0V6', null, t.line, 1.1);
    pot(g, t, 0, 26, 0.88);
    shape(g, 'M-9.6 14L-4 25L0 14L4 25L9.6 14M-7 8L-9.6 14M7 8L9.6 14', null, t.line, 0.8);
    // A plant that has made itself at home
    shape(g, 'M-3 7C-9 5 -12 10 -11 17M3 7C9 6 12 12 10 20M0 7C-1 2 -4 2 -6 3', null, `rgba(${t.glow},0.9)`, 1.3);
  },
  crystalDrop: (g, t) => {
    halo(g, t, 12, 20, 0.4);
    const drop = (x: number, y: number, h: number, w: number) => {
      shape(g, `M${x} ${y}L${x - w} ${y + h * 0.3}L${x} ${y + h}Z`, t.hi);
      shape(g, `M${x} ${y}L${x + w} ${y + h * 0.3}L${x} ${y + h}Z`, t.lo);
      shape(g, `M${x} ${y}L${x + w * 0.3} ${y + h * 0.34}L${x} ${y + h}L${x - w * 0.4} ${y + h * 0.34}Z`, t.mid);
      shape(g, `M${x} ${y}L${x - w} ${y + h * 0.3}L${x} ${y + h}L${x + w} ${y + h * 0.3}Z`, null, t.rim, 0.7);
    };
    drop(-6, 3, 13, 2.8);
    drop(6, 2, 15, 3);
    drop(0, 0, 27, 4.8);
  },
  bell: (g, t) => {
    shape(g, 'M-1.6 0H1.6V3H-1.6Z', t.mid, t.line, 0.6);
    g.fillStyle = t.lo;
    g.beginPath();
    g.arc(0, 20.6, 2.6, 0, TAU);
    g.fill();
    shape(g, 'M-3 3C-7.4 5 -6.6 13 -10.4 18.6L-10 20H10L10.4 18.6C6.6 13 7.4 5 3 3Z', across(g, t, 10), t.line);
    shape(g, 'M-7 12.4Q0 14.2 7 12.4M-8.4 15.6Q0 17.4 8.4 15.6', null, t.rim, 0.8);
    shape(g, 'M-2.4 7.6A2.6 2.6 0 1 0 1.2 5.8A2.2 2.2 0 0 1 -2.4 7.6Z', t.rim);
    shape(g, 'M-10.6 19.6H10.6', null, t.rim, 1.4);
  },
  chime: (g, t) => {
    shape(g, 'M-10 2.4Q0 -2 10 2.4L9 4.6Q0 .4 -9 4.6Z', t.mid, t.line, 0.7);
    [16, 21, 25, 20, 15].forEach((l, i) => {
      const x = -8 + i * 4;
      shape(g, `M${x} 3V7`, null, t.rim, 0.5);
      const f = g.createLinearGradient(x - 1.3, 0, x + 1.3, 0);
      f.addColorStop(0, t.hi);
      f.addColorStop(1, t.lo);
      g.fillStyle = f;
      g.fillRect(x - 1.3, 7, 2.6, l);
      shape(g, `M${x - 1.3} 7h2.6v${l}h-2.6Z`, null, t.line, 0.5);
    });
  },
};

const stamps = new Map<string, HTMLCanvasElement>();
function stamp(kind: PropKind, reality: Reality): HTMLCanvasElement {
  const key = kind + reality;
  let c = stamps.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = W * SCALE;
    c.height = H * SCALE;
    const g = c.getContext('2d')!;
    const hangs = kind === 'glassLamp' || kind === 'hangPot' || kind === 'crystalDrop' || kind === 'bell' || kind === 'chime';
    g.setTransform(SCALE, 0, 0, SCALE, (W / 2) * SCALE, (hangs ? HOOK : BASE) * SCALE);
    g.lineJoin = g.lineCap = 'round';
    PAINT[kind](g, TONES[reality][MATERIAL[kind]], TONES[reality]);
    stamps.set(key, c);
  }
  return c;
}

/** Broken shapes per material: curved sherds, planks, splinters */
const SHERDS: Record<Material, string[]> = {
  clay: ['M-1 -.5C-.4 -1.1 .6 -1 1 -.4L.5 .7L-.3 .9L-.8 .4Z', 'M-.9 .3L-.3 -.8L.8 -.6L.6 .6Z', 'M-.8 -.4L.7 -.7L.3 .8Z', 'M-1 0C-.6 -.7 .5 -.8 1 -.1L.2 .5Z'],
  wood: ['M-1.5 -.35L1.3 -.45L1.6 -.1L1.2 .4L-1.3 .35L-1.6 .05Z', 'M-1.2 -.2L1.2 -.3L.9 .3L-1 .2Z', 'M-.7 -.6L.6 -.5L.8 .5L-.6 .6Z', 'M-1.6 0L1.5 -.25L1.2 .2Z'],
  glass: ['M-.3 -1.2L.7 -.1L-.1 1.1L-.6 .1Z', 'M-.8 -.5L.9 -.2L-.2 .8Z', 'M0 -1L.4 .7L-.4 .5Z', 'M-.6 -.7L.5 -.4L.7 .6L-.5 .3Z'],
  crystal: ['M0 -1.3L.6 -.3L.3 1L-.5 .8L-.6 -.4Z', 'M0 -1L.5 .2L0 1L-.5 0Z', 'M-.7 -.4L.6 -.7L.4 .7Z', 'M0 -.9L.4 0L0 .9L-.4 0Z'],
  cap: ['M-1.1 .3C-1 -.9 1 -.9 1.1 .3Q0 -.2 -1.1 .3Z', 'M-.7 -.3Q0 -.9 .7 -.2Q.3 .7 -.5 .5Z', 'M-.4 -.8L.4 -.7L.3 .9L-.4 .8Z', 'M-.6 0A.6 .6 0 1 0 .6 0A.6 .6 0 1 0 -.6 0Z'],
  bronze: ['M-1 0L0 -1L1 0L0 1Z', 'M-1 0L0 -1L1 0L0 1Z', 'M-1 0L0 -1L1 0L0 1Z', 'M-1 0L0 -1L1 0L0 1Z'],
};
const cut = new Map<string, Path2D>();
function sherd(m: Material, i: number): Path2D {
  let p = cut.get(m + i);
  if (!p) cut.set(m + i, (p = new Path2D(SHERDS[m][i])));
  return p;
}

export function drawBreakables(
  ctx: Ctx,
  level: LevelData,
  world: PropWorld,
  reality: Reality,
  time: number,
  view: { x: number; y: number; w: number; h: number },
  isBroken: (key: string) => boolean
): void {
  const tones = TONES[reality];
  const near = (p: Prop): boolean => p.x > view.x - 40 && p.x < view.x + view.w + 40 && p.y > view.y - 140 && p.y < view.y + view.h + 70;
  for (const p of propsOf(level)) {
    if (!near(p)) continue;
    const gone = isBroken(p.key);
    const picture = stamp(p.kind, reality);
    if (p.chain === 0) {
      if (gone) continue;
      const s = 0.92 + p.seed * 0.16;
      const flip = p.seed > 0.5 ? -1 : 1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(s * flip, s);
      ctx.drawImage(picture, -W / 2, -BASE, W, H);
      ctx.restore();
      continue;
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(world.swingOf(p.key) + Math.sin(time * 1.2 + p.seed * 30) * 0.02);
    ctx.strokeStyle = tones.bronze.line;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, gone ? p.chain * 0.6 : p.chain + 1);
    ctx.stroke();
    ctx.strokeStyle = tones.bronze.mid;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 1.6]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (!gone) ctx.drawImage(picture, -W / 2, p.chain - HOOK, W, H);
    ctx.restore();
  }

  for (const q of world.pieces) {
    const t = tones[q.material];
    ctx.save();
    ctx.globalAlpha = Math.min(1, (PIECE_TIME - q.age) * 1.4);
    ctx.translate(q.x, q.y - q.size * 0.4);
    ctx.rotate(q.turn);
    ctx.scale(q.size, q.size);
    const p = sherd(q.material, q.shape);
    ctx.fillStyle = q.shape === 0 ? t.hi : q.shape === 1 ? t.mid : q.shape === 2 ? t.lo : t.mid;
    ctx.fill(p);
    ctx.strokeStyle = q.shape === 2 ? t.mid : t.line;
    ctx.lineWidth = 0.9 / q.size;
    ctx.stroke(p);
    ctx.restore();
  }

  for (const f of world.flashes) {
    const k = f.age / 0.3;
    const glow = tones[f.material].glow;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = `rgba(${glow},0.5)`;
    ctx.beginPath();
    ctx.arc(0, 0, 9 + k * 13, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = tones[f.material].rim;
    ctx.lineWidth = 1.8 * (1 - k);
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const w = (i / 7) * TAU + 0.3;
      ctx.moveTo(Math.cos(w) * (8 + k * 16), Math.sin(w) * (8 + k * 16));
      ctx.lineTo(Math.cos(w) * (14 + k * 24), Math.sin(w) * (14 + k * 24));
    }
    ctx.stroke();
    ctx.restore();
  }
}
