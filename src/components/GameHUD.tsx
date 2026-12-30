import {
  ArrowLeft,
  Diamond,
  Gamepad2,
  Lock,
  Map as MapIcon,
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
import { isTv } from '../storage/tv';
import { formatTimeMs } from '../storage/storage';
import { Hearts } from './Hearts';

interface GameHUDProps {
  snap: GameSnapshot;
  isFullscreen: boolean;
  isTouchDevice?: boolean;
  gamepadConnected?: boolean;
  gamepadFamily?: GamepadFamily;
  gamepadConfig?: GamepadConfig;
  onRestart: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onOpenSoundscapes: () => void;
  /** Only in Explore */
  onOpenMap?: () => void;
  onReturnToEditor?: () => void;
}

export function GameHUD({
  snap,
  isFullscreen,
  isTouchDevice = false,
  gamepadConnected,
  gamepadFamily = 'generic',
  gamepadConfig,
  onRestart,
  onPause,
  onToggleMute,
  onToggleFullscreen,
  onOpenSoundscapes,
  onOpenMap,
  onReturnToEditor,
}: GameHUDProps) {
  const isSolar = snap.reality === 'solar';
  const showPad = Boolean(gamepadConnected);
  const jumpLbl = gamepadConfig ? formatActionLabel(gamepadConfig.mapping.jump, gamepadFamily, 1) : 'A';
  const shiftLbl = gamepadConfig ? formatActionLabel(gamepadConfig.mapping.shift, gamepadFamily, 2) : 'B / RB';
  const dashLbl = gamepadConfig ? formatActionLabel(gamepadConfig.mapping.dash, gamepadFamily, 2) : 'LB / LT';
  const retryLbl = gamepadConfig ? formatActionLabel(gamepadConfig.mapping.restart, gamepadFamily, 1) : 'Y';
  const mapLbl = gamepadConfig ? formatActionLabel(gamepadConfig.mapping.map, gamepadFamily, 1) : 'Select';
  const pauseLbl = gamepadConfig ? formatActionLabel(gamepadConfig.mapping.pause, gamepadFamily, 1) : 'Start';

  return (
    // Many TVs cut off the outer edge of the picture
    <div
      className={`pointer-events-none absolute inset-0 z-10 flex flex-col justify-between ${isTv() ? 'px-12 py-7' : 'p-1.5 sm:p-4'}`}
    >
      {/* Top Bar + Sleek Docked World Progress Bar (ultra-compact single row on mobile!) */}
      <div className="flex flex-col gap-1 sm:gap-2">
        <div className="flex items-center justify-between gap-1.5 sm:items-start sm:gap-3">
        {/* Left: Level badge + Reality indicator */}
        <div className="flex min-w-0 items-center gap-1 sm:flex-wrap sm:gap-2">
          {snap.fromEditor && onReturnToEditor && (
            <button
              onClick={onReturnToEditor}
              className="pointer-events-auto flex items-center gap-1 rounded-full border border-[#38F2E6]/50 bg-[#0B0E1D]/82 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#38F2E6] sm:px-3 sm:text-[11px]"
            >
              <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">Editor</span>
            </button>
          )}

          <div className="flex min-w-0 items-center gap-1.5 rounded-full border border-white/15 bg-[#0B0E1D]/78 px-2 py-1 sm:gap-2.5 sm:bg-[#0B0E1D]/55 sm:px-3.5 sm:py-1.5 sm:backdrop-blur-md">
            <span className="font-display truncate text-[10px] font-bold uppercase tracking-[0.08em] text-[#FFF3D6] sm:text-xs sm:tracking-[0.14em]">
              <span className="sm:hidden">{snap.world ? snap.levelName : snap.levelIndex + 1}</span>
              <span className="hidden sm:inline">
                {snap.isCustom || snap.isRandom || snap.world
                  ? snap.levelName
                  : `${snap.levelIndex + 1} · ${snap.levelName}`}
              </span>
            </span>

            {snap.isRandom && snap.randomSeed && (
              <span className="hidden rounded-full border border-[#C4B5FD]/40 bg-[#C4B5FD]/15 px-2 py-0.5 text-[9px] font-mono-tech font-bold uppercase tracking-wider text-[#DDD6FE] sm:inline">
                {snap.randomSeed}
              </span>
            )}

            <span
              className={`flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-mono-tech font-bold uppercase tracking-wider transition-colors sm:px-2 sm:text-[10px] ${
                isSolar
                  ? 'border border-[#FFD166]/60 bg-[#FFD166]/20 text-[#FFD166]'
                  : 'border border-[#38F2E6]/60 bg-[#38F2E6]/20 text-[#38F2E6]'
              }`}
            >
              {isSolar ? <Sun className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> : <Moon className="h-2.5 w-2.5 sm:h-3 sm:w-3" />}
              <span className="hidden sm:inline">{snap.reality}</span>
            </span>

            {snap.inWater && (
              <span className="hidden rounded-full border border-teal-300/55 bg-teal-400/20 px-2 py-0.5 text-[10px] font-mono-tech font-bold uppercase tracking-wider text-teal-200 sm:inline">
                Oasis
              </span>
            )}

            {snap.onIce && (
              <span className="hidden rounded-full border border-cyan-200/55 bg-cyan-300/20 px-2 py-0.5 text-[10px] font-mono-tech font-bold uppercase tracking-wider text-cyan-100 sm:inline">
                Ice
              </span>
            )}

            {snap.inUpdraft && (
              <span className="hidden rounded-full border border-amber-300/55 bg-amber-400/20 px-2 py-0.5 text-[10px] font-mono-tech font-bold uppercase tracking-wider text-amber-200 sm:inline">
                Thermal
              </span>
            )}

            {showPad && (
              <span
                title={`${getGamepadFamilyLabel(gamepadFamily)} controller connected`}
                className="hidden items-center gap-1 rounded-full border border-emerald-300/45 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-mono-tech font-bold uppercase tracking-wider text-emerald-200 sm:flex"
              >
                <Gamepad2 className="h-3 w-3" />
                {getGamepadFamilyLabel(gamepadFamily)}
              </span>
            )}

            {snap.inPhaseLock && (
              <span
                className={`flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-mono-tech font-bold uppercase tracking-wider sm:px-2 sm:text-[10px] ${
                  snap.phaseLockPulse > 0
                    ? 'border-rose-400 bg-rose-500/45 text-white animate-pulse'
                    : 'border-rose-400/55 bg-rose-500/20 text-rose-200'
                }`}
              >
                <Lock className="h-2.5 w-2.5" />
                <span className="hidden sm:inline">Locked</span>
              </span>
            )}
          </div>
        </div>

        {/* Right: Speedrun timer, Deaths, Shards, Action Icons */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <div className="flex items-center gap-2 rounded-full border border-white/15 bg-[#0B0E1D]/78 px-2 py-1 text-[10px] font-mono-tech text-[#FFF3D6]/95 sm:gap-3.5 sm:bg-[#0B0E1D]/55 sm:px-3.5 sm:py-1.5 sm:text-xs sm:backdrop-blur-md">
            {snap.world ? (
              <Hearts
                hearts={snap.world.hearts}
                max={snap.world.maxHearts}
                reality={snap.reality}
                className="-my-1 h-[20px] sm:h-[24px]"
              />
            ) : (
              <>
                <span className={snap.timerRunning ? 'text-[#FFF7DF]' : 'text-[#FFF3D6]/65'}>
                  {formatTimeMs(snap.timerMs)}
                </span>

                <span className="hidden items-center gap-1 text-[#FFF3D6]/80 sm:flex" title="Deaths">
                  <Skull className="h-3.5 w-3.5 text-rose-300/85" />
                  {snap.deaths}
                </span>
              </>
            )}

            <span className="flex items-center gap-0.5 text-[#FFF3D6]/90 sm:gap-1" title="Shards">
              <Diamond className="h-2.5 w-2.5 fill-[#FFD166]/70 text-[#FFD166] sm:h-3.5 sm:w-3.5" />
              {snap.world
                ? `${snap.world.shards}/${snap.world.shardsTotal}`
                : `${snap.shardsCollected}/${snap.totalShards}`}
            </span>

            <span
              title="Air Dash Charge (recharges on land, bounce, water, thermal, or Dash Refill Orb)"
              className={`hidden items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-mono-tech font-bold uppercase tracking-wider transition sm:flex ${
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

          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
            {onOpenMap && (
              <button
                onClick={onOpenMap}
                title="Map (Tab)"
                aria-label="Open map"
                className="flex h-6 w-6 items-center justify-center rounded-full border border-[#FFD166]/45 bg-[#0B0E1D]/82 text-[#FFD166] transition hover:border-[#FFD166] hover:text-[#FFE8A3] sm:h-8 sm:w-8 sm:bg-[#0B0E1D]/55 sm:backdrop-blur-md"
              >
                <MapIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </button>
            )}
            <button
              onClick={onOpenSoundscapes}
              title="Soundscapes ([ / ])"
              aria-label="Open soundscapes"
              className="hidden h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#0B0E1D]/78 text-[#C4B5FD] transition hover:border-[#C4B5FD]/65 hover:text-white sm:flex sm:bg-[#0B0E1D]/55 sm:backdrop-blur-md"
            >
              <Music className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="hidden h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#0B0E1D]/78 text-[#FFF3D6]/85 transition hover:border-[#38F2E6]/60 hover:text-[#38F2E6] sm:flex sm:bg-[#0B0E1D]/55 sm:backdrop-blur-md"
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={onToggleMute}
              title={snap.muted ? 'Unmute (M)' : 'Mute (M)'}
              aria-label={snap.muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-[#0B0E1D]/82 text-[#FFF3D6]/85 transition hover:border-[#38F2E6]/60 hover:text-[#38F2E6] sm:h-8 sm:w-8 sm:bg-[#0B0E1D]/55 sm:backdrop-blur-md"
            >
              {snap.muted ? <VolumeX className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> : <Volume2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
            </button>
            <button
              onClick={onRestart}
              title={snap.world ? 'Return to rest point (R)' : 'Restart (R)'}
              aria-label={snap.world ? 'Return to rest point' : 'Restart level'}
              className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-[#0B0E1D]/82 text-[#FFF3D6]/85 transition hover:border-[#FFD166]/65 hover:text-[#FFD166] sm:h-8 sm:w-8 sm:bg-[#0B0E1D]/55 sm:backdrop-blur-md"
            >
              <RotateCcw className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            </button>
            <button
              onClick={onPause}
              title="Pause (Esc)"
              aria-label="Pause game"
              className="flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-[#0B0E1D]/82 text-[#FFF3D6]/85 transition hover:border-[#FFD166]/65 hover:text-[#FFD166] sm:h-8 sm:w-8 sm:bg-[#0B0E1D]/55 sm:backdrop-blur-md"
            >
              <Pause className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            </button>
          </div>
        </div>
        </div>

        {/* Sleek Scrolling World Progress Bar docked cleanly under top bar */}
        {snap.isScrolling && !snap.world && (
          <div className="flex justify-center">
            <div className="relative h-1 w-44 max-w-[55vw] rounded-full border border-white/15 bg-[#0B0E1D]/75 sm:h-1.5 sm:w-64">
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
              {snap.world ? 'Rest point' : 'Retry'}
            </span>
            {onOpenMap && (
              <span className="text-[#F6CE8A]">
                <kbd className="mr-1 rounded border border-[#F6CE8A]/40 bg-[#F6CE8A]/15 px-1.5 py-0.5 text-[9px] text-[#F6CE8A]">
                  {mapLbl}
                </kbd>
                Map
              </span>
            )}
            <span className="text-[#C4B5FD]">
              <kbd className="mr-1 rounded border border-[#C4B5FD]/40 bg-[#C4B5FD]/15 px-1.5 py-0.5 text-[9px] text-[#C4B5FD]">
                {pauseLbl}
              </kbd>
              Pause
            </span>
          </div>
        </div>
      ) : (
        !isTouchDevice && snap.showFirstLevelHints && (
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
                {snap.world ? 'Rest point' : 'Retry'}
              </span>
              {onOpenMap && (
                <span className="text-[#FFD166]">
                  <kbd className="mr-1 rounded border border-[#FFD166]/45 bg-[#FFD166]/15 px-1.5 py-0.5 text-[10px]">TAB</kbd>
                  Map
                </span>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
}
