import { CROWN_W, STRIDE, type Statue } from '../engine/statues';
import type { Reality } from '../engine/types';
import { fade, groove, pathOf, piece, scratch, twice, type Ctx } from './carving';

/**
 * The great walkers: hooded giants of stone that wade through a chasm. They wear a ruined crown and hold
 * a lantern out in front. They look the way they go, and face you only for the moment in which they turn
 * around. Asleep they are weathered and overgrown. Awake, light runs through the cracks, the eyes open
 * and the lantern burns.
 *
 * Everything heavy is drawn once, into a handful of pictures. A frame only moves those.
 */

type Box = { x: number; y: number; w: number; h: number };
const TAU = Math.PI * 2;
/** What the pictures cover. The figure is drawn with its top at CROWN */
const X0 = -180;
const X1 = 180;
const TOP = -302;
const FOOT = 26;
const CROWN = -288;
/** Pixels of picture for each pixel of the world */
const SHARP = 2;
const HALF = CROWN_W / 2;

interface Tone {
  ink: string; pale: string; hi: string; mid: string; lo: string; deep: string; trim: string;
  light: string; shadow: string; moss: string; mossHi: string;
}
const TONES: Record<Reality, Tone> = {
  solar: {
    ink: '#241019', pale: '#E6BC8C', hi: '#C08B66', mid: '#8B594A', lo: '#55333A', deep: '#2C1621', trim: '#EDBE82',
    light: 'rgba(255,226,168,0.6)', shadow: 'rgba(38,10,26,0.2)', moss: '#5C6A3A', mossHi: '#9DAA58',
  },
  eclipse: {
    ink: '#070C2C', pale: '#AFC4F6', hi: '#7C95DA', mid: '#4659A4', lo: '#26347A', deep: '#101A4C', trim: '#B4CEFC',
    light: 'rgba(206,226,255,0.6)', shadow: 'rgba(6,8,46,0.22)', moss: '#25626E', mossHi: '#5AC0BA',
  },
};
const GLOW = '112,244,236';

// Lines that are carved into the stone and fill with light when it wakes
const CRACKS_FACE = 'M-19 -232L-14 -224L-17 -212L-11 -200L-14 -188';
const CRACKS_MANTLE = 'M62 -176L52 -160L60 -146L48 -132M-118 -140L-104 -128L-108 -112L-92 -100L-96 -84';
const CRESCENT = 'M4 -122A10.500 10.500 0 1 0 4 -102A12.500 12.500 0 0 1 4 -122Z';
const HOOD = 'M0 -306C-20 -300 -55 -272 -62 -226C-66 -194 -58 -166 -44 -150C-24 -134 24 -134 44 -150C58 -166 66 -194 62 -226C55 -272 20 -300 0 -306Z';
const INSIDE = 'M0 -276C-22 -268 -40 -244 -42 -214C-43 -184 -28 -156 0 -149C28 -156 43 -184 42 -214C40 -244 22 -268 0 -276Z';
const FACE = 'M0 -264C-19 -262 -31 -242 -31 -214C-31 -188 -17 -164 0 -158C17 -164 31 -188 31 -214C31 -242 19 -262 0 -264Z';
const CLOAK = 'M-40 -196C-88 -190 -136 -164 -150 -116C-162 -66 -154 30 -166 132H166C154 30 162 -66 150 -116C136 -164 88 -190 40 -196Z';

function speckle(g: Ctx, t: Tone, x0: number, y0: number, x1: number, y1: number, n: number): void {
  // The same specks every time
  for (let i = 0; i < n; i++) {
    const a = Math.sin(i * 127.1 + x0) * 43758.5;
    const b = Math.sin(i * 311.7 + y0) * 24634.6;
    const x = x0 + (a - Math.floor(a)) * (x1 - x0);
    const y = y0 + (b - Math.floor(b)) * (y1 - y0);
    g.fillStyle = i % 3 ? 'rgba(0,0,0,0.13)' : t.light;
    g.globalAlpha = i % 3 ? 1 : 0.32;
    g.fillRect(x, y, 1 + (i % 4) * 0.5, 1);
  }
  g.globalAlpha = 1;
}

const TOWER_WINDOWS = 'M-5 -62V-71Q0 -79 5 -71V-62ZM-3.500 -36V-43Q0 -49 3.500 -43V-36Z';
/** A piece of the old city that it carries on its back: a small tower and two columns, all broken */
function backRuins(g: Ctx, t: Tone): void {
  const column = (x: number, y: number, lean: number, w: number, h: number): void => {
    g.save();
    g.translate(x, y);
    g.rotate(lean);
    piece(g, `M${-w} 8L${-w * 0.86} ${-h}L${-w * 0.3} ${-h - 7}L${w * 0.1} ${-h + 3}L${w * 0.5} ${-h - 11}L${w * 0.86} ${-h - 4}L${w} 8Z`, fade(g, w, 0, -w, 0, t.hi, t.mid, t.lo), {
      ink: t.ink, wide: 1.9, shadow: t.shadow, deep: [3, -5], light: t.light, lit: [-1.2, 1.4],
      detail: (c) => {
        speckle(c, t, -w, -h, w, 8, 60);
        groove(c, `M${-w * 0.4} 8L${-w * 0.34} ${-h}M${w * 0.3} 8L${w * 0.26} ${-h}`, 'rgba(20,6,22,0.4)', t.light, 2);
        groove(c, `M${-w} ${-h * 0.52}H${w}`, 'rgba(20,6,22,0.5)', t.light, 2);
      },
    });
    g.restore();
  };
  column(-118, -120, -0.52, 9, 44);
  column(-104, -132, -0.36, 11, 82);
  g.save();
  towerAt(g);
  piece(g, 'M-17 12L-15 -84H15L17 12Z', fade(g, 16, -60, -16, -40, t.hi, t.mid, t.lo), {
    ink: t.ink, wide: 2, shadow: t.shadow, deep: [4, -6], light: t.light, lit: [-1.4, 1.6],
    detail: (c) => {
      speckle(c, t, -17, -90, 17, 10, 150);
      groove(c, 'M-17 -54H17M-17 -28H17M-4 -54V-62M-9 -28V-36M10 -54V-58M9 -14V-28M-6 -14V0M-17 -14H17', 'rgba(20,6,22,0.34)', t.light, 1.6);
    },
  });
  // Its dome has broken open
  piece(g, 'M-18 -90C-19 -104 -12 -113 -4 -118L-1 -108L4 -112L7 -102L13 -105C17 -100 18 -95 18 -90Z', fade(g, 14, -112, -14, -90, t.pale, t.hi, t.mid), { ink: t.ink, wide: 1.9, shadow: t.shadow, deep: [3, -5], light: t.light, lit: [-1, 1.6] });
  piece(g, 'M-20 -91H20L17 -83H-17Z', fade(g, 18, 0, -18, 0, t.pale, t.hi, t.mid), { ink: t.ink, wide: 1.7, light: t.light, lit: [-0.8, 1.2] });
  g.fillStyle = t.deep;
  g.fill(pathOf(TOWER_WINDOWS));
  g.restore();
}
function towerAt(g: Ctx): void {
  g.translate(-80, -146);
  g.rotate(-0.2);
}
function backLight(g: Ctx): void {
  shine(g, 10);
  towerAt(g);
  g.fillStyle = '#CFFFFA';
  g.fill(pathOf(TOWER_WINDOWS));
}

