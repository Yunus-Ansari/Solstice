import type { StoryNpcDef } from '../data/storyNpcs';
import { findSpeaker, paginateSpeech, placeNpcs, speechPageAt, type MakerTalk } from '../engine/speech';
import type { LevelData, Reality } from '../engine/types';
import { drawMapmaker } from './mapmakerRenderer';
import { drawPerson } from './peopleRenderer';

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
let speaking: { npc: string; since: number; seen: number } | null = null;

/** Seconds since this character started talking; walking away and coming back starts over */
function speakingFor(npc: string, time: number): number {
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
  keepClear: Box[],
  /** Where in a longer conversation this is */
  part: { at: number; of: number } | null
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
  const page = speechPageAt(pages, speakingFor(npc.name + npc.line, time));
  // In a longer conversation the dots count its parts, otherwise the pages of this one message
  const dots = pages.length < 2 && part ? part : { at: page, of: pages.length };
  const widest = Math.max(...pages.flat().map((l) => ctx.measureText(l).width));
  const tallest = Math.max(...pages.map((p) => p.length));

  const labelSize = size * 0.8;
  ctx.font = `700 ${labelSize}px monospace`;
  const name = npc.name.toUpperCase();
  const nameW = ctx.measureText(name).width + (dots.of > 1 ? dots.of * 9 * px + 10 * px : 0);
  const boxW = Math.max(widest, nameW) + pad * 2;
  const headerH = labelSize * (npc.chapter ? 2.7 : 1.4);
  const boxH = pad * 1.6 + headerH + tallest * lineH;

  const margin = 8 * px;
  const left = Math.max(view.left + margin, Math.min(view.right - margin - boxW, x - boxW / 2));
  const top = Math.max(view.top + (view.hudPx + 6) * px, y - 78 - (npc.bubbleLift ?? 0) - boxH);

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

  if (dots.of > 1) {
    for (let i = 0; i < dots.of; i++) {
      ctx.fillStyle = i === dots.at ? '#38F2E6' : 'rgba(255, 243, 214, 0.28)';
      ctx.beginPath();
      ctx.arc(
        left + boxW - pad - (dots.of - 1 - i) * 9 * px - 2.5 * px,
        textY - labelSize * 0.35,
        2.5 * px,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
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
  keepClear: Box[],
  talk: MakerTalk | null = null
): void {
  const placed = placeNpcs(level, playerX, playerY, talk?.line);
  for (const p of placed) {
    const side = playerX < p.x ? -1 : 1;
    const near = Math.min(1, p.near * 1.6);
    if (p.npc.kind !== 'mapmaker') {
      drawPerson(ctx, p.npc, p.x, p.y, side, reality, time, near);
      continue;
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    drawMapmaker(ctx, reality, time, near, side, talk, playerX + 10 - p.x, playerY + 14 - p.y);
    ctx.restore();
  }

  // Speech goes on top of every character so nothing overlaps the text
  const speaker = view && findSpeaker(placed);
  if (view && speaker) {
    drawSpeechWhisper(
      ctx, speaker.npc, speaker.x, speaker.y, Math.min(1, speaker.near * 5), time, view, keepClear,
      speaker.npc.kind === 'mapmaker' ? talk : null
    );
  }
}
