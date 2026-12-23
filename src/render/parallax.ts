import { INTERNAL_HEIGHT, INTERNAL_WIDTH } from '../engine/constants';
import type { Reality } from '../engine/types';
import type { RealityPalette } from './palettes';

const SKY_GRADIENT_CACHE = new WeakMap<
  CanvasRenderingContext2D,
  Partial<Record<Reality, CanvasGradient>>
>();

function getCachedSkyGradient(
  ctx: CanvasRenderingContext2D,
  pal: RealityPalette,
  reality: Reality
): CanvasGradient {
  let map = SKY_GRADIENT_CACHE.get(ctx);
  if (!map) {
    map = {};
    SKY_GRADIENT_CACHE.set(ctx, map);
  }
  let grad = map[reality];
  if (!grad) {
    grad = ctx.createLinearGradient(0, 0, 0, INTERNAL_HEIGHT);
    grad.addColorStop(0, pal.skyTop);
    grad.addColorStop(0.54, pal.skyMid);
    grad.addColorStop(1, pal.skyBottom);
    map[reality] = grad;
  }
  return grad;
}

/**
 * Multi-layer procedural geometric temple ruins backdrop with subtle camera parallax
 * driven by player position. Distinct astronomical centerpiece in Solar vs Eclipse.
 */
