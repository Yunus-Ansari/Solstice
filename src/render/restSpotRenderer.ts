import type { Bench } from '../engine/world';
import type { Reality } from '../engine/types';

/**
 * The rest spot: a tall wrought-iron lantern leaning over a velvet garden bench.
 * The ironwork is detailed, so it is drawn once per look onto a hidden canvas and then stamped.
 * Only the light, the flame and the drifting motes are drawn every frame.
 */

/** Height of the seat above the floor; the traveler's sitting pose uses it too */
export const SEAT_HEIGHT = 14;

const SCALE = 4;
/** Where the flame hangs, measured from the foot of the lantern post */
const FLAME = { x: 20, y: -55 };

interface Tone {
  light: string;
  bright: string;
  ironTop: string;
  ironLow: string;
  velvet: string;
  velvetLit: string;
}

const TONES: Record<Reality, Tone> = {
  solar: {
    light: '255, 205, 112',
    bright: '#FFF4D0',
    ironTop: '#4A3650',
    ironLow: '#1D1426',
    velvet: '#6E1732',
    velvetLit: '#C2455F',
  },
  eclipse: {
    light: '126, 232, 232',
    bright: '#E6FFFD',
    ironTop: '#35406A',
    ironLow: '#121530',
    velvet: '#3A1F66',
    velvetLit: '#8462C8',
  },
};

type Ctx = CanvasRenderingContext2D;

function curl(ctx: Ctx, cx: number, cy: number, r: number, from: number, turns: number): void {
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = from + turns * Math.PI * 2 * t;
    const rr = r * (1 - t * 0.86);
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
}

function stroke(ctx: Ctx, width: number, path: () => void): void {
  ctx.lineWidth = width;
  ctx.beginPath();
  path();
  ctx.stroke();
}

function dot(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function benchIron(ctx: Ctx): void {
  // Halo ring behind the head: one side sun, one side moon
  stroke(ctx, 1.9, () => ctx.arc(0, -36, 12.5, 0, Math.PI * 2));
  stroke(ctx, 0.9, () => ctx.arc(0, -36, 9.6, Math.PI * 0.56, Math.PI * 1.44));
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (0.62 + i * 0.152);
    stroke(ctx, 1.1, () => {
      ctx.moveTo(Math.cos(a) * 13, -36 + Math.sin(a) * 13);
      ctx.lineTo(Math.cos(a) * (i % 2 ? 16 : 17.8), -36 + Math.sin(a) * (i % 2 ? 16 : 17.8));
    });
  }
  ctx.beginPath();
  ctx.arc(0, -36, 14.8, -Math.PI * 0.42, Math.PI * 0.42);
  ctx.arc(-3.4, -36, 14.6, Math.PI * 0.4, -Math.PI * 0.4, true);
  ctx.closePath();
  ctx.fill();
  // Crown point
  ctx.beginPath();
  ctx.moveTo(0, -57);
  ctx.quadraticCurveTo(0.7, -52.6, 3, -51.4);
  ctx.quadraticCurveTo(0.7, -50.6, 0, -47.6);
  ctx.quadraticCurveTo(-0.7, -50.6, -3, -51.4);
  ctx.quadraticCurveTo(-0.7, -52.6, 0, -57);
  ctx.fill();

  for (const side of [1, -1]) {
    ctx.save();
    ctx.scale(side, 1);
    // Sweeping top rail, from the halo out to the corner post
    stroke(ctx, 2, () => {
      ctx.moveTo(10.5, -29.5);
      ctx.bezierCurveTo(15, -36, 20, -25, 27.5, -28.5);
    });
    // Corner post, finial and rolled arm
    stroke(ctx, 2.3, () => {
      ctx.moveTo(27, -12);
      ctx.bezierCurveTo(30.5, -18, 25.5, -23, 27.8, -30);
    });
    dot(ctx, 27.9, -31.6, 1.9);
    ctx.beginPath();
    ctx.moveTo(26.6, -33);
    ctx.lineTo(27.9, -37.5);
    ctx.lineTo(29.2, -33);
    ctx.fill();
    stroke(ctx, 1.4, () => curl(ctx, 31.2, -18.6, 3.4, Math.PI * 0.75, 1.3));
    // Filigree
    stroke(ctx, 1.2, () => curl(ctx, 20.6, -21.2, 4.4, Math.PI * 0.5, 1.45));
    stroke(ctx, 1.2, () => curl(ctx, 13, -23, 4.2, -Math.PI * 0.5, -1.4));
    stroke(ctx, 1.1, () => {
      ctx.moveTo(20.6, -16.8);
      ctx.quadraticCurveTo(13, -15, 6, -23.6);
    });
    stroke(ctx, 1, () => {
      ctx.moveTo(4, -15);
      ctx.lineTo(4, -24.4);
    });
    // Curved leg on a rolled foot
    stroke(ctx, 2.6, () => {
      ctx.moveTo(23.5, -10);
      ctx.bezierCurveTo(31, -8, 21.5, -4.5, 26, -0.9);
    });
    stroke(ctx, 1.3, () => curl(ctx, 27.4, -2.4, 2.2, Math.PI * 0.6, -1.1));
    stroke(ctx, 1.1, () => curl(ctx, 17.6, -7, 2.5, -Math.PI * 0.4, 1.2));
    stroke(ctx, 1.1, () => {
      ctx.moveTo(16, -9);
      ctx.quadraticCurveTo(8, -3.4, 0, -6.6);
    });
    ctx.restore();
  }
  stroke(ctx, 1.4, () => {
    ctx.moveTo(-27, -15.6);
    ctx.lineTo(27, -15.6);
  });
  ctx.beginPath();
  ctx.roundRect(-29.5, -12, 59, 3, 1.5);
  ctx.fill();
}

