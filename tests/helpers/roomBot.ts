import { FIXED_DT, TILE_SIZE } from '../../src/engine/constants';
import { createPlayerAt, stepPlayerPhysics } from '../../src/engine/physics';
import type { CrumbleBlockState, DashOrbState, InputState, LevelData, PlayerState, Reality } from '../../src/engine/types';
import { RUINS_STAND, stepRuins } from '../../src/engine/ruins';
import { crownOf, statuesOf, createStatues } from '../../src/engine/statues';
import { doorUnderPlayer } from '../../src/engine/world';

export interface Move {
  x: -1 | 0 | 1;
  jump: boolean;
  shift: boolean;
  dash: boolean;
  /** Waits on a statue until it has walked to its other end: 1 from the first to the last, -1 back */
  ride?: 1 | -1;
}

// Exactly what the phone controls offer: left, right, jump, shift, dash (sideways only)
const MOVES: Move[] = [];
for (const x of [1, -1, 0] as const) {
  MOVES.push({ x, jump: false, shift: false, dash: false });
  MOVES.push({ x, jump: true, shift: false, dash: false });
  MOVES.push({ x, jump: false, shift: true, dash: false });
  if (x !== 0) MOVES.push({ x, jump: false, shift: false, dash: true });
}
export const TICKS_PER_MOVE = 6;

interface Node {
  p: PlayerState;
  reality: Reality;
  held: boolean;
  /** How far the ruins of the room have come, see stepRuins */
  ruins: number;
  from?: Node;
  move?: Move;
}

const clonePlayer = (p: PlayerState): PlayerState => ({ ...p, scarf: [] });

function keyOf(n: Node): string {
  const { p } = n;
  return [
    Math.round(p.x / 10),
    Math.round(p.y / 10),
    Math.round(p.vx / 140),
    Math.round(p.vy / 160),
    p.grounded ? 1 : 0,
    p.dashAvailable ? 1 : 0,
    p.dashTimer > 0 ? 1 : 0,
    n.held ? 1 : 0,
    n.reality === 'solar' ? 1 : 0,
    // Standing still to wait for the ruins is a step forward too, so it is counted move by move
    p.grounded && Math.abs(p.vx) < 20 ? Math.round(n.ruins * 12) : Math.floor(n.ruins * 4),
  ].join(',');
}

export interface BotStart {
  col: number;
  row: number;
  reality: Reality;
}

export interface BotResult {
  doors: Set<string>;
  /** The moves that led to each door */
  routes: Map<string, Move[]>;
  shards: Set<string>;
  /** Levers and lamps the bot got to, as "col,row" */
  touched: Set<string>;
  /** One start per tile and reality the bot was able to stand on */
  stands: BotStart[];
  states: number;
}

export const spotKey = (s: BotStart): string => `${s.col},${s.row},${s.reality}`;

/**
 * Every place the bot can stand from which it can't get back to a door. A spot counts as fine
 * once it leads to a door or to another spot already known to be fine, so long climbs are proven
 * one step at a time.
 */
export function findTraps(room: LevelData, start: BotStart): { stands: number; traps: BotStart[] } {
  const { stands } = exploreRoom(room, start, { exhaust: true, maxStates: 15000 });
  const fine = new Set<string>();
  let left = stands;
  for (const maxStates of [300, 2000, 12000]) {
    let before = -1;
    while (left.length > 0 && left.length !== before) {
      before = left.length;
      left = left.filter((s) => {
        let ok = false;
        const res = exploreRoom(room, s, {
          stopAtAnyDoor: true,
          maxStates,
          stopAt: fine,
          reachedStop: () => (ok = true),
        });
        if (ok || res.doors.size > 0) fine.add(spotKey(s));
        return !fine.has(spotKey(s));
      });
    }
  }
  return { stands: stands.length, traps: left };
}

/**
 * Explores a room with the game's real physics, always continuing from the least-visited spot
 * so it spreads out quickly. Enemies are ignored (they can be waited out); spikes, pits and
 * shattering end a branch.
 */
