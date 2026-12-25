import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioEngine } from './audio/audioEngine';
import { SOUNDSCAPE_TRACKS, getTrackById } from './audio/tracks';
import { AccountModal } from './components/AccountModal';
import { AchievementsModal } from './components/AchievementsModal';
import { ControllerSettingsModal } from './components/ControllerSettingsModal';
import { computeAchievements } from './storage/achievements';
import { CosmeticsModal } from './components/CosmeticsModal';
import { DownloadModal } from './components/DownloadModal';
import { GameHUD } from './components/GameHUD';
import { LeaderboardModal } from './components/LeaderboardModal';
import { TwoPlayerSetupModal } from './components/TwoPlayerSetupModal';
import { LevelComplete } from './components/LevelComplete';
import { LevelEditor } from './components/LevelEditor';
import { LevelSelect } from './components/LevelSelect';
import { MobileControls } from './components/MobileControls';
import { PauseOverlay } from './components/PauseOverlay';
import { RotatePrompt } from './components/RotatePrompt';
import { SoundscapeDrawer } from './components/SoundscapeDrawer';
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
  saveActiveStyleId,
  saveActiveTrackId,
  saveCustomLevel,
  saveLevelCompletion,
  saveMutedPreference,
  saveTouchControlsPreference,
  saveVolumePreference,
  unlockTrackForever,
} from './storage/storage';

