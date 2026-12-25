import { DEATH_DURATION } from '../engine/constants';
import type { PlayerState, Reality } from '../engine/types';
import type { TravelerStyle } from '../storage/cosmetics';
import type { RealityPalette } from './palettes';

/**
 * Renders the cloaked traveler with:
 * - Multi-segment tapered trailing scarf ribbon (customizable via Shard-unlocked Styles!)
 * - Velocity-driven cloak lean & squash-and-stretch transform
 * - Glowing tracking eyes & hood silhouette
 * - Crisp cooldown halo indicator when dash/phase is ready
 * - Geometric shatter/reform burst during the 220ms instant respawn window
 */
export function drawCharacter(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  pal: RealityPalette,
  reality: Reality,
  time: number,
  style?: TravelerStyle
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
    // Brief geometric implosion ring right before reform completes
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

  // 1. Trailing scarf ribbon (dims softly when Air Dash is spent — instant Celeste-style visual cue!)
  if (player.scarf.length >= 2) {
    ctx.save();
    const scarfCol = player.dashAvailable ? activeScarf : reality === 'solar' ? '#A8896C' : '#4C7C8C';
    ctx.strokeStyle = scarfCol;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 0; i < player.scarf.length - 1; i++) {
      const a = player.scarf[i];
      const b = player.scarf[i + 1];
      const t = 1 - i / player.scarf.length;
      ctx.lineWidth = Math.max(2, t * 7.2);
      ctx.globalAlpha = (player.dashAvailable ? 0.62 : 0.35) + t * 0.38;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Main body anchored at bottom-center for crisp squash-and-stretch
  const footX = player.x + player.w / 2;
  const footY = player.y + player.h;
  const lean = Math.max(-0.16, Math.min(0.16, player.vx / 1800));
  const bob =
    player.grounded && Math.abs(player.vx) > 30
      ? Math.abs(Math.sin(player.runCycle * 1.4)) * -2.2
      : Math.sin(time * 3.5) * 0.6;

  ctx.save();
  ctx.translate(footX, footY + bob);
  ctx.rotate(lean);
  ctx.scale(player.squashX, player.squashY);

  // Subtle ambient contact shadow when grounded
  if (player.grounded) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Animated feet
  const stride =
    player.grounded && Math.abs(player.vx) > 25 ? Math.sin(player.runCycle * 1.8) * 4.5 : 0;
  ctx.fillStyle = pal.cloakShade;
  ctx.beginPath();
  ctx.roundRect(-6.5 + stride, -5, 5, 5, 2);
  ctx.roundRect(1.5 - stride, -5, 5, 5, 2);
  ctx.fill();

  // Flowing cloak body (trapezoid silhouette tapering at shoulders)
  ctx.fillStyle = activeCloak;
  ctx.beginPath();
  ctx.moveTo(-10.5, -3);
  ctx.quadraticCurveTo(-9, -15, -5.5, -20);
  ctx.lineTo(5.5, -20);
  ctx.quadraticCurveTo(9, -15, 10.5, -3);
  ctx.closePath();
  ctx.fill();

  // Subtle rim highlight along cloak edge matching reality
  ctx.strokeStyle = reality === 'solar' ? 'rgba(255, 232, 173, 0.5)' : 'rgba(56, 242, 230, 0.6)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(player.facing * 5.5, -20);
  ctx.quadraticCurveTo(player.facing * 9, -14, player.facing * 10, -4);
  ctx.stroke();

  // Inner cloak fold shade
  ctx.fillStyle = pal.cloakShade;
  ctx.beginPath();
  ctx.moveTo(-player.facing * 2, -19);
  ctx.lineTo(-player.facing * 8, -3);
  ctx.lineTo(-player.facing * 2, -3);
  ctx.closePath();
  ctx.fill();

  // Scarf collar band
  ctx.fillStyle = activeScarf;
  ctx.beginPath();
  ctx.roundRect(-7, -20.5, 14, 4.5, 2);
  ctx.fill();

  // Hooded head silhouette
  ctx.fillStyle = activeCloak;
  ctx.beginPath();
  ctx.arc(0, -23.5, 8.2, 0, Math.PI * 2);
  ctx.fill();
  // Pointed back hood tuft
  ctx.beginPath();
  ctx.moveTo(-player.facing * 3, -29);
  ctx.lineTo(-player.facing * 11, -24.5);
  ctx.lineTo(-player.facing * 5, -19.5);
  ctx.closePath();
  ctx.fill();

  // Dark inner visor recess for crisp eye contrast
  ctx.fillStyle = '#090910';
  ctx.beginPath();
  ctx.ellipse(player.facing * 2.8, -23.2, 4.8, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glowing eyes tracking facing direction with natural periodic blink (zero-blur crisp glow)
  const blinkPhase = time % 3.6;
  const isBlinking = blinkPhase > 3.48 && !player.wallSliding;
  ctx.fillStyle = player.dashAvailable ? pal.eyeColor : '#94A3B8';
  const ex = player.facing * 2.6;
  if (isBlinking) {
    ctx.fillRect(ex - 3, -23.6, 2.8, 1);
    ctx.fillRect(ex + 0.8, -23.6, 2.8, 1);
  } else {
    ctx.beginPath();
    ctx.ellipse(ex - 1.6, -23.4, 1.35, 1.8, 0, 0, Math.PI * 2);
    ctx.ellipse(ex + 2.2, -23.4, 1.35, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fractured Prism Lantern carried at the Traveler's hip (Solar sun-core <-> Eclipse crescent)
  const lanternX = player.facing * 7.8;
  const lanternY = -10.5 + Math.sin(time * 4.2 + player.runCycle * 0.4) * 1.1;
  ctx.fillStyle = reality === 'solar' ? '#FFD166' : '#38F2E6';
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(lanternX, lanternY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.95;
  ctx.beginPath();
  if (reality === 'solar') {
    ctx.arc(lanternX, lanternY, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.arc(lanternX, lanternY, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = activeCloak;
    ctx.beginPath();
    ctx.arc(lanternX + player.facing * 1.1, lanternY - 0.6, 2.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny phase-ready / dash-ready diamond emblem floating above hood
  if (player.dashAvailable) {
    ctx.fillStyle = '#34D399';
    ctx.globalAlpha = 0.78 + Math.sin(time * 5.5) * 0.2;
    ctx.beginPath();
    ctx.moveTo(0, -37.5 + Math.sin(time * 4) * 1.2);
    ctx.lineTo(2.4, -35 + Math.sin(time * 4) * 1.2);
    ctx.lineTo(0, -32.5 + Math.sin(time * 4) * 1.2);
    ctx.lineTo(-2.4, -35 + Math.sin(time * 4) * 1.2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  // 3. Orbiting Companion Spirit Wisp (zero-DB cosmetic/character touch!)
  const wispAngle = time * 2.1;
  const wispX = player.x + player.w / 2 - player.facing * 16 + Math.cos(wispAngle) * 5.5;
  const wispY = player.y + 4 + Math.sin(wispAngle * 1.35) * 4.5;
  const wispColor = reality === 'solar' ? '#FFF3B0' : '#7DF9FF';
  ctx.save();
  ctx.fillStyle = wispColor;
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.arc(wispX, wispY, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.arc(wispX, wispY, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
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
  const footX = x + 10;
  const footY = y + 28;
  const color = reality === 'solar' ? '#FFD166' : '#38F2E6';

  ctx.save();
  ctx.translate(footX, footY);
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;

  // Cloak outline
  ctx.beginPath();
  ctx.moveTo(-9.5, -3);
  ctx.quadraticCurveTo(-8, -14, -5, -19.5);
  ctx.lineTo(5, -19.5);
  ctx.quadraticCurveTo(8, -14, 9.5, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hood silhouette
  ctx.beginPath();
  ctx.arc(0, -23, 7.2, 0, Math.PI * 2);
  ctx.fill();

  // Faint eye glint
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(facing * 2.8, -23, 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
