import { getNpcsForLevel, type StoryNpcDef } from '../data/storyNpcs';
import { TILE_SIZE } from './constants';
import type { LevelData } from './types';
import type { WorldDef } from './world';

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

/** `says`: the part of the conversation that the mapmaker has come to */
export function placeNpcs(level: LevelData, playerX: number, playerY: number, says?: string): PlacedNpc[] {
  const worldWidth = level.cols * TILE_SIZE;
  const placed: PlacedNpc[] = [];
  for (const npc of getNpcsForLevel(level.id)) {
    const anchor = npc.at ? { col: npc.at[0], row: npc.at[1] } : findAnchorTile(level, npc.anchor);
    if (!anchor) continue;
    const rawX = (anchor.col + 0.5 + npc.offsetCols) * TILE_SIZE;
    const x = Math.max(TILE_SIZE * 1.4, Math.min(worldWidth - TILE_SIZE * 1.4, rawX));
    const y = (anchor.row + 1) * TILE_SIZE;
    const dist = Math.hypot(playerX - x, playerY - (y - 16));
    placed.push({ npc: says && npc.kind === 'mapmaker' ? { ...npc, line: says } : npc, x, y, near: dist < HEARING_RANGE ? 1 - dist / HEARING_RANGE : 0 });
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

/** Where the conversation with the mapmaker stands */
export interface MakerTalk {
  line: string;
  /** Which part this is, out of how many */
  at: number;
  of: number;
  /** Seconds since this part began */
  t: number;
  /** Still talking, so not humming */
  speaking: boolean;
  /** This is the part in which the map changes hands */
  gives: boolean;
}

/** Into the last part of the first talk: the map is held out, and a moment later it is yours */
export const MAP_LEAVES = 0.9;
export const MAP_ARRIVES = 1.45;

/** What the mapmaker of this room has to say, in order; empty where there is none */
export function conversationIn(room: string, metBefore: boolean): string[] {
  const maker = mapmakerOf(room);
  if (!maker) return [];
  return metBefore && maker.later ? maker.later : [...(maker.talk ?? []), maker.line];
}

const HUM_RANGE = 2800;
const mapmakerOf = (room: string): StoryNpcDef | undefined => getNpcsForLevel(room).find((n) => n.kind === 'mapmaker');
/** Faint from far away, and then growing with every step over the last stretch */
const carries = (d: number): number => Math.max(0, 1 - d / HUM_RANGE) * (0.14 + 0.86 / (1 + (Math.max(0, d - 40) / 270) ** 2));

/**
 * How well the mapmaker's humming can be heard: 1 right beside them, a trace of it at the far end of
 * the room. It also comes through the doors of that room, as if one had walked the whole way.
 */
export function humNearness(def: WorldDef, level: LevelData, playerX: number, playerY: number): number {
  let best = 0;
  const maker = mapmakerOf(level.id);
  if (maker?.at) {
    best = carries(Math.hypot(playerX - (maker.at[0] + 0.5) * TILE_SIZE, playerY - maker.at[1] * TILE_SIZE));
  }
  for (const d of level.room?.doors ?? []) {
    const to = def.links[`${level.id}:${d.id}`];
    const beyond = to && mapmakerOf(to.room)?.at;
    const way = to && def.rooms[to.room].room?.doors.find((o) => o.id === to.door);
    if (!beyond || !way) continue;
    const far = Math.hypot(playerX - ((d.c0 + d.c1 + 1) / 2) * TILE_SIZE, playerY - ((d.r0 + d.r1 + 1) / 2) * TILE_SIZE);
    const rest = Math.hypot((way.c0 + way.c1) / 2 - beyond[0], (way.r0 + way.r1) / 2 - beyond[1]) * TILE_SIZE;
    best = Math.max(best, carries(far + rest));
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

/** Seconds that a piece of text stays, long enough to read */
export const readingTime = (text: string): number => Math.max(2.6, 0.9 + text.length * 0.055);

/** Which part is on show after `elapsed` seconds: each stays long enough to read, then it starts over */
export function speechPageAt(pages: string[][], elapsed: number): number {
  if (pages.length <= 1) return 0;
  const hold = pages.map((lines) => readingTime(lines.join(' ')));
  let t = Math.max(0, elapsed) % hold.reduce((a, b) => a + b, 0);
  for (let i = 0; i < hold.length; i++) {
    if (t < hold[i]) return i;
    t -= hold[i];
  }
  return 0;
}
