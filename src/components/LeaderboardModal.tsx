import { useEffect, useState } from 'react';
import { Award, ChevronLeft, ChevronRight, Clock, Diamond, Loader2, RefreshCw, Skull, Trophy, X } from 'lucide-react';
import type { LevelData } from '../engine/types';
import { apiUrl } from '../storage/apiUrl';
import { formatTimeMs } from '../storage/storage';

interface LeaderboardRow {
  username: string;
  timeMs: number;
  deaths: number;
  shards: number;
  updatedAt?: string;
}

interface LeaderboardModalProps {
  levels: LevelData[];
  initialLevelId?: string;
  currentUsername?: string | null;
  onClose: () => void;
}

export function LeaderboardModal({
  levels,
  initialLevelId,
  currentUsername,
  onClose,
}: LeaderboardModalProps) {
  const [selectedId, setSelectedId] = useState(initialLevelId || levels[0]?.id || 'level-1');
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadBoard = async (levelId: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl(`/api/leaderboard?levelId=${encodeURIComponent(levelId)}`));
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? 'Could not load leaderboard.');
        setRows([]);
        return;
      }
      const data = (await res.json()) as { entries?: LeaderboardRow[] };
      setRows(Array.isArray(data.entries) ? data.entries : []);
    } catch {
      setError('Could not reach server. Check your connection.');
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBoard(selectedId);
  }, [selectedId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const currentLevel = levels.find((l) => l.id === selectedId);

  return (
    <div
      className="solstice-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Global Leaderboard"
    >
      <div
        className="solstice-modal-card relative flex max-h-[85dvh] w-full max-w-2xl flex-col gap-4 overflow-hidden p-6 text-[#FFF3D6]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="solstice-modal-divider flex items-center justify-between gap-4 pb-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#FFD166]/12 text-[#FFD166]">
              <Trophy className="h-5 w-5" />
            </div>
            <div className="leading-snug">
              <h3 className="font-display text-base font-bold tracking-[0.12em] text-[#FFF7DF]">
                GLOBAL LEADERBOARD
              </h3>
              <p className="text-xs text-[#FFF3D6]/55">
                Top 100 fastest runs per world
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => void loadBoard(selectedId)}
              aria-label="Refresh leaderboard"
              title="Refresh"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#FFF3D6]/65 transition hover:border-white/25 hover:bg-white/10 hover:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onClose}
              aria-label="Close leaderboard"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-[#FFF3D6]/65 transition hover:border-white/25 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Clean level selector with controller-friendly Prev / Next buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const idx = levels.findIndex((l) => l.id === selectedId);
              const prev = levels[(idx - 1 + levels.length) % levels.length];
              if (prev) setSelectedId(prev.id);
            }}
            aria-label="Previous level"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-[#070A16] text-[#FFF3D6]/80 transition hover:border-[#FFD166]/60 hover:text-[#FFD166]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label="Select level"
            className="min-w-0 flex-1 rounded-xl border border-white/12 bg-[#070A16] px-3.5 py-2.5 text-sm font-medium text-[#FFF7DF] outline-none transition focus:border-[#FFD166]"
          >
            {levels.map((lvl, idx) => (
              <option key={lvl.id} value={lvl.id} className="bg-[#0B0E1D] text-[#FFF7DF]">
                {idx + 1}. {lvl.name} ({lvl.cols}×{lvl.rows})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              const idx = levels.findIndex((l) => l.id === selectedId);
              const next = levels[(idx + 1) % levels.length];
              if (next) setSelectedId(next.id);
            }}
            aria-label="Next level"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-[#070A16] text-[#FFF3D6]/80 transition hover:border-[#FFD166]/60 hover:text-[#FFD166]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {currentLevel && (
            <span className="hidden shrink-0 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 font-mono-tech text-xs text-[#38F2E6] sm:inline">
              {currentLevel.cols}×{currentLevel.rows}
            </span>
          )}
        </div>

        {/* Column headers */}
        <div className="grid grid-cols-[2.25rem_1fr_auto] items-center gap-3 px-3 text-[10px] font-mono-tech font-semibold uppercase tracking-wider text-[#FFF3D6]/40">
          <span>#</span>
          <span>Player</span>
          <div className="flex items-center gap-5">
            <span className="w-16 text-right">Time</span>
            <span className="hidden w-10 text-right sm:inline">Deaths</span>
            <span className="hidden w-10 text-right sm:inline">Shards</span>
          </div>
        </div>

        {/* Rows */}
        <div className="solstice-scroll flex min-h-[220px] flex-1 flex-col gap-1.5 overflow-y-auto pr-1">
          {loading ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 py-12 text-xs text-[#FFF3D6]/55">
              <Loader2 className="h-5 w-5 animate-spin text-[#38F2E6]" />
              Loading records...
            </div>
          ) : error ? (
            <div className="flex flex-1 items-center justify-center px-6 py-12 text-center text-xs text-rose-200">
              {error}
            </div>
          ) : rows.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-12 text-center">
              <Award className="h-8 w-8 text-[#FFD166]/45" />
              <div className="text-sm font-semibold text-[#FFF3D6]/85">No runs submitted yet</div>
              <p className="max-w-xs text-xs text-[#FFF3D6]/45">
                Sign in and clear {currentLevel?.name ?? 'this level'} to claim #1 on the board.
              </p>
            </div>
          ) : (
            rows.map((row, idx) => {
              const isMe =
                currentUsername &&
                row.username.toLowerCase() === currentUsername.toLowerCase();
              const rankStyle =
                idx === 0
                  ? 'border-[#FFD166]/40 bg-[#FFD166]/14 text-[#FFD166]'
                  : idx === 1
                  ? 'border-slate-300/30 bg-slate-300/10 text-slate-200'
                  : idx === 2
                  ? 'border-amber-400/30 bg-amber-500/10 text-amber-300'
                  : 'border-white/10 bg-white/[0.03] text-[#FFF3D6]/55';
              return (
                <div
                  key={`${row.username}-${idx}`}
                  className={`grid grid-cols-[2.25rem_1fr_auto] items-center gap-3 rounded-xl border px-3 py-2.5 text-xs ${
                    isMe
                      ? 'border-[#38F2E6]/45 bg-[#38F2E6]/10'
                      : 'border-white/[0.07] bg-white/[0.025]'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-lg border font-mono-tech text-[10px] font-bold ${rankStyle}`}
                  >
                    {idx + 1}
                  </span>
                  <span className="truncate font-semibold text-[#FFF7DF]">
                    {row.username}
                    {isMe && (
                      <span className="ml-2 rounded bg-[#38F2E6]/20 px-1.5 py-0.5 text-[9px] font-mono-tech uppercase text-[#38F2E6]">
                        You
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-5 font-mono-tech text-[11px]">
                    <span className="flex w-16 items-center justify-end gap-1 text-[#FFD166]">
                      <Clock className="h-3 w-3 opacity-70" />
                      {formatTimeMs(row.timeMs)}
                    </span>
                    <span className="hidden w-10 items-center justify-end gap-1 text-[#FFF3D6]/65 sm:flex">
                      <Skull className="h-3 w-3 text-rose-300/75" />
                      {row.deaths}
                    </span>
                    <span className="hidden w-10 items-center justify-end gap-1 text-[#FFF3D6]/80 sm:flex">
                      <Diamond className="h-3 w-3 fill-[#FFD166]/70 text-[#FFD166]" />
                      {row.shards}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