export default function App() {
  const [mode, setMode] = useState<GameMode>('title');
  const [muted, setMuted] = useState<boolean>(() => loadMutedPreference());
  const [volume, setVolume] = useState<number>(() => loadVolumePreference());
  const [unlockedTracks, setUnlockedTracks] = useState<string[]>(() => loadUnlockedTracks());
  const [activeTrackId, setActiveTrackId] = useState<string>(() => loadActiveTrackId());
  const [activeStyleId, setActiveStyleId] = useState<string>(() => loadActiveStyleId());
  const [activePetId, setActivePetId] = useState<CompanionPet['id']>(() => loadActivePetId());
  const [touchPref, setTouchPref] = useState<'auto' | 'on' | 'off'>(() =>
    loadTouchControlsPreference()
  );
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window
      : false
  );
  const [showSoundscapes, setShowSoundscapes] = useState(false);
  const [showStyles, setShowStyles] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showDownload, setShowDownload] = useState(false);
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
  const [showControllerSettings, setShowControllerSettings] = useState(false);
  const [isRemappingGamepad, setIsRemappingGamepad] = useState(false);
  const [gamepadConnected, setGamepadConnected] = useState(false);
  const [gamepadFamily, setGamepadFamily] = useState<GamepadFamily>('generic');
  const [gamepadConfig, setGamepadConfig] = useState<GamepadConfig>(() => loadGamepadConfig());
  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'offline'>('idle');
  const syncTimerRef = useRef<number | null>(null);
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
    }
  }, []);

  const syncToCloudNow = useCallback(async () => {
    setSyncStatus('syncing');
    const res = await pushCloudSave(exportFullLocalSave());
    setSyncStatus(res.ok ? 'synced' : 'offline');
  }, []);

  const scheduleCloudSync = useCallback(() => {
    if (!cloudUser) return;
    if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null;
      void syncToCloudNow();
    }, 650);
  }, [cloudUser, syncToCloudNow]);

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

  const handleCycleTouchPref = useCallback(() => {
    setTouchPref((prev) => {
      const next: 'auto' | 'on' | 'off' =
        prev === 'auto' ? 'on' : prev === 'on' ? 'off' : 'auto';
      saveTouchControlsPreference(next);
      return next;
    });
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
        onOrbRefill: () => {
          audio.playOrbRefill();
          inputRef.current?.rumble(0.18, 0.06, 40);
        },
        onPhaseDodge: () => audio.playPhaseDodge(),
        onCheckpoint: () => {
          audio.playCheckpoint();
          inputRef.current?.rumble(0.22, 0.14, 75);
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
        if (!info.level.isCustom && !info.level.isRandom) {
          void submitLeaderboardEntry(
            info.level.id,
            info.timeMs,
            info.deaths,
            info.shardsCollected
          );
        }
        if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = window.setTimeout(() => {
          void pushCloudSave(exportFullLocalSave());
        }, 700);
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
        sim.gamepadConnected = input.gamepadConnected;
        sim.step(state, dt, state2);
      },
      (_alpha, fps) => {
        sim.fps = fps;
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
    };
  }, [getAudio]);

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
      const ghost = level.isRandom ? [] : loadGhostReplay(level.id);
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
    const sim = simRef.current;
    if (sim) {
      sim.mode = 'title';
      sim.emitSnapshot();
    }
    setMode('title');
  }, []);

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
    twoPlayerSetupMode !== null ||
    showControllerSettings;

  const isInActiveGameplay =
    (mode === 'playing' || mode === 'testplay') && !anyModalOpen;

  useGamepadNav({
    enabled: !isInActiveGameplay && !isRemappingGamepad,
    mapping: gamepadConfig.mapping,
    onBack: () => {
      if (showControllerSettings) {
        setShowControllerSettings(false);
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
      } else if (mode === 'paused') {
        handleResume();
      } else if (mode === 'select' || mode === 'editor') {
        handleMainMenu();
      }
    },
    onStart: () => {
      if (mode === 'paused' && !anyModalOpen) {
        handleResume();
      }
    },
  });

  const inCanvasMode =
    mode === 'playing' || mode === 'testplay' || mode === 'paused' || mode === 'complete';

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#070914] text-[#FFF3D6]">
      {/* Persistent game canvas — shifts cleanly to top screen in portrait mobile handheld mode! */}
      <div
        className={`absolute inset-0 flex bg-[#070914] transition-opacity ${
          isPortraitMobile && (mode === 'playing' || mode === 'testplay' || mode === 'paused' || mode === 'complete')
            ? 'items-start justify-center pt-[max(2.25rem,env(safe-area-inset-top))]'
            : 'items-center justify-center'
        } ${
          inCanvasMode ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="relative aspect-[16/9] max-h-[100dvh] w-full max-w-[calc(100dvh*16/9)] shadow-[0_0_80px_rgba(0,0,0,0.85)]">
          <canvas ref={canvasRef} className="block h-full w-full" />

          {snap && (mode === 'playing' || mode === 'testplay') && (
            <GameHUD
              snap={snap}
              isFullscreen={isFullscreen}
              isTouchDevice={isTouchDevice}
              gamepadConnected={gamepadConnected}
              gamepadFamily={gamepadFamily}
              gamepadConfig={gamepadConfig}
              onRestart={handleRestart}
              onPause={handlePause}
              onToggleMute={toggleMute}
              onToggleFullscreen={handleToggleFullscreen}
              onOpenSoundscapes={() => setShowSoundscapes(true)}
              onReturnToEditor={snap.fromEditor ? handleReturnToEditor : undefined}
            />
          )}

          {snap && mode === 'paused' && (
            <PauseOverlay
              levelName={snap.levelName}
              muted={muted}
              fromEditor={snap.fromEditor}
              touchPref={touchPref}
              onCycleTouchPref={handleCycleTouchPref}
              onResume={handleResume}
              onRestart={handleRestart}
              onLevelSelect={handleOpenLevels}
              onReturnToEditor={handleReturnToEditor}
              onOpenSoundscapes={() => setShowSoundscapes(true)}
              onOpenStyles={() => setShowStyles(true)}
              onOpenController={() => setShowControllerSettings(true)}
              onMainMenu={handleMainMenu}
              onToggleMute={toggleMute}
            />
          )}

          {snap && mode === 'complete' && (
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
            onOpenSettings={() => setShowControllerSettings(true)}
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
        (touchPref === 'on' || (touchPref === 'auto' && isTouchDevice && !gamepadConnected)) && (
          <MobileControls
            reality={snap.reality}
            dashAvailable={snap.dashAvailable}
            layout={isPortraitMobile ? 'handheld' : 'overlay'}
            onInput={(partial) => inputRef.current?.setTouchInput(partial)}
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
          initialLevelId={snap?.levelId && !snap.isCustom && !snap.isRandom ? snap.levelId : CAMPAIGN_LEVELS[0].id}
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
