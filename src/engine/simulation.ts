import { createCamera, snapCameraToPlayer, updateCamera, type CameraState } from './camera';
import {
  CRUMBLE_DELAY,
  CRUMBLE_RESPAWN,
  DASH_ORB_RESPAWN,
  DEATH_DURATION,
  HITSTOP_DURATION,
  PHASE_SHOCKWAVE_DURATION,
  SHAKE_DECAY,
  TILE_SIZE,
} from './constants';
import { createEnemiesFromLevel, resetEnemies, stepEnemies } from './enemies';
import { findSpeaker, placeNpcs } from './speech';
import { ParticleSystem } from './particles';
import { createPlayerAt, findSpawnTile, stepPlayerPhysics, updateScarf } from './physics';
import type {
  Afterimage,
  CrumbleBlockState,
  DashOrbState,
  DeathCause,
  EnemyProjectile,
  EnemyState,
  GameMode,
  GameSnapshot,
  GhostFrame,
  InputState,
  LevelData,
  LevelRecord,
  MedalTier,
  PlayerState,
  Reality,
  ShardCoord,
  ShockwaveState,
} from './types';
import {
  arrivalAt,
  createWorldProgress,
  DOOR_FADE_IN,
  DOOR_FADE_OUT,
  doorUnderPlayer,
  HURT_INVULN,
  isSafeGround,
  MAX_HEARTS,
  ROOM_BANNER_TIME,
  type Arrival,
  type WorldDef,
  type WorldProgress,
} from './world';

/** Live state of an Explore run (null while playing Trials, custom levels or the editor). */
export interface WorldRun {
  def: WorldDef;
  progress: WorldProgress;
  invulnTimer: number;
  /** Blink the player while invulnerable (after damage, not after walking through a door) */
  blink: boolean;
  /** Last firm ground: where falls and spikes put the player back */
  safe: { x: number; y: number; reality: Reality };
  fade: { phase: 'out' | 'in'; t: number; action?: () => void } | null;
  bannerTimer: number;
}

export interface SoundHooks {
  onJump?: () => void;
  onWallJump?: () => void;
  onDash?: () => void;
  onLand?: (impact: number) => void;
  onBounce?: () => void;
  onCrumble?: () => void;
  onOrbRefill?: () => void;
  onPhaseDodge?: () => void;
  onCheckpoint?: () => void;
  onBossStart?: () => void;
  onBossDefeated?: () => void;
  onSplash?: () => void;
  onTurretFire?: () => void;
  onEnvironment?: (inWater: boolean, flowIntensity: number) => void;
  onShift?: (toReality: Reality) => void;
  onShiftDenied?: () => void;
  onShard?: (collected: number, total: number) => void;
  onRelic?: (relicTrackId: string) => {
    trackName: string;
    mood: string;
    accent: string;
    unlockedTracks: string[];
    isNew: boolean;
  } | null;
  onDeath?: (cause: string) => void;
  /** Lost a heart in Explore mode but still standing */
  onHurt?: () => void;
  onComplete?: () => void;
  onSetReality?: (reality: Reality) => void;
}

export interface LevelCompletionInfo {
  level: LevelData;
  timeMs: number;
  deaths: number;
  shardsCollected: number;
  totalShards: number;
  ghostFrames: GhostFrame[];
}

export interface InterpolatedGhost {
  x: number;
  y: number;
  facing: 1 | -1;
  reality: Reality;
}

const GHOST_SAMPLE_INTERVAL_MS = 100; // ~10Hz compact recording
const MAX_GHOST_SAMPLES = 320;

export class GameSimulation {
  public mode: GameMode = 'playing';
  public level: LevelData;
  public levelIndex = 0;
  public totalCampaignLevels = 5;
  public fromEditor = false;

  public realityRef: { value: Reality } = { value: 'solar' };
  public player: PlayerState;
  public shards: ShardCoord[] = [];
  public crumbleMap = new Map<string, CrumbleBlockState>();
  public dashOrbs: DashOrbState[] = [];
  public enemies: EnemyState[] = [];
  public projectiles: EnemyProjectile[] = [];
  public camera: CameraState = { x: 0, y: 0, lookX: 0, peekY: 0 };
  public camera2: CameraState = { x: 0, y: 0, lookX: 0, peekY: 0 };
  public activeCheckpointKey: string | null = null;
  public afterimages: Afterimage[] = [];
  private afterimageTimer = 0;
  public relicCoord: { col: number; row: number } | null = null;
  public relicCollected = false;
  public relicAlreadyOwned = false;
  public relicToast: {
    trackId: string;
    trackName: string;
    mood: string;
    accent: string;
  } | null = null;
  private relicToastTimer = 0;

  public particles = new ParticleSystem();

  public shockwave: ShockwaveState = {
    active: false,
    originX: 480,
    originY: 270,
    fromReality: 'solar',
    toReality: 'eclipse',
    elapsed: 0,
    duration: PHASE_SHOCKWAVE_DURATION,
  };

  public time = 0;
  public timerMs = 0;
  public timerRunning = false;
  public hasMovedThisLevel = false;
  public deaths = 0;
  public hitstopTimer = 0;
  public shakeIntensity = 0;
  public shakeDirX = 0;
  public shakeDirY = 0;
  public portalEmitTimer = 0;
  public firstLevelHintAlpha = 1;
  public muted = false;
  public volume = 0.85;
  public activeTrackId = 'dawn-sanctum';
  public activeStyleId = 'classic';
  public activePetId = 'firefly';
  public p2StyleId = 'sable';
  public twoPlayerMode: 'off' | 'coop' | 'versus' = 'off';
  public player2: PlayerState | null = null;
  public winner: 1 | 2 | null = null;
  public bossFireTimer = 2.0;
  public bossX = 480;
  public bossY = 120;
  public bossHp = 6;
  public bossMaxHp = 6;
  public bossInvulnTimer = 0;
  public bossHitFlash = 0;
  public bossDefeated = false;
  public bossAttackIndex = 0;
  public bossIntroTriggered = false;
  public bossState: 'dormant' | 'intro' | 'fighting' | 'dying' | 'defeated' = 'dormant';
  public bossIntroTimer = 0;
  public bossDeathTimer = 0;
  public bossStunTimer = 0;
  public bossBeamTimer = 0;
  public bossBeamX = 480;
  public bossArenaLeftX = 0;
  public bossLaserTelegraphTimer = 0;
  public bossLaserActiveTimer = 0;
  public bossLaserY = 360;
  public hitStopTimer = 0;
  public unlockedTracks: string[] = ['dawn-sanctum'];
  public fps = 60;
  public gamepadConnected = false;

  // Completion & personal best ghost replay
  public isNewBestTime = false;
  public isNewLowestDeaths = false;
  public bestTimeMs: number | null = null;
  public lowestDeaths: number | null = null;
  public medal: MedalTier = 'none';
  public bestGhost: GhostFrame[] = [];
  private currentGhost: GhostFrame[] = [];
  private lastGhostSampleMs = -999;

  private soundHooks: SoundHooks;
  private onSnapshot?: (snap: GameSnapshot) => void;
  private onLevelComplete?: (info: LevelCompletionInfo) => {
    record: LevelRecord;
    isNewBestTime: boolean;
    isNewLowestDeaths: boolean;
    medal?: MedalTier;
  };
  private onWorldChange?: (progress: WorldProgress) => void;
  public world: WorldRun | null = null;
  private snapshotTimer = 0;
  private spawnCol = 2;
  private spawnRow = 14;
  private initialSpawnCol = 2;
  private exitCol = 27;
  private checkpointCols: number[] = [];
  private portalCoords: Array<{ x: number; y: number }> = [];

