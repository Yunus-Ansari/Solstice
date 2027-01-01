import { MAP_ARRIVES, MAP_LEAVES, type MakerTalk } from '../engine/speech';
import type { Reality } from '../engine/types';
import { fade, groove, light, pathOf, piece, scratch, twice, type Ctx } from './carving';

/**
 * The mapmaker: an owl in a cloak of its own feathers, with every map it ever drew fanned out on its
 * back. It works standing, on a board that hangs from its neck, and hums with its eyes closed. When
 * somebody comes it looks up, talks, and at the end holds out a rolled map.
 *
 * Every part is drawn once and kept as a picture. A frame only moves the parts, and adds the eyes.
 */

const TAU = Math.PI * 2;
/** Pixels of picture for each pixel of the world */
const SHARP = 3;

interface Tone {
  ink: string;
  /** Cloak */
  hi: string; mid: string; lo: string; deep: string;
  /** Face and paper */
  pale: string; paleMid: string; paleLo: string;
  /** Scarf, beak and feet */
  warm: string; warmLo: string;
  wood: string; woodLo: string;
  ribbon: string; ribbon2: string;
  eye: string; iris: string; shine: string;
  light: string; shadow: string; glow: string;
}
const TONES: Record<Reality, Tone> = {
  solar: {
    ink: '#26141C', hi: '#8FA57A', mid: '#5B7A63', lo: '#35514E', deep: '#1E2F36',
    pale: '#FFF4DC', paleMid: '#F0D9B0', paleLo: '#C99F72', warm: '#F0A947', warmLo: '#B5602F',
    wood: '#A86F47', woodLo: '#5A3429', ribbon: '#C7503F', ribbon2: '#3F7C83',
    eye: '#22121A', iris: '#E39A35', shine: '#FFFFFF',
    light: 'rgba(255,240,196,0.5)', shadow: 'rgba(34,10,30,0.17)', glow: '255,208,120',
  },
  eclipse: {
    ink: '#070C2A', hi: '#6FB6C6', mid: '#3A7296', lo: '#223F74', deep: '#131F4C',
    pale: '#EEF4FF', paleMid: '#C3D3F6', paleLo: '#7F93CF', warm: '#8FE6DE', warmLo: '#3A7FA6',
    wood: '#5C6BAA', woodLo: '#27306A', ribbon: '#B68CF2', ribbon2: '#5FE0D6',
    eye: '#0A1038', iris: '#7CF6EA', shine: '#FFFFFF',
    light: 'rgba(214,236,255,0.5)', shadow: 'rgba(6,8,50,0.2)', glow: '110,240,230',
  },
};

/** What a picture covers: x, y, width, height */
type Frame = readonly [number, number, number, number];
const pictures = new Map<string, HTMLCanvasElement>();
function put(g: Ctx, key: string, [x, y, w, h]: Frame, draw: (g: Ctx) => void): void {
  let c = pictures.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = w * SHARP;
    c.height = h * SHARP;
    const p = c.getContext('2d')!;
    p.scale(SHARP, SHARP);
    p.translate(-x, -y);
    draw(p);
    pictures.set(key, c);
  }
  g.drawImage(c, x, y, w, h);
}

/** A rolled sheet standing on 0,0 and pointing up */
function roll(g: Ctx, t: Tone, length: number, wide: number, ribbon: string): void {
  const r = wide / 2;
  piece(g, `M${-r} 0V${-length}H${r}V0Z`, fade(g, -r, 0, r, 0, t.pale, t.paleMid, t.paleLo), {
    ink: t.ink, wide: 0.9, shadow: t.shadow, deep: [-1, 0],
    detail: (c) => {
      c.fillStyle = ribbon;
      c.fillRect(-r, -length * 0.72, wide, 2.6);
      c.fillStyle = 'rgba(20,6,24,0.16)';
      c.fillRect(-r, -length * 0.72 + 2.6, wide, 1);
    },
  });
  // Looking into the end of it
  g.save();
  g.translate(0, -length);
  g.scale(1, 0.46);
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fillStyle = t.paleMid;
  g.fill();
  g.strokeStyle = t.ink;
  g.lineWidth = 0.9;
  g.stroke();
  scratch(g, `M${r * 0.5} 0A${r * 0.5} ${r * 0.5} 0 1 0 0 ${r * 0.5}A${r * 0.3} ${r * 0.3} 0 0 0 ${r * 0.1} ${-r * 0.1}`, t.paleLo, 0.8);
  g.restore();
}

