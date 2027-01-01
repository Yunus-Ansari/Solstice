import { BLOCK, type MapPath, type MapRoom, type Point, type WorldMap } from '../engine/worldMap';
import { SKETCHES } from './mapSketches';

/**
 * Draws the map of Explore. Kept plain on purpose: a dark page, every room a soft shape in the
 * colour of its area with a thin pale line around it, and small details inside.
 */

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

const PAGE = '#080A12';
const LINE = '#EFE9DB';

/** Each area: the colour of its rooms, the lighter tone of what is drawn in them, and its name */
const INKS: Record<string, { fill: string; tone: string; name: string }> = {
  'Dawn Ruins': { fill: '#5E4630', tone: '#C9A06A', name: '#EFC98C' },
  'Mirror Canyon': { fill: '#64322F', tone: '#CC7B69', name: '#F0A08A' },
  'Hollow Underworld': { fill: '#1F4A4B', tone: '#63AFA3', name: '#8FDCCB' },
  'Aurora Heights': { fill: '#3E3B6C', tone: '#8F88CE', name: '#BEB6F4' },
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
  /** Lies over the game, so there is no page behind the rooms */
  clear?: boolean;
}

/** Rooms whose ink has already dried, so only new ones are drawn before your eyes */
export const inked = new Set<string>();
/** A room from the mapmaker's map is inked once more when it has been walked */
export const inkKey = (r: MapRoom): string => (r.drawn ? `${r.id}?` : r.id);
/** Seconds the ink of a room runs */
export const INK_TIME = 1.1;

/** The part of the page that has been drawn, in tiles */
export function mapBounds(map: WorldMap): { x0: number; y0: number; x1: number; y1: number } {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const r of map.rooms) {
    for (const [x, y] of r.blocks) {
      b.x0 = Math.min(b.x0, x);
      b.y0 = Math.min(b.y0, y);
      b.x1 = Math.max(b.x1, x + BLOCK);
      b.y1 = Math.max(b.y1, y + BLOCK);
    }
  }
  return b;
}

/** How far the written strips at the top and bottom of the sheet reach in */
const strips = (w: number, h: number): { top: number; bottom: number } =>
  h < 460 ? { top: 44, bottom: 50 } : w < 640 ? { top: 84, bottom: 104 } : { top: 76, bottom: 76 };

/** Shows everything known; where that would be too small to read, the part around `at` */
export function fitView(map: WorldMap, w: number, h: number, at: Point, side = 110, least = 1.7): MapView {
  const b = mapBounds(map);
  const s = strips(w, h);
  const zoom = Math.min((w - side) / (b.x1 - b.x0 + 8), (h - s.top - s.bottom - 30) / (b.y1 - b.y0 + 12), 6.5);
  const middle = (s.top - s.bottom) / 2;
  if (zoom < least) return { x: at[0], y: at[1] - middle / 2.6, zoom: 2.6 };
  return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 - middle / zoom, zoom };
}

