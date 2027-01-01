export type Reality = 'solar' | 'eclipse';

export type TileType =
  | 'EMPTY'
  | 'UNIVERSAL_SOLID'
  | 'SOLAR_SOLID'
  | 'ECLIPSE_SOLID'
  | 'SOLAR_SPIKE'
  | 'ECLIPSE_SPIKE'
  /** Hurts in the Sun and in the Moon */
  | 'THORNS'
  | 'PHASE_LOCK_ZONE'
  | 'WATER_ICE'
  | 'THERMAL_UPDRAFT'
  | 'CHECKPOINT'
  | 'CRUMBLE_BLOCK'
  | 'BREAKABLE_WALL'
  | 'SWITCH_PLATE'
  | 'LOCKED_GATE'
  | 'PULL_RING'
  | 'DASH_ORB'
  | 'SOLAR_SENTINEL'
  | 'ECLIPSE_WRAITH'
  | 'SEEKER_WISP'
  | 'PRISM_TURRET'
  | 'TIDE_JELLY'
  | 'SHARD_SOLAR'
  | 'SHARD_ECLIPSE'
  | 'SHARD_UNIVERSAL'
  | 'AUDIO_RELIC'
  | 'SPAWN'
  | 'EXIT_PORTAL'
  /** Explore only: a lever (press up), a lamp to light by walking past, a jar to break */
  | 'LEVER'
  | 'LAMP'
  | 'JAR'
  /** Explore only: a gate on the edge of a room, to a place that isn't built yet. Never opens */
  | 'SEALED_GATE'
  /** Explore only: a river too strong to swim against in the Sun, and ice in the Moon */
  | 'RIVER_LEFT'
  | 'RIVER_RIGHT'
  /** Explore only: a door that stands open while the sun shines on it */
  | 'SUN_DOOR'
  /** Explore only: solid wall in the Sun, and a shadow to slip through in the Moon */
  | 'SHADOW_GAP'
  /** Explore only: part of a ruin that is rubble in the Sun and builds itself up in the Moon */
  | 'RUIN_STONE'
  | 'DOOR';

export type GameMode =
  | 'title'
  | 'select'
  | 'playing'
  | 'paused'
  | 'complete'
  | 'editor'
  | 'testplay';

export type DeathCause = 'spike' | 'enemy' | 'phase_shatter' | 'fall' | 'restart';

export type GeneratorDifficulty = 'gentle' | 'balanced' | 'trial';
export type GeneratorTheme = 'mixed' | 'stepping' | 'bounce' | 'chimney' | 'phaselock';
export type MedalTier = 'none' | 'bronze' | 'eclipse' | 'solar';

export interface GhostFrame {
  t: number; // ms
  x: number;
  y: number;
  facing: 1 | -1;
  reality: Reality;
  /** On the first frame only: the layout it was recorded in (see ghosts.ts) */
  level?: string;
}

export type DoorSide = 'left' | 'right' | 'top' | 'bottom';

/** An opening at the edge of a world room (tile bounds are inclusive). */
export interface RoomDoor {
  id: string;
  side: DoorSide;
  c0: number;
  r0: number;
  c1: number;
  r1: number;
}

export interface LevelData {
  id: string;
  name: string;
  subtitle?: string;
  startingReality: Reality;
  cols: number;
  rows: number;
  tiles: TileType[][];
  isCustom?: boolean;
  isRandom?: boolean;
  randomSeed?: string;
  randomDifficulty?: GeneratorDifficulty;
  randomTheme?: GeneratorTheme;
  isScrolling?: boolean;
  audioRelicId?: string;
  parTimeMs?: number;
  /** Present only on connected world rooms (Explore mode). */
  room?: { biome: string; doors: RoomDoor[] };
}

/** HUD state for Explore mode; null while playing a Trial. */
export interface WorldHud {
  hearts: number;
  maxHearts: number;
  biome: string;
  roomsVisited: number;
  roomsTotal: number;
  shards: number;
  shardsTotal: number;
}

export interface InputState {
  moveX: number; // -1..1
  moveY: number; // -1..1 (used for 8-direction air dash)
  jumpHeld: boolean;
  jumpPressed: boolean;
  jumpReleased: boolean;
  dashPressed: boolean;
  shiftPressed: boolean;
  restartPressed: boolean;
  pausePressed: boolean;
  anyActionPressed: boolean;
}

