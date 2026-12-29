import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, Diamond, Pause, RefreshCw, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { Reality } from '../engine/types';
import { formatTimeMs } from '../storage/storage';
import { Hearts } from './Hearts';

interface HandheldHudInfo {
  levelLabel: string;
  timerMs: number;
  deaths: number;
  shardsCollected: number;
  totalShards: number;
  /** Explore mode shows hearts where Trials show the timer */
  hearts?: { left: number; max: number };
  muted: boolean;
  onToggleMute: () => void;
  onRestart: () => void;
  onPause: () => void;
}

interface MobileControlsProps {
  reality: Reality;
  dashAvailable: boolean;
  /** 'handheld' renders a dedicated Game Boy-style bottom deck in portrait mobile; 'overlay' floats over landscape corners */
  layout?: 'overlay' | 'handheld';
  hudInfo?: HandheldHudInfo;
  onInput: (partial: {
    moveX?: number;
    moveY?: number;
    jumpHeld?: boolean;
    dashHeld?: boolean;
    shiftHeld?: boolean;
  }) => void;
}

function haptic(ms = 10): void {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore on browsers without vibration API
  }
}

/**
 * Ergonomic, accessible multi-touch controls for mobile phones & tablets:
 * - Left thumb: generous slide Left/Right pad with zero dead-gap missed taps
 * - Right thumb: well-spaced large Jump, Phase Shift & Air Dash arc with haptics
 * - Respects notch / rounded corner / Android gesture bar safe-area insets
 */
