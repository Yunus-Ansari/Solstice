import type { MapPath, MapRoom, Point, WorldMap } from '../engine/worldMap';

/** Draws the map of Explore: a dark page, every room in the ink of its area. */

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** Ink of each area: the line, the wash inside it, and the wash where the room is deep */
const INKS: Record<string, { line: string; wash: string; deep: string }> = {
  'Dawn Ruins': { line: '#F6CE8A', wash: '#B8743C', deep: '#6E3B2C' },
  'Mirror Canyon': { line: '#F59E80', wash: '#A8443A', deep: '#5C2234' },
  'Hollow Underworld': { line: '#7FE3CC', wash: '#22766C', deep: '#123F4A' },
  'Aurora Heights': { line: '#C9BEFF', wash: '#6A5BB8', deep: '#332F78' },
};
const inkOf = (biome: string) => INKS[biome] ?? INKS['Dawn Ruins'];

export interface MapView {
  /** The point of the page in the middle of the screen, in tiles, and screen pixels per tile */
  x: number;
  y: number;
  zoom: number;
}

export interface MapScene {
  map: WorldMap;
  /** Room the traveler stands in, and where on the page */
  here: { room: string; at: Point };
  /** The bench the traveler wakes up at */
  home: string;
  /** Rooms drawn on the map for the first time: their ink still runs. Room -> 0 to 1 */
  fresh: ReadonlyMap<string, number>;
}

/** The part of the page that has been drawn, in tiles */
export function mapBounds(map: WorldMap): { x0: number; y0: number; x1: number; y1: number } {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const r of map.rooms) {
    b.x0 = Math.min(b.x0, r.x);
    b.y0 = Math.min(b.y0, r.y);
    b.x1 = Math.max(b.x1, r.x + r.w);
    b.y1 = Math.max(b.y1, r.y + r.h);
  }
  return b;
}

/** Shows everything known; where that would be too small to read, the part around `at` */
export function fitView(map: WorldMap, w: number, h: number, at: Point): MapView {
  const b = mapBounds(map);
  const zoom = Math.min((w - 90) / (b.x1 - b.x0 + 24), (h - 190) / (b.y1 - b.y0 + 24), 5.5);
  if (zoom < 1.7) return { x: at[0], y: at[1], zoom: 2.4 };
  return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, zoom };
}

