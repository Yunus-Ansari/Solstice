import { getNpcsForLevel, type StoryNpcDef } from '../data/storyNpcs';
import { TILE_SIZE } from './constants';
import type { LevelData } from './types';

/** How close the traveler must be to hear someone, in world pixels */
export const HEARING_RANGE = 135;

export interface PlacedNpc {
  npc: StoryNpcDef;
  x: number;
  /** The floor they stand on */
  y: number;
  /** 0 out of earshot, 1 right beside them */
  near: number;
}

function findAnchorTile(
  level: LevelData,
  anchor: 'spawn' | 'checkpoint'
): { col: number; row: number } | null {
  const target = anchor === 'spawn' ? 'SPAWN' : 'CHECKPOINT';
  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      if (level.tiles[r][c] === target) return { col: c, row: r };
    }
  }
  return null;
}

export function placeNpcs(level: LevelData, playerX: number, playerY: number): PlacedNpc[] {
  const worldWidth = level.cols * TILE_SIZE;
  const placed: PlacedNpc[] = [];
  for (const npc of getNpcsForLevel(level.id)) {
    const anchor = findAnchorTile(level, npc.anchor);
    if (!anchor) continue;
    const rawX = (anchor.col + 0.5 + npc.offsetCols) * TILE_SIZE;
    const x = Math.max(TILE_SIZE * 1.4, Math.min(worldWidth - TILE_SIZE * 1.4, rawX));
    const y = (anchor.row + 1) * TILE_SIZE;
    const dist = Math.hypot(playerX - x, playerY - (y - 16));
    placed.push({ npc, x, y, near: dist < HEARING_RANGE ? 1 - dist / HEARING_RANGE : 0 });
  }
  return placed;
}

/** Only the closest character speaks, so two bubbles never cover each other */
export function findSpeaker(placed: PlacedNpc[]): PlacedNpc | null {
  let best: PlacedNpc | null = null;
  for (const p of placed) {
    if (p.near > 0.08 && (!best || p.near > best.near)) best = p;
  }
  return best;
}

function wrap(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(' ')) {
    const test = current ? `${current} ${word}` : word;
    if (current && measure(test) > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/** Splits a message into short parts of at most `maxLines`, breaking between sentences where it can. */
export function paginateSpeech(
  text: string,
  maxWidth: number,
  maxLines: number,
  measure: (s: string) => number
): string[][] {
  const whole = wrap(text, maxWidth, measure);
  if (whole.length <= maxLines) return [whole];
  const pages: string[][] = [];
  let open = '';
  for (const sentence of text.match(/[^.!?]+[.!?]*\s*/g) ?? [text]) {
    const joined = (open + sentence).trim();
    if (wrap(joined, maxWidth, measure).length <= maxLines) {
      open = `${joined} `;
      continue;
    }
    if (open) pages.push(wrap(open.trim(), maxWidth, measure));
    const lines = wrap(sentence.trim(), maxWidth, measure);
    while (lines.length > maxLines) pages.push(lines.splice(0, maxLines));
    open = `${lines.join(' ')} `;
  }
  if (open.trim()) pages.push(wrap(open.trim(), maxWidth, measure));
  return pages;
}

/** Which part is on show after `elapsed` seconds: each stays long enough to read, then it starts over */
export function speechPageAt(pages: string[][], elapsed: number): number {
  if (pages.length <= 1) return 0;
  const hold = pages.map((lines) => Math.max(2.6, 0.9 + lines.join(' ').length * 0.055));
  let t = Math.max(0, elapsed) % hold.reduce((a, b) => a + b, 0);
  for (let i = 0; i < hold.length; i++) {
    if (t < hold[i]) return i;
    t -= hold[i];
  }
  return 0;
}
