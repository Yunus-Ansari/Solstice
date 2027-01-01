import { TILE_SIZE } from './constants';
import { flowOf, isTileSolid } from './physics';
import type { LevelData, TileType } from './types';

/** A river: water that comes from somewhere, runs down over steps in its bed and leaves again */
export interface River {
  /** First column and the number of columns */
  c0: number;
  cols: number;
  flow: -1 | 1;
  /** Row of the surface and the first row below the water, for every column */
  tops: number[];
  ends: number[];
  /** Row where the rock above the upper end begins: the water falls in from there. Null without rock */
  spring: number | null;
}

const known = new WeakMap<TileType[][], River[]>();

export function riversOf(level: LevelData): River[] {
  const before = known.get(level.tiles);
  if (before) return before;
  const rivers: River[] = [];
  const at = (c: number, r: number): TileType => level.tiles[r]?.[c] ?? 'UNIVERSAL_SOLID';
  for (let c = 0; c < level.cols; c++) {
    for (let r = 0; r < level.rows; r++) {
      const flow = flowOf(at(c, r));
      if (flow === 0) continue;
      const top = r;
      while (flowOf(at(c, r)) === flow) r++;
      const before = rivers.find(
        (v) => v.flow === flow && v.c0 + v.cols === c && v.tops[v.cols - 1] < r && v.ends[v.cols - 1] > top
      );
      if (before) {
        before.cols++;
        before.tops.push(top);
        before.ends.push(r);
      } else rivers.push({ c0: c, cols: 1, flow, tops: [top], ends: [r], spring: null });
    }
  }
  for (const v of rivers) {
    const up = v.flow > 0 ? 1 : v.cols - 2;
    let r = (v.tops[up] ?? v.tops[0]) - 1;
    while (r >= 0 && !isTileSolid(at(v.c0 + up, r), 'solar')) r--;
    v.spring = r >= 0 && v.tops[up] - r > 3 ? r + 1 : null;
  }
  known.set(level.tiles, rivers);
  return rivers;
}

/** How loud a river is from here: 1 beside it, 0 far away */
export function riverNearness(level: LevelData, x: number, y: number): number {
  let most = 0;
  for (const v of riversOf(level)) {
    const k = Math.max(0, Math.min(v.cols - 1, Math.floor(x / TILE_SIZE) - v.c0));
    const dx = x - Math.max(v.c0 * TILE_SIZE, Math.min((v.c0 + v.cols) * TILE_SIZE, x));
    const dy = y - Math.max(v.tops[k] * TILE_SIZE, Math.min(v.ends[k] * TILE_SIZE, y));
    most = Math.max(most, 1 - Math.hypot(dx, dy * 1.4) / 620);
  }
  return most;
}
