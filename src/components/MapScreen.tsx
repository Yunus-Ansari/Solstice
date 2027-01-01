import { useEffect, useMemo, useRef } from 'react';
import { LocateFixed, Minus, Plus, X } from 'lucide-react';
import { TILE_SIZE } from '../engine/constants';
import { activePad } from '../engine/gamepads';
import type { GameSimulation } from '../engine/simulation';
import { buildWorldMap, MAP_PLACES } from '../engine/worldMap';
import { drawBenchIcon, drawGateIcon, drawMap, drawUnknownIcon, drawYouIcon, fitView, INK_TIME, inked, inkKey, mapBounds, type MapView } from '../render/mapRenderer';

interface MapScreenProps {
  sim: GameSimulation;
  onClose: () => void;
}


function LegendIcon({ draw }: { draw: (ctx: CanvasRenderingContext2D) => void }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 22, 22);
    ctx.clearRect(-11, -11, 22, 22);
    draw(ctx);
  }, [draw]);
  return <canvas ref={ref} width={44} height={44} className="h-[22px] w-[22px]" />;
}

const youIcon = (c: CanvasRenderingContext2D) => drawYouIcon(c, 0, 0, 0.85, 0, false);
const unknownIcon = (c: CanvasRenderingContext2D) => drawUnknownIcon(c, 0, 0, 1, 0);
const benchIcon = (c: CanvasRenderingContext2D) => drawBenchIcon(c, 0, 0, 1, false);
const gateIcon = (c: CanvasRenderingContext2D) => drawGateIcon(c, 0, 0, 1);