export interface ScarfNode {
  x: number;
  y: number;
}

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  wallDir: -1 | 0 | 1; // -1 touching wall on left, 1 on right
  wallSliding: boolean;
  coyoteTimer: number;
  wallCoyoteTimer: number;
  lastWallDir: -1 | 0 | 1;
  jumpBufferTimer: number;
  wallJumpLockTimer: number;
  wallJumpDir: -1 | 0 | 1;
  phaseCooldownTimer: number;
  bounceCooldownTimer: number;
  /** Rising from a flower's throw, which letting go of jump does not cut short */
  thrown: boolean;
  dashAvailable: boolean;
  dashTimer: number;
  dashCooldownTimer: number;
  dashDirX: number;
  dashDirY: number;
  inPhaseLock: boolean;
  inWater: boolean;
  onIce: boolean;
  inUpdraft: boolean;
  phaseLockDenyTimer: number;
  dead: boolean;
  deathTimer: number;
  deathCause: DeathCause | null;
  deathX: number;
  deathY: number;
  squashX: number;
  squashY: number;
  runCycle: number;
  footstepTimer: number;
  wallSparkTimer: number;
  scarf: ScarfNode[];
  /** 0 standing, 1 settled on a rest bench */
  sitting?: number;
}

export type ParticleKind =
  | 'dust'
  | 'puff'
  | 'spark'
  | 'shard'
  | 'ring'
  | 'shatter'
  | 'reform'
  | 'portal';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
  gravity: number;
  kind: ParticleKind;
  rotation: number;
  vRot: number;
}

export interface AmbientMote {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  phase: number;
  alpha: number;
}

export interface ShockwaveState {
  active: boolean;
  originX: number;
  originY: number;
  fromReality: Reality;
  toReality: Reality;
  elapsed: number;
  duration: number;
}

export interface ShardCoord {
  key: string;
  col: number;
  row: number;
  tile: 'SHARD_SOLAR' | 'SHARD_ECLIPSE' | 'SHARD_UNIVERSAL';
  collected: boolean;
  bobOffset: number;
}

export interface CrumbleBlockState {
  key: string;
  col: number;
  row: number;
  state: 'solid' | 'shaking' | 'broken';
  timer: number;
}

export interface EnemyProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  kind: 'solar' | 'eclipse';
  life: number;
  maxLife: number;
}

export interface EnemyState {
  id: string;
  archetype: 'sentinel' | 'wraith' | 'seeker' | 'turret' | 'jelly';
  kind: 'solar' | 'eclipse';
  spawnX: number;
  spawnY: number;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  dir: 1 | -1;
  speed: number;
  phaseOffset: number;
  fireTimer: number;
  dodgedThisPass: boolean;
}

export interface DashOrbState {
  key: string;
  col: number;
  row: number;
  active: boolean;
  respawnTimer: number;
}

export interface GameSnapshot {
  mode: GameMode;
  levelId: string;
  levelName: string;
  levelSubtitle?: string;
  levelIndex: number;
  totalCampaignLevels: number;
  isCustom: boolean;
  isRandom: boolean;
  randomSeed?: string;
  reality: Reality;
  inPhaseLock: boolean;
  inWater: boolean;
  onIce: boolean;
  inUpdraft: boolean;
  isScrolling: boolean;
  checkpointActive: boolean;
  progressPct: number;
  checkpointPcts: number[];
  activeStyleId: string;
  phaseLockPulse: number;
  timerMs: number;
  timerRunning: boolean;
  deaths: number;
  shardsCollected: number;
  totalShards: number;
  muted: boolean;
  volume: number;
  dashAvailable: boolean;
  activeTrackId: string;
  unlockedTracks: string[];
  relicToast: { trackId: string; trackName: string; mood: string; accent: string } | null;
  hasGhost: boolean;
  medal: MedalTier;
  flawlessRun: boolean;
  fps: number;
  gamepadConnected: boolean;
  showFirstLevelHints: boolean;
  isNewBestTime: boolean;
  isNewLowestDeaths: boolean;
  bestTimeMs: number | null;
  lowestDeaths: number | null;
  hasNextLevel: boolean;
  fromEditor: boolean;
  world: WorldHud | null;
  /** The character talking to the traveler right now */
  speech: { name: string; line: string; chapter?: string; part?: { at: number; of: number } } | null;
}

export interface PhysicsEvents {
  jumped: boolean;
  wallJumped: boolean;
  landed: boolean;
  landImpact: number;
  bounced: boolean;
  bounceX: number;
  bounceY: number;
  dashed: boolean;
  dashDirX: number;
  dashDirY: number;
  crumbledKeys: string[];
  refilledOrb: { col: number; row: number } | null;
  checkpointHit: { col: number; row: number } | null;
  enteredWater: boolean;
  exitedWater: boolean;
  shifted: boolean;
  shiftDenied: boolean;
  shiftNudged: boolean;
  died: boolean;
  deathCause: DeathCause | null;
  collectedShards: ShardCoord[];
  collectedRelic: { col: number; row: number } | null;
  reachedPortal: boolean;
  footstep: boolean;
  wallSpark: boolean;
}

export interface LevelRecord {
  bestTimeMs: number | null;
  lowestDeaths: number | null;
  maxShardsCollected: number;
  totalShards: number;
  completed: boolean;
  flawless?: boolean;
  medal?: MedalTier;
}