const rand = (a: number, b: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const outlines = new WeakMap<MapRoom, { path: Path2D; length: number }>();

/** The outline as a hand would draw it: corners rounded, lines never quite straight */
function outlineOf(room: MapRoom): { path: Path2D; length: number } {
  let o = outlines.get(room);
  if (o) return o;
  const path = new Path2D();
  let length = 0;
  for (const shape of room.shapes) {
    const pts: Point[] = [];
    shape.forEach((p, i) => {
      const q = shape[(i + 1) % shape.length];
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      length += d;
      const shake = (a: number, b: number): Point => [a + (rand(a, b) - 0.5) * 0.7, b + (rand(b, a) - 0.5) * 0.7];
      pts.push(shake(p[0], p[1]));
      const steps = Math.floor(d / 7);
      for (let k = 1; k < steps; k++) pts.push(shake(p[0] + ((q[0] - p[0]) * k) / steps, p[1] + ((q[1] - p[1]) * k) / steps));
    });
    const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const last = mid(pts[pts.length - 1], pts[0]);
    path.moveTo(last[0], last[1]);
    pts.forEach((p, i) => {
      const n = pts[(i + 1) % pts.length];
      const before = pts[(i + pts.length - 1) % pts.length];
      // Long edges stay straight and turn only near the corner
      const r = 1.1;
      const la = Math.hypot(p[0] - before[0], p[1] - before[1]);
      const lb = Math.hypot(n[0] - p[0], n[1] - p[1]);
      const ka = Math.min(0.5, r / (la || 1));
      const kb = Math.min(0.5, r / (lb || 1));
      path.lineTo(p[0] + (before[0] - p[0]) * ka, p[1] + (before[1] - p[1]) * ka);
      path.quadraticCurveTo(p[0], p[1], p[0] + (n[0] - p[0]) * kb, p[1] + (n[1] - p[1]) * kb);
    });
    path.closePath();
  }
  o = { path, length };
  outlines.set(room, o);
  return o;
}

function drawRoom(ctx: Ctx, room: MapRoom, view: MapView, here: boolean, fresh: number, time: number): void {
  const ink = inkOf(room.biome);
  const { path, length } = outlineOf(room);
  const px = 1 / view.zoom;
  const ease = 1 - (1 - fresh) ** 3;
  ctx.save();
  ctx.globalAlpha = 0.86 * Math.max(0, ease * 1.6 - 0.6);
  const wash = ctx.createLinearGradient(0, room.y, 0, room.y + room.h);
  wash.addColorStop(0, ink.wash);
  wash.addColorStop(1, ink.deep);
  ctx.fillStyle = wash;
  ctx.fill(path, 'evenodd');
  if (here) {
    // The room you are in burns a little brighter
    ctx.globalAlpha = (0.2 + Math.sin(time * 2.4) * 0.05) * ease;
    ctx.fillStyle = ink.line;
    ctx.fill(path, 'evenodd');
  }
  ctx.globalAlpha = 1;
  ctx.lineJoin = 'round';
  if (fresh < 1) ctx.setLineDash([length * ease, length]);
  ctx.strokeStyle = 'rgba(5,6,18,0.7)';
  ctx.lineWidth = 4.4 * px;
  ctx.stroke(path);
  ctx.strokeStyle = ink.line;
  ctx.lineWidth = (here ? 2 : 1.4) * px;
  ctx.stroke(path);
  ctx.restore();
}

function drawPath(ctx: Ctx, p: MapPath, view: MapView, time: number): void {
  const ink = inkOf(p.biome);
  const px = 1 / view.zoom;
  ctx.save();
  ctx.strokeStyle = ink.line;
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.8 * px;
  ctx.setLineDash([0.5 * px, 6 * px]);
  const [x, y] = p.from;
  ctx.beginPath();
  ctx.moveTo(x, y);
  if (p.to) {
    const reach = Math.min(46, Math.hypot(p.to[0] - x, p.to[1] - y) * 0.5);
    ctx.globalAlpha = 0.75;
    ctx.bezierCurveTo(x + p.fromWay[0] * reach, y + p.fromWay[1] * reach, p.to[0] + p.toWay[0] * reach, p.to[1] + p.toWay[1] * reach, p.to[0], p.to[1]);
    ctx.stroke();
  } else {
    // Nobody has been there: the dots run out, and a small star waits at the end
    const far = 26 * px;
    ctx.globalAlpha = 0.8;
    ctx.lineTo(x + p.fromWay[0] * far * 0.7, y + p.fromWay[1] * far * 0.7);
    ctx.stroke();
    ctx.translate(x + p.fromWay[0] * far, y + p.fromWay[1] * far);
    const s = (4.6 + Math.sin(time * 2.6 + x) * 0.9) * px;
    ctx.fillStyle = '#FFF7DF';
    ctx.globalAlpha = 0.62 + Math.sin(time * 2.6 + x) * 0.28;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const w = (i / 8) * TAU;
      const r = i % 2 ? s * 0.3 : s;
      ctx.lineTo(Math.cos(w) * r, Math.sin(w) * r);
    }
    ctx.fill();
  }
  ctx.restore();
}

/** Icons keep their size on the screen however near the page is held */
export function drawBenchIcon(ctx: Ctx, x: number, y: number, s: number, home: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (home) {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
    g.addColorStop(0, 'rgba(255,209,102,0.6)');
    g.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-20, -20, 40, 40);
  }
  ctx.fillStyle = '#12152C';
  ctx.strokeStyle = home ? '#FFD98A' : '#CFC6B4';
  ctx.lineWidth = 1.3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 9.4, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.stroke(new Path2D('M-1.6 .8H6M-.8 .8V4.6M5.2 .8V4.6M-1.2 -2.2C.6 -3.6 3.8 -3.6 5.6 -2.2V.6M-1.2 -2.2V.6M-4.6 4.8V-3.6M-6 4.8H-3.2'));
  ctx.fillStyle = home ? '#FFE7A8' : '#CFC6B4';
  ctx.fill(new Path2D('M-4.6 -6.6L-3 -4.6L-4.6 -2.4L-6.2 -4.6Z'));
  ctx.restore();
}

