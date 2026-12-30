import { CRUMBLE_DELAY, CRUMBLE_RESPAWN, TILE_SIZE } from '../engine/constants';
import type { CrumbleBlockState, LevelData, Reality } from '../engine/types';

/**
 * The crumbling platform: a slab of old stone, cracked right through, with light behind the
 * cracks. Step on it and the cracks spread and brighten; then it breaks and falls away. Before it
 * is whole again its outline glows, so nobody jumps for a platform that isn't there yet.
 */

type Ctx = CanvasRenderingContext2D;
const T = TILE_SIZE;

const LOOK = {
  solar: { top: '#9A6E58', body: '#3E2430', deep: '#1C1118', lit: '#FFDCA4', glow: '255,170,70' },
  eclipse: { top: '#5D72B4', body: '#18224E', deep: '#070A20', lit: '#D3E4FF', glow: '80,236,228' },
};
/** How long the pieces are seen falling, and how long the slab takes to come back */
const FALL_TIME = 0.75;
const RETURN_TIME = 0.4;

const rand = (a: number, k: number): number => {
  const v = Math.sin(a * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function slabShape(g: Ctx, seed: number, left: boolean, right: boolean): void {
  g.beginPath();
  g.moveTo(left ? 1 : -0.3, 1);
  g.quadraticCurveTo(left ? 1.5 : -0.3, 0, left ? 4 : -0.3, 0);
  g.lineTo(right ? 28 : T + 0.3, 0);
  g.quadraticCurveTo(right ? 31 : T + 0.3, 0, right ? 31 : T + 0.3, 2);
  g.lineTo(right ? 28 : T + 0.3, right ? 10 : 13 + rand(seed + 1, 3) * 5);
  g.lineTo(24, 15 + rand(seed, 6) * 6);
  g.lineTo(16, 13 + rand(seed, 7) * 8);
  g.lineTo(8, 16 + rand(seed, 8) * 6);
  g.lineTo(left ? 4 : -0.3, left ? 10 : 13 + rand(seed, 3) * 5);
  g.closePath();
}

/** One block of the slab at 0,0. `stress` is 0 when nobody stands on it and 1 as it breaks */
function slab(g: Ctx, reality: Reality, seed: number, left: boolean, right: boolean, stress: number, time: number): void {
  const look = LOOK[reality];
  const stone = g.createLinearGradient(0, 0, 0, 20);
  stone.addColorStop(0, look.top);
  stone.addColorStop(0.35, look.body);
  stone.addColorStop(1, look.deep);
  g.fillStyle = stone;
  slabShape(g, seed, left, right);
  g.fill();
  g.fillStyle = look.lit;
  g.globalAlpha *= 0.8;
  g.fillRect(left ? 3 : 0, 0, T - (left ? 3 : 0) - (right ? 3 : 0), 1.4);
  g.globalAlpha /= 0.8;

  const heat = stress > 0 ? Math.min(1, 0.45 + stress * 0.55) : 0.34 + Math.sin(time * 2 + seed) * 0.08;
  const a = 6 + rand(seed, 11) * 8;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(a, 1);
  g.lineTo(a + 4, 6);
  g.lineTo(a + 1, 10);
  g.lineTo(a + 5, 15);
  if (stress > 0 || seed % 2 === 0) {
    g.moveTo(a + 4, 6);
    g.lineTo(a + 11, 8);
    g.lineTo(a + 15, 5);
  }
  if (stress > 0) {
    g.moveTo(a + 1, 10);
    g.lineTo(a - 6, 12);
    g.moveTo(a + 11, 8);
    g.lineTo(a + 13, 14);
  }
  g.strokeStyle = `rgba(${look.glow},${0.22 * heat})`;
  g.lineWidth = stress > 0 ? 6 : 5;
  g.stroke();
  g.strokeStyle = `rgba(${look.glow},${heat})`;
  g.lineWidth = stress > 0 ? 1.9 : 1.5;
  g.stroke();
}

export function drawCrumblingBlock(
  g: Ctx,
  level: LevelData,
  c: number,
  r: number,
  blocks: Map<string, CrumbleBlockState> | undefined,
  reality: Reality,
  time: number
): void {
  const state = blocks?.get(`${c},${r}`);
  const seed = c * 3 + r * 17;
  const stands = (col: number) =>
    level.tiles[r]?.[col] === 'CRUMBLE_BLOCK' && blocks?.get(`${col},${r}`)?.state !== 'broken';
  const joined = (col: number) => stands(col) || level.tiles[r]?.[col] === 'UNIVERSAL_SOLID';
  const left = !joined(c - 1);
  const right = !joined(c + 1);
  const rgb = LOOK[reality].glow;

  g.save();
  g.translate(c * T, r * T);

  if (state?.state === 'broken') {
    const since = CRUMBLE_RESPAWN - state.timer;
    if (since < FALL_TIME) {
      const f = since / FALL_TIME;
      for (let k = 0; k < 4; k++) {
        g.save();
        g.globalAlpha = (1 - f) ** 0.7;
        g.translate((rand(seed + k, 2) - 0.5) * 26 * f, f * f * 130 + f * 10 * rand(seed + k, 3));
        g.translate(k * 8 + 4, 8);
        g.rotate((rand(seed + k, 4) - 0.5) * 2.4 * f);
        g.translate(-k * 8 - 4, -8);
        g.beginPath();
        g.moveTo(k * 8 - 1, -4);
        g.lineTo(k * 8 + 9 - (k % 2) * 3, -4);
        g.lineTo(k * 8 + 8 + (k % 2) * 3, 30);
        g.lineTo(k * 8 - 2, 30);
        g.clip();
        slab(g, reality, seed, true, true, 1 - f, time);
        g.restore();
      }
    } else if (state.timer < RETURN_TIME) {
      const k = 1 - state.timer / RETURN_TIME;
      g.globalAlpha = k * 0.75;
      g.strokeStyle = `rgba(${rgb},0.9)`;
      g.lineWidth = 1.4;
      slabShape(g, seed, true, true);
      g.stroke();
      g.globalAlpha = k * 0.3;
      g.fillStyle = `rgba(${rgb},0.5)`;
      g.fill();
    }
    g.restore();
    return;
  }

  const stress = state?.state === 'shaking' ? Math.min(1, Math.max(0.02, 1 - state.timer / CRUMBLE_DELAY)) : 0;
  if (stress > 0) {
    const shake = 0.5 + stress;
    g.translate(Math.sin(time * 60 + c * 2) * shake, Math.sin(time * 60 + c * 2 + 18) * shake * 0.6);
  }
  slab(g, reality, seed, left, right, stress, time);
  if (stress > 0) {
    // Dust and sparks run out of the cracks
    for (let k = 0; k < 4; k++) {
      const drop = (rand(seed + k, 15) + stress * 1.2) % 1;
      g.fillStyle = `rgba(${rgb},${0.75 * (1 - drop)})`;
      g.beginPath();
      g.arc(rand(seed + k, 14) * T, 17 + drop * 30, 1.1, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}
