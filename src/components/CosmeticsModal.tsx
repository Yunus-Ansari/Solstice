import { Check, Diamond, Lock, Palette, X } from 'lucide-react';
import { TRAVELER_STYLES } from '../storage/cosmetics';

interface CosmeticsModalProps {
  totalShards: number;
  activeStyleId: string;
  onSelectStyle: (styleId: string) => void;
  onClose: () => void;
}

export function CosmeticsModal({
  totalShards,
  activeStyleId,
  onSelectStyle,
  onClose,
}: CosmeticsModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060812]/72 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#FFD166]/30 bg-[#0E1326]/95 p-5 text-[#FFF3D6] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFD166]/18 text-[#FFD166]">
              <Palette className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold tracking-[0.12em] text-[#FFF3D6]">
                Traveler Styles
              </h3>
              <p className="flex items-center gap-1 text-[11px] text-[#FFF3D6]/60">
                <Diamond className="h-3 w-3 fill-[#FFD166]/70 text-[#FFD166]" />
                {totalShards} shards collected · Unlock scarves & cloaks permanently
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close styles"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#FFF3D6]/70 transition hover:bg-white/10 hover:text-[#FFF3D6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {TRAVELER_STYLES.map((style) => {
            const unlocked = totalShards >= style.requiredShards;
            const active = activeStyleId === style.id;
            return (
              <button
                key={style.id}
                disabled={!unlocked}
                onClick={() => unlocked && onSelectStyle(style.id)}
                className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                  active
                    ? 'border-[#FFD166]/70 bg-[#FFD166]/14'
                    : unlocked
                    ? 'border-white/12 bg-white/[0.03] hover:border-white/28 hover:bg-white/[0.07]'
                    : 'cursor-not-allowed border-white/8 bg-white/[0.015] opacity-60'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-8 w-8 shrink-0 rounded-full border border-white/30 shadow-inner"
                    style={{ background: style.swatch }}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#FFF3D6]">{style.name}</div>
                    <div className="truncate text-[10px] text-[#FFF3D6]/55">
                      {unlocked ? style.description : `Requires ${style.requiredShards} shards`}
                    </div>
                  </div>
                </div>
                {active ? (
                  <Check className="h-4 w-4 shrink-0 text-[#FFD166]" />
                ) : !unlocked ? (
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#FFF3D6]/40" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
