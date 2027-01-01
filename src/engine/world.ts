import { CHAR_TO_TILE } from '../levels/levelSchema';
import { TILE_SIZE } from './constants';
import { getTileAt, overlapsSolid } from './physics';
import type { DoorSide, LevelData, PlayerState, Reality, RoomDoor, TileType } from './types';

export const MAX_HEARTS = 4;
/** Seconds the player can't be hurt again after losing a heart */
export const HURT_INVULN = 1.2;
export const DOOR_FADE_OUT = 0.16;
export const DOOR_FADE_IN = 0.22;
export const ROOM_BANNER_TIME = 2.2;
/** How close to the middle of a bench or a lever counts as beside it */
export const BENCH_REACH = 34;
/** Seconds a message such as "a gate opens" stays */
export const NOTICE_TIME = 3.6;

export interface WorldRoomSource {
  id: string;
  name: string;
  biome: string;
  rows: string[];
}

/** What opens the gates inside rooms. A gate, once open, stays open for good */
export interface GateRules {
  /** Room with the lever -> room whose gate it opens */
  levers: Record<string, string>;
  /** Rooms whose gate opens when all of their lamps burn */
  lamps: string[];
  /** Room -> doors behind its gate. Whoever comes in that way finds the gate open */
  behind: Record<string, string[]>;
}

export interface WorldDef {
  startRoom: string;
  rooms: Record<string, LevelData>;
  /** "room:door" -> where it leads */
  links: Record<string, { room: string; door: string }>;
  shardsTotal: number;
  gates: GateRules;
}

export interface WorldProgress {
  v: 1;
  /** Room to resume in, and the door last entered through (null = rest point / spawn) */
  room: string;
  door: string | null;
  rest: { room: string; col: number; row: number };
  hearts: number;
  visited: string[];
  /** "room:col,row" keys */
  shards: string[];
  broken: string[];
  /** Rooms whose gate has been opened */
  opened: string[];
  /** Lamps lit, as "room:col,row" keys */
  lamps: string[];
  /** Areas the mapmaker has given the map of */
  maps: string[];
  timeMs: number;
  deaths: number;
  /** When the player last chose to start over (0 = never), so an older save can't bring it back */
  restartedAt: number;
}

export interface Arrival {
  col: number;
  row: number;
  facing: 1 | -1;
}

function sideOf(d: Omit<RoomDoor, 'side'>, cols: number, rows: number): DoorSide | null {
  if (d.r0 === 0) return 'top';
  if (d.r1 === rows - 1) return 'bottom';
  if (d.c0 === 0) return 'left';
  if (d.c1 === cols - 1) return 'right';
  return null;
}

export function parseRoom(src: WorldRoomSource): LevelData {
  const cols = src.rows[0]?.length ?? 0;
  const found = new Map<string, Omit<RoomDoor, 'side'>>();
  const tiles: TileType[][] = src.rows.map((line, r) => {
    if (line.length !== cols) {
      throw new Error(`Room "${src.id}" row ${r} has length ${line.length}, expected ${cols}`);
    }
    return Array.from(line).map((ch, c) => {
      if (ch >= '1' && ch <= '9') {
        const d = found.get(ch);
        if (!d) {
          found.set(ch, { id: ch, c0: c, r0: r, c1: c, r1: r });
        } else {
          d.c0 = Math.min(d.c0, c);
          d.c1 = Math.max(d.c1, c);
          d.r1 = Math.max(d.r1, r);
        }
        return 'DOOR';
      }
      const tile = CHAR_TO_TILE[ch];
      if (!tile) throw new Error(`Room "${src.id}" has unknown tile "${ch}" at (${c}, ${r})`);
      return tile;
    });
  });

  // A gate that touches the edge leads out of the world: it never opens
  const sealed: Array<[number, number]> = [];
  tiles.forEach((line, r) =>
    line.forEach((t, c) => {
      if (t === 'LOCKED_GATE' && (r === 0 || c === 0 || r === tiles.length - 1 || c === cols - 1)) sealed.push([c, r]);
    })
  );
  while (sealed.length > 0) {
    const [c, r] = sealed.pop()!;
    if (tiles[r]?.[c] !== 'LOCKED_GATE') continue;
    tiles[r][c] = 'SEALED_GATE';
    sealed.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]);
  }

  const doors: RoomDoor[] = [];
  for (const d of found.values()) {
    const side = sideOf(d, cols, tiles.length);
    if (!side) throw new Error(`Room "${src.id}" door ${d.id} is not on the room edge`);
    doors.push({ ...d, side });
  }

  return {
    id: src.id,
    name: src.name,
    subtitle: src.biome,
    startingReality: 'solar',
    cols,
    rows: tiles.length,
    tiles,
    isScrolling: true,
    room: { biome: src.biome, doors },
  };
}

