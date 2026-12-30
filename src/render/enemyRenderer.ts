import type { EnemyProjectile, EnemyState, Reality } from '../engine/types';
import { isEnemyActive } from '../engine/enemies';
import { drawCreature } from './creatureRenderer';

/**
 * Draws the creatures and what the crystals fire. Awake they can hurt you; on the other side of
 * the world the same creature is asleep, see-through and harmless.
 */
export function drawEnemies(
  ctx: CanvasRenderingContext2D,
  enemies: EnemyState[],
  projectiles: EnemyProjectile[],
  reality: Reality,
  time: number
): void {
  for (const e of enemies) {
    const asleep = !isEnemyActive(e, reality);
    const bob = e.archetype === 'turret' ? 0 : Math.sin(time * (asleep ? 1.6 : 4.2) + e.phaseOffset) * 2.2;
    ctx.save();
    ctx.translate(e.x + e.w / 2, e.y + e.h / 2 + bob);
    drawCreature(ctx, e.archetype, {
      time,
      phase: e.phaseOffset,
      dir: e.dir,
      asleep,
      charge: asleep || e.archetype !== 'turret' ? 0 : Math.max(0, 1 - e.fireTimer / 0.8),
    });
    ctx.restore();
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
  const solarKind = archetype === 'sentinel' || archetype === 'seeker' || archetype === 'jelly';
  ctx.save();
  ctx.translate(tx + 16, ty + 16);
  drawCreature(ctx, archetype, {
    time: 0,
    phase: 0,
    dir: archetype === 'wraith' || archetype === 'turret' ? -1 : 1,
    asleep: solarKind !== (reality === 'solar'),
    charge: 0,
  });
  ctx.restore();
}