function velvet(ctx: Ctx, tone: Tone): void {
  const g = ctx.createLinearGradient(0, -16, 0, -11.4);
  g.addColorStop(0, tone.velvetLit);
  g.addColorStop(1, tone.velvet);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-24, -11.8);
  ctx.quadraticCurveTo(-26.4, -15.6, -21, -15.8);
  for (let x = -14; x <= 21; x += 7) ctx.quadraticCurveTo(x - 3.5, -17, x, -15.8);
  ctx.quadraticCurveTo(26.4, -15.6, 24, -11.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = tone.velvet;
  for (let x = -14; x <= 14; x += 7) dot(ctx, x, -14.6, 0.75);
  // Gold piping and tassels
  ctx.strokeStyle = '#E3B765';
  stroke(ctx, 0.9, () => {
    ctx.moveTo(-24, -11.9);
    ctx.lineTo(24, -11.9);
  });
  ctx.fillStyle = '#E3B765';
  for (const x of [-22.5, 22.5]) {
    dot(ctx, x, -10.8, 1.1);
    ctx.beginPath();
    ctx.moveTo(x - 0.7, -10.4);
    ctx.lineTo(x + 0.7, -10.4);
    ctx.lineTo(x + 1.5, -6.4);
    ctx.lineTo(x - 1.5, -6.4);
    ctx.fill();
  }
}