  constructor(
    initialLevel: LevelData,
    options?: {
      initialMode?: GameMode;
      soundHooks?: SoundHooks;
      onSnapshot?: (snap: GameSnapshot) => void;
      onLevelComplete?: (info: LevelCompletionInfo) => {
        record: LevelRecord;
        isNewBestTime: boolean;
        isNewLowestDeaths: boolean;
        medal?: MedalTier;
      };
      onWorldChange?: (progress: WorldProgress) => void;
    }
  ) {
    this.level = initialLevel;
    this.mode = options?.initialMode ?? 'playing';
    this.soundHooks = options?.soundHooks ?? {};
    this.onSnapshot = options?.onSnapshot;
    this.onLevelComplete = options?.onLevelComplete;
    this.onWorldChange = options?.onWorldChange;
    this.player = createPlayerAt(2, 14);
    this.loadLevel(initialLevel, { mode: this.mode });
  }

  public get reality(): Reality {
    return this.realityRef.value;
  }

  public setSoundHooks(hooks: SoundHooks): void {
    this.soundHooks = hooks;
  }

  public setAudioState(activeTrackId: string, unlockedTracks: string[]): void {
    this.activeTrackId = activeTrackId;
    this.unlockedTracks = unlockedTracks;
    this.relicAlreadyOwned = Boolean(
      this.level.audioRelicId && unlockedTracks.includes(this.level.audioRelicId)
    );
    this.emitSnapshot();
  }

  public loadLevel(
    level: LevelData,
    opts?: {
      mode?: GameMode;
      levelIndex?: number;
      totalCampaignLevels?: number;
      fromEditor?: boolean;
      record?: LevelRecord | null;
      ghost?: GhostFrame[];
      unlockedTracks?: string[];
      activeTrackId?: string;
      /** World rooms only: where to stand and which reality to keep. Anything else leaves Explore. */
      arrive?: Arrival & { reality: Reality };
    }
  ): void {
    this.level = level;
    if (!opts?.arrive) this.world = null;
    if (opts?.mode) this.mode = opts.mode;
    if (opts?.levelIndex !== undefined) this.levelIndex = opts.levelIndex;
    if (opts?.totalCampaignLevels !== undefined) {
      this.totalCampaignLevels = opts.totalCampaignLevels;
    }
    if (opts?.fromEditor !== undefined) this.fromEditor = opts.fromEditor;
    if (opts?.unlockedTracks) this.unlockedTracks = opts.unlockedTracks;
    if (opts?.activeTrackId) this.activeTrackId = opts.activeTrackId;

    const spawn = opts?.arrive ?? findSpawnTile(level);
    this.spawnCol = spawn.col;
    this.spawnRow = spawn.row;
    this.initialSpawnCol = spawn.col;
    this.exitCol = level.cols - 3;
    this.checkpointCols = [];

    this.realityRef.value = opts?.arrive?.reality ?? level.startingReality;
    this.player = createPlayerAt(this.spawnCol, this.spawnRow);
    if (opts?.arrive) this.player.facing = opts.arrive.facing;
    this.shards = [];
    this.crumbleMap.clear();
    this.dashOrbs = [];
    this.enemies = createEnemiesFromLevel(level);
    this.projectiles = [];
    this.activeCheckpointKey = null;
    this.afterimages = [];
    this.camera = createCamera(level, this.player);
    this.portalCoords = [];
    this.relicCoord = null;
    this.relicCollected = false;
    this.relicAlreadyOwned = Boolean(
      level.audioRelicId && this.unlockedTracks.includes(level.audioRelicId)
    );
    this.relicToast = null;
    this.relicToastTimer = 0;
    this.bossHp = 6;
    this.bossMaxHp = 6;
    this.bossInvulnTimer = 0;
    this.bossHitFlash = 0;
    this.bossDefeated = false;
    this.bossFireTimer = 1.9;
    this.bossAttackIndex = 0;
    this.bossIntroTriggered = false;
    this.bossState = 'dormant';
    this.bossIntroTimer = 0;
    this.bossDeathTimer = 0;
    this.bossStunTimer = 0;
    this.bossBeamTimer = 0;
    this.bossArenaLeftX = 0;
    this.bossLaserTelegraphTimer = 0;
    this.bossLaserActiveTimer = 0;
    this.hitStopTimer = 0;

    for (let r = 0; r < level.rows; r++) {
      for (let c = 0; c < level.cols; c++) {
        const t = level.tiles[r][c];
        if (t === 'SHARD_SOLAR' || t === 'SHARD_ECLIPSE' || t === 'SHARD_UNIVERSAL') {
          this.shards.push({
            key: `${c},${r}`,
            col: c,
            row: r,
            tile: t,
            collected: false,
            bobOffset: (c * 0.7 + r * 1.1) % (Math.PI * 2),
          });
        } else if (t === 'EXIT_PORTAL') {
          this.exitCol = c;
          this.portalCoords.push({
            x: c * TILE_SIZE + TILE_SIZE / 2,
            y: r * TILE_SIZE + TILE_SIZE / 2,
          });
        } else if (t === 'CHECKPOINT') {
          this.checkpointCols.push(c);
        } else if (t === 'CRUMBLE_BLOCK') {
          const key = `${c},${r}`;
          this.crumbleMap.set(key, { key, col: c, row: r, state: 'solid', timer: 0 });
        } else if (t === 'DASH_ORB') {
          this.dashOrbs.push({
            key: `${c},${r}`,
            col: c,
            row: r,
            active: true,
            respawnTimer: 0,
          });
        } else if (t === 'AUDIO_RELIC' && !this.relicCoord) {
          this.relicCoord = { col: c, row: r };
        }
      }
    }

    this.particles.clear();
    this.shockwave.active = false;
    this.winner = null;
    if (this.twoPlayerMode !== 'off') {
      this.player2 = createPlayerAt(this.spawnCol, this.spawnRow);
      this.player2.x += 12;
      this.player.x = Math.max(4, this.player.x - 10);
      snapCameraToPlayer(this.camera2, this.level, this.player2);
    } else {
      this.player2 = null;
    }
    this.timerMs = 0;
    this.timerRunning = false;
    this.hasMovedThisLevel = false;
    this.deaths = 0;
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.firstLevelHintAlpha = 1;
    this.isNewBestTime = false;
    this.isNewLowestDeaths = false;
    this.bestTimeMs = opts?.record?.bestTimeMs ?? null;
    this.lowestDeaths = opts?.record?.lowestDeaths ?? null;
    this.medal = opts?.record?.medal ?? 'none';

    // Load personal best ghost replay (if any) and reset current recording
    this.bestGhost = opts?.ghost ?? [];
    this.currentGhost = [];
    this.lastGhostSampleMs = -999;

    if (this.world) this.applyWorldState(this.world);

    this.soundHooks.onSetReality?.(this.realityRef.value);
    this.emitSnapshot();
  }

  public pause(): void {
    if (this.mode === 'playing' || this.mode === 'testplay') {
      this.mode = 'paused';
      this.emitSnapshot();
    }
  }

  public resume(): void {
    if (this.mode === 'paused') {
      this.mode = this.fromEditor ? 'testplay' : 'playing';
      this.emitSnapshot();
    }
  }

  public restartLevel(): void {
    if (this.world) {
      this.mode = 'playing';
      this.returnToRest();
      return;
    }
    this.loadLevel(this.level, {
      mode: this.fromEditor ? 'testplay' : 'playing',
      levelIndex: this.levelIndex,
      totalCampaignLevels: this.totalCampaignLevels,
      fromEditor: this.fromEditor,
      record: {
        bestTimeMs: this.bestTimeMs,
        lowestDeaths: this.lowestDeaths,
        maxShardsCollected: 0,
        totalShards: this.shards.length,
        completed: this.bestTimeMs !== null,
        medal: this.medal,
      },
      ghost: this.bestGhost,
    });
  }

  /** Begin (or continue) an Explore run. */
  public startWorld(def: WorldDef, saved: WorldProgress | null): void {
    const progress = saved ?? createWorldProgress(def);
    this.twoPlayerMode = 'off';
    this.world = {
      def,
      progress,
      invulnTimer: 0,
      blink: false,
      safe: { x: 0, y: 0, reality: 'solar' },
      fade: null,
      bannerTimer: 0,
    };
    this.timerMs = progress.timeMs;
    this.deaths = progress.deaths;
    this.enterRoom(progress.room, progress.door, 'solar');
    this.world.fade = { phase: 'in', t: 0 };
  }