export function exploreRoom(
  room: LevelData,
  start: BotStart,
  opts: {
    noDash?: boolean;
    /** Stay on the side it starts on */
    noShift?: boolean;
    /** As if the statues never woke: they stay where they are at first */
    noRide?: boolean;
    /** As if the ruins never rose again */
    noRuins?: boolean;
    maxStates?: number;
    stopAtAnyDoor?: boolean;
    exhaust?: boolean;
    /** Leave the gates inside the room shut. Without this the bot finds them open */
    gatesShut?: boolean;
    /** Stop as soon as the bot stands on one of these spots (see spotKey) */
    stopAt?: Set<string>;
    reachedStop?: () => void;
  } = {}
): BotResult {
  const crumbleMap = new Map<string, CrumbleBlockState>();
  if (!opts.gatesShut) {
    crumbleMap.set('__gates_open__', { key: '__gates_open__', col: -1, row: -1, state: 'broken', timer: 999999 });
  }
  const orbs: DashOrbState[] = [];
  const shardTiles: Array<{ key: string; col: number; row: number; tile: string }> = [];
  room.tiles.forEach((row, r) =>
    row.forEach((t, c) => {
      const key = `${c},${r}`;
      if (t === 'BREAKABLE_WALL') {
        crumbleMap.set(key, { key, col: -1, row: -1, state: 'broken', timer: 999999 });
      }
      if (t === 'DASH_ORB') orbs.push({ key, col: c, row: r, active: true, respawnTimer: 0 });
      if (t.startsWith('SHARD_')) shardTiles.push({ key, col: c, row: r, tile: t });
    })
  );
  const doorTotal = room.room?.doors.length ?? 0;
  const res: BotResult = { doors: new Set(), routes: new Map(), shards: new Set(), touched: new Set(), stands: [], states: 0 };
  const moves = MOVES.filter((m) => !(opts.noDash && m.dash) && !(opts.noShift && m.shift));
  const maxStates = opts.maxStates ?? 60000;

  // A statue comes to both of its ends, and one can wait for it. So to the bot it is at both
  const statues = createStatues(room.id, 'solar').map((s, i) => {
    const way = (statuesOf(room.id)[i].to - statuesOf(room.id)[i].from) * TILE_SIZE;
    const first = crownOf(s);
    const last = { ...first, x0: first.x0 + way, x1: first.x1 + way };
    return { way, first, last, asleep: crownOf(createStatues(room.id, 'solar', start.col)[i]) };
  });
  const platforms = statues.flatMap((s) => (opts.noRide ? [s.asleep] : [s.first, s.last]));

  const seen = new Set<string>();
  const stood = new Set<string>();
  // levels[k] = waiting nodes whose spot had been expanded k times when they were queued
  const levels: Node[][] = [];
  let stopped = false;
  const visits = new Map<string, number>();
  const spotOf = (n: Node) =>
    `${Math.floor((n.p.x + 10) / TILE_SIZE)},${Math.floor((n.p.y + 14) / TILE_SIZE)},${n.reality}`;
  const push = (n: Node) => {
    const key = keyOf(n);
    if (seen.has(key)) return;
    seen.add(key);
    const spot = spotOf(n);
    if (n.p.grounded && opts.stopAt?.has(spot)) stopped = true;
    if (n.p.grounded && !stood.has(spot)) {
      stood.add(spot);
      res.stands.push({
        col: Math.floor((n.p.x + 10) / TILE_SIZE),
        row: Math.floor((n.p.y + 14) / TILE_SIZE),
        reality: n.reality,
      });
    }
    const k = visits.get(spot) ?? 0;
    visits.set(spot, k + 1);
    (levels[k] ??= []).push(n);
  };
  push({
    p: clonePlayer(createPlayerAt(start.col, start.row)),
    reality: start.reality,
    held: false,
    ruins: start.reality === 'eclipse' ? 0.999 : 0,
  });

  let low = 0;
  while (res.states < maxStates) {
    if (stopped) {
      opts.reachedStop?.();
      return res;
    }
    low = 0;
    while (low < levels.length && !levels[low]?.length) low++;
    if (low >= levels.length) break;
    const n = levels[low].pop()!;
    res.states++;
    if (!opts.noRide && n.reality === 'eclipse' && n.p.grounded && Math.abs(n.p.vx) < 1) {
      for (const s of statues) {
        for (const [slab, ride] of [[s.first, 1], [s.last, -1]] as const) {
          if (Math.abs(n.p.y + n.p.h - slab.y) > 1 || n.p.x + n.p.w <= slab.x0 || n.p.x >= slab.x1) continue;
          const p = clonePlayer(n.p);
          p.x += s.way * ride;
          p.vx = 0;
          // The ride takes seconds, so shift and dash are ready again
          p.phaseCooldownTimer = 0;
          p.dashCooldownTimer = 0;
          p.dashAvailable = true;
          const move: Move = { x: 0, jump: false, shift: false, dash: false, ride };
          push({ p, reality: 'eclipse', held: false, ruins: opts.noRuins ? n.ruins : 1, from: n, move });
        }
      }
    }
    for (const m of moves) {
      if (m.dash && (!n.p.dashAvailable || n.p.dashTimer > 0)) continue;
      const p = clonePlayer(n.p);
      const reality = { value: n.reality };
      let ruins = n.ruins;
      if (ruins === 1) crumbleMap.set(RUINS_STAND, { key: RUINS_STAND, col: -1, row: -1, state: 'solid', timer: 0 });
      else crumbleMap.delete(RUINS_STAND);
      let ended = false;
      for (let t = 0; t < TICKS_PER_MOVE; t++) {
        const firstTick = t === 0;
        const input: InputState = {
          moveX: m.x,
          moveY: 0,
          jumpHeld: m.jump,
          jumpPressed: firstTick && m.jump && !n.held,
          jumpReleased: firstTick && !m.jump && n.held,
          dashPressed: firstTick && m.dash,
          shiftPressed: firstTick && m.shift,
          restartPressed: false,
          pausePressed: false,
          anyActionPressed: true,
        };
        for (const o of orbs) o.active = true;
        const ev = stepPlayerPhysics(p, input, room, reality, [], FIXED_DT, { crumbleMap, dashOrbs: orbs, platforms });
        if (ev.died) {
          ended = true;
          break;
        }
        if (!opts.noRuins) ruins = stepRuins(ruins, FIXED_DT, room, reality.value, p, crumbleMap);
        const cx = p.x + p.w / 2;
        const cy = p.y + p.h / 2;
        const here = room.tiles[Math.floor(cy / TILE_SIZE)]?.[Math.floor(cx / TILE_SIZE)];
        if (here === 'LAMP' || here === 'LEVER') {
          res.touched.add(`${Math.floor(cx / TILE_SIZE)},${Math.floor(cy / TILE_SIZE)}`);
        }
        for (const s of shardTiles) {
          if (s.tile === 'SHARD_SOLAR' && reality.value !== 'solar') continue;
          if (s.tile === 'SHARD_ECLIPSE' && reality.value !== 'eclipse') continue;
          if (Math.hypot(cx - (s.col + 0.5) * TILE_SIZE, cy - (s.row + 0.5) * TILE_SIZE) < 21) {
            res.shards.add(s.key);
          }
        }
        const door = doorUnderPlayer(room, p);
        if (door) {
          if (!res.doors.has(door.id)) {
            const route: Move[] = [m];
            for (let at: Node | undefined = n; at?.move; at = at.from) route.unshift(at.move);
            res.routes.set(door.id, route);
          }
          res.doors.add(door.id);
          if (opts.stopAtAnyDoor) return res;
          ended = true;
          break;
        }
      }
      if (!ended) push({ p, reality: reality.value, held: m.jump, ruins, from: n, move: m });
    }
    if (!opts.exhaust && res.doors.size === doorTotal && res.shards.size === shardTiles.length) break;
  }
  return res;
}

/**
 * A long climb can outlast the search from the door. Shards still missing are looked for again from
 * the places the bot already stood on, those nearest in height first.
 */
export function climbOn(room: LevelData, res: BotResult): void {
  room.tiles.forEach((row, r) =>
    row.forEach((t, c) => {
      const key = `${c},${r}`;
      if (!t.startsWith('SHARD_') || res.shards.has(key)) return;
      const far = (s: BotStart) => Math.abs(s.row - r) * 3 + Math.abs(s.col - c);
      for (const from of [...res.stands].sort((a, b) => far(a) - far(b)).slice(0, 6)) {
        for (const found of exploreRoom(room, from, { maxStates: 30000 }).shards) res.shards.add(found);
        if (res.shards.has(key)) return;
      }
    })
  );
}
