import { useEffect, useRef, useState } from 'react';
import { Award, Compass, Diamond, Download, Gamepad2, Grid3x3, Layers, Maximize2, Minimize2, Music, Palette, Play, Settings, Shuffle, Trophy, User, Users, Volume2, VolumeX } from 'lucide-react';
import {
  formatActionLabel,
  getGamepadFamilyLabel,
  type GamepadConfig,
  type GamepadFamily,
} from '../storage/gamepadConfig';
import { SOUNDSCAPE_TRACKS } from '../audio/tracks';
import { INTERNAL_HEIGHT, INTERNAL_WIDTH } from '../engine/constants';
import type { Reality } from '../engine/types';
import { getPalette } from '../render/palettes';
import { TITLE_SUN, TitleScene } from '../render/titleScene';
import { isTv } from '../storage/tv';

interface TitleScreenProps {
  muted: boolean;
  hasCustomLevels: boolean;
  unlockedTrackCount: number;
  totalShards: number;
  isFullscreen: boolean;
  username: string | null;
  gamepadConnected?: boolean;
  gamepadFamily?: GamepadFamily;
  gamepadConfig?: GamepadConfig;
  onOpenDownload?: () => void;
  onOpenSettings?: () => void;
  onOpenController?: () => void;
  onExplore: () => void;
  onPlay: () => void;
  onPlay2P?: (mode: 'coop' | 'versus') => void;
  onPlayRandom: () => void;
  onOpenLevels: () => void;
  onOpenEditor: () => void;
  onOpenSoundscapes: () => void;
  onOpenStyles: () => void;
  onOpenLeaderboard?: () => void;
  onOpenAchievements?: () => void;
  onOpenAccount: () => void;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
  /** What the traveler on the title picture wears, and who keeps them company */
  styleId: string;
  petId: string;
}

/**
 * The title: the traveler rests over the ruined city while, every few seconds, a wave from
 * the sun turns one world into the other.
 */
