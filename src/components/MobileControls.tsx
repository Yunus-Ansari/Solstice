import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowUp, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Diamond, Gamepad2, Map as MapIcon, Pause, RefreshCw, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { paginateSpeech, speechPageAt } from '../engine/speech';
import { stickVector, trailBase, type StickVector } from '../engine/touchStick';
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
  onOpenMap?: () => void;
}

interface MobileControlsProps {
  reality: Reality;
  dashAvailable: boolean;
  /** 'handheld' renders a dedicated Game Boy-style bottom deck in portrait mobile; 'overlay' floats over landscape corners */
  layout?: 'overlay' | 'handheld';
  hudInfo?: HandheldHudInfo;
  /** Vertical mode shows what a character says between the hearts and the buttons */
  speech?: { name: string; line: string; chapter?: string; part?: { at: number; of: number } } | null;
  /** A controller is playing: the touch buttons make way until the screen is touched */
  padInUse?: boolean;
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

/** Every control is measured in this unit, which shrinks with the screen so nothing can overlap */
const u = (n: number) => `calc(var(--u) * ${n})`;

const CHEVRONS = [
  { Icon: ChevronUp, x: 0, y: -1 },
  { Icon: ChevronDown, x: 0, y: 1 },
  { Icon: ChevronLeft, x: -1, y: 0 },
  { Icon: ChevronRight, x: 1, y: 0 },
] as const;

interface StickProps {
  /** Floating: appears under the thumb anywhere in its area. Fixed: always in the same place. */
  floating: boolean;
  onMove: (v: StickVector) => void;
}

/** Movement joystick. Its area is its parent; the parent decides the size. */
function Joystick({ floating, onMove }: StickProps) {
  const areaRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const pointer = useRef<number | null>(null);
  const base = useRef({ x: 0, y: 0 });
  const last = useRef<StickVector>({ moveX: 0, moveY: 0 });
  const [active, setActive] = useState(false);
  const [dir, setDir] = useState<StickVector>({ moveX: 0, moveY: 0 });
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  const point = useCallback((v: StickVector) => {
    if (v.moveX === last.current.moveX && v.moveY === last.current.moveY) return;
    last.current = v;
    if (v.moveX !== 0 || v.moveY !== 0) haptic(7);
    setDir(v);
    onMoveRef.current(v);
  }, []);

  // The knob and ring move without a React render, so the stick keeps up with the thumb
  const track = (clientX: number, clientY: number) => {
    const area = areaRef.current?.getBoundingClientRect();
    const ring = ringRef.current;
    if (!area || !ring || !knobRef.current) return;
    const travel = ring.offsetWidth * 0.36;
    const thumb = { x: clientX, y: clientY };
    if (floating) {
      const next = trailBase(base.current, thumb, travel * 1.25);
      base.current = {
        x: Math.max(area.left, Math.min(area.right, next.x)),
        y: Math.max(area.top, Math.min(area.bottom, next.y)),
      };
      ring.style.left = `${base.current.x - area.left}px`;
      ring.style.top = `${base.current.y - area.top}px`;
    }
    const dx = thumb.x - base.current.x;
    const dy = thumb.y - base.current.y;
    const reach = Math.min(1, travel / (Math.hypot(dx, dy) || 1));
    knobRef.current.style.transform = `translate(-50%, -50%) translate(${dx * reach}px, ${dy * reach}px)`;
    point(stickVector(dx, dy, travel));
  };

  const release = () => {
    pointer.current = null;
    setActive(false);
    if (knobRef.current) knobRef.current.style.transform = 'translate(-50%, -50%)';
    if (ringRef.current && floating) {
      ringRef.current.style.left = '50%';
      ringRef.current.style.top = '50%';
    }
    point({ moveX: 0, moveY: 0 });
  };

  // Turning the phone swaps layouts; never leave the traveler running
  useEffect(() => () => onMoveRef.current({ moveX: 0, moveY: 0 }), []);

  return (
    <div
      ref={areaRef}
      onPointerDown={(e) => {
        if (pointer.current !== null) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        pointer.current = e.pointerId;
        const rect = e.currentTarget.getBoundingClientRect();
        base.current = floating
          ? { x: e.clientX, y: e.clientY }
          : { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        setActive(true);
        track(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointer.current === e.pointerId) track(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointer.current === e.pointerId) release();
      }}
      onPointerCancel={(e) => {
        if (pointer.current === e.pointerId) release();
      }}
      onLostPointerCapture={(e) => {
        if (pointer.current === e.pointerId) release();
      }}
      onContextMenu={(e) => e.preventDefault()}
      aria-label="Movement joystick"
      data-control="stick"
      className="pointer-events-auto absolute inset-0 select-none touch-none"
    >
      <div
        ref={ringRef}
        style={{
          width: floating ? u(6.25) : '100%',
          height: floating ? u(6.25) : '100%',
          left: '50%',
          top: '50%',
          opacity: floating && !active ? 0.5 : 1,
        }}
        className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border transition-opacity duration-150 ${
          floating
            ? 'border-white/25 bg-[#0B0E1D]/42 shadow-xl'
            : 'border-white/15 bg-[#070A16] shadow-[inset_0_4px_12px_rgba(0,0,0,0.65)]'
        }`}
      >
        {CHEVRONS.map(({ Icon, x, y }) => {
          const lit = (x !== 0 && dir.moveX === x) || (y !== 0 && dir.moveY === y);
          return (
            <Icon
              key={`${x},${y}`}
              style={{ left: `${50 + x * 40}%`, top: `${50 + y * 40}%`, width: u(1.3), height: u(1.3) }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 stroke-[3] transition-colors ${
                lit ? 'text-[#FFD166]' : 'text-[#FFF3D6]/45'
              }`}
            />
          );
        })}
        <div
          ref={knobRef}
          style={{ width: '44%', height: '44%', transform: 'translate(-50%, -50%)' }}
          className={`absolute top-1/2 left-1/2 rounded-full border transition-colors ${
            active
              ? 'border-[#FFE8A3] bg-[#FFD166]/80 shadow-[0_0_18px_rgba(255,209,102,0.55)]'
              : floating
              ? 'border-white/30 bg-white/20'
              : 'border-white/15 bg-[#171E38] shadow-[0_3px_8px_rgba(0,0,0,0.5)]'
          }`}
        />
      </div>
    </div>
  );
}