export function drawParallaxBackdrop(
  ctx: CanvasRenderingContext2D,
  pal: RealityPalette,
  reality: Reality,
  time: number,
  playerX: number,
  playerY: number
): void {
  // 1. Cached rich sky gradient (zero per-frame allocation)
  ctx.fillStyle = getCachedSkyGradient(ctx, pal, reality);
  ctx.fillRect(0, 0, INTERNAL_WIDTH, INTERNAL_HEIGHT);

  // Subtle parallax offset centered at screen middle
  const camX = (playerX - INTERNAL_WIDTH / 2) * 0.04;
  const camY = (playerY - INTERNAL_HEIGHT / 2) * 0.025;

  // 2. Stars (crisp twinkling constellation field in Eclipse, subtle high haze in Solar)
  if (reality === 'eclipse') {
    for (let i = 0; i < 48; i++) {
      const sx = ((i * 197 + 43) % INTERNAL_WIDTH) - camX * 0.2;
      const sy = ((i * 113 + 19) % (INTERNAL_HEIGHT * 0.72)) - camY * 0.2;
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * (0.9 + (i % 5) * 0.2) + i * 2.3));
      ctx.fillStyle = i % 7 === 0 ? `rgba(56, 242, 230, ${twinkle * 0.85})` : `rgba(220, 235, 255, ${twinkle * 0.65})`;
      const size = i % 9 === 0 ? 2.2 : 1.3;
      ctx.fillRect(sx, sy, size, size);
    }
  } else {
    // Diagonal golden god-rays in Solar
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = '#FFF3D6';
    for (let i = 0; i < 4; i++) {
      const rx = 200 + i * 190 - camX * 0.35 + Math.sin(time * 0.25 + i) * 18;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 68, 0);
      ctx.lineTo(rx - 140, INTERNAL_HEIGHT);
      ctx.lineTo(rx - 220, INTERNAL_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. Celestial body (Solar blazing sun disc vs Eclipse ringed black corona)
  const cx = INTERNAL_WIDTH * 0.5 - camX * 0.32;
  const cy = INTERNAL_HEIGHT * 0.34 - camY * 0.28;
  const radius = reality === 'solar' ? 84 : 78;

  const halo = ctx.createRadialGradient(cx, cy, radius * 0.5, cx, cy, radius * 2.75);
  halo.addColorStop(0, pal.celestialGlow);
  halo.addColorStop(0.55, reality === 'solar' ? 'rgba(217, 123, 72, 0.14)' : 'rgba(56, 242, 230, 0.09)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 2.75, 0, Math.PI * 2);
  ctx.fill();

  // Concentric astrolabe rings around sun/moon
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = pal.celestialRing;
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.arc(0, 0, radius + 24, 0, Math.PI * 2);
  ctx.stroke();

  ctx.rotate(time * (reality === 'solar' ? 0.04 : -0.05));
  ctx.setLineDash([10, 14]);
  ctx.beginPath();
  ctx.arc(0, 0, radius + 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Orbiting tick marks
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x1 = Math.cos(a) * (radius + 20);
    const y1 = Math.sin(a) * (radius + 20);
    const x2 = Math.cos(a) * (radius + 31);
    const y2 = Math.sin(a) * (radius + 31);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();

  // Main disc
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = pal.celestialCore;
  ctx.fill();

  if (reality === 'eclipse') {
    // Glowing cyan corona rim
    ctx.strokeStyle = '#38F2E6';
    ctx.lineWidth = 2.6;
    ctx.shadowColor = '#38F2E6';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else {
    // Subtle horizontal atmospheric banding across sun
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(217, 123, 72, 0.22)';
    for (let y = cy + 18; y < cy + radius; y += 14) {
      ctx.fillRect(cx - radius, y, radius * 2, 5);
    }
    ctx.restore();
  }

  // 4. Far geometric mountain/stepped-temple silhouette
  drawRuinLayer(ctx, pal.ruinFar, -camX * 0.45, -camY * 0.3, [
    [0, 540], [0, 390], [90, 390], [115, 345], [160, 345], [185, 390],
    [290, 390], [320, 310], [350, 290], [410, 290], [440, 310], [470, 390],
    [590, 390], [610, 330], [690, 330], [720, 385], [820, 385], [860, 320],
    [930, 320], [990, 390], [1040, 540],
  ]);

  // 5. Floating geometric monoliths (subtle bob)
  ctx.fillStyle = pal.ruinMid;
  const monoliths = [
    { x: 185, y: 175, w: 18, h: 66, p: 0.4 },
    { x: 770, y: 145, w: 22, h: 82, p: 1.9 },
    { x: 310, y: 120, w: 12, h: 38, p: 3.1 },
    { x: 645, y: 205, w: 14, h: 48, p: 4.5 },
  ];
  for (const m of monoliths) {
    const bob = Math.sin(time * 0.9 + m.p) * 5;
    const mx = m.x - camX * 0.65;
    const my = m.y + bob - camY * 0.45;
    ctx.beginPath();
    ctx.moveTo(mx + m.w / 2, my - 10);
    ctx.lineTo(mx + m.w, my + 8);
    ctx.lineTo(mx + m.w, my + m.h);
    ctx.lineTo(mx + m.w / 2, my + m.h + 12);
    ctx.lineTo(mx, my + m.h);
    ctx.lineTo(mx, my + 8);
    ctx.closePath();
    ctx.fill();

    // Glowing rune slit inside monolith
    ctx.fillStyle = reality === 'solar' ? 'rgba(255, 214, 128, 0.35)' : 'rgba(56, 242, 230, 0.45)';
    ctx.fillRect(mx + m.w / 2 - 1, my + 14, 2, m.h - 28);
    ctx.fillStyle = pal.ruinMid;
  }

  // 6. Mid stepped temple spires & archways
  drawRuinLayer(ctx, pal.ruinMid, -camX * 0.72, -camY * 0.45, [
    [-40, 540], [-40, 440], [50, 440], [50, 395], [105, 395], [105, 440],
    [220, 440], [235, 360], [265, 360], [280, 440],
    [410, 440], [425, 410], [545, 410], [560, 440],
    [685, 440], [700, 355], [728, 355], [743, 440],
    [870, 440], [885, 390], [960, 390], [1020, 440], [1040, 540],
  ]);

  // 7. Near horizon silhouette haze
  drawRuinLayer(ctx, pal.ruinNear, -camX * 0.95, -camY * 0.6, [
    [-40, 540], [-40, 478], [140, 478], [160, 462], [290, 462], [310, 488],
    [520, 488], [550, 468], [760, 468], [790, 484], [1020, 484], [1020, 540],
  ]);
}

function drawRuinLayer(
  ctx: CanvasRenderingContext2D,
  color: string,
  ox: number,
  oy: number,
  points: Array<[number, number]>
): void {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