function body(g: Ctx, t: Tone): void {
  backRuins(g, t);

  // The cloak, down into the dark
  piece(g, CLOAK, fade(g, -150, -190, 120, 130, t.hi, t.mid, t.lo, t.deep), {
    ink: t.ink, wide: 2, shadow: t.shadow, deep: [-9, -6], light: t.light, lit: [2.2, 2.4],
    detail: (c) => {
      speckle(c, t, -165, -190, 165, 130, 900);
      for (const [x, s, w] of [[-132, -8, 4], [-112, -5, 3], [-90, -3, 4], [90, 3, 4], [112, 5, 3], [132, 8, 4]]) {
        groove(c, `M${x * 0.8} -150C${x * 0.96} -90 ${x} -20 ${x + s} 140`, 'rgba(20,6,22,0.34)', t.light, w);
      }
    },
  });
  // The robe under it, in long straight folds
  piece(g, 'M-50 -170C-58 -90 -62 10 -74 132H74C62 10 58 -90 50 -170Z', fade(g, -60, -170, 60, 130, t.mid, t.lo, t.deep), {
    ink: t.ink, shadow: t.shadow, deep: [-5, -4],
    detail: (c) => {
      for (const x of [-50, -36, 36, 50]) groove(c, `M${x * 0.86} -160C${x} -80 ${x * 1.04} 20 ${x * 1.2} 140`, 'rgba(14,4,20,0.42)', t.light, 2.6);
      speckle(c, t, -74, -170, 74, 130, 200);
    },
  });
  // A stole with the phases of the moon on it
  piece(g, 'M-17 -160L-24 132H24L17 -160Z', fade(g, -20, 0, 20, 0, t.hi, t.mid), {
    ink: t.ink, light: t.light,
    detail: (c) => {
      groove(c, 'M-13 -160L-19 132M13 -160L19 132', 'rgba(20,6,22,0.5)', t.light, 1.5);
      for (let i = 0; i < 6; i++) {
        const y = -58 + i * 31;
        c.fillStyle = t.deep;
        c.fill(circle(0, y, 8.5));
        c.save();
        c.clip(circle(0, y, 6.6));
        c.fillStyle = t.trim;
        c.fillRect(-8, y - 8, 16, 16);
        c.fillStyle = t.deep;
        c.fill(circle([3.4, 6, 10, 20, -6, -3.4][i], y, 6.6));
        c.restore();
      }
    },
  });

}

/** What lies over the arms */
function mantle(g: Ctx, t: Tone): void {
  twice(g, (c) => {
    piece(c, 'M26 -186C80 -192 138 -164 156 -112C150 -100 138 -96 128 -104C118 -90 102 -90 94 -102C84 -88 66 -88 60 -102C50 -90 34 -92 28 -106C18 -96 6 -98 0 -106V-170Z', fade(c, 30, -190, 110, -88, t.pale, t.hi, t.mid), {
      ink: t.ink, wide: 2, shadow: t.shadow, deep: [-3, -9], light: t.light, lit: [1.6, 2.6],
      detail: (d) => {
        speckle(d, t, 0, -190, 156, -90, 320);
        groove(d, 'M0 -120C10 -112 22 -112 30 -120C38 -106 52 -106 62 -116C70 -102 86 -102 95 -116C104 -104 118 -106 127 -118C136 -110 148 -114 152 -122', 'rgba(24,8,24,0.55)', t.light, 2);
        groove(d, 'M40 -184C66 -170 84 -150 92 -126M70 -182C98 -168 116 -150 124 -128M22 -170C40 -158 54 -142 60 -126', 'rgba(24,8,24,0.32)', t.light, 2.4);
      },
    });
  });
  // The clasp: a sun that holds a moon
  piece(g, circle(0, -112, 20), fade(g, -14, -130, 14, -94, t.pale, t.hi, t.mid), { ink: t.ink, wide: 1.8, shadow: t.shadow, deep: [-2, -4], light: t.light });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    scratch(g, `M${(Math.cos(a) * 15).toFixed(1)} ${(-112 + Math.sin(a) * 15).toFixed(1)}L${(Math.cos(a) * 18).toFixed(1)} ${(-112 + Math.sin(a) * 18).toFixed(1)}`, t.deep, 1.5);
  }
  piece(g, circle(0, -112, 12), t.deep, { ink: t.ink, wide: 1.2 });
  piece(g, CRESCENT, t.trim, { ink: t.ink, wide: 0.8 });
  scratch(g, CRACKS_MANTLE, t.ink, 2.4);
  overgrow(g, t, [[-140, -136, 20], [-132, -142, 34], [-122, -147, 24], [-112, -151, 12], [118, -148, 16], [127, -143, 28], [135, -138, 18]]);
}

