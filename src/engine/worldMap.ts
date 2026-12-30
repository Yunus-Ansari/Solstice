import { getTileAt } from './physics';
import type { LevelData, RoomDoor } from './types';
import type { WorldDef, WorldProgress } from './world';

/**
 * The map of Explore. Rooms are drawn from their own tiles, so the map is always right: only
 * where each room lies on the page is decided by hand, in MAP_PLACES (in tiles, top left corner).
 */
export const MAP_PLACES: Record<string, [number, number]> = {
  'first-light': [0, 0],
  'dawnbreak-causeway': [64, -3],
  'lantern-rest': [164, -5],
  'split-caravan': [212, -3],
  'twin-minarets': [143, -69],
  'old-well': [177, 25],
  'mirror-canyon': [-120, -11],
  'mirage-thermals': [-184, -44],
  'starfall-vault': [-86, -51],
  'skyway-relay': [-14, -97],
  'dust-cellar': [-50, 40],
  'hollow-gate': [92, 97],
};

export type Point = [number, number];

export interface MapRoom {
  id: string;
  name: string;
  biome: string;
  /** Top left corner on the page, and the size, in tiles */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Outlines of everything that can be walked, on the page */
  shapes: Point[][];
  /** Middle of the open space, for the name */
  middle: Point;
  rest: Point | null;
  /** Gates inside the room that are still shut */
  gates: Array<{ x: number; y0: number; y1: number }>;
}

export interface MapPath {
  from: Point;
  /** The way the door looks: the path leaves the room in this direction */
  fromWay: Point;
  to: Point | null;
  toWay: Point;
  biome: string;
}

export interface WorldMap {
  rooms: MapRoom[];
  /** Ways between two rooms that lie apart, and ways nobody has gone yet (`to` is null) */
  paths: MapPath[];
}

const WAYS: Record<RoomDoor['side'], Point> = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] };

/** Where a door sits on the edge of its room, on the page */
export function doorPoint(room: LevelData, d: RoomDoor, [x, y]: Point): Point {
  const cx = x + (d.c0 + d.c1 + 1) / 2;
  const cy = y + (d.r0 + d.r1 + 1) / 2;
  if (d.side === 'left') return [x, cy];
  if (d.side === 'right') return [x + room.cols, cy];
  return d.side === 'top' ? [cx, y] : [cx, y + room.rows];
}

const isRock = (t: string): boolean => t === 'UNIVERSAL_SOLID' || t === 'SEALED_GATE';

/**
 * The cells of a room that can be walked from its doors. Cracked walls that still stand keep
 * what lies behind them off the map, so it never gives a secret away.
 */
export function openCells(room: LevelData, broken: ReadonlySet<string>): boolean[][] {
  const { rows, cols } = room;
  const open = Array.from({ length: rows }, () => new Array<boolean>(cols).fill(false));
  const queue: Point[] = [];
  const visit = (c: number, r: number): void => {
    if (c < 0 || r < 0 || c >= cols || r >= rows || open[r][c]) return;
    const t = getTileAt(room, c, r);
    if (isRock(t) || (t === 'BREAKABLE_WALL' && !broken.has(`${room.id}:${c},${r}`))) return;
    open[r][c] = true;
    queue.push([c, r]);
  };
  for (const d of room.room?.doors ?? []) visit(d.c0, d.r0);
  while (queue.length > 0) {
    const [c, r] = queue.pop()!;
    visit(c + 1, r);
    visit(c - 1, r);
    visit(c, r + 1);
    visit(c, r - 1);
  }
  // Small ledges would only be specks of ink at this size
  const seen = open.map((line) => line.slice());
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (seen[r][c]) continue;
      const lump: Point[] = [[c, r]];
      seen[r][c] = true;
      let edge = false;
      let hidden = false;
      for (let i = 0; i < lump.length; i++) {
        const [a, b] = lump[i];
        if (a === 0 || b === 0 || a === cols - 1 || b === rows - 1) edge = true;
        if (!isRock(getTileAt(room, a, b))) hidden = true;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (seen[b + dy]?.[a + dx] === false) {
            seen[b + dy][a + dx] = true;
            lump.push([a + dx, b + dy]);
          }
        }
      }
      if (!edge && !hidden && lump.length <= 14) for (const [a, b] of lump) open[b][a] = true;
    }
  }
  return open;
}

