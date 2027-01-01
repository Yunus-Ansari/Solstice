import { MATERIAL, PropWorld, type Material } from './props';
import { createCamera, snapCameraToPlayer, updateCamera, type CameraState } from './camera';
import {
  BLOOM_SPRING_TIME,
  CRUMBLE_DELAY,
  CRUMBLE_RESPAWN,
  DASH_ORB_RESPAWN,
  DEATH_DURATION,
  HITSTOP_DURATION,
  PHASE_COOLDOWN,
  PHASE_SHOCKWAVE_DURATION,
  SHAKE_DECAY,
  TILE_SIZE,
} from './constants';
import { layoutMark } from './ghosts';
import { createEnemiesFromLevel, resetEnemies, stepEnemiesFor, type Prey } from './enemies';
import { conversationIn, findSpeaker, MAP_ARRIVES, placeNpcs, readingTime, type MakerTalk } from './speech';
import { ParticleSystem } from './particles';
import { attemptPhaseShift, createPlayerAt, findSpawnTile, getTileAt, overlapsSolid, stepPlayerPhysics, updateScarf } from './physics';
import { ruinsOf, stepRuins } from './ruins';
import { createStatues, crownOf, standsBefore, stepStatue, type Statue } from './statues';
import type {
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
  BENCH_REACH,
  findBench,
  findLever,
  lampsOf,
  NOTICE_TIME,
  type Bench,
  type Lever,
  arrivalAt,
  createWorldProgress,
  DOOR_FADE_IN,
  DOOR_FADE_OUT,
  doorUnderPlayer,
  HURT_INVULN,
  isSafeGround,
  mergeWorldProgress,
  MAX_HEARTS,
  ROOM_BANNER_TIME,
  type Arrival,
  type WorldDef,
  type WorldProgress,
} from './world';

/** After coming back beside a partner, enemies leave you alone for a moment */
const REJOIN_GUARD = 1.2;
const flip = (r: Reality): Reality => (r === 'solar' ? 'eclipse' : 'solar');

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
  /** The bench beside this room's rest lantern */
  bench: Bench | null;
  lever: Lever | null;
  /** When this room's lever was pulled, in game time; -99 long ago */
  leverAt: number;
  notice: { text: string; t: number } | null;
  /** What the mapmaker of this room has to say, how far they are, and whether they are being listened to */
  talk: { lines: string[]; at: number; t: number; gives: boolean; near: number };
  /** Set while the traveler rests; hearts come back one at a time */
  sit: { t: number; nextHeart: number } | null;
  upHeld: boolean;
}

export interface SoundHooks {
  onJump?: () => void;
  onWallJump?: () => void;
  onDash?: () => void;
  onLand?: (impact: number) => void;
  onBounce?: () => void;
  onCrumble?: () => void;
  /** A ruin close by begins to rise, stands whole, or falls apart */
  onRuins?: (what: 'rise' | 'stand' | 'fall') => void;
  /** `near` is 1 right beside it, 0 out of earshot */
  onStatue?: (what: 'wake' | 'sleep' | 'step', near: number) => void;
  /** Something breakable broke */
  onSmash?: (material: Material) => void;
  /** A bell or a chime was touched; pitch 0 to 1 */
  onRing?: (kind: 'bell' | 'chime', pitch: number, force: number) => void;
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
  /** One heart came back while resting on a bench */
  onHeart?: (hearts: number) => void;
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
  /** How far the ruins of this room have built themselves up: 0 rubble, 1 whole */
  public ruins = 0;
  /** Statues that wake in the Moon */
  public statues: Statue[] = [];
  /** Pots, crates, bells and the like in the rooms of Explore */
  public props = new PropWorld();
  public dashOrbs: DashOrbState[] = [];
  public enemies: EnemyState[] = [];
  public projectiles: EnemyProjectile[] = [];
  public camera: CameraState = { x: 0, y: 0, lookX: 0, peekY: 0 };
  public camera2: CameraState = { x: 0, y: 0, lookX: 0, peekY: 0 };
  public activeCheckpointKey: string | null = null;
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
  /** Flowers still springing back: "col,row" to seconds since they threw somebody */
  public readonly bloomAges = new Map<string, number>();
  public p2StyleId = 'sable';
  public twoPlayerMode: 'off' | 'coop' | 'versus' = 'off';
  public player2: PlayerState | null = null;
  /** Player 2 has a reality of their own: always the other one in co-op, any in versus */
  private readonly realityRef2: { value: Reality } = { value: 'eclipse' };
  /** Where player 2 comes back in versus */
  private spawn2 = { col: 2, row: 14 };
  public checkpointKey2: string | null = null;
  /** Last ground of each player that is safe in both realities: where a partner can join them */
  private footing: [{ x: number; y: number } | null, { x: number; y: number } | null] = [null, null];
  /** Seconds during which enemies can't hurt a player who has just come back (two players only) */
  public guard: [number, number] = [0, 0];
  /** How far a swap moves the partner out of a wall they only touch */
  private partnerNudge = { dx: 0, dy: 0 };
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

