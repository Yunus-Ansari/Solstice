import { useEffect, useState } from 'react';
import { Gamepad2, RotateCcw, Vibrate, X } from 'lucide-react';
import {
  DEFAULT_GAMEPAD_CONFIG,
  formatActionLabel,
  getGamepadFamilyLabel,
  type GamepadAction,
  type GamepadConfig,
  type GamepadFamily,
} from '../storage/gamepadConfig';

interface ControllerSettingsModalProps {
  config: GamepadConfig;
  connected: boolean;
  family: GamepadFamily;
  onChange: (next: GamepadConfig) => void;
  onRemappingChange?: (remapping: boolean) => void;
  onClose: () => void;
}

const ACTION_ROWS: Array<{ key: GamepadAction; label: string; desc: string; accent: string }> = [
  { key: 'jump', label: 'Jump / Confirm', desc: 'Variable jump, water breach & menu select', accent: '#FFD166' },
  { key: 'shift', label: 'Phase Shift', desc: 'Swap Solar & Eclipse realities', accent: '#38F2E6' },
  { key: 'dash', label: 'Air Dash', desc: '8-direction burst dash', accent: '#34D399' },
  { key: 'restart', label: 'Instant Retry', desc: 'Restart current level immediately', accent: '#F472B6' },
  { key: 'pause', label: 'Pause / Menu', desc: 'Open or close the pause menu', accent: '#C4B5FD' },
];

export function ControllerSettingsModal({
  config,
  connected,
  family,
  onChange,
  onRemappingChange,
  onClose,
}: ControllerSettingsModalProps) {
  const [listeningAction, setListeningAction] = useState<GamepadAction | null>(null);

  useEffect(() => {
    onRemappingChange?.(listeningAction !== null);
    return () => onRemappingChange?.(false);
  }, [listeningAction, onRemappingChange]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (listeningAction) {
          setListeningAction(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [listeningAction, onClose]);

  // Capture next button press on connected gamepad when remapping
  useEffect(() => {
    if (!listeningAction) return;

    let rafId = 0;
    const prevHeld = new Set<number>();

    const poll = () => {
      const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = Array.from(pads).find((p) => p !== null && p.connected);
      if (pad) {
        for (let i = 0; i < pad.buttons.length; i++) {
          const pressed = Boolean(pad.buttons[i]?.pressed) || (pad.buttons[i]?.value ?? 0) > 0.65;
          if (pressed && !prevHeld.has(i)) {
            onChange({
              ...config,
              mapping: {
                ...config.mapping,
                [listeningAction]: [i],
              },
            });
            setListeningAction(null);
            return;
          }
          if (pressed) prevHeld.add(i);
          else prevHeld.delete(i);
        }
      }
      rafId = requestAnimationFrame(poll);
    };

    // Wait briefly so the button that started remap doesn't instantly re-bind
    const timeoutId = window.setTimeout(() => {
      rafId = requestAnimationFrame(poll);
    }, 220);

    return () => {
      window.clearTimeout(timeoutId);
      cancelAnimationFrame(rafId);
    };
  }, [listeningAction, config, onChange]);

  const handleReset = () => {
    setListeningAction(null);
    onChange({
      mapping: {
        jump: [...DEFAULT_GAMEPAD_CONFIG.mapping.jump],
        shift: [...DEFAULT_GAMEPAD_CONFIG.mapping.shift],
        dash: [...DEFAULT_GAMEPAD_CONFIG.mapping.dash],
        restart: [...DEFAULT_GAMEPAD_CONFIG.mapping.restart],
        pause: [...DEFAULT_GAMEPAD_CONFIG.mapping.pause],
      },
      rumbleEnabled: DEFAULT_GAMEPAD_CONFIG.rumbleEnabled,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05070F]/80 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Controller Settings"
    >
      <div
        className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-b from-[#131932]/95 via-[#0E1226]/98 to-[#090C1A]/98 p-6 text-[#FFF3D6] shadow-[0_28px_90px_rgba(0,0,0,0.75)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute -top-24 -right-24 h-48 w-48 rounded-full bg-[#38F2E6]/12 blur-3xl" />

        <div className="flex items-start justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#38F2E6]/30 bg-[#38F2E6]/12 text-[#38F2E6]">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold tracking-[0.14em] text-[#FFF7DF]">
                CONTROLLER SETTINGS
              </h3>
              <p className="mt-0.5 text-xs text-[#FFF3D6]/60">
                {connected
                  ? `${getGamepadFamilyLabel(family)} controller connected · D-Pad / L-Stick navigates menus`
                  : 'Connect any Xbox, PlayStation, or Switch controller to remap live'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close controller settings"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-white/5 text-[#FFF3D6]/70 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {ACTION_ROWS.map((row) => {
            const isListening = listeningAction === row.key;
            const boundText = formatActionLabel(config.mapping[row.key], family, 3);
            return (
              <div
                key={row.key}
                className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3"
              >
                <div>
                  <div className="text-sm font-semibold text-[#FFF7DF]">{row.label}</div>
                  <div className="text-[11px] text-[#FFF3D6]/50">{row.desc}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setListeningAction(isListening ? null : row.key)}
                  style={{
                    borderColor: isListening ? row.accent : undefined,
                    color: isListening ? row.accent : undefined,
                  }}
                  className={`min-w-[116px] rounded-xl border px-3 py-2 text-center font-mono-tech text-xs font-bold uppercase tracking-wider transition ${
                    isListening
                      ? 'animate-pulse bg-white/10'
                      : 'border-white/18 bg-[#070A16] text-[#FFF3D6] hover:border-[#38F2E6]/60 hover:text-[#38F2E6]'
                  }`}
                >
                  {isListening ? 'Press button...' : boundText}
                </button>
              </div>
            );
          })}
        </div>

        {/* Vibration toggle + Reset */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => onChange({ ...config, rumbleEnabled: !config.rumbleEnabled })}
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              config.rumbleEnabled
                ? 'border-emerald-400/45 bg-emerald-400/12 text-emerald-200'
                : 'border-white/15 bg-white/5 text-[#FFF3D6]/60'
            }`}
          >
            <Vibrate className="h-4 w-4" />
            Rumble: {config.rumbleEnabled ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-[#FFF3D6]/80 transition hover:border-[#FFD166]/60 hover:text-[#FFD166]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
        </div>
      </div>
    </div>
  );
}
