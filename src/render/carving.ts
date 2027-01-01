/**
 * Tools for figures drawn once and kept as pictures: every piece of a body gets its paint, its
 * detail, a soft shadow below, light along the top, and a clean outline.
 */
export type Ctx = CanvasRenderingContext2D;
export type Paint = string | CanvasGradient;

const paths = new Map<string, Path2D>();
export function pathOf(d: string): Path2D {
  let p = paths.get(d);
  if (!p) paths.set(d, (p = new Path2D(d)));
  return p;
}

export function fade(g: Ctx, x0: number, y0: number, x1: number, y1: number, ...stops: string[]): CanvasGradient {
  const p = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => p.addColorStop(i / (stops.length - 1), s));
  return p;
}

/** Everything in the piece that a copy of it, moved by dx,dy, would leave uncovered */
function edge(g: Ctx, p: Path2D, color: string, dx: number, dy: number): void {
  const around = new Path2D();
  around.rect(-600, -600, 1200, 1200);
  around.addPath(p);
  g.save();
  g.translate(dx, dy);
  g.fillStyle = color;
  g.fill(around, 'evenodd');
  g.restore();
}

export interface Finish {
  ink: string;
  wide?: number;
  shadow?: string;
  /** How far the shadow reaches in, from the lower right */
  deep?: [number, number];
  light?: string;
  /** How thick the lit edge is, from the upper left */
  lit?: [number, number];
  detail?: (g: Ctx) => void;
}

export function piece(g: Ctx, shape: string | Path2D, paint: Paint, f: Finish): void {
  const p = typeof shape === 'string' ? pathOf(shape) : shape;
  g.fillStyle = paint;
  g.fill(p);
  g.save();
  g.clip(p);
  f.detail?.(g);
  if (f.shadow) {
    const [x, y] = f.deep ?? [-4, -8];
    for (const k of [1, 0.66, 0.33]) edge(g, p, f.shadow, x * k, y * k);
  }
  if (f.light) {
    const [x, y] = f.lit ?? [1.6, 2.2];
    for (const k of [1, 0.5]) edge(g, p, f.light, x * k, y * k);
  }
  g.restore();
  if ((f.wide ?? 1.6) > 0) scratch(g, p, f.ink, f.wide ?? 1.6);
}

export function scratch(g: Ctx, shape: string | Path2D, color: string, wide: number): void {
  g.strokeStyle = color;
  g.lineWidth = wide;
  g.lineCap = g.lineJoin = 'round';
  g.stroke(typeof shape === 'string' ? pathOf(shape) : shape);
}

/** A line cut into stone: dark, with the light caught on its lower lip */
export function groove(g: Ctx, shape: string, dark: string, light: string, wide: number): void {
  scratch(g, shape, dark, wide);
  g.save();
  g.translate(wide * 0.55, wide * 0.65);
  scratch(g, shape, light, wide * 0.45);
  g.restore();
}

/** The same on the left and on the right */
export function twice(g: Ctx, draw: (g: Ctx, side: 1 | -1) => void): void {
  for (const side of [1, -1] as const) {
    g.save();
    g.scale(side, 1);
    draw(g, side);
    g.restore();
  }
}

const lights = new Map<string, HTMLCanvasElement>();
/** A soft round light, drawn once for each colour and then only stamped. `rgb` as in '255,208,120' */
export function light(g: Ctx, rgb: string, x: number, y: number, r: number, a: number): void {
  let c = lights.get(rgb);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 64;
    const p = c.getContext('2d')!;
    const s = p.createRadialGradient(32, 32, 0, 32, 32, 32);
    s.addColorStop(0, `rgba(${rgb},1)`);
    s.addColorStop(0.3, `rgba(${rgb},0.42)`);
    s.addColorStop(0.65, `rgba(${rgb},0.12)`);
    s.addColorStop(1, `rgba(${rgb},0)`);
    p.fillStyle = s;
    p.fillRect(0, 0, 64, 64);
    lights.set(rgb, c);
  }
  const before = g.globalAlpha;
  g.globalAlpha = before * a;
  g.drawImage(c, x - r, y - r, r * 2, r * 2);
  g.globalAlpha = before;
}