/** Hood, face and crown. These never sway, because somebody may be standing on them */
function head(g: Ctx, t: Tone): void {
  g.save();
  g.beginPath();
  g.rect(X0, CROWN + 6, X1 - X0, FOOT - TOP);
  g.clip();

  // The hood, and the dark inside it
  piece(g, HOOD, fade(g, -50, -300, 46, -140, t.pale, t.hi, t.mid, t.lo), {
    ink: t.ink, wide: 2.2, shadow: t.shadow, deep: [-6, -9], light: t.light, lit: [2.2, 3],
    detail: (c) => {
      speckle(c, t, -62, -304, 62, -140, 260);
      groove(c, 'M0 -304C-26 -286 -50 -256 -53 -218C-55 -190 -46 -164 -34 -150M0 -304C26 -286 50 -256 53 -218C55 -190 46 -164 34 -150', 'rgba(24,8,24,0.5)', t.light, 2);
      groove(c, 'M-57 -262l9 6M-63 -238l10 3M-64 -212h10M-62 -186l10 -3M57 -262l-9 6M63 -238l-10 3M64 -212h-10M62 -186l-10 -3', 'rgba(24,8,24,0.45)', t.light, 1.6);
    },
  });
  piece(g, INSIDE, fade(g, 0, -276, 0, -149, t.ink, t.deep), { ink: t.ink, wide: 1.6 });

  // A calm face, worn smooth
  piece(g, FACE, fade(g, -24, -262, 22, -160, t.hi, t.hi, t.mid, t.lo), {
    ink: t.ink, wide: 1.4, shadow: t.shadow, deep: [-5, -5],
    detail: (c) => {
      speckle(c, t, -31, -264, 31, -158, 120);
      // The hood throws its shadow on the forehead
      c.fillStyle = fade(c, 0, -264, 0, -226, t.ink, 'rgba(20,8,24,0)');
      c.fillRect(-40, -270, 80, 46);
      // Hollows of the eyes, and the cheeks below them
      for (const s of [-1, 1]) {
        c.fillStyle = 'rgba(24,8,26,0.34)';
        c.fill(pathOf(s < 0 ? 'M-26 -226C-20 -233 -9 -232 -5 -224C-6 -212 -12 -206 -19 -207C-25 -209 -28 -217 -26 -226Z' : 'M26 -226C20 -233 9 -232 5 -224C6 -212 12 -206 19 -207C25 -209 28 -217 26 -226Z'));
        scratch(c, s < 0 ? 'M-25 -192C-22 -180 -16 -171 -9 -166' : 'M25 -192C22 -180 16 -171 9 -166', 'rgba(24,8,26,0.25)', 3);
      }
      // Brow and nose in one line
      piece(c, 'M-25 -229C-18 -236 -8 -234 -4.500 -227C-3.500 -218 -4 -206 -6.500 -195C-6 -190.500 -2.500 -189 0 -188.500C2.500 -189 6 -190.500 6.500 -195C4 -206 3.500 -218 4.500 -227C8 -234 18 -236 25 -229C18 -232.500 10 -231.500 7 -225C5 -229 2 -230 0 -230C-2 -230 -5 -229 -7 -225C-10 -231.500 -18 -232.500 -25 -229Z', fade(c, -4, 0, 5, 0, t.pale, t.mid), { ink: 'rgba(24,8,26,0.5)', wide: 0.8 });
      c.fillStyle = 'rgba(24,8,26,0.3)';
      c.fill(pathOf('M-7 -188Q0 -183 7 -188Q0 -178 -7 -188Z'));
      // The mouth of somebody asleep
      groove(c, 'M-9.500 -177C-5 -178.500 -2 -176.500 0 -176C2 -176.500 5 -178.500 9.500 -177', 'rgba(24,8,26,0.72)', t.light, 1.5);
      scratch(c, 'M-5 -171.500Q0 -169.500 5 -171.500', 'rgba(24,8,26,0.3)', 1.6);
    },
  });
  // Heavy lids, closed
  twice(g, (c) => {
    piece(c, 'M6.500 -218C9 -225.500 20 -226.500 25 -219C23 -211.500 11 -209.500 6.500 -218Z', fade(c, 0, -226, 0, -210, t.pale, t.hi, t.mid), { ink: 'rgba(24,8,26,0.6)', wide: 0.9, light: t.light, lit: [0.5, 1] });
    scratch(c, 'M6.500 -217.500C11 -210.500 21 -210.500 25 -218.500', t.ink, 1.8);
  });
  scratch(g, CRACKS_FACE, t.ink, 2.4);
  piece(g, 'M-62 -234L-54 -230L-57 -222L-64.500 -218Z', t.ink, { ink: t.ink, wide: 0.6 });
  g.restore();
}

function circle(x: number, y: number, r: number): Path2D {
  const p = new Path2D();
  p.arc(x, y, r, 0, TAU);
  return p;
}

/** Moss with threads hanging from it: x, y, how long */
function overgrow(g: Ctx, t: Tone, where: Array<[number, number, number]>): void {
  for (const [x, y, l] of where) {
    scratch(g, `M${x} ${y}q${(l * 0.12).toFixed(1)} ${l * 0.5} -.5 ${l}`, t.moss, 2.2);
    for (let k = 0.35; k <= 1; k += 0.3) {
      g.fillStyle = k > 0.6 ? t.mossHi : t.moss;
      g.beginPath();
      g.arc(x + 0.6 - (k > 0.8 ? 1 : 0), y + l * k, 2.1, 0, TAU);
      g.fill();
    }
    g.fillStyle = t.moss;
    g.beginPath();
    g.ellipse(x, y, 7, 3.4, 0, 0, TAU);
    g.fill();
    g.fillStyle = t.mossHi;
    g.beginPath();
    g.ellipse(x - 1, y - 1.2, 4.4, 1.5, 0, 0, TAU);
    g.fill();
  }
}