/** The traveler: a pointed hood with two eyes */
export function drawYouIcon(ctx: Ctx, x: number, y: number, s: number, time: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const ring = (time * 0.7) % 1;
  ctx.strokeStyle = '#7CF6EC';
  ctx.globalAlpha = (1 - ring) * 0.8;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 8 + ring * 14, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.translate(0, Math.sin(time * 2.6) * 0.8);
  ctx.lineJoin = 'round';
  const hood = new Path2D('M-7.4 6.4C-8.2 -.6 -5.6 -6.4 -1 -9.8C2.6 -8.6 7.8 -3.6 7.4 6.4C2.6 8.4 -2.6 8.4 -7.4 6.4Z');
  ctx.strokeStyle = '#060817';
  ctx.lineWidth = 4;
  ctx.stroke(hood);
  ctx.fillStyle = '#F2B64E';
  ctx.fill(hood);
  ctx.strokeStyle = '#FFF3CF';
  ctx.lineWidth = 1.2;
  ctx.stroke(hood);
  ctx.fillStyle = '#1A1020';
  ctx.beginPath();
  ctx.ellipse(0.4, 1, 4.6, 5, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#FFF7DF';
  ctx.beginPath();
  ctx.ellipse(-1.2, 1, 0.9, 1.5, 0, 0, TAU);
  ctx.ellipse(2.4, 1, 0.9, 1.5, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function drawGateIcon(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  const bars = new Path2D('M-3.6 5V-3.2Q0 -7 3.6 -3.2V5M0 5V-5M-3.6 -.6H3.6M-3.6 2.6H3.6');
  ctx.strokeStyle = '#080A1A';
  ctx.lineWidth = 4;
  ctx.stroke(bars);
  ctx.strokeStyle = '#FF9C8A';
  ctx.lineWidth = 1.4;
  ctx.stroke(bars);
  ctx.restore();
}

/** Thin gold lines around the page, with a small ornament in every corner */
function drawFrame(ctx: Ctx, w: number, h: number): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(246,206,138,0.42)';
  ctx.lineWidth = 1;
  const m = 14;
  ctx.strokeRect(m, m, w - m * 2, h - m * 2);
  ctx.strokeStyle = 'rgba(246,206,138,0.18)';
  ctx.strokeRect(m + 5, m + 5, w - m * 2 - 10, h - m * 2 - 10);
  const curl = new Path2D('M0 34C2 18 6 8 16 14C22 18 16 26 11 21M34 0C18 2 8 6 14 16C18 22 26 16 21 11M4 4L13 13');
  const leaf = new Path2D('M0 0L7 3L10 10L3 7Z');
  ctx.strokeStyle = '#F6CE8A';
  ctx.fillStyle = '#F6CE8A';
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  for (const [x, y, a, b] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(a, b);
    ctx.clearRect(-2, -2, 6, 6);
    ctx.stroke(curl);
    ctx.fill(leaf);
    ctx.restore();
  }
  ctx.restore();
}

/** Sun above and moon below, turning very slowly: the compass of this world */
function drawCompass(ctx: Ctx, x: number, y: number, r: number, time: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = '#F6CE8A';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.moveTo(r * 0.8, 0);
  ctx.arc(0, 0, r * 0.8, 0, TAU);
  ctx.stroke();
  ctx.save();
  ctx.rotate(time * 0.05);
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const w = (i / 24) * TAU;
    const a = i % 6 === 0 ? 0.66 : 0.74;
    ctx.moveTo(Math.cos(w) * r * a, Math.sin(w) * r * a);
    ctx.lineTo(Math.cos(w) * r * 0.8, Math.sin(w) * r * 0.8);
  }
  ctx.stroke();
  ctx.restore();
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * TAU) / 4);
    const l = i % 2 ? r * 0.6 : r * 1.2;
    ctx.fillStyle = i === 2 ? '#6FE6E0' : '#F6CE8A';
    ctx.fill(new Path2D(`M0 ${-l}L${r * 0.13} ${-r * 0.13}L0 0Z`));
    ctx.globalAlpha = 0.3;
    ctx.fill(new Path2D(`M0 ${-l}L${-r * 0.13} ${-r * 0.13}L0 0Z`));
    ctx.restore();
  }
  ctx.restore();
}