const PACK: Frame = [-50, -96, 92, 96];
const FAN: ReadonlyArray<readonly [angle: number, length: number, wide: number]> = [
  [-60, 36, 5], [56, 37, 5], [-45, 45, 5.6], [41, 46, 5.6], [-29, 51, 6], [26, 52, 6], [-13, 55, 6.4], [11, 57, 6.4],
];
/** The frame on its back, the maps in it, and a lantern on a bent rod */
function pack(g: Ctx, t: Tone): void {
  scratch(g, 'M-15 -24C-27 -34 -35 -46 -35.500 -57C-36 -64 -41 -65 -43 -60', t.ink, 3.2);
  scratch(g, 'M-15 -24C-27 -34 -35 -46 -35.500 -57C-36 -64 -41 -65 -43 -60', t.wood, 1.5);
  FAN.forEach(([a, l, w], i) => {
    g.save();
    g.translate(-1 + a * 0.1, -34);
    g.rotate((a * Math.PI) / 180);
    roll(g, t, l, w, i % 2 ? t.ribbon : t.ribbon2);
    g.restore();
  });
  // A loose sheet that was pushed in between
  piece(g, 'M-33 -57L-25 -64L-13 -46L-20 -40Z', fade(g, -33, -64, -14, -42, t.pale, t.paleMid), { ink: t.ink, wide: 0.9, shadow: t.shadow, deep: [-2, -2], detail: (c) => scratch(c, 'M-29 -57L-24 -54L-25 -50L-20 -48M-25 -60L-21 -56', t.paleLo, 0.9) });
  // The basket they stand in
  piece(g, 'M-23 -40C-12 -35 10 -35 21 -40L17 -8H-19Z', fade(g, -20, 0, 18, 0, t.wood, t.woodLo), {
    ink: t.ink, wide: 1.2, light: t.light, lit: [0.8, 1],
    detail: (c) => scratch(c, 'M-22 -33C-10 -29 8 -29 20 -33M-21 -26C-10 -22 8 -22 19 -26M-20 -19C-10 -15 8 -15 18 -19M-15 -38L-13 -8M15 -38L13 -8', 'rgba(20,6,24,0.3)', 1.2),
  });
}

const LANTERN: Frame = [-9, -3, 18, 24];
/** Hangs from 0,0 */
function lantern(g: Ctx, t: Tone): void {
  scratch(g, 'M0 -1V4', t.ink, 2);
  piece(g, 'M-4.500 7H4.500L5.500 14L3.500 17H-3.500L-5.500 14Z', fade(g, 0, 6, 0, 17, '#FFFFFF', `rgb(${t.glow})`), { ink: t.ink, wide: 1 });
  scratch(g, 'M-1.700 7V17M1.700 7V17', t.ink, 0.7);
  piece(g, 'M-6.500 7.500C-4 6 -2.500 4.500 -2 2.500H2C2.500 4.500 4 6 6.500 7.500Z', fade(g, -5, 2, 5, 8, t.wood, t.woodLo), { ink: t.ink, wide: 1, light: t.light, lit: [0.6, 0.8] });
  piece(g, 'M-4.500 16.500H4.500L3 19.500H-3Z', t.woodLo, { ink: t.ink, wide: 1 });
}

