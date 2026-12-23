import {
  ArrowLeft,
  ArrowRight,
  Award,
  Diamond,
  Layers,
  RotateCcw,
  ShieldCheck,
  Shuffle,
  Skull,
  Sparkles,
  Timer,
} from 'lucide-react';
import type { GameSnapshot } from '../engine/types';
import { formatTimeMs } from '../storage/storage';

interface LevelCompleteProps {
  snap: GameSnapshot;
  onNextLevel: () => void;
  onNextRandom: () => void;
  onReplay: () => void;
  onLevelSelect: () => void;
  onReturnToEditor: () => void;
}

const MEDAL_LABEL: Record<string, { text: string; color: string; bg: string }> = {
  solar: { text: 'Solar Gold', color: '#FFD166', bg: 'rgba(255, 209, 102, 0.16)' },
  eclipse: { text: 'Eclipse Silver', color: '#38F2E6', bg: 'rgba(56, 242, 230, 0.16)' },
  bronze: { text: 'Dawn Bronze', color: '#E6A972', bg: 'rgba(230, 169, 114, 0.16)' },
};

export function LevelComplete({
  snap,
  onNextLevel,
  onNextRandom,
  onReplay,
  onLevelSelect,
  onReturnToEditor,
}: LevelCompleteProps) {
  const medalInfo = MEDAL_LABEL[snap.medal] ?? MEDAL_LABEL.bronze;
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#070914]/70 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl border border-[#FFD166]/30 bg-[#101426]/95 p-6 text-center shadow-[0_0_60px_rgba(255,209,102,0.18)]">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#38F2E6]/45 bg-[#38F2E6]/10 px-3 py-0.5 text-[10px] font-mono-tech uppercase tracking-[0.26em] text-[#38F2E6]">
          <Sparkles className="h-3 w-3" />
          Reality Harmonized
        </div>

        <h2 className="mt-2 font-display text-3xl font-bold tracking-[0.14em] text-[#FFF3D6]">
          {snap.levelName}
        </h2>

        {/* Medal & Flawless badges */}
        <div className="mt-2.5 flex items-center justify-center gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-full border border-white/15 px-2.5 py-0.5 text-[10px] font-mono-tech font-bold uppercase tracking-wider"
            style={{ backgroundColor: medalInfo.bg, color: medalInfo.color }}
          >
            <Award className="h-3 w-3" />
            {medalInfo.text}
          </span>
          {snap.flawlessRun && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-mono-tech font-bold uppercase tracking-wider text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              Flawless
            </span>
          )}
        </div>

        {/* Stats grid */}
        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <Timer className="mx-auto h-4 w-4 text-[#FFD166]" />
            <div className="mt-1.5 font-mono-tech text-sm font-bold text-[#FFF7DF]">
              {formatTimeMs(snap.timerMs)}
            </div>
            <div className="mt-0.5 text-[10px] uppercase tracking-wider text-[#FFF3D6]/55">
              {snap.isNewBestTime ? (
                <span className="font-bold text-[#FFD166]">New Best!</span>
              ) : (
                'Time'
              )}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <Skull className="mx-auto h-4 w-4 text-rose-300" />
            <div className="mt-1.5 font-mono-tech text-sm font-bold text-[#FFF7DF]">
              {snap.deaths}
            </div>
            <div className="mt-0.5 text-[10px] uppercase tracking-wider text-[#FFF3D6]/55">
              {snap.isNewLowestDeaths ? (
                <span className="font-bold text-[#38F2E6]">Best!</span>
              ) : (
                'Deaths'
              )}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <Diamond className="mx-auto h-4 w-4 fill-[#FFD166]/65 text-[#FFD166]" />
            <div className="mt-1.5 font-mono-tech text-sm font-bold text-[#FFF7DF]">
              {snap.shardsCollected}/{snap.totalShards}
            </div>
            <div className="mt-0.5 text-[10px] uppercase tracking-wider text-[#FFF3D6]/55">
              Shards
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-col gap-2.5">
          {snap.fromEditor ? (
            <button
              onClick={onReturnToEditor}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#38F2E6] to-[#2BC2C9] py-2.5 text-sm font-bold uppercase tracking-wider text-[#0B0E1D] transition hover:brightness-110"
            >
              <ArrowLeft className="h-4 w-4" />
              Return to Editor
            </button>
          ) : snap.isRandom ? (
            <button
              onClick={onNextRandom}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C4B5FD] to-[#8B7BFF] py-2.5 text-sm font-bold uppercase tracking-wider text-[#0E0A1F] shadow-[0_0_24px_rgba(196,181,253,0.35)] transition hover:brightness-110"
            >
              <Shuffle className="h-4 w-4" />
              Next Random Level
            </button>
          ) : snap.hasNextLevel ? (
            <button
              onClick={onNextLevel}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FFD166] to-[#E6A94B] py-2.5 text-sm font-bold uppercase tracking-wider text-[#1D1214] shadow-[0_0_24px_rgba(255,209,102,0.35)] transition hover:brightness-110"
            >
              Next Level
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : null}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={onReplay}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#FFF3D6] transition hover:border-[#FFD166]/60 hover:bg-white/10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Replay
            </button>
            <button
              onClick={onLevelSelect}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#FFF3D6] transition hover:border-[#38F2E6]/60 hover:bg-white/10"
            >
              <Layers className="h-3.5 w-3.5" />
              Levels
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
