import { Maximize2, RotateCw } from 'lucide-react';

interface RotatePromptProps {
  onFullscreen: () => void;
  onDismiss: () => void;
}

/**
 * Shown only on narrow portrait mobile screens so players know rotating to
 * landscape + tapping Fullscreen gives a massive crisp game view with no browser bars!
 */
export function RotatePrompt({ onFullscreen, onDismiss }: RotatePromptProps) {
  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[#070914]/95 px-6 text-center backdrop-blur-md">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#38F2E6]/45 bg-[#38F2E6]/12 text-[#38F2E6]">
        <RotateCw className="h-8 w-8 animate-pulse" />
      </div>
      <h2 className="mt-5 font-display text-2xl font-bold tracking-[0.14em] text-[#FFF3D6]">
        Rotate to Landscape
      </h2>
      <p className="mt-2 max-w-xs text-sm text-[#FFF3D6]/70">
        Turn your phone sideways and tap Fullscreen to hide browser bars for the best SOLSTICE experience.
      </p>

      <div className="mt-6 flex flex-col gap-2.5 w-full max-w-[230px]">
        <button
          onClick={onFullscreen}
          className="flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#FFD166] to-[#E6A94B] px-6 py-3 text-xs font-bold uppercase tracking-wider text-[#1D1214] shadow-lg"
        >
          <Maximize2 className="h-4 w-4" />
          Enter Fullscreen
        </button>
        <button
          onClick={onDismiss}
          className="rounded-full border border-white/15 bg-white/5 px-6 py-2.5 text-xs font-semibold text-[#FFF3D6]/75"
        >
          Continue in Portrait
        </button>
      </div>
    </div>
  );
}
