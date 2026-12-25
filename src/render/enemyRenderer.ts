import type { EnemyProjectile, EnemyState, Reality } from '../engine/types';
import { isEnemyActive } from '../engine/enemies';

/**
 * Renders all 5 dual-reality enemy archetypes + Prism Turret energy orbs.
 * Every enemy switches cleanly between lethal active form and high-contrast
 * dashed ghost outline in the opposite reality!
 */
export function drawEnemies(
  ctx: CanvasRenderingContext2D,
  enemies: EnemyState[],
  projectiles: EnemyProjectile[],
  reality: Reality,
  time: number
): void {
  for (const e of enemies) {
    const active = isEnemyActive(e, reality);
    const bob = e.archetype === 'turret' ? 0 : Math.sin(time * 4.2 + e.phaseOffset) * 2.2;
    const cx = e.x + e.w / 2;
    const cy = e.y + e.h / 2 + bob;

    if (e.archetype === 'sentinel') {
      drawSolarSentinel(ctx, cx, cy, e.dir, active, time, e.phaseOffset);
    } else if (e.archetype === 'wraith') {
      drawEclipseWraith(ctx, cx, cy, e.dir, active, time, e.phaseOffset);
    } else if (e.archetype === 'seeker') {
      drawSeekerWisp(ctx, cx, cy, e.dir, active, time, e.phaseOffset);
    } else if (e.archetype === 'turret') {
      drawPrismTurret(ctx, cx, cy, e.dir, active, time, e.fireTimer);
    } else if (e.archetype === 'jelly') {
      drawTideJelly(ctx, cx, cy, active, time, e.phaseOffset);
    }
  }

  for (const p of projectiles) {
    const active = p.kind === reality;
    const angle = Math.atan2(p.vy, p.vx);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    if (!active) {
      ctx.strokeStyle = p.kind === 'solar' ? 'rgba(255, 209, 102, 0.55)' : 'rgba(56, 242, 230, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      continue;
    }
    const outer = p.kind === 'solar' ? 'rgba(255, 107, 53, 0.42)' : 'rgba(56, 242, 230, 0.38)';
    const mid = p.kind === 'solar' ? '#FF5E3A' : '#22D3EE';
    const core = '#FFFDF5';
    // Directional plasma comet tail
    const tail = ctx.createLinearGradient(-p.radius * 3.4, 0, p.radius, 0);
    tail.addColorStop(0, 'rgba(0,0,0,0)');
    tail.addColorStop(1, outer);
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(p.radius * 0.4, -p.radius * 0.9);
    ctx.lineTo(-p.radius * 3.4, 0);
    ctx.lineTo(p.radius * 0.4, p.radius * 0.9);
    ctx.closePath();
    ctx.fill();
    // Crisp glowing orb core
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mid;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(p.radius * 0.15, 0, p.radius * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawEnemyThumbnail(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  archetype: EnemyState['archetype'],
  reality: Reality
): void {
  const cx = tx + 16;
  const cy = ty + 16;
  const solarKind = archetype === 'sentinel' || archetype === 'seeker' || archetype === 'jelly';
  const active = (solarKind && reality === 'solar') || (!solarKind && reality === 'eclipse');

  if (archetype === 'sentinel') drawSolarSentinel(ctx, cx, cy, 1, active, 0, 0);
  else if (archetype === 'wraith') drawEclipseWraith(ctx, cx, cy, -1, active, 0, 0);
  else if (archetype === 'seeker') drawSeekerWisp(ctx, cx, cy, 1, active, 0, 0);
  else if (archetype === 'turret') drawPrismTurret(ctx, cx, cy, -1, active, 0, 1.5);
  else drawTideJelly(ctx, cx, cy, active, 0, 0);
}

function drawGhostCircle(
  ctx: CanvasRenderingContext2D,
  stroke: string,
  fill: string,
  dir: 1 | -1,
  time: number,
  doubleEye = false
): void {
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  ctx.lineWidth = 1.9;
  ctx.setLineDash([4, 3]);
  ctx.lineDashOffset = -time * 12;
  ctx.beginPath();
  ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = stroke;
  ctx.globalAlpha = 0.72;
  if (doubleEye) {
    ctx.beginPath();
    ctx.arc(dir * 2 - 2, -0.5, 1.2, 0, Math.PI * 2);
    ctx.arc(dir * 2 + 2.2, -0.5, 1.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(dir * 3, 0, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSolarSentinel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: 1 | -1,
  active: boolean,
  time: number,
  phase: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (!active) {
    drawGhostCircle(ctx, 'rgba(255, 209, 102, 0.72)', 'rgba(255, 209, 102, 0.14)', dir, time);
    ctx.restore();
    return;
  }

  // Layered solar ember aura with pulsing threat ring
  const pulse = Math.sin(time * 7 + phase) * 1.6;
  ctx.fillStyle = 'rgba(255, 102, 48, 0.24)';
  ctx.beginPath();
  ctx.arc(0, 0, 17 + pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 180, 72, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 13.5 + pulse * 0.4, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.rotate(time * 2.8 + phase);
  ctx.fillStyle = '#F97316';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(-3.4, -9);
    ctx.lineTo(0, -15.5);
    ctx.lineTo(3.4, -9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(-1.2, -9.5);
    ctx.lineTo(0, -13.2);
    ctx.lineTo(1.2, -9.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#F97316';
  }
  ctx.restore();

  // Polished armored sun-core sphere
  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.arc(0, 0, 10.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFD166';
  ctx.beginPath();
  ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.arc(-2.2, -2.5, 4.8, 0, Math.PI * 2);
  ctx.fill();

  // Sleek expressive crimson visor eye
  ctx.fillStyle = '#2A0B08';
  ctx.beginPath();
  ctx.ellipse(dir * 3.1, 0.2, 4.2, 2.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FF4D2E';
  ctx.beginPath();
  ctx.arc(dir * 4.1, 0.2, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(dir * 4.5, -0.4, 0.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEclipseWraith(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: 1 | -1,
  active: boolean,
  time: number,
  phase: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (!active) {
    drawGhostCircle(ctx, 'rgba(56, 242, 230, 0.72)', 'rgba(255, 78, 121, 0.14)', dir, time, true);
    ctx.restore();
    return;
  }

  // Electric indigo-rose phantom halo + layered tail ribbons
  ctx.fillStyle = 'rgba(244, 63, 94, 0.26)';
  ctx.beginPath();
  ctx.arc(0, 0, 16.5 + Math.sin(time * 7 + phase) * 1.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#7E22CE';
  const flutter = Math.sin(time * 10 + phase) * 2.8;
  ctx.beginPath();
  ctx.moveTo(-dir * 2, -8);
  ctx.quadraticCurveTo(-dir * 14, -6 + flutter, -dir * 18, -2.5);
  ctx.lineTo(-dir * 13, 1.5 + flutter * 0.5);
  ctx.lineTo(-dir * 17, 7.5 - flutter * 0.6);
  ctx.quadraticCurveTo(-dir * 9, 9.5, -dir * 2, 7.5);
  ctx.closePath();
  ctx.fill();

  // Inner bright energy core rim
  ctx.fillStyle = '#190F2E';
  ctx.strokeStyle = '#FF4E79';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 10.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Swept crescent horns with white tip glint
  ctx.fillStyle = '#FF4E79';
  ctx.beginPath();
  ctx.moveTo(-4, -7.5);
  ctx.lineTo(-8.8, -15.2);
  ctx.lineTo(-1, -10);
  ctx.closePath();
  ctx.moveTo(4, -7.5);
  ctx.lineTo(8.8, -15.2);
  ctx.lineTo(1, -10);
  ctx.closePath();
  ctx.fill();

  // Crisp glowing cyan predator eyes
  ctx.fillStyle = '#38F2E6';
  ctx.beginPath();
  ctx.ellipse(dir * 2.2 - 2.3, -0.5, 1.8, 2.5, -0.15, 0, Math.PI * 2);
  ctx.ellipse(dir * 2.2 + 2.5, -0.5, 1.8, 2.5, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(dir * 2.2 - 2.0, -1.2, 0.7, 0, Math.PI * 2);
  ctx.arc(dir * 2.2 + 2.8, -1.2, 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSeekerWisp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: 1 | -1,
  active: boolean,
  time: number,
  phase: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (!active) {
    drawGhostCircle(ctx, 'rgba(251, 146, 60, 0.72)', 'rgba(251, 146, 60, 0.14)', dir, time);
    ctx.restore();
    return;
  }

  // Fiery teardrop seeker aura
  ctx.fillStyle = 'rgba(251, 113, 45, 0.28)';
  ctx.beginPath();
  ctx.arc(0, 0, 15 + Math.sin(time * 9 + phase) * 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FB923C';
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.quadraticCurveTo(11, -3, 8, 8);
  ctx.quadraticCurveTo(0, 13, -8, 8);
  ctx.quadraticCurveTo(-11, -3, 0, -13);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.arc(0, 1, 5.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#7C2D12';
  ctx.beginPath();
  ctx.arc(dir * 2, 1, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPrismTurret(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: 1 | -1,
  active: boolean,
  time: number,
  fireTimer: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (!active) {
    drawGhostCircle(ctx, 'rgba(196, 181, 253, 0.7)', 'rgba(196, 181, 253, 0.12)', dir, time);
    ctx.restore();
    return;
  }

  const charge = Math.max(0, 1 - fireTimer / 0.8);
  if (charge > 0) {
    ctx.fillStyle = `rgba(255, 78, 121, ${0.22 + charge * 0.35})`;
    ctx.beginPath();
    ctx.arc(dir * 9, 0, 4 + charge * 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ornate rotating crystal frame behind turret
  ctx.save();
  ctx.rotate(time * 0.8);
  ctx.strokeStyle = 'rgba(196, 181, 253, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-10.5, -10.5, 21, 21);
  ctx.restore();

  // Diamond crystal turret pedestal
  ctx.fillStyle = '#1E1B4B';
  ctx.strokeStyle = '#C4B5FD';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(12, 0);
  ctx.lineTo(0, 13);
  ctx.lineTo(-12, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner faceted highlight
  ctx.fillStyle = 'rgba(196, 181, 253, 0.25)';
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, -2);
  ctx.lineTo(0, 2);
  ctx.lineTo(-6, -2);
  ctx.closePath();
  ctx.fill();

  // Glowing cannon lens pointing at player
  ctx.fillStyle = charge > 0.4 ? '#FF4E79' : '#38F2E6';
  ctx.beginPath();
  ctx.arc(dir * 4.5, 0, 4.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(dir * 5.2, -1, 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTideJelly(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  active: boolean,
  time: number,
  phase: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (!active) {
    drawGhostCircle(ctx, 'rgba(114, 239, 221, 0.65)', 'rgba(114, 239, 221, 0.12)', 1, time, true);
    ctx.restore();
    return;
  }

  // Soft golden-coral oasis jellyfish halo
  ctx.fillStyle = 'rgba(255, 160, 110, 0.25)';
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();

  // Dome bell
  ctx.fillStyle = '#FF9F68';
  ctx.beginPath();
  ctx.arc(0, -1, 10, Math.PI, 0);
  ctx.quadraticCurveTo(10, 3, 0, 3);
  ctx.quadraticCurveTo(-10, 3, -10, -1);
  ctx.fill();

  // Translucent inner sheen
  ctx.fillStyle = '#FFF3D6';
  ctx.beginPath();
  ctx.arc(-2.5, -5.5, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Swaying tentacles
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    const sway = Math.sin(time * 6 + phase + i) * 3;
    ctx.beginPath();
    ctx.moveTo(i * 4.5, 3);
    ctx.quadraticCurveTo(i * 4.5 + sway, 8, i * 4.5 - sway * 0.5, 12.5);
    ctx.stroke();
  }
  ctx.restore();
}