export function TitleScreen({
  muted,
  hasCustomLevels,
  unlockedTrackCount,
  totalShards,
  isFullscreen,
  username,
  gamepadConnected,
  gamepadFamily = 'generic',
  gamepadConfig,
  onOpenDownload,
  onOpenSettings,
  onOpenController,
  onExplore,
  onPlay,
  onPlay2P,
  onPlayRandom,
  onOpenLevels,
  onOpenEditor,
  onOpenSoundscapes,
  onOpenStyles,
  onOpenLeaderboard,
  onOpenAchievements,
  onOpenAccount,
  onToggleFullscreen,
  onToggleMute,
  styleId,
  petId,
}: TitleScreenProps) {
  // Two players need keys or controllers: on a computer the buttons are there however small the window,
  // phones and TVs only get them on a wide screen
  const [twoPlayerShown] = useState(() =>
    isTv() || /android/i.test(navigator.userAgent) || window.matchMedia?.('(pointer: coarse)').matches
      ? 'hidden lg:flex'
      : 'flex'
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const looks = useRef({ styleId, petId });
  looks.current = { styleId, petId };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // The side the wave is opening onto, painted at full size so nothing turns blurry
    const nextBuf = document.createElement('canvas');
    const nextCtx = nextBuf.getContext('2d')!;
    const scene = new TitleScene();

    let rafId = 0;
    let time = 0;
    let last = performance.now();
    let reality: Reality = 'solar';
    let waveActive = false;
    let waveElapsed = 0;
    let waveTimer = 3.2;
    const waveDuration = 1.45;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;

      if (!waveActive) {
        waveTimer -= dt;
        if (waveTimer <= 0) {
          waveActive = true;
          waveElapsed = 0;
        }
      } else {
        waveElapsed += dt;
        if (waveElapsed >= waveDuration) {
          waveActive = false;
          reality = reality === 'solar' ? 'eclipse' : 'solar';
          waveTimer = 3.6;
        }
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(INTERNAL_WIDTH * dpr);
      const targetH = Math.round(INTERNAL_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        nextBuf.width = targetW;
        nextBuf.height = targetH;
      }

      // Held upright, a phone shows only the middle of the picture
      const tall = canvas.clientHeight > canvas.clientWidth;
      const { styleId, petId } = looks.current;
      scene.step(dt, time);

      ctx.save();
      ctx.scale(dpr, dpr);
      scene.draw(ctx, reality, time, tall, styleId, petId);

      if (waveActive) {
        const to: Reality = reality === 'solar' ? 'eclipse' : 'solar';
        nextCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        scene.draw(nextCtx, to, time, tall, styleId, petId);

        const p = Math.min(1, waveElapsed / waveDuration);
        const eased = 1 - Math.pow(1 - p, 2.5);
        const r = eased * 800;

        ctx.save();
        ctx.beginPath();
        ctx.arc(TITLE_SUN.x, TITLE_SUN.y, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(nextBuf, 0, 0, INTERNAL_WIDTH, INTERNAL_HEIGHT);
        ctx.restore();

        const rim = to === 'solar' ? '#FFD166' : '#38F2E6';
        ctx.save();
        ctx.strokeStyle = rim;
        ctx.lineWidth = Math.max(1.5, (1 - p) * 5);
        ctx.globalAlpha = Math.max(0, 1 - p * 0.85);
        ctx.shadowColor = rim;
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.arc(TITLE_SUN.x, TITLE_SUN.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Soft ambient floating motes
      const pal = getPalette(reality);
      ctx.fillStyle = pal.moteColor;
      for (let i = 0; i < 28; i++) {
        const mx = ((i * 97 + time * 11 * (i % 2 === 0 ? 1 : -0.6)) % INTERNAL_WIDTH + INTERNAL_WIDTH) % INTERNAL_WIDTH;
        const my = ((i * 61 - time * (10 + (i % 5) * 3)) % INTERNAL_HEIGHT + INTERNAL_HEIGHT) % INTERNAL_HEIGHT;
        ctx.globalAlpha = 0.22 + 0.3 * Math.abs(Math.sin(time + i));
        ctx.beginPath();
        ctx.arc(mx, my, 1.5 + (i % 3) * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full object-cover"
      />

      {/* Single clean responsive top header bar (ZERO overlapping pills on mobile!) */}
      <div
        className={`absolute inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 ${isTv() ? 'px-12 pt-7' : 'p-2.5 sm:p-4'}`}
      >
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={onOpenAccount}
            aria-label="Open account"
            className="flex h-8 items-center gap-1.5 rounded-full border border-white/20 bg-[#0B0E1D]/72 px-2.5 text-[11px] font-mono-tech text-[#FFF3D6]/90 transition hover:scale-105 hover:border-[#38F2E6]/70 hover:text-[#38F2E6] sm:h-9 sm:bg-[#0B0E1D]/48 sm:px-3 sm:backdrop-blur-md"
          >
            <User className="h-3.5 w-3.5 text-[#38F2E6]" />
            <span className="max-w-[72px] truncate sm:max-w-none">
              {username ? username : 'Sign In'}
            </span>
          </button>

          {onOpenDownload && (
            <button
              onClick={onOpenDownload}
              aria-label="Download Solstice app"
              className="flex h-8 items-center gap-1 rounded-full border border-[#FFD166]/35 bg-[#0B0E1D]/72 px-2.5 text-[11px] font-mono-tech text-[#FFD166] transition hover:scale-105 hover:border-[#FFD166]/80 sm:h-9 sm:gap-1.5 sm:bg-[#0B0E1D]/55 sm:px-3 sm:backdrop-blur-md"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Get App</span>
            </button>
          )}

          {gamepadConnected && (
            <button
              onClick={onOpenController}
              title="Controller Ready — click to remap"
              className="hidden h-9 items-center gap-1.5 rounded-full border border-emerald-300/40 bg-[#0B0E1D]/55 px-3 text-[11px] font-mono-tech text-emerald-200 backdrop-blur-md transition hover:scale-105 hover:border-emerald-300/80 sm:flex"
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              {getGamepadFamilyLabel(gamepadFamily)}
            </button>
          )}

          {onOpenSettings && (
            <button
              onClick={onOpenSettings}
              aria-label="Settings"
              title="Settings: picture quality, sound, controls"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-[#0B0E1D]/72 text-[#FFF3D6]/85 transition hover:scale-105 hover:border-[#38F2E6]/70 hover:text-[#38F2E6] sm:h-9 sm:w-9 sm:bg-[#0B0E1D]/48 sm:backdrop-blur-md"
            >
              <Settings className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {onOpenLeaderboard && (
            <button
              onClick={onOpenLeaderboard}
              aria-label="Open global leaderboard"
              title="Global Leaderboard"
              className="flex h-8 items-center gap-1 rounded-full border border-[#FFD166]/35 bg-[#0B0E1D]/72 px-2.5 text-[11px] font-mono-tech text-[#FFD166] transition hover:scale-105 hover:border-[#FFD166]/80 sm:h-9 sm:gap-1.5 sm:bg-[#0B0E1D]/48 sm:px-3 sm:backdrop-blur-md"
            >
              <Trophy className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ranks</span>
            </button>
          )}

          {onOpenAchievements && (
            <button
              onClick={onOpenAchievements}
              aria-label="Open achievements"
              title="Feats & Achievements"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#38F2E6]/35 bg-[#0B0E1D]/72 text-[#38F2E6] transition hover:scale-105 hover:border-[#38F2E6]/80 sm:h-9 sm:w-9 sm:bg-[#0B0E1D]/48 sm:backdrop-blur-md"
            >
              <Award className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          )}

          <button
            onClick={onOpenStyles}
            aria-label="Open pilgrim styles"
            className="flex h-8 items-center gap-1 rounded-full border border-[#FFD166]/30 bg-[#0B0E1D]/72 px-2.5 text-[11px] font-mono-tech text-[#FFF3D6]/90 transition hover:scale-105 hover:border-[#FFD166]/70 hover:text-[#FFD166] sm:h-9 sm:gap-1.5 sm:bg-[#0B0E1D]/48 sm:px-3 sm:backdrop-blur-md"
          >
            <Palette className="h-3.5 w-3.5 text-[#FFD166]" />
            <Diamond className="h-2.5 w-2.5 fill-[#FFD166]/70 text-[#FFD166] sm:h-3 sm:w-3" />
            {totalShards}
          </button>

          <button
            onClick={onOpenSoundscapes}
            aria-label="Open soundscapes"
            className="flex h-8 items-center gap-1 rounded-full border border-[#FFF3D6]/25 bg-[#0B0E1D]/72 px-2.5 text-[11px] font-mono-tech text-[#FFF3D6]/90 transition hover:scale-105 hover:border-[#38F2E6]/60 hover:text-[#38F2E6] sm:h-9 sm:gap-1.5 sm:bg-[#0B0E1D]/48 sm:px-3 sm:backdrop-blur-md"
          >
            <Music className="h-3.5 w-3.5 text-[#38F2E6]" />
            <span className="hidden sm:inline">{unlockedTrackCount}/{SOUNDSCAPE_TRACKS.length}</span>
          </button>

          <button
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen (Hide browser bars)'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="hidden h-9 w-9 items-center justify-center rounded-full border border-[#FFF3D6]/25 bg-[#0B0E1D]/48 text-[#FFF3D6]/90 backdrop-blur-md transition hover:scale-105 hover:border-[#FFD166]/70 hover:text-[#FFD166] sm:flex"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#FFF3D6]/25 bg-[#0B0E1D]/72 text-[#FFF3D6]/90 transition hover:scale-105 hover:border-[#38F2E6]/60 hover:text-[#38F2E6] sm:h-9 sm:w-9 sm:bg-[#0B0E1D]/45 sm:backdrop-blur-md"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          </button>
        </div>
      </div>

      {/* Center hero lockup with soft dark atmospheric scrim so text stays razor-crisp over the bright Solar sun */}
      <div
        className="pointer-events-none absolute inset-0 z-[5]"
        style={{
          background:
            'radial-gradient(ellipse 56% 52% at 50% 50%, rgba(11, 14, 29, 0.72) 0%, rgba(11, 14, 29, 0.38) 54%, rgba(11, 14, 29, 0) 100%)',
        }}
      />

      <div className="relative z-10 flex h-full flex-col items-center justify-center px-6 pt-12 text-center">
        <div className="mb-2 flex items-center gap-3 text-[10px] font-mono-tech font-semibold uppercase tracking-[0.34em] text-[#FFF3D6]/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] [@media(max-height:460px)]:hidden">
          <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#FFD166]/85" />
          Dual-Reality Precision Platformer
          <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#38F2E6]/85" />
        </div>

        <h1 className="font-display animate-solstice-float bg-gradient-to-b from-[#FFF7DF] via-[#FFD166] to-[#38F2E6] bg-clip-text text-[2.65rem] font-extrabold tracking-[0.14em] text-transparent drop-shadow-[0_8px_28px_rgba(0,0,0,0.9)] sm:text-6xl sm:tracking-[0.2em] md:text-7xl [@media(max-height:460px)]:text-5xl">
          SOLSTICE
        </h1>

        <p className="mt-2.5 max-w-md text-xs font-medium tracking-wide text-[#FFF3D6]/92 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] sm:mt-4 sm:text-sm [@media(max-height:460px)]:mt-1.5">
          Shift instantaneously between <span className="font-semibold text-[#FFD166]">Solar</span> and{' '}
          <span className="font-semibold text-[#38F2E6]">Eclipse</span>. Turn deadly thorns into flowers that launch you.
          Defy the lock.
        </p>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 sm:mt-8 sm:gap-3 [@media(max-height:460px)]:mt-4">
          <button
            onClick={onExplore}
            title="Explore the connected world"
            className="group flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#FFD166] via-[#F6BE54] to-[#E6A94B] px-8 py-3 text-sm font-extrabold uppercase tracking-[0.18em] text-[#1D1214] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_32px_rgba(255,209,102,0.4)] transition hover:scale-[1.03] hover:brightness-110 active:scale-95"
          >
            <Compass className="h-4 w-4" />
            Explore
          </button>

          <button
            onClick={onPlay}
            title="Continue your last Trial"
            className="flex items-center gap-2 rounded-full border border-[#FFD166]/50 bg-[#0B0E1D]/60 px-5 py-3 text-sm font-semibold uppercase tracking-[0.14em] text-[#FFE8A3] backdrop-blur-md transition hover:scale-105 hover:border-[#FFD166] hover:bg-[#161B33]/75 active:scale-95"
          >
            <Play className="h-4 w-4 fill-current text-[#FFD166]" />
            Play
          </button>

          {onPlay2P && (
            <>
              <button
                onClick={() => onPlay2P('coop')}
                title="Local 2-Player Co-Op (Shared Reality!)"
                className={`${twoPlayerShown} items-center gap-2 rounded-full border border-[#38F2E6]/45 bg-[#0B0E1D]/62 px-5 py-3 text-sm font-semibold uppercase tracking-[0.12em] text-[#E6FFFD] backdrop-blur-md transition hover:scale-105 hover:border-[#38F2E6] hover:bg-[#102535]/80 active:scale-95`}
              >
                <Users className="h-4 w-4 text-[#38F2E6]" />
                2P Co-Op
              </button>
              <button
                onClick={() => onPlay2P('versus')}
                title="Local 2-Player Race to the Exit Portal"
                className={`${twoPlayerShown} items-center gap-2 rounded-full border border-rose-300/45 bg-[#0B0E1D]/62 px-5 py-3 text-sm font-semibold uppercase tracking-[0.12em] text-rose-100 backdrop-blur-md transition hover:scale-105 hover:border-rose-300 hover:bg-rose-950/50 active:scale-95`}
              >
                <Users className="h-4 w-4 text-rose-300" />
                2P Versus
              </button>
            </>
          )}

          <button
            onClick={onPlayRandom}
            className="flex items-center gap-2 rounded-full border border-[#C4B5FD]/45 bg-[#0B0E1D]/60 px-5 py-3 text-sm font-semibold uppercase tracking-[0.14em] text-[#EDE9FE] backdrop-blur-md transition hover:scale-105 hover:border-[#C4B5FD]/80 hover:bg-[#191533]/80 active:scale-95"
          >
            <Shuffle className="h-4 w-4 text-[#C4B5FD]" />
            Random
          </button>

          <button
            onClick={onOpenLevels}
            className="flex items-center gap-2 rounded-full border border-[#FFF3D6]/30 bg-[#0B0E1D]/55 px-5 py-3 text-sm font-semibold uppercase tracking-[0.14em] text-[#FFF3D6] backdrop-blur-md transition hover:scale-105 hover:border-[#FFD166]/65 hover:bg-[#161B33]/75 active:scale-95"
          >
            <Layers className="h-4 w-4 text-[#FFD166]" />
            Trials{hasCustomLevels ? ' +' : ''}
          </button>

          <button
            onClick={onOpenEditor}
            className="flex items-center gap-2 rounded-full border border-[#38F2E6]/35 bg-[#0B0E1D]/55 px-5 py-3 text-sm font-semibold uppercase tracking-[0.14em] text-[#E6FFFD] backdrop-blur-md transition hover:scale-105 hover:border-[#38F2E6]/80 hover:bg-[#161B33]/75 active:scale-95"
          >
            <Grid3x3 className="h-4 w-4 text-[#38F2E6]" />
            Editor
          </button>
        </div>

        {/* Subtle keycap / controller strip (hidden on narrow or short landscape phone screens) */}
        <div className="mt-10 hidden flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] font-mono-tech text-[#FFF3D6]/60 sm:flex [@media(max-height:520px)]:!hidden">
          <span className="flex items-center gap-1.5">
            <kbd className="rounded border border-[#FFF3D6]/25 bg-[#0B0E1D]/50 px-1.5 py-0.5 text-[10px]">
              {gamepadConnected ? 'L-STICK / D-PAD' : 'WASD'}
            </kbd>
            Move
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="rounded border border-[#FFF3D6]/25 bg-[#0B0E1D]/50 px-1.5 py-0.5 text-[10px]">
              {gamepadConnected
                ? gamepadConfig
                  ? formatActionLabel(gamepadConfig.mapping.jump, gamepadFamily, 1)
                  : 'A'
                : 'SPACE'}
            </kbd>
            Jump / Select
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="rounded border border-[#38F2E6]/35 bg-[#0B0E1D]/50 px-1.5 py-0.5 text-[10px] text-[#38F2E6]">
              {gamepadConnected
                ? gamepadConfig
                  ? formatActionLabel(gamepadConfig.mapping.shift, gamepadFamily, 2)
                  : 'B / RB'
                : 'SHIFT'}
            </kbd>
            Phase Shift
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="rounded border border-[#34D399]/35 bg-[#0B0E1D]/50 px-1.5 py-0.5 text-[10px] text-[#34D399]">
              {gamepadConnected
                ? gamepadConfig
                  ? formatActionLabel(gamepadConfig.mapping.dash, gamepadFamily, 2)
                  : 'LB / LT'
                : 'C'}
            </kbd>
            Dash
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="rounded border border-[#FFF3D6]/25 bg-[#0B0E1D]/50 px-1.5 py-0.5 text-[10px]">
              {gamepadConnected
                ? gamepadConfig
                  ? formatActionLabel(gamepadConfig.mapping.restart, gamepadFamily, 1)
                  : 'Y'
                : 'R'}
            </kbd>
            Retry
          </span>
        </div>
      </div>
    </div>
  );
}
