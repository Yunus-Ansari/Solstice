/**
 * Shards: splinters of the light that broke. Sun shards are cut like a small sun, Moon shards
 * hold a crescent, and the ones found on both sides are half of each. Drawn once, then stamped.
 */

type Ctx = CanvasRenderingContext2D;
export type ShardKind = 'SHARD_SOLAR' | 'SHARD_ECLIPSE' | 'SHARD_UNIVERSAL';

const TAU = Math.PI * 2;
const HALF = 26;
const SCALE = 3;

interface Tone {
  /** Facets from the lit one to the one in shadow */
  a: string;
  b: string;
  c: string;
  d: string;
  rim: string;
  glow: string;
}

const SUN: Tone = { a: '#FFF6D4', b: '#FFD36B', c: '#F0A03C', d: '#B9602A', rim: '#FFF9E4', glow: '255,196,92' };
const MOON: Tone = { a: '#E8FFFC', b: '#6FEFEA', c: '#2FA9CF', d: '#1C5A9C', rim: '#F0FFFE', glow: '84,232,232' };
const BOTH: Tone = { a: '#FFFFFF', b: '#F3E9FF', c: '#C9BDF4', d: '#8E84CE', rim: '#FFFFFF', glow: '226,214,255' };
const TONES: Record<ShardKind, Tone> = { SHARD_SOLAR: SUN, SHARD_ECLIPSE: MOON, SHARD_UNIVERSAL: BOTH };

const BODY = 'M0 -12.4L6.6 -3.2L5.2 2.6L0 12.6L-5.2 2.6L-6.6 -3.2Z';
const outline = (): Path2D => new Path2D(BODY);

function facet(g: Ctx, d: string, fill: string): void {
  const p = new Path2D(d);
  g.fillStyle = fill;
  g.fill(p);
  // Closes the hairline between two facets
  g.strokeStyle = fill;
  g.lineWidth = 0.3;
  g.stroke(p);
}

/** The cut stone: a flat table in the middle, and sides that catch the light differently */
function cut(g: Ctx, left: Tone, right: Tone): void {
  facet(g, 'M0 -12.4L0 -5.4L-3 -2.4L-6.6 -3.2Z', left.a);
  facet(g, 'M0 -12.4L6.6 -3.2L3 -2.4L0 -5.4Z', right.b);
  facet(g, 'M-6.6 -3.2L-3 -2.4L-2.4 2L-5.2 2.6Z', left.b);
  facet(g, 'M6.6 -3.2L5.2 2.6L2.4 2L3 -2.4Z', right.c);
  facet(g, 'M-5.2 2.6L-2.4 2L0 5.4L0 12.6Z', left.c);
  facet(g, 'M5.2 2.6L0 12.6L0 5.4L2.4 2Z', right.d);
  facet(g, 'M0 -5.4L0 5.4L-2.4 2L-3 -2.4Z', left.a);
  facet(g, 'M0 -5.4L3 -2.4L2.4 2L0 5.4Z', right.b);
}

function paint(g: Ctx, kind: ShardKind): void {
  const tone = TONES[kind];
  const halo = g.createRadialGradient(0, 0, 1, 0, 0, 24);
  halo.addColorStop(0, `rgba(${tone.glow},0.55)`);
  halo.addColorStop(0.4, `rgba(${tone.glow},0.2)`);
  halo.addColorStop(1, `rgba(${tone.glow},0)`);
  g.fillStyle = halo;
  g.fillRect(-HALF, -HALF, HALF * 2, HALF * 2);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  if (kind === 'SHARD_UNIVERSAL') cut(g, SUN, MOON);
  else cut(g, tone, tone);

  if (kind === 'SHARD_ECLIPSE') {
    // A crescent, dark side and all, inside the stone
    g.fillStyle = 'rgba(12,30,86,0.6)';
    g.beginPath();
    g.arc(0, -0.4, 3.9, 0, TAU);
    g.fill();
    g.fillStyle = '#FFFFFF';
    g.fill(new Path2D('M1.2 -4.1A3.9 3.9 0 1 0 3.7 .8A3.2 3.2 0 0 1 1.2 -4.1Z'));
  } else if (kind === 'SHARD_SOLAR') {
    // A small sun burning in the middle
    g.strokeStyle = 'rgba(168,76,24,0.75)';
    g.lineWidth = 0.7;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const w = (i / 8) * TAU;
      g.moveTo(Math.cos(w) * 2.9, -0.2 + Math.sin(w) * 2.9);
      g.lineTo(Math.cos(w) * 4.1, -0.2 + Math.sin(w) * 4.1);
    }
    g.stroke();
    g.fillStyle = '#FFFFFF';
    g.beginPath();
    g.arc(0, -0.2, 2.2, 0, TAU);
    g.fill();
  } else {
    g.fillStyle = '#FFFFFF';
    g.fill(new Path2D('M0 -5.4L1.1 -1L3 0L1.1 1L0 5.4L-1.1 1L-3 0L-1.1 -1Z'));
  }
  g.strokeStyle = tone.rim;
  g.lineWidth = 0.9;
  g.stroke(outline());
}