function lampIron(ctx: Ctx): void {
  // Stepped plinth
  ctx.beginPath();
  ctx.roundRect(-9.5, -2.8, 19, 2.8, 0.8);
  ctx.roundRect(-7, -5.2, 14, 2.6, 0.8);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-5.4, -5);
  ctx.quadraticCurveTo(-1.6, -8, -1.5, -15);
  ctx.lineTo(1.5, -15);
  ctx.quadraticCurveTo(1.6, -8, 5.4, -5);
  ctx.fill();
  // Post with collars
  stroke(ctx, 2.5, () => {
    ctx.moveTo(0, -12);
    ctx.lineTo(0, -62);
    ctx.bezierCurveTo(0, -84, 20.5, -86, FLAME.x, -72);
  });
  for (const y of [-16, -36, -39, -60]) {
    ctx.beginPath();
    ctx.roundRect(-3, y - 1, 6, 2, 1);
    ctx.fill();
  }
  // Scrollwork at the foot and inside the crook
  for (const side of [1, -1]) {
    ctx.save();
    ctx.scale(side, 1);
    stroke(ctx, 1.3, () => curl(ctx, 5, -19, 3.6, Math.PI * 0.95, 1.35));
    stroke(ctx, 1.1, () => {
      ctx.moveTo(1.2, -29);
      ctx.quadraticCurveTo(3, -24, 7.6, -21.4);
    });
    ctx.restore();
  }
  stroke(ctx, 1.4, () => curl(ctx, 8.4, -69, 5.4, Math.PI * 0.9, 1.5));
  stroke(ctx, 1.2, () => curl(ctx, -4.4, -65, 3.4, Math.PI * 0.05, -1.35));
  stroke(ctx, 1.2, () => {
    ctx.moveTo(0.4, -52);
    ctx.quadraticCurveTo(4, -58, 6, -64.5);
  });
  dot(ctx, 4.6, -80.2, 1.5);

  // Hanging lantern: chain, onion dome, bulging cage, drop
  ctx.save();
  ctx.translate(FLAME.x, 0);
  stroke(ctx, 1.1, () => {
    ctx.moveTo(0, -72);
    ctx.lineTo(0, -67);
  });
  ctx.beginPath();
  ctx.moveTo(0, -69.5);
  ctx.quadraticCurveTo(1, -65.6, 5.4, -64.2);
  ctx.quadraticCurveTo(8.6, -63, 8, -60.6);
  ctx.lineTo(-8, -60.6);
  ctx.quadraticCurveTo(-8.6, -63, -5.4, -64.2);
  ctx.quadraticCurveTo(-1, -65.6, 0, -69.5);
  ctx.fill();
  for (const k of [-1, -0.36, 0.36, 1]) {
    stroke(ctx, Math.abs(k) === 1 ? 1.4 : 0.8, () => {
      ctx.moveTo(k * 6.4, -61);
      ctx.quadraticCurveTo(k * 10.4, -55, k * 4.6, -48.4);
    });
  }
  ctx.beginPath();
  ctx.roundRect(-5.6, -49, 11.2, 2, 1);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-3, -47);
  ctx.quadraticCurveTo(-0.6, -45.6, 0, -41.6);
  ctx.quadraticCurveTo(0.6, -45.6, 3, -47);
  ctx.fill();
  ctx.restore();
}

/** Curled ferns with glowing buds, so the ironwork looks grown into the ruins */
function ferns(ctx: Ctx, spots: Array<[number, number, number]>, tone: Tone): void {
  ctx.lineCap = 'round';
  for (const [x, h, lean] of spots) {
    ctx.strokeStyle = '#2A2038';
    const tipX = x + lean * h * 0.5;
    stroke(ctx, 1.3, () => {
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x, -h * 0.7, tipX, -h);
    });
    stroke(ctx, 1.1, () => curl(ctx, tipX + lean * 1.8, -h + 0.4, 2, lean > 0 ? Math.PI : 0, lean * 1.2));
    ctx.fillStyle = `rgba(${tone.light}, 0.3)`;
    dot(ctx, tipX + lean * 1.8, -h + 0.4, 2.6);
    ctx.fillStyle = tone.bright;
    dot(ctx, tipX + lean * 1.8, -h + 0.4, 0.8);
  }
}

interface Sprite {
  canvas: HTMLCanvasElement;
  left: number;
  top: number;
  w: number;
  h: number;
}

