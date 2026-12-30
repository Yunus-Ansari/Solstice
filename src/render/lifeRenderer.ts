import { TILE_SIZE } from '../engine/constants';
import type { LevelData, Reality } from '../engine/types';
import type { GroundStyle, GroundTone } from './groundRenderer';
import type { Passer } from './propsRenderer';

/**
 * Small life in the rooms of Explore: grass that bends as you brush through it, and little birds
 * that fly off when you come close. On the other side of the world the same birds are moths of
 * light. None of it touches the rules of the game.
 */

type Ctx = CanvasRenderingContext2D;
const T = TILE_SIZE;

interface Tuft {
  x: number;
  y: number;
  size: number;
  seed: number;
  bend: number;
  speed: number;
}
interface Bird {
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  seed: number;
  away: boolean;
}
interface Life {
  tufts: Tuft[];
  birds: Bird[];
}

const hash = (a: number, b: number, k: number): number => {
  const v = Math.sin(a * 127.1 + b * 311.7 + k * 53.3) * 43758.5453;
  return v - Math.floor(v);
};

let life: Life | null = null;
let lifeOf: LevelData | null = null;
let last = 0;

function settle(level: LevelData, style: GroundStyle): Life {
  const tufts: Tuft[] = [];
  const birds: Bird[] = [];
  const dense = style === 'rock' ? 0.34 : style === 'ruin' ? 0.24 : 0.1;
  let sinceBird = 9;
  for (let r = 2; r < level.rows; r++) {
    for (let c = 1; c < level.cols - 1; c++) {
      sinceBird++;
      if (level.tiles[r][c] !== 'UNIVERSAL_SOLID' || level.tiles[r - 1][c] !== 'EMPTY') continue;
      const patch = hash(Math.floor(c / 3), r, 1);
      if (patch < dense * 1.6) {
        for (let i = 0; i < 2; i++) {
          if (hash(c * 2 + i, r, 2) > 0.72) continue;
          tufts.push({
            x: (c + 0.2 + i * 0.5 + hash(c, r, 3 + i) * 0.2) * T,
            y: r * T,
            size: 9 + hash(c, r, 5 + i) * 10,
            seed: hash(c, r, 7 + i),
            bend: 0,
            speed: 0,
          });
        }
      }
      if (sinceBird > 13 && level.tiles[r - 2]?.[c] === 'EMPTY' && hash(c, r, 11) < 0.09) {
        const n = 1 + Math.floor(hash(c, r, 12) * 3);
        for (let i = 0; i < n; i++) {
          const x = (c + 0.5 + (i - (n - 1) / 2) * 0.55) * T;
          birds.push({ x, y: r * T, homeX: x, homeY: r * T, vx: 0, vy: 0, seed: hash(c + i, r, 13), away: false });
        }
        sinceBird = 0;
      }
    }
  }
  return { tufts, birds };
}