/** On the other side of the world only its edges can be seen, like a scratch in the air */
function paintFaint(g: Ctx, kind: ShardKind): void {
  const tone = TONES[kind];
  g.lineJoin = 'round';
  g.strokeStyle = `rgba(${tone.glow},0.5)`;
  g.lineWidth = 1;
  g.stroke(outline());
  g.strokeStyle = `rgba(${tone.glow},0.24)`;
  g.lineWidth = 0.7;
  g.stroke(new Path2D('M0 -12.4L0 -5.4L3 -2.4L2.4 2L0 5.4L-2.4 2L-3 -2.4L0 -5.4M0 5.4L0 12.6M-6.6 -3.2L-3 -2.4M6.6 -3.2L3 -2.4M-5.2 2.6L-2.4 2M5.2 2.6L2.4 2'));
}

const stamps = new Map<string, HTMLCanvasElement>();
function stamp(kind: ShardKind, active: boolean): HTMLCanvasElement {
  const key = kind + active;
  let c = stamps.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = HALF * 2 * SCALE;
    const g = c.getContext('2d')!;
    g.setTransform(SCALE, 0, 0, SCALE, HALF * SCALE, HALF * SCALE);
    (active ? paint : paintFaint)(g, kind);
    stamps.set(key, c);
  }
  return c;
}

let body: Path2D | null = null;

/** `x` and `y` are the middle of the block it hangs in */
export function drawShard(ctx: Ctx, x: number, y: number, kind: ShardKind, active: boolean, time: number, phase: number): void {
  const tone = TONES[kind];
  ctx.save();
  if (!active) {
    ctx.translate(x, y + Math.sin(time * 1.4 + phase) * 1.2);
    ctx.drawImage(stamp(kind, false), -HALF, -HALF, HALF * 2, HALF * 2);
    ctx.restore();
    return;
  }
  ctx.translate(x, y + Math.sin(time * 2.1 + phase) * 3);
  ctx.save();
  ctx.rotate(Math.sin(time * 1.3 + phase * 1.7) * 0.1);
  ctx.drawImage(stamp(kind, true), -HALF, -HALF, HALF * 2, HALF * 2);
  // Every few seconds light runs over the facets
  const run = ((time * 0.42 + phase * 0.37) % 1) * 3.2;
  if (run < 1) {
    body ??= outline();
    ctx.clip(body);
    ctx.globalAlpha = Math.sin(run * Math.PI) * 0.85;
    ctx.fillStyle = '#FFFFFF';
    const at = -15 + run * 30;
    ctx.beginPath();
    ctx.moveTo(at - 1.6, -14);
    ctx.lineTo(at + 2, -14);
    ctx.lineTo(at - 5, 14);
    ctx.lineTo(at - 8.6, 14);
    ctx.fill();
  }
  ctx.restore();
  // Splinters that never quite came loose circle around it
  for (let i = 0; i < 3; i++) {
    const w = time * (1.1 + i * 0.16) + phase + (i * TAU) / 3;
    const depth = Math.sin(w);
    const s = 1.5 + depth * 0.5;
    ctx.globalAlpha = 0.62 + depth * 0.34;
    ctx.fillStyle = kind === 'SHARD_UNIVERSAL' ? [SUN.b, MOON.b, '#FFFFFF'][i] : i === 1 ? tone.a : tone.b;
    const px = Math.cos(w) * 11.6;
    const py = depth * 3.6 + (i - 1) * 4.4;
    ctx.beginPath();
    ctx.moveTo(px, py - s * 1.7);
    ctx.lineTo(px + s, py);
    ctx.lineTo(px, py + s * 1.7);
    ctx.lineTo(px - s, py);
    ctx.fill();
  }
  ctx.restore();
}