/** Fills a silhouette with dark iron, then catches the light along the edges that face it. */
function forge(
  box: { left: number; top: number; w: number; h: number },
  tone: Tone,
  lightDir: [number, number],
  shape: (ctx: Ctx) => void,
  extra?: (ctx: Ctx) => void
): Sprite {
  const layer = () => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(box.w * SCALE);
    canvas.height = Math.ceil(box.h * SCALE);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(SCALE, SCALE);
    ctx.translate(-box.left, -box.top);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    return { canvas, ctx };
  };
  const body = layer();
  body.ctx.fillStyle = body.ctx.strokeStyle = '#000';
  shape(body.ctx);
  const flat = (ctx: Ctx, img: HTMLCanvasElement, dx = 0, dy = 0) =>
    ctx.drawImage(img, box.left + dx, box.top + dy, box.w, box.h);

  const rim = layer();
  flat(rim.ctx, body.canvas);
  rim.ctx.globalCompositeOperation = 'source-in';
  rim.ctx.fillStyle = `rgb(${tone.light})`;
  rim.ctx.fillRect(box.left, box.top, box.w, box.h);
  rim.ctx.globalCompositeOperation = 'destination-out';
  flat(rim.ctx, body.canvas, -lightDir[0] * 0.62, -lightDir[1] * 0.62);

  body.ctx.globalCompositeOperation = 'source-in';
  const iron = body.ctx.createLinearGradient(0, box.top, 0, 0);
  iron.addColorStop(0, tone.ironTop);
  iron.addColorStop(1, tone.ironLow);
  body.ctx.fillStyle = iron;
  body.ctx.fillRect(box.left, box.top, box.w, box.h);

  const out = layer();
  flat(out.ctx, body.canvas);
  out.ctx.globalAlpha = 0.85;
  flat(out.ctx, rim.canvas);
  out.ctx.globalAlpha = 1;
  extra?.(out.ctx);
  return { canvas: out.canvas, ...box };
}

const sprites = new Map<string, Sprite>();
function sprite(key: string, make: () => Sprite): Sprite {
  let s = sprites.get(key);
  if (!s) sprites.set(key, (s = make()));
  return s;
}

