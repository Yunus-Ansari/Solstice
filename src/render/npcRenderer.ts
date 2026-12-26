import { getNpcsForLevel, type StoryNpcDef } from '../data/storyNpcs';
import { TILE_SIZE } from '../engine/constants';
import type { LevelData, Reality } from '../engine/types';

function findAnchorTile(
  level: LevelData,
  anchor: 'spawn' | 'checkpoint'
): { col: number; row: number } | null {
  const target = anchor === 'spawn' ? 'SPAWN' : 'CHECKPOINT';
  for (let r = 0; r < level.rows; r++) {
    for (let c = 0; c < level.cols; c++) {
      if (level.tiles[r][c] === target) {
        return { col: c, row: r };
      }
    }
  }
  return null;
}

function drawNpcBody(
  ctx: CanvasRenderingContext2D,
  npc: StoryNpcDef,
  x: number,
  y: number,
  reality: Reality,
  time: number,
  nearRatio: number
): void {
  const bob = Math.sin(time * 2.2 + x * 0.05) * 2.2;
  const accent = reality === 'solar' ? '#FFD166' : '#38F2E6';

  ctx.save();
  ctx.translate(x, y);

  if (npc.kind === 'monolith') {
    // Tall carved stone monolith with glowing runes
    const pulse = 0.55 + 0.45 * Math.sin(time * 2.6);
    ctx.fillStyle = '#252136';
    ctx.strokeStyle = 'rgba(255,243,214,0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(-9, -40);
    ctx.lineTo(0, -49);
    ctx.lineTo(9, -40);
    ctx.lineTo(11, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner rune line
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.35 + pulse * 0.45 + nearRatio * 0.2;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(0, -34);
    ctx.moveTo(-4, -26);
    ctx.lineTo(0, -30);
    ctx.lineTo(4, -26);
    ctx.stroke();

    // Soft halo diamond
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, -41 + bob * 0.3);
    ctx.lineTo(3.5, -37.5 + bob * 0.3);
    ctx.lineTo(0, -34 + bob * 0.3);
    ctx.lineTo(-3.5, -37.5 + bob * 0.3);
    ctx.closePath();
    ctx.fill();
  } else if (npc.kind === 'spirit') {
    // Floating friendly Echo Spirit with tiny mask & sparkles
    const sy = -18 + bob * 1.4;
    const glow = ctx.createRadialGradient(0, sy, 2, 0, sy, 20);
    glow.addColorStop(0, reality === 'solar' ? 'rgba(255,229,153,0.45)' : 'rgba(56,242,230,0.45)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, sy, 20, 0, Math.PI * 2);
    ctx.fill();

    // Spirit cloak tail
    ctx.fillStyle = reality === 'solar' ? '#FFF3D6' : '#C7F9F5';
    ctx.beginPath();
    ctx.arc(0, sy, 7.5, Math.PI, 0);
    ctx.lineTo(6, sy + 11);
    ctx.lineTo(0, sy + 8);
    ctx.lineTo(-6, sy + 11);
    ctx.closePath();
    ctx.fill();

    // Tiny eyes
    ctx.fillStyle = '#14172B';
    ctx.fillRect(-3.2, sy - 1, 2, 2.5);
    ctx.fillRect(1.2, sy - 1, 2, 2.5);
  } else {
    // Hooded Lantern Keeper / Violet Relic Scholar
    const isScholar = npc.kind === 'scholar';
    const cloak = isScholar ? '#4C3670' : '#3E2D45';
    const trim = isScholar ? '#C4B5FD' : '#FFD166';

    // Shadow on ground
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cloak body
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(-6, -24 + bob * 0.4);
    ctx.lineTo(0, -30 + bob * 0.4);
    ctx.lineTo(6, -24 + bob * 0.4);
    ctx.lineTo(9, 0);
    ctx.closePath();
    ctx.fill();

    // Trim stripe
    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -20 + bob * 0.4);
    ctx.lineTo(0, -3);
    ctx.stroke();

    // Hooded head
    ctx.fillStyle = '#1B1A2E';
    ctx.beginPath();
    ctx.arc(0, -26 + bob * 0.4, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Warm eyes
    ctx.fillStyle = trim;
    ctx.fillRect(-2.4, -27 + bob * 0.4, 1.5, 1.5);
    ctx.fillRect(1.1, -27 + bob * 0.4, 1.5, 1.5);

    // Held lantern / floating prism
    const lx = 10;
    const ly = -16 + Math.sin(time * 3.1) * 1.6;
    const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 14);
    lg.addColorStop(0, isScholar ? 'rgba(196,181,253,0.5)' : 'rgba(255,209,102,0.55)');
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, ly, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isScholar ? '#DDD6FE' : '#FFE8A3';
    ctx.beginPath();
    ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawSpeechWhisper(
  ctx: CanvasRenderingContext2D,
  npc: StoryNpcDef,
  x: number,
  y: number,
  alpha: number,
  levelMaxWidth: number
): void {
  if (alpha <= 0.02) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  const font = '600 11px system-ui, -apple-system, sans-serif';
  ctx.font = font;

  // Wrap line to ~210px max width so it stays compact on mobile and desktop
  const maxTextW = 200;
  const words = npc.line.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxTextW && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const boxW = Math.min(226, Math.max(120, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 24));
  const headerH = npc.chapter ? 25 : 14;
  const boxH = headerH + lines.length * 14 + 10;

  // Clamp X inside world bounds so speech bubble never clips off the left/right wall
  const rawLeft = x - boxW / 2;
  const clampedLeft = Math.max(TILE_SIZE + 6, Math.min(levelMaxWidth - TILE_SIZE - boxW - 6, rawLeft));
  const top = Math.max(10, y - 56 - boxH);

  // Soft dark glass pill
  ctx.fillStyle = 'rgba(10, 14, 30, 0.88)';
  ctx.strokeStyle = 'rgba(56, 242, 230, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(clampedLeft, top, boxW, boxH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  let textY = top + 14;

  if (npc.chapter) {
    ctx.font = '700 8.5px monospace';
    ctx.fillStyle = 'rgba(255, 209, 102, 0.85)';
    ctx.fillText(npc.chapter, clampedLeft + 11, textY);
    textY += 11;
  }

  ctx.font = '700 9.5px monospace';
  ctx.fillStyle = '#38F2E6';
  ctx.fillText(npc.name.toUpperCase(), clampedLeft + 11, textY);
  textY += 14;

  ctx.font = font;
  ctx.fillStyle = 'rgba(255, 243, 214, 0.92)';
  for (const line of lines) {
    ctx.fillText(line, clampedLeft + 11, textY);
    textY += 14;
  }

  ctx.restore();
}

export function drawLevelNpcs(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  playerX: number,
  playerY: number,
  reality: Reality,
  time: number
): void {
  const npcs = getNpcsForLevel(level.id);
  if (npcs.length === 0) return;

  const worldWidth = level.cols * TILE_SIZE;
  const whispers: Array<{ npc: StoryNpcDef; x: number; y: number; alpha: number }> = [];

  for (const npc of npcs) {
    const anchor = findAnchorTile(level, npc.anchor);
    if (!anchor) continue;

    // Anchor to floor of the tile row (bottom edge)
    const rawX = (anchor.col + 0.5 + npc.offsetCols) * TILE_SIZE;
    const x = Math.max(TILE_SIZE * 1.4, Math.min(worldWidth - TILE_SIZE * 1.4, rawX));
    const y = (anchor.row + 1) * TILE_SIZE;

    const dist = Math.hypot(playerX - x, playerY - (y - 16));
    const nearRatio = dist < 135 ? 1 - dist / 135 : 0;

    drawNpcBody(ctx, npc, x, y, reality, time, nearRatio);

    if (nearRatio > 0.08) {
      whispers.push({ npc, x, y, alpha: Math.min(1, nearRatio * 1.7) });
    }
  }

  // Draw speech whispers on top of NPCs so nothing overlaps text
  for (const w of whispers) {
    drawSpeechWhisper(ctx, w.npc, w.x, w.y, w.alpha, worldWidth);
  }
}
