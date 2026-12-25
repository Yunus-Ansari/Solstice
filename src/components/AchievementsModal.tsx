import { useEffect } from 'react';
import { Award, CheckCircle2, Lock, X } from 'lucide-react';
import type { AchievementDef } from '../storage/achievements';

interface AchievementsModalProps {
  achievements: AchievementDef[];
  onClose: () => void;
}

export function AchievementsModal({ achievements, onClose }: AchievementsModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <div
      className="solstice-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Feats and Achievements"
    >
      <div
        className="solstice-modal-card relative flex max-h-[86dvh] w-full max-w-xl flex-col overflow-hidden p-6 text-[#FFF3D6] sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="solstice-modal-divider flex items-start justify-between pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#38F2E6]/35 bg-[#38F2E6]/12 text-[#38F2E6]">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold tracking-[0.14em] text-[#FFF7DF]">
                FEATS & ACHIEVEMENTS
              </h3>
              <p className="mt-0.5 text-xs font-mono-tech text-[#FFF3D6]/55">
                {unlockedCount} / {achievements.length} unlocked
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close achievements"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#FFF3D6]/75 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="solstice-scroll mt-4 space-y-2.5 overflow-y-auto pr-1">
          {achievements.map((a) => {
            const pct = Math.round((a.progress / Math.max(1, a.target)) * 100);
            return (
              <div
                key={a.id}
                className={`rounded-2xl border px-4 py-3 transition ${
                  a.unlocked
                    ? 'border-white/18 bg-white/[0.06]'
                    : 'border-white/10 bg-white/[0.02] opacity-80'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border"
                      style={{
                        borderColor: a.unlocked ? `${a.accent}88` : 'rgba(255,255,255,0.12)',
                        backgroundColor: a.unlocked ? `${a.accent}22` : 'rgba(255,255,255,0.04)',
                        color: a.unlocked ? a.accent : 'rgba(255,243,214,0.35)',
                      }}
                    >
                      {a.unlocked ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Lock className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-[#FFF7DF]">{a.title}</div>
                      <div className="text-[11px] text-[#FFF3D6]/55">{a.description}</div>
                    </div>
                  </div>
                  <span className="font-mono-tech text-[11px] font-bold text-[#FFF3D6]/75">
                    {a.progress}/{a.target}
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, backgroundColor: a.accent }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
