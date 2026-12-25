import { ArrowLeft, Gamepad2, Home, Layers, Music, Palette, Play, RotateCcw, Smartphone, Volume2, VolumeX } from 'lucide-react';

interface PauseOverlayProps {
  levelName: string;
  muted: boolean;
  fromEditor: boolean;
  touchPref: 'auto' | 'on' | 'off';
  onCycleTouchPref: () => void;
  onResume: () => void;
  onRestart: () => void;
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
  touchPref,
  onCycleTouchPref,
  onResume,
  onRestart,
  onLevelSelect,
  onReturnToEditor,
  onOpenSoundscapes,
  onOpenStyles,
  onOpenController,
  onMainMenu,
  onToggleMute,
}: PauseOverlayProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#070914]/65 backdrop-blur-sm">
      <div className="w-full max-w-xs rounded-2xl border border-[#FFF3D6]/20 bg-[#101426]/92 p-6 text-center shadow-2xl">
        <div className="text-[10px] font-mono-tech uppercase tracking-[0.28em] text-[#38F2E6]">
          Paused
        </div>
        <h2 className="mt-1 font-display text-2xl font-bold tracking-[0.14em] text-[#FFF3D6]">
          {levelName}
        </h2>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FFD166] to-[#E6A94B] py-2.5 text-sm font-bold uppercase tracking-wider text-[#1D1214] transition hover:brightness-110"
          >
            <Play className="h-4 w-4 fill-current" />
            Resume
          </button>

          <button
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-semibold text-[#FFF3D6] transition hover:border-[#FFD166]/55 hover:bg-white/10"
          >
            <RotateCcw className="h-4 w-4" />
            Restart Level
          </button>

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
              Level Select
            </button>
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
