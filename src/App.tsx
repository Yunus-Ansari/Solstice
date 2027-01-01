import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioEngine } from './audio/audioEngine';
import { SOUNDSCAPE_TRACKS, getTrackById } from './audio/tracks';
import { AccountModal } from './components/AccountModal';
import { AchievementsModal } from './components/AchievementsModal';
import { ControllerSettingsModal } from './components/ControllerSettingsModal';
import { computeAchievements } from './storage/achievements';
import { CosmeticsModal } from './components/CosmeticsModal';
import { DownloadModal } from './components/DownloadModal';
import { UpdateModal, checkForAppUpdate, type AppUpdateInfo } from './components/UpdateModal';
import { GameHUD } from './components/GameHUD';
import { LeaderboardModal } from './components/LeaderboardModal';
import { SettingsModal } from './components/SettingsModal';
import { TwoPlayerSetupModal } from './components/TwoPlayerSetupModal';
import { LevelComplete } from './components/LevelComplete';
import { LevelEditor } from './components/LevelEditor';
import { LevelSelect } from './components/LevelSelect';
import { activePad, padTouched } from './engine/gamepads';
import { AreaMap } from './components/AreaMap';
import { MapScreen } from './components/MapScreen';
import { MobileControls } from './components/MobileControls';
import { PauseOverlay } from './components/PauseOverlay';
import { RotatePrompt } from './components/RotatePrompt';
import { SoundscapeDrawer } from './components/SoundscapeDrawer';
import { StartOverButton } from './components/StartOverButton';
import { TitleScreen } from './components/TitleScreen';
import { FixedTimestepLoop } from './engine/gameLoop';
import { InputManager, type PlayerInputSource } from './engine/input';
import { GameSimulation } from './engine/simulation';
import { useGamepadNav } from './hooks/useGamepadNav';
import {
  loadGamepadConfig,
  saveGamepadConfig,
  type GamepadConfig,
  type GamepadFamily,
} from './storage/gamepadConfig';
import type {
  GameMode,
  GameSnapshot,
  GeneratorDifficulty,
  GeneratorTheme,
  LevelData,
  LevelRecord,
} from './engine/types';
import { CAMPAIGN_LEVELS } from './levels/campaign';
import { generateSmartLevel } from './levels/generator';
import { SOLSTICE_WORLD } from './levels/worldRooms';
import { riverNearness } from './engine/river';
import { humNearness } from './engine/speech';
import { SolsticeRenderer } from './render/renderer';
import {
  fetchCloudSession,
  loginCloudAccount,
  logoutCloudAccount,
  mergeSaves,
  pushCloudSave,
  registerCloudAccount,
  submitLeaderboardEntry,
  type CloudUser,
} from './storage/cloudSync';
import {
  loadActivePetId,
  saveActivePetId,
  type CompanionPet,
} from './storage/cosmetics';
import {
  loadGraphicsPreset,
  saveGraphicsPreset,
  type GraphicsPreset,
} from './storage/graphicsConfig';
import {
  applyFullLocalSave,
  deleteCustomLevel,
  exportFullLocalSave,
  getTotalShardsCollected,
  loadActiveStyleId,
  loadActiveTrackId,
  loadAllRecords,
  loadCustomLevels,
  loadGhostReplay,
  loadMutedPreference,
  loadTouchControlsPreference,
  loadUnlockedTracks,
  loadVolumePreference,
  loadWorldProgress,
  saveActiveStyleId,
  saveActiveTrackId,
  saveCustomLevel,
  saveLevelCompletion,
  saveMutedPreference,
  saveTouchControlsPreference,
  saveVolumePreference,
  saveWorldProgress,
  startWorldOver,
  unlockTrackForever,
} from './storage/storage';
import { isTv } from './storage/tv';

/** The cloud copy: a moment after something changes, but never more often than this */
const SYNC_DELAY = 700;
const SYNC_EVERY = 3 * 60_000;