function glowSprite(light: string): Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, `rgba(${light}, 0.95)`);
  g.addColorStop(0.18, `rgba(${light}, 0.42)`);
  g.addColorStop(0.5, `rgba(${light}, 0.13)`);
  g.addColorStop(1, `rgba(${light}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return { canvas, left: -0.5, top: -0.5, w: 1, h: 1 };
}

const fitted = new Map<string, { scale: number; canvas: HTMLCanvasElement }>();

/** Shrinks the artwork to the exact screen size once, so each frame is a plain copy. */
function stamp(ctx: Ctx, key: string, s: Sprite): void {
  const m = ctx.getTransform();
  const scale = Math.abs(m.a);
  let fit = fitted.get(key);
  if (!fit || Math.abs(fit.scale - scale) > 0.001) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(s.w * scale);
    canvas.height = Math.ceil(s.h * scale);
    const c = canvas.getContext('2d')!;
    c.imageSmoothingEnabled = ctx.imageSmoothingEnabled;
    c.imageSmoothingQuality = ctx.imageSmoothingQuality;
    c.drawImage(s.canvas, 0, 0, s.w * scale, s.h * scale);
    fitted.set(key, (fit = { scale, canvas }));
  }
  ctx.save();
  // Land on whole screen pixels so nothing is resampled
  const flip = Math.sign(m.a);
  ctx.setTransform(flip, 0, 0, 1, Math.round(m.e + s.left * m.a), Math.round(m.f + s.top * m.d));
  ctx.drawImage(fit.canvas, 0, 0);
  ctx.restore();
}

export function drawRestSpot(
  ctx: Ctx,
  spot: Bench,
  reality: Reality,
  time: number,
  lit: boolean,
  /** 0 to 1 while the traveler settles on the bench: the light swells to greet them */
  resting: number,
  /** 0 on Low graphics: the shapes stay, the wide glow and the motes go */
  effects: number
): void {
  const tone = TONES[reality];
  const dir = Math.sign(spot.x - spot.lanternX) || 1;
  const bench = sprite(`bench-${reality}`, () =>
    forge({ left: -38, top: -60, w: 76, h: 62 }, tone, [-0.75, -0.66], benchIron, (c) => {
      velvet(c, tone);
      ferns(c, [[33, 9, 1], [30.5, 5, -1]], tone);
    })
  );
  const lamp = sprite(`lamp-${reality}`, () =>
    forge({ left: -16, top: -88, w: 48, h: 90 }, tone, [0.8, -0.6], lampIron, (c) =>
      ferns(c, [[-9, 12, -1], [-11.5, 6.5, -1], [10, 8, 1]], tone)
    )
  );
  const glow = sprite(`glow-${reality}`, () => glowSprite(tone.light));
  const flicker = 1 + Math.sin(time * 7.3) * 0.035 + Math.sin(time * 12.7) * 0.025;
  const power = (lit ? 1 : 0.22) * flicker * (1 + resting * 0.35);

  const shine = (x: number, y: number, w: number, h: number, alpha: number) => {
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(glow.canvas, x - w / 2, y - h / 2, w, h);
  };

  ctx.save();
  ctx.translate(spot.lanternX, spot.floorY);
  // Everything leans toward the bench, so a bench on the left mirrors the whole set
  ctx.scale(dir, 1);
  const benchX = Math.abs(spot.x - spot.lanternX);

  // Light on the air and the floor, behind the iron
  if (effects > 0) {
    ctx.globalCompositeOperation = 'lighter';
    shine(FLAME.x, FLAME.y, 190, 170, 0.5 * power);
    shine(FLAME.x + 14, -1, 150, 13, 0.55 * power);
    shine(benchX, -36, 58, 58, (0.16 + resting * 0.4) * power);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 0.34;
  ctx.fillStyle = '#0B0714';
  for (const [x, rx] of [[0, 11], [benchX, 31]]) {
    ctx.beginPath();
    ctx.ellipse(x, 0, rx, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(benchX, 0);
  stamp(ctx, `bench-${reality}`, bench);
  ctx.restore();
  stamp(ctx, `lamp-${reality}`, lamp);

  // Flame inside the cage
  const fh = (lit ? 7.6 : 3.4) * (flicker + Math.sin(time * 9.1) * 0.05);
  const sway = Math.sin(time * 3.1) * 0.7;
  ctx.globalAlpha = lit ? 0.96 : 0.55;
  ctx.fillStyle = `rgb(${tone.light})`;
  ctx.beginPath();
  ctx.moveTo(FLAME.x + sway, FLAME.y - fh * 0.7);
  ctx.quadraticCurveTo(FLAME.x + 4, FLAME.y + 1, FLAME.x, FLAME.y + 4.6);
  ctx.quadraticCurveTo(FLAME.x - 4, FLAME.y + 1, FLAME.x + sway, FLAME.y - fh * 0.7);
  ctx.fill();
  if (lit) {
    ctx.fillStyle = tone.bright;
    ctx.beginPath();
    ctx.ellipse(FLAME.x + sway * 0.3, FLAME.y + 1.6, 1.5, 2.9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bloom over the glass, then motes that rise and wander like fireflies
  ctx.globalCompositeOperation = 'lighter';
  shine(FLAME.x, FLAME.y, 34, 34, 0.75 * power);
  const motes = Math.round((lit ? 7 + resting * 5 : 2) * Math.min(1, effects * 1.4));
  for (let i = 0; i < motes; i++) {
    const life = (time * (0.09 + (i % 3) * 0.022) + i * 0.381) % 1;
    const x = -8 + ((i * 47) % 92) + Math.sin(time * 0.9 + i * 2.1) * 6;
    const y = -4 - life * 82;
    const size = 5 + (i % 3) * 2;
    shine(x, y, size, size, Math.sin(life * Math.PI) * 0.95);
  }
  ctx.restore();
}

/** "Up: sit", written on the stone under the bench so it never covers anyone */
export function drawSitPrompt(
  ctx: CanvasRenderingContext2D,
  bench: { x: number; floorY: number },
  alpha: number,
  cssPerUnit: number,
  word = 'Sit'
): void {
  if (alpha <= 0.02) return;
  const px = 1 / cssPerUnit;
  const h = 24 * px;
  const w = (word.length > 3 ? 70 : 64) * px;
  const y = bench.floorY + 7;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(10, 14, 30, 0.9)';
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.6)';
  ctx.lineWidth = 1.2 * px;
  ctx.beginPath();
  ctx.roundRect(bench.x - w / 2, y, w, h, h / 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.moveTo(bench.x - 16 * px, y + 7 * px);
  ctx.lineTo(bench.x - 10 * px, y + 16 * px);
  ctx.lineTo(bench.x - 22 * px, y + 16 * px);
  ctx.closePath();
  ctx.fill();
  ctx.font = `700 ${14 * px}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFF3D6';
  ctx.fillText(word, bench.x - 3 * px, y + h / 2 + 0.5 * px);
  ctx.restore();
}
