import { TILE_SIZE } from './constants';
import type { CrumbleBlockState, LevelData, PlayerState, Reality, TileType } from './types';

/**
 * Ruins that remember: a bridge or a stair that lies broken in the Sun and builds itself up again in
 * the Moon. One number from 0 (rubble) to 1 (whole) tells how far it has come. Nobody can stand on it
 * before it is whole, and it waits for whoever is in its way instead of closing around them.
 */
export const RUIN_BUILD = 1.2;
export const RUIN_FALL = 0.6;
/** In the map of changed blocks while the ruins of this room stand */
export const RUINS_STAND = '__ruins_stand__';
const WAITING = 0.97;

export interface Ruin {
  c0: number;
  r0: number;
  c1: number;
  r1: number;
  cells: Array<[number, number]>;
}
const known = new WeakMap<TileType[][], Ruin[]>();

/** Every ruin of a room. Blocks that touch belong to one */
export function ruinsOf(level: LevelData): Ruin[] {
  const before = known.get(level.tiles);
  if (before) return before;
  const ruins: Ruin[] = [];
  const seen = new Set<string>();
  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      if (level.tiles[r][c] !== 'RUIN_STONE' || seen.has(`${c},${r}`)) continue;
      const ruin: Ruin = { c0: c, r0: r, c1: c, r1: r, cells: [[c, r]] };
      seen.add(`${c},${r}`);
      for (let i = 0; i < ruin.cells.length; i++) {
        const [a, b] = ruin.cells[i];
        ruin.c0 = Math.min(ruin.c0, a);
        ruin.c1 = Math.max(ruin.c1, a);
        ruin.r1 = Math.max(ruin.r1, b);
        for (const [x, y] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) {
          if (level.tiles[y]?.[x] !== 'RUIN_STONE' || seen.has(`${x},${y}`)) continue;
          seen.add(`${x},${y}`);
          ruin.cells.push([x, y]);
        }
      }
      ruins.push(ruin);
    }
  }
  known.set(level.tiles, ruins);
  return ruins;
}

function inTheWay(level: LevelData, p: PlayerState): boolean {
  for (let r = Math.floor(p.y / TILE_SIZE); r <= Math.floor((p.y + p.h - 0.001) / TILE_SIZE); r++) {
    for (let c = Math.floor(p.x / TILE_SIZE); c <= Math.floor((p.x + p.w - 0.001) / TILE_SIZE); c++) {
      if (level.tiles[r]?.[c] === 'RUIN_STONE') return true;
    }
  }
  return false;
}

/** Moves the ruins on by one step and returns how far they are now */
export function stepRuins(
  now: number,
  dt: number,
  level: LevelData,
  reality: Reality,
  player: PlayerState,
  changed: Map<string, CrumbleBlockState>
): number {
  if (ruinsOf(level).length === 0) return 0;
  if (reality === 'solar') {
    changed.delete(RUINS_STAND);
    return Math.max(0, now - dt / RUIN_FALL);
  }
  if (changed.has(RUINS_STAND)) return 1;
  const next = now + dt / RUIN_BUILD;
  if (next < 1) return next;
  if (inTheWay(level, player)) return WAITING;
  changed.set(RUINS_STAND, { key: RUINS_STAND, col: -1, row: -1, state: 'solid', timer: 0 });
  return 1;
}