export default function App() {
  const [mode, setMode] = useState<GameMode>('title');
  const [muted, setMuted] = useState<boolean>(() => loadMutedPreference());
  const [volume, setVolume] = useState<number>(() => loadVolumePreference());
  const [unlockedTracks, setUnlockedTracks] = useState<string[]>(() => loadUnlockedTracks());
  const [activeTrackId, setActiveTrackId] = useState<string>(() => loadActiveTrackId());
  const [activeStyleId, setActiveStyleId] = useState<string>(() => loadActiveStyleId());
  /** What the game was doing when the map was opened; null while it is closed */
  const [mapFrom, setMapFrom] = useState<'playing' | 'paused' | null>(null);
  /** The quick map shows the area the player is in; the whole world is one press further */
  const [mapOf, setMapOf] = useState<'area' | 'world'>('area');
  const [activePetId, setActivePetId] = useState<CompanionPet['id']>(() => loadActivePetId());
  const [touchPref, setTouchPref] = useState<'auto' | 'on' | 'off'>(() =>
    loadTouchControlsPreference()
  );
  const [graphicsPreset, setGraphicsPreset] = useState<GraphicsPreset>(() =>
    loadGraphicsPreset()
  );
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? !isTv() && Boolean(window.matchMedia?.('(pointer: coarse)').matches)
      : false
  );
  const [showSoundscapes, setShowSoundscapes] = useState(false);
  const [showStyles, setShowStyles] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showDownload, setShowDownload] = useState(false);
  const [availableUpdate, setAvailableUpdate] = useState<AppUpdateInfo | null>(null);

  useEffect(() => {
    let active = true;
    void checkForAppUpdate().then((info) => {
      if (active && info) {
        setAvailableUpdate(info);
      }
    });
    return () => {
      active = false;
    };
  }, []);
  const isNativeOrInstalledApp =
    typeof window !== 'undefined' &&
    (Boolean(
      (window as unknown as { solsticeDesktop?: { isDesktop?: boolean } }).solsticeDesktop
        ?.isDesktop
    ) ||
      Boolean(
        (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
          ?.isNativePlatform?.()
      ) ||
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.matchMedia?.('(display-mode: fullscreen)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true);
  const [twoPlayerSetupMode, setTwoPlayerSetupMode] = useState<'coop' | 'versus' | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showControllerSettings, setShowControllerSettings] = useState(false);
  const [isRemappingGamepad, setIsRemappingGamepad] = useState(false);
  const [gamepadConnected, setGamepadConnected] = useState(false);
  /** Who is playing right now: the controller, or fingers and keys. The screen follows */
  const [padInUse, setPadInUse] = useState(false);
  const padInUseRef = useRef(false);
  padInUseRef.current = padInUse;
  const [gamepadFamily, setGamepadFamily] = useState<GamepadFamily>('generic');
  const [gamepadConfig, setGamepadConfig] = useState<GamepadConfig>(() => loadGamepadConfig());
  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'offline'>('idle');
  const syncTimerRef = useRef<number | null>(null);
  const lastSyncRef = useRef(0);
  const cloudUserRef = useRef<CloudUser | null>(null);
  cloudUserRef.current = cloudUser;
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement)
  );
  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerHeight > window.innerWidth && window.innerWidth < 768;
  });
  const [portraitDismissed, setPortraitDismissed] = useState(false);
  const [records, setRecords] = useState<Record<string, LevelRecord>>(() => loadAllRecords());
  const totalShards = getTotalShardsCollected(records);
  const completedLevelsCount = Object.values(records).filter((r) => r.completed).length;
  const [installPromptEvent, setInstallPromptEvent] = useState<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);
  const [customLevels, setCustomLevels] = useState<LevelData[]>(() => loadCustomLevels());
  const [editorDraft, setEditorDraft] = useState<LevelData | null>(null);
  const [snap, setSnap] = useState<GameSnapshot | null>(null);
  const lastGenConfigRef = useRef<{
    difficulty: GeneratorDifficulty;
    theme: GeneratorTheme;
    size: 'compact' | 'scrolling';
  }>({ difficulty: 'balanced', theme: 'mixed', size: 'scrolling' });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<SolsticeRenderer | null>(null);
  const simRef = useRef<GameSimulation | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  const inputRef = useRef<InputManager | null>(null);
  const loopRef = useRef<FixedTimestepLoop | null>(null);

  const getAudio = useCallback(() => {
    if (!audioRef.current) {
      audioRef.current = new AudioEngine(
        loadMutedPreference(),
        loadActiveTrackId(),
        loadVolumePreference()
      );
    }
    return audioRef.current;
  }, []);

  const unlockAudio = useCallback(() => {
    getAudio().unlock();
  }, [getAudio]);

  // Live cross-tab localStorage sync (same origin) + orientation/fullscreen tracking
  useEffect(() => {
    const onStorage = () => {
      setRecords(loadAllRecords());
      setCustomLevels(loadCustomLevels());
      setUnlockedTracks(loadUnlockedTracks());
      setActiveTrackId(loadActiveTrackId());
      setActiveStyleId(loadActiveStyleId());
    };
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    const onResize = () => {
      setIsPortraitMobile(window.innerHeight > window.innerWidth && window.innerWidth < 768);
    };
    window.addEventListener('storage', onStorage);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('resize', onResize);
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(
        e as unknown as {
          prompt: () => Promise<void>;
          userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
        }
      );
    };
    const onAppInstalled = () => setInstallPromptEvent(null);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    try {
      if (!document.fullscreenElement) {
        void document.documentElement
          .requestFullscreen()
          .then(() => {
            const orient = screen.orientation as unknown as {
              lock?: (mode: string) => Promise<void>;
            };
            if (orient?.lock) void orient.lock('landscape').catch(() => {});
          })
          .catch(() => {});
      } else {
        void document.exitFullscreen().catch(() => {});
      }
    } catch {
      // Ignore browsers without Fullscreen API
    }
  }, []);

  const refreshStateFromLocal = useCallback(() => {
    setRecords(loadAllRecords());
    setCustomLevels(loadCustomLevels());
    setUnlockedTracks(loadUnlockedTracks());
    const tId = loadActiveTrackId();
    const sId = loadActiveStyleId();
    setActiveTrackId(tId);
    setActiveStyleId(sId);
    if (simRef.current) {
      simRef.current.activeStyleId = sId;
      simRef.current.setAudioState(tId, loadUnlockedTracks());
      const world = loadWorldProgress();
      if (world) simRef.current.takeInProgress(world);
    }
  }, []);

  const syncToCloudNow = useCallback(async () => {
    setSyncStatus('syncing');
    lastSyncRef.current = Date.now();
    const res = await pushCloudSave(exportFullLocalSave());
    setSyncStatus(res.ok ? 'synced' : 'offline');
  }, []);

  // Progress is always saved on the device at once. The cloud copy follows, for players who are
  // signed in, at most once every few minutes: each one is a call on the free plan
  const scheduleCloudSync = useCallback(() => {
    if (!cloudUserRef.current || syncTimerRef.current !== null) return;
    const wait = Math.max(SYNC_DELAY, lastSyncRef.current + SYNC_EVERY - Date.now());
    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null;
      void syncToCloudNow();
    }, wait);
  }, [syncToCloudNow]);

  /** Sends what is still waiting, when the player leaves the game or goes back to the menu */
  const flushCloudSync = useCallback(() => {
    if (syncTimerRef.current === null) return;
    window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = null;
    if (cloudUserRef.current) void syncToCloudNow();
  }, [syncToCloudNow]);

  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && flushCloudSync();
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [flushCloudSync]);

  // Restore cloud session on boot (non-blocking, offline-safe)
  useEffect(() => {
    let active = true;
    void fetchCloudSession().then(({ user, save }) => {
      if (!active || !user) return;
      setCloudUser(user);
      if (save) {
        const merged = mergeSaves(exportFullLocalSave(), save);
        applyFullLocalSave(merged);
        refreshStateFromLocal();
      }
      setSyncStatus('synced');
    });
    return () => {
      active = false;
    };
  }, [refreshStateFromLocal]);

  const handleRegister = useCallback(
    async (username: string, email: string, password: string): Promise<string | null> => {
      const res = await registerCloudAccount(username, email, password, exportFullLocalSave());
      if (res.error || !res.user) return res.error ?? 'Could not create account.';
      setCloudUser(res.user);
      setSyncStatus('synced');
      return null;
    },
    []
  );

  const handleLogin = useCallback(
    async (identifier: string, password: string): Promise<string | null> => {
      const res = await loginCloudAccount(identifier, password);
      if (res.error || !res.user) return res.error ?? 'Invalid credentials.';
      const merged = mergeSaves(exportFullLocalSave(), res.save ?? null);
      applyFullLocalSave(merged);
      refreshStateFromLocal();
      setCloudUser(res.user);
      // Push merged union back so cloud has the newest combined progress
      const pushRes = await pushCloudSave(merged);
      setSyncStatus(pushRes.ok ? 'synced' : 'offline');
      return null;
    },
    [refreshStateFromLocal]
  );

  const handleLogout = useCallback(async () => {
    await logoutCloudAccount();
    setCloudUser(null);
    setSyncStatus('idle');
  }, []);

  const handleSelectStyle = useCallback((styleId: string) => {
    setActiveStyleId(styleId);
    saveActiveStyleId(styleId);
    if (simRef.current) {
      simRef.current.activeStyleId = styleId;
      simRef.current.emitSnapshot();
    }
    scheduleCloudSync();
  }, [scheduleCloudSync]);

  const handleSelectPet = useCallback((petId: CompanionPet['id']) => {
    setActivePetId(petId);
    saveActivePetId(petId);
    if (simRef.current) {
      simRef.current.activePetId = petId;
      simRef.current.emitSnapshot();
    }
  }, []);

  const handleTouchPref = useCallback((next: 'auto' | 'on' | 'off') => {
    saveTouchControlsPreference(next);
    setTouchPref(next);
  }, []);

  const handleGraphicsPreset = useCallback((next: GraphicsPreset) => {
    saveGraphicsPreset(next);
    rendererRef.current?.setGraphicsPreset(next);
    setGraphicsPreset(next);
  }, []);

  // Detect touch interaction lazily in case a hybrid laptop/tablet uses touch later
  useEffect(() => {
    const onFirstTouch = () => setIsTouchDevice(true);
    window.addEventListener('touchstart', onFirstTouch, { once: true, passive: true });
    return () => window.removeEventListener('touchstart', onFirstTouch);
  }, []);

  const handleSelectTrack = useCallback(
    (trackId: string) => {
      const audio = getAudio();
      audio.unlock();
      audio.setTrack(trackId);
      saveActiveTrackId(trackId);
      setActiveTrackId(trackId);
      simRef.current?.setAudioState(trackId, loadUnlockedTracks());
    },
    [getAudio]
  );

  const cycleTrack = useCallback(
    (dir: 1 | -1) => {
      const unlocked = loadUnlockedTracks();
      if (unlocked.length <= 1) return;
      const curIdx = Math.max(0, unlocked.indexOf(getAudio().getTrackId()));
      const nextId = unlocked[(curIdx + dir + unlocked.length) % unlocked.length];
      handleSelectTrack(nextId);
    },
    [getAudio, handleSelectTrack]
  );

  const handleChangeVolume = useCallback(
    (nextVol: number) => {
      const clamped = Math.max(0, Math.min(1, nextVol));
      const audio = getAudio();
      audio.unlock();
      audio.setVolume(clamped);
      saveVolumePreference(clamped);
      setVolume(clamped);
      if (clamped > 0 && muted) {
        saveMutedPreference(false);
        setMuted(false);
      }
      if (simRef.current) {
        simRef.current.volume = clamped;
        if (clamped > 0) simRef.current.muted = false;
        simRef.current.emitSnapshot();
      }
    },
    [getAudio, muted]
  );

  const toggleMute = useCallback(() => {
    const audio = getAudio();
    audio.unlock();
    const next = audio.toggleMute();
    saveMutedPreference(next);
    setMuted(next);
    if (simRef.current) {
      simRef.current.muted = next;
      simRef.current.emitSnapshot();
    }
  }, [getAudio]);

  // Global quick audio shortcuts (M mute, [ / ] cycle unlocked relaxing tracks)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'KeyM') {
        toggleMute();
      } else if (e.code === 'BracketRight') {
        cycleTrack(1);
      } else if (e.code === 'BracketLeft') {
        cycleTrack(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleMute, cycleTrack]);

  // Mount Canvas simulation engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const audio = getAudio();
    const renderer = new SolsticeRenderer(canvas);
    rendererRef.current = renderer;
    renderer.setGraphicsPreset(loadGraphicsPreset());

    const sim = new GameSimulation(CAMPAIGN_LEVELS[0], {
      initialMode: 'title',
      soundHooks: {
        onJump: () => {
          audio.playJump();
          inputRef.current?.rumble(0.12, 0.04, 35);
        },
        onWallJump: () => {
          audio.playWallJump();
          inputRef.current?.rumble(0.18, 0.08, 45);
        },
        onDash: () => {
          audio.playDash();
          inputRef.current?.rumble(0.42, 0.24, 70);
        },
        onLand: (impact) => audio.playLand(impact),
        onBounce: () => {
          audio.playBounce();
          inputRef.current?.rumble(0.35, 0.22, 65);
        },
        onCrumble: () => audio.playCrumble(),
        onRuins: (what) => {
          audio.playRuins(what);
          if (what === 'stand') inputRef.current?.rumble(0.3, 0.16, 90);
        },
        onStatue: (what, near) => {
          audio.playStatue(what, near);
          if (what !== 'step' && near > 0.5) inputRef.current?.rumble(0.25, 0.14, 80);
        },
        onSmash: (material) => {
          audio.playSmash(material);
          inputRef.current?.rumble(0.2, 0.3, 60);
        },
        onRing: (kind, pitch, force) => audio.playRing(kind, pitch, force),
        onOrbRefill: () => {
          audio.playOrbRefill();
          inputRef.current?.rumble(0.18, 0.06, 40);
        },
        onPhaseDodge: () => audio.playPhaseDodge(),
        onHeart: (hearts) => audio.playShard(hearts),
        onCheckpoint: () => {
          audio.playCheckpoint();
          inputRef.current?.rumble(0.22, 0.14, 75);
        },
        onBossStart: () => {
          audio.setTrack('boss-battle');
          inputRef.current?.rumble(0.75, 0.5, 420);
        },
        onBossDefeated: () => {
          audio.setTrack(loadActiveTrackId());
          inputRef.current?.rumble(0.55, 0.3, 280);
        },
        onSplash: () => audio.playSplash(),
        onTurretFire: () => audio.playTurretFire(),
        onEnvironment: (inWater, flow) => audio.setEnvironment(inWater, flow),
        onShift: (to) => {
          audio.playShift(to);
          inputRef.current?.rumble(0.2, 0.1, 45);
        },
        onShiftDenied: () => {
          audio.playShiftDenied();
          inputRef.current?.rumble(0.4, 0.3, 90);
        },
        onShard: (collected) => {
          audio.playShard(collected);
          inputRef.current?.rumble(0.16, 0.08, 40);
        },
        onRelic: (relicTrackId) => {
          const track = getTrackById(relicTrackId);
          const { unlocked, isNew } = unlockTrackForever(relicTrackId);
          setUnlockedTracks(unlocked);
          setActiveTrackId(relicTrackId);
          saveActiveTrackId(relicTrackId);
          audio.unlock();
          audio.playRelicUnlock();
          audio.setTrack(relicTrackId);
          return {
            trackName: track.name,
            mood: track.mood,
            accent: track.accent,
            unlockedTracks: unlocked,
            isNew,
          };
        },
        onDeath: () => {
          audio.playDeath();
          inputRef.current?.rumble(0.75, 0.55, 160);
        },
        onHurt: () => {
          audio.playDeath();
          inputRef.current?.rumble(0.5, 0.35, 110);
        },
        onComplete: () => {
          audio.playComplete();
          inputRef.current?.rumble(0.35, 0.2, 120);
        },
        onSetReality: (r) => audio.setReality(r),
      },
      onSnapshot: (s) => {
        setSnap(s);
        setMode(s.mode);
      },
      onWorldChange: (progress) => {
        saveWorldProgress(progress);
        scheduleCloudSync();
      },
      onLevelComplete: (info) => {
        if (info.level.id === 'sandbox-1') {
          return {
            record: {
              bestTimeMs: info.timeMs,
              lowestDeaths: info.deaths,
              maxShardsCollected: info.shardsCollected,
              totalShards: info.totalShards,
              completed: true,
              flawless: info.deaths === 0,
              medal: 'bronze',
            },
            isNewBestTime: true,
            isNewLowestDeaths: true,
            medal: 'bronze',
          };
        }
        const res = saveLevelCompletion(
          info.level.id,
          info.timeMs,
          info.deaths,
          info.shardsCollected,
          info.totalShards,
          info.level.parTimeMs,
          info.ghostFrames
        );
        setRecords(loadAllRecords());
        // Times made by two players together don't belong on the board of single runs
        if (cloudUserRef.current && sim.twoPlayerMode === 'off' && !info.level.isCustom && !info.level.isRandom) {
          void submitLeaderboardEntry(
            info.level.id,
            info.timeMs,
            info.deaths,
            info.shardsCollected
          );
        }
        scheduleCloudSync();
        return res;
      },
    });
    sim.muted = audio.isMuted();
    sim.volume = audio.getVolume();
    sim.activeTrackId = loadActiveTrackId();
    sim.activeStyleId = loadActiveStyleId();
    sim.activePetId = loadActivePetId();
    sim.unlockedTracks = loadUnlockedTracks();
    simRef.current = sim;

    const input = new InputManager(() => audio.unlock(), {
      gamepadConfig: loadGamepadConfig(),
      onGamepadChange: (connected, family) => {
        setGamepadConnected(connected);
        setPadInUse(connected);
        setGamepadFamily(family);
        if (connected) {
          input.clearTouchInput();
        }
      },
    });
    input.attach();
    inputRef.current = input;

    const loop = new FixedTimestepLoop(
      (dt) => {
        const activeGameplay = sim.mode === 'playing' || sim.mode === 'testplay';
        input.setEnabled(activeGameplay);
        const state = input.consumeTick();
        const state2 =
          sim.twoPlayerMode !== 'off' ? input.consumeTickP2() : undefined;
        sim.gamepadConnected = padInUseRef.current;
        if (input.takeMapPress()) mapButtonRef.current();
        sim.step(state, dt, state2);
      },
      (_alpha, fps) => {
        sim.fps = fps;
        // A river is only heard while it runs: frozen it is silent
        audio.setRiver(
          sim.mode === 'playing' && sim.realityRef.value === 'solar'
            ? riverNearness(sim.level, sim.player.x, sim.player.y)
            : 0
        );
        audio.setHum(
          sim.world && sim.mode === 'playing' && !sim.muted ? humNearness(sim.world.def, sim.level, sim.player.x, sim.player.y) : 0,
          sim.makerTalk?.speaking
        );
        if (
          sim.mode === 'playing' ||
          sim.mode === 'testplay' ||
          sim.mode === 'paused' ||
          sim.mode === 'complete'
        ) {
          renderer.render(sim);
        }
      }
    );
    loop.start();
    loopRef.current = loop;

    const onResize = () => renderer.resize();
    window.addEventListener('resize', onResize);

    return () => {
      loop.stop();
      input.detach();
      window.removeEventListener('resize', onResize);
      audio.close();
      if (audioRef.current === audio) audioRef.current = null;
    };
  }, [getAudio, scheduleCloudSync]);

  const startLevel = useCallback(
    (level: LevelData, campaignIndex: number, fromEditor = false) => {
      unlockAudio();
      inputRef.current?.clearTouchInput();
      if (!level.isCustom && !level.isRandom && campaignIndex >= 0) {
        try {
          localStorage.setItem('solstice_last_level_v1', level.id);
        } catch {
          // Ignore storage errors
        }
      }
      const sim = simRef.current;
      if (!sim) return;
      const latestRecords = loadAllRecords();
      const latestUnlocked = loadUnlockedTracks();
      const latestActive = loadActiveTrackId();
      const ghost = level.isRandom ? [] : loadGhostReplay(level);
      sim.loadLevel(level, {
        mode: fromEditor ? 'testplay' : 'playing',
        levelIndex: campaignIndex >= 0 ? campaignIndex : 0,
        totalCampaignLevels: CAMPAIGN_LEVELS.length,
        fromEditor,
        record: latestRecords[level.id] ?? null,
        ghost,
        unlockedTracks: latestUnlocked,
        activeTrackId: latestActive,
      });
      loopRef.current?.resetAccumulator();
    },
    [unlockAudio]
  );

  const pickNextLockedTrackId = useCallback((): string | undefined => {
    const owned = new Set(loadUnlockedTracks());
    const locked = SOUNDSCAPE_TRACKS.filter((t) => !owned.has(t.id));
    if (locked.length === 0) return undefined;
    return locked[Math.floor(Math.random() * locked.length)].id;
  }, []);

  const handleGenerateRandom = useCallback(
    (opts?: {
      difficulty?: GeneratorDifficulty;
      theme?: GeneratorTheme;
      seed?: string;
      size?: 'compact' | 'scrolling';
    }) => {
      const difficulty = opts?.difficulty ?? lastGenConfigRef.current.difficulty;
      const theme = opts?.theme ?? lastGenConfigRef.current.theme;
      const size = opts?.size ?? lastGenConfigRef.current.size;
      lastGenConfigRef.current = { difficulty, theme, size };
      const bonusRelic = pickNextLockedTrackId();
      const lvl = generateSmartLevel({
        difficulty,
        theme,
        size,
        seed: opts?.seed,
        audioRelicId: bonusRelic,
      });
      startLevel(lvl, -1, false);
    },
    [pickNextLockedTrackId, startLevel]
  );

  // Support shareable ?seed=XXXXXX links (100% client-side, 0 DB bytes)
  const seedAutoLaunchedRef = useRef(false);
  useEffect(() => {
    if (seedAutoLaunchedRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const seed = params.get('seed')?.trim();
    if (seed && seed.length >= 3 && seed.length <= 16) {
      seedAutoLaunchedRef.current = true;
      handleGenerateRandom({ seed: seed.toUpperCase(), size: 'scrolling' });
    }
  }, [handleGenerateRandom]);

  const handlePlay = useCallback(() => {
    inputRef.current?.setTwoPlayerSources('any', 'arrows');
    if (simRef.current) simRef.current.twoPlayerMode = 'off';
    // Resume from the last campaign level the player played!
    let targetIdx = 0;
    try {
      const savedId = localStorage.getItem('solstice_last_level_v1');
      if (savedId) {
        const found = CAMPAIGN_LEVELS.findIndex((l) => l.id === savedId);
        if (found >= 0) targetIdx = found;
      }
    } catch {
      // Ignore storage errors
    }
    startLevel(CAMPAIGN_LEVELS[targetIdx], targetIdx, false);
  }, [startLevel]);

  const handleExplore = useCallback(() => {
    unlockAudio();
    inputRef.current?.clearTouchInput();
    inputRef.current?.setTwoPlayerSources('any', 'arrows');
    simRef.current?.startWorld(SOLSTICE_WORLD, loadWorldProgress());
    loopRef.current?.resetAccumulator();
  }, [unlockAudio]);

  const handleStartWorldOver = useCallback(() => {
    startWorldOver();
    handleExplore();
  }, [handleExplore]);

  const handlePlay2P = useCallback((p2Mode: 'coop' | 'versus') => {
    setTwoPlayerSetupMode(p2Mode);
  }, []);

  const handleStart2P = useCallback(
    (p1Source: PlayerInputSource, p2Source: PlayerInputSource, p2Mode: 'coop' | 'versus') => {
      setTwoPlayerSetupMode(null);
      inputRef.current?.setTwoPlayerSources(p1Source, p2Source);
      if (simRef.current) simRef.current.twoPlayerMode = p2Mode;
      startLevel(CAMPAIGN_LEVELS[0], 0, false);
    },
    [startLevel]
  );

  const handleOpenLevels = useCallback(() => {
    unlockAudio();
    const sim = simRef.current;
    if (sim) {
      sim.mode = 'select';
      sim.emitSnapshot();
    }
    setRecords(loadAllRecords());
    setCustomLevels(loadCustomLevels());
    setUnlockedTracks(loadUnlockedTracks());
    setMode('select');
  }, [unlockAudio]);

  const handleOpenEditor = useCallback(
    (level: LevelData | null = null) => {
      unlockAudio();
      setEditorDraft(level);
      const sim = simRef.current;
      if (sim) {
        sim.mode = 'editor';
        sim.emitSnapshot();
      }
      setMode('editor');
    },
    [unlockAudio]
  );

  const handleReturnToEditor = useCallback(() => {
    const sim = simRef.current;
    if (sim) {
      sim.mode = 'editor';
      sim.emitSnapshot();
    }
    setMode('editor');
  }, []);

  const handleMainMenu = useCallback(() => {
    flushCloudSync();
    const sim = simRef.current;
    if (sim) {
      sim.mode = 'title';
      sim.emitSnapshot();
    }
    setMode('title');
  }, [flushCloudSync]);

  const handleResume = useCallback(() => {
    simRef.current?.resume();
    loopRef.current?.resetAccumulator();
  }, []);

  const handleRestart = useCallback(() => {
    inputRef.current?.clearTouchInput();
    simRef.current?.restartLevel();
    loopRef.current?.resetAccumulator();
  }, []);

  const handlePause = useCallback(() => {
    inputRef.current?.clearTouchInput();
    simRef.current?.pause();
  }, []);

  // The map exists only in Explore. The game waits while it is open
  const openMap = useCallback((of: 'area' | 'world') => {
    const sim = simRef.current;
    if (!sim?.world || (sim.mode !== 'playing' && sim.mode !== 'paused')) return;
    // Without a map the game goes on, and only a hint is shown
    if (!sim.askForMap(of)) return;
    inputRef.current?.clearTouchInput();
    setMapOf(of);
    setMapFrom(sim.mode);
    sim.pause();
  }, []);
  const handleOpenMap = useCallback(() => openMap('area'), [openMap]);
  const handleOpenWorldMap = useCallback(() => openMap('world'), [openMap]);

  const mapButtonRef = useRef(() => {});
  mapButtonRef.current = () => (simRef.current?.world ? handleOpenMap() : handleRestart());

  // Touching the screen brings the touch buttons back, using the controller puts them away
  useEffect(() => {
    if (!gamepadConnected) return;
    const timer = window.setInterval(() => {
      const pad = activePad();
      if (!padInUseRef.current && pad && padTouched(pad)) {
        inputRef.current?.clearTouchInput();
        setPadInUse(true);
      }
    }, 80);
    const onTouch = (e: PointerEvent) => e.pointerType === 'touch' && setPadInUse(false);
    // Android also reports controller buttons as keys, so there only a touch counts
    const onKey = () => !/Android/i.test(navigator.userAgent) && setPadInUse(false);
    window.addEventListener('pointerdown', onTouch, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pointerdown', onTouch, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [gamepadConnected]);

  const handleCloseMap = useCallback(() => {
    setMapFrom(null);
    if (mapFrom === 'playing') handleResume();
  }, [mapFrom, handleResume]);

  const handleNextLevel = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    const nextIdx = sim.levelIndex + 1;
    if (nextIdx < CAMPAIGN_LEVELS.length) {
      startLevel(CAMPAIGN_LEVELS[nextIdx], nextIdx, false);
    } else {
      handleOpenLevels();
    }
  }, [startLevel, handleOpenLevels]);

  const handleSaveCustomLevel = useCallback((level: LevelData) => {
    const updated = saveCustomLevel(level);
    setCustomLevels(updated);
    setEditorDraft(level);
    scheduleCloudSync();
  }, [scheduleCloudSync]);

  const handleDeleteCustomLevel = useCallback((levelId: string) => {
    const updated = deleteCustomLevel(levelId);
    setCustomLevels(updated);
    scheduleCloudSync();
  }, [scheduleCloudSync]);

  const handleChangeGamepadConfig = useCallback((next: GamepadConfig) => {
    setGamepadConfig(next);
    saveGamepadConfig(next);
    inputRef.current?.setGamepadConfig(next);
  }, []);

  const anyModalOpen =
    showSoundscapes ||
    showStyles ||
    showAccount ||
    showLeaderboard ||
    showAchievements ||
    showDownload ||
    availableUpdate !== null ||
    twoPlayerSetupMode !== null ||
    mapFrom !== null ||
    showSettings ||
    showControllerSettings;

  // Tab opens the map, also from the pause menu (Shift+Tab still walks through its buttons).
  // The game doesn't listen to keys while it is paused, so leaving the pause menu is done here too.
  const menuKeyRef = useRef<(e: KeyboardEvent) => boolean>(() => false);
  menuKeyRef.current = (e) => {
    const sim = simRef.current;
    if (!sim || e.repeat || anyModalOpen) return false;
    if (e.code === 'Tab' && !e.shiftKey && sim.world && (sim.mode === 'playing' || sim.mode === 'paused')) {
      handleOpenMap();
      return true;
    }
    if ((e.code === 'Escape' || e.code === 'KeyP') && sim.mode === 'paused') {
      handleResume();
      return true;
    }
    return false;
  };
  useEffect(() => {
    // First in line, so that Esc closes a window above the pause menu without also closing the menu
    const onKeyDown = (e: KeyboardEvent) => {
      if (!menuKeyRef.current(e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  const isInActiveGameplay =
    (mode === 'playing' || mode === 'testplay') && !anyModalOpen;

  /** One step back; false when there is nowhere to go */
  const goBack = (): boolean => {
    if (availableUpdate) {
      setAvailableUpdate(null);
    } else if (showControllerSettings) {
      setShowControllerSettings(false);
    } else if (showSettings) {
      setShowSettings(false);
    } else if (showDownload) {
      setShowDownload(false);
    } else if (showAchievements) {
      setShowAchievements(false);
    } else if (showLeaderboard) {
      setShowLeaderboard(false);
    } else if (showAccount) {
      setShowAccount(false);
    } else if (showStyles) {
      setShowStyles(false);
    } else if (showSoundscapes) {
      setShowSoundscapes(false);
    } else if (twoPlayerSetupMode) {
      setTwoPlayerSetupMode(null);
    } else if (mapFrom) {
      handleCloseMap();
    } else if (mode === 'paused') {
      handleResume();
    } else if (mode === 'select' || mode === 'editor') {
      handleMainMenu();
    } else {
      return false;
    }
    return true;
  };

  // The Back button or gesture of an Android phone or TV (MainActivity asks here first)
  const systemBackRef = useRef<() => boolean>(() => false);
  systemBackRef.current = () => {
    if (goBack()) return true;
    if (mode === 'title') return false;
    if (mode === 'complete') handleMainMenu();
    else handlePause();
    return true;
  };
  useEffect(() => {
    const w = window as unknown as { solsticeBack?: () => boolean };
    w.solsticeBack = () => systemBackRef.current();
    return () => {
      delete w.solsticeBack;
    };
  }, []);

  useGamepadNav({
    enabled: !isInActiveGameplay && !isRemappingGamepad,
    mapping: gamepadConfig.mapping,
    onBack: goBack,
    onMap: () => {
      if (mapFrom) handleCloseMap();
    },
    onStart: () => {
      if (mapFrom) {
        handleCloseMap();
      } else if (mode === 'paused' && !anyModalOpen) {
        handleResume();
      }
    },
  });

  const showTouchControls =
    touchPref === 'on' || (touchPref === 'auto' && isTouchDevice && !padInUse);
  // Held upright, hearts and menu buttons live in the deck, so it stays while a controller plays
  const showDeck = showTouchControls || (isPortraitMobile && isTouchDevice);
  // Vertical mode has a text box in the control deck, so the picture stays clear
  if (rendererRef.current) {
    rendererRef.current.speechOutsidePicture = isPortraitMobile && showDeck;
  }

  const inCanvasMode =
    mode === 'playing' || mode === 'testplay' || mode === 'paused' || mode === 'complete';

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#070914] text-[#FFF3D6]">
      {/* Persistent game canvas — shifts cleanly to top screen in portrait mobile handheld mode! */}
      <div
        className={`absolute inset-0 flex bg-[#070914] transition-opacity ${
          isPortraitMobile && (mode === 'playing' || mode === 'testplay' || mode === 'paused' || mode === 'complete')
            ? 'items-start justify-center pt-0'
            : 'items-center justify-center'
        } ${
          inCanvasMode ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          className={
            isPortraitMobile && inCanvasMode
              ? 'relative flex h-[44dvh] w-screen flex-col justify-end overflow-hidden bg-gradient-to-b from-[#090C1A] via-[#0D1226] to-[#13182B]'
              : isTouchDevice && !isPortraitMobile
              ? 'relative h-[100dvh] w-screen overflow-hidden'
              : 'relative aspect-[16/9] max-h-[100dvh] w-full max-w-[calc(100dvh*16/9)] shadow-[0_0_80px_rgba(0,0,0,0.85)]'
          }
        >
          {/* Sleek top bezel status header filling the upper portrait band cleanly (zero brown gap!) */}
          {snap && isPortraitMobile && inCanvasMode && (
            <div className="flex flex-1 flex-col justify-end gap-1.5 px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      snap.reality === 'solar'
                        ? 'bg-[#FFD166] shadow-[0_0_10px_#FFD166]'
                        : 'bg-[#38F2E6] shadow-[0_0_10px_#38F2E6]'
                    }`}
                  />
                  <span className="font-display text-xs font-bold uppercase tracking-[0.18em] text-[#FFF7DF]">
                    SOLSTICE
                  </span>
                  <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 font-mono-tech text-[9px] uppercase text-[#FFF3D6]/75">
                    {snap.reality}
                  </span>
                </div>
                <span className="font-mono-tech text-[10px] text-[#38F2E6]">
                  {snap.world
                    ? `Rooms ${snap.world.roomsVisited} / ${snap.world.roomsTotal}`
                    : `${snap.levelIndex + 1} / ${CAMPAIGN_LEVELS.length}`}
                </span>
              </div>
              {snap.isScrolling && !snap.world && (
                <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FFD166] to-[#38F2E6] transition-all duration-100"
                    style={{ width: `${Math.round(snap.progressPct)}%` }}
                  />
                </div>
              )}
            </div>
          )}

          <canvas
            ref={canvasRef}
            className={
              isPortraitMobile && inCanvasMode
                ? 'block aspect-[16/9] w-full h-auto border-y border-white/10'
                : isTouchDevice && !isPortraitMobile
                ? 'block h-full w-full object-cover'
                : 'block h-full w-full'
            }
          />

          {snap && (mode === 'paused' || mode === 'complete') && isPortraitMobile && (
            <div className="pointer-events-none absolute inset-0 bg-[#070914]/45" />
          )}

          {snap && (mode === 'playing' || mode === 'testplay') && !isPortraitMobile && (
            <GameHUD
              snap={snap}
              isFullscreen={isFullscreen}
              isTouchDevice={isTouchDevice}
              gamepadConnected={padInUse}
              gamepadFamily={gamepadFamily}
              gamepadConfig={gamepadConfig}
              onRestart={handleRestart}
              onPause={handlePause}
              onToggleMute={toggleMute}
              onToggleFullscreen={handleToggleFullscreen}
              onOpenSoundscapes={() => setShowSoundscapes(true)}
              onOpenMap={snap.world ? handleOpenMap : undefined}
              onReturnToEditor={snap.fromEditor ? handleReturnToEditor : undefined}
            />
          )}

          {snap && mode === 'paused' && !mapFrom && !isPortraitMobile && (
            <PauseOverlay
              levelName={snap.levelName}
              muted={muted}
              fromEditor={snap.fromEditor}
              randomSeed={snap.isRandom ? snap.randomSeed : undefined}
              onResume={handleResume}
              onRestart={handleRestart}
              onNewRandomLevel={snap.isRandom ? () => handleGenerateRandom() : undefined}
              onCopySeedLink={
                snap.isRandom && snap.randomSeed
                  ? () => {
                      const shareUrl = `https://solstice-three-chi.vercel.app/?seed=${encodeURIComponent(
                        snap.randomSeed!
                      )}`;
                      void navigator.clipboard?.writeText(shareUrl).catch(() => {});
                    }
                  : undefined
              }
              onOpenMap={snap.world && simRef.current?.world?.progress.maps.length ? handleOpenWorldMap : undefined}
              onStartOver={snap.world ? handleStartWorldOver : undefined}
              onLevelSelect={handleOpenLevels}
              onReturnToEditor={handleReturnToEditor}
              onOpenSoundscapes={() => setShowSoundscapes(true)}
              onOpenStyles={() => setShowStyles(true)}
              onOpenSettings={() => setShowSettings(true)}
              onMainMenu={handleMainMenu}
              onToggleMute={toggleMute}
            />
          )}

          {snap && mode === 'complete' && !isPortraitMobile && (
            <LevelComplete
              snap={snap}
              onNextLevel={handleNextLevel}
              onNextRandom={() => handleGenerateRandom()}
              onReplay={handleRestart}
              onLevelSelect={handleOpenLevels}
              onReturnToEditor={handleReturnToEditor}
            />
          )}
        </div>
      </div>

      {/* Nintendo DS / 3DS-style Bottom Deck Pause Menu (portrait mobile only — desktop & landscape untouched!) */}
      {snap && mode === 'paused' && isPortraitMobile && (
        <div
          className="fixed inset-x-0 bottom-0 z-30 flex h-[56dvh] flex-col justify-between border-t border-white/12 bg-gradient-to-b from-[#13182B] via-[#0E1222] to-[#080B16] p-5 shadow-[0_-18px_48px_rgba(0,0,0,0.65)]"
          style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <span className="font-display text-sm font-bold uppercase tracking-[0.14em] text-[#FFF7DF]">
              Paused · {snap.levelName}
            </span>
            <span className="font-mono-tech text-[10px] uppercase text-[#38F2E6]">Pocket</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 my-auto">
            <button
              onClick={handleResume}
              className="col-span-2 rounded-xl bg-gradient-to-r from-[#FFD166] to-[#E6A94B] py-3 text-sm font-bold uppercase tracking-wider text-[#1D1214]"
            >
              Resume
            </button>
            {snap.world && (
              <button
                onClick={handleOpenWorldMap}
                className="col-span-2 rounded-xl border border-[#FFD166]/45 bg-[#FFD166]/10 py-2.5 text-xs font-semibold text-[#FFE8A3]"
              >
                Map
              </button>
            )}
            <button
              onClick={handleRestart}
              className="rounded-xl border border-white/15 bg-white/6 py-2.5 text-xs font-semibold text-[#FFF3D6]"
            >
              {snap.world ? 'Rest point' : 'Restart'}
            </button>
            <button
              onClick={handleOpenLevels}
              className="rounded-xl border border-white/15 bg-white/6 py-2.5 text-xs font-semibold text-[#FFF3D6]"
            >
              Trials
            </button>
            {snap.world && (
              <StartOverButton
                onConfirm={handleStartWorldOver}
                className="col-span-2 rounded-xl border border-white/12 bg-white/5 py-2.5 text-xs font-medium text-[#FFF3D6]/85"
              />
            )}
            <button
              onClick={() => setShowSoundscapes(true)}
              className="rounded-xl border border-[#C4B5FD]/35 bg-[#C4B5FD]/10 py-2.5 text-xs font-semibold text-[#DDD6FE]"
            >
              Audio
            </button>
            <button
              onClick={() => setShowStyles(true)}
              className="rounded-xl border border-[#FFD166]/35 bg-[#FFD166]/10 py-2.5 text-xs font-semibold text-[#FFE8A3]"
            >
              Styles
            </button>
            <button
              onClick={() => setShowSettings(true)}
              className="col-span-2 rounded-xl border border-white/15 bg-white/6 py-2.5 text-xs font-semibold text-[#FFF3D6]"
            >
              Settings
            </button>
            <button
              onClick={toggleMute}
              className="rounded-xl border border-white/12 bg-white/5 py-2.5 text-xs font-medium text-[#FFF3D6]/85"
            >
              {muted ? 'Unmute' : 'Mute'}
            </button>
            <button
              onClick={handleMainMenu}
              className="rounded-xl border border-white/12 bg-white/5 py-2.5 text-xs font-medium text-[#FFF3D6]/85"
            >
              Main Menu
            </button>
          </div>
        </div>
      )}

      {/* Nintendo DS / 3DS-style Bottom Deck Level Complete (portrait mobile only — desktop & landscape untouched!) */}
      {snap && mode === 'complete' && isPortraitMobile && (
        <div
          className="fixed inset-x-0 bottom-0 z-30 flex h-[56dvh] flex-col justify-between border-t border-white/12 bg-gradient-to-b from-[#13182B] via-[#0E1222] to-[#080B16] p-5 shadow-[0_-18px_48px_rgba(0,0,0,0.65)]"
          style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
        >
          <div className="text-center">
            <div className="text-[10px] font-mono-tech font-bold uppercase tracking-[0.22em] text-[#38F2E6]">
              Reality Harmonized
            </div>
            <h2 className="mt-1 font-display text-xl font-bold tracking-[0.12em] text-[#FFF7DF]">
              {snap.levelName}
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl border border-white/10 bg-[#070A16] py-2.5">
              <div className="font-mono-tech text-sm font-bold text-[#FFD166]">
                {(snap.timerMs / 1000).toFixed(2)}s
              </div>
              <div className="text-[9px] uppercase text-[#FFF3D6]/50">Time</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#070A16] py-2.5">
              <div className="font-mono-tech text-sm font-bold text-rose-200">{snap.deaths}</div>
              <div className="text-[9px] uppercase text-[#FFF3D6]/50">Deaths</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#070A16] py-2.5">
              <div className="font-mono-tech text-sm font-bold text-[#38F2E6]">
                {snap.shardsCollected}/{snap.totalShards}
              </div>
              <div className="text-[9px] uppercase text-[#FFF3D6]/50">Shards</div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              onClick={handleNextLevel}
              className="w-full rounded-xl bg-gradient-to-r from-[#FFD166] to-[#E6A94B] py-3 text-xs font-extrabold uppercase tracking-[0.16em] text-[#1D1214]"
            >
              Next Level →
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleRestart}
                className="rounded-xl border border-white/15 bg-white/6 py-2.5 text-xs font-semibold text-[#FFF3D6]"
              >
                Replay
              </button>
              <button
                onClick={handleOpenLevels}
                className="rounded-xl border border-white/15 bg-white/6 py-2.5 text-xs font-semibold text-[#FFF3D6]"
              >
                Levels
              </button>
            </div>
          </div>
        </div>
      )}

      {mode === 'title' && (
        <div className="relative z-20 h-full w-full">
          <TitleScreen
            muted={muted}
            hasCustomLevels={customLevels.length > 0}
            unlockedTrackCount={unlockedTracks.length}
            totalShards={totalShards}
            isFullscreen={isFullscreen}
            username={cloudUser?.username ?? null}
            gamepadConnected={gamepadConnected}
            gamepadFamily={gamepadFamily}
            gamepadConfig={gamepadConfig}
            onOpenDownload={isNativeOrInstalledApp ? undefined : () => setShowDownload(true)}
            onOpenSettings={() => setShowSettings(true)}
            onOpenController={() => setShowControllerSettings(true)}
            onExplore={handleExplore}
            onPlay={handlePlay}
            onPlay2P={handlePlay2P}
            onPlayRandom={() => handleGenerateRandom()}
            onOpenLevels={handleOpenLevels}
            onOpenEditor={() => handleOpenEditor(null)}
            onOpenSoundscapes={() => setShowSoundscapes(true)}
            onOpenStyles={() => setShowStyles(true)}
            onOpenLeaderboard={() => setShowLeaderboard(true)}
            onOpenAchievements={() => setShowAchievements(true)}
            onOpenAccount={() => setShowAccount(true)}
            onToggleFullscreen={handleToggleFullscreen}
            onToggleMute={toggleMute}
            styleId={activeStyleId}
            petId={activePetId}
          />
        </div>
      )}

      {mode === 'select' && (
        <div className="relative z-20 h-full w-full">
          <LevelSelect
            campaignLevels={CAMPAIGN_LEVELS}
            customLevels={customLevels}
            records={records}
            unlockedTracks={unlockedTracks}
            onPlayLevel={(lvl, idx) => startLevel(lvl, idx, false)}
            onGenerateRandom={handleGenerateRandom}
            onEditCustom={(lvl) => handleOpenEditor(lvl)}
            onDeleteCustom={handleDeleteCustomLevel}
            onCreateNew={() => handleOpenEditor(null)}
            onOpenSoundscapes={() => setShowSoundscapes(true)}
            onBack={handleMainMenu}
          />
        </div>
      )}

      {mode === 'editor' && (
        <div className="relative z-20 h-full w-full">
          <LevelEditor
            initialLevel={editorDraft}
            onTestPlay={(draft) => {
              setEditorDraft(draft);
              startLevel(draft, -1, true);
            }}
            onSaveLevel={handleSaveCustomLevel}
            onBack={handleOpenLevels}
          />
        </div>
      )}

      {snap &&
        (mode === 'playing' || mode === 'testplay') &&
        showDeck && (
          <MobileControls
            padInUse={!showTouchControls}
            reality={snap.reality}
            dashAvailable={snap.dashAvailable}
            layout={isPortraitMobile ? 'handheld' : 'overlay'}
            hudInfo={
              isPortraitMobile
                ? {
                    levelLabel: snap.world
                      ? snap.levelName
                      : `${snap.levelIndex + 1} · ${snap.levelName}`,
                    hearts: snap.world
                      ? { left: snap.world.hearts, max: snap.world.maxHearts }
                      : undefined,
                    timerMs: snap.timerMs,
                    deaths: snap.deaths,
                    shardsCollected: snap.world?.shards ?? snap.shardsCollected,
                    totalShards: snap.world?.shardsTotal ?? snap.totalShards,
                    muted,
                    onToggleMute: toggleMute,
                    onRestart: handleRestart,
                    onPause: handlePause,
                    onOpenMap: snap.world ? handleOpenMap : undefined,
                  }
                : undefined
            }
            speech={snap.speech}
            onInput={(partial) => inputRef.current?.setTouchInput(partial)}
          />
        )}

      {mapFrom && mapOf === 'area' && simRef.current && (
        <AreaMap sim={simRef.current} onClose={handleCloseMap} onWorld={() => setMapOf('world')} />
      )}
      {mapFrom && mapOf === 'world' && simRef.current && <MapScreen sim={simRef.current} onClose={handleCloseMap} />}

      {showSettings && (
        <SettingsModal
          graphicsPreset={graphicsPreset}
          volume={volume}
          muted={muted}
          isFullscreen={isFullscreen}
          touchPref={touchPref}
          covered={showControllerSettings}
          onGraphics={handleGraphicsPreset}
          onVolume={handleChangeVolume}
          onToggleMute={toggleMute}
          onToggleFullscreen={handleToggleFullscreen}
          onTouchPref={handleTouchPref}
          onOpenController={() => setShowControllerSettings(true)}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showControllerSettings && (
        <ControllerSettingsModal
          config={gamepadConfig}
          connected={gamepadConnected}
          family={gamepadFamily}
          onChange={handleChangeGamepadConfig}
          onRemappingChange={setIsRemappingGamepad}
          onClose={() => setShowControllerSettings(false)}
        />
      )}

      {showDownload && (
        <DownloadModal
          canInstallPwa={Boolean(installPromptEvent)}
          onInstallPwa={() => {
            if (!installPromptEvent) return;
            void installPromptEvent.prompt().then(() => {
              setInstallPromptEvent(null);
              setShowDownload(false);
            });
          }}
          onClose={() => setShowDownload(false)}
        />
      )}

      {availableUpdate && (
        <UpdateModal
          update={availableUpdate}
          onClose={() => setAvailableUpdate(null)}
        />
      )}

      {twoPlayerSetupMode && (
        <TwoPlayerSetupModal
          mode={twoPlayerSetupMode}
          onStart={handleStart2P}
          onClose={() => setTwoPlayerSetupMode(null)}
        />
      )}

      {showAchievements && (
        <AchievementsModal
          achievements={computeAchievements(
            records,
            unlockedTracks,
            customLevels,
            CAMPAIGN_LEVELS.length
          )}
          onClose={() => setShowAchievements(false)}
        />
      )}

      {showLeaderboard && (
        <LeaderboardModal
          levels={CAMPAIGN_LEVELS}
          initialLevelId={snap?.levelId && !snap.isCustom && !snap.isRandom && !snap.world ? snap.levelId : CAMPAIGN_LEVELS[0].id}
          currentUsername={cloudUser?.username ?? null}
          onClose={() => setShowLeaderboard(false)}
        />
      )}

      {showAccount && (
        <AccountModal
          user={cloudUser}
          syncStatus={syncStatus}
          stats={{
            totalShards,
            completedLevels: completedLevelsCount,
            unlockedTracks: unlockedTracks.length,
          }}
          onRegister={handleRegister}
          onLogin={handleLogin}
          onLogout={handleLogout}
          onSyncNow={syncToCloudNow}
          onClose={() => setShowAccount(false)}
        />
      )}

      {showStyles && (
        <CosmeticsModal
          totalShards={totalShards}
          activeStyleId={activeStyleId}
          activePetId={activePetId}
          onSelectStyle={handleSelectStyle}
          onSelectPet={handleSelectPet}
          onClose={() => setShowStyles(false)}
        />
      )}

      {false && isPortraitMobile && !portraitDismissed && (isTouchDevice || mode === 'playing' || mode === 'testplay') && (
        <RotatePrompt
          onFullscreen={() => {
            handleToggleFullscreen();
            setPortraitDismissed(true);
          }}
          onDismiss={() => setPortraitDismissed(true)}
        />
      )}

      {showSoundscapes && (
        <SoundscapeDrawer
          unlockedTracks={unlockedTracks}
          activeTrackId={activeTrackId}
          muted={muted}
          volume={volume}
          onSelectTrack={handleSelectTrack}
          onChangeVolume={handleChangeVolume}
          onToggleMute={toggleMute}
          onClose={() => setShowSoundscapes(false)}
        />
      )}
    </div>
  );
}
