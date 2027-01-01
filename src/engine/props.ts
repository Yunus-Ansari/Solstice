import { getNpcsForLevel } from '../data/storyNpcs';
import { TILE_SIZE as T } from './constants';
import { getTileAt, isTileSolid } from './physics';
import { riversOf } from './river';
import { statuesOf } from './statues';
import type { LevelData, PlayerState, TileType } from './types';

/**
 * Things that stand around or hang in the rooms of Explore and answer to the traveler. None of
 * them is solid or needed to get anywhere. Pots stand where the room says so ('u'); the rest
 * find their own places, always the same ones.
 */
export type PropKind =
  | 'pot' | 'vase' | 'stack' | 'crate' | 'barrel' | 'mirror' | 'crystal' | 'glowcap' | 'skyglass'
  | 'glassLamp' | 'hangPot' | 'crystalDrop' | 'bell' | 'chime';
export type Material = 'clay' | 'wood' | 'glass' | 'crystal' | 'cap' | 'bronze';

export interface Prop {
  kind: PropKind;
  key: string;
  /** Middle of the floor it stands on, or of the ceiling it hangs from */
  x: number;
  y: number;
  /** Length of its chain; 0 for things that stand */
  chain: number;
  /** 0 to 1, makes two of a kind differ */
  seed: number;
}

export const MATERIAL: Record<PropKind, Material> = {
  pot: 'clay', vase: 'clay', stack: 'clay', hangPot: 'clay', crate: 'wood', barrel: 'wood', mirror: 'glass', skyglass: 'glass',
  glassLamp: 'glass', crystal: 'crystal', crystalDrop: 'crystal', glowcap: 'cap', bell: 'bronze', chime: 'bronze',
};

const SETS: Record<string, { stand: PropKind[]; hang: PropKind[] }> = {
  'Dawn Ruins': { stand: ['pot', 'crate', 'vase', 'barrel', 'stack'], hang: ['glassLamp', 'bell', 'hangPot'] },
  'Mirror Canyon': { stand: ['mirror', 'pot', 'crystal', 'crate'], hang: ['crystalDrop', 'hangPot', 'bell'] },
  'Hollow Underworld': { stand: ['glowcap', 'crystal', 'stack', 'glowcap'], hang: ['crystalDrop', 'glassLamp', 'bell'] },
  'Aurora Heights': { stand: ['skyglass', 'crystal', 'vase'], hang: ['chime', 'bell', 'glassLamp'] },
};