  /** 1 = fully black (mid door transition), 0 = clear */
  public get fadeAlpha(): number {
    const f = this.world?.fade;
    if (!f) return 0;
    return f.phase === 'out' ? Math.min(1, f.t / DOOR_FADE_OUT) : Math.max(0, 1 - f.t / DOOR_FADE_IN);
  }

  /** Load a room, arriving through one of its doors (or at the rest point when door is null). */
  private enterRoom(roomId: string, doorId: string | null, reality: Reality): void {
    const w = this.world;
    if (!w) return;
    const p = w.progress;
    const room = w.def.rooms[roomId];
    const carryVx = Math.abs(this.player.vx);
    const byDoor = doorId ? arrivalAt(room, doorId) : null;
    const at: Arrival = byDoor ?? { col: p.rest.col, row: p.rest.row, facing: 1 };

    // Loading a room resets the run counters, then reads them back from progress
    p.timeMs = Math.round(this.timerMs);
    p.deaths = this.deaths;
    if (!p.visited.includes(roomId)) p.visited.push(roomId);
    p.room = roomId;
    p.door = byDoor ? doorId : null;

    this.loadLevel(room, {
      mode: 'playing',
      levelIndex: 0,
      fromEditor: false,
      arrive: { ...at, reality },
    });
    const side = room.room?.doors.find((d) => d.id === doorId)?.side;
    if (byDoor && (side === 'left' || side === 'right')) this.player.vx = at.facing * carryVx;
    w.safe = { x: this.player.x, y: this.player.y, reality };
    w.invulnTimer = 0.5;
    w.blink = false;
    w.bannerTimer = ROOM_BANNER_TIME;
    this.saveWorld();
  }

  /** Re-apply what the player already did in this room (called while loading it). */
  private applyWorldState(w: WorldRun): void {
    const p = w.progress;
    for (const s of this.shards) {
      if (p.shards.includes(`${this.level.id}:${s.key}`)) s.collected = true;
    }
    for (const full of p.broken) {
      const [room, key] = full.split(':');
      if (room !== this.level.id) continue;
      this.crumbleMap.set(key, { key, col: -1, row: -1, state: 'broken', timer: 999999 });
    }
    if (p.rest.room === this.level.id) {
      this.activeCheckpointKey = `${p.rest.col},${p.rest.row}`;
    }
    this.timerMs = p.timeMs;
    this.timerRunning = true;
    this.hasMovedThisLevel = true;
    this.deaths = p.deaths;
  }

  private saveWorld(): void {
    if (!this.world) return;
    const p = this.world.progress;
    p.timeMs = Math.round(this.timerMs);
    p.deaths = this.deaths;
    this.onWorldChange?.(p);
  }

  private fadeThen(action: () => void): void {
    if (this.world) this.world.fade = { phase: 'out', t: 0, action };
  }

  /** Back to the last rest point with full hearts. */
  public returnToRest(): void {
    const w = this.world;
    if (!w || w.fade?.phase === 'out') return;
    this.fadeThen(() => {
      w.progress.hearts = MAX_HEARTS;
      this.enterRoom(w.progress.rest.room, null, 'solar');
    });
  }

  private loseHeart(cause: DeathCause): void {
    const w = this.world;
    if (!w || this.player.dead) return;
    const isHazard = cause !== 'enemy';
    const protectedNow = w.invulnTimer > 0;
    if (protectedNow && !isHazard) return;
    if (!protectedNow) w.progress.hearts = Math.max(0, w.progress.hearts - 1);

    if (isHazard || w.progress.hearts === 0) {
      // Shatter, then come back at the last safe ground (or the rest point when out of hearts)
      this.triggerDeath(cause);
      return;
    }

    w.invulnTimer = HURT_INVULN;
    w.blink = true;
    this.player.dashTimer = 0;
    this.player.vx = -this.player.facing * 260;
    this.player.vy = -300;
    this.player.grounded = false;
    this.player.dashAvailable = true;
    this.hitstopTimer = 0.07;
    this.addShake(6.5, -this.player.facing, -0.4);
    this.particles.emitPhaseShiftBurst(
      this.player.x + this.player.w / 2,
      this.player.y + this.player.h / 2,
      this.realityRef.value
    );
    this.soundHooks.onHurt?.();
    this.saveWorld();
    this.emitSnapshot();
  }