function drawBird(g: Ctx, b: Bird, time: number, tone: GroundTone): void {
  const t = time + b.seed * 20;
  g.save();
  g.translate(b.x, b.y);
  const face = b.away ? Math.sign(b.vx) || 1 : Math.sin(t * 0.37) > 0 ? 1 : -1;
  g.scale(face, 1);
  g.fillStyle = tone.deep;
  if (b.away) {
    const flap = Math.sin(t * 26);
    g.rotate(-0.25);
    g.beginPath();
    g.ellipse(0, 0, 5.2, 2.5, 0, 0, Math.PI * 2);
    g.ellipse(4.6, -1.4, 2.1, 1.9, 0, 0, Math.PI * 2);
    g.moveTo(-4, 0);
    g.lineTo(-10, 1.5);
    g.lineTo(-9, -1.2);
    g.fill();
    g.beginPath();
    g.moveTo(2.4, -1);
    g.quadraticCurveTo(-1, -9 * flap - 2, -6.5, -10 * flap);
    g.quadraticCurveTo(-4, -2, -2.6, 0.4);
    g.fill();
  } else {
    // Now and then it pecks, or gives a small hop
    const act = (t * 0.31) % 1;
    const peck = act > 0.84 ? Math.abs(Math.sin((act - 0.84) * 60)) * 0.9 : 0;
    const hop = act > 0.42 && act < 0.47 ? Math.sin(((act - 0.42) / 0.05) * Math.PI) * 4 : 0;
    g.translate(0, -hop);
    g.strokeStyle = tone.deep;
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(-0.6, -2.4);
    g.lineTo(-0.6, 0);
    g.moveTo(1, -2.4);
    g.lineTo(1.2, 0);
    g.stroke();
    g.rotate(peck * 0.5);
    g.beginPath();
    g.ellipse(0, -4.6, 4.6, 2.9, -0.35, 0, Math.PI * 2);
    g.ellipse(3.4, -7.6, 2.1, 2, 0, 0, Math.PI * 2);
    g.moveTo(-3, -4.6);
    g.lineTo(-9, -1.8);
    g.lineTo(-7.6, -4.6);
    g.fill();
    g.fillStyle = tone.lip;
    g.beginPath();
    g.moveTo(5.1, -8.2);
    g.lineTo(7.4, -7.2);
    g.lineTo(5, -6.8);
    g.fill();
    g.beginPath();
    g.ellipse(0.8, -3.4, 2.4, 1.5, -0.3, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawMoth(g: Ctx, b: Bird, time: number, tone: GroundTone): void {
  const t = time + b.seed * 20;
  const open = b.away ? 0.55 + Math.sin(t * 22) * 0.45 : 0.5 + Math.sin(t * 1.3) * 0.34;
  g.save();
  g.translate(b.x, b.away ? b.y : b.y - 5);
  g.fillStyle = tone.growthLit;
  g.globalAlpha = 0.16 + open * 0.08;
  g.beginPath();
  g.arc(0, 0, 13, 0, Math.PI * 2);
  g.fill();
  g.rotate((b.seed - 0.5) * 0.7);
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s * (0.18 + open * 0.82), 1);
    // Long upper wing with a pointed tip, short lower one
    g.globalAlpha = 0.9;
    g.beginPath();
    g.moveTo(0, -0.6);
    g.bezierCurveTo(1.5, -5.4, 6, -8.8, 10.6, -8.4);
    g.bezierCurveTo(9.6, -4.4, 6, -0.4, 0, 0.6);
    g.fill();
    g.globalAlpha = 0.6;
    g.beginPath();
    g.moveTo(0, 0.2);
    g.bezierCurveTo(3.4, 0, 6.4, 1.6, 6.2, 4.6);
    g.bezierCurveTo(5, 5.4, 4, 7.4, 3.4, 8.2);
    g.bezierCurveTo(1.6, 6, 0.4, 3.6, 0, 0.2);
    g.fill();
    g.restore();
  }
  g.globalAlpha = 1;
  g.fillStyle = tone.light;
  g.beginPath();
  g.ellipse(0, 0, 0.9, 2.8, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

export function drawLife(
  ctx: Ctx,
  level: LevelData,
  style: GroundStyle,
  tone: GroundTone,
  reality: Reality,
  time: number,
  view: { x: number; y: number; w: number; h: number },
  people: Passer[]
): void {
  if (!life || lifeOf !== level || time < last || time - last > 1.5) {
    life = settle(level, style);
    lifeOf = level;
    last = time;
  }
  const dt = Math.min(0.04, time - last);
  last = time;
  const seen = (x: number, y: number, m: number) =>
    x > view.x - m && x < view.x + view.w + m && y > view.y - m && y < view.y + view.h + m;

  // Grass, all blades of one color in one go
  const blades: Tuft[] = [];
  for (const t of life.tufts) {
    if (!seen(t.x, t.y, 30)) continue;
    for (const p of people) {
      const dx = t.x - (p.x + p.w / 2);
      if (Math.abs(dx) < 17 && Math.abs(p.y + p.h - t.y) < 16) t.speed += (p.vx * 0.16 + Math.sign(dx || 1) * 7) * dt;
    }
    t.speed += (-t.bend * 95 - t.speed * 5.5) * dt;
    t.bend = Math.max(-1.25, Math.min(1.25, t.bend + t.speed * dt));
    blades.push(t);
  }
  for (const lit of [false, true]) {
    ctx.fillStyle = lit ? tone.growthLit : tone.growth;
    ctx.beginPath();
    for (const t of blades) {
      const wind = Math.sin(time * 1.5 + t.x * 0.021) * 0.13 + Math.sin(time * 3.1 + t.x * 0.05) * 0.05;
      for (let i = lit ? 1 : 0; i < 5; i += 2) {
        const lean = (i - 2) * 0.24 + (t.seed - 0.5) * 0.3 + wind + t.bend;
        const tall = t.size * (1 - Math.abs(i - 2) * 0.15) * (1 - Math.abs(t.bend) * 0.22);
        const bx = t.x + (i - 2) * 1.6;
        const tipX = bx + Math.sin(lean) * tall;
        const tipY = t.y - Math.cos(lean) * tall;
        const midX = bx + Math.sin(lean * 0.4) * tall * 0.55;
        const midY = t.y - tall * 0.55;
        ctx.moveTo(bx - 1, t.y + 1);
        ctx.quadraticCurveTo(midX - 0.9, midY, tipX, tipY);
        ctx.quadraticCurveTo(midX + 0.9, midY, bx + 1, t.y + 1);
      }
    }
    ctx.fill();
  }

  for (const b of life.birds) {
    if (!b.away) {
      if (!seen(b.x, b.y, 60)) continue;
      for (const p of people) {
        const dx = b.x - (p.x + p.w / 2);
        const dy = b.y - (p.y + p.h);
        // Quick feet scare them from further away
        if (Math.hypot(dx, dy) < 62 + Math.abs(p.vx) * 0.22) {
          b.away = true;
          b.vx = (Math.sign(dx) || 1) * (80 + b.seed * 90);
          b.vy = -120 - b.seed * 60;
        }
      }
    } else {
      b.vy += (-90 - b.vy) * dt * 0.8;
      b.x += b.vx * dt;
      b.y += (b.vy + Math.sin((time + b.seed) * 9) * 26) * dt;
      if (!seen(b.x, b.y, 80)) continue;
    }
    if (reality === 'solar') drawBird(ctx, b, time, tone);
    else drawMoth(ctx, b, time, tone);
  }
}
