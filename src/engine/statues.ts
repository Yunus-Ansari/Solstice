import { TILE_SIZE } from './constants';
import type { Reality } from './types';

/**
 * Sleeping statues: giants of stone that stand in a chasm, with a crown that reaches just over its
 * edge. In the Sun they stand still. In the Moon they wake and wade from one side to the other, as
 * they always have, and whoever stands on the crown comes along. Shifting back turns them to stone
 * exactly where they are. Only the top of the crown can be stood on, so a statue can never push or
 * crush anyone.
 */
export const CROWN_W = 128;
/** How far the crown stands out above the ground on both sides */
const RISE = 20;
const SPEED = 82;
const WAKE = 1.3;
const SLEEP = 0.45;
/** Seconds it waits at each end, so one can get on */
const REST = 1.5;
/** Pixels walked from one footfall to the next. A walk is a whole number of them, so it ends with both feet down */
export const STRIDE = 60;
/** Seconds to turn around at the end of its way */
const TURN = 1.1;

export interface StatueDef {
  /** The middle of the crown moves between these two columns; it starts at the one nearest to the door walked in by */
  from: number;
  to: number;
  /** Row of the ground on both sides */
  row: number;
}
const STATUES: Record<string, StatueDef[]> = {
  // The only way over the chasm behind the broken bridge, from either side
  'dawnbreak-causeway': [{ from: 108.5, to: 123.5, row: 24 }],
};
export const statuesOf = (levelId: string): StatueDef[] => STATUES[levelId] ?? [];

export interface Statue {
  def: StatueDef;
  /** Middle and top of the crown, in pixels */
  x: number;
  y: number;
  dir: 1 | -1;
  /** Where it looks: -1 left, 1 right, 0 straight at you while it turns around */
  face: number;
  /** 0 stone, 1 wide awake */
  wake: number;
  wait: number;
  /** Pixels walked, for the stride */
  walked: number;
}
/** Ground that can be stood on from above only */
export interface Platform {
  x0: number;
  x1: number;
  y: number;
}

/** `col` is where somebody walks in: a statue waits at the end nearest to them */
export const createStatues = (levelId: string, reality: Reality, col = 0): Statue[] =>
  statuesOf(levelId).map((def) => {
    const far = Math.abs(col - def.to) < Math.abs(col - def.from);
    return {
      def,
      x: (far ? def.to : def.from) * TILE_SIZE,
      y: def.row * TILE_SIZE - RISE,
      dir: far ? -1 : 1,
      face: far ? -1 : 1,
      wake: reality === 'eclipse' ? 1 : 0,
      wait: REST,
      walked: 0,
    };
  });

export const crownOf = (s: Statue): Platform => ({ x0: s.x - CROWN_W / 2, x1: s.x + CROWN_W / 2, y: s.y });

/** Near enough to look down at it */
export const standsBefore = (s: Statue, x: number, y: number): boolean =>
  x > (s.def.from - 4.6) * TILE_SIZE && x < (s.def.to + 4.6) * TILE_SIZE && Math.abs(y - s.y) < 260;

/** Moves one statue on. Returns how far it went, and what could be heard of it */
export function stepStatue(s: Statue, reality: Reality, dt: number): { dx: number; sound: 'wake' | 'sleep' | 'step' | null } {
  const before = s.wake;
  // Stone again in the middle of a turn: it comes to rest in the nearest of the three ways it can stand
  const look = reality === 'solar' ? Math.round(s.face) : s.wake < 1 ? s.face : s.dir;
  s.face += Math.max(-dt * 2 / TURN, Math.min(dt * 2 / TURN, look - s.face));
  if (reality === 'solar') {
    s.wake = Math.max(0, before - dt / SLEEP);
    return { dx: 0, sound: before === 1 ? 'sleep' : null };
  }
  s.wake = Math.min(1, before + dt / WAKE);
  if (s.wake < 1) return { dx: 0, sound: before === 0 ? 'wake' : null };
  if (s.wait > 0) {
    s.wait -= dt;
    return { dx: 0, sound: null };
  }
  const end = (s.dir === 1 ? s.def.to : s.def.from) * TILE_SIZE;
  const dx = s.dir * Math.min(SPEED * dt, Math.abs(end - s.x));
  s.x += dx;
  const falls = Math.floor(s.walked / STRIDE);
  s.walked += Math.abs(dx);
  if (s.x === end) {
    s.dir = s.dir === 1 ? -1 : 1;
    s.wait = REST;
    // Rounding must not leave it in the middle of a step
    s.walked = Math.round(s.walked / STRIDE) * STRIDE;
  }
  return { dx, sound: Math.floor(s.walked / STRIDE) > falls ? 'step' : null };
}