const feather = (l: number, w: number): string => `M0 0C${w} ${l * 0.2} ${w} ${l * 0.75} 0 ${l}C${-w} ${l * 0.75} ${-w} ${l * 0.2} 0 0Z`;
const CLOAK = 'M-7 -43C-16 -41 -21 -29 -22.500 -12C-23 -8 -22.500 -6 -21.500 -5C-10 -1.500 10 -1.500 21.500 -5C22.500 -6 23 -8 22.500 -12C21 -29 16 -41 7 -43Z';
const BODY: Frame = [-32, -50, 62, 54];
function body(g: Ctx, t: Tone): void {
  // Feet
  twice(g, (c) => {
    piece(c, 'M3.500 -4C3 -1.500 1.500 -.8 1.800 .6C4 1.800 11 1.800 13 .6C13 -1 11 -1.400 9.500 -4Z', fade(c, 2, -4, 10, 1, t.warm, t.warmLo), { ink: t.ink, wide: 1 });
    scratch(c, 'M5.500 1V-1.200M9 1V-1.200', t.ink, 0.8);
  });
  // The hem: long feathers, one behind another
  for (const [x, a, l] of [[-19, 20, 13], [19, -20, 13], [-12.500, 12, 13.500], [12.500, -12, 13.500], [-6, 6, 14], [6, -6, 14], [0, 0, 14]]) {
    g.save();
    g.translate(x, -14.500);
    g.rotate((a * Math.PI) / 180);
    piece(g, feather(l, 5), fade(g, 0, 0, 0, l, t.mid, t.lo, t.deep), { ink: t.ink, wide: 1, light: t.light, lit: [0.5, 0.6], detail: (c) => scratch(c, `M0 0V${l}`, 'rgba(10,4,24,0.35)', 0.8) });
    g.restore();
  }
  piece(g, CLOAK, fade(g, -16, -42, 14, -4, t.hi, t.mid, t.lo), {
    ink: t.ink, wide: 1.3, shadow: t.shadow, deep: [-3, -3], light: t.light, lit: [1, 1.2],
    detail: (c) => {
      // Rows of small feathers
      for (let row = 0; row < 6; row++) {
        const y = -36 + row * 5.6;
        for (let x = -24 + (row % 2) * 3.2; x < 26; x += 6.4) groove(c, `M${x - 3.2} ${y}Q${x} ${y + 5.4} ${x + 3.2} ${y}`, 'rgba(14,8,34,0.3)', t.light, 0.9);
      }
    },
  });
  // Paler down the front
  piece(g, 'M-6 -42C-9 -30 -10.500 -15 -9 -5.500C-4 -2.500 4 -2.500 9 -5.500C10.500 -15 9 -30 6 -42Z', fade(g, 0, -42, 0, -4, t.paleMid, t.paleLo), {
    ink: t.ink, wide: 1, shadow: t.shadow, deep: [-2, -2],
    detail: (c) => scratch(c, 'M-6 -16q2 2.500 4 0M0 -16q2 2.500 4 0M-4 -11q2 2.500 4 0M2 -11q2 2.500 4 0M-6 -7q2 2 4 0M0 -7q2 2 4 0', 'rgba(60,24,40,0.34)', 0.9),
  });
}

const SCARF: Frame = [-27, -48, 44, 32];
function scarf(g: Ctx, t: Tone): void {
  piece(g, 'M-13 -39C-18 -34 -22 -28 -24 -20L-19 -18.500L-17.500 -21L-15 -18.500C-13 -25 -11 -31 -8 -36Z', fade(g, -14, -38, -20, -19, t.warm, t.warmLo), { ink: t.ink, wide: 1.1, shadow: t.shadow, deep: [-1.5, -2], detail: (c) => scratch(c, 'M-22 -24.500L-15 -22.500M-20.500 -28L-13.500 -26', t.pale, 1) });
  piece(g, 'M-14 -42C-15 -37 -12 -34 -6 -33C-1 -32 6 -32.500 11 -34.500C14.500 -36 15 -40 13 -43Z', fade(g, 0, -43, 0, -32, t.warm, t.warm, t.warmLo), { ink: t.ink, wide: 1.1, shadow: t.shadow, deep: [-1.5, -2], light: t.light, lit: [0.6, 1], detail: (c) => scratch(c, 'M-9 -40C-5 -36.500 4 -36 10 -39M-4 -33C-2 -35 0 -36 1 -36', 'rgba(70,20,20,0.35)', 1) });
}

