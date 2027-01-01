import { useEffect, useRef, useState } from 'react';
import { Gamepad2, RotateCcw, Vibrate, X } from 'lucide-react';
import { buttonDown, realPads } from '../engine/gamepads';
import {
  DEFAULT_GAMEPAD_CONFIG,
  formatActionLabel,
  getGamepadFamilyLabel,
  rebind,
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
  { key: 'map', label: 'Map', desc: 'Open the map of the area in Explore (starts over in a Trial)', accent: '#F6CE8A' },
  { key: 'restart', label: 'Instant Retry', desc: 'Start over, or back to your rest point', accent: '#F472B6' },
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

  // Give the next button that is pressed to the chosen action
  const latest = useRef({ config, onChange });
  latest.current = { config, onChange };
  useEffect(() => {
    if (!listeningAction) return;
    let rafId = 0;
    // The button that chose the row is still down: it counts only after it has been let go
    const held = new Set<string>();
    for (const pad of realPads()) pad.buttons.forEach((_, i) => buttonDown(pad, i, 0.5) && held.add(`${pad.index}:${i}`));
    const giveUpAt = performance.now() + 8000;

    const poll = () => {
      for (const pad of realPads()) {
        for (let i = 0; i < pad.buttons.length; i++) {
          const key = `${pad.index}:${i}`;
          if (!buttonDown(pad, i, 0.5)) {
            held.delete(key);
            continue;
          }
          // The D-pad always walks
          if (held.has(key) || (i >= 12 && i <= 15) || i > 20) continue;
          const now = latest.current;
          now.onChange({ ...now.config, mapping: rebind(now.config.mapping, listeningAction, i) });
          setListeningAction(null);
          return;
        }
      }
      if (performance.now() > giveUpAt) {
        setListeningAction(null);
        return;
      }
      rafId = requestAnimationFrame(poll);
    };
    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, [listeningAction]);

  const handleReset = () => {
    setListeningAction(null);
    onChange({
      mapping: {
        jump: [...DEFAULT_GAMEPAD_CONFIG.mapping.jump],
        shift: [...DEFAULT_GAMEPAD_CONFIG.mapping.shift],
        dash: [...DEFAULT_GAMEPAD_CONFIG.mapping.dash],
        map: [...DEFAULT_GAMEPAD_CONFIG.mapping.map],
        restart: [...DEFAULT_GAMEPAD_CONFIG.mapping.restart],
        pause: [...DEFAULT_GAMEPAD_CONFIG.mapping.pause],
      },
      rumbleEnabled: DEFAULT_GAMEPAD_CONFIG.rumbleEnabled,
    });
  };

  return (
    <div
      className="solstice-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Controller Settings"
    >
      <div
        className="solstice-modal-card solstice-scroll relative w-full max-w-lg p-6 text-[#FFF3D6] sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute -top-24 -right-24 h-48 w-48 rounded-full bg-[#38F2E6]/12 blur-3xl" />

        <div className="solstice-modal-divider flex items-start justify-between pb-4">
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
                  {isListening ? 'Press a button' : boundText}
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