  /** After a fall, spike or shatter: same room, last safe ground. */
  private recoverAtSafeGround(w: WorldRun): void {
    const { x, y, reality } = w.safe;
    this.realityRef.value = reality;
    this.player = createPlayerAt(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE));
    this.player.x = x;
    this.player.y = y;
    w.invulnTimer = HURT_INVULN;
    w.blink = true;
    this.shockwave.active = false;
    this.afterimages = [];
    this.projectiles = [];
    snapCameraToPlayer(this.camera, this.level, this.player);
    this.particles.emitReform(x + this.player.w / 2, y + this.player.h / 2, reality);
    this.soundHooks.onSetReality?.(reality);
    this.saveWorld();
    this.emitSnapshot();
  }

  /** Walls that belong together break together, and stay broken for good. */
  private breakWorldWall(col: number, row: number): void {
    const w = this.world;
    if (!w) return;
    const open = [[col, row]];
    while (open.length > 0) {
      const [c, r] = open.pop()!;
      const key = `${c},${r}`;
      if (this.level.tiles[r]?.[c] !== 'BREAKABLE_WALL') continue;
      if (w.progress.broken.includes(`${this.level.id}:${key}`)) continue;
      w.progress.broken.push(`${this.level.id}:${key}`);
      this.crumbleMap.set(key, { key, col: -1, row: -1, state: 'broken', timer: 999999 });
      this.particles.emitLandDust(
        c * TILE_SIZE + TILE_SIZE / 2,
        r * TILE_SIZE + TILE_SIZE / 2,
        420,
        this.realityRef.value
      );
      open.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]);
    }
    this.saveWorld();
  }

  public respawnAtSpawn(): void {
    this.realityRef.value = this.level.startingReality;
    this.player = createPlayerAt(this.spawnCol, this.spawnRow);
    if (this.twoPlayerMode !== 'off') {
      this.player2 = createPlayerAt(this.spawnCol, this.spawnRow);
      this.player2.x += 12;
      this.player.x = Math.max(4, this.player.x - 10);
    }
    this.shockwave.active = false;
    this.afterimages = [];
    // Restore all crumbling blocks & dash orbs on respawn
    for (const c of this.crumbleMap.values()) {
      c.state = 'solid';
      c.timer = 0;
    }
    for (const o of this.dashOrbs) {
      o.active = true;
      o.respawnTimer = 0;
    }
    resetEnemies(this.enemies);
    this.projectiles = [];
    snapCameraToPlayer(this.camera, this.level, this.player);
    this.particles.emitReform(
      this.player.x + this.player.w / 2,
      this.player.y + this.player.h / 2,
      this.realityRef.value
    );
    this.soundHooks.onSetReality?.(this.realityRef.value);
  }

  public triggerDeath(cause: DeathCause): void {
    if (this.player.dead) return;
    this.player.dead = true;
    this.player.deathTimer = DEATH_DURATION;
    this.player.deathCause = cause;
    this.player.deathX = this.player.x + this.player.w / 2;
    this.player.deathY = this.player.y + this.player.h / 2;
    // In Explore only running out of hearts counts as a death
    if (cause !== 'restart' && (!this.world || this.world.progress.hearts === 0)) {
      this.deaths += 1;
    }
    this.hitstopTimer = HITSTOP_DURATION;
    this.addShake(cause === 'phase_shatter' ? 9 : 6.5, (Math.random() - 0.5) * 0.6, 1);
    this.particles.emitDeathShatter(this.player.deathX, this.player.deathY, this.realityRef.value);
    this.soundHooks.onDeath?.(cause);
    this.emitSnapshot();
  }

  public addShake(intensity: number, dirX = 0, dirY = 0): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    const len = Math.hypot(dirX, dirY) || 1;
    this.shakeDirX = dirX / len;
    this.shakeDirY = dirY / len;
  }

  /** Returns interpolated personal-best ghost pose at current run time, if available */
  public getGhostPose(): InterpolatedGhost | null {
    if (!this.timerRunning || this.bestGhost.length < 2) return null;
    const t = this.timerMs;
    const last = this.bestGhost[this.bestGhost.length - 1];
    if (t > last.t + 150) return null;

    // Binary/linear search (array is tiny, <= 320 entries)
    for (let i = 0; i < this.bestGhost.length - 1; i++) {
      const a = this.bestGhost[i];
      const b = this.bestGhost[i + 1];
      if (t >= a.t && t <= b.t) {
        const span = Math.max(1, b.t - a.t);
        const f = (t - a.t) / span;
        return {
          x: a.x + (b.x - a.x) * f,
          y: a.y + (b.y - a.y) * f,
          facing: f < 0.5 ? a.facing : b.facing,
          reality: f < 0.5 ? a.reality : b.reality,
        };
      }
    }
    return null;
  }

  public step(input: InputState, dt: number, input2?: InputState): void {
    // Skip simulation work completely while hidden behind Title/Select/Editor screens!
    if (this.mode === 'title' || this.mode === 'select' || this.mode === 'editor') {
      return;
    }

    this.time += dt;

    if (this.mode === 'paused') {
      if (input.pausePressed) {
        this.resume();
      } else if (input.restartPressed) {
        this.restartLevel();
      }
      this.particles.update(dt, this.realityRef.value, this.time);
      this.updateAmbientPortals(dt);
      return;
    }

    if (this.mode !== 'playing' && this.mode !== 'testplay') {
      this.particles.update(dt, this.realityRef.value, this.time);
      this.updateAmbientPortals(dt);
      return;
    }

    if (input.pausePressed) {
      this.pause();
      return;
    }

    if (input.restartPressed) {
      this.restartLevel();
      return;
    }

    if (this.world) {
      const w = this.world;
      if (w.fade) {
        w.fade.t += dt;
        if (w.fade.phase === 'out') {
          if (w.fade.t >= DOOR_FADE_OUT) {
            const action = w.fade.action;
            w.fade = { phase: 'in', t: 0 };
            action?.();
          }
          return;
        }
        if (w.fade.t >= DOOR_FADE_IN) w.fade = null;
      }
      if (w.bannerTimer > 0) w.bannerTimer = Math.max(0, w.bannerTimer - dt);
      if (w.invulnTimer > 0 && this.hitstopTimer <= 0 && !this.player.dead) {
        w.invulnTimer = Math.max(0, w.invulnTimer - dt);
      }
    }

    if (this.relicToastTimer > 0) {
      this.relicToastTimer -= dt;
      if (this.relicToastTimer <= 0) {
        this.relicToast = null;
        this.emitSnapshot();
      }
    }

    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - SHAKE_DECAY * dt);
    }

    if (this.shockwave.active) {
      this.shockwave.elapsed += dt;
      if (this.shockwave.elapsed >= this.shockwave.duration) {
        this.shockwave.active = false;
      }
    }

    this.particles.update(dt, this.realityRef.value, this.time);
    this.updateAmbientPortals(dt);
    // Camera behavior matched to 2P mode:
    // - Versus: independent cameras for Top/Bottom Split-Screen!
    // - Co-Op: shared midpoint camera + smooth Partner Warp if trailing player falls too far behind!
    if (this.twoPlayerMode === 'versus' && this.player2) {
      updateCamera(this.camera, this.level, this.player, dt);
      updateCamera(this.camera2, this.level, this.player2, dt);
    } else if (this.twoPlayerMode === 'coop' && this.player2 && !this.player2.dead && !this.player.dead) {
      const sepX = Math.abs(this.player.x - this.player2.x);
      if (sepX > 680) {
        const leader = this.player.x > this.player2.x ? this.player : this.player2;
        const trailer = leader === this.player ? this.player2 : this.player;
        trailer.x = leader.x - leader.facing * 26;
        trailer.y = leader.y - 6;
        trailer.vx = leader.vx * 0.5;
        trailer.vy = 0;
        this.particles.emitPhaseShiftBurst(trailer.x + trailer.w / 2, trailer.y + trailer.h / 2, this.realityRef.value);
      }
      const midPlayer = {
        ...this.player,
        x: (this.player.x + this.player2.x) * 0.5,
        y: (this.player.y + this.player2.y) * 0.5,
        facing: this.player.x >= this.player2.x ? this.player.facing : this.player2.facing,
      };
      updateCamera(this.camera, this.level, midPlayer, dt);
    } else {
      updateCamera(this.camera, this.level, this.player, dt, input.moveY);
    }

    // Step Player 2 in Local 2-Player Co-Op / Versus
    if (this.twoPlayerMode !== 'off' && this.player2 && input2) {
      const p2 = this.player2;
      if (p2.dead) {
        p2.deathTimer -= dt;
        if (p2.deathTimer <= 0) {
          const respawnX = this.activeCheckpointKey
            ? Number(this.activeCheckpointKey.split(',')[0])
            : this.spawnCol;
          const respawnY = this.activeCheckpointKey
            ? Number(this.activeCheckpointKey.split(',')[1])
            : this.spawnRow;
          this.player2 = createPlayerAt(respawnX, respawnY);
          this.player2.x += 12;
        }
      } else {
        const prevR2 = this.realityRef.value;
        const ev2 = stepPlayerPhysics(
          p2,
          input2,
          this.level,
          this.realityRef,
          this.shards,
          dt,
          { crumbleMap: this.crumbleMap, dashOrbs: this.dashOrbs }
        );
        updateScarf(p2, dt);
        if (ev2.jumped || ev2.wallJumped) this.soundHooks.onJump?.();
        if (ev2.dashed) this.soundHooks.onDash?.();
        if (ev2.bounced) this.soundHooks.onBounce?.();
        if (ev2.shifted) {
          const p2cx = p2.x + p2.w / 2;
          const p2cy = p2.y + p2.h / 2;
          this.shockwave = {
            active: true,
            originX: p2cx - this.camera.x,
            originY: p2cy - this.camera.y,
            fromReality: prevR2,
            toReality: this.realityRef.value,
            elapsed: 0,
            duration: PHASE_SHOCKWAVE_DURATION,
          };
          this.soundHooks.onShift?.(this.realityRef.value);
          this.soundHooks.onSetReality?.(this.realityRef.value);
        }
        for (const key of ev2.crumbledKeys) {
          const cb = this.crumbleMap.get(key);
          if (cb && cb.state === 'solid') {
            cb.state = 'shaking';
            cb.timer = CRUMBLE_DELAY;
          }
        }
        if (ev2.died) {
          p2.dead = true;
          p2.deathTimer = DEATH_DURATION;
          this.particles.emitDeathShatter(p2.x + p2.w / 2, p2.y + p2.h / 2, this.realityRef.value);
          this.soundHooks.onDeath?.(ev2.deathCause ?? 'spike');
        } else if (ev2.reachedPortal) {
          this.winner = 2;
          this.mode = 'complete';
          this.soundHooks.onComplete?.();
          this.emitSnapshot();
          return;
        }
      }
    }

    // Crisp Cuphead/Hollow Knight Hit-Stop freeze frame on boss strike or parry!
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    // Freeze player movement during dramatic Boss Intro (1.6s) & Dying explosion!
    const isBossLevel = this.level.id === 'level-16' || this.level.id === 'level-20';
    if (isBossLevel && this.bossState === 'intro') {
      this.bossIntroTimer -= dt;
      const arenaCenterX = this.level.id === 'level-16' ? 71 * TILE_SIZE : 60 * TILE_SIZE;
      const p = 1 - Math.max(0, this.bossIntroTimer / 1.6);
      this.bossX = arenaCenterX;
      // Sovereign descends from sky; Leviathan erupts from abyss!
      this.bossY =
        this.level.id === 'level-16'
          ? -60 + p * 195
          : 540 - p * 360;
      if (Math.random() < 0.45) {
        this.addShake(5.5, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2);
      }
      if (this.bossIntroTimer <= 0) {
        this.bossState = 'fighting';
        this.particles.emitPhaseShiftBurst(this.bossX, this.bossY, this.realityRef.value);
        this.addShake(8, 0, 1);
      }
      this.particles.update(dt, this.realityRef.value, this.time);
      return;
    }

    if (isBossLevel && this.bossState === 'dying') {
      this.bossDeathTimer -= dt;
      if (Math.random() < 0.65) {
        const ox = (Math.random() - 0.5) * 80;
        const oy = (Math.random() - 0.5) * 60;
        this.particles.emitDeathShatter(this.bossX + ox, this.bossY + oy, this.realityRef.value);
        this.addShake(6, ox * 0.02, oy * 0.02);
      }
      if (this.bossDeathTimer <= 0) {
        this.bossState = 'defeated';
        this.bossDefeated = true;
        this.projectiles = [];
        this.bossLaserActiveTimer = 0;
        this.bossLaserTelegraphTimer = 0;
        // Unlock BOTH Arena seals & Exit Portal gate automatically!
        this.crumbleMap.set('__gates_open__', {
          key: '__gates_open__',
          col: -1,
          row: -1,
          state: 'broken',
          timer: 999999,
        });
        this.addShake(12, 0, 1);
        this.particles.emitDeathShatter(this.bossX, this.bossY, this.realityRef.value);
        this.soundHooks.onBossDefeated?.();
        this.soundHooks.onComplete?.();
      }
      this.particles.update(dt, this.realityRef.value, this.time);
      return;
    }

    // Multi-phase Arena boss fights in Level 16 (Eclipse Sovereign) & Level 20 (Tide Leviathan)!
    // Boss waits inside its dedicated final Arena — seals LEFT & RIGHT sides until defeated!
    if (isBossLevel && !this.player.dead && !this.bossDefeated) {
      const isLeviathan = this.level.id === 'level-20';
      const arenaCenterX = isLeviathan ? 60 * TILE_SIZE : 71 * TILE_SIZE;
      const arenaTriggerX = isLeviathan ? 47 * TILE_SIZE : 60 * TILE_SIZE;
      const inArena = this.bossIntroTriggered || this.player.x >= arenaTriggerX;

      if (inArena && !this.bossIntroTriggered) {
        this.bossIntroTriggered = true;
        this.bossState = 'intro';
        this.bossIntroTimer = 1.6;
        this.bossArenaLeftX = isLeviathan ? 46 * TILE_SIZE : 59 * TILE_SIZE;
        this.bossX = arenaCenterX;
        this.bossY = isLeviathan ? 540 : -60;
        this.addShake(10, 1, 0.5);
        this.soundHooks.onBossStart?.();
        return;
      }

      if (this.bossIntroTriggered && this.bossState === 'fighting') {
        // Seal LEFT wall of Arena so player cannot escape until boss dies!
        if (this.player.x < this.bossArenaLeftX) {
          this.player.x = this.bossArenaLeftX;
          if (this.player.vx < 0) this.player.vx = 0;
        }

        if (this.bossBeamTimer > 0) this.bossBeamTimer -= dt;
        if (this.bossStunTimer > 0) this.bossStunTimer -= dt;
        if (this.bossLaserTelegraphTimer > 0) {
          this.bossLaserTelegraphTimer -= dt;
          if (this.bossLaserTelegraphTimer <= 0) {
            this.bossLaserActiveTimer = 0.7;
            this.addShake(6, 0, 1);
            this.soundHooks.onTurretFire?.();
          }
        }
        if (this.bossLaserActiveTimer > 0) {
          this.bossLaserActiveTimer -= dt;
          // Laser beam hits player if standing inside beam height!
          const pcy = this.player.y + this.player.h / 2;
          if (Math.abs(pcy - this.bossLaserY) < 16 && !this.player.dead) {
            this.triggerDeath('enemy');
          }
        }

        // Both bosses fight actively! Hit an Arena SWITCH_PLATE to crack shield & stun for 4s!
        const stunned = this.bossStunTimer > 0;
        const phase = this.bossHp <= 2 ? 3 : this.bossHp <= 4 ? 2 : 1;
        const hoverSpeed = phase === 3 ? 1.45 : phase === 2 ? 1.1 : 0.85;
        if (!stunned) {
          if (isLeviathan) {
            // Tide Leviathan weaves & lunges aggressively across the flooded arena!
            const lungeCycle = this.bossAttackIndex % 3 === 1 && this.bossFireTimer < 0.7;
            const lungeTarget = lungeCycle ? this.player.x : arenaCenterX + Math.sin(this.time * hoverSpeed) * 210;
            this.bossX += (lungeTarget - this.bossX) * Math.min(1, dt * (lungeCycle ? 5.2 : 3.2));
            const targetY = lungeCycle ? 340 : 210 + Math.sin(this.time * 2.4) * 70;
            this.bossY += (targetY - this.bossY) * Math.min(1, dt * 3.8);
          } else {
            // Eclipse Sovereign glides high in regal arcs above the arena!
            const dipY = Math.sin(this.time * 1.45 * (1 + (phase - 1) * 0.25)) * (phase === 3 ? 38 : 26);
            this.bossX = arenaCenterX + Math.sin(this.time * hoverSpeed) * 155;
            this.bossY = 120 + dipY;
          }
        } else {
          // Stunned: sinks low & shudders right in easy strike range!
          this.bossY += (285 - this.bossY) * Math.min(1, dt * 6);
        }

        if (this.bossInvulnTimer > 0) this.bossInvulnTimer -= dt;
        if (this.bossHitFlash > 0) this.bossHitFlash -= dt;

        // Counterplay: dash-strike or stomp the core (especially when stunned!)
        const pcx = this.player.x + this.player.w / 2;
        const pcy = this.player.y + this.player.h / 2;
        const bossDist = Math.hypot(pcx - this.bossX, pcy - this.bossY);
        const isStriking = this.player.dashTimer > 0 || this.player.vy > 80 || stunned;
        if (bossDist < (stunned ? 56 : 44) && this.bossInvulnTimer <= 0 && isStriking) {
          this.bossHp = Math.max(0, this.bossHp - 1);
          this.bossInvulnTimer = 0.85;
          this.bossHitFlash = 0.32;
          this.bossStunTimer = 0;
          this.hitStopTimer = 0.06; // Cuphead/Hollow Knight hit-stop!
          this.player.vy = -440;
          this.player.dashAvailable = true;
          this.addShake(7, 0, -1);
          this.particles.emitPhaseShiftBurst(this.bossX, this.bossY, this.realityRef.value);
          this.soundHooks.onBounce?.();
          if (this.bossHp <= 0) {
            // Trigger dramatic slow-motion dying explosion sequence!
            this.bossState = 'dying';
            this.bossDeathTimer = 1.2;
            this.projectiles = [];
            this.bossLaserActiveTimer = 0;
            this.bossLaserTelegraphTimer = 0;
            this.hitStopTimer = 0.22;
            this.addShake(12, 0, 1);
            this.particles.emitDeathShatter(this.bossX, this.bossY, this.realityRef.value);
          }
        }

        if (this.bossState === 'fighting' && !stunned) {
          this.bossFireTimer -= dt;
          if (this.bossFireTimer <= 0) {
            this.bossAttackIndex += 1;
            this.bossFireTimer = phase === 3 ? 1.6 : phase === 2 ? 1.95 : 2.2;
            const dx = pcx - this.bossX;
            const dy = pcy - this.bossY;
            const dist = Math.hypot(dx, dy) || 1;
            // Sovereign Phase II/III fires telegraphed horizontal Solar Laser!
            if (!isLeviathan && phase >= 2 && this.bossAttackIndex % 3 === 0) {
              this.bossLaserTelegraphTimer = 0.75;
              this.bossLaserY = Math.max(180, Math.min(410, pcy));
            } else if (dist < 760) {
              const baseAngle = Math.atan2(dy, dx);
              const speed = phase === 3 ? 255 : phase === 2 ? 235 : 215;
              let angles: number[];
              if (isLeviathan) {
                // Leviathan alternates: 4-bolt crescent water spray vs rising geyser fan!
                angles =
                  this.bossAttackIndex % 2 === 0
                    ? [baseAngle - 0.36, baseAngle - 0.12, baseAngle + 0.12, baseAngle + 0.36]
                    : [-Math.PI * 0.75, -Math.PI * 0.55, -Math.PI * 0.35];
              } else if (this.bossAttackIndex % 4 === 0 && phase >= 2) {
                // Sovereign radial 6-bolt Corona Burst!
                angles = [0, 1, 2, 3, 4, 5].map((k) => (k * Math.PI * 2) / 6 + this.time * 0.3);
              } else {
                angles =
                  phase === 1
                    ? [baseAngle]
                    : phase === 2
                    ? [baseAngle - 0.24, baseAngle, baseAngle + 0.24]
                    : [baseAngle - 0.38, baseAngle - 0.18, baseAngle, baseAngle + 0.18, baseAngle + 0.38];
              }
              for (const ang of angles) {
                this.projectiles.push({
                  x: this.bossX,
                  y: this.bossY,
                  vx: Math.cos(ang) * speed,
                  vy: Math.sin(ang) * speed,
                  radius: phase === 3 ? 7.5 : 7,
                  kind: this.realityRef.value,
                  life: 0,
                  maxLife: 3.1,
                });
              }
              this.soundHooks.onTurretFire?.();
              this.addShake(2.8, -dx / dist, -dy / dist);
            }
          }
        }
      }
    }

    // Update crumbling block timers (skip special persistent keys for breakable walls / gates)
    for (const cb of this.crumbleMap.values()) {
      if (cb.col < 0) continue;
      if (cb.state === 'shaking') {
        cb.timer -= dt;
        if (cb.timer <= 0) {
          cb.state = 'broken';
          cb.timer = CRUMBLE_RESPAWN;
          this.soundHooks.onCrumble?.();
          this.particles.emitLandDust(
            cb.col * TILE_SIZE + TILE_SIZE / 2,
            cb.row * TILE_SIZE + TILE_SIZE / 2,
            400,
            this.realityRef.value
          );
        }
      } else if (cb.state === 'broken') {
        cb.timer -= dt;
        if (cb.timer <= 0) {
          cb.state = 'solid';
          cb.timer = 0;
        }
      }
    }

    // Interactive Exploration Mechanics (#4b): Dash-shatter BREAKABLE_WALL & step on SWITCH_PLATE!
    if (!this.player.dead) {
      const minC = Math.max(0, Math.floor((this.player.x - 6) / TILE_SIZE));
      const maxC = Math.min(this.level.cols - 1, Math.floor((this.player.x + this.player.w + 6) / TILE_SIZE));
      const minR = Math.max(0, Math.floor((this.player.y - 4) / TILE_SIZE));
      const maxR = Math.min(this.level.rows - 1, Math.floor((this.player.y + this.player.h + 4) / TILE_SIZE));
      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const tile = this.level.tiles[r][c];
          if (tile === 'BREAKABLE_WALL' && this.player.dashTimer > 0) {
            const key = `${c},${r}`;
            // Check the state, not just the key: a respawn resets entries to 'solid'
            if (this.crumbleMap.get(key)?.state !== 'broken') {
              if (this.world) this.breakWorldWall(c, r);
              this.crumbleMap.set(key, { key, col: -1, row: -1, state: 'broken', timer: 999999 });
              this.addShake(4.5, this.player.dashDirX, this.player.dashDirY);
              this.particles.emitLandDust(
                c * TILE_SIZE + TILE_SIZE / 2,
                r * TILE_SIZE + TILE_SIZE / 2,
                420,
                this.realityRef.value
              );
              this.soundHooks.onCrumble?.();
            }
          } else if (tile === 'SWITCH_PLATE') {
            const isBossFight = (this.level.id === 'level-16' || this.level.id === 'level-20') && !this.bossDefeated;
            if (isBossFight) {
              // In boss arenas, switches ALWAYS stay reusable to stun the boss — they do NOT unlock the exit gate until the boss dies!
              if (this.bossStunTimer <= 0 && this.bossBeamTimer <= 0) {
                this.bossStunTimer = 4.0;
                this.bossBeamTimer = 0.65;
                this.bossBeamX = this.bossX;
                this.projectiles = [];
                this.addShake(7.5, 0, 1);
                this.particles.emitPhaseShiftBurst(
                  c * TILE_SIZE + TILE_SIZE / 2,
                  r * TILE_SIZE + TILE_SIZE / 2,
                  this.realityRef.value
                );
                this.soundHooks.onCheckpoint?.();
              }
            } else if (!this.crumbleMap.has('__gates_open__')) {
              this.crumbleMap.set('__gates_open__', {
                key: '__gates_open__',
                col: -1,
                row: -1,
                state: 'broken',
                timer: 999999,
              });
              this.particles.emitPhaseShiftBurst(
                c * TILE_SIZE + TILE_SIZE / 2,
                r * TILE_SIZE + TILE_SIZE / 2,
                this.realityRef.value
              );
              this.addShake(3, 0, -1);
              this.soundHooks.onCheckpoint?.();
            }
          } else if (tile === 'PULL_RING') {
            const key = `__ring_${c}_${r}`;
            const existing = this.crumbleMap.get(key);
            if (!existing || existing.timer <= 0) {
              this.crumbleMap.set(key, { key, col: -1, row: -1, state: 'broken', timer: 0.45 });
              this.player.vy = -510;
              this.player.vx = this.player.facing * Math.max(Math.abs(this.player.vx), 260);
              this.player.dashAvailable = true;
              this.player.grounded = false;
              this.player.squashX = 0.72;
              this.player.squashY = 1.38;
              this.addShake(3.2, 0, -1);
              this.particles.emitPhaseShiftBurst(
                c * TILE_SIZE + TILE_SIZE / 2,
                r * TILE_SIZE + TILE_SIZE / 2,
                this.realityRef.value
              );
              this.soundHooks.onBounce?.();
            }
          }
        }
      }
    }

    // Tick pull ring cooldown timers
    for (const cb of this.crumbleMap.values()) {
      if (cb.key.startsWith('__ring_') && cb.timer > 0) {
        cb.timer = Math.max(0, cb.timer - dt);
      }
    }

    // Cuphead-style Parry / Dash-Deflect on enemy & boss projectiles!
    // Dashing through (or stomping) any orb shatters it, bounces you up, refills dash & damages bosses!
    if (!this.player.dead && this.projectiles.length > 0) {
      const pcx = this.player.x + this.player.w / 2;
      const pcy = this.player.y + this.player.h / 2;
      const isParrying = this.player.dashTimer > 0;
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const proj = this.projectiles[i];
        if (isParrying && Math.hypot(proj.x - pcx, proj.y - pcy) < proj.radius + 22) {
          this.projectiles.splice(i, 1);
          this.player.vy = -380;
          this.player.dashAvailable = true;
          this.addShake(4, 0, -1);
          this.particles.emitPhaseShiftBurst(proj.x, proj.y, this.realityRef.value);
          this.soundHooks.onBounce?.();
          // Bonus: parrying a boss orb cracks the boss for 1 HP!
          if (
            (this.level.id === 'level-16' || this.level.id === 'level-20') &&
            !this.bossDefeated &&
            this.bossInvulnTimer <= 0
          ) {
            this.bossHp = Math.max(0, this.bossHp - 1);
            this.bossInvulnTimer = 0.6;
            this.bossHitFlash = 0.3;
            if (this.bossHp <= 0) {
              this.bossDefeated = true;
              this.projectiles = [];
              this.addShake(11, 0, 1);
              this.particles.emitDeathShatter(this.bossX, this.bossY, this.realityRef.value);
              this.soundHooks.onBossDefeated?.();
              this.soundHooks.onComplete?.();
              break;
            }
          }
        }
      }
    }

    // Update dash refill orb respawn timers
    for (const orb of this.dashOrbs) {
      if (!orb.active) {
        orb.respawnTimer -= dt;
        if (orb.respawnTimer <= 0) {
          orb.active = true;
          orb.respawnTimer = 0;
        }
      }
    }

    // Fade dash afterimages
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const a = this.afterimages[i];
      a.life += dt;
      if (a.life >= a.maxLife) {
        const last = this.afterimages.length - 1;
        if (i !== last) this.afterimages[i] = this.afterimages[last];
        this.afterimages.pop();
      }
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.player.dead) {
      this.player.deathTimer -= dt;
      if (this.player.deathTimer <= 0) {
        if (!this.world) this.respawnAtSpawn();
        else if (this.world.progress.hearts > 0) this.recoverAtSafeGround(this.world);
        else this.returnToRest();
      }
      return;
    }

    if (!this.hasMovedThisLevel && input.anyActionPressed) {
      this.hasMovedThisLevel = true;
      this.timerRunning = true;
    }
    if (this.timerRunning) {
      this.timerMs += dt * 1000;
      if (
        !this.world &&
        this.currentGhost.length < MAX_GHOST_SAMPLES &&
        this.timerMs - this.lastGhostSampleMs >= GHOST_SAMPLE_INTERVAL_MS
      ) {
        this.lastGhostSampleMs = this.timerMs;
        this.currentGhost.push({
          t: Math.round(this.timerMs),
          x: Math.round(this.player.x * 10) / 10,
          y: Math.round(this.player.y * 10) / 10,
          facing: this.player.facing,
          reality: this.realityRef.value,
        });
      }
    }

    if (this.levelIndex === 0 && !this.level.isCustom && !this.level.isRandom && this.hasMovedThisLevel) {
      this.firstLevelHintAlpha = Math.max(0, this.firstLevelHintAlpha - dt * 0.45);
    }

    const prevReality = this.realityRef.value;
    const events = stepPlayerPhysics(
      this.player,
      input,
      this.level,
      this.realityRef,
      this.shards,
      dt,
      { crumbleMap: this.crumbleMap, dashOrbs: this.dashOrbs }
    );
    updateScarf(this.player, dt, this.time);

    // Emit crisp translucent afterimages while dashing
    if (this.player.dashTimer > 0) {
      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 0.026;
        this.afterimages.push({
          x: this.player.x,
          y: this.player.y,
          facing: this.player.facing,
          reality: this.realityRef.value,
          life: 0,
          maxLife: 0.22,
        });
      }
    }

    const pcx = this.player.x + this.player.w / 2;
    const pcy = this.player.y + this.player.h / 2;
    const feetY = this.player.y + this.player.h;

    if (events.shifted) {
      this.shockwave = {
        active: true,
        originX: pcx - this.camera.x,
        originY: pcy - this.camera.y,
        fromReality: prevReality,
        toReality: this.realityRef.value,
        elapsed: 0,
        duration: PHASE_SHOCKWAVE_DURATION,
      };
      this.particles.emitPhaseShiftBurst(pcx, pcy, this.realityRef.value);
      this.soundHooks.onShift?.(this.realityRef.value);
      this.soundHooks.onSetReality?.(this.realityRef.value);
      this.addShake(1.8, 0, -1);
      this.emitSnapshot();
    }

    if (events.shiftDenied) {
      this.soundHooks.onShiftDenied?.();
      this.addShake(1.5, 1, 0);
      this.emitSnapshot();
    }

    if (events.jumped) {
      this.particles.emitJumpPuff(pcx, feetY, this.realityRef.value);
      this.soundHooks.onJump?.();
    }

    if (events.wallJumped) {
      this.particles.emitJumpPuff(pcx, pcy + 4, this.realityRef.value);
      this.soundHooks.onWallJump?.();
    }

    if (events.landed && events.landImpact > 140) {
      this.particles.emitLandDust(pcx, feetY, events.landImpact, this.realityRef.value);
      this.soundHooks.onLand?.(events.landImpact);
    }

    if (events.footstep) {
      this.particles.emitFootstep(pcx, feetY, this.player.facing, this.realityRef.value);
    }

    if (events.wallSpark && this.player.wallDir !== 0) {
      const wx = this.player.wallDir === 1 ? this.player.x + this.player.w : this.player.x;
      this.particles.emitWallSpark(wx, pcy, this.player.wallDir, this.realityRef.value);
    }

    if (events.dashed) {
      this.hitstopTimer = 0.032;
      this.addShake(4.2, -events.dashDirX, -events.dashDirY);
      this.particles.emitPhaseShiftBurst(pcx, pcy, this.realityRef.value);
      this.soundHooks.onDash?.();
      this.emitSnapshot();
    }

    for (const key of events.crumbledKeys) {
      const cb = this.crumbleMap.get(key);
      if (cb && cb.state === 'solid') {
        cb.state = 'shaking';
        cb.timer = CRUMBLE_DELAY;
      }
    }

    if (events.enteredWater || events.exitedWater) {
      this.soundHooks.onSplash?.();
      this.particles.emitSplash(pcx, this.player.y + (events.enteredWater ? this.player.h : 4));
    }

    if (events.checkpointHit) {
      const kKey = `${events.checkpointHit.col},${events.checkpointHit.row}`;
      if (this.activeCheckpointKey !== kKey) {
        this.activeCheckpointKey = kKey;
        this.spawnCol = events.checkpointHit.col;
        this.spawnRow = events.checkpointHit.row;
        this.particles.emitRelicPickup(
          events.checkpointHit.col * TILE_SIZE + TILE_SIZE / 2,
          events.checkpointHit.row * TILE_SIZE + TILE_SIZE / 2,
          '#FFD166'
        );
        this.soundHooks.onCheckpoint?.();
        this.emitSnapshot();
      }
    }

    if (this.world && events.checkpointHit) {
      const p = this.world.progress;
      const { col, row } = events.checkpointHit;
      const isNewRest = p.rest.room !== this.level.id || p.rest.col !== col || p.rest.row !== row;
      if (isNewRest || p.hearts < MAX_HEARTS) {
        const healed = p.hearts < MAX_HEARTS;
        p.rest = { room: this.level.id, col, row };
        p.hearts = MAX_HEARTS;
        if (healed && !isNewRest) {
          this.particles.emitRelicPickup(
            col * TILE_SIZE + TILE_SIZE / 2,
            row * TILE_SIZE + TILE_SIZE / 2,
            '#FFD166'
          );
          this.soundHooks.onCheckpoint?.();
        }
        this.saveWorld();
        this.emitSnapshot();
      }
    }

    // Update adaptive relaxing audio filter based on water & flow speed!
    const speedRatio = Math.min(1, Math.hypot(this.player.vx, this.player.vy) / 360);
    this.soundHooks.onEnvironment?.(this.player.inWater, speedRatio);

    if (events.refilledOrb) {
      const ox = events.refilledOrb.col * TILE_SIZE + TILE_SIZE / 2;
      const oy = events.refilledOrb.row * TILE_SIZE + TILE_SIZE / 2;
      const orb = this.dashOrbs.find(
        (o) => o.col === events.refilledOrb!.col && o.row === events.refilledOrb!.row
      );
      if (orb) orb.respawnTimer = DASH_ORB_RESPAWN;
      this.particles.emitBounceBurst(ox, oy, '#34D399');
      this.soundHooks.onOrbRefill?.();
      this.emitSnapshot();
    }

    if (events.bounced) {
      const padColor = this.realityRef.value === 'solar' ? '#38F2E6' : '#FFD166';
      this.particles.emitBounceBurst(events.bounceX, events.bounceY, padColor);
      this.hitstopTimer = HITSTOP_DURATION;
      this.addShake(5.5, 0, -1);
      this.soundHooks.onBounce?.();
    }

    if (events.collectedShards.length > 0) {
      if (this.world) {
        for (const s of events.collectedShards) {
          this.world.progress.shards.push(`${this.level.id}:${s.key}`);
        }
        this.saveWorld();
      }
      const collectedCount = this.shards.filter((s) => s.collected).length;
      for (const s of events.collectedShards) {
        const color =
          s.tile === 'SHARD_SOLAR'
            ? '#FFD166'
            : s.tile === 'SHARD_ECLIPSE'
            ? '#38F2E6'
            : '#FFFFFF';
        this.particles.emitShardPickup(
          s.col * TILE_SIZE + TILE_SIZE / 2,
          s.row * TILE_SIZE + TILE_SIZE / 2,
          color
        );
      }
      this.soundHooks.onShard?.(collectedCount, this.shards.length);
      this.emitSnapshot();
    }

    // Collectible Audio Relic pickup (unlocked forever!)
    if (events.collectedRelic && !this.relicCollected && this.level.audioRelicId) {
      this.relicCollected = true;
      const rx = events.collectedRelic.col * TILE_SIZE + TILE_SIZE / 2;
      const ry = events.collectedRelic.row * TILE_SIZE + TILE_SIZE / 2;
      const res = this.soundHooks.onRelic?.(this.level.audioRelicId);
      if (res) {
        this.unlockedTracks = res.unlockedTracks;
        this.activeTrackId = this.level.audioRelicId;
        this.relicAlreadyOwned = true;
        this.particles.emitRelicPickup(rx, ry, res.accent);
        this.relicToast = {
          trackId: this.level.audioRelicId,
          trackName: res.isNew ? res.trackName : `${res.trackName} (Playing)`,
          mood: res.isNew ? 'Unlocked forever · Now playing' : res.mood,
          accent: res.accent,
        };
        this.relicToastTimer = 4.2;
        this.addShake(2.5, 0, -1);
      }
      this.emitSnapshot();
    }

    if (events.died && events.deathCause) {
      if (this.world) this.loseHeart(events.deathCause);
      else this.triggerDeath(events.deathCause);
      return;
    }

    if (this.world) {
      const w = this.world;
      const door = doorUnderPlayer(this.level, this.player);
      const link = door ? w.def.links[`${this.level.id}:${door.id}`] : undefined;
      if (link) {
        const reality = this.realityRef.value;
        this.fadeThen(() => this.enterRoom(link.room, link.door, reality));
        return;
      }
      if (isSafeGround(this.level, this.player)) {
        w.safe = { x: this.player.x, y: this.player.y, reality: this.realityRef.value };
      }
    }

    // Update dual-reality patrolling enemies, projectiles & near-miss phase dodge juice
    if (this.enemies.length > 0 || this.projectiles.length > 0) {
      const enemyRes = stepEnemies(
        this.enemies,
        this.projectiles,
        this.level,
        this.player,
        this.realityRef.value,
        dt
      );
      if (enemyRes.firedTurret) {
        this.soundHooks.onTurretFire?.();
      }
      if (enemyRes.phaseDodges.length > 0) {
        for (const pos of enemyRes.phaseDodges) {
          this.particles.emitPhaseShiftBurst(pos.x, pos.y, this.realityRef.value);
        }
        this.soundHooks.onPhaseDodge?.();
      }
      if (enemyRes.hitPlayer) {
        if (this.world) this.loseHeart('enemy');
        else this.triggerDeath('enemy');
        if (this.player.dead || !this.world) return;
      }
    }

    if (events.reachedPortal) {
      this.winner = 1;
      this.timerRunning = false;
      this.soundHooks.onComplete?.();
      const shardsCollected = this.shards.filter((s) => s.collected).length;
      this.particles.emitShardPickup(pcx, pcy, '#FFD166');
      this.particles.emitShardPickup(pcx, pcy, '#38F2E6');

      this.currentGhost.push({
        t: Math.round(this.timerMs),
        x: Math.round(this.player.x * 10) / 10,
        y: Math.round(this.player.y * 10) / 10,
        facing: this.player.facing,
        reality: this.realityRef.value,
      });

      if (!this.fromEditor && this.onLevelComplete) {
        const res = this.onLevelComplete({
          level: this.level,
          timeMs: this.timerMs,
          deaths: this.deaths,
          shardsCollected,
          totalShards: this.shards.length,
          ghostFrames: this.currentGhost,
        });
        this.bestTimeMs = res.record.bestTimeMs;
        this.lowestDeaths = res.record.lowestDeaths;
        this.isNewBestTime = res.isNewBestTime;
        this.isNewLowestDeaths = res.isNewLowestDeaths;
        this.medal = res.medal ?? res.record.medal ?? 'bronze';
        if (res.isNewBestTime) {
          this.bestGhost = [...this.currentGhost];
        }
      }
      this.mode = 'complete';
      this.emitSnapshot();
      return;
    }

    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.05) {
      this.snapshotTimer = 0;
      this.emitSnapshot();
    }
  }

  private updateAmbientPortals(dt: number): void {
    this.portalEmitTimer -= dt;
    if (this.portalEmitTimer <= 0) {
      this.portalEmitTimer = 0.09;
      for (const p of this.portalCoords) {
        this.particles.emitPortalAmbient(p.x, p.y, this.realityRef.value);
      }
    }
  }

  public getSnapshot(): GameSnapshot {
    const speaker = findSpeaker(placeNpcs(this.level, this.player.x, this.player.y))?.npc;
    return {
      mode: this.mode,
      levelId: this.level.id,
      levelName: this.level.name,
      levelSubtitle: this.level.subtitle,
      levelIndex: this.levelIndex,
      totalCampaignLevels: this.totalCampaignLevels,
      isCustom: Boolean(this.level.isCustom),
      isRandom: Boolean(this.level.isRandom),
      randomSeed: this.level.randomSeed,
      reality: this.realityRef.value,
      inPhaseLock: this.player.inPhaseLock,
      inWater: this.player.inWater,
      onIce: this.player.onIce,
      inUpdraft: this.player.inUpdraft,
      isScrolling: Boolean(this.level.isScrolling),
      checkpointActive: this.activeCheckpointKey !== null,
      progressPct: Math.max(
        0,
        Math.min(
          100,
          ((this.player.x / TILE_SIZE - this.initialSpawnCol) /
            Math.max(1, this.exitCol - this.initialSpawnCol)) *
            100
        )
      ),
      checkpointPcts: this.checkpointCols.map((c) =>
        Math.max(
          0,
          Math.min(
            100,
            ((c - this.initialSpawnCol) / Math.max(1, this.exitCol - this.initialSpawnCol)) * 100
          )
        )
      ),
      activeStyleId: this.activeStyleId,
      phaseLockPulse: this.player.phaseLockDenyTimer,
      timerMs: this.timerMs,
      timerRunning: this.timerRunning,
      deaths: this.deaths,
      shardsCollected: this.shards.filter((s) => s.collected).length,
      totalShards: this.shards.length,
      muted: this.muted,
      volume: this.volume,
      dashAvailable: this.player.dashAvailable,
      activeTrackId: this.activeTrackId,
      unlockedTracks: this.unlockedTracks,
      relicToast: this.relicToast,
      hasGhost: this.bestGhost.length > 2,
      medal: this.medal,
      flawlessRun: this.deaths === 0,
      fps: this.fps,
      gamepadConnected: this.gamepadConnected,
      showFirstLevelHints:
        (this.world ? this.level.id === this.world.def.startRoom : this.levelIndex === 0) &&
        !this.level.isCustom &&
        !this.level.isRandom &&
        this.firstLevelHintAlpha > 0.05,
      isNewBestTime: this.isNewBestTime,
      isNewLowestDeaths: this.isNewLowestDeaths,
      bestTimeMs: this.bestTimeMs,
      lowestDeaths: this.lowestDeaths,
      hasNextLevel:
        !this.world &&
        !this.level.isCustom &&
        !this.level.isRandom &&
        this.levelIndex < this.totalCampaignLevels - 1,
      fromEditor: this.fromEditor,
      world: this.world
        ? {
            hearts: this.world.progress.hearts,
            maxHearts: MAX_HEARTS,
            biome: this.level.room?.biome ?? '',
            roomsVisited: this.world.progress.visited.length,
            roomsTotal: Object.keys(this.world.def.rooms).length,
            shards: this.world.progress.shards.length,
            shardsTotal: this.world.def.shardsTotal,
          }
        : null,
      speech: speaker ? { name: speaker.name, line: speaker.line, chapter: speaker.chapter } : null,
    };
  }

  public emitSnapshot(): void {
    this.onSnapshot?.(this.getSnapshot());
  }
}