export function MobileControls({
  reality,
  dashAvailable,
  layout = 'overlay',
  hudInfo,
  onInput,
}: MobileControlsProps) {
  const [dir, setDir] = useState<-1 | 0 | 1>(0);
  const [jumpDown, setJumpDown] = useState(false);
  const [shiftDown, setShiftDown] = useState(false);
  const [dashDown, setDashDown] = useState(false);
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePadPointer = useRef<number | null>(null);
  const dashStartYRef = useRef<number | null>(null);

  const updatePadFromClientX = useCallback(
    (clientX: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const rel = (clientX - rect.left) / rect.width;
      const next: -1 | 0 | 1 = rel < 0.42 ? -1 : rel > 0.58 ? 1 : 0;
      setDir((prev) => {
        if (prev !== next && next !== 0) haptic(7);
        return next;
      });
      onInput({ moveX: next });
    },
    [onInput]
  );

  const handlePadDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activePadPointer.current = e.pointerId;
    updatePadFromClientX(e.clientX);
  };

  const handlePadMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePadPointer.current !== e.pointerId) return;
    e.preventDefault();
    updatePadFromClientX(e.clientX);
  };

  const handlePadUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePadPointer.current !== e.pointerId) return;
    activePadPointer.current = null;
    setDir(0);
    onInput({ moveX: 0 });
  };

  const shiftAccent = reality === 'solar' ? '#38F2E6' : '#FFD166';
  const onInputRef = useRef(onInput);
  onInputRef.current = onInput;

  // Always clear stuck touch state strictly on actual unmount (never on re-render!)
  useEffect(() => {
    return () => {
      onInputRef.current({ moveX: 0, moveY: 0, jumpHeld: false, dashHeld: false, shiftHeld: false });
    };
  }, []);

  if (layout === 'handheld') {
    return (
      <div
        className="fixed inset-x-0 bottom-0 z-30 flex h-[56dvh] flex-col justify-between border-t border-white/12 bg-gradient-to-b from-[#13182B] via-[#0E1222] to-[#080B16] px-5 pt-4 shadow-[0_-18px_48px_rgba(0,0,0,0.65)]"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
      >
        {/* Dedicated Console Bezel Info Strip — keeps gameplay canvas 100% unobstructed! */}
        <div className="flex flex-col gap-2 border-b border-white/10 pb-3">
          {hudInfo && (
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                    reality === 'solar'
                      ? 'bg-[#FFD166] shadow-[0_0_8px_#FFD166]'
                      : 'bg-[#38F2E6] shadow-[0_0_8px_#38F2E6]'
                  }`}
                />
                <span className="font-display truncate text-xs font-bold uppercase tracking-[0.1em] text-[#FFF7DF]">
                  {hudInfo.levelLabel}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  onClick={hudInfo.onToggleMute}
                  aria-label="Toggle mute"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-[#070A16] text-[#FFF3D6]/85"
                >
                  {hudInfo.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
                <button
                  onClick={hudInfo.onRestart}
                  aria-label={hudInfo.hearts ? 'Return to rest point' : 'Restart level'}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-[#070A16] text-[#FFF3D6]/85"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={hudInfo.onPause}
                  aria-label="Pause game"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-[#070A16] text-[#FFF3D6]/85"
                >
                  <Pause className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between px-0.5 text-[10px] font-mono-tech">
            <div className="flex items-center gap-3 text-[#FFF3D6]/75">
              {hudInfo ? (
                <>
                  {hudInfo.hearts ? (
                    <Hearts hearts={hudInfo.hearts.left} max={hudInfo.hearts.max} />
                  ) : (
                    <span>{formatTimeMs(hudInfo.timerMs)}</span>
                  )}
                  <span className="flex items-center gap-1 text-[#FFD166]">
                    <Diamond className="h-2.5 w-2.5 fill-[#FFD166]/70" />
                    {hudInfo.shardsCollected}/{hudInfo.totalShards}
                  </span>
                </>
              ) : (
                <span className="font-display text-[11px] font-bold uppercase tracking-[0.28em] text-[#FFF3D6]/55">
                  SOLSTICE POCKET
                </span>
              )}
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                dashAvailable
                  ? 'border-[#34D399]/60 bg-[#34D399]/15 text-[#A7F3D0]'
                  : 'border-white/10 bg-white/5 text-white/35'
              }`}
            >
              {dashAvailable ? 'DASH READY' : 'DASH USED'}
            </span>
          </div>
        </div>

        {/* Dedicated non-overlapping D-Pad & Ergonomic Thumb-Arc Action Buttons */}
        <div className="flex flex-1 items-center justify-between gap-3">
          {/* Left: Spacious Separated Left / Right Directional Buttons */}
          <div
            ref={padRef}
            onPointerDown={handlePadDown}
            onPointerMove={handlePadMove}
            onPointerUp={handlePadUp}
            onPointerCancel={handlePadUp}
            onContextMenu={(e) => e.preventDefault()}
            className="flex h-[6.25rem] w-[12.25rem] select-none touch-none items-center justify-between gap-3.5 rounded-3xl border border-white/15 bg-[#070A16] p-2.5 shadow-[inset_0_4px_12px_rgba(0,0,0,0.65)]"
            aria-label="Handheld movement pad"
          >
            <div
              className={`flex h-[4.75rem] w-[4.75rem] items-center justify-center rounded-2xl border border-white/10 transition ${
                dir === -1
                  ? 'scale-95 border-[#FFD166] bg-[#FFD166]/75 text-[#1D1214] shadow-[0_0_18px_rgba(255,209,102,0.5)]'
                  : 'bg-[#171E38] text-[#FFF3D6]/85'
              }`}
            >
              <ArrowLeft className="h-9 w-9 stroke-[2.5]" />
            </div>
            <div
              className={`flex h-[4.75rem] w-[4.75rem] items-center justify-center rounded-2xl border border-white/10 transition ${
                dir === 1
                  ? 'scale-95 border-[#FFD166] bg-[#FFD166]/75 text-[#1D1214] shadow-[0_0_18px_rgba(255,209,102,0.5)]'
                  : 'bg-[#171E38] text-[#FFF3D6]/85'
              }`}
            >
              <ArrowRight className="h-9 w-9 stroke-[2.5]" />
            </div>
          </div>

          {/* Right: Natural Ergonomic Thumb Arc (Jump resting spot -> Shift sweep -> Dash tap) */}
          <div className="relative h-[12rem] w-[11rem] select-none touch-none">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                dashStartYRef.current = e.clientY;
                setDashDown(true);
                haptic(12);
                // Hold Jump + tap Dash (or swipe up on Dash) for instant Up / Up-Diagonal Dash!
                onInput({ moveY: jumpDown ? -1 : 0, dashHeld: true });
              }}
              onPointerMove={(e) => {
                if (dashStartYRef.current === null) return;
                if (e.clientY - dashStartYRef.current < -14) {
                  onInput({ moveY: -1, dashHeld: true });
                }
              }}
              onPointerUp={() => {
                dashStartYRef.current = null;
                setDashDown(false);
                onInput({ moveY: 0, dashHeld: false });
              }}
              onPointerCancel={() => {
                dashStartYRef.current = null;
                setDashDown(false);
                onInput({ moveY: 0, dashHeld: false });
              }}
              aria-label="Air Dash"
              className={`absolute top-1 right-2 flex h-[4.25rem] w-[4.25rem] flex-col items-center justify-center rounded-full border-2 shadow-xl transition ${
                dashDown
                  ? 'scale-92 border-white bg-[#34D399] text-[#052E16]'
                  : dashAvailable
                  ? 'border-[#34D399]/80 bg-[#10B981]/28 text-[#ECFDF5]'
                  : 'border-white/15 bg-[#171E38] text-white/35'
              }`}
            >
              <Sparkles className="h-5 w-5" />
              <span className="text-[9px] font-mono-tech font-bold uppercase">Dash</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setShiftDown(true);
                haptic(14);
                onInput({ shiftHeld: true });
              }}
              onPointerUp={() => {
                setShiftDown(false);
                onInput({ shiftHeld: false });
              }}
              onPointerCancel={() => {
                setShiftDown(false);
                onInput({ shiftHeld: false });
              }}
              aria-label="Phase Shift"
              style={{
                borderColor: shiftDown ? '#FFFFFF' : `${shiftAccent}CC`,
                backgroundColor: shiftDown ? `${shiftAccent}95` : `${shiftAccent}28`,
              }}
              className="absolute top-[3.1rem] left-0 flex h-[4.75rem] w-[4.75rem] flex-col items-center justify-center rounded-full border-2 text-[#FFF7DF] shadow-xl transition active:scale-92"
            >
              <RefreshCw className="h-6 w-6 stroke-[2.5]" />
              <span className="text-[9px] font-mono-tech font-bold uppercase">Shift</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setJumpDown(true);
                haptic(10);
                onInput({ jumpHeld: true });
              }}
              onPointerUp={() => {
                setJumpDown(false);
                onInput({ jumpHeld: false });
              }}
              onPointerCancel={() => {
                setJumpDown(false);
                onInput({ jumpHeld: false });
              }}
              aria-label="Jump"
              className={`absolute right-0 bottom-0 flex h-[5.5rem] w-[5.5rem] flex-col items-center justify-center rounded-full border-2 shadow-xl transition ${
                jumpDown
                  ? 'scale-92 border-white bg-[#FFD166] text-[#1D1214]'
                  : 'border-[#FFD166]/85 bg-[#FFD166]/28 text-[#FFF7DF]'
              }`}
            >
              <ArrowUp className="h-8 w-8 stroke-[2.5]" />
              <span className="text-[9px] font-mono-tech font-bold uppercase">Jump</span>
            </button>
          </div>
        </div>

        {/* Decorative speaker vents */}
        <div className="flex justify-center gap-1.5 opacity-25">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="h-1 w-5 rounded-full bg-[#FFF3D6]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-end justify-between"
      style={{
        paddingBottom: 'max(0.85rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(1.1rem, env(safe-area-inset-left))',
        paddingRight: 'max(1.1rem, env(safe-area-inset-right))',
      }}
    >
      {/* Left Thumb: Big, Translucent Easy-to-Hit Slide D-Pad */}
      <div
        ref={padRef}
        onPointerDown={handlePadDown}
        onPointerMove={handlePadMove}
        onPointerUp={handlePadUp}
        onPointerCancel={handlePadUp}
        onContextMenu={(e) => e.preventDefault()}
        className="pointer-events-auto flex h-[5.75rem] w-[13.5rem] select-none touch-none items-center justify-between rounded-full border border-white/25 bg-[#0B0E1D]/42 p-2.5 shadow-xl opacity-85"
        aria-label="Touch movement pad"
      >
        <div
          className={`flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full transition ${
            dir === -1
              ? 'scale-95 bg-[#FFD166]/80 text-[#1D1214] shadow-[0_0_16px_rgba(255,209,102,0.55)]'
              : 'bg-white/14 text-[#FFF3D6]/90'
          }`}
        >
          <ArrowLeft className="h-9 w-9 stroke-[2.5]" />
        </div>
        <div
          className={`flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full transition ${
            dir === 1
              ? 'scale-95 bg-[#FFD166]/80 text-[#1D1214] shadow-[0_0_16px_rgba(255,209,102,0.55)]'
              : 'bg-white/14 text-[#FFF3D6]/90'
          }`}
        >
          <ArrowRight className="h-9 w-9 stroke-[2.5]" />
        </div>
      </div>

      {/* Right Thumb: Big, Slightly Translucent Action Arc (Dash, Shift, Jump) */}
      <div className="pointer-events-auto relative flex h-[10.5rem] w-[16.25rem] select-none touch-none items-end justify-end opacity-88">
        {/* Dash */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            dashStartYRef.current = e.clientY;
            setDashDown(true);
            haptic(12);
            onInput({ moveY: jumpDown ? -1 : 0, dashHeld: true });
          }}
          onPointerMove={(e) => {
            if (dashStartYRef.current === null) return;
            if (e.clientY - dashStartYRef.current < -14) {
              onInput({ moveY: -1, dashHeld: true });
            }
          }}
          onPointerUp={() => {
            dashStartYRef.current = null;
            setDashDown(false);
            onInput({ moveY: 0, dashHeld: false });
          }}
          onPointerCancel={() => {
            dashStartYRef.current = null;
            setDashDown(false);
            onInput({ moveY: 0, dashHeld: false });
          }}
          onContextMenu={(e) => e.preventDefault()}
          aria-label="Air Dash"
          className={`absolute top-0 left-12 flex h-[4.5rem] w-[4.5rem] flex-col items-center justify-center rounded-full border-2 transition ${
            dashDown
              ? 'scale-90 border-white bg-[#34D399]/85 text-[#06281E]'
              : dashAvailable
              ? 'border-[#34D399]/75 bg-[#34D399]/24 text-[#ECFDF5]'
              : 'border-white/18 bg-[#0B0E1D]/38 text-white/38'
          }`}
        >
          <Sparkles className="h-5 w-5" />
          <span className="text-[10px] font-mono-tech font-bold uppercase tracking-wider">Dash</span>
        </button>

        {/* Phase Shift */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setShiftDown(true);
            haptic(14);
            onInput({ shiftHeld: true });
          }}
          onPointerUp={() => {
            setShiftDown(false);
            onInput({ shiftHeld: false });
          }}
          onPointerCancel={() => {
            setShiftDown(false);
            onInput({ shiftHeld: false });
          }}
          onContextMenu={(e) => e.preventDefault()}
          aria-label="Phase Shift"
          style={{
            borderColor: shiftDown ? '#FFFFFF' : `${shiftAccent}BB`,
            backgroundColor: shiftDown ? `${shiftAccent}88` : `${shiftAccent}26`,
          }}
          className="absolute bottom-0 left-0 flex h-[5.25rem] w-[5.25rem] flex-col items-center justify-center rounded-full border-2 text-[#FFF7DF] shadow-xl transition active:scale-90"
        >
          <RefreshCw className="h-6 w-6 stroke-[2.5]" />
          <span className="text-[10px] font-mono-tech font-bold uppercase tracking-wider">Shift</span>
        </button>

        {/* Jump */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setJumpDown(true);
            haptic(10);
            onInput({ jumpHeld: true });
          }}
          onPointerUp={() => {
            setJumpDown(false);
            onInput({ jumpHeld: false });
          }}
          onPointerCancel={() => {
            setJumpDown(false);
            onInput({ jumpHeld: false });
          }}
          onContextMenu={(e) => e.preventDefault()}
          aria-label="Jump"
          className={`flex h-[5.75rem] w-[5.75rem] flex-col items-center justify-center rounded-full border-2 shadow-xl transition ${
            jumpDown
              ? 'scale-90 border-white bg-[#FFD166]/85 text-[#1D1214]'
              : 'border-[#FFD166]/75 bg-[#FFD166]/24 text-[#FFF7DF]'
          }`}
        >
          <ArrowUp className="h-8 w-8 stroke-[2.5]" />
          <span className="text-[10px] font-mono-tech font-bold uppercase tracking-wider">Jump</span>
        </button>
      </div>
    </div>
  );
}