export function isShardTile(t: TileType): boolean {
  return t === 'SHARD_SOLAR' || t === 'SHARD_ECLIPSE' || t === 'SHARD_UNIVERSAL';
}

export function buildWorld(
  startRoom: string,
  sources: WorldRoomSource[],
  linkList: Array<[string, string, string, string]>,
  gates: GateRules = { levers: {}, lamps: [], behind: {} }
): WorldDef {
  const rooms: Record<string, LevelData> = {};
  let shardsTotal = 0;
  for (const src of sources) {
    const room = parseRoom(src);
    rooms[src.id] = room;
    for (const row of room.tiles) for (const t of row) if (isShardTile(t)) shardsTotal++;
  }
  const links: WorldDef['links'] = {};
  for (const [ra, da, rb, db] of linkList) {
    links[`${ra}:${da}`] = { room: rb, door: db };
    links[`${rb}:${db}`] = { room: ra, door: da };
  }
  return { startRoom, rooms, links, shardsTotal, gates };
}

/**
 * Where the player stands after coming in through a door. `heading` picks the side of the
 * hole when climbing up out of a floor.
 */
export function arrivalAt(room: LevelData, doorId: string, heading: 1 | -1 = 1): Arrival | null {
  const d = room.room?.doors.find((x) => x.id === doorId);
  if (!d) return null;
  if (d.side === 'left') return { col: d.c1 + 2, row: d.r1, facing: 1 };
  if (d.side === 'right') return { col: d.c0 - 2, row: d.r1, facing: -1 };
  if (d.side === 'top') return { col: Math.floor((d.c0 + d.c1) / 2), row: d.r1 + 1, facing: 1 };
  // Climbing up out of a floor opening: stand on the first firm ground beside the hole
  const sides: Array<1 | -1> = heading === 1 ? [1, -1] : [-1, 1];
  for (let r = d.r0; r >= 0; r--) {
    for (const facing of sides) {
      const col = facing === 1 ? d.c1 + 1 : d.c0 - 1;
      if (getTileAt(room, col, r) === 'EMPTY' && getTileAt(room, col, r + 1) === 'UNIVERSAL_SOLID') {
        return { col, row: r, facing };
      }
    }
  }
  return null;
}

/** The door the player's centre is inside, if any. */
export function doorUnderPlayer(room: LevelData, p: PlayerState): RoomDoor | null {
  if (!room.room) return null;
  const col = Math.floor((p.x + p.w / 2) / TILE_SIZE);
  const row = Math.floor((p.y + p.h / 2) / TILE_SIZE);
  return (
    room.room.doors.find((d) => col >= d.c0 && col <= d.c1 && row >= d.r0 && row <= d.r1) ?? null
  );
}

/**
 * True when the player stands on ordinary stone and would not be inside a wall in either
 * reality, so it is always safe to put them back here after a fall or a spike.
 */
export function isSafeGround(level: LevelData, p: PlayerState): boolean {
  if (!p.grounded) return false;
  const footRow = Math.floor((p.y + p.h + 2) / TILE_SIZE);
  const c0 = Math.floor(p.x / TILE_SIZE);
  const c1 = Math.floor((p.x + p.w - 0.001) / TILE_SIZE);
  for (let c = c0; c <= c1; c++) {
    if (getTileAt(level, c, footRow) !== 'UNIVERSAL_SOLID') return false;
  }
  const other: Reality[] = ['solar', 'eclipse'];
  return other.every((re) => !overlapsSolid(level, p.x, p.y, p.w, p.h, re));
}

export function createWorldProgress(def: WorldDef): WorldProgress {
  const start = def.rooms[def.startRoom];
  let rest = { room: def.startRoom, col: 2, row: start.rows - 4 };
  start.tiles.forEach((row, r) =>
    row.forEach((t, c) => {
      if (t === 'SPAWN') rest = { room: def.startRoom, col: c, row: r };
    })
  );
  return {
    v: 1,
    room: def.startRoom,
    door: null,
    rest,
    hearts: MAX_HEARTS,
    visited: [def.startRoom],
    shards: [],
    broken: [],
    opened: [],
    lamps: [],
    maps: [],
    timeMs: 0,
    deaths: 0,
    restartedAt: 0,
  };
}

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
const count = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;

/** The room's rest lantern: used when a saved one has moved because the room was redesigned. */
function findRest(room: LevelData): WorldProgress['rest'] | null {
  for (let row = 0; row < room.rows; row++) {
    const col = room.tiles[row].indexOf('CHECKPOINT');
    if (col >= 0) return { room: room.id, col, row };
  }
  return null;
}

export interface Lever {
  x: number;
  floorY: number;
  /** The room whose gate it opens */
  opens: string;
}