const BOARD: Frame = [-15, -32, 40, 26];
/** The drawing board, with what it is working on */
function board(g: Ctx, t: Tone): void {
  scratch(g, 'M-9 -38L-9.500 -27M12 -38L18 -28', t.woodLo, 1.2);
  piece(g, 'M-12.500 -27.500L20 -30L22.500 -10.500L-10.500 -8.500Z', fade(g, -10, -28, 20, -9, t.wood, t.woodLo), { ink: t.ink, wide: 1.2, light: t.light, lit: [0.6, 0.8] });
  piece(g, 'M-10 -25.800L18 -27.800L20 -12.500L-8.400 -10.800Z', fade(g, -8, -26, 18, -11, t.pale, t.paleMid), {
    ink: t.ink, wide: 0.8, shadow: t.shadow, deep: [-1.5, -1.5],
    detail: (c) => {
      scratch(c, 'M-6.500 -22.500L-1 -22.900L-.8 -20L2 -20.200M5 -24L11 -24.400L11.300 -20.500L5.300 -20ZM-5.500 -17.500L-1 -17.800L-.7 -13.500L-5.200 -13.200Z', t.lo, 0.9);
      c.setLineDash([1.2, 1.5]);
      scratch(c, 'M2 -20.200L5 -20.400M8 -20.300L8.500 -16L14 -16.500M-.8 -15.500L8 -16', t.warmLo, 0.8);
      c.setLineDash([]);
      c.fillStyle = t.ribbon;
      c.fill(pathOf('M14 -18.500L15.200 -16.700L14.200 -14.800L13 -16.600Z'));
    },
  });
}

const WING: Frame = [-16, -4, 24, 30];
/** A wing, used as an arm. It hangs from 0,0 and ends in three feathers that serve as fingers */
function wing(g: Ctx, t: Tone): void {
  for (const [x, y, a] of [[-5, 13, 24], [1.600, 13.500, -16], [-1.800, 14, 4]]) {
    g.save();
    g.translate(x, y);
    g.rotate((a * Math.PI) / 180);
    piece(g, feather(9.5, 3.4), fade(g, 0, 0, 0, 9, t.mid, t.lo), { ink: t.ink, wide: 1, light: t.light, lit: [0.5, 0.5] });
    g.restore();
  }
  piece(g, 'M1 -2C-6 -2 -10 4 -9.500 11C-9 16.500 -4.500 18.500 -1 17.500C3.500 16.500 6 11 5.500 5C5.200 1 4 -1.500 1 -2Z', fade(g, -8, -2, 5, 17, t.hi, t.mid, t.lo), {
    ink: t.ink, wide: 1.2, shadow: t.shadow, deep: [-2, -2.4], light: t.light, lit: [0.9, 1],
    detail: (c) => groove(c, 'M-8 6Q-5.500 9.500 -3 6Q-.5 9.500 2 6Q3.500 8 5 6M-8.500 11Q-6 14.500 -3.500 11Q-1 14.500 1.500 11Q3 13 5 11', 'rgba(14,8,34,0.34)', t.light, 0.9),
  });
}

const QUILL: Frame = [-3, -25, 18, 28];
/** Its point is at 0,0 */
function quill(g: Ctx, t: Tone): void {
  piece(g, 'M2.500 -5.500C1.500 -9 2 -12 3.500 -15L5 -14.500L4.500 -17C6 -20 9 -23 13 -24.500C14.500 -20 14 -17 12.500 -14L10.500 -14.500L11.200 -11.500C9.500 -8.500 7.500 -6.500 4.500 -5Z', fade(g, 3, -5, 13, -22, t.paleMid, t.pale), { ink: t.ink, wide: 1, shadow: t.shadow, deep: [-1, -1], detail: (c) => scratch(c, 'M4 -10L8 -11M5 -14L10 -15.500', t.paleLo, 0.8) });
  scratch(g, 'M0 0L3.500 -7C5 -12 8 -18 12 -22', t.ink, 1.1);
}

