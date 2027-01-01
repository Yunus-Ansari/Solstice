import { useEffect, useState } from 'react';
import { Gamepad2, Keyboard, Play, Users, X } from 'lucide-react';
import type { PlayerInputSource } from '../engine/input';

interface TwoPlayerSetupModalProps {
  mode: 'coop' | 'versus';
  onStart: (p1Source: PlayerInputSource, p2Source: PlayerInputSource, mode: 'coop' | 'versus') => void;
  onClose: () => void;
}

function getLivePadCount(): number {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return 0;
  return Array.from(navigator.getGamepads()).filter((p) => p !== null && p.connected).length;
}

export function TwoPlayerSetupModal({ mode: initialMode, onStart, onClose }: TwoPlayerSetupModalProps) {
  const [mode, setMode] = useState<'coop' | 'versus'>(initialMode);
  const [padCount, setPadCount] = useState<number>(() => getLivePadCount());
  const [p1, setP1] = useState<PlayerInputSource>(() => (getLivePadCount() >= 1 ? 'pad0' : 'wasd'));
  const [p2, setP2] = useState<PlayerInputSource>(() => (getLivePadCount() >= 2 ? 'pad1' : 'arrows'));

  useEffect(() => {
    const refresh = () => setPadCount(getLivePadCount());
    const id = window.setInterval(refresh, 400);
    window.addEventListener('gamepadconnected', refresh);
    window.addEventListener('gamepaddisconnected', refresh);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('gamepadconnected', refresh);
      window.removeEventListener('gamepaddisconnected', refresh);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const options: Array<{ id: PlayerInputSource; label: string; hint: string; icon: 'kb' | 'gp' }> = [
    { id: 'wasd', label: 'Keyboard · WASD', hint: 'WASD · Space · L-Shift · C', icon: 'kb' },
    { id: 'arrows', label: 'Keyboard · Arrows', hint: 'Arrows · Enter · R-Shift · L', icon: 'kb' },
    ...(padCount >= 1
      ? [{ id: 'pad0' as const, label: 'Controller 1', hint: 'First connected gamepad', icon: 'gp' as const }]
      : []),
    ...(padCount >= 2
      ? [{ id: 'pad1' as const, label: 'Controller 2', hint: 'Second connected gamepad', icon: 'gp' as const }]
      : []),
  ];

  const pickP1 = (src: PlayerInputSource) => {
    if (src === p2) setP2(p1);
    setP1(src);
  };
  const pickP2 = (src: PlayerInputSource) => {
    if (src === p1) setP1(p2);
    setP2(src);
  };

  return (
    <div
      className="solstice-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="2-Player Setup"
    >
      <div
        className="solstice-modal-card relative w-full max-w-xl p-6 text-[#FFF3D6] sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="solstice-modal-divider flex items-start justify-between pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#38F2E6]/35 bg-[#38F2E6]/12 text-[#38F2E6]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold tracking-[0.14em] text-[#FFF7DF]">
                LOCAL 2-PLAYER
              </h3>
              <p className="mt-0.5 text-xs text-[#FFF3D6]/60">
                {padCount === 0
                  ? 'No controller detected — choose WASD & Arrow Keys'
                  : padCount === 1
                  ? '1 controller detected — pair with Keyboard for P2'
                  : `${padCount} controllers detected — assign each player!`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close 2-player setup"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#FFF3D6]/75 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode toggle with concise camera hint */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode('coop')}
            className={`rounded-2xl border p-3 text-left transition ${
              mode === 'coop'
                ? 'border-[#38F2E6]/70 bg-[#38F2E6]/15 text-[#E6FFFD]'
                : 'border-white/10 bg-[#070A16]/70 text-[#FFF3D6]/60 hover:border-white/25'
            }`}
          >
            <div className="text-xs font-bold uppercase tracking-wider">Co-Op</div>
            <div className="mt-0.5 text-[10px] opacity-70">One is Sun, one is Moon. A shift swaps you both</div>
          </button>
          <button
            type="button"
            onClick={() => setMode('versus')}
            className={`rounded-2xl border p-3 text-left transition ${
              mode === 'versus'
                ? 'border-rose-300/70 bg-rose-400/15 text-rose-100'
                : 'border-white/10 bg-[#070A16]/70 text-[#FFF3D6]/60 hover:border-white/25'
            }`}
          >
            <div className="text-xs font-bold uppercase tracking-wider">Versus Race</div>
            <div className="mt-0.5 text-[10px] opacity-70">Split screen, each in your own reality</div>
          </button>
        </div>

        {/* Player 1 & Player 2 device pickers */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#FFD166]/25 bg-[#FFD166]/[0.05] p-3">
            <div className="mb-2 text-xs font-mono-tech font-bold uppercase tracking-wider text-[#FFD166]">
              Player 1
            </div>
            <div className="space-y-1.5">
              {options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => pickP1(opt.id)}
                  className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                    p1 === opt.id
                      ? 'border-[#FFD166] bg-[#FFD166]/20 text-[#FFF7DF]'
                      : 'border-white/10 bg-[#070A16]/70 text-[#FFF3D6]/65 hover:border-white/25'
                  }`}
                >
                  {opt.icon === 'gp' ? <Gamepad2 className="h-3.5 w-3.5 shrink-0" /> : <Keyboard className="h-3.5 w-3.5 shrink-0" />}
                  <div className="min-w-0">
                    <div className="font-semibold">{opt.label}</div>
                    <div className="truncate text-[9px] opacity-70">{opt.hint}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[#38F2E6]/25 bg-[#38F2E6]/[0.05] p-3">
            <div className="mb-2 text-xs font-mono-tech font-bold uppercase tracking-wider text-[#38F2E6]">
              Player 2
            </div>
            <div className="space-y-1.5">
              {options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => pickP2(opt.id)}
                  className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                    p2 === opt.id
                      ? 'border-[#38F2E6] bg-[#38F2E6]/20 text-[#FFF7DF]'
                      : 'border-white/10 bg-[#070A16]/70 text-[#FFF3D6]/65 hover:border-white/25'
                  }`}
                >
                  {opt.icon === 'gp' ? <Gamepad2 className="h-3.5 w-3.5 shrink-0" /> : <Keyboard className="h-3.5 w-3.5 shrink-0" />}
                  <div className="min-w-0">
                    <div className="font-semibold">{opt.label}</div>
                    <div className="truncate text-[9px] opacity-70">{opt.hint}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onStart(p1, p2, mode)}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FFD166] to-[#38F2E6] py-3 text-xs font-extrabold uppercase tracking-[0.16em] text-[#07101A] shadow-lg transition hover:brightness-110"
        >
          <Play className="h-4 w-4 fill-current" />
          Start {mode === 'coop' ? 'Co-Op' : 'Versus'}
        </button>
      </div>
    </div>
  );
}