export function findLever(def: WorldDef, room: LevelData): Lever | null {
  const opens = def.gates.levers[room.id];
  if (!opens) return null;
  for (let row = 0; row < room.rows; row++) {
    const col = room.tiles[row].indexOf('LEVER');
    if (col >= 0) return { x: (col + 0.5) * TILE_SIZE, floorY: (row + 1) * TILE_SIZE, opens };
  }
  return null;
}

/** Keys of every lamp in a room */
export function lampsOf(room: LevelData): string[] {
  const keys: string[] = [];
  room.tiles.forEach((line, r) =>
    line.forEach((t, c) => {
      if (t === 'LAMP') keys.push(`${room.id}:${c},${r}`);
    })
  );
  return keys;
}

export interface Bench {
  /** Middle of the seat, and the floor it stands on, in world pixels */
  x: number;
  floorY: number;
  lanternX: number;
  col: number;
  row: number;
}

/** Every rest lantern gets a bench, on whichever side has open floor and room to stand. */
export function findBench(room: LevelData): Bench | null {
  const lantern = findRest(room);
  if (!lantern) return null;
  const { col, row } = lantern;
  const clear = (c: number) =>
    getTileAt(room, c, row + 1) === 'UNIVERSAL_SOLID' &&
    [row, row - 1, row - 2].every((r) => getTileAt(room, c, r) === 'EMPTY');
  // The third tile keeps walls and platforms from crowding the end of the bench
  const side = [1, -1].find((s) => [1, 2, 3].every((n) => clear(col + s * n)));
  if (!side) return null;
  const lanternX = (col + 0.5) * TILE_SIZE;
  return { x: lanternX + side * 1.6 * TILE_SIZE, floorY: (row + 1) * TILE_SIZE, lanternX, col, row };
}

/** Accepts anything read from storage; returns null when it can't be continued from. */
export function sanitizeWorldProgress(def: WorldDef, raw: unknown): WorldProgress | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<WorldProgress>;
  if (p.v !== 1 || typeof p.room !== 'string' || !def.rooms[p.room]) return null;

  const fresh = createWorldProgress(def);
  const restRoom = p.rest && typeof p.rest.room === 'string' ? def.rooms[p.rest.room] : undefined;
  const restTile = restRoom ? restRoom.tiles[p.rest!.row]?.[p.rest!.col] : undefined;
  const rest =
    restTile === 'CHECKPOINT' || restTile === 'SPAWN'
      ? { ...p.rest! }
      : (restRoom && findRest(restRoom)) || fresh.rest;

  // Drop keys whose tile has moved or gone since the save was made
  const keepKeys = (list: unknown, ok: (t: TileType) => boolean): string[] =>
    [...new Set(strings(list))].filter((key) => {
      const m = /^(.+):(\d+),(\d+)$/.exec(key);
      const tile = m ? def.rooms[m[1]]?.tiles[Number(m[3])]?.[Number(m[2])] : undefined;
      return tile !== undefined && ok(tile);
    });

  const door = typeof p.door === 'string' && arrivalAt(def.rooms[p.room], p.door) ? p.door : null;
  return {
    v: 1,
    // Without a usable door there is nowhere sensible to stand except the rest point
    room: door ? p.room : rest.room,
    door,
    rest,
    hearts: Math.max(1, Math.min(MAX_HEARTS, Math.round(count(p.hearts)) || MAX_HEARTS)),
    visited: [...new Set([def.startRoom, p.room, ...strings(p.visited)])].filter((r) => def.rooms[r]),
    shards: keepKeys(p.shards, isShardTile),
    broken: keepKeys(p.broken, (t) => t === 'BREAKABLE_WALL'),
    opened: [...new Set(strings(p.opened))].filter((r) => def.rooms[r]),
    lamps: keepKeys(p.lamps, (t) => t === 'LAMP'),
    maps: [...new Set(strings(p.maps))].filter((m) => Object.values(def.rooms).some((r) => r.room!.biome === m)),
    timeMs: count(p.timeMs),
    deaths: Math.round(count(p.deaths)),
    restartedAt: count(p.restartedAt),
  };
}

/**
 * Joins the progress of two devices. Nothing found on either is lost; the traveler stands where
 * they played longest. After starting over, only progress made since then counts.
 */
export function mergeWorldProgress(a: WorldProgress | null, b: WorldProgress | null): WorldProgress | null {
  if (!a || !b) return a ?? b;
  if (a.restartedAt !== b.restartedAt) return a.restartedAt > b.restartedAt ? a : b;
  const far = b.timeMs > a.timeMs ? b : a;
  const both = (x: string[], y: string[]): string[] => [...new Set([...x, ...y])];
  return {
    ...far,
    visited: both(a.visited, b.visited),
    shards: both(a.shards, b.shards),
    broken: both(a.broken, b.broken),
    opened: both(a.opened, b.opened),
    lamps: both(a.lamps, b.lamps),
    maps: both(a.maps, b.maps),
  };
}