/** A crown like the top of a ruined tower, wide and flat */
function crown(g: Ctx, t: Tone): void {
  // Its shadow on the hood
  g.fillStyle = 'rgba(18,6,22,0.4)';
  g.fill(pathOf('M-58 -262C-30 -248 30 -248 58 -262L54 -250C28 -238 -28 -238 -54 -250Z'));
  const shape = new Path2D(`M${-HALF} ${CROWN}H${HALF}L${HALF - 2} ${CROWN + 9}L${HALF - 7} ${CROWN + 11}L${HALF - 11} ${CROWN + 30}C30 ${CROWN + 41} -30 ${CROWN + 41} ${-HALF + 11} ${CROWN + 30}L${-HALF + 7} ${CROWN + 11}L${-HALF + 2} ${CROWN + 9}Z`);
  piece(g, shape, fade(g, -HALF, CROWN, HALF, CROWN + 40, t.pale, t.hi, t.mid), {
    ink: t.ink, wide: 2, shadow: t.shadow, deep: [-4, -7], light: t.light, lit: [1.4, 2],
    detail: (c) => {
      speckle(c, t, -HALF, CROWN, HALF, CROWN + 40, 170);
      groove(c, `M${-HALF} ${CROWN + 10.5}H${HALF}`, 'rgba(24,8,24,0.6)', t.light, 1.5);
      // Little windows all around it, as in a tower
      for (let i = -4; i <= 4; i++) {
        const x = i * 12;
        const y = CROWN + 31 + (1 - (i / 4.6) ** 2) * 4;
        c.fillStyle = t.deep;
        c.fill(new Path2D(`M${x - 3} ${y}V${y - 9}Q${x} ${y - 15} ${x + 3} ${y - 9}V${y}Z`));
      }
    },
  });
  // A bite out of its rim, and what has grown along it
  piece(g, `M22 ${CROWN + 10}L27 ${CROWN + 3}L33 ${CROWN + 6}L37 ${CROWN + 10.5}Z`, t.deep, { ink: t.ink, wide: 1 });
  scratch(g, `M${-HALF + 1} ${CROWN + 0.8}H${HALF - 1}`, t.trim, 2);
  overgrow(g, t, [[-60, CROWN + 2, 30], [-53, CROWN + 2, 17], [-46, CROWN + 2, 9], [50, CROWN + 2, 14], [59, CROWN + 2, 24]]);
  for (const [x, h] of [[-58, 7], [-55, 10], [-51, 6], [-30, 5], [-27, 8], [44, 6], [47, 9], [51, 7], [56, 10]]) scratch(g, `M${x} ${CROWN}q${h * 0.1} ${-h * 0.6} ${h * 0.45} ${-h}`, h > 7 ? t.mossHi : t.moss, 1.5);
}

/** A long sleeve that hangs from the shoulder down into the dark */
function arm(g: Ctx, t: Tone): void {
  piece(g, 'M100 -142C132 -148 152 -122 158 -88C166 -46 170 -8 166 40H108C110 2 108 -40 96 -78Z', fade(g, 164, -130, 96, 30, t.hi, t.mid, t.lo, t.deep), {
    ink: t.ink, wide: 2, shadow: t.shadow, deep: [-5, -8], light: t.light, lit: [1.8, 2],
    detail: (d) => {
      speckle(d, t, 96, -142, 170, 30, 200);
      groove(d, 'M142 -120C154 -70 156 -20 152 40M128 -124C136 -76 138 -30 134 40M114 -124C122 -80 124 -30 120 40', 'rgba(20,6,22,0.38)', t.light, 3);
    },
  });
}

const RAISED = 42;
/** The arm that holds the lantern out in front */
function lanternArm(g: Ctx, t: Tone): void {
  arm(g, t);
  g.translate(0, -RAISED);
  piece(g, 'M134 -112C138 -74 122 -40 98 -22C88 -15 76 -16 70 -24L58 -42C60 -52 66 -58 74 -60C86 -68 94 -86 98 -112Z', fade(g, 130, -110, 64, -24, t.hi, t.mid, t.lo), {
    ink: t.ink, wide: 2, shadow: t.shadow, deep: [-4, -9], light: t.light, lit: [1.6, 2],
    detail: (d) => {
      speckle(d, t, 58, -112, 138, -14, 120);
      groove(d, 'M124 -104C124 -74 110 -48 90 -32M110 -106C108 -82 98 -60 82 -46', 'rgba(20,6,22,0.4)', t.light, 2.6);
      groove(d, 'M66 -60C64 -48 70 -34 80 -20', 'rgba(20,6,22,0.6)', t.light, 2.2);
    },
  });
  // A fist around the chain
  piece(g, 'M70 -58C60 -64 46 -62 42 -52C39 -42 44 -32 54 -30C62 -28 70 -32 72 -40Z', fade(g, 44, -62, 66, -30, t.pale, t.hi, t.mid), { ink: t.ink, wide: 1.8, shadow: t.shadow, deep: [-2, -5], light: t.light });
  groove(g, 'M43 -50C50 -52 56 -52 61 -50M42 -44C49 -46 55 -45 60 -43M45 -37C51 -39 56 -38 60 -36', 'rgba(24,8,24,0.55)', t.light, 1.5);
}

/** Hangs from 0,0 */
function lantern(g: Ctx, t: Tone, lit: boolean): void {
  scratch(g, 'M0 -2V10', t.ink, 3.4);
  scratch(g, 'M0 -2V10', t.trim, 1.3);
  const glass = 'M-12 22H12L15 44L8 54H-8L-15 44Z';
  piece(g, glass, lit ? fade(g, 0, 20, 0, 54, '#FFFFFF', '#C9FFFA', '#58D6DE') : fade(g, 0, 20, 0, 54, t.lo, t.deep), { ink: t.ink, wide: 1.8 });
  scratch(g, 'M-4.500 22L-5.500 53M4.500 22L5.500 53M-14 38H14', t.ink, 1.6);
  piece(g, 'M-17 23C-11 18 -6 14 -4 8H4C6 14 11 18 17 23C10 25 -10 25 -17 23Z', fade(g, -14, 8, 14, 24, t.pale, t.hi, t.mid), { ink: t.ink, wide: 1.7, shadow: t.shadow, deep: [-2, -4], light: t.light });
  piece(g, 'M-10 53H10L7 59H2L0 64L-2 59H-7Z', fade(g, -8, 52, 8, 62, t.hi, t.mid), { ink: t.ink, wide: 1.5, light: t.light });
}

/** Only the light: laid over the pictures of stone while it is awake */
function shine(g: Ctx, blur: number): void {
  g.shadowColor = `rgba(${GLOW},0.9)`;
  g.shadowBlur = blur;
}
function mantleLight(g: Ctx): void {
  shine(g, 14);
  scratch(g, CRACKS_MANTLE, `rgb(${GLOW})`, 1.7);
  g.fillStyle = '#E4FFFC';
  g.fill(pathOf(CRESCENT));
}
function headLight(g: Ctx): void {
  shine(g, 14);
  scratch(g, CRACKS_FACE, `rgb(${GLOW})`, 1.7);
  twice(g, (e) => {
    e.fillStyle = '#F4FFFE';
    for (let i = 0; i < 2; i++) e.fill(pathOf('M7 -217.500C11 -221 20 -221.500 24.500 -218.500C21 -210.500 11 -210 7 -217.500Z'));
  });
}
/** Somebody has lit the windows of the crown */
function crownLight(g: Ctx): void {
  shine(g, 10);
  g.fillStyle = '#CFFFFA';
  for (let i = -4; i <= 4; i++) {
    const x = i * 12;
    const y = CROWN + 30.5 + (1 - (i / 4.6) ** 2) * 4;
    g.fill(new Path2D(`M${x - 2} ${y}V${y - 8}Q${x} ${y - 12.5} ${x + 2} ${y - 8}V${y}Z`));
  }
}

