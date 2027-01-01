import { useEffect, useMemo, useRef } from 'react';
import { Globe, X } from 'lucide-react';
import { TILE_SIZE } from '../engine/constants';
import { activePad } from '../engine/gamepads';
import type { GameSimulation } from '../engine/simulation';
import { buildWorldMap, MAP_PLACES } from '../engine/worldMap';
import { drawMap, fitView, INK_TIME, inked, inkKey, type MapView } from '../render/mapRenderer';

interface AreaMapProps {
  sim: GameSimulation;
  onClose: () => void;
  /** Opens the map of the whole world instead */
  onWorld: () => void;
}

/** A quick look at the map of the area you are in, lying over the game. Any tap puts it away. */
export function AreaMap({ sim, onClose, onWorld }: AreaMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const world = sim.world;
  const scene = useMemo(() => {
    const biome = sim.level.room?.biome;
    if (!world || !biome) return null;
    const [x, y] = MAP_PLACES[sim.level.id] ?? [0, 0];
    const p = sim.player;
    return {
      map: buildWorldMap(world.def, world.progress, biome),
      here: {
        room: sim.level.id,
        at: [x + (p.x + p.w / 2) / TILE_SIZE, y + (p.y + p.h / 2) / TILE_SIZE] as [number, number],
      },
      home: world.progress.rest.room,
      clear: true,
    };
    // The game stands still while the map is open
  }, [world, sim]);

  const act = useRef({ onClose, onWorld });
  act.current = { onClose, onWorld };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !scene) return;
    const fresh = new Map<string, number>();
    for (const r of scene.map.rooms) if (!inked.has(inkKey(r))) fresh.set(r.id, 0);
    let view: MapView | null = null;
    let [w, h] = [0, 0];
    let held = true;
    let raf = 0;
    const start = performance.now();
    const frame = (now: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (!view || canvas.clientWidth !== w || canvas.clientHeight !== h) {
        w = canvas.clientWidth;
        h = canvas.clientHeight;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        view = fitView(scene.map, w, h, scene.here.at, w > 640 ? 250 : 64, 0.7);
      }
      const t = (now - start) / 1000;
      let i = 0;
      for (const id of fresh.keys()) {
        const k = Math.max(0, Math.min(1, (t - 0.1 - i++ * 0.12) / INK_TIME));
        fresh.set(id, k);
        if (k === 1) for (const r of scene.map.rooms) if (r.id === id) inked.add(inkKey(r));
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawMap(ctx, w, h, { ...scene, fresh }, view, t);
      const down = Boolean(activePad()?.buttons[0]?.pressed);
      if (down && !held) act.current.onWorld();
      held = down;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [scene]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const go = e.code === 'Tab' || e.code === 'Escape' ? act.current.onClose : e.code === 'Enter' || e.code === 'Space' ? act.current.onWorld : null;
      if (!go) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) go();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  if (!scene) return null;
  return (
    <div role="dialog" aria-label="Area map" className="fixed inset-0 z-40 select-none text-[#EFE9DB] portrait:bg-[#080A12]/85" onClick={onClose}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center gap-3 p-4"
        style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
      >
        <button
          onClick={(e) => {
            e.stopPropagation();
            onWorld();
          }}
          title="Whole world (Enter)"
          className="pointer-events-auto flex h-11 items-center gap-2 rounded-full border border-[#EFE9DB]/20 bg-[#080A12]/80 px-5 text-sm text-[#EFE9DB]/90 transition hover:border-[#EFE9DB]/45 hover:text-white"
        >
          <Globe className="h-4 w-4" /> Whole world
        </button>
        <button
          onClick={onClose}
          aria-label="Close map"
          title="Close (Tab)"
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#EFE9DB]/20 bg-[#080A12]/80 text-[#EFE9DB]/90 transition hover:border-[#EFE9DB]/45 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
