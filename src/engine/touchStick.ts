export interface StickVector {
  moveX: -1 | 0 | 1;
  moveY: -1 | 0 | 1;
}

/** Share of the stick's travel that counts as "not pointing anywhere" */
export const STICK_DEADZONE = 0.26;

const DEG = Math.PI / 180;
/** Running has to survive a wobbly thumb, so level is wider than up, and down is the hardest to hit */
const UP_FROM_LEVEL = 27 * DEG;
const DOWN_FROM_LEVEL = 34 * DEG;
const SIDE_FROM_VERTICAL = 24 * DEG;

/** Turns a thumb offset (y grows downward) into one of eight directions, at full strength like the arrow keys. */
export function stickVector(dx: number, dy: number, radius: number): StickVector {
  if (radius <= 0 || Math.hypot(dx, dy) < radius * STICK_DEADZONE) return { moveX: 0, moveY: 0 };
  const fromLevel = Math.atan2(Math.abs(dy), Math.abs(dx));
  const vertical = fromLevel > (dy < 0 ? UP_FROM_LEVEL : DOWN_FROM_LEVEL);
  const sideways = fromLevel < Math.PI / 2 - SIDE_FROM_VERTICAL;
  return {
    moveX: sideways ? (dx < 0 ? -1 : 1) : 0,
    moveY: vertical ? (dy < 0 ? -1 : 1) : 0,
  };
}

/** A floating stick trails a thumb that drags past its rim, so turning back responds at once. */
export function trailBase(
  base: { x: number; y: number },
  thumb: { x: number; y: number },
  radius: number
): { x: number; y: number } {
  const dx = thumb.x - base.x;
  const dy = thumb.y - base.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= radius) return base;
  const pull = (dist - radius) / dist;
  return { x: base.x + dx * pull, y: base.y + dy * pull };
}