const rand = (a: number, b: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

interface RoomInk {
  outline: Path2D;
  length: number;
  ledges: Record<'both' | 'sun' | 'moon', Path2D>;
  water: Path2D;
  waves: Path2D;
  lifts: Path2D;
}
const inks = new WeakMap<MapRoom, RoomInk>();

/** All the lines of a room, drawn by hand once: corners rounded, edges never quite straight */
function roomInk(room: MapRoom): RoomInk {
  let ink = inks.get(room);
  if (ink) return ink;
  const outline = new Path2D();
  let length = 0;
  for (const shape of room.shapes) {
    const pts: Point[] = [];
    shape.forEach((p, i) => {
      const q = shape[(i + 1) % shape.length];
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      length += d;
      const shake = (a: number, b: number): Point => [a + (rand(a, b) - 0.5) * 0.45, b + (rand(b, a) - 0.5) * 0.45];
      pts.push(shake(p[0], p[1]));
      const steps = Math.floor(d / 6);
      for (let k = 1; k < steps; k++) pts.push(shake(p[0] + ((q[0] - p[0]) * k) / steps, p[1] + ((q[1] - p[1]) * k) / steps));
    });
    const last = pts[pts.length - 1];
    outline.moveTo((last[0] + pts[0][0]) / 2, (last[1] + pts[0][1]) / 2);
    pts.forEach((p, i) => {
      const n = pts[(i + 1) % pts.length];
      const before = pts[(i + pts.length - 1) % pts.length];
      // Long edges stay straight and turn only near the corner
      const ka = Math.min(0.5, 1.9 / (Math.hypot(p[0] - before[0], p[1] - before[1]) || 1));
      const kb = Math.min(0.5, 1.9 / (Math.hypot(n[0] - p[0], n[1] - p[1]) || 1));
      outline.lineTo(p[0] + (before[0] - p[0]) * ka, p[1] + (before[1] - p[1]) * ka);
      outline.quadraticCurveTo(p[0], p[1], p[0] + (n[0] - p[0]) * kb, p[1] + (n[1] - p[1]) * kb);
    });
    outline.closePath();
  }

  const ledges = { both: new Path2D(), sun: new Path2D(), moon: new Path2D() };
  for (const l of room.ledges) {
    const [[x0, y0], [x1, y1]] = [l.from, l.to];
    const sag = (rand(x0, y0) - 0.5) * 0.4;
    ledges[l.of].moveTo(x0, y0);
    ledges[l.of].quadraticCurveTo((x0 + x1) / 2 + (x0 === x1 ? sag : 0), (y0 + y1) / 2 + (x0 === x1 ? 0 : sag), x1, y1);
  }
  const water = new Path2D();
  const waves = new Path2D();
  for (const row of room.water) {
    water.rect(row.x0, row.y + (row.top ? 0.35 : 0), row.x1 - row.x0, row.top ? 0.65 : 1);
    if (!row.top && (row.y + room.y) % 2 !== 0) continue;
    const from = row.top ? row.x0 : row.x0 + 1 + rand(row.x0, row.y) * 2;
    const to = row.top ? row.x1 : Math.max(from, row.x1 - 1 - rand(row.y, row.x0) * 3);
    waves.moveTo(from, row.y + 0.35);
    for (let x = from; x + 1 <= to; x += 1) waves.quadraticCurveTo(x + 0.5, row.y + (Math.round(x - from) % 2 ? 0.75 : -0.05), x + 1, row.y + 0.35);
  }
  const lifts = new Path2D();
  for (const l of room.lifts) {
    if (Math.round(l.x - 0.5) % 2 !== 0) continue;
    lifts.moveTo(l.x, l.y1);
    for (let y = l.y1; y - 3 >= l.y0; y -= 3) lifts.quadraticCurveTo(l.x + (Math.round((l.y1 - y) / 3) % 2 ? 0.9 : -0.9), y - 1.5, l.x, y - 3);
  }
  ink = { outline, length, ledges, water, waves, lifts };
  inks.set(room, ink);
  return ink;
}

const sketchPaths = new Map<string, { lines: Path2D; wash: Path2D | null }>();
function drawSketch(ctx: Ctx, room: MapRoom, px: number, colour: string, strength: number): void {
  const sketch = SKETCHES[room.id];
  if (!sketch) return;
  let p = sketchPaths.get(room.id);
  if (!p) {
    p = { lines: new Path2D(sketch.lines), wash: sketch.wash ? new Path2D(sketch.wash) : null };
    sketchPaths.set(room.id, p);
  }
  ctx.save();
  ctx.translate(room.floor[0] + (sketch.dx ?? 0), room.floor[1] + (sketch.dy ?? 0) - 0.4);
  if (p.wash) {
    ctx.globalAlpha = 0.16 * strength;
    ctx.fillStyle = colour;
    ctx.fill(p.wash);
  }
  ctx.globalAlpha = 0.5 * strength;
  ctx.strokeStyle = colour;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(0.16, 0.9 * px);
  ctx.stroke(p.lines);
  ctx.restore();
}

function drawRoom(ctx: Ctx, room: MapRoom, view: MapView, here: boolean, fresh: number): void {
  const { fill, tone } = inkOf(room.biome);
  const ink = roomInk(room);
  const px = 1 / view.zoom;
  const ease = 1 - (1 - fresh) ** 3;
  if (room.drawn) {
    // From the mapmaker's hand: a dotted line, and nothing inside it yet
    ctx.save();
    ctx.globalAlpha = 0.3 * ease;
    ctx.fillStyle = fill;
    ctx.fill(ink.outline, 'evenodd');
    ctx.globalAlpha = 0.72 * ease;
    ctx.strokeStyle = tone;
    ctx.lineWidth = Math.max(0.24, 1.5 * px);
    ctx.lineCap = 'round';
    ctx.setLineDash([2.6 * px, 5 * px]);
    ctx.stroke(ink.outline);
    ctx.restore();
    return;
  }
  // The line comes first; colour and details follow it
  const dry = Math.max(0, ease * 1.6 - 0.6);
  ctx.save();
  ctx.save();
  ctx.clip(ink.outline, 'evenodd');
  ctx.globalAlpha = dry;
  ctx.fillStyle = fill;
  ctx.fill(ink.outline, 'evenodd');
  if (here) {
    ctx.globalAlpha = 0.16 * dry;
    ctx.fillStyle = tone;
    ctx.fill(ink.outline, 'evenodd');
  }
  // A soft shade along the walls gives the shape some depth
  ctx.strokeStyle = PAGE;
  for (const [wide, strong] of [[9, 0.06], [7, 0.07], [5, 0.08], [3.2, 0.09], [1.6, 0.1]]) {
    ctx.globalAlpha = strong * dry;
    ctx.lineWidth = wide;
    ctx.stroke(ink.outline);
  }
  drawSketch(ctx, room, px, tone, dry);
  ctx.globalAlpha = 0.4 * dry;
  ctx.fillStyle = '#3E8FA6';
  ctx.fill(ink.water);
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.7 * dry;
  ctx.strokeStyle = '#9FDCE6';
  ctx.lineWidth = Math.max(0.16, 0.8 * px);
  ctx.stroke(ink.waves);
  ctx.globalAlpha = 0.4 * dry;
  ctx.strokeStyle = tone;
  ctx.stroke(ink.lifts);
  ctx.globalAlpha = 0.8 * dry;
  ctx.lineWidth = Math.max(0.34, 1.2 * px);
  for (const [of, colour] of [['both', LINE], ['sun', '#F2BE5C'], ['moon', '#7FC4EE']] as const) {
    ctx.strokeStyle = colour;
    ctx.stroke(ink.ledges[of]);
  }
  ctx.restore();

  ctx.lineJoin = 'round';
  if (fresh < 1) ctx.setLineDash([ink.length * ease, ink.length]);
  ctx.strokeStyle = LINE;
  ctx.globalAlpha = here ? 1 : 0.82;
  ctx.lineWidth = Math.max(0.24, (here ? 2 : 1.4) * px);
  ctx.stroke(ink.outline);
  ctx.restore();
}

/** Doorways between rooms that lie side by side: the wall is left open there */
function drawOpenings(ctx: Ctx, map: WorldMap, view: MapView): void {
  for (const o of map.openings) {
    const long = o.size - 0.6;
    const deep = 0.5 + 1 / view.zoom;
    ctx.save();
    ctx.translate(o.at[0], o.at[1]);
    if (o.way[0] === 0) ctx.rotate(Math.PI / 2);
    ctx.fillStyle = inkOf(o.biome).fill;
    ctx.fillRect(-deep, -long / 2, deep * 2, long);
    ctx.strokeStyle = LINE;
    ctx.globalAlpha = 0.82;
    ctx.lineWidth = Math.max(0.24, 1.4 / view.zoom);
    ctx.beginPath();
    for (const y of [-long / 2, long / 2]) {
      ctx.moveTo(-deep, y);
      ctx.lineTo(deep, y);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawPath(ctx: Ctx, p: MapPath, view: MapView): void {
  const px = 1 / view.zoom;
  const [x, y] = p.from;
  ctx.save();
  ctx.strokeStyle = LINE;
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.7 * px;
  ctx.setLineDash([0.1 * px, 6 * px]);
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(x, y);
  if (p.to) {
    const reach = Math.min(46, Math.hypot(p.to[0] - x, p.to[1] - y) * 0.5);
    ctx.bezierCurveTo(x + p.fromWay[0] * reach, y + p.fromWay[1] * reach, p.to[0] + p.toWay[0] * reach, p.to[1] + p.toWay[1] * reach, p.to[0], p.to[1]);
  } else {
    ctx.lineTo(x + p.fromWay[0] * 20 * px, y + p.fromWay[1] * 20 * px);
  }
  ctx.stroke();
  ctx.restore();
}

/** A way nobody has gone: the dots stop at a small light */
export function drawUnknownIcon(ctx: Ctx, x: number, y: number, s: number, time: number): void {
  ctx.save();
  ctx.translate(x, y);
  const k = s * (1 + Math.sin(time * 2.6 + x) * 0.1);
  ctx.scale(k, k);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const w = (i / 8) * TAU - Math.PI / 2;
    const r = i % 2 ? 1.7 : 5.6;
    ctx.lineTo(Math.cos(w) * r, Math.sin(w) * r);
  }
  ctx.closePath();
  ctx.fillStyle = LINE;
  ctx.fill();
  ctx.restore();
}

/** Icons keep their size on the screen however near the page is held */
export function drawBenchIcon(ctx: Ctx, x: number, y: number, s: number, home: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // A bench, seen from the front. The one you wake up at is gold
  const bench = new Path2D('M-7 1H7M-5.4 1V5.6M5.4 1V5.6M-6.4 -2.2C-4 -5.4 4 -5.4 6.4 -2.2M-6.4 -2.2V1M6.4 -2.2V1M-2.2 -4.2V1M2.2 -4.2V1');
  ctx.strokeStyle = PAGE;
  ctx.lineWidth = 5;
  ctx.stroke(bench);
  ctx.strokeStyle = home ? '#FFCE6B' : LINE;
  ctx.lineWidth = 1.5;
  ctx.stroke(bench);
  ctx.restore();
}

/** The traveler: the round hood, the golden scarf and two eyes */
export function drawYouIcon(ctx: Ctx, x: number, y: number, s: number, time: number, lit = true): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 26);
  glow.addColorStop(0, `rgba(255,214,130,${0.5 + Math.sin(time * 2.4) * 0.08})`);
  glow.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = glow;
  if (lit) ctx.fillRect(-26, -26, 52, 52);
  ctx.translate(0, Math.sin(time * 2.6) * 0.6);
  ctx.lineJoin = 'round';
  const hood = new Path2D('M-7.6 5C-9.2 -3.6 -5.6 -9.8 0 -9.8C5.6 -9.8 9.2 -3.6 7.6 5Z');
  const scarf = new Path2D('M-8.4 4.4C-4 7.6 4 7.6 8.4 4.4L8.8 7.6C4 10.8 -4 10.8 -8.8 7.6Z');
  ctx.strokeStyle = PAGE;
  ctx.lineWidth = 4.4;
  ctx.stroke(hood);
  ctx.stroke(scarf);
  ctx.fillStyle = LINE;
  ctx.fill(hood);
  ctx.fillStyle = '#12101C';
  ctx.beginPath();
  ctx.ellipse(0.5, -1.2, 5.3, 5.8, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#F2B23C';
  ctx.fill(scarf);
  ctx.fillStyle = '#FFE9A8';
  ctx.beginPath();
  ctx.ellipse(-1.3, -1, 1, 1.7, 0, 0, TAU);
  ctx.ellipse(2.7, -1, 1, 1.7, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Left end and middle line of the name below. Sets the font as well */
function leadSpot(ctx: Ctx, p: MapPath, x: number, y: number, w: number): { x: number; y: number; width: number } {
  ctx.font = '600 12px Cinzel, Georgia, serif';
  const width = ctx.measureText(p.leads!).width;
  const [dx, dy] = p.fromWay;
  const left = dx === 0 ? x - width / 2 : dx > 0 ? x + 28 : x - 28 - width;
  const inside = Math.max(8, Math.min(w - width - 8, left));
  // Where the page is too narrow for it, it goes under the door instead of over the room
  return { x: inside, y: y + dy * 32 + (dx !== 0 && Math.abs(inside - left) > 12 ? 24 : 0), width };
}

/** The name of the area a way leads to, at the end of its dots */
function drawLead(ctx: Ctx, p: MapPath, x: number, y: number, w: number): void {
  ctx.save();
  const { x: px, y: py } = leadSpot(ctx, p, x, y, w);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(8,10,18,0.88)';
  ctx.lineWidth = 4.5;
  ctx.strokeText(p.leads!, px, py);
  ctx.fillStyle = inkOf(p.leads!).name;
  ctx.fillText(p.leads!, px, py);
  ctx.restore();
}

export function drawGateIcon(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  const bars = new Path2D('M-4 5.4V-5.4M0 5.4V-5.4M4 5.4V-5.4M-5.4 -2.4H5.4M-5.4 2.4H5.4');
  ctx.strokeStyle = PAGE;
  ctx.lineWidth = 4.6;
  ctx.stroke(bars);
  ctx.strokeStyle = '#F08A72';
  ctx.lineWidth = 1.4;
  ctx.stroke(bars);
  ctx.restore();
}

// ---------------------------------------------------------------- words

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const overlap = (a: Box, b: Box): number =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

interface Word {
  text: string;
  x: number;
  y: number;
  font: string;
  colour: string;
  gap: number;
  area: boolean;
  width: number;
  size: number;
}

/** Puts every name where it covers as little as possible: no name may lie on another */
function placeWords(ctx: Ctx, w: number, h: number, scene: MapScene, view: MapView): Word[] {
  const { map, here } = scene;
  const X = (x: number): number => w / 2 + (x - view.x) * view.zoom;
  const Y = (y: number): number => h / 2 + (y - view.y) * view.zoom;
  const words: Word[] = [];
  const icons: Box[] = [{ x: X(here.at[0]) - 15, y: Y(here.at[1]) - 22, w: 30, h: 34 }];
  for (const r of map.rooms) {
    if (r.rest) icons.push({ x: X(r.rest[0]) - 13, y: Y(r.rest[1]) - 17, w: 26, h: 26 });
    for (const g of r.gates) icons.push({ x: X(g.x) - 7, y: Y((g.y0 + g.y1) / 2) - 9, w: 14, h: 18 });
  }
  for (const p of map.paths) {
    if (!p.leads) continue;
    const at = leadSpot(ctx, p, X(p.from[0]), Y(p.from[1]), w);
    icons.push({ x: at.x, y: at.y - 10, w: at.width, h: 20 });
  }
  const walls: Box[] = [];
  for (const r of map.rooms) {
    for (const [x, y] of r.blocks) walls.push({ x: X(x), y: Y(y), w: BLOCK * view.zoom, h: BLOCK * view.zoom });
  }
  const put = (word: Omit<Word, 'x' | 'y' | 'width'>, spots: Array<[number, number, number]>): void => {
    ctx.font = word.font;
    const width = ctx.measureText(word.text).width + word.gap * word.text.length;
    let best: [number, number] | null = null;
    let least = Infinity;
    for (const [x, y, dislike] of spots) {
      const box = { x: x - width / 2 - 3, y: y - word.size * 0.85, w: width + 6, h: word.size * 1.15 };
      let cost = dislike;
      for (const b of words) cost += overlap(box, { x: b.x - b.width / 2 - 3, y: b.y - b.size * 0.85, w: b.width + 6, h: b.size * 1.15 }) * 20;
      for (const b of icons) cost += overlap(box, b) * 8;
      for (const b of walls) cost += overlap(box, b) * (word.area ? 3 : 1);
      if (cost < least) {
        least = cost;
        best = [x, y];
      }
    }
    if (best) words.push({ ...word, width, x: best[0], y: best[1] });
  };

  const areas = new Map<string, MapRoom[]>();
  for (const r of map.rooms) areas.set(r.biome, [...(areas.get(r.biome) ?? []), r]);
  for (const [name, list] of areas) {
    const size = Math.max(14, Math.min(22, view.zoom * 6));
    const spots: Array<[number, number, number]> = [];
    for (const r of list) {
      // Near the pilgrim if there is space, so the name is on the screen when the map opens
      const far = Math.hypot(r.x + r.w / 2 - here.at[0], r.y + r.h / 2 - here.at[1]) * 3;
      for (const k of [0.5, 0.25, 0.75, 0, 1]) {
        spots.push([X(r.x + r.w * k), Y(r.y) - size * 0.9, far + Math.abs(k - 0.5) * 60]);
        spots.push([X(r.x + r.w * k), Y(r.y + r.h) + size * 2.2, far + 140 + Math.abs(k - 0.5) * 60]);
      }
      spots.push([X(r.x + r.w) + size * 6, Y(r.y + r.h / 2), far + 200], [X(r.x) - size * 6, Y(r.y + r.h / 2), far + 200]);
    }
    put({ text: name.toUpperCase(), font: `700 ${size}px Cinzel, Georgia, serif`, colour: inkOf(name).name, gap: size * 0.14, area: true, size }, spots);
  }
  const order = [...map.rooms].sort((a, b) => Number(b.id === here.room) - Number(a.id === here.room));
  for (const r of order) {
    const mine = r.id === here.room;
    const size = Math.max(11.5, Math.min(15, view.zoom * 3.6));
    const font = `600 ${size}px Cinzel, Georgia, serif`;
    ctx.font = font;
    // From afar the names of the areas are enough; the others come as the page is brought nearer
    if (r.drawn || (!mine && view.zoom < 4.4)) continue;
    const spots: Array<[number, number, number]> = [];
    const xs = r.blocks.map((b) => b[0]);
    const ys = r.blocks.map((b) => b[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs) + BLOCK, Math.min(...ys), Math.max(...ys) + BLOCK];
    for (const k of [0.5, 0.32, 0.68, 0.18, 0.82]) {
      const x = X(x0 + (x1 - x0) * k);
      const off = Math.abs(k - 0.5) * 50;
      spots.push([x, Y(y1) + size * 0.95, off], [x, Y(y1) + size * 1.7, off + 20], [x, Y(y0) - size * 0.55, off + 30], [x, Y(y0) - size * 1.2, off + 50]);
    }
    for (const k of [0.3, 0.5, 0.7]) {
      const half = ctx.measureText(r.name).width / 2 + 12;
      spots.push([X(x1) + half, Y(y0 + (y1 - y0) * k), 40], [X(x0) - half, Y(y0 + (y1 - y0) * k), 40]);
    }
    put({ text: r.name, font, colour: mine ? '#FFFFFF' : 'rgba(239,233,219,0.72)', gap: 0, area: false, size }, spots);
  }
  return words;
}

function drawWords(ctx: Ctx, words: Word[]): void {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  for (const t of words) {
    ctx.font = t.font;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${t.gap}px`;
    const x = t.x - t.width / 2;
    ctx.strokeStyle = 'rgba(8,10,18,0.88)';
    ctx.lineWidth = t.area ? 6 : 4.5;
    ctx.strokeText(t.text, x, t.y);
    ctx.fillStyle = t.colour;
    ctx.fillText(t.text, x, t.y);
  }
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.restore();
}

// ---------------------------------------------------------------- all of it

/** Everything that stands still, kept as one picture until the page moves */
let still: HTMLCanvasElement | null = null;
let stillKey = '';
let stillMap: WorldMap | null = null;

function drawStill(ctx: Ctx, w: number, h: number, scene: MapScene, view: MapView): void {
  const { map, here } = scene;
  const X = (x: number): number => w / 2 + (x - view.x) * view.zoom;
  const Y = (y: number): number => h / 2 + (y - view.y) * view.zoom;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = PAGE;
  if (!scene.clear) ctx.fillRect(0, 0, w, h);
  const mist = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, Math.max(w, h) * 0.62);
  // Over the game the middle is darkened, so the lines stand out and its edges still show
  mist.addColorStop(0, scene.clear ? 'rgba(8,10,18,0.86)' : 'rgba(46,50,74,0.5)');
  if (scene.clear) mist.addColorStop(0.6, 'rgba(8,10,18,0.7)');
  mist.addColorStop(1, scene.clear ? 'rgba(8,10,18,0.3)' : 'rgba(46,50,74,0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2 - view.x * view.zoom, h / 2 - view.y * view.zoom);
  ctx.scale(view.zoom, view.zoom);
  const near = map.rooms.filter((r) => X(r.x + r.w) > -20 && X(r.x) < w + 20 && Y(r.y + r.h) > -20 && Y(r.y) < h + 20);
  // A dim edge of rock around every room; all of it first, so that it never lies on a neighbour
  ctx.lineJoin = 'round';
  for (const r of near) {
    if (r.drawn) continue;
    ctx.strokeStyle = inkOf(r.biome).fill;
    for (const [wide, strong] of [[5, 0.16], [2.6, 0.26]]) {
      ctx.globalAlpha = strong * Math.max(0, (scene.fresh.get(r.id) ?? 1) * 2 - 1);
      ctx.lineWidth = wide;
      ctx.stroke(roomInk(r).outline);
    }
  }
  ctx.globalAlpha = 1;
  for (const p of map.paths) drawPath(ctx, p, view);
  for (const r of near) drawRoom(ctx, r, view, r.id === here.room, scene.fresh.get(r.id) ?? 1);
  drawOpenings(ctx, map, view);
  ctx.restore();
  for (const r of map.rooms) {
    for (const g of r.gates) drawGateIcon(ctx, X(g.x), Y((g.y0 + g.y1) / 2), 1);
  }
  drawWords(ctx, placeWords(ctx, w, h, scene, view));
  for (const r of map.rooms) {
    if (r.rest) drawBenchIcon(ctx, X(r.rest[0]), Y(r.rest[1]) - 4, 1.1, r.id === scene.home);
  }
}

export function drawMap(ctx: Ctx, w: number, h: number, scene: MapScene, view: MapView, time: number): void {
  const { map, here } = scene;
  const ratio = ctx.canvas.width / Math.max(1, w);
  let wet = 0;
  for (const k of scene.fresh.values()) wet += k;
  const key = [w, h, ratio, view.x.toFixed(2), view.y.toFixed(2), view.zoom.toFixed(3), wet.toFixed(3), here.room, Boolean(scene.clear)].join();
  if (key !== stillKey || stillMap !== map || !still) {
    still ??= document.createElement('canvas');
    if (still.width !== ctx.canvas.width || still.height !== ctx.canvas.height) {
      still.width = ctx.canvas.width;
      still.height = ctx.canvas.height;
    }
    const g = still.getContext('2d')!;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawStill(g, w, h, scene, view);
    stillKey = key;
    stillMap = map;
  }
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(still, 0, 0, w, h);

  const X = (x: number): number => w / 2 + (x - view.x) * view.zoom;
  const Y = (y: number): number => h / 2 + (y - view.y) * view.zoom;
  for (const p of map.paths) {
    if (p.leads) drawLead(ctx, p, X(p.from[0]), Y(p.from[1]), w);
    else if (!p.to) drawUnknownIcon(ctx, X(p.from[0]) + p.fromWay[0] * 28, Y(p.from[1]) + p.fromWay[1] * 28, 1, time);
  }
  drawYouIcon(ctx, X(here.at[0]), Y(here.at[1]) - 6, 1.15, time);
}