  /** The reality player 2 is in */
  public get reality2(): Reality {
    return this.realityRef2.value;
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
    // Whoever walks in from the Moon finds them standing
    this.ruins = this.realityRef.value === 'eclipse' ? 0.999 : 0;
    this.statues = createStatues(level.id, this.realityRef.value, this.spawnCol);
    this.dashOrbs = [];
    this.bloomAges.clear();
    this.enemies = createEnemiesFromLevel(level);
    this.projectiles = [];
    this.activeCheckpointKey = null;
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
    this.spawn2 = { col: this.spawnCol, row: this.spawnRow };
    this.checkpointKey2 = null;
    this.footing = [null, null];
    this.guard = [0, 0];
    if (this.twoPlayerMode !== 'off') {
      this.player2 = createPlayerAt(this.spawnCol, this.spawnRow);
      this.player2.x += 12;
      this.player.x = Math.max(4, this.player.x - 10);
      this.resetReality2();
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
      bench: null,
      lever: null,
      leverAt: -99,
      notice: null,
      talk: { lines: [], at: 0, t: 0, gives: false, near: 0 },
      sit: null,
      upHeld: false,
    };
    this.timerMs = progress.timeMs;
    this.deaths = progress.deaths;
    this.enterRoom(progress.room, progress.door, 'solar');
    this.world.fade = { phase: 'in', t: 0 };
  }

  /** Progress from the cloud arrived while Explore was already running: add it to the run */
  public takeInProgress(progress: WorldProgress): void {
    const w = this.world;
    if (!w) return;
    if (progress.restartedAt !== w.progress.restartedAt) {
      // Started over on another device: the run that was open here is the old one
      const mode = this.mode;
      this.startWorld(w.def, progress);
      this.mode = mode;
      return;
    }
    const merged = mergeWorldProgress(w.progress, progress)!;
    for (const list of ['visited', 'shards', 'broken', 'opened', 'lamps', 'maps'] as const) w.progress[list] = merged[list];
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
    const byDoor = doorId ? arrivalAt(room, doorId, this.player.facing) : null;
    const at: Arrival = byDoor ?? { col: p.rest.col, row: p.rest.row, facing: 1 };

    // Loading a room resets the run counters, then reads them back from progress
    p.timeMs = Math.round(this.timerMs);
    p.deaths = this.deaths;
    if (!p.visited.includes(roomId)) p.visited.push(roomId);
    p.room = roomId;
    p.door = byDoor ? doorId : null;
    if (byDoor && w.def.gates.behind[roomId]?.includes(doorId!) && !p.opened.includes(roomId)) p.opened.push(roomId);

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
    w.bench = findBench(room);
    w.lever = findLever(w.def, room);
    w.leverAt = -99;
    w.sit = null;
    const met = p.maps.includes(room.room!.biome);
    w.talk = { lines: conversationIn(roomId, met), at: 0, t: 0, gives: !met, near: 0 };
    this.saveWorld();
  }

  /** Whether there is a map to look at: of this area, or of any. If not, a hint says how to get one */
  public askForMap(of: 'area' | 'world'): boolean {
    const w = this.world;
    const biome = this.level.room?.biome;
    if (!w || !biome) return false;
    if (of === 'world' ? w.progress.maps.length > 0 : w.progress.maps.includes(biome)) return true;
    w.notice = { text: 'No map of this area yet. Listen for the humming.', t: NOTICE_TIME };
    return false;
  }

  /**
   * The mapmaker talks to whoever stays near, and holds out the map of the area at the end. Walking
   * away interrupts them: they start that part again when the traveler is back.
   */
  private stepTalk(w: WorldRun, dt: number): void {
    const { talk } = w;
    if (talk.lines.length === 0) return;
    const heard = findSpeaker(placeNpcs(this.level, this.player.x, this.player.y));
    talk.near = heard?.npc.kind === 'mapmaker' && !this.player.dead ? heard.near : 0;
    if (talk.near === 0) {
      if (talk.t < readingTime(talk.lines[talk.at])) talk.t = 0;
      return;
    }
    talk.t += dt;
    if (talk.at < talk.lines.length - 1) {
      if (talk.t >= readingTime(talk.lines[talk.at])) {
        talk.at++;
        talk.t = 0;
      }
      return;
    }
    const biome = this.level.room?.biome;
    if (!talk.gives || talk.t < MAP_ARRIVES || !biome || w.progress.maps.includes(biome)) return;
    w.progress.maps.push(biome);
    w.notice = { text: `You have the map of ${biome}.`, t: NOTICE_TIME };
    this.particles.emitRelicPickup(this.player.x + this.player.w / 2, this.player.y + 8, '#FFF0C8');
    this.soundHooks.onHeart?.(4);
    this.saveWorld();
  }