/** The map of Explore: every room walked through so far, drawn from the room itself. */
export function MapScreen({ sim, onClose }: MapScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const view = useRef<MapView | null>(null);
  const goal = useRef<MapView | null>(null);
  const world = sim.world;

  const scene = useMemo(() => {
    if (!world) return null;
    const { def, progress } = world;
    const [x, y] = MAP_PLACES[sim.level.id] ?? [0, 0];
    const p = sim.player;
    return {
      map: buildWorldMap(def, progress),
      here: {
        room: sim.level.id,
        at: [x + (p.x + p.w / 2) / TILE_SIZE, y + (p.y + p.h / 2) / TILE_SIZE] as [number, number],
      },
      home: progress.rest.room,
    };
    // The game stands still while the map is open
  }, [world, sim]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !scene) return;
    const fresh = new Map<string, number>();
    for (const r of scene.map.rooms) if (!inked.has(inkKey(r))) fresh.set(r.id, 0);
    let raf = 0;
    let w = 0;
    let h = 0;
    const start = performance.now();
    let last = start;
    const frame = (now: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.clientWidth !== w || canvas.clientHeight !== h) {
        w = canvas.clientWidth;
        h = canvas.clientHeight;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        view.current = fitView(scene.map, w, h, scene.here.at);
        goal.current = { ...view.current };
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - start) / 1000;
      let i = 0;
      for (const id of fresh.keys()) {
        const k = Math.max(0, Math.min(1, (t - 0.15 - i++ * 0.12) / INK_TIME));
        fresh.set(id, k);
        if (k === 1) for (const r of scene.map.rooms) if (r.id === id) inked.add(inkKey(r));
      }
      // The right stick moves the page, the triggers bring it nearer or farther
      const pad = activePad();
      if (pad) {
        const push = (i: number) => (Math.abs(pad.axes[i] ?? 0) > 0.25 ? (pad.axes[i] ?? 0) : 0);
        const nearer = (pad.buttons[7]?.value ?? 0) - (pad.buttons[6]?.value ?? 0);
        if (push(2) || push(3) || Math.abs(nearer) > 0.1) {
          changeRef.current(-push(2) * 620 * dt, -push(3) * 620 * dt, Math.exp(nearer * 1.8 * dt));
        }
      }
      const v = view.current!;
      const to = goal.current!;
      const k = 1 - Math.exp(-14 * dt);
      v.x += (to.x - v.x) * k;
      v.y += (to.y - v.y) * k;
      v.zoom += (to.zoom - v.zoom) * k;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawMap(ctx, w, h, { ...scene, fresh }, v, t);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [scene]);

  /** Moves or zooms the page, and keeps some of the map on the screen */
  const change = (dx: number, dy: number, factor = 1, at?: { x: number; y: number }, now = false) => {
    const g = goal.current;
    const canvas = canvasRef.current;
    if (!g || !canvas || !scene) return;
    const before = g.zoom;
    g.zoom = Math.max(0.6, Math.min(9, g.zoom * factor));
    if (at) {
      // Whatever is under the finger stays under it
      const px = at.x - canvas.clientWidth / 2;
      const py = at.y - canvas.clientHeight / 2;
      g.x += px / before - px / g.zoom;
      g.y += py / before - py / g.zoom;
    }
    const b = mapBounds(scene.map);
    g.x = Math.max(b.x0, Math.min(b.x1, g.x - dx / g.zoom));
    g.y = Math.max(b.y0, Math.min(b.y1, g.y - dy / g.zoom));
    if (now) view.current = { ...g };
  };
  const changeRef = useRef(change);
  changeRef.current = change;
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const step = 70;
      const moves: Record<string, () => void> = {
        Tab: () => !e.repeat && closeRef.current(),
        Escape: () => closeRef.current(),
        ArrowLeft: () => changeRef.current(step, 0),
        KeyA: () => changeRef.current(step, 0),
        ArrowRight: () => changeRef.current(-step, 0),
        KeyD: () => changeRef.current(-step, 0),
        ArrowUp: () => changeRef.current(0, step),
        KeyW: () => changeRef.current(0, step),
        ArrowDown: () => changeRef.current(0, -step),
        KeyS: () => changeRef.current(0, -step),
        Equal: () => changeRef.current(0, 0, 1.25),
        Minus: () => changeRef.current(0, 0, 0.8),
      };
      const move = moves[e.code];
      if (!move) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      move();
    };
    window.addEventListener('keydown', onKey, true);
    const canvas = canvasRef.current;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      changeRef.current(0, 0, Math.exp(-e.deltaY * 0.0014), { x: e.clientX, y: e.clientY });
    };
    canvas?.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', onKey, true);
      canvas?.removeEventListener('wheel', onWheel);
    };
  }, []);

  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const onMove = (e: React.PointerEvent) => {
    const all = fingers.current;
    const was = all.get(e.pointerId);
    if (!was) return;
    const other = [...all].find(([id]) => id !== e.pointerId)?.[1];
    const now = { x: e.clientX, y: e.clientY };
    all.set(e.pointerId, now);
    if (!other) {
      change(now.x - was.x, now.y - was.y, 1, undefined, true);
      return;
    }
    const middle = { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 };
    const spread = (p: { x: number; y: number }) => Math.hypot(p.x - other.x, p.y - other.y) || 1;
    change((now.x - was.x) / 2, (now.y - was.y) / 2, spread(now) / spread(was), middle, true);
  };
  const lift = (e: React.PointerEvent) => fingers.current.delete(e.pointerId);

  if (!world || !scene) return null;
  const button =
    'pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.07] text-[#EFE9DB]/80 transition hover:bg-white/15 hover:text-white';
  const key: Array<[string, (c: CanvasRenderingContext2D) => void]> = [
    ['You', youIcon],
    ['Rest point', benchIcon],
    ['Closed gate', gateIcon],
    ['Not explored', unknownIcon],
  ];

  return (
    <div role="dialog" aria-label="Map" className="fixed inset-0 z-40 select-none overflow-hidden bg-[#080A12] text-[#EFE9DB]">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={onMove}
        onPointerUp={lift}
        onPointerCancel={lift}
      />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between bg-gradient-to-b from-[#080A12] to-transparent p-5 pb-8 [@media(max-height:460px)]:p-3"
        style={{ paddingTop: 'max(1.1rem, env(safe-area-inset-top))' }}
      >
        <div className="pl-1 pt-2 text-[13px] leading-5 text-[#EFE9DB]/70">
          Rooms {scene.map.rooms.length}/{Object.keys(world.def.rooms).length}
          <span className="px-2 opacity-50">·</span>
          Shards {world.progress.shards.length}/{world.def.shardsTotal}
        </div>
        <button onClick={onClose} aria-label="Close map" title="Close (Tab)" className={button}>
          <X className="h-4 w-4" />
        </button>
      </div>
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-[#080A12] to-transparent p-5 pt-8 [@media(max-height:460px)]:p-3"
        style={{ paddingBottom: 'max(1.1rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 pb-2 pl-1 text-[13px] text-[#EFE9DB]/70">
          {key.map(([name, draw]) => (
            <span key={name} className="flex items-center gap-1.5">
              <LegendIcon draw={draw} /> {name}
            </span>
          ))}
        </div>
        <div className="flex shrink-0 gap-2">
          <button onClick={() => change(0, 0, 0.75)} aria-label="Zoom out" className={button}>
            <Minus className="h-4 w-4" />
          </button>
          <button onClick={() => change(0, 0, 1.33)} aria-label="Zoom in" className={button}>
            <Plus className="h-4 w-4" />
          </button>
          <button
            onClick={() => {
              const [x, y] = scene.here.at;
              goal.current = { x, y, zoom: Math.max(3.4, goal.current?.zoom ?? 0) };
            }}
            aria-label="Find me"
            title="Find me"
            className={button}
          >
            <LocateFixed className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
