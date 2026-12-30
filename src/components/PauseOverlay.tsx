import { useState } from 'react';
import { ArrowLeft, Check, Copy, Gamepad2, Home, Layers, Map as MapIcon, Music, Palette, Play, RotateCcw, Shuffle, Smartphone, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { GraphicsPreset } from '../storage/graphicsConfig';
import { StartOverButton } from './StartOverButton';

interface PauseOverlayProps {
  levelName: string;
  muted: boolean;
  fromEditor: boolean;
  randomSeed?: string;
  touchPref: 'auto' | 'on' | 'off';
  graphicsPreset?: GraphicsPreset;
  onCycleGraphicsPreset?: () => void;
  onCycleTouchPref: () => void;
  onResume: () => void;
  onRestart: () => void;
  onNewRandomLevel?: () => void;
  onCopySeedLink?: () => void;
  onOpenMap?: () => void;
  /** Set only in Explore mode, which also changes the wording below */
  onStartOver?: () => void;
  onLevelSelect: () => void;
  onReturnToEditor: () => void;
  onOpenSoundscapes: () => void;
  onOpenStyles: () => void;
  onOpenController: () => void;
  onMainMenu: () => void;
  onToggleMute: () => void;
}

export function PauseOverlay({
  levelName,
  muted,
  fromEditor,
  randomSeed,
  touchPref,
  graphicsPreset,
  onCycleGraphicsPreset,
  onCycleTouchPref,
  onResume,
  onRestart,
  onNewRandomLevel,
  onCopySeedLink,
  onOpenMap,
  onStartOver,
  onLevelSelect,
  onReturnToEditor,
  onOpenSoundscapes,
  onOpenStyles,
  onOpenController,
  onMainMenu,
  onToggleMute,
}: PauseOverlayProps) {
  const [copiedSeed, setCopiedSeed] = useState(false);
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#070914]/65 backdrop-blur-sm">
      <div className="max-h-full w-full max-w-xs overflow-y-auto rounded-2xl border border-[#FFF3D6]/20 bg-[#101426]/92 p-6 text-center shadow-2xl [@media(max-height:460px)]:max-w-xl [@media(max-height:460px)]:p-4">
        <div className="text-[10px] font-mono-tech uppercase tracking-[0.28em] text-[#38F2E6]">
          Paused
        </div>
        <h2 className="mt-1 font-display text-2xl font-bold tracking-[0.14em] text-[#FFF3D6]">
          {levelName}
        </h2>

        <div className="mt-5 flex flex-col gap-2.5 [@media(max-height:460px)]:mt-3 [@media(max-height:460px)]:grid [@media(max-height:460px)]:grid-cols-2 [@media(max-height:460px)]:items-center [@media(max-height:460px)]:gap-2">
          <button
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FFD166] to-[#E6A94B] py-2.5 text-sm font-bold uppercase tracking-wider text-[#1D1214] transition hover:brightness-110"
          >
            <Play className="h-4 w-4 fill-current" />
            Resume
          </button>

          {onOpenMap && (
            <button
              onClick={onOpenMap}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#FFD166]/45 bg-[#FFD166]/10 py-2.5 text-sm font-semibold text-[#FFE8A3] transition hover:bg-[#FFD166]/20"
            >
              <MapIcon className="h-4 w-4" />
              Map
            </button>
          )}

          <button
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-[#FFF3D6] transition hover:border-[#FFD166]/55 hover:bg-white/10"
          >
            <RotateCcw className="h-4 w-4" />
            {onStartOver ? 'Return to Rest Point' : 'Restart Level'}
          </button>

          {randomSeed && onNewRandomLevel && (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={onNewRandomLevel}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#C4B5FD]/40 bg-[#C4B5FD]/12 py-2 text-xs font-semibold text-[#DDD6FE] transition hover:bg-[#C4B5FD]/22"
              >
                <Shuffle className="h-3.5 w-3.5" />
                New Seed
              </button>
              {onCopySeedLink && (
                <button
                  onClick={() => {
                    onCopySeedLink();
                    setCopiedSeed(true);
                    window.setTimeout(() => setCopiedSeed(false), 1800);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#38F2E6]/35 bg-[#38F2E6]/10 py-2 text-xs font-semibold text-[#38F2E6] transition hover:bg-[#38F2E6]/20"
                >
                  {copiedSeed ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedSeed ? 'Copied!' : 'Share Link'}
                </button>
              )}
            </div>
          )}

          {fromEditor ? (
            <button
              onClick={onReturnToEditor}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#38F2E6]/45 bg-[#38F2E6]/10 py-2.5 text-sm font-semibold text-[#38F2E6] transition hover:bg-[#38F2E6]/20"
            >
              <ArrowLeft className="h-4 w-4" />
              Return to Editor
            </button>
          ) : (
            <button
              onClick={onLevelSelect}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-[#FFF3D6] transition hover:border-[#38F2E6]/55 hover:bg-white/10"
            >
              <Layers className="h-4 w-4" />
              Trials
            </button>
          )}

          {onStartOver && (
            <StartOverButton
              onConfirm={onStartOver}
              className="w-full rounded-xl border border-white/12 bg-white/5 py-2 text-xs font-medium text-[#FFF3D6]/75 transition hover:border-rose-300/55 hover:bg-white/10"
            />
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onOpenSoundscapes}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#C4B5FD]/35 bg-[#C4B5FD]/10 py-2 text-xs font-semibold text-[#DDD6FE] transition hover:bg-[#C4B5FD]/20"
            >
              <Music className="h-3.5 w-3.5" />
              Audio
            </button>
            <button
              onClick={onOpenStyles}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-[#FFD166]/35 bg-[#FFD166]/10 py-2 text-xs font-semibold text-[#FFE8A3] transition hover:bg-[#FFD166]/20"
            >
              <Palette className="h-3.5 w-3.5" />
              Styles
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onOpenController}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300/30 bg-emerald-400/10 py-1.5 text-[11px] font-mono-tech text-emerald-200 transition hover:bg-emerald-400/20"
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              Controller
            </button>
            <button
              onClick={onCycleTouchPref}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 py-1.5 text-[11px] font-mono-tech text-[#FFF3D6]/75 transition hover:bg-white/10"
            >
              <Smartphone className="h-3.5 w-3.5 text-[#38F2E6]" />
              Touch: {touchPref.toUpperCase()}
            </button>
          </div>

          {graphicsPreset && onCycleGraphicsPreset && (
            <button
              onClick={onCycleGraphicsPreset}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#FFD166]/28 bg-[#FFD166]/[0.07] py-1.5 text-[11px] font-mono-tech text-[#FFE8A3] transition hover:bg-[#FFD166]/15"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#FFD166]" />
              Graphics: {graphicsPreset.toUpperCase()}
            </button>
          )}

          <div className="mt-1 grid grid-cols-2 gap-2">
            <button
              onClick={onToggleMute}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 py-2 text-xs font-medium text-[#FFF3D6]/85 transition hover:bg-white/10"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              {muted ? 'Unmute' : 'Mute'}
            </button>
            <button
              onClick={onMainMenu}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 py-2 text-xs font-medium text-[#FFF3D6]/85 transition hover:bg-white/10"
            >
              <Home className="h-3.5 w-3.5" />
              Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
