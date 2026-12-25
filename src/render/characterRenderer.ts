import { DEATH_DURATION } from '../engine/constants';
import type { PlayerState, Reality } from '../engine/types';
import type { TravelerStyle } from '../storage/cosmetics';
import type { RealityPalette } from './palettes';

/**
 * Renders the cloaked Traveler (Horizon Bearer) with expressive animations:
 * - Idle: gentle breathing, periodic blinking & glancing left/right!
 * - Running: brisk stride, forward lean & rhythmic bob
 * - Swimming: tilted horizontal stroke, kicking feet & rising oasis bubbles
 * - Ice skating: sleek forward glide lean with subtle frost glint
 * - Jumping/Falling: tucked rise, billowing fall cloak & braced wall-slide
 * - Dashing: stretched kinetic silhouette with glowing Prism Lantern streak
 * - Orbiting Companion Spirit wisp
 */
export function drawCharacter(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  pal: RealityPalette,
  reality: Reality,
  time: number,
  style?: TravelerStyle,
  petId: string = 'firefly'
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

  const speedX = Math.abs(player.vx);
  const isIdle = player.grounded && speedX < 14 && !player.inWater && player.dashTimer <= 0;
  const isSwimming = player.inWater && player.dashTimer <= 0;
  const isDashing = player.dashTimer > 0;
  const isRising = !player.grounded && !isSwimming && player.vy < -40;
  const isFalling = !player.grounded && !isSwimming && player.vy > 80;

  // Periodic idle glance left/right every ~6.5s so the Traveler feels alive!
  let lookDir: 1 | -1 = player.facing;
  let idleHeadShift = 0;
  if (isIdle) {
    const glanceCycle = time % 6.8;
    if (glanceCycle > 2.4 && glanceCycle < 3.6) {
      lookDir = (player.facing * -1) as 1 | -1;
      idleHeadShift = lookDir * 1.4;
    } else if (glanceCycle > 4.6 && glanceCycle < 5.5) {
      idleHeadShift = player.facing * 1.2;
    }
  }

  // 1. Trailing scarf ribbon (dims softly when Air Dash is spent)
  if (player.scarf.length >= 2) {
    ctx.save();
    const scarfCol = player.dashAvailable
      ? activeScarf
      : reality === 'solar'
      ? '#A8896C'
      : '#4C7C8C';
    ctx.strokeStyle = scarfCol;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 0; i < player.scarf.length - 1; i++) {
      const a = player.scarf[i];
      const b = player.scarf[i + 1];
      const t = 1 - i / player.scarf.length;
      ctx.lineWidth = Math.max(2, t * (isDashing ? 8.2 : 7.2));
      ctx.globalAlpha = (player.dashAvailable ? 0.62 : 0.35) + t * 0.38;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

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

  // Kinetic dash energy aura & crisp wind-streak lines when dashing!
  if (isDashing) {
    const dcx = player.x + player.w / 2;
    const dcy = player.y + player.h / 2;
    const dashAngle = Math.atan2(player.dashDirY, player.dashDirX);
    ctx.save();
    ctx.translate(dcx, dcy);
    ctx.rotate(dashAngle);
    // Soft glowing slipstream cone
    const cone = ctx.createLinearGradient(-28, 0, 12, 0);
    cone.addColorStop(0, 'rgba(52, 211, 153, 0)');
    cone.addColorStop(1, 'rgba(110, 231, 183, 0.55)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-26, -12);
    ctx.lineTo(-22, 0);
    ctx.lineTo(-26, 12);
    ctx.closePath();
    ctx.fill();
    // Crisp speed lines trailing behind
    ctx.strokeStyle = 'rgba(236, 253, 255, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(-28, -8);
    ctx.moveTo(-10, 0);
    ctx.lineTo(-34, 0);
    ctx.moveTo(-6, 8);
    ctx.lineTo(-28, 8);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Main body anchored at bottom-center
  const footX = player.x + player.w / 2;
  const footY = player.y + player.h;

  let lean = Math.max(-0.18, Math.min(0.18, player.vx / 1700));
  if (isSwimming) {
    // Smooth dynamic freestyle glide tilt reacting to horizontal & vertical swim direction
    const horizFactor = Math.max(-1, Math.min(1, player.vx / 130));
    const vertTilt = Math.max(-0.22, Math.min(0.22, player.vy / 480));
    lean =
      (Math.abs(horizFactor) > 0.12 ? horizFactor * 0.52 : player.facing * 0.24) +
      vertTilt * player.facing +
      Math.sin(time * 5.2) * 0.06;
  } else if (player.wallSliding) {
    lean = -player.wallDir * 0.14;
  } else if (player.onIce && speedX > 30) {
    lean = player.facing * 0.2;
  } else if (isDashing) {
    lean = player.dashDirX * 0.42;
  }

  const breathScaleY = isIdle ? 1 + Math.sin(time * 2.4) * 0.025 : 1;
  const breathScaleX = isIdle ? 1 - Math.sin(time * 2.4) * 0.015 : 1;
  const dashStretchX = isDashing ? 1.24 : 1;
  const dashStretchY = isDashing ? 0.84 : 1;
  const bob =
    isSwimming
      ? Math.sin(time * 4.8) * 1.8 - 2
      : player.grounded && speedX > 30
      ? Math.abs(Math.sin(player.runCycle * 1.4)) * -2.4
      : Math.sin(time * 2.4) * 0.7;

  ctx.save();
  ctx.translate(footX, footY + bob);
  ctx.rotate(lean);
  ctx.scale(
    player.squashX * breathScaleX * dashStretchX,
    player.squashY * breathScaleY * dashStretchY
  );

  // Ground contact shadow (or crisp frost glint on Glacial Ice)
  if (player.grounded) {
    if (player.onIce) {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Animated feet (run stride, brisk flutter-kick swim, jump tuck, idle stance)
  ctx.fillStyle = pal.cloakShade;
  if (isSwimming) {
    const kickA = Math.sin(time * 13.5) * 5.2;
    const kickB = Math.cos(time * 13.5) * 3.2;
    ctx.beginPath();
    ctx.roundRect(-7.5 + kickA * 0.7, -5.2 + kickB * 0.35, 6, 3.8, 2);
    ctx.roundRect(1.5 - kickA * 0.7, -4.4 - kickB * 0.35, 6, 3.8, 2);
    ctx.fill();
  } else if (isRising) {
    ctx.beginPath();
    ctx.roundRect(-6.5, -7.5, 5, 5, 2);
    ctx.roundRect(1.5, -5.5, 5, 5, 2);
    ctx.fill();
  } else {
    const stride =
      player.grounded && speedX > 25 ? Math.sin(player.runCycle * 1.8) * 4.8 : 0;
    ctx.beginPath();
    ctx.roundRect(-6.5 + stride, -5, 5, 5, 2);
    ctx.roundRect(1.5 - stride, -5, 5, 5, 2);
    ctx.fill();
  }

  // Flowing cloak body (billows wider while falling or swimming!)
  const hemFlare = isFalling ? 3.5 : isSwimming ? 2.5 : isDashing ? 2 : 0;
  ctx.fillStyle = activeCloak;
  ctx.beginPath();
  ctx.moveTo(-10.5 - hemFlare, -3);
  ctx.quadraticCurveTo(-9, -15, -5.5, -20);
  ctx.lineTo(5.5, -20);
  ctx.quadraticCurveTo(9, -15, 10.5 + hemFlare, -3);
  ctx.closePath();
  ctx.fill();

  // Alternating two-arm freestyle stroke when swimming
  if (isSwimming) {
    const s1 = Math.sin(time * 8.2);
    const c1 = Math.cos(time * 8.2);
    ctx.lineCap = 'round';
    // Back arm stroke
    ctx.strokeStyle = pal.cloakShade;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-player.facing * 3, -17);
    ctx.lineTo(player.facing * (-2 - s1 * 7), -12 - c1 * 4.5);
    ctx.stroke();
    // Front arm stroke
    ctx.strokeStyle = activeCloak;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(player.facing * 4, -17);
    ctx.lineTo(player.facing * (7 + s1 * 6.5), -11.5 + c1 * 4.5);
    ctx.stroke();
  }

  // Rim highlight along cloak edge matching reality
  ctx.strokeStyle = reality === 'solar' ? 'rgba(255, 232, 173, 0.55)' : 'rgba(56, 242, 230, 0.65)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(player.facing * 5.5, -20);
  ctx.quadraticCurveTo(player.facing * 9, -14, player.facing * (10 + hemFlare * 0.6), -4);
  ctx.stroke();

  // Inner cloak fold shade
  ctx.fillStyle = pal.cloakShade;
  ctx.beginPath();
  ctx.moveTo(-player.facing * 2, -19);
  ctx.lineTo(-player.facing * (8 + hemFlare * 0.5), -3);
  ctx.lineTo(-player.facing * 2, -3);
  ctx.closePath();
  ctx.fill();

  // Scarf collar band
  ctx.fillStyle = activeScarf;
  ctx.beginPath();
  ctx.roundRect(-7, -20.5, 14, 4.5, 2);
  ctx.fill();

  // Hooded head silhouette (subtly turns during idle glances!)
  const headX = idleHeadShift * 0.65;
  ctx.fillStyle = activeCloak;
  ctx.beginPath();
  ctx.arc(headX, -23.5, 8.2, 0, Math.PI * 2);
  ctx.fill();
  // Pointed back hood tuft
  ctx.beginPath();
  ctx.moveTo(headX - lookDir * 3, -29);
  ctx.lineTo(headX - lookDir * 11, -24.5);
  ctx.lineTo(headX - lookDir * 5, -19.5);
  ctx.closePath();
  ctx.fill();

  // Dark inner visor recess
  ctx.fillStyle = '#090910';
  ctx.beginPath();
  ctx.ellipse(headX + lookDir * 2.8, -23.2, 4.8, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glowing eyes tracking lookDir with natural periodic blink
  const blinkPhase = time % 3.6;
  const isBlinking = blinkPhase > 3.48 && !player.wallSliding && !isDashing;
  ctx.fillStyle = player.dashAvailable ? pal.eyeColor : '#94A3B8';
  const ex = headX + lookDir * 2.6;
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
  const lanternX = player.facing * 7.8 + (isDashing ? -player.dashDirX * 3 : 0);
  const lanternY = -10.5 + Math.sin(time * 4.2 + player.runCycle * 0.4) * 1.1;
  ctx.fillStyle = reality === 'solar' ? '#FFD166' : '#38F2E6';
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.arc(lanternX, lanternY, isDashing ? 8.5 : 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.96;
  ctx.beginPath();
  if (reality === 'solar') {
    ctx.arc(lanternX, lanternY, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.arc(lanternX, lanternY, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = activeCloak;
    ctx.beginPath();
    ctx.arc(lanternX + player.facing * 1.1, lanternY - 0.6, 2.0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clear Dash-Ready indicator above hood (solid glowing emerald orb = READY, hollow outline = SPENT)
  const indY = -36 + Math.sin(time * 4.2) * 1.1;
  if (player.dashAvailable) {
    ctx.fillStyle = 'rgba(52, 211, 153, 0.28)';
    ctx.beginPath();
    ctx.arc(0, indY, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#34D399';
    ctx.globalAlpha = 0.96;
    ctx.beginPath();
    ctx.moveTo(0, indY - 3.2);
    ctx.lineTo(3.2, indY);
    ctx.lineTo(0, indY + 3.2);
    ctx.lineTo(-3.2, indY);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, indY - 2.6);
    ctx.lineTo(2.6, indY);
    ctx.lineTo(0, indY + 2.6);
    ctx.lineTo(-2.6, indY);
    ctx.closePath();
    ctx.stroke();
  }

  ctx.restore();

  // 3. Noticeable, expressive Companion Pet hovering clearly above the Traveler's shoulder (~2x bigger!)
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
  const footX = x + 10;
  const footY = y + 28;
  const color = reality === 'solar' ? '#FFD166' : '#38F2E6';

  ctx.save();
  ctx.translate(footX, footY);
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;

  ctx.beginPath();
  ctx.moveTo(-9.5, -3);
  ctx.quadraticCurveTo(-8, -14, -5, -19.5);
  ctx.lineTo(5, -19.5);
  ctx.quadraticCurveTo(8, -14, 9.5, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, -23, 7.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 0.55;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(facing * 2.8, -23, 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
