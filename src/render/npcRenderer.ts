import type { StoryNpcDef } from '../data/storyNpcs';
import { findSpeaker, paginateSpeech, placeNpcs, speechPageAt } from '../engine/speech';
import type { LevelData, Reality } from '../engine/types';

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

/** The part of the world on screen, and how large one world pixel really appears there */
export interface SpeechView {
  left: number;
  top: number;
  right: number;
  bottom: number;
  cssPerUnit: number;
  /** Screen pixels at the top taken by the hearts and buttons */
  hudPx: number;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const FONT = 'system-ui, -apple-system, sans-serif';
let speaking: { npc: StoryNpcDef; since: number; seen: number } | null = null;

/** Seconds since this character started talking; walking away and coming back starts over */
function speakingFor(npc: StoryNpcDef, time: number): number {
  if (!speaking || speaking.npc !== npc || time < speaking.seen || time - speaking.seen > 0.4) {
    speaking = { npc, since: time, seen: time };
  }
  speaking.seen = time;
  return time - speaking.since;
}

function drawSpeechWhisper(
  ctx: CanvasRenderingContext2D,
  npc: StoryNpcDef,
  x: number,
  y: number,
  alpha: number,
  time: number,
  view: SpeechView,
  keepClear: Box[]
): void {
  // Everything is sized in real screen pixels, so it reads the same on a phone and a monitor
  const visibleCssW = (view.right - view.left) * view.cssPerUnit;
  const px = 1 / view.cssPerUnit;
  const size = (visibleCssW < 900 ? 14 : 16) * px;
  const lineH = size * 1.32;
  const pad = 12 * px;
  const maxTextW = Math.min(270 * px * (size / (14 * px)), (view.right - view.left) * 0.62);

  ctx.save();
  ctx.font = `600 ${size}px ${FONT}`;
  const pages = paginateSpeech(npc.line, maxTextW, 3, (s) => ctx.measureText(s).width);
  const page = speechPageAt(pages, speakingFor(npc, time));
  const widest = Math.max(...pages.flat().map((l) => ctx.measureText(l).width));
  const tallest = Math.max(...pages.map((p) => p.length));

  const labelSize = size * 0.8;
  ctx.font = `700 ${labelSize}px monospace`;
  const name = npc.name.toUpperCase();
  const nameW = ctx.measureText(name).width + (pages.length > 1 ? pages.length * 9 * px + 10 * px : 0);
  const boxW = Math.max(widest, nameW) + pad * 2;
  const headerH = labelSize * (npc.chapter ? 2.7 : 1.4);
  const boxH = pad * 1.6 + headerH + tallest * lineH;

  const margin = 8 * px;
  const left = Math.max(view.left + margin, Math.min(view.right - margin - boxW, x - boxW / 2));
  const top = Math.max(view.top + (view.hudPx + 6) * px, y - 56 - boxH);

  // Never hide the traveler or an enemy: go see-through while one is behind the words
  const covers = keepClear.some(
    (b) => b.x < left + boxW && b.x + b.w > left && b.y < top + boxH && b.y + b.h > top
  );
  ctx.globalAlpha = alpha * (covers ? 0.28 : 1);

  // Soft dark glass pill
  ctx.fillStyle = 'rgba(10, 14, 30, 0.88)';
  ctx.strokeStyle = 'rgba(56, 242, 230, 0.42)';
  ctx.lineWidth = 1.2 * px;
  ctx.beginPath();
  ctx.roundRect(left, top, boxW, boxH, 11 * px);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const textX = left + pad;
  let textY = top + pad * 0.8 + labelSize;
  if (npc.chapter) {
    ctx.fillStyle = 'rgba(255, 209, 102, 0.85)';
    ctx.fillText(npc.chapter, textX, textY);
    textY += labelSize * 1.3;
  }
  ctx.fillStyle = '#38F2E6';
  ctx.fillText(name, textX, textY);

  if (pages.length > 1) {
    pages.forEach((_, i) => {
      ctx.fillStyle = i === page ? '#38F2E6' : 'rgba(255, 243, 214, 0.28)';
      ctx.beginPath();
      ctx.arc(
        left + boxW - pad - (pages.length - 1 - i) * 9 * px - 2.5 * px,
        textY - labelSize * 0.35,
        2.5 * px,
        0,
        Math.PI * 2
      );
      ctx.fill();
    });
  }

  ctx.font = `600 ${size}px ${FONT}`;
  ctx.fillStyle = 'rgba(255, 243, 214, 0.95)';
  textY += labelSize * 0.35;
  for (const line of pages[page]) {
    textY += lineH;
    ctx.fillText(line, textX, textY);
  }

  ctx.restore();
}

export function drawLevelNpcs(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  playerX: number,
  playerY: number,
  reality: Reality,
  time: number,
  /** null when the words are shown outside the picture (vertical mode on phones) */
  view: SpeechView | null,
  keepClear: Box[]
): void {
  const placed = placeNpcs(level, playerX, playerY);
  for (const p of placed) drawNpcBody(ctx, p.npc, p.x, p.y, reality, time, p.near);

  // Speech goes on top of every character so nothing overlaps the text
  const speaker = view && findSpeaker(placed);
  if (view && speaker) {
    drawSpeechWhisper(
      ctx, speaker.npc, speaker.x, speaker.y, Math.min(1, speaker.near * 1.7), time, view, keepClear
    );
  }
}