  /** Where the conversation stands; null where there is no mapmaker */
  public get makerTalk(): MakerTalk | null {
    const talk = this.world?.talk;
    if (!talk || talk.lines.length === 0) return null;
    const line = talk.lines[talk.at];
    const last = talk.at === talk.lines.length - 1;
    return {
      line,
      at: talk.at,
      of: talk.lines.length,
      t: talk.t,
      speaking: talk.near > 0 && !(last && talk.t >= readingTime(line)),
      gives: last && talk.gives,
    };
  }

  /** How clearly the sign for "go on" shows: 1 while there is more to hear */
  public get talkPrompt(): number {
    const talk = this.world?.talk;
    if (!talk || talk.at >= talk.lines.length - 1 || !this.player.grounded) return 0;
    return Math.min(1, talk.near * 4);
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
    if (p.opened.includes(this.level.id)) this.openGatesHere();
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

  private openGatesHere(): void {
    this.crumbleMap.set('__gates_open__', { key: '__gates_open__', col: -1, row: -1, state: 'broken', timer: 999999 });
  }

  /** Opens the gate of a room for good, whether the player is in that room or far away. */
  private openWorldGate(w: WorldRun, room: string): void {
    if (w.progress.opened.includes(room)) return;
    w.progress.opened.push(room);
    if (room === this.level.id) {
      this.openGatesHere();
      this.addShake(5, 0, 1);
      this.soundHooks.onCrumble?.();
    } else {
      w.notice = { text: 'Far away, a gate grinds open.', t: NOTICE_TIME };
    }
    this.saveWorld();
    this.emitSnapshot();
  }

  /** How near the traveler is to a lever that can still be pulled: 0 out of reach, 1 beside it */
  public get leverPrompt(): number {
    const w = this.world;
    if (!w?.lever || this.player.dead || !this.player.grounded || w.progress.opened.includes(w.lever.opens)) return 0;
    const dx = Math.abs(this.player.x + this.player.w / 2 - w.lever.x);
    const dy = Math.abs(this.player.y + this.player.h - w.lever.floorY);
    return dy > 4 ? 0 : Math.max(0, Math.min(1, (BENCH_REACH + 10 - dx) / 10));
  }

  /** Up is also what the pilgrim does with their hands: pull a lever, sit down on a bench, or nod to go on. */
  private stepHands(w: WorldRun, input: InputState, dt: number): InputState {
    const up = input.moveY < -0.5;
    const upPressed = up && !w.upHeld;
    w.upHeld = up;
    if (upPressed && !w.sit && Math.abs(input.moveX) <= 0.3 && this.leverPrompt >= 1) {
      w.leverAt = this.time;
      this.player.vx = 0;
      this.particles.emitWallSpark(w.lever!.x, w.lever!.floorY - 12, 1, this.realityRef.value);
      this.soundHooks.onCheckpoint?.();
      this.openWorldGate(w, w.lever!.opens);
      return { ...input, jumpPressed: false, jumpHeld: false };
    }
    if (upPressed && !w.sit && Math.abs(input.moveX) <= 0.3 && this.talkPrompt >= 1) {
      // Heard enough of this part
      w.talk.at++;
      w.talk.t = 0;
      return { ...input, jumpPressed: false, jumpHeld: false };
    }
    return this.stepBench(w, input, dt, upPressed);
  }

  /** Lamps catch fire from the pilgrim's lantern. When a whole room of them burns, its gate may open. */
  private lightLamp(w: WorldRun, col: number, row: number): void {
    const key = `${this.level.id}:${col},${row}`;
    const { lamps } = w.progress;
    if (lamps.includes(key)) return;
    lamps.push(key);
    const all = lampsOf(this.level);
    const lit = all.filter((k) => lamps.includes(k)).length;
    this.particles.emitRelicPickup((col + 0.5) * TILE_SIZE, (row + 0.3) * TILE_SIZE, '#FFD98A');
    this.soundHooks.onHeart?.(Math.min(4, lit));
    if (w.def.gates.lamps.includes(this.level.id)) {
      if (lit === all.length) this.openWorldGate(w, this.level.id);
      else w.notice = { text: `${lit} of ${all.length} lamps burn.`, t: NOTICE_TIME * 0.6 };
    }
    this.saveWorld();
  }

  private stepProps(dt: number): void {
    const people = this.player2 ? [this.player, this.player2] : [this.player];
    this.props.step(
      this.level,
      people,
      dt,
      this.time,
      (key) => this.crumbleMap.has(key),
      (prop, x, y) => {
        this.crumbleMap.set(prop.key, { key: prop.key, col: -1, row: -1, state: 'broken', timer: 999999 });
        this.particles.emitSmash(x, y, this.realityRef.value);
        this.addShake(1.8, Math.sign(this.player.vx), 0.4);
        this.soundHooks.onSmash?.(MATERIAL[prop.kind]);
      },
      (prop, force) => this.soundHooks.onRing?.(prop.kind === 'chime' ? 'chime' : 'bell', prop.seed, force)
    );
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

  /** How near the traveler is to sitting: 0 out of reach, 1 right at the bench */
  public get sitPrompt(): number {
    const w = this.world;
    if (!w?.bench || w.sit || this.player.dead || !this.player.grounded) return 0;
    const dx = Math.abs(this.player.x + this.player.w / 2 - w.bench.x);
    const dy = Math.abs(this.player.y + this.player.h - w.bench.floorY);
    return dy > 4 ? 0 : Math.max(0, Math.min(1, (BENCH_REACH + 10 - dx) / 10));
  }

  private rememberRest(w: WorldRun, col: number, row: number): void {
    w.progress.rest = { room: this.level.id, col, row };
    this.activeCheckpointKey = `${col},${row}`;
    this.saveWorld();
    this.emitSnapshot();
  }

  /**
   * Sitting on a rest bench. Up sits (and does not jump there); moving, jumping, dashing or
   * pressing down stands up again. Returns the input the rest of the step should use.
   */
  private stepBench(w: WorldRun, input: InputState, dt: number, upPressed: boolean): InputState {
    const p = this.player;
    const calm = { ...input, jumpPressed: false, jumpHeld: false, dashPressed: false, shiftPressed: false };

    if (!w.sit) {
      // Running past with up held is a jump, not a wish to sit
      if (!w.bench || !upPressed || Math.abs(input.moveX) > 0.3 || this.sitPrompt < 1) return input;
      w.sit = { t: 0, nextHeart: 0.45 };
      p.vx = 0;
      p.facing = w.bench.lanternX > w.bench.x ? 1 : -1;
      this.rememberRest(w, w.bench.col, w.bench.row);
      this.soundHooks.onCheckpoint?.();
    }

    const { bench, sit, progress } = w;
    sit.t += dt;
    const wantsUp =
      input.jumpPressed || input.dashPressed || Math.abs(input.moveX) > 0.4 || input.moveY > 0.5;
    if (!bench || p.dead || !p.grounded || (sit.t > 0.35 && wantsUp)) {
      w.sit = null;
      p.sitting = 0;
      return calm;
    }

    p.sitting = Math.min(1, sit.t / 0.22);
    p.x += (bench.x - p.w / 2 - p.x) * (1 - Math.exp(-16 * dt));
    p.vx = 0;
    // Nothing can hurt you while you rest
    w.invulnTimer = Math.max(w.invulnTimer, 0.2);
    w.blink = false;
    if (progress.hearts < MAX_HEARTS && sit.t >= sit.nextHeart) {
      sit.nextHeart += 0.28;
      progress.hearts++;
      this.particles.emitRelicPickup(p.x + p.w / 2, p.y - 6, '#FF8FA3');
      this.soundHooks.onHeart?.(progress.hearts);
      this.saveWorld();
      this.emitSnapshot();
    }
    return { ...calm, moveX: 0, moveY: 0 };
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
    this.projectiles = [];
    snapCameraToPlayer(this.camera, this.level, this.player);
    this.particles.emitReform(x + this.player.w / 2, y + this.player.h / 2, reality);
    this.soundHooks.onSetReality?.(reality);
    this.saveWorld();
    this.emitSnapshot();
  }

  /** Statues walk, and take along whoever stands on them */
  private moveStatues(dt: number): void {
    const p = this.player;
    for (const s of this.statues) {
      const slab = crownOf(s);
      const rides = p.grounded && Math.abs(p.y + p.h - slab.y) < 1 && p.x + p.w > slab.x0 && p.x < slab.x1;
      const { dx, sound } = stepStatue(s, this.realityRef.value, dt);
      if (rides && !overlapsSolid(this.level, p.x + dx, p.y, p.w, p.h, this.realityRef.value, this.crumbleMap)) p.x += dx;
      if (!sound) continue;
      const near = Math.max(0, 1 - Math.hypot(p.x - s.x, p.y - s.y) / 620);
      if (near === 0) continue;
      this.soundHooks.onStatue?.(sound, near);
      // Dust comes down from its shoulders
      if (sound !== 'step') for (const side of [-1, 1]) this.particles.emitLandDust(s.x + side * 104, s.y + 130, 300, this.realityRef.value);
      if (near > 0.5) this.addShake(sound === 'step' ? 1 : 1.8, 0, 1);
    }
  }

  private moveRuins(dt: number): void {
    const before = this.ruins;
    this.ruins = stepRuins(before, dt, this.level, this.realityRef.value, this.player, this.crumbleMap);
    if (this.ruins === before) return;
    const px = this.player.x + this.player.w / 2;
    const py = this.player.y + this.player.h / 2;
    const near = ruinsOf(this.level).filter(
      (r) =>
        Math.abs(((r.c0 + r.c1 + 1) / 2) * TILE_SIZE - px) < 560 && Math.abs(((r.r0 + r.r1 + 1) / 2) * TILE_SIZE - py) < 420
    );
    if (near.length === 0) return;
    if (before === 0) this.soundHooks.onRuins?.('rise');
    else if (before === 1) this.soundHooks.onRuins?.('fall');
    else if (this.ruins === 1 && before < 0.99) {
      this.soundHooks.onRuins?.('stand');
      this.addShake(1.4, 0, 1);
      for (const r of near) {
        for (const c of [r.c0, (r.c0 + r.c1) / 2, r.c1]) {
          this.particles.emitLandDust((c + 0.5) * TILE_SIZE, (r.r1 + 1) * TILE_SIZE, 260, 'eclipse');
        }
      }
    }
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
      this.resetReality2();
      this.guard = [REJOIN_GUARD, REJOIN_GUARD];
    }
    this.shockwave.active = false;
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

  // ------------------------------------------------------------ two players

  private resetReality2(): void {
    this.realityRef2.value = this.twoPlayerMode === 'coop' ? flip(this.realityRef.value) : this.level.startingReality;
  }

  /** In co-op a swap moves both, so it is refused when it would leave the partner inside a wall */
  private askPartner(input: InputState, me: PlayerState, partner: PlayerState | null, partnerReality: Reality): InputState {
    this.partnerNudge = { dx: 0, dy: 0 };
    if (this.twoPlayerMode !== 'coop' || !input.shiftPressed || !partner || partner.dead || me.phaseCooldownTimer > 0) return input;
    const res = attemptPhaseShift({ ...partner, phaseCooldownTimer: 0 }, this.level, partnerReality, this.crumbleMap);
    if (res.status === 'shifted' || res.status === 'nudged') {
      this.partnerNudge = { dx: res.dx, dy: res.dy };
      return input;
    }
    me.phaseLockDenyTimer = 0.35;
    partner.phaseLockDenyTimer = 0.35;
    this.soundHooks.onShiftDenied?.();
    this.addShake(1.5, 1, 0);
    return { ...input, shiftPressed: false };
  }

  /** The other half of a co-op swap */
  private swapPartner(partner: PlayerState, ref: { value: Reality }): void {
    if (this.twoPlayerMode !== 'coop') return;
    ref.value = flip(ref.value);
    if (partner.dead) return;
    partner.x += this.partnerNudge.dx;
    partner.y += this.partnerNudge.dy;
    partner.phaseCooldownTimer = PHASE_COOLDOWN;
    partner.grounded = overlapsSolid(this.level, partner.x, partner.y + 1, partner.w, partner.h, ref.value, this.crumbleMap);
  }

  private rememberFooting(i: 0 | 1, p: PlayerState): void {
    if (p.dead || !isSafeGround(this.level, p)) return;
    // The partner may come back in the other reality, where thorns could be waiting
    const row = Math.floor((p.y + p.h / 2) / TILE_SIZE);
    for (const x of [p.x, p.x + p.w - 1]) {
      const t = getTileAt(this.level, Math.floor(x / TILE_SIZE), row);
      if (t === 'SOLAR_SPIKE' || t === 'ECLIPSE_SPIKE' || t === 'THORNS') return;
    }
    this.footing[i] = { x: p.x, y: p.y };
  }

  private placeAt(i: 0 | 1, at: { x: number; y: number }): PlayerState {
    const p = createPlayerAt(Math.floor(at.x / TILE_SIZE), Math.floor(at.y / TILE_SIZE));
    p.x = at.x;
    p.y = at.y;
    this.guard[i] = REJOIN_GUARD;
    if (i === 0) this.player = p;
    else this.player2 = p;
    this.particles.emitReform(p.x + p.w / 2, p.y + p.h / 2, i === 0 ? this.realityRef.value : this.realityRef2.value);
    return p;
  }

  /**
   * A fallen player returns: in co-op beside the partner, and only when both are down to the
   * checkpoint. In versus each returns to their own checkpoint, and the other runs on.
   */
  private comeBack(who: 1 | 2): void {
    const i = who === 1 ? 0 : 1;
    if (this.twoPlayerMode === 'versus') {
      const at = who === 1 ? { col: this.spawnCol, row: this.spawnRow } : this.spawn2;
      (who === 1 ? this.realityRef : this.realityRef2).value = this.level.startingReality;
      const p = this.placeAt(i, createPlayerAt(at.col, at.row));
      snapCameraToPlayer(who === 1 ? this.camera : this.camera2, this.level, p);
      if (who === 1) this.soundHooks.onSetReality?.(this.realityRef.value);
      return;
    }
    const partner = who === 1 ? this.player2 : this.player;
    if (!partner || partner.dead) {
      if (!partner || partner.deathTimer <= 0) this.respawnAtSpawn();
      return;
    }
    const at = this.footing[1 - i];
    // The partner hasn't stood on firm ground yet: wait until they do
    if (at) this.placeAt(i, at);
  }

  /** Co-op shares one picture: whoever is left too far behind is brought to the other */
  private keepTogether(a: PlayerState, b: PlayerState): void {
    const dx = Math.abs(a.x - b.x);
    const dy = Math.abs(a.y - b.y);
    if (dx <= 680 && dy <= 430) return;
    const leader = a.x > b.x ? 0 : 1;
    const ahead = leader === 0 ? a : b;
    const at = this.footing[leader];
    if (at && Math.abs(at.x - ahead.x) < 400 && Math.abs(at.y - ahead.y) < 300) this.placeAt(leader === 0 ? 1 : 0, at);
  }

  public killPlayer2(cause: DeathCause): void {
    const p2 = this.player2;
    if (!p2 || p2.dead) return;
    p2.dead = true;
    p2.deathTimer = DEATH_DURATION;
    p2.deathCause = cause;
    p2.deathX = p2.x + p2.w / 2;
    p2.deathY = p2.y + p2.h / 2;
    this.particles.emitDeathShatter(p2.deathX, p2.deathY, this.realityRef2.value);
    this.soundHooks.onDeath?.(cause);
  }

  /** Everything player 2 does in one step. True when that ended the level */
  private stepPlayer2(p2: PlayerState, input: InputState, dt: number): boolean {
    if (p2.dead) {
      p2.deathTimer -= dt;
      if (p2.deathTimer <= 0) this.comeBack(2);
      return false;
    }
    input = this.askPartner(input, p2, this.player, this.realityRef.value);
    const before = this.realityRef2.value;
    const wasGrounded = p2.grounded;
    const ev = stepPlayerPhysics(p2, input, this.level, this.realityRef2, this.shards, dt, {
      crumbleMap: this.crumbleMap,
      dashOrbs: this.dashOrbs,
    });
    updateScarf(p2, dt);
    const reality = this.realityRef2.value;
    const x = p2.x + p2.w / 2;
    const y = p2.y + p2.h / 2;
    const feet = p2.y + p2.h;
    if (reality !== before) this.swapPartner(this.player, this.realityRef);
    this.rememberFooting(1, p2);

    if (ev.shifted) {
      if (this.twoPlayerMode === 'coop') {
        this.shockwave = {
          active: true,
          originX: x - this.camera.x,
          originY: y - this.camera.y,
          fromReality: reality,
          toReality: before,
          elapsed: 0,
          duration: PHASE_SHOCKWAVE_DURATION,
        };
        this.soundHooks.onSetReality?.(this.realityRef.value);
      }
      this.particles.emitPhaseShiftBurst(x, y, reality);
      this.soundHooks.onShift?.(reality);
    }
    if (ev.shiftDenied) this.soundHooks.onShiftDenied?.();
    if (ev.jumped || ev.wallJumped) {
      this.particles.emitJumpPuff(x, ev.jumped ? feet : y + 4, reality);
      this.soundHooks.onJump?.();
    }
    if (ev.landed && ev.landImpact > 140) {
      if (!p2.inWater) this.particles.emitLandDust(x, feet, ev.landImpact, reality);
      this.soundHooks.onLand?.(ev.landImpact);
    }
    if (ev.dashed) {
      this.particles.emitDash(x, y, ev.dashDirX, ev.dashDirY, wasGrounded ? feet : null, reality);
      this.soundHooks.onDash?.();
    }
    if (ev.enteredWater || ev.exitedWater) {
      this.soundHooks.onSplash?.();
      this.particles.emitSplash(x, p2.y + (ev.enteredWater ? p2.h : 4));
    }
    if (ev.bounced) {
      this.bloomAges.set(`${Math.floor(ev.bounceX / TILE_SIZE)},${Math.floor(ev.bounceY / TILE_SIZE)}`, 0);
      this.particles.emitBloomBurst(ev.bounceX, ev.bounceY, reality);
      this.soundHooks.onBounce?.();
    }
    if (ev.refilledOrb) {
      const { col, row } = ev.refilledOrb;
      const orb = this.dashOrbs.find((o) => o.col === col && o.row === row);
      if (orb) orb.respawnTimer = DASH_ORB_RESPAWN;
      this.soundHooks.onOrbRefill?.();
    }
    for (const key of ev.crumbledKeys) {
      const cb = this.crumbleMap.get(key);
      if (cb && cb.state === 'solid') {
        cb.state = 'shaking';
        cb.timer = CRUMBLE_DELAY;
      }
    }
    if (ev.collectedShards.length > 0) {
      for (const s of ev.collectedShards) {
        this.particles.emitShardPickup((s.col + 0.5) * TILE_SIZE, (s.row + 0.5) * TILE_SIZE, '#FFFFFF');
      }
      this.soundHooks.onShard?.(this.shards.filter((s) => s.collected).length, this.shards.length);
    }
    if (ev.checkpointHit) {
      const { col, row } = ev.checkpointHit;
      const key = `${col},${row}`;
      const shared = this.twoPlayerMode === 'coop';
      if ((shared ? this.activeCheckpointKey : this.checkpointKey2) !== key) {
        this.spawn2 = { col, row };
        this.checkpointKey2 = key;
        if (shared) {
          this.activeCheckpointKey = key;
          this.spawnCol = col;
          this.spawnRow = row;
        }
        this.particles.emitRelicPickup((col + 0.5) * TILE_SIZE, (row + 0.5) * TILE_SIZE, '#38F2E6');
        this.soundHooks.onCheckpoint?.();
      }
    }
    if (ev.died) {
      this.killPlayer2(ev.deathCause ?? 'spike');
    } else if (ev.reachedPortal) {
      this.finishLevel(2);
      return true;
    }
    return false;
  }

  /** Enemies and what they shoot, for everyone who is alive. True when player 1 can't go on this step */
  private stepThreats(dt: number): boolean {
    if (this.enemies.length === 0 && this.projectiles.length === 0) return false;
    const prey: Prey[] = [];
    if (!this.player.dead) prey.push({ player: this.player, reality: this.realityRef.value });
    if (this.player2 && !this.player2.dead) prey.push({ player: this.player2, reality: this.realityRef2.value });
    const res = stepEnemiesFor(this.enemies, this.projectiles, this.level, prey, dt);
    if (res.firedTurret) this.soundHooks.onTurretFire?.();
    if (res.phaseDodges.length > 0) {
      for (const pos of res.phaseDodges) this.particles.emitPhaseShiftBurst(pos.x, pos.y, this.realityRef.value);
      this.soundHooks.onPhaseDodge?.();
    }
    if (this.player2 && res.hit.includes(this.player2) && this.guard[1] <= 0) this.killPlayer2('enemy');
    if (!res.hit.includes(this.player) || (this.player2 && this.guard[0] > 0)) return false;
    if (this.world) this.loseHeart('enemy');
    else this.triggerDeath('enemy');
    return this.player.dead || !this.world;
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
          // Still steering: decides which side of a floor opening they climb out on
          if (input.moveX !== 0) this.player.facing = input.moveX > 0 ? 1 : -1;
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
      if (w.notice && (w.notice.t -= dt) <= 0) w.notice = null;
      input = this.stepHands(w, input, dt);
      this.stepTalk(w, dt);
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
      this.keepTogether(this.player, this.player2);
      const midPlayer = {
        ...this.player,
        x: (this.player.x + this.player2.x) * 0.5,
        y: (this.player.y + this.player2.y) * 0.5,
        facing: this.player.x >= this.player2.x ? this.player.facing : this.player2.facing,
      };
      updateCamera(this.camera, this.level, midPlayer, dt);
    } else {
      // In co-op the picture stays with whoever is still standing
      const seen = this.twoPlayerMode === 'coop' && this.player2 && this.player.dead && !this.player2.dead ? this.player2 : this.player;
      updateCamera(this.camera, this.level, seen, dt, input.moveY, this.statues.some((s) => standsBefore(s, seen.x, seen.y)) ? 90 : 0);
    }

    for (const i of [0, 1] as const) this.guard[i] = Math.max(0, this.guard[i] - dt);
    if (this.twoPlayerMode !== 'off' && this.player2 && input2 && this.stepPlayer2(this.player2, input2, dt)) return;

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
          const p2 = this.player2;
          if (p2 && !p2.dead && Math.abs(p2.y + p2.h / 2 - this.bossLaserY) < 16) this.killPlayer2('enemy');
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

    if (this.world) this.stepProps(dt);

    // Interactive Exploration Mechanics (#4b): Dash-shatter BREAKABLE_WALL & step on SWITCH_PLATE!
    for (const p of [this.player, this.player2]) {
      if (!p || p.dead) continue;
      const minC = Math.max(0, Math.floor((p.x - 6) / TILE_SIZE));
      const maxC = Math.min(this.level.cols - 1, Math.floor((p.x + p.w + 6) / TILE_SIZE));
      const minR = Math.max(0, Math.floor((p.y - 4) / TILE_SIZE));
      const maxR = Math.min(this.level.rows - 1, Math.floor((p.y + p.h + 4) / TILE_SIZE));
      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const tile = this.level.tiles[r][c];
          if (tile === 'BREAKABLE_WALL' && p.dashTimer > 0) {
            const key = `${c},${r}`;
            // Check the state, not just the key: a respawn resets entries to 'solid'
            if (this.crumbleMap.get(key)?.state !== 'broken') {
              if (this.world) this.breakWorldWall(c, r);
              this.crumbleMap.set(key, { key, col: -1, row: -1, state: 'broken', timer: 999999 });
              this.addShake(4.5, p.dashDirX, p.dashDirY);
              this.particles.emitLandDust(
                c * TILE_SIZE + TILE_SIZE / 2,
                r * TILE_SIZE + TILE_SIZE / 2,
                420,
                this.realityRef.value
              );
              this.soundHooks.onCrumble?.();
            }
          } else if (tile === 'LAMP') {
            if (this.world) this.lightLamp(this.world, c, r);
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
              p.vy = -510;
              p.vx = p.facing * Math.max(Math.abs(p.vx), 260);
              p.dashAvailable = true;
              p.grounded = false;
              p.squashX = 0.72;
              p.squashY = 1.38;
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
    for (const p of [this.player, this.player2]) {
      if (!p || p.dead || this.projectiles.length === 0) continue;
      const pcx = p.x + p.w / 2;
      const pcy = p.y + p.h / 2;
      const isParrying = p.dashTimer > 0;
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const proj = this.projectiles[i];
        if (isParrying && Math.hypot(proj.x - pcx, proj.y - pcy) < proj.radius + 22) {
          this.projectiles.splice(i, 1);
          p.vy = -380;
          p.dashAvailable = true;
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

    // Flowers spring back after throwing somebody
    for (const [key, age] of this.bloomAges) {
      if (age > BLOOM_SPRING_TIME) this.bloomAges.delete(key);
      else this.bloomAges.set(key, age + dt);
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

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.player.dead) {
      this.player.deathTimer -= dt;
      if (this.player.deathTimer <= 0) {
        if (this.player2) this.comeBack(1);
        else if (!this.world) this.respawnAtSpawn();
        else if (this.world.progress.hearts > 0) this.recoverAtSafeGround(this.world);
        else this.returnToRest();
      }
      // The other player is still out there, and so are the enemies
      if (this.player2 && !this.player2.dead) this.stepThreats(dt);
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

    input = this.askPartner(input, this.player, this.player2, this.realityRef2.value);
    const prevReality = this.realityRef.value;
    const wasGrounded = this.player.grounded;
    this.moveStatues(dt);
    const events = stepPlayerPhysics(
      this.player,
      input,
      this.level,
      this.realityRef,
      this.shards,
      dt,
      { crumbleMap: this.crumbleMap, dashOrbs: this.dashOrbs, platforms: this.statues.map(crownOf) }
    );
    updateScarf(this.player, dt, this.time);
    this.moveRuins(dt);
    if (this.player2) {
      if (this.realityRef.value !== prevReality) this.swapPartner(this.player2, this.realityRef2);
      this.rememberFooting(0, this.player);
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
      // No dust under water
      if (!this.player.inWater) this.particles.emitLandDust(pcx, feetY, events.landImpact, this.realityRef.value);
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
      this.particles.emitDash(
        pcx,
        pcy,
        events.dashDirX,
        events.dashDirY,
        wasGrounded ? feetY : null,
        this.realityRef.value
      );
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
        if (this.twoPlayerMode === 'coop') this.spawn2 = { ...events.checkpointHit };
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
      // Touching the lantern saves the spot; only sitting on its bench brings hearts back
      if (p.rest.room !== this.level.id || p.rest.col !== col || p.rest.row !== row) {
        this.rememberRest(this.world, col, row);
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
      const col = Math.floor(events.bounceX / TILE_SIZE);
      const row = Math.floor(events.bounceY / TILE_SIZE);
      this.bloomAges.set(`${col},${row}`, 0);
      this.particles.emitBloomBurst(events.bounceX, events.bounceY, this.realityRef.value);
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

    if (this.stepThreats(dt)) return;

    if (events.reachedPortal) {
      this.finishLevel(1);
      return;
    }

    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.05) {
      this.snapshotTimer = 0;
      this.emitSnapshot();
    }
  }

  /** Somebody reached the portal. In co-op that counts for both; in versus only player 1 keeps records */
  private finishLevel(by: 1 | 2): void {
    const p = by === 2 && this.player2 ? this.player2 : this.player;
    const x = p.x + p.w / 2;
    const y = p.y + p.h / 2;
    this.winner = by;
    if (by === 2 && this.twoPlayerMode === 'versus') {
      this.timerRunning = false;
      this.mode = 'complete';
      this.soundHooks.onComplete?.();
      this.emitSnapshot();
      return;
    }
    this.timerRunning = false;
    this.soundHooks.onComplete?.();
    const shardsCollected = this.shards.filter((s) => s.collected).length;
    this.particles.emitShardPickup(x, y, '#FFD166');
    this.particles.emitShardPickup(x, y, '#38F2E6');

    this.currentGhost.push({
      t: Math.round(this.timerMs),
      x: Math.round(this.player.x * 10) / 10,
      y: Math.round(this.player.y * 10) / 10,
      facing: this.player.facing,
      reality: this.realityRef.value,
    });

    this.currentGhost[0].level = layoutMark(this.level);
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
      if (res.isNewBestTime || this.bestGhost.length < 3 || this.timerMs < this.bestGhost[this.bestGhost.length - 1].t) {
        this.bestGhost = [...this.currentGhost];
      }
    }
    this.mode = 'complete';
    this.emitSnapshot();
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
    const talk = this.makerTalk;
    const speaker = findSpeaker(placeNpcs(this.level, this.player.x, this.player.y, talk?.line))?.npc;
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
      speech: speaker
        ? {
            name: speaker.name,
            line: speaker.line,
            chapter: speaker.chapter,
            part: talk && speaker.kind === 'mapmaker' ? { at: talk.at, of: talk.of } : undefined,
          }
        : null,
    };
  }

  public emitSnapshot(): void {
    this.onSnapshot?.(this.getSnapshot());
  }
}
