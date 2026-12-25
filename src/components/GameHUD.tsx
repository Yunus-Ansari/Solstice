import {
  ArrowLeft,
  Diamond,
  Gamepad2,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  Music,
  Pause,
  RotateCcw,
  Skull,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getLoreEcho } from '../data/loreEchoes';
import type { GameSnapshot } from '../engine/types';
import {
  formatActionLabel,
  getGamepadFamilyLabel,
  type GamepadConfig,
  type GamepadFamily,
} from '../storage/gamepadConfig';
import { formatTimeMs } from '../storage/storage';

interface GameHUDProps {
  snap: GameSnapshot;
  isFullscreen: boolean;
  gamepadConnected?: boolean;
  gamepadFamily?: GamepadFamily;
  gamepadConfig?: GamepadConfig;
  onRestart: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onOpenSoundscapes: () => void;
  onReturnToEditor?: () => void;
}

export function GameHUD({
  snap,
  isFullscreen,
  gamepadConnected,
  gamepadFamily = 'generic',
  gamepadConfig,
  onRestart,
  onPause,
  onToggleMute,
  onToggleFullscreen,
  onOpenSoundscapes,
  onReturnToEditor,
}: GameHUDProps) {
  const isSolar = snap.reality === 'solar';
  const showPad = Boolean(gamepadConnected || snap.gamepadConnected);
  const jumpLbl = gamepadConfig ? formatActionLabel(gamepadConfig.mapping.jump, gamepadFamily, 1) : 'A';
  const shiftLbl = gamepadConfig ? formatActionLabel(gamepadConfig.mapping.shift, gamepadFamily, 2) : 'B / RB';
  const dashLbl = gamepadConfig ? formatActionLabel(gamepadConfig.mapping.dash, gamepadFamily, 2) : 'LB / LT';
  const retryLbl = gamepadConfig ? formatActionLabel(gamepadConfig.mapping.restart, gamepadFamily, 1) : 'Y';
  const pauseLbl = gamepadConfig ? formatActionLabel(gamepadConfig.mapping.pause, gamepadFamily, 1) : 'Start';

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3.5 sm:p-4">
      {/* Top Bar + Sleek Docked World Progress Bar (never blocks center gameplay!) */}
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
        {/* Left: Level badge + Reality indicator */}
        <div className="flex flex-wrap items-center gap-2">
          {snap.fromEditor && onReturnToEditor && (
            <button
              onClick={onReturnToEditor}
              className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-[#38F2E6]/50 bg-[#0B0E1D]/70 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#38F2E6] backdrop-blur-md transition hover:bg-[#161B33]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Editor
            </button>
          )}

          <div className="flex items-center gap-2.5 rounded-full border border-white/15 bg-[#0B0E1D]/55 px-3.5 py-1.5 backdrop-blur-md">
            <span className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#FFF3D6]">
              {snap.isCustom || snap.isRandom
                ? snap.levelName
                : `${snap.levelIndex + 1} · ${snap.levelName}`}
            </span>

            {snap.isRandom && snap.randomSeed && (
              <span className="rounded-full border border-[#C4B5FD]/40 bg-[#C4B5FD]/15 px-2 py-0.5 text-[9px] font-mono-tech font-bold uppercase tracking-wider text-[#DDD6FE]">
                {snap.randomSeed}
              </span>
            )}

            <span
              className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-mono-tech font-bold uppercase tracking-wider transition-colors ${
                isSolar
                  ? 'border border-[#FFD166]/60 bg-[#FFD166]/20 text-[#FFD166]'
                  : 'border border-[#38F2E6]/60 bg-[#38F2E6]/20 text-[#38F2E6]'
              }`}
            >
              {isSolar ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
              {snap.reality}
            </span>

            {snap.inWater && (
              <span className="rounded-full border border-teal-300/55 bg-teal-400/20 px-2 py-0.5 text-[10px] font-mono-tech font-bold uppercase tracking-wider text-teal-200">
                Oasis
              </span>
            )}

            {snap.onIce && (
              <span className="rounded-full border border-cyan-200/55 bg-cyan-300/20 px-2 py-0.5 text-[10px] font-mono-tech font-bold uppercase tracking-wider text-cyan-100">
                Ice
              </span>
            )}

            {snap.inUpdraft && (
              <span className="rounded-full border border-amber-300/55 bg-amber-400/20 px-2 py-0.5 text-[10px] font-mono-tech font-bold uppercase tracking-wider text-amber-200">
                Thermal
              </span>
            )}

            {showPad && (
              <span
                title={`${getGamepadFamilyLabel(gamepadFamily)} controller connected`}
                className="flex items-center gap-1 rounded-full border border-emerald-300/45 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-mono-tech font-bold uppercase tracking-wider text-emerald-200"
              >
                <Gamepad2 className="h-3 w-3" />
                {getGamepadFamilyLabel(gamepadFamily)}
              </span>
            )}

            {snap.inPhaseLock && (
              <span
                className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-mono-tech font-bold uppercase tracking-wider ${
                  snap.phaseLockPulse > 0
                    ? 'border-rose-400 bg-rose-500/45 text-white animate-pulse'
                    : 'border-rose-400/55 bg-rose-500/20 text-rose-200'
                }`}
              >
                <Lock className="h-2.5 w-2.5" />
                Locked
              </span>
            )}
          </div>
        </div>

        {/* Right: Speedrun timer, Deaths, Shards, Action Icons */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-3.5 rounded-full border border-white/15 bg-[#0B0E1D]/55 px-3.5 py-1.5 text-xs font-mono-tech text-[#FFF3D6]/95 backdrop-blur-md">
            <span className={snap.timerRunning ? 'text-[#FFF7DF]' : 'text-[#FFF3D6]/65'}>
              {formatTimeMs(snap.timerMs)}
            </span>

            <span className="flex items-center gap-1 text-[#FFF3D6]/80" title="Deaths">
              <Skull className="h-3.5 w-3.5 text-rose-300/85" />
              {snap.deaths}
            </span>

            <span className="flex items-center gap-1 text-[#FFF3D6]/90" title="Shards">
              <Diamond className="h-3.5 w-3.5 fill-[#FFD166]/70 text-[#FFD166]" />
              {snap.shardsCollected}/{snap.totalShards}
            </span>

            <span
              title="Air Dash Charge (recharges on land, bounce, water, thermal, or Dash Refill Orb)"
              className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-mono-tech font-bold uppercase tracking-wider transition ${
                snap.dashAvailable
                  ? 'border-[#34D399]/75 bg-[#34D399]/20 text-[#A7F3D0] shadow-[0_0_10px_rgba(52,211,153,0.45)]'
                  : 'border-white/15 bg-white/5 text-white/35'
              }`}
            >
              <span
                className={`h-2 w-2 rotate-45 rounded-[1px] ${
                  snap.dashAvailable ? 'bg-[#34D399]' : 'border border-white/35 bg-transparent'
                }`}
              />
              {snap.dashAvailable ? 'DASH 1/1' : 'DASH 0/1'}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              onClick={onOpenSoundscapes}
              title="Soundscapes ([ / ])"
              aria-label="Open soundscapes"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#0B0E1D]/55 text-[#C4B5FD] backdrop-blur-md transition hover:border-[#C4B5FD]/65 hover:text-white"
            >
              <Music className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#0B0E1D]/55 text-[#FFF3D6]/85 backdrop-blur-md transition hover:border-[#38F2E6]/60 hover:text-[#38F2E6]"
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={onToggleMute}
              title={snap.muted ? 'Unmute (M)' : 'Mute (M)'}
              aria-label={snap.muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#0B0E1D]/55 text-[#FFF3D6]/85 backdrop-blur-md transition hover:border-[#38F2E6]/60 hover:text-[#38F2E6]"
            >
              {snap.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={onRestart}
              title="Restart (R)"
              aria-label="Restart level"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#0B0E1D]/55 text-[#FFF3D6]/85 backdrop-blur-md transition hover:border-[#FFD166]/65 hover:text-[#FFD166]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={onPause}
              title="Pause (Esc)"
              aria-label="Pause game"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#0B0E1D]/55 text-[#FFF3D6]/85 backdrop-blur-md transition hover:border-[#FFD166]/65 hover:text-[#FFD166]"
            >
              <Pause className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        </div>

        {/* Sleek Scrolling World Progress Bar docked cleanly under top bar */}
        {snap.isScrolling && (
          <div className="flex justify-center">
            <div className="relative h-1.5 w-64 max-w-[55vw] rounded-full bg-[#0B0E1D]/70 border border-white/15 backdrop-blur-sm">
              <div
                className="absolute top-0 left-0 h-full rounded-full bg-gradient-to-r from-[#FFD166] to-[#38F2E6] transition-all duration-75"
                style={{ width: `${Math.round(snap.progressPct)}%` }}
              />
              {snap.checkpointPcts.map((pct, i) => (
                <span
                  key={i}
                  className={`absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border ${
                    snap.checkpointActive
                      ? 'border-[#FFF7DF] bg-[#FFD166]'
                      : 'border-white/40 bg-[#475569]'
                  }`}
                  style={{ left: `${pct}%` }}
                />
              ))}
              <span
                className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-[#38F2E6] shadow-[0_0_8px_#38F2E6]"
                style={{ left: `${Math.round(snap.progressPct)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Collectible Audio Relic Unlocked Toast + Lore Echo */}
      {snap.relicToast && (() => {
        const lore = getLoreEcho(snap.relicToast.trackId);
        return (
          <div className="pointer-events-none fixed top-16 left-1/2 z-30 -translate-x-1/2 flex max-w-md items-center gap-3 rounded-2xl border border-white/20 bg-[#0B0E1D]/90 px-5 py-2.5 shadow-2xl backdrop-blur-md animate-solstice-float">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
              style={{
                backgroundColor: `${snap.relicToast.accent}28`,
                color: snap.relicToast.accent,
              }}
            >
              <Music className="h-4 w-4" />
            </span>
            <div className="text-left leading-tight">
              <div className="text-xs font-bold tracking-wide text-[#FFF7DF]">
                {snap.relicToast.trackName}
                <span className="ml-2 text-[10px] font-mono-tech font-normal text-[#FFF3D6]/60">
                  {snap.relicToast.mood}
                </span>
              </div>
              {lore && (
                <div className="mt-0.5 text-[10px] italic text-[#FFF3D6]/80">
                  “{lore.line}”
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Bottom Reference Bar: Always show controller buttons when controller is connected; otherwise Level 1 keyboard hints */}
      {showPad ? (
        <div className="mb-1 flex justify-center">
          <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 rounded-full border border-white/15 bg-[#0B0E1D]/72 px-4 py-1.5 text-[10px] font-mono-tech text-[#FFF3D6]/85 backdrop-blur-md shadow-lg">
            <span>
              <kbd className="mr-1 rounded border border-white/25 bg-white/10 px-1.5 py-0.5 text-[9px]">
                L-Stick / D-Pad
              </kbd>
              Move
            </span>
            <span>
              <kbd className="mr-1 rounded border border-[#FFD166]/45 bg-[#FFD166]/15 px-1.5 py-0.5 text-[9px] text-[#FFD166]">
                {jumpLbl}
              </kbd>
              Jump
            </span>
            <span className="text-[#38F2E6]">
              <kbd className="mr-1 rounded border border-[#38F2E6]/45 bg-[#38F2E6]/15 px-1.5 py-0.5 text-[9px] text-[#38F2E6]">
                {shiftLbl}
              </kbd>
              Shift
            </span>
            <span className="text-[#34D399]">
              <kbd className="mr-1 rounded border border-[#34D399]/45 bg-[#34D399]/15 px-1.5 py-0.5 text-[9px] text-[#34D399]">
                {dashLbl}
              </kbd>
              Dash
            </span>
            <span className="text-[#F472B6]">
              <kbd className="mr-1 rounded border border-[#F472B6]/40 bg-[#F472B6]/15 px-1.5 py-0.5 text-[9px] text-[#F472B6]">
                {retryLbl}
              </kbd>
              Retry
            </span>
            <span className="text-[#C4B5FD]">
              <kbd className="mr-1 rounded border border-[#C4B5FD]/40 bg-[#C4B5FD]/15 px-1.5 py-0.5 text-[9px] text-[#C4B5FD]">
                {pauseLbl}
              </kbd>
              Pause
            </span>
          </div>
        </div>
      ) : (
        snap.showFirstLevelHints && (
          <div className="mb-2 flex justify-center transition-opacity duration-500">
            <div className="flex flex-wrap items-center justify-center gap-4 rounded-full border border-[#FFF3D6]/20 bg-[#0B0E1D]/65 px-5 py-2 text-[11px] font-mono-tech text-[#FFF3D6]/85 backdrop-blur-md shadow-lg">
              <span>
                <kbd className="mr-1 rounded border border-[#FFF3D6]/30 bg-white/10 px-1.5 py-0.5 text-[10px]">
                  A/D
                </kbd>
                Move
              </span>
              <span>
                <kbd className="mr-1 rounded border border-[#FFF3D6]/30 bg-white/10 px-1.5 py-0.5 text-[10px]">
                  SPACE
                </kbd>
                Jump
              </span>
              <span className="text-[#38F2E6]">
                <kbd className="mr-1 rounded border border-[#38F2E6]/45 bg-[#38F2E6]/15 px-1.5 py-0.5 text-[10px]">
                  SHIFT
                </kbd>
                Phase Shift
              </span>
              <span className="text-[#34D399]">
                <kbd className="mr-1 rounded border border-[#34D399]/45 bg-[#34D399]/15 px-1.5 py-0.5 text-[10px]">
                  C
                </kbd>
                Dash
              </span>
              <span className="text-[#FFF3D6]/65">
                <kbd className="mr-1 rounded border border-[#FFF3D6]/25 bg-white/10 px-1.5 py-0.5 text-[10px]">
                  R
                </kbd>
                Retry
              </span>
            </div>
          </div>
        )
      )}
    </div>
  );
}
