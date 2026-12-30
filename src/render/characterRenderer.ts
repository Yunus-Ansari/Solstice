import { DEATH_DURATION } from '../engine/constants';
import type { PlayerState, Reality } from '../engine/types';
import type { TravelerStyle } from '../storage/cosmetics';
import { drawDashTrail, drawWallScratch } from './dashRenderer';
import { drawTraveler, drawTravelerShadow } from './travelerRenderer';
import type { RealityPalette } from './palettes';

/** The Traveler with everything around them: respawn ring, water, dash streaks and companion. */
export function drawCharacter(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  pal: RealityPalette,
  reality: Reality,
  time: number,
  style?: TravelerStyle,
  petId: string = 'firefly',
  /** -1 while the camera looks up, 1 while it looks down */
  look = 0
): void {
  const activeScarf = style
    ? reality === 'solar'
      ? style.solarScarf
      : style.eclipseScarf
    : pal.scarfColor;
  const activeCloak = style
    ? reality === 'solar'
      ? style.solarCloak
      : style.eclipseCloak
    : pal.cloakBody;

  if (player.dead) {
    const progress = 1 - Math.max(0, player.deathTimer) / DEATH_DURATION;
    if (progress > 0.55) {
      const reformT = (progress - 0.55) / 0.45;
      const radius = (1 - reformT) * 28 + 2;
      ctx.save();
      ctx.strokeStyle = pal.scarfColor;
      ctx.globalAlpha = reformT * 0.9;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x + player.w / 2, player.y + player.h / 2, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    return;
  }

  const isSwimming = player.inWater && player.dashTimer <= 0;

  // Shimmering oasis bubble trail & subtle water ripple rings when swimming
  if (isSwimming) {
    ctx.save();
    // Subtle translucent ripple halo around chest
    const rip = (time * 1.7) % 1;
    ctx.strokeStyle = 'rgba(186, 255, 248, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = (1 - rip) * 0.5;
    ctx.beginPath();
    ctx.ellipse(
      player.x + player.w / 2,
      player.y + player.h * 0.45,
      8 + rip * 14,
      3 + rip * 5,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();

    // Rising bubble trail
    ctx.strokeStyle = 'rgba(224, 255, 252, 0.85)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 5; i++) {
      const bt = (time * 1.5 + i * 0.23) % 1;
      const bx =
        player.x +
        player.w / 2 -
        player.facing * (4 + i * 2) +
        Math.sin(time * 3.8 + i * 1.9) * 6;
      const by = player.y + 12 - bt * 24;
      ctx.globalAlpha = (1 - bt) * 0.82;
      ctx.beginPath();
      ctx.arc(bx, by, 1.3 + (i % 3) * 0.85, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  const drawBody = (to: CanvasRenderingContext2D) =>
    drawTraveler(to, player, { scarf: activeScarf, cloak: activeCloak }, reality, time, look);
  drawDashTrail(ctx, player, reality, time, drawBody);
  drawBody(ctx);
  drawWallScratch(ctx, player, reality, time);

  // Noticeable, expressive Companion Pet hovering clearly above the Traveler's shoulder (~2x bigger!)
  if (petId !== 'none') {
    const bobAngle = time * 2.2;
    const petX = player.x + player.w / 2 - player.facing * 24 + Math.cos(bobAngle * 0.9) * 5;
    const petY = player.y - 16 + Math.sin(bobAngle * 1.4) * 5.5;
    ctx.save();
    ctx.translate(petX, petY);

    // Trailing twinkle spark
    const spX = Math.sin(time * 5.2) * 8 - player.facing * 6;
    const spY = Math.cos(time * 4.5) * 4 + 4;
    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(time * 7);
    ctx.beginPath();
    ctx.arc(spX, spY, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    if (petId === 'jelly') {
      // Lush glowing miniature Tide Jellyfish
      const jGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 15);
      jGrad.addColorStop(0, 'rgba(94, 234, 212, 0.52)');
      jGrad.addColorStop(1, 'rgba(94, 234, 212, 0)');
      ctx.fillStyle = jGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();

      // Bell dome
      ctx.fillStyle = '#2DD4BF';
      ctx.strokeStyle = '#CCFBF1';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cute glowing eyes
      ctx.fillStyle = '#042F2E';
      ctx.beginPath();
      ctx.arc(player.facing * 2 - 1.5, -2.5, 1.1, 0, Math.PI * 2);
      ctx.arc(player.facing * 2 + 2.2, -2.5, 1.1, 0, Math.PI * 2);
      ctx.fill();

      // Swaying translucent tentacles
      ctx.strokeStyle = '#99F6E4';
      ctx.lineWidth = 1.3;
      const sway = Math.sin(time * 6.5) * 2.6;
      for (const tx of [-4.5, -1.5, 1.5, 4.5]) {
        ctx.beginPath();
        ctx.moveTo(tx, 0);
        ctx.quadraticCurveTo(tx + sway, 4.5, tx - sway * 0.6, 8.5);
        ctx.stroke();
      }
    } else if (petId === 'moonlet') {
      // Crisp glowing Crescent Moonlet
      const mGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 15);
      mGrad.addColorStop(0, 'rgba(56, 242, 230, 0.5)');
      mGrad.addColorStop(1, 'rgba(56, 242, 230, 0)');
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#67E8F9';
      ctx.beginPath();
      ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0B1224';
      ctx.beginPath();
      ctx.arc(player.facing * 2.8, -1.8, 5.4, 0, Math.PI * 2);
      ctx.fill();

      // Tiny orbiting star
      const sx = Math.cos(time * 3.8) * 10.5;
      const sy = Math.sin(time * 3.8) * 6.5;
      ctx.fillStyle = '#ECFEFF';
      ctx.beginPath();
      ctx.arc(sx, sy, 1.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (petId === 'prism') {
      // Spinning Golden Prism Crystal
      const pGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 15);
      pGrad.addColorStop(0, 'rgba(255, 209, 102, 0.58)');
      pGrad.addColorStop(1, 'rgba(255, 209, 102, 0)');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(time * 1.6);
      ctx.fillStyle = '#FFD166';
      ctx.strokeStyle = '#FFFBEB';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -8.5);
      ctx.lineTo(6.2, 0);
      ctx.lineTo(0, 8.5);
      ctx.lineTo(-6.2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(0, -3.5);
      ctx.lineTo(2.4, 0);
      ctx.lineTo(0, 3.5);
      ctx.lineTo(-2.4, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      // Bright Firefly Spark companion with animated wings!
      const fGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 14);
      fGrad.addColorStop(0, 'rgba(255, 232, 130, 0.65)');
      fGrad.addColorStop(1, 'rgba(255, 209, 102, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();

      // Fluttering translucent wings
      const wingFlap = Math.abs(Math.sin(time * 18)) * 5.5 + 2;
      ctx.fillStyle = 'rgba(255, 250, 220, 0.65)';
      ctx.beginPath();
      ctx.ellipse(-4.5, -2.5, 4.5, wingFlap * 0.45, -0.5, 0, Math.PI * 2);
      ctx.ellipse(4.5, -2.5, 4.5, wingFlap * 0.45, 0.5, 0, Math.PI * 2);
      ctx.fill();

      // Warm glowing body
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/**
 * Renders the translucent Personal Best ghost replay silhouette racing alongside the player.
 */
export function drawGhostTraveler(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  reality: Reality
): void {
  ctx.save();
  ctx.globalAlpha *= 0.34;
  drawTravelerShadow(ctx, x, y, facing, reality === 'solar' ? '#FFD166' : '#38F2E6');
  ctx.restore();
}
