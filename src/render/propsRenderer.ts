import { TILE_SIZE } from '../engine/constants';
import type { LevelData, Reality } from '../engine/types';

function isSolidStatic(level: LevelData, c: number, r: number): boolean {
  if (r < 0 || r >= level.rows || c < 0 || c >= level.cols) return false;
  const t = level.tiles[r][c];
  return t === 'UNIVERSAL_SOLID' || t === 'SOLAR_SOLID' || t === 'ECLIPSE_SOLID';
}

/**
 * Hollow Knight-inspired zero-DB atmospheric props drawn across ALL 20 levels.
 * Deterministic hash placement anchored strictly to real ceilings & floors so
 * props NEVER float in midair and NEVER interfere with collision or physics!
 */
export function drawAtmosphericProps(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  reality: Reality,
  time: number,
  camX: number,
  viewW: number
): void {
  const minCol = Math.max(1, Math.floor(camX / TILE_SIZE) - 1);
  const maxCol = Math.min(level.cols - 2, Math.ceil((camX + viewW) / TILE_SIZE) + 1);
  const accent = reality === 'solar' ? '#FFD166' : '#38F2E6';
  const glowColor = reality === 'solar' ? 'rgba(255, 209, 102, 0.22)' : 'rgba(56, 242, 230, 0.2)';

  ctx.save();

  for (let c = minCol; c <= maxCol; c++) {
    // Deterministic hash per column
    const h = ((c * 2654435761 + level.cols * 31) >>> 0) % 100;

    // 1. Hanging glowing temple lanterns from solid ceilings (every ~7-9 cols)
    if (h < 14 && c % 3 === 0) {
      for (let r = 0; r < level.rows - 4; r++) {
        if (isSolidStatic(level, c, r) && level.tiles[r + 1][c] === 'EMPTY' && level.tiles[r + 2][c] === 'EMPTY') {
          const x = c * TILE_SIZE + TILE_SIZE / 2;
          const topY = (r + 1) * TILE_SIZE;
          const chainLen = 22 + (h % 20);
          const sway = Math.sin(time * 1.4 + c * 0.7) * 3;
          const lx = x + sway;
          const ly = topY + chainLen;

          // Thin chain
          ctx.strokeStyle = 'rgba(200, 195, 215, 0.28)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x, topY);
          ctx.lineTo(lx, ly);
          ctx.stroke();

          // Soft ambient glow halo
          const lg = ctx.createRadialGradient(lx, ly + 4, 1, lx, ly + 4, 24);
          lg.addColorStop(0, glowColor);
          lg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.arc(lx, ly + 4, 24, 0, Math.PI * 2);
          ctx.fill();

          // Lantern cage + flame
          ctx.fillStyle = '#241E30';
          ctx.fillRect(lx - 4, ly, 8, 9);
          ctx.fillStyle = accent;
          ctx.fillRect(lx - 2, ly + 2, 4, 5);
          break;
        }
      }
    }

    // 2. Subtle falling water droplets in subterranean / oasis levels (removed noisy pillar overlapping sun)
    if (h >= 82 && h < 92) {
      for (let r = 0; r < level.rows - 5; r++) {
        if (isSolidStatic(level, c, r) && level.tiles[r + 1][c] === 'EMPTY' && level.tiles[r + 2][c] === 'EMPTY') {
          const period = 2.4 + (h % 10) * 0.15;
          const phase = ((time + c * 0.43) % period) / period;
          if (phase < 0.72) {
            const p = phase / 0.72;
            const dx = c * TILE_SIZE + TILE_SIZE / 2;
            const dy = (r + 1) * TILE_SIZE + p * p * 110;
            ctx.fillStyle = reality === 'solar' ? 'rgba(114, 239, 221, 0.38)' : 'rgba(186, 250, 255, 0.42)';
            ctx.beginPath();
            ctx.ellipse(dx, dy, 1.2, 2.8, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
      }
    }
  }

  ctx.restore();
}