const HEAD: Frame = [-31, -40, 62, 46];
/** Its neck is at 0,0. The eyes and the beak are drawn each frame */
function head(g: Ctx, t: Tone): void {
  // Tufts, swept out like eyebrows that got away
  twice(g, (c) => {
    piece(c, 'M6 -24C12 -30 20 -35.500 28 -36.500C26.500 -29 22.500 -21.500 15 -16Z', fade(c, 8, -20, 27, -35, t.mid, t.hi), { ink: t.ink, wide: 1.2, light: t.light, lit: [0.5, 1], shadow: t.shadow, deep: [-1, -2], detail: (d) => scratch(d, 'M12 -22C17 -26 22 -31 26.500 -35M14 -19C19 -22 22.500 -26 25 -30', 'rgba(14,8,34,0.34)', 0.9) });
  });
  piece(g, 'M0 -30.500C-11 -30.500 -19 -23 -19 -12.500C-19 -3 -10 2 0 2C10 2 19 -3 19 -12.500C19 -23 11 -30.500 0 -30.500Z', fade(g, -12, -30, 12, 2, t.hi, t.mid, t.lo), {
    ink: t.ink, wide: 1.3, shadow: t.shadow, deep: [-2, -3], light: t.light, lit: [1.1, 1.4],
    detail: (c) => scratch(c, 'M-4 -29q1.500 3.500 4 1q2.500 2.500 4 -1M-8 -26q2 3 4 0M4 -26q2 3 4 0', 'rgba(14,8,34,0.34)', 0.9),
  });
  // The face: two soft discs that meet in the middle, like a heart
  piece(g, 'M1 -22.500C-2.500 -27 -14 -26 -16 -15.500C-17.500 -5.500 -8 -.3 1 1C10 -.3 18.800 -5.500 17.500 -15.500C15.800 -26 4.500 -27 1 -22.500Z', fade(g, -4, -25, 6, 1, t.pale, t.pale, t.paleMid), {
    ink: t.ink, wide: 1, shadow: t.shadow, deep: [-1.5, -2],
    detail: (c) => {
      for (const s of [-1, 1]) {
        const x = 1 + s * 7.6;
        // Fine feathers that run away from the eyes
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * TAU;
          scratch(c, `M${(x + Math.cos(a) * 7.4).toFixed(1)} ${(-13 + Math.sin(a) * 7.4).toFixed(1)}L${(x + Math.cos(a) * 9.600).toFixed(1)} ${(-13 + Math.sin(a) * 9.600).toFixed(1)}`, t.paleLo, 0.6);
        }
        c.globalAlpha = 0.5;
        c.fillStyle = t.paleMid;
        c.beginPath();
        c.arc(x, -13, 6.6, 0, TAU);
        c.fill();
        c.globalAlpha = 1;
      }
      // Ink on the cheek. It always gets there somehow
      c.fillStyle = t.lo;
      c.globalAlpha = 0.55;
      c.fill(pathOf('M10.500 -3.800C12 -5.200 14 -4.600 13.600 -3.200C13 -2 10.800 -2 10.500 -3.800ZM14.600 -5.800A.7 .7 0 1 0 14.600 -5.700Z'));
      c.globalAlpha = 1;
    },
  });
}

const MAP: Frame = [-12, -6, 24, 12];
function rolledMap(g: Ctx, t: Tone): void {
  g.save();
  g.rotate(Math.PI / 2);
  g.translate(0, 10);
  roll(g, t, 20, 6.4, t.ribbon);
  g.restore();
  piece(g, 'M-4.500 -3L-2.500 -5L0 -3.200L2.500 -5L4 -2.600L.8 -1.600Z', t.ribbon, { ink: t.ink, wide: 0.8 });
}

function eyes(g: Ctx, t: Tone, open: number, lookX: number, lookY: number, smile: number): void {
  for (const s of [-1, 1]) {
    const x = 1 + s * 7.6;
    if (open < 0.2) {
      // Closed and content
      scratch(g, `M${x - 4.4} -12C${x - 3} ${-15.5 - smile} ${x + 3} ${-15.5 - smile} ${x + 4.4} -12`, t.eye, 1.7);
      scratch(g, `M${x + s * 4.2} -12.4L${x + s * 5.800} -11`, t.eye, 1.1);
      continue;
    }
    g.fillStyle = t.eye;
    g.beginPath();
    g.ellipse(x, -13, 5.4, 5.6 * open, 0, 0, TAU);
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = t.iris;
    g.beginPath();
    g.arc(x + lookX, -13 + lookY, 4.1, 0, TAU);
    g.fill();
    g.fillStyle = t.eye;
    g.beginPath();
    g.arc(x + lookX * 1.25, -13 + lookY * 1.2, 2.8, 0, TAU);
    g.fill();
    g.fillStyle = t.shine;
    g.beginPath();
    g.arc(x + lookX - 1.3, -15 + lookY, 1.35, 0, TAU);
    g.arc(x + lookX + 1.7, -11.2 + lookY, 0.65, 0, TAU);
    g.fill();
    g.restore();
  }
}