/** Walks around the open cells and returns every outline, corners only */
export function traceOutlines(open: boolean[][]): Point[][] {
  const at = (c: number, r: number): boolean => open[r]?.[c] ?? false;
  // Each edge runs with the open side on its right
  const next = new Map<string, Point[]>();
  const add = (a: Point, b: Point): void => {
    const k = a.join();
    const list = next.get(k);
    if (list) list.push(b);
    else next.set(k, [b]);
  };
  open.forEach((line, r) =>
    line.forEach((o, c) => {
      if (!o) return;
      if (!at(c, r - 1)) add([c, r], [c + 1, r]);
      if (!at(c + 1, r)) add([c + 1, r], [c + 1, r + 1]);
      if (!at(c, r + 1)) add([c + 1, r + 1], [c, r + 1]);
      if (!at(c - 1, r)) add([c, r + 1], [c, r]);
    })
  );
  const shapes: Point[][] = [];
  for (const [key, list] of next) {
    while (list.length > 0) {
      const start = key.split(',').map(Number) as Point;
      const shape: Point[] = [];
      let here = start;
      for (;;) {
        const to = next.get(here.join())?.pop();
        if (!to) break;
        const before = shape[shape.length - 1];
        // Straight on: the point in between is not a corner
        if (before && (before[0] === here[0]) === (here[0] === to[0]) && (before[1] === here[1]) === (here[1] === to[1])) shape.pop();
        shape.push(here);
        here = to;
        if (here[0] === start[0] && here[1] === start[1]) break;
      }
      shapes.push(shape);
    }
  }
  return shapes;
}

/** Everything the traveler has walked through so far */
export function buildWorldMap(def: WorldDef, progress: Pick<WorldProgress, 'visited' | 'broken' | 'opened'>): WorldMap {
  const known = new Set(progress.visited.filter((id) => def.rooms[id] && MAP_PLACES[id]));
  const broken = new Set(progress.broken);
  const rooms: MapRoom[] = [];
  const paths: MapPath[] = [];
  for (const id of known) {
    const room = def.rooms[id];
    const place = MAP_PLACES[id];
    const [x, y] = place;
    const open = openCells(room, broken);
    let n = 0;
    let sx = 0;
    let sy = 0;
    let rest: Point | null = null;
    const gates = new Map<number, { x: number; y0: number; y1: number }>();
    room.tiles.forEach((line, r) =>
      line.forEach((t, c) => {
        if (open[r][c]) {
          n++;
          sx += c;
          sy += r;
        }
        if (t === 'CHECKPOINT') rest = [x + c + 0.5, y + r + 0.5];
        if (t === 'LOCKED_GATE' && !progress.opened.includes(id)) {
          const g = gates.get(c);
          if (g) g.y1 = y + r + 1;
          else gates.set(c, { x: x + c + 0.5, y0: y + r, y1: y + r + 1 });
        }
      })
    );
    rooms.push({
      id,
      name: room.name,
      biome: room.room!.biome,
      x,
      y,
      w: room.cols,
      h: room.rows,
      shapes: traceOutlines(open).map((s) => s.map(([a, b]): Point => [x + a, y + b])),
      middle: [x + sx / Math.max(1, n), y + sy / Math.max(1, n)],
      rest,
      gates: [...gates.values()],
    });
    for (const d of room.room!.doors) {
      const link = def.links[`${id}:${d.id}`];
      if (!link) continue;
      const from = doorPoint(room, d, place);
      const other = def.rooms[link.room];
      const base = { from, fromWay: WAYS[d.side], biome: room.room!.biome };
      if (!known.has(link.room)) {
        paths.push({ ...base, to: null, toWay: [0, 0] });
        continue;
      }
      // Each way between two rooms is drawn once
      if (id > link.room) continue;
      const e = other.room!.doors.find((q) => q.id === link.door)!;
      const to = doorPoint(other, e, MAP_PLACES[link.room]);
      if (Math.hypot(to[0] - from[0], to[1] - from[1]) > 2) paths.push({ ...base, to, toWay: WAYS[e.side] });
    }
  }
  return { rooms, paths };
}
