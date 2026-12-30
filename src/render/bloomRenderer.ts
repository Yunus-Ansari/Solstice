import { BLOOM_SPRING_TIME, TILE_SIZE } from '../engine/constants';

/**
 * One plant, seen from both sides of the shift. In one light it is a tangle of thorns that
 * hurts; in the other the same roots open into a flower that throws the pilgrim into the air.
 *
 *  - fire plant (SOLAR_SPIKE):   burning thorns in the Sun, a night flower in the Moon
 *  - frost plant (ECLIPSE_SPIKE): blood-red ice thorns in the Moon, a sun flower in the Sun
 *
 * Thorns are always thin, tall and sharp; flowers are always low, wide and round, so the two
 * can be told apart by shape alone.
 */

type Ctx = CanvasRenderingContext2D;
const T = TILE_SIZE;

const rand = (a: number, k: number): number => {
  const v = Math.sin(a * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const THORNS = {
  solar: { root: '#1E0E12', stalk: '#3A1518', edge: '#FF6A2E', tip: '#FFE9B0', glow: '255,104,40' },
  eclipse: { root: '#0D0A24', stalk: '#2A1140', edge: '#FF3D6E', tip: '#FFD9E4', glow: '255,60,110' },
};

const FLOWERS = {
  /** In the Moon: pale moonlit petals around a gold heart */
  night: { leaf: '#173A5C', leafLit: '#3F86A8', back: '#5B52B8', deep: '#6A5FD0', petal: '#E9E4FF', heart: '#FFE08A', glow: '255,214,120', spore: '#FFE9A8' },
  /** In the Sun: ivory and gold petals around a turquoise heart */
  sun: { leaf: '#4A4A26', leafLit: '#94904A', back: '#C27A22', deep: '#E59A2C', petal: '#FFF4CF', heart: '#5FF3E4', glow: '90,240,226', spore: '#C9FFF6' },
};

const glows = new Map<string, HTMLCanvasElement>();

/** A soft round light, drawn once per colour and then only stamped */
function glow(g: Ctx, rgb: string, x: number, y: number, w: number, h: number, alpha: number): void {
  let c = glows.get(rgb);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 64;
    const p = c.getContext('2d')!;
    const light = p.createRadialGradient(32, 32, 0, 32, 32, 32);
    light.addColorStop(0, `rgba(${rgb},1)`);
    light.addColorStop(0.35, `rgba(${rgb},0.5)`);
    light.addColorStop(0.7, `rgba(${rgb},0.13)`);
    light.addColorStop(1, `rgba(${rgb},0)`);
    p.fillStyle = light;
    p.fillRect(0, 0, 64, 64);
    glows.set(rgb, c);
  }
  const before = g.globalAlpha;
  g.globalAlpha = alpha;
  g.drawImage(c, x - w, y - h, w * 2, h * 2);
  g.globalAlpha = before;
}

/** One thorn from its foot at x, leaning over to its tip */
function thorn(g: Ctx, x: number, h: number, lean: number, w: number, look: (typeof THORNS)['solar'], heat: number): void {
  const tipX = x + lean;
  const midX = x + lean * 0.15;
  // Dark at the foot, glowing hotter towards the point
  const body = g.createLinearGradient(x, 0, tipX, -h);
  body.addColorStop(0, look.root);
  body.addColorStop(0.4, look.stalk);
  body.addColorStop(0.78, look.edge);
  body.addColorStop(1, look.tip);
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(x - w, 0);
  g.quadraticCurveTo(midX - w * 0.6, -h * 0.5, tipX, -h);
  g.quadraticCurveTo(midX + w * 0.8, -h * 0.45, x + w, 0);
  g.closePath();
  g.fill();
  // A barb halfway up, and a thin bright line along the outside of the curve
  const side = lean < 0 ? 1 : -1;
  const bx = x + lean * 0.32;
  g.beginPath();
  g.moveTo(bx, -h * 0.36);
  g.lineTo(bx + side * (w + 2.6), -h * 0.56);
  g.lineTo(bx, -h * 0.54);
  g.closePath();
  g.fill();
  g.strokeStyle = look.edge;
  g.lineWidth = 1;
  g.globalAlpha = heat;
  g.beginPath();
  g.moveTo(x + side * w * 0.8, -1);
  g.quadraticCurveTo(midX + side * w * 0.7, -h * 0.48, tipX, -h);
  g.stroke();
  g.globalAlpha = 1;
}

export function drawThorns(ctx: Ctx, tx: number, ty: number, kind: 'solar' | 'eclipse', time: number, isThumb: boolean): void {
  const look = THORNS[kind];
  const seed = tx / T + (ty / T) * 7.3;
  const heat = isThumb ? 1 : 0.86 + Math.sin(time * 5 + seed * 2.1) * 0.14;
  ctx.save();
  ctx.translate(tx, ty + T);

  if (!isThumb) glow(ctx, look.glow, T / 2, -8, 30, 24, 0.5 * heat);

  ctx.lineCap = 'round';
  // Tall ones behind, short ones in front leaning out
  thorn(ctx, 10, 23 + rand(seed, 1) * 5, -4 - rand(seed, 2) * 3, 3.6, look, heat);
  thorn(ctx, 21, 25 + rand(seed, 3) * 5, 2 + rand(seed, 4) * 4, 3.6, look, heat);
  thorn(ctx, 4.5, 12 + rand(seed, 5) * 4, -2 - rand(seed, 6) * 2, 2.6, look, heat);
  thorn(ctx, 27.5, 12 + rand(seed, 7) * 4, 2 + rand(seed, 8) * 2, 2.6, look, heat);
  thorn(ctx, 15.5, 14 + rand(seed, 9) * 4, (rand(seed, 10) - 0.5) * 5, 2.8, look, heat);

  // Roots knotted along the ground, so a row of them grows together
  ctx.fillStyle = look.root;
  ctx.beginPath();
  ctx.moveTo(-0.5, 0.5);
  ctx.lineTo(-0.5, -2.5);
  ctx.quadraticCurveTo(6, -6 - rand(seed, 11) * 2, 12, -3);
  ctx.quadraticCurveTo(18, -6.5, 24, -3.4);
  ctx.quadraticCurveTo(28, -5.5, T + 0.5, -2.5);
  ctx.lineTo(T + 0.5, 0.5);
  ctx.closePath();
  ctx.fill();

  // A few embers (or flakes of ice) leaving the tips
  if (!isThumb) {
    ctx.fillStyle = look.tip;
    for (let i = 0; i < 2; i++) {
      const p = (time * 0.55 + rand(seed, 20 + i)) % 1;
      ctx.globalAlpha = (1 - p) * 0.7;
      const s = 1.8 - p;
      ctx.fillRect(7 + rand(seed, 30 + i) * 18 + Math.sin(p * 6 + seed) * 2.5, -18 - p * 16, s, s);
    }
  }
  ctx.restore();
}

function petal(g: Ctx, angle: number, len: number, wide: number): void {
  g.rotate(angle);
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(-wide, -len * 0.3, -wide * 0.95, -len * 0.8, 0, -len);
  g.bezierCurveTo(wide * 0.95, -len * 0.8, wide, -len * 0.3, 0, 0);
  g.closePath();
  g.fill();
  g.rotate(-angle);
}

/**
 * @param sinceBounce seconds since this flower threw somebody, or a large number
 */
export function drawBloom(
  ctx: Ctx,
  tx: number,
  ty: number,
  kind: 'night' | 'sun',
  time: number,
  isThumb: boolean,
  sinceBounce = 99
): void {
  const look = FLOWERS[kind];
  const seed = tx / T + (ty / T) * 7.3;
  // 1 = pressed flat, below 0 = sprung up past its rest shape
  const spring = sinceBounce < BLOOM_SPRING_TIME ? Math.exp(-4.6 * sinceBounce) * Math.cos(sinceBounce * 19) : 0;
  const flash = sinceBounce < 0.5 ? 1 - sinceBounce / 0.5 : 0;
  const breath = isThumb ? 0 : Math.sin(time * 2.1 + seed * 1.7);
  const size = 0.96 + rand(seed, 1) * 0.1;
  const open = 1 + breath * 0.035 + Math.max(0, spring) * 0.22 - Math.max(0, -spring) * 0.3;

  ctx.save();
  ctx.translate(tx + T / 2, ty + T);

  if (!isThumb) glow(ctx, look.glow, 0, -14, 34 + flash * 26, 28 + flash * 24, 0.42 + breath * 0.06 + flash * 0.5);

  // Leaves stay on the ground while the flower moves
  for (const side of [-1, 1]) {
    ctx.fillStyle = look.leaf;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(side * 9, -8, side * 17, -3.5);
    ctx.quadraticCurveTo(side * 10, 0.5, 0, 0);
    ctx.fill();
    ctx.strokeStyle = look.leafLit;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(side * 3, -2.6);
    ctx.quadraticCurveTo(side * 10, -7, side * 16.5, -3.8);
    ctx.stroke();
  }

  ctx.rotate(isThumb ? 0 : Math.sin(time * 1.3 + seed) * 0.03);
  ctx.scale(size * (1 + spring * 0.26), size * (1 - spring * 0.5));
  ctx.translate(0, -4);

  // Back petals
  ctx.fillStyle = look.back;
  for (const a of [-0.95, -0.34, 0.34, 0.95]) petal(ctx, a * open, 18, 5.6);

  // The heart glows between the two rows
  if (!isThumb) glow(ctx, look.glow, 0, -11, 15, 13, 0.85);
  ctx.fillStyle = look.heart;
  ctx.beginPath();
  ctx.ellipse(0, -10, 5.2, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = look.heart;
  ctx.lineWidth = 1.1;
  for (const s of [-1, 0, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 1.5, -11);
    ctx.quadraticCurveTo(s * 3, -16, s * 4.8, -18.5 + Math.abs(s) * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 4.8, -18.8 + Math.abs(s) * 1.5, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Front petals, lit at the tips
  const lit = ctx.createRadialGradient(0, 0, 3, 0, 0, 19);
  lit.addColorStop(0, look.deep);
  lit.addColorStop(0.75, look.petal);
  lit.addColorStop(1, '#FFFFFF');
  ctx.fillStyle = lit;
  for (const a of [-1.36, 1.36]) petal(ctx, a * open, 18.5, 4.6);
  for (const a of [-0.8, 0.8]) petal(ctx, a * open, 15, 5);
  petal(ctx, 0, 9.5, 5.6);
  ctx.restore();

  // Spores rising: "this one lifts you"
  if (!isThumb) {
    ctx.save();
    ctx.fillStyle = look.spore;
    for (let i = 0; i < 3; i++) {
      const p = (time * 0.38 + rand(seed, 40 + i)) % 1;
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.85;
      ctx.beginPath();
      ctx.arc(
        tx + T / 2 + (rand(seed, 50 + i) - 0.5) * 18 + Math.sin(p * 5 + i * 2 + seed) * 4,
        ty + T - 18 - p * 34,
        1.7 - p * 0.7,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.restore();
  }
}