function beak(g: Ctx, t: Tone, open: number): void {
  if (open > 0.05) {
    g.fillStyle = t.eye;
    g.fill(pathOf('M-1.600 -8.500H3.600L1 -3.200Z'));
    g.save();
    g.translate(0, open * 2);
    piece(g, 'M-1.100 -6.500C0 -5.800 2 -5.800 3.100 -6.500L1 -3.400Z', t.warmLo, { ink: t.ink, wide: 0.8 });
    g.restore();
  }
  piece(g, 'M-2.200 -9C-1.200 -11.800 3.200 -11.800 4.200 -9C3.600 -6.800 2 -5 1 -3.700C0 -5 -1.600 -6.800 -2.200 -9Z', fade(g, -2, -11, 3, -4, t.warm, t.warm, t.warmLo), { ink: t.ink, wide: 0.9, light: t.light, lit: [0.5, 0.7] });
}

/** Floating notes, so that the tune can be seen as well as heard */
function notes(g: Ctx, t: Tone, time: number, a: number): void {
  const full = g.globalAlpha;
  g.fillStyle = t.warm;
  for (let i = 0; i < 3; i++) {
    const p = (time * 0.24 + i / 3) % 1;
    g.globalAlpha = full * a * Math.sin(p * Math.PI) * 0.95;
    g.save();
    g.translate(23 + p * 17 + Math.sin(p * 7 + i * 2) * 3.4, -52 - p * 27);
    g.fill(pathOf(i === 1 ? NOTE_TWO : NOTE_ONE));
    g.restore();
  }
  g.globalAlpha = full;
}
const NOTE_ONE = 'M-2.200 .4C-2.200 -1.600 1.900 -2 1.900 0C1.900 2 -2.200 2.400 -2.200 .4ZM1.100 0V-8.500C2 -6.800 4.600 -6.400 4.200 -3.400C3.600 -5 2.400 -5.200 1.900 -5.200V0Z';
const NOTE_TWO = 'M-2.200 .4C-2.200 -1.600 1.900 -2 1.900 0C1.900 2 -2.200 2.400 -2.200 .4ZM4.800 -.6C4.800 -2.600 8.900 -3 8.900 -1C8.900 1 4.800 1.400 4.800 -.6ZM1.100 0V-8L8.900 -9.500V-1H8.100V-7.400L1.900 -6.200V0Z';

// It turns around on its heels instead of flipping over
let turned = { side: 1, at: 0 };

/**
 * Drawn around the point where it stands. `side` is where the traveler is, `dx` and `dy` how far away.
 * `time` is its own, `near` 0 to 1.
 */