const hash = (c: number, r: number, k: number): number => {
  const v = Math.sin(c * 127.1 + r * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/** One of the large lanterns on a long chain. Only a picture: nothing bumps into it */
export interface Lantern {
  col: number;
  /** Where the chain begins, its length, and the first thing below it, all in pixels */
  top: number;
  chain: number;
  floor: number;
  /** Whether there is ground below it for its light to fall on */
  lit: boolean;
  seed: number;
}
export const LANTERN_W = 48;
export const LANTERN_H = 57.6;
/** Free space kept around the lamp itself, and over anything but broad ground, so one can stand there */
const AROUND = 2;
const HEADROOM = 88;
/** Ground this many blocks wide counts as broad: a lantern may hang low over it, to be walked past */
const BROAD = 9;

const hungIn = new WeakMap<LevelData, Lantern[]>();

/** Whether water falls from the roof in this column */
const underFall = (level: LevelData, c: number): boolean =>
  riversOf(level).some((v) => v.spring !== null && (v.flow > 0 ? c > v.c0 - 3 && c < v.c0 + 5 : c > v.c0 + v.cols - 6 && c < v.c0 + v.cols + 2));

/** The large lanterns of a level, always in the same places and never up against a platform */
export function lanternsOf(level: LevelData): Lantern[] {
  let list = hungIn.get(level);
  if (list) return list;
  list = [];
  hungIn.set(level, list);
  const at = (c: number, r: number): TileType => level.tiles[r]?.[c] ?? 'EMPTY';
  const stone = (t: TileType): boolean => t === 'UNIVERSAL_SOLID' || t === 'SOLAR_SOLID' || t === 'ECLIPSE_SOLID';
  for (let c = 3; c < level.cols - 1; c += 3) {
    const seed = ((c * 2654435761 + level.cols * 31) >>> 0) % 100;
    if (seed >= 14 || underFall(level, c)) continue;
    let roof = 0;
    while (roof < level.rows - 4 && !(stone(at(c, roof)) && at(c, roof + 1) === 'EMPTY' && at(c, roof + 2) === 'EMPTY')) roof++;
    if (roof >= level.rows - 4) continue;
    // Down to the ground, or to where it gets too narrow. Over a pit it stays high, so it never
    // makes a deadly drop look like a safe place
    let below = roof + 1;
    while (below < level.rows && [c - 1, c, c + 1].every((q) => at(q, below) === 'EMPTY')) below++;
    if (below === level.rows) below = Math.min(below, roof + 7);
    const top = (roof + 1) * T;
    const floor = below * T;
    let broad = 0;
    while (broad < BROAD && isTileSolid(at(c - 4 + broad, below), 'solar') && isTileSolid(at(c - 4 + broad, below), 'eclipse')) broad++;
    // Ends around two blocks over broad ground, unless the ceiling is very high
    const gap = broad === BROAD ? 34 + (seed % 4) * 9 : HEADROOM + (seed % 4) * 9;
    const clear = (chain: number): boolean => {
      for (let r = Math.floor((top + chain - 14) / T); r <= Math.floor((top + chain + LANTERN_H + 14) / T); r++)
        for (let q = c - AROUND; q <= c + AROUND; q++) if (r > roof && at(q, r) !== 'EMPTY') return false;
      return true;
    };
    let chain = Math.min(230 + (seed % 5) * 14, floor - top - LANTERN_H - gap);
    while (chain >= 28 && !clear(chain)) chain -= 6;
    if (chain >= 28) list.push({ col: c, top, chain, floor, lit: at(c, below) !== 'EMPTY', seed });
  }
  return list;
}

const known = new WeakMap<LevelData, Prop[]>();

export function propsOf(level: LevelData): Prop[] {
  let list = known.get(level);
  if (list) return list;
  list = [];
  known.set(level, list);
  if (!level.room) return list;
  const set = SETS[level.room.biome] ?? SETS['Dawn Ruins'];
  const pick = (from: PropKind[], v: number): PropKind => from[Math.floor(v * from.length) % from.length];

  // Keep clear of doors, benches, people, levers and lamps
  const busy: Array<[number, number, number]> = level.room.doors.map((d) => [(d.c0 + d.c1) / 2, d.r1, 4]);
  const anchors: Record<string, [number, number]> = {};
  level.tiles.forEach((line, r) =>
    line.forEach((t, c) => {
      if (t === 'CHECKPOINT') busy.push([c, r, 6]);
      else if (t === 'SPAWN') busy.push([c, r, 3]);
      else if (t !== 'EMPTY' && t !== 'UNIVERSAL_SOLID') busy.push([c, r, 1]);
      if (t === 'CHECKPOINT') anchors.checkpoint = [c, r];
      if (t === 'SPAWN') anchors.spawn = [c, r];
    })
  );
  for (const n of getNpcsForLevel(level.id)) {
    const a = n.at ?? anchors[n.anchor];
    if (a) busy.push([a[0] + (n.at ? 0 : n.offsetCols), a[1], 3]);
  }
  for (const s of statuesOf(level.id)) for (let c = Math.floor(s.from) - 2; c <= s.to + 2; c++) busy.push([c, s.row, 1]);
  const free = (c: number, r: number): boolean =>
    busy.every(([bc, br, d]) => Math.abs(bc - c) > d || Math.abs(br - r) > Math.max(1, d));

  for (let r = 1; r < level.rows - 1; r++) {
    for (let c = 1; c < level.cols - 1; c++) {
      const tile = level.tiles[r][c];
      const seed = hash(c, r, 3);
      const key = `${c},${r}`;
      if (tile === 'JAR') {
        // Most stay pots; some places show what the area is made of
        const kind = hash(c, r, 5) < 0.5 ? (seed > 0.62 ? 'vase' : 'pot') : pick(set.stand, hash(c, r, 6));
        list.push({ kind, key, x: (c + 0.5) * T + (hash(c, r, 2) - 0.5) * 8, y: (r + 1) * T, chain: 0, seed });
        continue;
      }
      if (tile !== 'EMPTY') continue;
      const below = getTileAt(level, c, r + 1);
      const above = getTileAt(level, c, r - 1);
      if (below === 'UNIVERSAL_SOLID' && above === 'EMPTY' && hash(c, r, 7) < 0.055 && free(c, r)) {
        list.push({ kind: pick(set.stand, hash(c, r, 6)), key, x: (c + 0.5) * T + (seed - 0.5) * 10, y: (r + 1) * T, chain: 0, seed });
      } else if (above === 'UNIVERSAL_SOLID' && hash(c, r, 8) < 0.07 && free(c, r)) {
        if (underFall(level, c) || lanternsOf(level).some((l) => Math.abs(l.col - c) < 3)) continue;
        // Nothing beside it either: it swings
        let room = 0;
        while (room < 12 && [c - 1, c, c + 1].every((q) => getTileAt(level, q, r + room) === 'EMPTY')) room++;
        if (room < 5) continue;
        // Low enough for a jump to reach where the ceiling allows it
        const chain = Math.min(12 + seed * 90, room * T - 96);
        list.push({ kind: pick(set.hang, hash(c, r, 6)), key, x: (c + 0.5) * T, y: r * T, chain: Math.max(10, chain), seed });
      }
    }
  }
  return list;
}

export interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  floor: number;
  size: number;
  material: Material;
  /** Which of the broken shapes it is */
  shape: number;
  age: number;
}

interface Swing {
  angle: number;
  speed: number;
  rang: number;
}

/** Seconds broken pieces lie around, and how many at most */
export const PIECE_TIME = 5;
const MAX_PIECES = 90;
const HANG_H = 22;

/** What the props of the current room are doing. Lives as long as the traveler stays in it. */
export class PropWorld {
  public readonly pieces: Piece[] = [];
  /** A short flash where something broke */
  public readonly flashes: Array<{ x: number; y: number; age: number; material: Material }> = [];
  private readonly swings = new Map<string, Swing>();
  private level: LevelData | null = null;

  public swingOf(key: string): number {
    return this.swings.get(key)?.angle ?? 0;
  }

  /**
   * Moves everything one step. `isBroken` and `onBreak` keep the list of broken things where the
   * rest of the game keeps it.
   */
  public step(
    level: LevelData,
    people: PlayerState[],
    dt: number,
    time: number,
    isBroken: (key: string) => boolean,
    onBreak: (p: Prop, x: number, y: number) => void,
    onRing: (p: Prop, force: number) => void
  ): void {
    if (this.level !== level) {
      this.level = level;
      this.pieces.length = 0;
      this.flashes.length = 0;
      this.swings.clear();
    }
    for (const prop of propsOf(level)) {
      const hung = prop.chain > 0;
      const s = this.swings.get(prop.key);
      if (s) {
        s.speed += (-s.angle * 26 - s.speed * 1.1) * dt;
        s.angle = Math.max(-0.9, Math.min(0.9, s.angle + s.speed * dt));
        if (Math.abs(s.angle) < 0.002 && Math.abs(s.speed) < 0.01 && time - s.rang > 1) this.swings.delete(prop.key);
      }
      const y = hung ? prop.y + prop.chain + HANG_H / 2 : prop.y - 11;
      const x = hung ? prop.x - Math.sin(s?.angle ?? 0) * prop.chain : prop.x;
      for (const p of people) {
        if (p.dead) continue;
        const dx = Math.abs(p.x + p.w / 2 - x);
        const dy = Math.abs(p.y + p.h / 2 - y);
        if (dx > p.w / 2 + 11 || dy > p.h / 2 + (hung ? 14 : 13) || isBroken(prop.key)) continue;
        const speed = Math.hypot(p.vx, p.vy);
        const dash = p.dashTimer > 0;
        if (MATERIAL[prop.kind] === 'bronze') {
          this.push(prop.key, p.vx, speed, dt, time, () => onRing(prop, Math.min(1, speed / 420)));
        } else if (dash || (hung ? p.vy < -260 : p.vy > 200)) {
          onBreak(prop, x, y);
          this.shatter(level, prop, x, y, p.vx, dash ? 1.35 : 1);
        } else if (hung) {
          this.push(prop.key, p.vx, speed, dt, time);
        }
      }
    }
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const q = this.pieces[i];
      q.age += dt;
      if (q.age > PIECE_TIME) {
        this.pieces.splice(i, 1);
        continue;
      }
      if (q.y >= q.floor && q.vy === 0) continue;
      q.vy += 1150 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.turn += q.spin * dt;
      const c = Math.floor(q.x / T);
      if (q.vx !== 0 && getTileAt(level, c, Math.floor((q.y - 6) / T)) === 'UNIVERSAL_SOLID') {
        q.x -= q.vx * dt;
        q.vx *= -0.4;
      }
      if (q.y < q.floor || q.vy < 0) continue;
      // A piece that has rolled over an edge falls on to the next floor
      if (getTileAt(level, c, Math.floor((q.floor + 4) / T)) === 'EMPTY') {
        q.floor = floorBelow(level, q.x, q.floor + 4);
        continue;
      }
      q.y = q.floor;
      q.vx *= 0.55;
      q.spin *= 0.45;
      q.vy = q.vy > 90 ? -q.vy * 0.36 : 0;
      if (q.vy === 0) q.vx = q.spin = 0;
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].age += dt;
      if (this.flashes[i].age > 0.3) this.flashes.splice(i, 1);
    }
  }

  private push(key: string, vx: number, speed: number, dt: number, time: number, ring?: () => void): void {
    let s = this.swings.get(key);
    if (!s) this.swings.set(key, (s = { angle: 0, speed: 0, rang: -9 }));
    s.speed -= vx * 0.07 * dt;
    if (ring && speed > 70 && time - s.rang > 0.5) {
      s.speed -= Math.sign(vx) * (1.2 + speed * 0.005);
      s.rang = time;
      ring();
    }
  }

  private shatter(level: LevelData, prop: Prop, x: number, y: number, vx: number, force: number): void {
    const material = MATERIAL[prop.kind];
    const floor = prop.chain > 0 ? floorBelow(level, x, y) : prop.y;
    const n = prop.kind === 'stack' ? 14 : material === 'wood' ? 9 : 11;
    for (let i = 0; i < n; i++) {
      const out = (i / (n - 1)) * 2 - 1;
      this.pieces.push({
        x: x + out * 8,
        y: y - Math.random() * 10 + 4,
        vx: vx * 0.42 * (0.5 + Math.random() * 0.7) + out * (70 + Math.random() * 90) * force,
        vy: -(110 + Math.random() * 210) * force * (1.15 - Math.abs(out) * 0.4),
        turn: Math.random() * 6,
        spin: (Math.random() - 0.5) * 22,
        floor,
        // Two or three large ones, then smaller and smaller
        size: i % 4 === 0 ? 6.5 + Math.random() * 2.5 : 3 + Math.random() * 2.6,
        material,
        shape: i % 4,
        age: Math.random() * 0.8,
      });
    }
    if (this.pieces.length > MAX_PIECES) this.pieces.splice(0, this.pieces.length - MAX_PIECES);
    this.flashes.push({ x, y, age: 0, material });
  }
}

function floorBelow(level: LevelData, x: number, y: number): number {
  const c = Math.floor(x / T);
  let r = Math.floor(y / T);
  while (r < level.rows && getTileAt(level, c, r) !== 'UNIVERSAL_SOLID') r++;
  return r * T;
}
