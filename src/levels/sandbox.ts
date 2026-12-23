import { parseAsciiLevel } from './levelSchema';
import type { LevelData } from '../engine/types';

// Phase 1 movement sandbox — tests flat jumps, 3-tile height, corner correction, wall chimney, bounce & shift
export const SANDBOX_LEVEL: LevelData = parseAsciiLevel(
  'sandbox-1',
  'Movement Sandbox',
  'solar',
  [
    '##############################',
    '#............................#',
    '#............................#',
    '#..........#...#.............#',
    '#..........#...#......X......#',
    '#..........#...#.....####....#',
    '#..........#...#.............#',
    '#..........#...#...EEE.......#',
    '#..........#...#.............#',
    '#..o..SSS..#...#...SSS...vv..#',
    '#..........#...#........####.#',
    '#..........#...#.............#',
    '#......#...#...#..LLL........#',
    '#..P..##...#...#..LLL..^^^^..#',
    '#####..#...#...#.#############',
    '#####..#...#...#.#############',
    '##############################',
  ],
  'Test jumps, wall chimney, shift & bounce'
);
