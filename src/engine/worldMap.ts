import { getTileAt, isWater } from './physics';
import type { LevelData, RoomDoor, TileType } from './types';
import type { WorldDef, WorldProgress } from './world';

/**
 * The map of Explore. Rooms are drawn from their own tiles, so the map is always right: only
 * where each room lies on the page is decided by hand, in MAP_PLACES (in tiles, top left corner).
 */
export const MAP_PLACES: Record<string, [number, number]> = {
  'first-light': [0, 0],
  'dawnbreak-causeway': [64, -3],
  'lantern-rest': [196, -5],
  'split-caravan': [244, -3],
  'twin-minarets': [175, -69],
  'old-well': [209, 25],
  'mirror-canyon': [-120, -11],
  'mirage-thermals': [-184, -44],
  'starfall-vault': [-86, -51],
  'skyway-relay': [-14, -97],
  'dust-cellar': [-50, 40],
  'hollow-gate': [92, 97],
  undertow: [-10, 84],
  evenfall: [74, -25],
};

export type Point = [number, number];

export interface MapRoom {
  id: string;
  name: string;
  biome: string;
  /** Only known from the mapmaker's map: nobody has been there yet */
  drawn: boolean;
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
  /** Ledges and blocks to stand on. Those of one reality are marked, so the map can colour them */
  ledges: Array<{ from: Point; to: Point; of: 'both' | 'sun' | 'moon' }>;
  /** Water, one entry for each row of a pool; `top` is the surface */
  water: Array<{ x0: number; x1: number; y: number; top: boolean }>;
  /** Columns of warm air */
  lifts: Array<{ x: number; y0: number; y1: number }>;
  /** Where the ground is below the middle of the room */
  floor: Point;
  /** Corners of the squares of BLOCK tiles that hold any open space, to keep words off them */
  blocks: Point[];
}

/** Two rooms that lie side by side share this doorway */
export interface MapOpening {
  at: Point;
  way: Point;
  /** How wide the doorway is, in tiles */
  size: number;
  biome: string;
}

export const BLOCK = 6;

export interface MapPath {
  from: Point;
  /** The way the door looks: the path leaves the room in this direction */
  fromWay: Point;
  to: Point | null;
  toWay: Point;
  biome: string;
  /** On the map of one area: the area this way leads to, when that is known but not drawn */
  leads?: string;
}