// ---- Seen from the side, looking to the right ----

const HIP = -128;
const S_ARM: [number, number] = [14, -138];
/** Where the lantern hangs from the fist */
const S_HAND: [number, number] = [108, -102];
const S_HOOD = 'M-6 -302C-44 -294 -68 -262 -71 -226C-74 -196 -86 -170 -106 -150C-84 -136 -60 -134 -40 -138C-14 -128 26 -132 46 -150C33 -166 25 -190 27 -214C29 -238 40 -254 58 -262C42 -290 16 -304 -6 -302Z';
const S_FACE = 'M14 -268H52C57 -254 57 -244 55.500 -236C55 -231 57 -227 60 -222L71 -203C73 -199 70.500 -196 64.500 -195C61.500 -193.500 61.500 -191 63 -188.500C66.500 -186.500 66 -183.500 62.500 -181.500C65.500 -179.500 65 -176 61.500 -174C60 -170.500 62 -167 59 -161C54 -152.500 42 -151 33 -154C18 -162 12 -184 12 -212Z';
const S_EYE = 'M41 -218.500C45 -225 53 -226 58.500 -220.500C55 -213.500 46 -212.500 41 -218.500Z';
const S_CRACKS = 'M33 -244L37 -234L33 -224L39 -212L35 -198L40 -186';
const S_CRACKS_MANTLE = 'M-84 -142L-72 -130L-76 -116L-62 -104M4 -128L10 -116L2 -106';
const S_CLOAK = 'M-44 -168C-108 -150 -132 -96 -142 -50C-147 -18 -158 8 -179 19C-160 21 -146 17 -134 6C-126 17 -108 15 -100 0C-90 13 -68 9 -60 -7C-48 5 -28 1 -20 -16C-8 -4 12 -10 20 -29C32 -21 50 -28 60 -48C78 -82 88 -124 60 -154Z';

/** One leg of stone, hanging straight down from the hip at 0,HIP. The foot points forward */
function leg(g: Ctx, t: Tone, far: boolean): void {
  const [a, b, c] = far ? [t.lo, t.deep, t.deep] : [t.hi, t.mid, t.lo];
  piece(g, `M-24 ${HIP}C-27 -80 -21 -40 -19 -4H19C22 -40 28 -80 26 ${HIP}Z`, fade(g, 22, -100, -22, -20, a, b, c), {
    ink: t.ink, wide: 2, shadow: t.shadow, deep: [4, -4], light: far ? undefined : t.light, lit: [-1.8, 1],
    detail: (d) => {
      speckle(d, t, -26, HIP, 26, 0, 90);
      groove(d, 'M-25 -62C-8 -54 10 -54 26 -62M-23 -50C-8 -42 10 -42 24 -50', 'rgba(20,6,22,0.45)', t.light, 2);
    },
  });
  piece(g, 'M-24 -10C-28 4 -28 14 -26 22H52C54 12 46 2 32 -3C26 -6 22 -9 20 -14C6 -8 -10 -6 -24 -10Z', fade(g, 20, -12, 0, 22, a, b, c), {
    ink: t.ink, wide: 2, shadow: t.shadow, deep: [-3, -5], light: far ? undefined : t.light, lit: [-1, 2],
    detail: (d) => groove(d, 'M-27 12H53M26 -4C22 2 20 8 20 12M36 0C33 4 32 8 32 12', 'rgba(20,6,22,0.45)', t.light, 1.8),
  });
}

/** The dark inside of the cloak, behind the legs */
function lining(g: Ctx, t: Tone): void {
  piece(g, 'M-60 -150C-92 -90 -106 -40 -120 12C-96 4 -70 8 -48 -6C-26 2 0 -6 18 -20C36 -16 54 -26 64 -46C80 -80 82 -124 54 -150Z', fade(g, 50, -140, -90, -10, t.lo, t.deep, t.ink), {
    ink: t.ink, wide: 2,
    detail: (c) => groove(c, 'M-20 -150C-34 -100 -44 -50 -52 0M10 -150C2 -100 -8 -50 -14 0M40 -150C42 -110 40 -70 34 -20', 'rgba(8,2,18,0.5)', t.shadow, 3),
  });
}

/** The cloak from the side. It trails behind */
function sideCloak(g: Ctx, t: Tone): void {
  piece(g, S_CLOAK, fade(g, 50, -150, -130, 10, t.hi, t.mid, t.lo, t.deep), {
    ink: t.ink, wide: 2.2, shadow: t.shadow, deep: [6, -7], light: t.light, lit: [-2, 2],
    detail: (c) => {
      speckle(c, t, -170, -170, 64, 10, 620);
      for (const d of [
        'M-54 -150C-102 -110 -118 -40 -158 14', 'M-38 -150C-80 -100 -94 -40 -116 10', 'M-20 -150C-52 -100 -68 -50 -80 4',
        'M0 -150C-18 -110 -32 -60 -40 -4', 'M20 -150C18 -110 6 -60 0 -10', 'M40 -150C52 -120 50 -70 40 -26',
      ]) groove(c, d, 'rgba(20,6,22,0.36)', t.light, 3.2);
      // A woven band along the hem, with the moon growing and shrinking on it
      const band = 'M-170 6C-152 2 -140 -10 -132 -26C-118 -13 -106 -18 -98 -32C-86 -20 -66 -25 -58 -40C-46 -28 -26 -33 -18 -50C-6 -38 14 -44 22 -63C38 -56 56 -66 66 -92';
      scratch(c, band, 'rgba(20,6,22,0.4)', 3);
      scratch(c, band, t.trim, 1.2);
      const moons: Array<[number, number, number]> = [[-132, -11, 3.2], [-98, -17, 5.4], [-58, -24, 20], [-18, -34, -5.4], [22, -47, -3.2]];
      for (const [x, y, shade] of moons) {
        c.fillStyle = t.deep;
        c.fill(circle(x, y, 6.6));
        c.save();
        c.clip(circle(x, y, 5));
        c.fillStyle = t.trim;
        c.fillRect(x - 6, y - 6, 12, 12);
        c.fillStyle = t.deep;
        c.fill(circle(x + shade, y, 5));
        c.restore();
      }
    },
  });
}

