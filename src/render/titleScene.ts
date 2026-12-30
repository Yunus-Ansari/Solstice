import { INTERNAL_HEIGHT as H, INTERNAL_WIDTH as W, TILE_SIZE as T } from '../engine/constants';
import { createPlayerAt, updateScarf } from '../engine/physics';
import type { LevelData, Reality, TileType } from '../engine/types';
import { getStyleById } from '../storage/cosmetics';
import { drawPictureBackdrop } from './biomeBackdrop';
import { drawCharacter } from './characterRenderer';
import { paintGround } from './groundRenderer';
import { getPalette } from './palettes';
import { drawRestSpot } from './restSpotRenderer';

/** Where the sun of the title scene stands: the wave between the two worlds starts there */
export const TITLE_SUN = { x: W * 0.56, y: H * 0.4 };

// The end of a ledge that comes in from the left; on a tall screen it is the whole floor
const LEDGE = ['..............', '..............', '#######.......', '########......', '#########.....', '##########....', '##########....'];
const FLOOR = LEDGE.map((_, r) => (r < 2 ? '.' : '#').repeat(24));

function ground(rows: string[]): LevelData {
  return {
    id: 'title',
    name: '',
    startingReality: 'solar',
    cols: rows[0].length,
    rows: rows.length,
    tiles: rows.map((line) => Array.from(line, (ch): TileType => (ch === '#' ? 'UNIVERSAL_SOLID' : 'EMPTY'))),
  };
}

/** The traveler resting at a lantern, looking over the ruined city, while the worlds take turns */
export class TitleScene {
  private readonly player = createPlayerAt(0, 0);
  private readonly stones = new Map<string, HTMLCanvasElement>();

  /** `tall` is a phone held upright, where only the middle of the picture can be seen */
  public draw(ctx: CanvasRenderingContext2D, reality: Reality, time: number, tall: boolean, styleId: string, petId: string): void {
    drawPictureBackdrop(ctx, 'ruins', reality, time, Math.sin(time * 0.07) * 330, 20 + Math.cos(time * 0.11) * 22, 15250, 70);
    // How much larger than in the game: beside the buttons there is less room than below them
    const size = tall ? 1.6 : 1.4;
    const top = tall ? H - 62 : H - 70;
    // Bench, lantern and traveler, in the units of the game, from the left of the stone
    const lanternX = tall ? 12 * T - 34 : 40;
    const benchX = lanternX + 1.6 * T;
    const floorY = 2 * T;
    const p = this.player;
    p.x = benchX - p.w / 2;
    p.y = floorY - p.h;
    p.grounded = true;
    p.sitting = 1;
    p.facing = 1;
    const left = tall ? W / 2 - 12 * T * size : -6;

    ctx.save();
    ctx.translate(left, top - 2 * T * size);
    ctx.scale(size, size);
    const stone = this.stone(ctx, reality, tall);
    ctx.drawImage(stone, 0, 0, stone.width / 2.4, stone.height / 2.4);
    drawRestSpot(ctx, { x: benchX, floorY, lanternX, col: 0, row: 0 }, reality, time, true, 1, 1);
    drawCharacter(ctx, this.player, getPalette(reality), reality, time, getStyleById(styleId), petId);
    ctx.restore();
  }

  /** Call once per frame: the scarf keeps moving in the wind */
  public step(dt: number, time: number): void {
    updateScarf(this.player, dt, time);
  }

  private stone(ctx: CanvasRenderingContext2D, reality: Reality, tall: boolean): HTMLCanvasElement {
    const key = reality + tall;
    let c = this.stones.get(key);
    if (!c) {
      const level = ground(tall ? FLOOR : LEDGE);
      c = ctx.canvas.ownerDocument.createElement('canvas');
      c.width = level.cols * T * 2.4;
      c.height = level.rows * T * 2.4;
      const g = c.getContext('2d')!;
      g.scale(2.4, 2.4);
      paintGround(g, level, 0, 0, level.cols - 1, level.rows - 1, reality, 'carved');
      this.stones.set(key, c);
    }
    return c;
  }
}
