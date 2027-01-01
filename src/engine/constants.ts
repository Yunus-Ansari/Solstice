export const INTERNAL_WIDTH = 960;
export const INTERNAL_HEIGHT = 540;
export const TILE_SIZE = 32;
export const GRID_COLS = 30;
export const GRID_ROWS = 17;
// 17 * 32 = 544px -> symmetrical 2px crop top/bottom preserves exact 960x540 (16:9) and 32px tiles
export const GRID_Y_OFFSET = -2;

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

// Player hitbox (slightly narrower than 32px tile for forgiving 1-tile clearances)
export const PLAYER_WIDTH = 20;
export const PLAYER_HEIGHT = 28;

// Horizontal movement
export const MAX_RUN_SPEED = 265;
export const GROUND_ACCEL = 2400;
export const GROUND_FRICTION = 2200;
export const AIR_ACCEL = 1700;
export const AIR_DRAG = 800;

// Vertical movement & jumping
export const JUMP_VEL = -580;
export const GRAVITY_RISE = 1700;
export const GRAVITY_FALL = 2650;
export const MAX_FALL_SPEED = 680;
export const VARIABLE_JUMP_CUT = 0.5;
export const BOUNCE_MULTIPLIER = 1.5;
export const BOUNCE_VEL = JUMP_VEL * BOUNCE_MULTIPLIER; // -870 px/s

// Platformer feel safeguards
export const COYOTE_TIME = 0.1; // 100ms
export const WALL_COYOTE_TIME = 0.08; // 80ms
export const JUMP_BUFFER_TIME = 0.1; // 100ms
export const CORNER_CORRECTION_PX = 6;

// Wall slide & wall jump
export const WALL_SLIDE_MAX_SPEED = 110;
export const WALL_JUMP_VY = -560;
export const WALL_JUMP_VX = 300;
export const WALL_JUMP_LOCK_TIME = 0.12; // 120ms

// Air Dash (Celeste-inspired 8-directional burst, recharges on land/bounce/orb)
export const DASH_SPEED = 540;
export const DASH_BURST = 1.35; // starts this much faster than DASH_SPEED...
export const DASH_EASE = 0.6; // ...and loses this much by the end
export const DASH_DURATION = 0.18; // 180ms (~98px / 3 tiles)
export const DASH_COOLDOWN = 0.32; // counted from the start of the dash; an orb clears it
export const DASH_END_SPEED_RATIO = 0.48;

// Crumbling blocks & dash refill orbs
export const CRUMBLE_DELAY = 0.48; // shakes before breaking
export const CRUMBLE_RESPAWN = 2.2;
export const DASH_ORB_RESPAWN = 2.0;

// Dual-reality media (Oasis Water in Solar <-> Glacial Ice in Eclipse; Thermal Updrafts in Solar)
export const ICE_ACCEL = 880;
export const ICE_FRICTION = 260;
export const WATER_GRAVITY = 380;
export const WATER_SINK = 70; // slow drift down while the pilgrim does nothing
export const WATER_DIVE_VEL = 230; // holding down
export const WATER_RISE_VEL = -200; // holding up on a stick; jump rises faster and leaps out
export const WATER_SWIM_VEL = -235;
export const WATER_BREACH_VEL = -550; // Crisp leap out of oasis water (clears up to 2-tile bank edges smoothly)
export const WATER_EDGE_STEP_PX = 10; // Forgiving lip step-up when exiting water onto a ledge
export const WATER_MAX_SPEED = 185;
export const WATER_ACCEL = 1150;
export const WATER_DRAG = 620;
// A river in the Sun. Swimming against it is slower than the water, so nobody gets across that way
export const RIVER_SPEED = 300;
export const RIVER_AGAINST = 150;
export const RIVER_ALONG = 80;
export const RIVER_PULL = 1500;
export const UPDRAFT_ACCEL = 2300;
export const UPDRAFT_MAX_RISE = -280;

// Scrolling camera
export const CAMERA_LOOKAHEAD_X = 72;
export const CAMERA_SMOOTH_X = 7.5;
export const CAMERA_SMOOTH_Y = 6.5;

// Phase shifting
export const PHASE_COOLDOWN = 0.12; // 120ms
export const PHASE_NUDGE_PX = 6;
export const PHASE_SHOCKWAVE_DURATION = 0.18; // 180ms
export const BOUNCE_COOLDOWN = 0.09;
/** Seconds a flower keeps moving after it has thrown somebody */
export const BLOOM_SPRING_TIME = 0.95;

// Juice timings
export const DEATH_DURATION = 0.22; // 220ms shatter + reform
export const HITSTOP_DURATION = 0.03; // 30ms
export const SHAKE_DECAY = 28;

// Derived reachability constants (exported for level validator & tests)
export const DERIVED_JUMP_APEX_PX = (JUMP_VEL * JUMP_VEL) / (2 * GRAVITY_RISE); // ~98.94px (3.09 tiles)
export const DERIVED_JUMP_APEX_TILES = DERIVED_JUMP_APEX_PX / TILE_SIZE;
export const DERIVED_BOUNCE_APEX_PX = (BOUNCE_VEL * BOUNCE_VEL) / (2 * GRAVITY_RISE); // ~222.6px (6.96 tiles)
export const DERIVED_BOUNCE_APEX_TILES = DERIVED_BOUNCE_APEX_PX / TILE_SIZE;
export const DERIVED_FLAT_AIRTIME_S =
  Math.abs(JUMP_VEL) / GRAVITY_RISE + Math.sqrt((2 * DERIVED_JUMP_APEX_PX) / GRAVITY_FALL);
export const DERIVED_FLAT_REACH_TILES = (MAX_RUN_SPEED * DERIVED_FLAT_AIRTIME_S) / TILE_SIZE; // ~5.09 tiles

// Scarf ribbon
export const SCARF_SEGMENTS = 8;
export const SCARF_SEGMENT_LENGTH = 4.2;

export const GAMEPAD_DEADZONE = 0.22;