function sideArm(g: Ctx, t: Tone): void {
  // A fist around the chain
  piece(g, 'M92 -124C98 -130 110 -130 116 -125C121 -122 122 -117 120 -114C122 -111 121 -107 118 -105C117 -100 111 -97 105 -98C97 -97 90 -101 88 -108Z', fade(g, 118, -126, 92, -98, t.pale, t.hi, t.mid), { ink: t.ink, wide: 1.9, shadow: t.shadow, deep: [2, -5], light: t.light, lit: [-1.4, 1.6] });
  groove(g, 'M120 -114C113 -117 107 -117 102 -115M118 -105C112 -108 107 -108 103 -106M104 -124C100 -120 99 -114 101 -110', 'rgba(24,8,24,0.55)', t.light, 1.5);
  piece(g, 'M-12 -146C6 -164 34 -158 44 -140C54 -128 74 -124 94 -130C101 -126 103 -114 100 -104C98 -86 94 -66 83 -46C74 -56 62 -72 46 -80C18 -90 -14 -104 -12 -146Z', fade(g, 60, -140, 40, -56, t.pale, t.hi, t.mid, t.lo), {
    ink: t.ink, wide: 2.1, shadow: t.shadow, deep: [3, -9], light: t.light, lit: [-1.2, 2.2],
    detail: (d) => {
      speckle(d, t, -12, -160, 104, -46, 220);
      groove(d, 'M16 -138C34 -112 62 -98 90 -96M20 -126C36 -102 60 -84 84 -70M6 -120C20 -102 40 -90 58 -80', 'rgba(20,6,22,0.4)', t.light, 2.8);
      groove(d, 'M87 -129C92 -112 90 -80 78 -52', 'rgba(20,6,22,0.6)', t.light, 2.2);
    },
  });
}

function sideMantle(g: Ctx, t: Tone): void {
  piece(g, 'M-34 -182C-84 -184 -124 -146 -131 -92C-122 -79 -108 -78 -99 -90C-90 -74 -71 -74 -62 -89C-51 -72 -30 -72 -21 -88C-10 -74 12 -74 21 -90C32 -79 48 -84 55 -99C68 -106 76 -126 62 -152C48 -168 30 -150 10 -150C-10 -150 -26 -162 -34 -182Z', fade(g, 40, -170, -90, -84, t.pale, t.hi, t.mid, t.lo), {
    ink: t.ink, wide: 2.2, shadow: t.shadow, deep: [4, -9], light: t.light, lit: [-1.4, 2.6],
    detail: (d) => {
      speckle(d, t, -118, -180, 62, -82, 330);
      groove(d, 'M-129 -106C-120 -92 -108 -92 -99 -104C-90 -88 -72 -88 -62 -103C-51 -86 -31 -86 -21 -102C-10 -88 11 -88 21 -104C32 -94 46 -98 53 -113', 'rgba(24,8,24,0.55)', t.light, 2);
      groove(d, 'M-60 -176C-90 -158 -106 -134 -112 -104M-44 -166C-66 -150 -78 -130 -82 -102M-16 -152C-30 -140 -36 -126 -37 -104M14 -148C6 -136 2 -122 2 -106M40 -150C38 -138 34 -126 33 -112', 'rgba(24,8,24,0.34)', t.light, 2.4);
    },
  });
  // The clasp on its shoulder: a sun that holds a moon
  piece(g, circle(30, -126, 16), fade(g, 42, -140, 18, -112, t.pale, t.hi, t.mid), { ink: t.ink, wide: 1.8, shadow: t.shadow, deep: [2, -4], light: t.light, lit: [-1, 1.6] });
  piece(g, circle(30, -126, 10), t.deep, { ink: t.ink, wide: 1.2 });
  g.save();
  g.translate(30.500, -126);
  g.scale(0.82, 0.82);
  g.translate(0, 112);
  piece(g, CRESCENT, t.trim, { ink: t.ink, wide: 0.8 });
  g.restore();
  scratch(g, S_CRACKS_MANTLE, t.ink, 2.4);
  overgrow(g, t, [[-120, -132, 20], [-113, -142, 36], [-104, -152, 26], [-94, -160, 13]]);
}

function sideHead(g: Ctx, t: Tone): void {
  g.save();
  g.beginPath();
  g.rect(X0, CROWN + 6, X1 - X0, FOOT - TOP);
  g.clip();
  // A calm face, worn smooth, that looks far ahead
  piece(g, S_FACE, fade(g, 66, -230, 14, -170, t.pale, t.hi, t.mid, t.lo), {
    ink: t.ink, wide: 2, shadow: t.shadow, deep: [3, -6], light: t.light, lit: [-1.6, 1.4],
    detail: (c) => {
      speckle(c, t, 12, -264, 72, -152, 110);
      c.fillStyle = fade(c, 0, -258, 0, -230, t.ink, 'rgba(20,8,24,0)');
      c.fillRect(0, -270, 80, 42);
      // The hood throws its shadow on the cheek
      c.fillStyle = fade(c, 22, 0, 46, 0, t.ink, 'rgba(20,8,24,0)');
      c.fillRect(0, -270, 48, 120);
      c.fillStyle = 'rgba(24,8,26,0.34)';
      c.fill(pathOf('M36 -222C40 -233 54 -234 60 -223C59 -211 52 -206 45 -207C39 -209 35 -214 36 -222Z'));
      scratch(c, 'M38 -231C44 -236.500 53 -235.500 58 -228', 'rgba(24,8,26,0.55)', 2.4);
      scratch(c, 'M62 -199C58 -200 56 -197 57 -194M52 -192C50 -184 50 -178 53 -172', 'rgba(24,8,26,0.4)', 1.8);
      groove(c, 'M66 -184C61 -184.500 57 -183 54 -181', 'rgba(24,8,26,0.72)', t.light, 1.6);
    },
  });
  // A heavy lid, closed
  piece(g, S_EYE, fade(g, 50, -226, 48, -212, t.pale, t.hi, t.mid), { ink: 'rgba(24,8,26,0.6)', wide: 0.9, light: t.light, lit: [-0.4, 1] });
  scratch(g, 'M41 -218C46 -211.500 54 -212 58.500 -219.500', t.ink, 2);
  scratch(g, S_CRACKS, t.ink, 2.2);

  // The hood, open to the front
  piece(g, S_HOOD, fade(g, 44, -290, -54, -150, t.pale, t.hi, t.mid, t.lo), {
    ink: t.ink, wide: 2.3, shadow: t.shadow, deep: [6, -9], light: t.light, lit: [-2, 3],
    detail: (c) => {
      speckle(c, t, -72, -300, 58, -134, 300);
      groove(c, 'M46 -272C22 -254 13 -234 13 -210C13 -184 20 -160 32 -144', 'rgba(24,8,24,0.55)', t.light, 2.2);
      groove(c, 'M28 -256l9 6M19 -241l10 4M14 -224l11 2M13 -206h11M14 -188l11 -3M18 -171l10 -5', 'rgba(24,8,24,0.45)', t.light, 1.7);
      groove(c, 'M-14 -298C-32 -262 -36 -206 -20 -136M-40 -284C-58 -250 -60 -196 -52 -138M-60 -258C-68 -220 -72 -186 -84 -146', 'rgba(24,8,24,0.3)', t.light, 2.6);
    },
  });
  piece(g, 'M-71 -232L-62 -228L-65 -219L-73 -216Z', t.ink, { ink: t.ink, wide: 0.6 });
  g.restore();
}