export interface WorldMap {
  rooms: MapRoom[];
  /** Ways between two rooms that lie apart, and ways nobody has gone yet (`to` is null) */
  paths: MapPath[];
  openings: MapOpening[];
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
  // A ledge one tile thick is a line on the map, not a tooth in the wall
  const thin: Point[] = [];
  for (let r = 1; r < rows - 1; r++) {
    for (let c = 1; c < cols - 1; c++) {
      if (!open[r][c] && open[r - 1][c] && open[r + 1][c] && isRock(getTileAt(room, c, r))) thin.push([c, r]);
    }
  }
  for (const [c, r] of thin) open[r][c] = true;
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

type Standing = MapRoom['ledges'][number]['of'];
const standing = (t: string): Standing | null =>
  t === 'SOLAR_SOLID' || t === 'SHADOW_GAP' ? 'sun' : t === 'ECLIPSE_SOLID' || t === 'SUN_DOOR' || t === 'RUIN_STONE' ? 'moon' : t === 'CRUMBLE_BLOCK' || isRock(t) ? 'both' : null;

/** What stands inside the open part of a room, as lines and rows, on the page */
function furnish(room: LevelData, open: boolean[][], [x, y]: Point): Pick<MapRoom, 'ledges' | 'water' | 'lifts'> {
  const at = (c: number, r: number): string => (open[r]?.[c] ? getTileAt(room, c, r) : 'EMPTY');
  const ledges: MapRoom['ledges'] = [];
  const water: MapRoom['water'] = [];
  const lifts: MapRoom['lifts'] = [];
  for (let r = 0; r < room.rows; r++) {
    for (let c = 0; c < room.cols; c++) {
      const t = at(c, r);
      const of = standing(t);
      if (of && standing(at(c, r - 1)) !== of && standing(at(c - 1, r)) !== of) {
        let c1 = c + 1;
        while (standing(at(c1, r)) === of && standing(at(c1, r - 1)) !== of) c1++;
        let r1 = r + 1;
        while (standing(at(c, r1)) === of) r1++;
        // A single column is a wall to climb or shift through: it is drawn standing up
        if (c1 - c === 1 && r1 - r > 1) ledges.push({ from: [x + c + 0.5, y + r], to: [x + c + 0.5, y + r1], of });
        else ledges.push({ from: [x + c, y + r + 0.3], to: [x + c1, y + r + 0.3], of });
      }
      if (isWater(t as TileType) && at(c - 1, r) !== t) {
        let c1 = c + 1;
        while (at(c1, r) === t) c1++;
        water.push({ x0: x + c, x1: x + c1, y: y + r, top: at(c, r - 1) !== t });
      }
      if (t === 'THERMAL_UPDRAFT' && at(c, r - 1) !== t) {
        let r1 = r + 1;
        while (at(c, r1) === t) r1++;
        lifts.push({ x: x + c + 0.5, y0: y + r, y1: y + r1 });
      }
    }
  }
  return { ledges, water, lifts };
}

/** Columns that stand side by side are one gate, such as a grate in the floor */
function joinGates(columns: MapRoom['gates']): MapRoom['gates'] {
  const joined: Array<MapRoom['gates'][number] & { last: number }> = [];
  for (const g of columns.sort((a, b) => a.x - b.x)) {
    const before = joined.find((j) => g.x - j.last === 1 && j.y0 < g.y1 && g.y0 < j.y1);
    if (!before) {
      joined.push({ ...g, last: g.x });
      continue;
    }
    before.x += 0.5;
    before.last = g.x;
    before.y0 = Math.min(before.y0, g.y0);
    before.y1 = Math.max(before.y1, g.y1);
  }
  return joined.map(({ x, y0, y1 }) => ({ x, y0, y1 }));
}

function blocksOf(open: boolean[][]): Point[] {
  const blocks = new Map<string, Point>();
  open.forEach((line, r) =>
    line.forEach((o, c) => {
      const p: Point = [c - (c % BLOCK), r - (r % BLOCK)];
      if (o) blocks.set(p.join(), p);
    })
  );
  return [...blocks.values()];
}

/** The floor under the middle of the room: the lowest open tile near it */
function floorOf(open: boolean[][], middle: number): Point {
  const c = Math.max(0, Math.min(open[0].length - 1, Math.round(middle)));
  for (let r = open.length - 1; r >= 0; r--) if (open[r][c]) return [c + 0.5, r + 1];
  return [c + 0.5, open.length];
}

/**
 * The map as the traveler has it. An area is on it once its mapmaker has given the map: rooms that
 * were walked are drawn in full, the others only as the mapmaker's dotted outline.
 */
export function buildWorldMap(
  def: WorldDef,
  progress: Pick<WorldProgress, 'visited' | 'broken' | 'opened' | 'maps'>,
  area?: string
): WorldMap {
  const been = new Set(progress.visited.filter((id) => def.rooms[id] && MAP_PLACES[id]));
  // With an area, only its own rooms are drawn
  const known = new Set(
    Object.keys(MAP_PLACES).filter((id) => {
      const biome = def.rooms[id]?.room?.biome;
      return biome !== undefined && progress.maps.includes(biome) && (!area || biome === area);
    })
  );
  const broken = new Set(progress.broken);
  const rooms: MapRoom[] = [];
  const paths: MapPath[] = [];
  const openings: MapOpening[] = [];
  for (const id of known) {
    const room = def.rooms[id];
    const place = MAP_PLACES[id];
    const [x, y] = place;
    const open = openCells(room, broken);
    const drawn = !been.has(id);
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
      drawn,
      x,
      y,
      w: room.cols,
      h: room.rows,
      shapes: traceOutlines(open).map((s) => s.map(([a, b]): Point => [x + a, y + b])),
      middle: [x + sx / Math.max(1, n), y + sy / Math.max(1, n)],
      rest: drawn ? null : rest,
      gates: drawn ? [] : joinGates([...gates.values()]),
      ...(drawn ? { ledges: [], water: [], lifts: [] } : furnish(room, open, place)),
      floor: ((f): Point => [x + f[0], y + f[1]])(floorOf(open, sx / Math.max(1, n))),
      blocks: blocksOf(open).map(([a, b]): Point => [x + a, y + b]),
    });
    for (const d of room.room!.doors) {
      const link = def.links[`${id}:${d.id}`];
      if (!link) continue;
      const from = doorPoint(room, d, place);
      const other = def.rooms[link.room];
      const base = { from, fromWay: WAYS[d.side], biome: room.room!.biome };
      if (!known.has(link.room)) {
        if (drawn) continue;
        paths.push({ ...base, to: null, toWay: [0, 0], ...(been.has(link.room) ? { leads: other.room!.biome } : {}) });
        continue;
      }
      // Each way between two rooms is drawn once
      if (id > link.room) continue;
      const e = other.room!.doors.find((q) => q.id === link.door)!;
      const to = doorPoint(other, e, MAP_PLACES[link.room]);
      if (Math.hypot(to[0] - from[0], to[1] - from[1]) > 2) paths.push({ ...base, to, toWay: WAYS[e.side] });
      else openings.push({ at: from, way: base.fromWay, size: Math.max(d.c1 - d.c0, d.r1 - d.r0) + 1, biome: base.biome });
    }
  }
  return { rooms, paths, openings };
}
