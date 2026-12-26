import { useEffect } from 'react';
import { Check, Diamond, Lock, Palette, Sparkles, X } from 'lucide-react';
import {
  COMPANION_PETS,
  TRAVELER_STYLES,
  type CompanionPet,
} from '../storage/cosmetics';

interface CosmeticsModalProps {
  totalShards: number;
  activeStyleId: string;
  activePetId: CompanionPet['id'];
  onSelectStyle: (styleId: string) => void;
  onSelectPet: (petId: CompanionPet['id']) => void;
  onClose: () => void;
}

export function CosmeticsModal({
  totalShards,
  activeStyleId,
  activePetId,
  onSelectStyle,
  onSelectPet,
  onClose,
}: CosmeticsModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  return (
    <div
      className="solstice-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Traveler Styles and Companion Pets"
    >
      <div
        className="solstice-modal-card solstice-scroll max-h-[86dvh] w-full max-w-2xl overflow-y-auto p-6 text-[#FFF3D6] sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="solstice-modal-divider flex items-center justify-between pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFD166]/18 text-[#FFD166]">
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold tracking-[0.12em] text-[#FFF3D6]">
                Styles & Companions
              </h3>
              <p className="flex items-center gap-1 text-[11px] text-[#FFF3D6]/60">
                <Diamond className="h-3 w-3 fill-[#FFD166]/70 text-[#FFD166]" />
                {totalShards} shards collected · Unlock scarves, cloaks & pets permanently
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

        {/* Companion Pet Picker */}
        <div className="mt-4">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-mono-tech font-bold uppercase tracking-wider text-[#38F2E6]">
            <Sparkles className="h-3.5 w-3.5" />
            Companion Pet (Choose independently)
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {COMPANION_PETS.map((pet) => {
              const active = activePetId === pet.id;
              return (
                <button
                  key={pet.id}
                  onClick={() => onSelectPet(pet.id)}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                    active
                      ? 'border-[#38F2E6] bg-[#38F2E6]/16 shadow-[0_0_16px_rgba(56,242,230,0.2)]'
                      : 'border-white/12 bg-white/[0.03] hover:border-white/28 hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-7 w-7 shrink-0 rounded-full border border-white/30 shadow-inner"
                      style={{ background: pet.swatch }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-[#FFF3D6]">{pet.name}</div>
                    </div>
                  </div>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#38F2E6]" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Traveler Cloak & Scarf Styles */}
        <div className="mt-5">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-mono-tech font-bold uppercase tracking-wider text-[#FFD166]">
            <Palette className="h-3.5 w-3.5" />
            Traveler Styles
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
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
    </div>
  );
}