function sideHeadLight(g: Ctx): void {
  shine(g, 14);
  scratch(g, S_CRACKS, `rgb(${GLOW})`, 1.7);
  g.fillStyle = '#F4FFFE';
  for (let i = 0; i < 2; i++) g.fill(pathOf('M42 -218.500C46 -222.500 53 -223 58 -219.500C54 -212.500 46 -212.500 42 -218.500Z'));
}
function sideMantleLight(g: Ctx): void {
  shine(g, 14);
  scratch(g, S_CRACKS_MANTLE, `rgb(${GLOW})`, 1.7);
  g.save();
  g.translate(30.500, -126);
  g.scale(0.82, 0.82);
  g.translate(0, 112);
  g.fillStyle = '#E4FFFC';
  g.fill(pathOf(CRESCENT));
  g.restore();
}

const pictures = new Map<string, HTMLCanvasElement>();
/** What a picture covers: x, y, width, height */
type Frame = readonly [number, number, number, number];
const ALL: Frame = [X0, TOP, X1 - X0, FOOT - TOP];
const LAMP: Frame = [-26, -6, 52, 74];
// Cut close, so that no time goes into painting nothing
const ARM: Frame = [88, -152, 88, 178];
const LANTERN_ARM: Frame = [34, -152, 142, 178];
const MANTLE: Frame = [-164, -204, 328, 122];
const HEAD: Frame = [-78, -302, 156, 174];
const CROWN_FRAME: Frame = [-78, -302, 156, 76];
const S_BACK: Frame = [-168, -276, 124, 170];
const S_LEG: Frame = [-32, HIP - 4, 90, 156];
const S_LINING: Frame = [-124, -154, 212, 170];
const S_CLOAK_FRAME: Frame = [-182, -172, 268, 196];
const S_ARM_FRAME: Frame = [-18, -164, 144, 122];
const S_MANTLE: Frame = [-138, -190, 212, 122];
const S_HEAD: Frame = [-112, -296, 192, 174];
function picture(key: string, [x, y, w, h]: Frame, draw: (g: Ctx) => void): HTMLCanvasElement {
  let c = pictures.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = w * SHARP;
    c.height = h * SHARP;
    const g = c.getContext('2d')!;
    g.scale(SHARP, SHARP);
    g.translate(-x, -y);
    draw(g);
    pictures.set(key, c);
  }
  return c;
}

let halo: HTMLCanvasElement | null = null;
function glow(g: Ctx, x: number, y: number, r: number, a: number): void {
  if (!halo) {
    halo = document.createElement('canvas');
    halo.width = halo.height = 64;
    const p = halo.getContext('2d')!;
    const s = p.createRadialGradient(32, 32, 0, 32, 32, 32);
    s.addColorStop(0, `rgba(${GLOW},1)`);
    s.addColorStop(0.35, `rgba(${GLOW},0.35)`);
    s.addColorStop(1, `rgba(${GLOW},0)`);
    p.fillStyle = s;
    p.fillRect(0, 0, 64, 64);
  }
  g.globalAlpha = a;
  g.drawImage(halo, x - r, y - r, r * 2, r * 2);
  g.globalAlpha = 1;
}

/** Everything a moment in the life of a statue is drawn from */
interface Pose {
  reality: Reality;
  t: Tone;
  time: number;
  /** 0 stone, 1 awake, and how brightly it shines just now */
  awake: number;
  pulse: number;
  breath: number;
  shiver: number;
  /** -1 to 1 within every two steps */
  stride: number;
  walked: number;
  blink: boolean;
}
type Put = (key: string, draw: (g: Ctx) => void, a?: number, frame?: Frame) => void;

function swingingLantern(ctx: Ctx, p: Pose, put: Put, swing: number): void {
  ctx.rotate(swing + Math.sin(p.time * 1.6) * (0.03 + p.awake * 0.03));
  if (p.awake > 0) glow(ctx, 0, 38, 120, 0.55 * p.pulse);
  put(`lantern-${p.reality}`, (g) => lantern(g, p.t, false), 1, LAMP);
  if (p.awake > 0) put('lantern-lit', (g) => lantern(g, p.t, true), p.awake, LAMP);
}

