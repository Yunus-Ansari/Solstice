import { useCallback, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, RefreshCw, Sparkles } from 'lucide-react';
import type { Reality } from '../engine/types';

interface MobileControlsProps {
  reality: Reality;
  dashAvailable: boolean;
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
export function MobileControls({ reality, dashAvailable, onInput }: MobileControlsProps) {
  const [dir, setDir] = useState<-1 | 0 | 1>(0);
  const [jumpDown, setJumpDown] = useState(false);
  const [shiftDown, setShiftDown] = useState(false);
  const [dashDown, setDashDown] = useState(false);
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePadPointer = useRef<number | null>(null);

  const updatePadFromClientX = useCallback(
    (clientX: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const rel = (clientX - rect.left) / rect.width;
      const next: -1 | 0 | 1 = rel < 0.45 ? -1 : rel > 0.55 ? 1 : 0;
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

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-end justify-between"
      style={{
        paddingBottom: 'max(0.85rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(1.1rem, env(safe-area-inset-left))',
        paddingRight: 'max(1.1rem, env(safe-area-inset-right))',
      }}
    >
      {/* Left Thumb: Wide, Easy-to-Hit Slide D-Pad */}
      <div
        ref={padRef}
        onPointerDown={handlePadDown}
        onPointerMove={handlePadMove}
        onPointerUp={handlePadUp}
        onPointerCancel={handlePadUp}
        onContextMenu={(e) => e.preventDefault()}
        className="pointer-events-auto flex h-[4.5rem] w-[10.5rem] select-none touch-none items-center justify-between rounded-full border-2 border-white/25 bg-[#0B0E1D]/62 p-2 backdrop-blur-md shadow-2xl"
        aria-label="Touch movement pad"
      >
        <div
          className={`flex h-14 w-14 items-center justify-center rounded-full transition ${
            dir === -1
              ? 'scale-95 bg-[#FFD166]/60 text-[#1D1214] shadow-[0_0_16px_rgba(255,209,102,0.55)]'
              : 'bg-white/14 text-[#FFF3D6]'
          }`}
        >
          <ArrowLeft className="h-7 w-7 stroke-[2.5]" />
        </div>
        <div
          className={`flex h-14 w-14 items-center justify-center rounded-full transition ${
            dir === 1
              ? 'scale-95 bg-[#FFD166]/60 text-[#1D1214] shadow-[0_0_16px_rgba(255,209,102,0.55)]'
              : 'bg-white/14 text-[#FFF3D6]'
          }`}
        >
          <ArrowRight className="h-7 w-7 stroke-[2.5]" />
        </div>
      </div>

      {/* Right Thumb: Spacious Accessible Action Arc (Dash, Shift, Jump) */}
      <div className="pointer-events-auto relative flex h-[8.5rem] w-[13.5rem] select-none touch-none items-end justify-end">
        {/* Dash (upper-middle, comfortably separated from Shift & Jump) */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setDashDown(true);
            haptic(12);
            onInput({ dashHeld: true });
          }}
          onPointerUp={() => {
            setDashDown(false);
            onInput({ dashHeld: false });
          }}
          onPointerCancel={() => {
            setDashDown(false);
            onInput({ dashHeld: false });
          }}
          onContextMenu={(e) => e.preventDefault()}
          aria-label="Air Dash"
          className={`absolute top-0 left-10 flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 backdrop-blur-md transition ${
            dashDown
              ? 'scale-90 border-white bg-[#34D399]/75 text-[#06281E]'
              : dashAvailable
              ? 'border-[#34D399]/80 bg-[#34D399]/30 text-[#ECFDF5] shadow-[0_0_18px_rgba(52,211,153,0.45)]'
              : 'border-white/20 bg-[#0B0E1D]/58 text-white/40'
          }`}
        >
          <Sparkles className="h-5 w-5" />
          <span className="text-[9px] font-mono-tech font-bold uppercase tracking-wider">Dash</span>
        </button>

        {/* Phase Shift (large lower-left thumb button) */}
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
            borderColor: shiftDown ? '#FFFFFF' : `${shiftAccent}CC`,
            backgroundColor: shiftDown ? `${shiftAccent}80` : `${shiftAccent}36`,
          }}
          className="absolute bottom-0 left-0 flex h-[4.25rem] w-[4.25rem] flex-col items-center justify-center rounded-full border-2 backdrop-blur-md text-[#FFF7DF] shadow-2xl transition active:scale-90"
        >
          <RefreshCw className="h-5 w-5 stroke-[2.5]" />
          <span className="text-[9px] font-mono-tech font-bold uppercase tracking-wider">Shift</span>
        </button>

        {/* Jump (largest primary right-corner button) */}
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
          className={`flex h-[4.75rem] w-[4.75rem] flex-col items-center justify-center rounded-full border-2 backdrop-blur-md shadow-2xl transition ${
            jumpDown
              ? 'scale-90 border-white bg-[#FFD166]/80 text-[#1D1214]'
              : 'border-[#FFD166]/80 bg-[#FFD166]/32 text-[#FFF7DF]'
          }`}
        >
          <ArrowUp className="h-7 w-7 stroke-[2.5]" />
          <span className="text-[9px] font-mono-tech font-bold uppercase tracking-wider">Jump</span>
        </button>
      </div>
    </div>
  );
}
