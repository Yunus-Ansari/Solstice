import type { GhostFrame, LevelData } from './types';

const marks = new WeakMap<LevelData['tiles'], string>();

/** A short mark that changes whenever a block of the level does */
export function layoutMark(level: LevelData): string {
  let mark = marks.get(level.tiles);
  if (mark) return mark;
  let h = 2166136261;
  for (const row of level.tiles) {
    for (const tile of row) for (let i = 0; i < tile.length; i++) h = Math.imul(h ^ tile.charCodeAt(i), 16777619);
    h = Math.imul(h ^ 10, 16777619);
  }
  mark = (h >>> 0).toString(36);
  marks.set(level.tiles, mark);
  return mark;
}

/** Whether a recording was made in the level as it is now. One from before runs through walls that have moved since */
export const ghostFits = (level: LevelData, frames: GhostFrame[]): boolean => frames.length > 2 && frames[0].level === layoutMark(level);

/** Which of two recordings to keep: the newer kind that knows its layout, and then the faster one */
export function betterGhost(a: GhostFrame[] | undefined, b: GhostFrame[] | undefined): GhostFrame[] | undefined {
  if (!a?.length || !b?.length) return a?.length ? a : b;
  if (Boolean(a[0].level) !== Boolean(b[0].level)) return a[0].level ? a : b;
  // Two layouts: keep the one of this device, which is the one being played
  if (a[0].level !== b[0].level) return a;
  return b[b.length - 1].t < a[a.length - 1].t ? b : a;
}