/** Facing you: only while it turns around */
function fromTheFront(ctx: Ctx, p: Pose, put: Put): void {
  const { reality, t, awake, pulse, breath } = p;
  ctx.save();
  ctx.translate(p.shiver, breath * 1.2);
  put(`body-${reality}`, (g) => body(g, t));
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.scale(side, 1);
    if (side < 0) put(`arm-${reality}`, (g) => arm(g, t), 1, ARM);
    else {
      ctx.save();
      ctx.translate(52, -32 - RAISED);
      swingingLantern(ctx, p, put, 0);
      ctx.restore();
      put(`lantern-arm-${reality}`, (g) => lanternArm(g, t), 1, LANTERN_ARM);
    }
    ctx.restore();
  }
  put(`mantle-${reality}`, (g) => mantle(g, t), 1, MANTLE);
  if (awake > 0) put('mantle-light', mantleLight, pulse, MANTLE);
  ctx.restore();
  put(`head-${reality}`, (g) => head(g, t), 1, HEAD);
  if (awake > 0) {
    put('head-light', headLight, pulse, HEAD);
    if (!p.blink) for (const side of [-1, 1]) glow(ctx, side * 16, -217, 26, 0.6 * pulse);
  }
}

/** From the side, on its way to the right */
function fromTheSide(ctx: Ctx, p: Pose, put: Put): void {
  const { reality, t, awake, pulse, breath, stride } = p;
  ctx.save();
  ctx.translate(p.shiver, breath * 1.2);
  ctx.rotate(stride * 0.006);
  put(`side-back-${reality}`, (g) => backRuins(g, t), 1, S_BACK);
  if (awake > 0) put('side-back-light', backLight, pulse, S_BACK);
  ctx.restore();

  // One foot stands while the body passes over it, the other is lifted and set down in front
  const steps = p.walked / STRIDE;
  const part = steps - Math.floor(steps);
  const first = Math.floor(steps) % 2 === 0;
  const walkingLeg = (far: boolean): void => {
    const stands = first !== far;
    const k = part * part * (3 - 2 * part);
    const reach = STRIDE * (stands ? 0.5 - part : k - 0.5);
    ctx.save();
    ctx.translate(far ? 24 : 4, HIP - (stands ? 0 : Math.sin(part * Math.PI) * 17));
    ctx.rotate(-Math.asin(reach / (FOOT - HIP)));
    ctx.translate(0, -HIP);
    put(`leg-${far}-${reality}`, (g) => leg(g, t, far), 1, S_LEG);
    ctx.restore();
  };
  ctx.save();
  // It sinks a little into every step, and leans forward
  ctx.translate(p.shiver, breath * 1.2 + Math.sin(part * Math.PI) * -3);
  put(`lining-${reality}`, (g) => lining(g, t), 1, S_LINING);
  walkingLeg(true);
  walkingLeg(false);
  ctx.save();
  // The cloak swings after the legs
  ctx.transform(1, 0, stride * 0.05 + Math.sin(p.time * 0.9) * 0.008 * awake, 1, 0, 0);
  ctx.translate(-stride * 0.05 * -150, 0);
  put(`side-cloak-${reality}`, (g) => sideCloak(g, t), 1, S_CLOAK_FRAME);
  ctx.restore();
  ctx.translate(S_ARM[0], S_ARM[1]);
  ctx.rotate(-stride * 0.035 + breath * 0.008);
  ctx.translate(-S_ARM[0], -S_ARM[1]);
  ctx.save();
  ctx.translate(S_HAND[0], S_HAND[1]);
  swingingLantern(ctx, p, put, stride * 0.12);
  ctx.restore();
  put(`side-arm-${reality}`, (g) => sideArm(g, t), 1, S_ARM_FRAME);
  put(`side-mantle-${reality}`, (g) => sideMantle(g, t), 1, S_MANTLE);
  if (awake > 0) put('side-mantle-light', sideMantleLight, pulse, S_MANTLE);
  ctx.restore();

  put(`side-head-${reality}`, (g) => sideHead(g, t), 1, S_HEAD);
  if (awake > 0) {
    put('side-head-light', sideHeadLight, pulse, S_HEAD);
    if (!p.blink) glow(ctx, 52, -218, 30, 0.75 * pulse);
  }
}

const ramp = (a: number, b: number, v: number): number => Math.max(0, Math.min(1, (v - a) / (b - a)));

/** Call before the ground is drawn: the sides of the chasm stand in front of the statue */
export function drawStatues(ctx: Ctx, statues: Statue[], reality: Reality, time: number, view: Box): void {
  for (const s of statues) {
    const deep = FOOT - CROWN;
    if (s.x < view.x + X0 || s.x > view.x + view.w + X1 || s.y + deep < view.y - 40 || s.y > view.y + view.h + 60) continue;
    const t = TONES[reality];
    let shown = 1;
    const put: Put = (key, draw, a = 1, frame = ALL) => {
      ctx.globalAlpha = a * shown;
      ctx.drawImage(picture(key, frame, draw), frame[0], frame[1], frame[2], frame[3]);
      ctx.globalAlpha = 1;
    };
    // In the last moments of a shift the picture of the other side is still shown
    const awake = reality === 'eclipse' ? s.wake : 0;
    const pose: Pose = {
      reality, t, time, awake,
      pulse: awake * (0.8 + 0.15 * Math.sin(time * 2.2)),
      breath: Math.sin(time * 1.2) * awake,
      // Waking up shakes the dust off
      shiver: awake > 0 && awake < 1 ? Math.sin(time * 58) * (1 - awake) * 1.5 : 0,
      stride: Math.sin((s.walked / STRIDE) * Math.PI),
      walked: s.walked,
      blink: (time + s.def.from) % 6.2 > 6.05,
    };

    ctx.save();
    ctx.translate(s.x, s.y - CROWN);
    if (awake > 0) glow(ctx, 0, -190, 190, 0.34 * pose.pulse);
    // Turning around: the side grows narrow, the front comes past, and the other side opens up
    const turned = Math.abs(s.face);
    if (turned < 0.62) {
      shown = 1 - ramp(0.48, 0.62, turned);
      ctx.save();
      ctx.scale(1 - 0.34 * ramp(0, 0.62, turned), 1);
      fromTheFront(ctx, pose, put);
      ctx.restore();
    }
    if (turned > 0.34) {
      shown = ramp(0.34, 0.48, turned);
      ctx.save();
      ctx.scale(Math.sign(s.face) * (0.74 + 0.26 * ramp(0.34, 1, turned)), 1);
      fromTheSide(ctx, pose, put);
      ctx.restore();
    }
    // The crown is round: it looks the same from everywhere, and somebody may be standing on it
    shown = 1;
    put(`crown-${reality}`, (g) => crown(g, t), 1, CROWN_FRAME);
    if (awake > 0) put('crown-light', crownLight, pose.pulse, CROWN_FRAME);
    ctx.restore();
  }
}