export function drawMap(ctx: Ctx, w: number, h: number, scene: MapScene, view: MapView, time: number): void {
  const { map, here } = scene;
  // The page: night-blue paper with a faint light in the middle and flecks in it
  ctx.fillStyle = '#0A0D20';
  ctx.fillRect(0, 0, w, h);
  const light = ctx.createRadialGradient(w / 2, h * 0.46, 20, w / 2, h * 0.46, Math.max(w, h) * 0.66);
  light.addColorStop(0, 'rgba(62,56,104,0.62)');
  light.addColorStop(0.6, 'rgba(26,28,64,0.36)');
  light.addColorStop(1, 'rgba(4,5,14,0.72)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 130; i++) {
    ctx.fillStyle = `rgba(214,206,255,${0.05 + rand(i, 5) * 0.12})`;
    const s = 1 + rand(i, 9) * 1.4;
    // The flecks lie in the paper, so they move with it
    const fx = (((rand(i, 1) * w - view.x * view.zoom * 0.35) % w) + w) % w;
    const fy = (((rand(i, 2) * h - view.y * view.zoom * 0.35) % h) + h) % h;
    ctx.fillRect(fx, fy, s, s);
  }

  const X = (x: number): number => w / 2 + (x - view.x) * view.zoom;
  const Y = (y: number): number => h / 2 + (y - view.y) * view.zoom;

  ctx.save();
  ctx.translate(w / 2 - view.x * view.zoom, h / 2 - view.y * view.zoom);
  ctx.scale(view.zoom, view.zoom);
  for (const r of map.rooms) drawRoom(ctx, r, view, r.id === here.room, scene.fresh.get(r.id) ?? 1, time);
  for (const p of map.paths) drawPath(ctx, p, view, time);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  const words = (text: string, x: number, y: number, font: string, colour: string, gap: string): void => {
    ctx.font = font;
    if ('letterSpacing' in ctx) ctx.letterSpacing = gap;
    ctx.strokeStyle = 'rgba(6,8,22,0.82)';
    ctx.lineWidth = 4;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = colour;
    ctx.fillText(text, x, y);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  };

  // Names of rooms, where there is room for them
  for (const r of map.rooms) {
    const mine = r.id === here.room;
    const size = Math.max(10, Math.min(15, view.zoom * 4.4));
    ctx.font = `600 ${size}px Cinzel, Georgia, serif`;
    if (!mine && ctx.measureText(r.name).width > r.w * view.zoom * 1.05) continue;
    words(r.name, X(r.x + r.w / 2), Y(r.y + r.h) + size * 0.2, `600 ${size}px Cinzel, Georgia, serif`, mine ? '#FFF7DF' : 'rgba(255,243,214,0.78)', '0.5px');
  }

  for (const r of map.rooms) {
    for (const g of r.gates) drawGateIcon(ctx, X(g.x), Y((g.y0 + g.y1) / 2), 1.15);
    if (r.rest) drawBenchIcon(ctx, X(r.rest[0]), Y(r.rest[1]) - 4, 1.1, r.id === scene.home);
  }

  // Names of the areas, large and quiet, above the rooms that are known of them
  const areas = new Map<string, MapRoom[]>();
  for (const r of map.rooms) areas.set(r.biome, [...(areas.get(r.biome) ?? []), r]);
  for (const [name, list] of areas) {
    const top = list.reduce((a, b) => (b.y < a.y ? b : a));
    const size = Math.max(13, Math.min(24, view.zoom * 7));
    ctx.save();
    ctx.globalAlpha = 0.92;
    words(name.toUpperCase(), X(top.x + top.w / 2), Y(top.y) - size * 0.5, `700 ${size}px Cinzel, Georgia, serif`, inkOf(name).line, `${size * 0.16}px`);
    ctx.restore();
  }

  drawYouIcon(ctx, X(here.at[0]), Y(here.at[1]) - 6, 1.25, time);
  if (w > 640) drawCompass(ctx, w - 74, h - 84, 30, time);
  drawFrame(ctx, w, h);
}