interface ActionButtonProps {
  label: string;
  name: string;
  size: number;
  /** Center, in units from the top left of the button group */
  x: number;
  y: number;
  hapticMs: number;
  onHold: (held: boolean) => void;
  look: (down: boolean) => { className?: string; style?: CSSProperties };
  children: ReactNode;
}

function ActionButton({ label, name, size, x, y, hapticMs, onHold, look, children }: ActionButtonProps) {
  const [down, setDown] = useState(false);
  const pointer = useRef<number | null>(null);
  const release = (e: React.PointerEvent) => {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    setDown(false);
    onHold(false);
  };
  const { className = '', style } = look(down);
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        if (pointer.current !== null) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        pointer.current = e.pointerId;
        setDown(true);
        haptic(hapticMs);
        onHold(true);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={label}
      data-control={name}
      style={{ width: u(size), height: u(size), left: u(x - size / 2), top: u(y - size / 2), ...style }}
      className={`pointer-events-auto absolute flex select-none touch-none flex-col items-center justify-center rounded-full border-2 shadow-xl transition ${
        down ? 'scale-92' : ''
      } ${className}`}
    >
      {children}
      <span className="font-mono-tech text-[9px] font-bold uppercase leading-tight">{name}</span>
    </button>
  );
}

/** What a character says, in the empty space above the buttons, like a handheld's text box */
function SpeechPanel({ speech }: { speech: NonNullable<MobileControlsProps['speech']> }) {
  const slotRef = useRef<HTMLDivElement | null>(null);
  const [pages, setPages] = useState<string[][]>([]);
  const [page, setPage] = useState(0);

  useLayoutEffect(() => {
    const slot = slotRef.current;
    if (!slot) return;
    const layOut = () => {
      const ctx = document.createElement('canvas').getContext('2d');
      if (!ctx) return;
      ctx.font = `500 14px ${getComputedStyle(slot).fontFamily}`;
      const lines = Math.max(1, Math.min(4, Math.floor((slot.clientHeight - 28) / 18)));
      setPages(paginateSpeech(speech.line, slot.clientWidth - 30, lines, (s) => ctx.measureText(s).width));
    };
    layOut();
    const watcher = new ResizeObserver(layOut);
    watcher.observe(slot);
    return () => watcher.disconnect();
  }, [speech.line]);

  useEffect(() => {
    const started = performance.now();
    setPage(0);
    if (pages.length < 2) return;
    const id = window.setInterval(() => setPage(speechPageAt(pages, (performance.now() - started) / 1000)), 200);
    return () => window.clearInterval(id);
  }, [pages]);

  // In a longer conversation the dots count its parts, otherwise the pages of this one message
  const dots = pages.length < 2 && speech.part ? speech.part : { at: page, of: pages.length };

  return (
    <div ref={slotRef} data-control="speech" className="absolute inset-0 flex items-center">
      <div className="w-full rounded-xl border border-[#38F2E6]/40 bg-[#0A0E1E]/90 px-3.5 py-1">
        <div className="flex h-[18px] items-center justify-between gap-2">
          <span className="font-mono-tech truncate text-[11px] font-bold uppercase text-[#38F2E6]">
            {speech.name}
          </span>
          {dots.of > 1 && (
            <span className="flex gap-1">
              {Array.from({ length: dots.of }, (_, i) => (
                <span
                  key={i}
                  className={`h-1.5 w-1.5 rounded-full ${i === dots.at ? 'bg-[#38F2E6]' : 'bg-[#FFF3D6]/25'}`}
                />
              ))}
            </span>
          )}
        </div>
        {(pages[page] ?? []).map((line) => (
          <div key={line} className="whitespace-nowrap text-[14px] font-medium leading-[18px] text-[#FFF3D6]">
            {line}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Touch controls for phones and tablets:
 * - Left thumb: a joystick that runs, looks up or down, and aims the dash in eight directions
 * - Right thumb: Jump, Shift and Dash, with room left for a later Attack button
 * - Respects notch, rounded corner and Android gesture bar safe areas
 */
export function MobileControls({
  reality,
  dashAvailable,
  layout = 'overlay',
  hudInfo,
  speech,
  padInUse = false,
  onInput,
}: MobileControlsProps) {
  const shiftAccent = reality === 'solar' ? '#38F2E6' : '#FFD166';
  const onInputRef = useRef(onInput);
  onInputRef.current = onInput;

  // Always clear stuck touch state strictly on actual unmount (never on re-render!)
  useEffect(() => {
    return () => {
      onInputRef.current({ moveX: 0, moveY: 0, jumpHeld: false, dashHeld: false, shiftHeld: false });
    };
  }, []);

  const handheld = layout === 'handheld';
  // Centers leave a gap for the later Attack button: above Shift in vertical mode, above Jump in horizontal
  const spots = handheld
    ? { jump: [5.25, 8.875, 8.875], shift: [4.5, 2.25, 7.3], dash: [4.25, 9.2, 3.1] }
    : { jump: [5.75, 13.375, 7.625], shift: [5.25, 2.625, 7.875], dash: [4.5, 5.25, 2.25] };
  const spot = (k: keyof typeof spots) => ({ size: spots[k][0], x: spots[k][1], y: spots[k][2] });
  const icon = (n: number): CSSProperties => ({ width: u(n), height: u(n) });

  const actionButtons = (
    <>
      <ActionButton
        label="Air Dash"
        name="Dash"
        {...spot('dash')}
        hapticMs={12}
        onHold={(held) => onInput({ dashHeld: held })}
        look={(down) => ({
          className: down
            ? 'border-white bg-[#34D399]/85 text-[#06281E]'
            : dashAvailable
            ? 'border-[#34D399]/80 bg-[#34D399]/26 text-[#ECFDF5]'
            : handheld
            ? 'border-white/15 bg-[#171E38] text-white/35'
            : 'border-white/18 bg-[#0B0E1D]/38 text-white/38',
        })}
      >
        <Sparkles style={icon(1.25)} />
      </ActionButton>

      <ActionButton
        label="Phase Shift"
        name="Shift"
        {...spot('shift')}
        hapticMs={14}
        onHold={(held) => onInput({ shiftHeld: held })}
        look={(down) => ({
          className: 'text-[#FFF7DF]',
          style: {
            borderColor: down ? '#FFFFFF' : `${shiftAccent}C4`,
            backgroundColor: down ? `${shiftAccent}90` : `${shiftAccent}27`,
          },
        })}
      >
        <RefreshCw style={icon(1.5)} className="stroke-[2.5]" />
      </ActionButton>

      <ActionButton
        label="Jump"
        name="Jump"
        {...spot('jump')}
        hapticMs={10}
        onHold={(held) => onInput({ jumpHeld: held })}
        look={(down) => ({
          className: down
            ? 'border-white bg-[#FFD166]/90 text-[#1D1214]'
            : 'border-[#FFD166]/80 bg-[#FFD166]/26 text-[#FFF7DF]',
        })}
      >
        <ArrowUp style={icon(2)} className="stroke-[2.5]" />
      </ActionButton>
    </>
  );

  if (layout === 'handheld') {
    return (
      <div
        className="fixed inset-x-0 bottom-0 z-30 flex h-[56dvh] flex-col border-t border-white/12 bg-gradient-to-b from-[#13182B] via-[#0E1222] to-[#080B16] px-5 pt-4 shadow-[0_-18px_48px_rgba(0,0,0,0.65)]"
        style={
          {
            paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
            // 20 units across (stick 7.5, gap 1, buttons 11.5); short screens also keep room for speech
            '--u': 'clamp(11.5px, min((100vw - 40px) / 20, (56dvh - 190px) / 11.5), 19px)',
          } as CSSProperties
        }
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
                {hudInfo.onOpenMap && (
                  <button
                    onClick={hudInfo.onOpenMap}
                    aria-label="Open map"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-[#FFD166]/50 bg-[#070A16] text-[#FFD166]"
                  >
                    <MapIcon className="h-3.5 w-3.5" />
                  </button>
                )}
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
                    <Hearts hearts={hudInfo.hearts.left} max={hudInfo.hearts.max} reality={reality} />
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

        {/* The words sit in the space the buttons leave free */}
        <div className="relative min-h-0 flex-1">{speech && <SpeechPanel speech={speech} />}</div>

        {padInUse ? (
          <div
            className="flex shrink-0 flex-col items-center justify-center gap-2 pb-3 text-center text-[#FFF3D6]/60"
            style={{ height: u(11.5) }}
          >
            <Gamepad2 className="h-9 w-9 text-emerald-300/70" />
            <span className="text-sm font-semibold text-[#FFF3D6]/85">Playing with a controller</span>
            <span className="text-xs">Touch the screen to bring the buttons back</span>
          </div>
        ) : (
          <div className="flex shrink-0 items-center justify-between pb-3">
            <div className="relative" style={{ width: u(7.5), height: u(7.5) }}>
              <Joystick floating={false} onMove={onInput} />
            </div>
            <div className="relative" style={{ width: u(11.5), height: u(11.5) }}>
              {actionButtons}
            </div>
          </div>
        )}

        {/* Decorative speaker vents */}
        <div className="flex shrink-0 justify-center gap-1.5 opacity-25">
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
      style={
        {
          paddingBottom: 'max(0.85rem, env(safe-area-inset-bottom))',
          paddingLeft: 'max(1.1rem, env(safe-area-inset-left))',
          paddingRight: 'max(1.1rem, env(safe-area-inset-right))',
          // 31.5 units across: stick area 13.5, gap, buttons 16.25
          '--u': 'min(16px, (100vw - 3rem) / 31.5, 100dvh / 19)',
        } as CSSProperties
      }
    >
      {/* Left thumb: stays low and wide like the old arrows, and leaves the view above it open */}
      <div className="relative opacity-90" style={{ width: u(13.5), height: u(6.25) }}>
        <Joystick floating onMove={onInput} />
      </div>
      <div className="relative opacity-88" style={{ width: u(16.25), height: u(10.5) }}>
        {actionButtons}
      </div>
    </div>
  );
}