export function drawMapmaker(
  g: Ctx, reality: Reality, time: number, near: number, side: number, talk: MakerTalk | null, dx: number, dy: number
): void {
  const t = TONES[reality];
  const full = g.globalAlpha;
  const step = Math.max(0, Math.min(0.1, time - turned.at));
  turned = { side: turned.side + (side - turned.side) * (time < turned.at || time - turned.at > 0.5 ? 1 : Math.min(1, step * 13)), at: time };

  const speaking = talk?.speaking ?? false;
  // The beak moves for about as long as it takes to say it
  const saying = speaking && talk!.t < talk!.line.length * 0.045;
  const chatter = saying ? Math.max(0, Math.sin(time * 21) * 0.6 + Math.sin(time * 13.7) * 0.5) : 0;
  const hum = speaking ? 0 : 1 - near * 0.45;
  const awake = Math.min(1, near * 2.6) * (speaking || near > 0.25 ? 1 : 0);
  const give = talk?.gives ? Math.max(0, Math.min(1, (talk.t - 0.15) / 0.35)) * (talk.t < MAP_ARRIVES + 0.5 ? 1 : Math.max(0, 1 - (talk.t - MAP_ARRIVES - 0.5) * 3)) : 0;
  // Two steps to the bar, like the song
  const beat = (time * Math.PI) / 0.705;
  const sway = Math.sin(beat) * hum;
  const breath = Math.sin(time * 1.9) * 0.5;
  const lift = -Math.abs(Math.cos(beat)) * hum * 0.8;

  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath();
  g.ellipse(-2, 0.8, 27, 2.8, 0, 0, TAU);
  g.fill();

  g.save();
  const width = Math.abs(turned.side) < 0.25 ? 0.25 * (Math.sign(turned.side) || 1) : turned.side;
  g.scale(width, 1);
  light(g, t.glow, -43, -50, 58, 0.5);

  g.save();
  g.rotate(sway * 0.02);
  g.translate(0, lift);
  put(g, `pack-${reality}`, PACK, (c) => pack(c, t));
  g.save();
  g.translate(-43, -60);
  g.rotate(Math.sin(time * 1.5) * 0.08 - sway * 0.05);
  put(g, `lantern-${reality}`, LANTERN, (c) => lantern(c, t));
  light(g, t.glow, 0, 12, 15, 0.8 + 0.1 * Math.sin(time * 7));
  g.restore();
  g.restore();

  put(g, `body-${reality}`, BODY, (c) => body(c, t));
  g.save();
  g.translate(sway * 0.5, lift * 0.6 + breath * 0.5);
  put(g, `board-${reality}`, BOARD, (c) => board(c, t));
  // The wing that holds the board
  g.save();
  g.translate(-14, -36);
  g.rotate(-0.28 + breath * 0.02);
  put(g, `wing-${reality}`, WING, (c) => wing(c, t));
  g.restore();

  // The head tips from side to side with the tune, and tilts to listen
  g.save();
  g.translate(sway * 1.4, -38 + breath * 0.3);
  g.rotate(sway * 0.09 + (speaking ? Math.sin(time * 1.1) * 0.06 + chatter * 0.015 : 0));
  put(g, `head-${reality}`, HEAD, (c) => head(c, t));
  const blink = (time + 1.3) % 3.9 > 3.77;
  const glad = give > 0.5;
  eyes(g, t, blink || glad ? 0 : awake, near * 1.1 + Math.sin(time * 0.7) * 0.2, give > 0 ? 1 : -0.1 + Math.min(1, Math.max(-1, (dy + 40) / 60)) * 0.9, glad ? 1.2 : 0);
  beak(g, t, chatter);
  g.restore();
  put(g, `scarf-${reality}`, SCARF, (c) => scarf(c, t));

  // The other wing draws, points while it talks, or holds out the map
  g.save();
  g.translate(15, -36);
  const point = saying ? Math.sin(time * 2.6) * 0.16 - 0.35 : 0;
  g.rotate(-0.22 + (speaking ? point : Math.sin(beat * 0.5) * 0.1 * hum) - give * 1.05);
  g.scale(-1, 1);
  put(g, `wing-${reality}`, WING, (c) => wing(c, t));
  if (give < 0.05) {
    g.save();
    g.translate(3.5, 24);
    g.rotate(-0.62 + Math.sin(beat) * 0.11 * hum);
    g.scale(-1, 1);
    put(g, `quill-${reality}`, QUILL, (c) => quill(c, t));
    g.restore();
  }
  g.restore();
  g.restore();

  if (hum > 0.3) notes(g, t, time, hum);
  g.restore();

  // The map goes from hand to hand
  if (give > 0.05 && talk && talk.t < MAP_ARRIVES) {
    const k = Math.max(0, (talk.t - MAP_LEAVES) / (MAP_ARRIVES - MAP_LEAVES));
    const ease = k * k * (3 - 2 * k);
    const hx = (15 + Math.sin(0.22 + give * 1.05) * 23) * side;
    const hy = -36 + Math.cos(0.22 + give * 1.05) * 23 - 2;
    g.save();
    g.translate(hx + (dx - hx) * ease, hy + (dy - hy) * ease - Math.sin(ease * Math.PI) * 16);
    light(g, t.glow, 0, 0, 20 + give * 8, give * 0.75);
    g.scale(side * (1 - ease * 0.3), 1 - ease * 0.3);
    g.rotate(-0.22 + ease * TAU);
    put(g, `map-${reality}`, MAP, (c) => rolledMap(c, t));
    g.restore();
  }
  g.globalAlpha = full;
}
