import { useEffect, type ReactNode } from 'react';
import { ChevronRight, Gamepad2, Maximize, Settings, Smartphone, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import type { GraphicsPreset } from '../storage/graphicsConfig';

interface SettingsModalProps {
  graphicsPreset: GraphicsPreset;
  volume: number;
  muted: boolean;
  isFullscreen: boolean;
  touchPref: 'auto' | 'on' | 'off';
  /** Another window lies on top: Esc is meant for that one */
  covered: boolean;
  onGraphics: (preset: GraphicsPreset) => void;
  onVolume: (volume: number) => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onTouchPref: (pref: 'auto' | 'on' | 'off') => void;
  onOpenController: () => void;
  onClose: () => void;
}

const QUALITY: Array<{ id: GraphicsPreset; label: string; desc: string }> = [
  { id: 'low', label: 'Low', desc: 'Fastest. No rain, glow or grass. For older phones' },
  { id: 'balanced', label: 'Balanced', desc: 'Most of the look, lighter on the device' },
  { id: 'high', label: 'High', desc: 'Everything, as sharp as your screen' },
];

function Row({ icon, title, desc, children }: { icon: ReactNode; title: string; desc: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
      <div className="flex min-w-0 flex-1 basis-44 items-center gap-3">
        <span className="shrink-0 text-[#FFD166]">{icon}</span>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-[#FFF7DF]">{title}</div>
          <div className="text-[11px] text-[#FFF3D6]/60">{desc}</div>
        </div>
      </div>
      {children}
    </div>
  );
}

function Choice<T extends string>({ label, options, value, onChange }: {
  label: string;
  options: Array<{ id: T; label: string }>;
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-xl border border-white/12 bg-[#070A16] p-1">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          aria-pressed={o.id === value}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            o.id === value ? 'bg-[#FFD166] text-[#1D1214]' : 'text-[#FFF3D6]/75 hover:bg-white/10 hover:text-white'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SettingsModal({
  graphicsPreset,
  volume,
  muted,
  isFullscreen,
  touchPref,
  covered,
  onGraphics,
  onVolume,
  onToggleMute,
  onToggleFullscreen,
  onTouchPref,
  onOpenController,
  onClose,
}: SettingsModalProps) {
  useEffect(() => {
    if (covered) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [covered, onClose]);

  const shown = Math.round((muted ? 0 : volume) * 100);
  return (
    <div className="solstice-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6" onClick={onClose} role="dialog" aria-modal="true" aria-label="Settings">
      <div
        className="solstice-modal-card solstice-scroll relative w-full max-w-lg p-6 text-[#FFF3D6] sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="solstice-modal-divider flex items-center justify-between pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#FFD166]/30 bg-[#FFD166]/12 text-[#FFD166]">
              <Settings className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-bold tracking-[0.14em] text-[#FFF7DF]">SETTINGS</h3>
          </div>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-white/5 text-[#FFF3D6]/70 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          <Row
            icon={<Sparkles className="h-4 w-4" />}
            title="Picture quality"
            desc={QUALITY.find((q) => q.id === graphicsPreset)!.desc}
          >
            <Choice label="Picture quality" options={QUALITY} value={graphicsPreset} onChange={onGraphics} />
          </Row>

          <Row
            icon={muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            title="Sound"
            desc={muted ? 'Off' : `${shown}%`}
          >
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                value={shown}
                onChange={(e) => onVolume(Number(e.target.value) / 100)}
                aria-label="Volume"
                className="h-1.5 w-32 cursor-pointer accent-[#FFD166]"
              />
              <button
                onClick={onToggleMute}
                className="w-20 rounded-xl border border-white/12 bg-white/5 py-1.5 text-xs font-semibold text-[#FFF3D6]/85 transition hover:bg-white/10"
              >
                {muted ? 'Turn on' : 'Turn off'}
              </button>
            </div>
          </Row>

          <Row icon={<Maximize className="h-4 w-4" />} title="Full screen" desc={isFullscreen ? 'On' : 'Off'}>
            <button
              onClick={onToggleFullscreen}
              className="w-20 rounded-xl border border-white/12 bg-white/5 py-1.5 text-xs font-semibold text-[#FFF3D6]/85 transition hover:bg-white/10"
            >
              {isFullscreen ? 'Turn off' : 'Turn on'}
            </button>
          </Row>

          <Row icon={<Smartphone className="h-4 w-4" />} title="Touch buttons" desc="Auto shows them when you touch the screen">
            <Choice
              label="Touch buttons"
              options={[
                { id: 'auto', label: 'Auto' },
                { id: 'on', label: 'On' },
                { id: 'off', label: 'Off' },
              ]}
              value={touchPref}
              onChange={onTouchPref}
            />
          </Row>

          <button
            onClick={onOpenController}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left transition hover:border-[#FFD166]/45 hover:bg-white/[0.07]"
          >
            <span className="flex items-center gap-3">
              <Gamepad2 className="h-4 w-4 text-[#FFD166]" />
              <span>
                <span className="block text-sm font-semibold text-[#FFF7DF]">Controller mapping</span>
                <span className="block text-[11px] text-[#FFF3D6]/60">Choose which button jumps, shifts and dashes</span>
              </span>
            </span>
            <ChevronRight className="h-4 w-4 text-[#FFF3D6]/60" />
          </button>
        </div>
      </div>
    </div>
  );
}
