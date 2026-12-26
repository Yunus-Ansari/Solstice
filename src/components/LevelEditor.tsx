import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  Eraser,
  Moon,
  Play,
  Redo2,
  Save,
  Shuffle,
  Sun,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  GRID_COLS,
  GRID_ROWS,
  GRID_Y_OFFSET,
  INTERNAL_HEIGHT,
  INTERNAL_WIDTH,
  TILE_SIZE,
} from '../engine/constants';
import type { LevelData, Reality, TileType } from '../engine/types';
import { generateSmartLevel } from '../levels/generator';
import {
  cloneLevel,
  createEmptyGrid,
  deserializeLevelFromJson,
  serializeLevelToJson,
  validateLevel,
} from '../levels/levelSchema';
import { getPalette } from '../render/palettes';
import { drawParallaxBackdrop } from '../render/parallax';
import { drawTiles } from '../render/tileRenderer';
import { drawEnemyThumbnail } from '../render/enemyRenderer';

interface LevelEditorProps {
  initialLevel: LevelData | null;
  onTestPlay: (draft: LevelData) => void;
  onSaveLevel: (level: LevelData) => void;
  onBack: () => void;
}

interface PaletteItem {
  tile: TileType;
  label: string;
  swatch: string;
  group: 'Structure' | 'Hazards' | 'Enemies' | 'Mechanics' | 'Shards';
  hint: string;
}

const PALETTE: PaletteItem[] = [
  { tile: 'UNIVERSAL_SOLID', label: 'Universal', swatch: '#52495C', group: 'Structure', hint: 'Always solid' },
  { tile: 'SOLAR_SOLID', label: 'Solar Block', swatch: '#E6C28B', group: 'Structure', hint: 'Solid in Solar' },
  { tile: 'ECLIPSE_SOLID', label: 'Eclipse Block', swatch: '#2998A3', group: 'Structure', hint: 'Solid in Eclipse' },
  { tile: 'CRUMBLE_BLOCK', label: 'Crumble Bridge', swatch: '#A67A68', group: 'Structure', hint: 'Breaks after 0.48s' },
  { tile: 'BREAKABLE_WALL', label: 'Breakable Wall', swatch: '#4B3B5C', group: 'Structure', hint: 'Dash through to shatter open' },
  { tile: 'SWITCH_PLATE', label: 'Switch Plate', swatch: '#34D399', group: 'Mechanics', hint: 'Step on to unlock all Locked Gates' },
  { tile: 'LOCKED_GATE', label: 'Locked Gate', swatch: '#FFD166', group: 'Mechanics', hint: 'Opens when a Switch Plate is pressed' },
  { tile: 'PULL_RING', label: 'Pull Ring', swatch: '#38F2E6', group: 'Mechanics', hint: 'Mid-air boost ring: launches up & refills dash' },
  { tile: 'SOLAR_SPIKE', label: 'Solar Spike', swatch: '#FF7849', group: 'Hazards', hint: 'Spike / Eclipse Bounce' },
  { tile: 'ECLIPSE_SPIKE', label: 'Eclipse Spike', swatch: '#FF4E79', group: 'Hazards', hint: 'Spike / Solar Bounce' },
  { tile: 'SOLAR_SENTINEL', label: 'Solar Sentinel', swatch: '#FFD166', group: 'Enemies', hint: 'Lethal in Solar / ghost in Eclipse' },
  { tile: 'ECLIPSE_WRAITH', label: 'Eclipse Wraith', swatch: '#9D4EDD', group: 'Enemies', hint: 'Lethal in Eclipse / ghost in Solar' },
  { tile: 'SEEKER_WISP', label: 'Seeker Wisp', swatch: '#FB923C', group: 'Enemies', hint: 'Chases in Solar / freezes in Eclipse' },
  { tile: 'PRISM_TURRET', label: 'Prism Turret', swatch: '#C4B5FD', group: 'Enemies', hint: 'Fires orbs in Eclipse / ghost in Solar' },
  { tile: 'TIDE_JELLY', label: 'Tide Jelly', swatch: '#FF9F68', group: 'Enemies', hint: 'Oasis jelly in Solar / ghost in Eclipse' },
  { tile: 'WATER_ICE', label: 'Oasis / Ice', swatch: '#2AC4BC', group: 'Mechanics', hint: 'Water in Solar / Solid Ice in Eclipse' },
  { tile: 'THERMAL_UPDRAFT', label: 'Heat Updraft', swatch: '#FFE8A3', group: 'Mechanics', hint: 'Rising lift in Solar / calm in Eclipse' },
  { tile: 'CHECKPOINT', label: 'Checkpoint', swatch: '#FCD34D', group: 'Mechanics', hint: 'Mid-level respawn lantern' },
  { tile: 'PHASE_LOCK_ZONE', label: 'Phase Lock', swatch: '#B34D6B', group: 'Mechanics', hint: 'Blocks shifting' },
  { tile: 'DASH_ORB', label: 'Dash Orb', swatch: '#34D399', group: 'Mechanics', hint: 'Refills air dash' },
  { tile: 'AUDIO_RELIC', label: 'Audio Relic', swatch: '#C4B5FD', group: 'Mechanics', hint: 'Unlocks a Soundscape track when collected in play' },
  { tile: 'SPAWN', label: 'Spawn', swatch: '#8CE99A', group: 'Mechanics', hint: 'Start point (1)' },
  { tile: 'EXIT_PORTAL', label: 'Exit Portal', swatch: '#99F6E4', group: 'Mechanics', hint: 'Level goal' },
  { tile: 'SHARD_SOLAR', label: 'Solar Shard', swatch: '#FFD166', group: 'Shards', hint: 'Collect in Solar' },
  { tile: 'SHARD_ECLIPSE', label: 'Eclipse Shard', swatch: '#38F2E6', group: 'Shards', hint: 'Collect in Eclipse' },
  { tile: 'SHARD_UNIVERSAL', label: 'Omni Shard', swatch: '#FFFFFF', group: 'Shards', hint: 'Always collectible' },
];

export function createStarterCustomLevel(): LevelData {
  const tiles = createEmptyGrid(true);
  tiles[14][2] = 'SPAWN';
  tiles[15][1] = 'UNIVERSAL_SOLID';
  tiles[15][2] = 'UNIVERSAL_SOLID';
  tiles[15][3] = 'UNIVERSAL_SOLID';
  tiles[15][4] = 'UNIVERSAL_SOLID';
  tiles[14][9] = 'SOLAR_SOLID';
  tiles[14][10] = 'SOLAR_SOLID';
  tiles[14][11] = 'SOLAR_SOLID';
  tiles[13][15] = 'ECLIPSE_SOLID';
  tiles[13][16] = 'ECLIPSE_SOLID';
  tiles[13][17] = 'ECLIPSE_SOLID';
  tiles[11][16] = 'SHARD_ECLIPSE';
  tiles[12][25] = 'EXIT_PORTAL';
  tiles[13][24] = 'UNIVERSAL_SOLID';
  tiles[13][25] = 'UNIVERSAL_SOLID';
  tiles[13][26] = 'UNIVERSAL_SOLID';
  return {
    id: `custom-${Date.now()}`,
    name: 'Untitled Sanctum',
    subtitle: 'Custom level',
    startingReality: 'solar',
    cols: GRID_COLS,
    rows: GRID_ROWS,
    tiles,
    isCustom: true,
  };
}

export function LevelEditor({
  initialLevel,
  onTestPlay,
  onSaveLevel,
  onBack,
}: LevelEditorProps) {
  const [draft, setDraft] = useState<LevelData>(() =>
    initialLevel ? cloneLevel(initialLevel) : createStarterCustomLevel()
  );
  const [undoStack, setUndoStack] = useState<TileType[][][]>([]);
  const [redoStack, setRedoStack] = useState<TileType[][][]>([]);
  const [selectedTile, setSelectedTile] = useState<TileType>('SOLAR_SOLID');
  const [previewReality, setPreviewReality] = useState<Reality>(
    initialLevel?.startingReality ?? 'solar'
  );
  const [hoverCell, setHoverCell] = useState<{ col: number; row: number } | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [jsonModal, setJsonModal] = useState<'export' | 'import' | null>(null);
  const [jsonText, setJsonText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paintingRef = useRef<{ active: boolean; erase: boolean; snapshotPushed: boolean }>({
    active: false,
    erase: false,
    snapshotPushed: false,
  });

  const validation = useMemo(() => validateLevel(draft), [draft]);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 2600);
  }, []);

  const cloneGrid = (grid: TileType[][]): TileType[][] => grid.map((r) => [...r]);

  const pushUndo = useCallback((grid: TileType[][]) => {
    setUndoStack((prev) => [...prev.slice(-39), cloneGrid(grid)]);
    setRedoStack([]);
  }, []);

  const undo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r, cloneGrid(draft.tiles)]);
      setDraft((d) => ({ ...d, tiles: last }));
      return prev.slice(0, -1);
    });
  }, [draft.tiles]);

  const redo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setUndoStack((u) => [...u, cloneGrid(draft.tiles)]);
      setDraft((d) => ({ ...d, tiles: next }));
      return prev.slice(0, -1);
    });
  }, [draft.tiles]);

  // Keyboard shortcuts for editor (Undo/Redo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (jsonModal) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo, jsonModal]);

  // Render live editor canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pal = getPalette(previewReality);
    drawParallaxBackdrop(ctx, pal, previewReality, 0, INTERNAL_WIDTH / 2, INTERNAL_HEIGHT / 2);

    ctx.save();
    ctx.translate(0, GRID_Y_OFFSET);
    drawTiles(ctx, draft, pal, previewReality, 0, [], 0, { isThumbnail: false });
    // Render dual-reality enemy icons clearly in editor preview
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const t = draft.tiles[r][c];
        if (t === 'SOLAR_SENTINEL') {
          drawEnemyThumbnail(ctx, c * TILE_SIZE, r * TILE_SIZE, 'sentinel', previewReality);
        } else if (t === 'ECLIPSE_WRAITH') {
          drawEnemyThumbnail(ctx, c * TILE_SIZE, r * TILE_SIZE, 'wraith', previewReality);
        } else if (t === 'SEEKER_WISP') {
          drawEnemyThumbnail(ctx, c * TILE_SIZE, r * TILE_SIZE, 'seeker', previewReality);
        } else if (t === 'PRISM_TURRET') {
          drawEnemyThumbnail(ctx, c * TILE_SIZE, r * TILE_SIZE, 'turret', previewReality);
        } else if (t === 'TIDE_JELLY') {
          drawEnemyThumbnail(ctx, c * TILE_SIZE, r * TILE_SIZE, 'jelly', previewReality);
        }
      }
    }

    // Subtle crisp tile grid overlay
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 0; c <= GRID_COLS; c++) {
      const x = c * TILE_SIZE + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, GRID_ROWS * TILE_SIZE);
    }
    for (let r = 0; r <= GRID_ROWS; r++) {
      const y = r * TILE_SIZE + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(GRID_COLS * TILE_SIZE, y);
    }
    ctx.stroke();

    // Highlight spawn marker badge clearly
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (draft.tiles[r][c] === 'SPAWN') {
          ctx.strokeStyle = '#8CE99A';
          ctx.lineWidth = 2;
          ctx.strokeRect(c * TILE_SIZE + 4, r * TILE_SIZE + 4, TILE_SIZE - 8, TILE_SIZE - 8);
          ctx.fillStyle = '#8CE99A';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('P', c * TILE_SIZE + TILE_SIZE / 2, r * TILE_SIZE + 20);
        }
      }
    }

    // Hover highlight cursor
    if (hoverCell) {
      ctx.strokeStyle = '#FFD166';
      ctx.lineWidth = 2;
      ctx.strokeRect(
        hoverCell.col * TILE_SIZE + 1,
        hoverCell.row * TILE_SIZE + 1,
        TILE_SIZE - 2,
        TILE_SIZE - 2
      );
    }

    ctx.restore();
  }, [draft, previewReality, hoverCell]);

  const getCellFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * INTERNAL_WIDTH;
    const y = ((e.clientY - rect.top) / rect.height) * INTERNAL_HEIGHT - GRID_Y_OFFSET;
    const col = Math.floor(x / TILE_SIZE);
    const row = Math.floor(y / TILE_SIZE);
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
    return { col, row };
  };

  const paintCell = (col: number, row: number, erase: boolean) => {
    const target: TileType = erase ? 'EMPTY' : selectedTile;
    setDraft((prev) => {
      if (prev.tiles[row][col] === target) return prev;
      if (!paintingRef.current.snapshotPushed) {
        pushUndo(prev.tiles);
        paintingRef.current.snapshotPushed = true;
      }
      const nextTiles = cloneGrid(prev.tiles);
      // Keep Spawn unique automatically
      if (target === 'SPAWN') {
        for (let r = 0; r < GRID_ROWS; r++) {
          for (let c = 0; c < GRID_COLS; c++) {
            if (nextTiles[r][c] === 'SPAWN') nextTiles[r][c] = 'EMPTY';
          }
        }
      }
      nextTiles[row][col] = target;
      setIsDirty(true);
      return { ...prev, tiles: nextTiles };
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cell = getCellFromPointer(e);
    if (!cell) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const erase = e.button === 2 || selectedTile === 'EMPTY';
    paintingRef.current = { active: true, erase, snapshotPushed: false };
    paintCell(cell.col, cell.row, erase);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const cell = getCellFromPointer(e);
    setHoverCell(cell);
    if (paintingRef.current.active && cell) {
      paintCell(cell.col, cell.row, paintingRef.current.erase);
    }
  };

  const handlePointerUp = () => {
    paintingRef.current.active = false;
    paintingRef.current.snapshotPushed = false;
  };

  const handleSmartGenerate = () => {
    pushUndo(draft.tiles);
    const gen = generateSmartLevel({ difficulty: 'balanced', theme: 'mixed' });
    setDraft({
      ...gen,
      id: draft.id,
      isCustom: true,
      isRandom: false,
    });
    setPreviewReality(gen.startingReality);
    setIsDirty(true);
    showToast('ok', `Generated "${gen.name}" (${gen.randomSeed})!`);
  };

  const handleClear = () => {
    pushUndo(draft.tiles);
    setDraft((prev) => ({ ...prev, tiles: createEmptyGrid(true) }));
    setIsDirty(true);
    showToast('ok', 'Grid cleared (bordered).');
  };

  const handleSave = () => {
    if (!validation.valid) {
      showToast('err', validation.errors[0]);
      return;
    }
    const cleanName = draft.name.trim() || 'Untitled Sanctum';
    const saved: LevelData = {
      ...draft,
      name: cleanName,
      isCustom: true,
    };
    setDraft(saved);
    onSaveLevel(saved);
    setIsDirty(false);
    showToast('ok', `Saved "${cleanName}"!`);
  };

  const handleTestPlay = () => {
    if (!validation.valid) {
      showToast('err', validation.errors[0]);
      return;
    }
    onTestPlay(cloneLevel(draft));
  };

  const openExportModal = () => {
    setJsonError(null);
    setJsonText(serializeLevelToJson(draft));
    setJsonModal('export');
  };

  const openImportModal = () => {
    setJsonError(null);
    setJsonText('');
    setJsonModal('import');
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonText);
      showToast('ok', 'JSON copied to clipboard!');
    } catch {
      showToast('err', 'Clipboard unavailable — select & copy manually.');
    }
  };

  const handleConfirmImport = () => {
    const { level, error } = deserializeLevelFromJson(jsonText);
    if (error || !level) {
      setJsonError(error ?? 'Invalid level JSON.');
      return;
    }
    pushUndo(draft.tiles);
    setDraft(level);
    setPreviewReality(level.startingReality);
    setJsonModal(null);
    setIsDirty(true);
    showToast('ok', `Imported "${level.name}"!`);
  };

  const handleBackClick = () => {
    if (isDirty) {
      const ok = window.confirm('You have unsaved changes. Leave the editor and discard them?');
      if (!ok) return;
    }
    onBack();
  };

  const groups: Array<PaletteItem['group']> = ['Structure', 'Hazards', 'Enemies', 'Mechanics', 'Shards'];

  return (
    <div className="relative flex h-full w-full flex-col bg-[#0A0E1E] text-[#FFF3D6] overflow-hidden">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0E1328] px-3 py-2 md:px-4 md:py-2.5">
        <div className="flex items-center gap-2 md:gap-2.5">
          <button
            onClick={handleBackClick}
            className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-[#FFF3D6]/85 transition hover:border-[#FFD166]/60 hover:text-[#FFD166]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>

          <input
            id="solstice-level-name"
            name="levelName"
            type="text"
            value={draft.name}
            maxLength={32}
            onChange={(e) => {
              setIsDirty(true);
              setDraft((prev) => ({ ...prev, name: e.target.value }));
            }}
            aria-label="Level name"
            className="w-40 rounded-lg border border-white/15 bg-[#070A16] px-2.5 py-1.5 text-base font-semibold text-[#FFF3D6] outline-none focus:border-[#38F2E6]/65 sm:w-52 md:text-xs"
            placeholder="Level name..."
          />

          <button
            onClick={() => {
              const next: Reality = draft.startingReality === 'solar' ? 'eclipse' : 'solar';
              setDraft((prev) => ({ ...prev, startingReality: next }));
              setPreviewReality(next);
            }}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-mono-tech font-bold uppercase transition ${
              draft.startingReality === 'solar'
                ? 'border-[#FFD166]/55 bg-[#FFD166]/15 text-[#FFD166]'
                : 'border-[#38F2E6]/55 bg-[#38F2E6]/15 text-[#38F2E6]'
            }`}
            title="Starting reality when playing this level"
          >
            {draft.startingReality === 'solar' ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
            Start: {draft.startingReality}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={undo}
            disabled={undoStack.length === 0}
            title="Undo (Ctrl+Z)"
            className="rounded-lg border border-white/12 bg-white/5 p-1.5 text-[#FFF3D6]/85 transition hover:bg-white/10 disabled:opacity-30"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={redoStack.length === 0}
            title="Redo (Ctrl+Y)"
            className="rounded-lg border border-white/12 bg-white/5 p-1.5 text-[#FFF3D6]/85 transition hover:bg-white/10 disabled:opacity-30"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={handleSmartGenerate}
            title="Smart-generate a solvable random level base"
            className="flex items-center gap-1 rounded-lg border border-[#C4B5FD]/40 bg-[#C4B5FD]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#DDD6FE] transition hover:bg-[#C4B5FD]/22"
          >
            <Shuffle className="h-3.5 w-3.5" />
            Generate
          </button>
          <button
            onClick={handleClear}
            title="Clear grid"
            className="rounded-lg border border-white/12 bg-white/5 p-1.5 text-[#FFF3D6]/75 transition hover:border-rose-400/50 hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>

          <div className="mx-1 h-4 w-px bg-white/15" />

          <button
            onClick={openImportModal}
            className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-[#FFF3D6]/85 transition hover:bg-white/10"
          >
            <Upload className="h-3.5 w-3.5" />
            Import
          </button>
          <button
            onClick={openExportModal}
            className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-[#FFF3D6]/85 transition hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-1.5 rounded-lg border border-[#38F2E6]/45 bg-[#38F2E6]/12 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#38F2E6] transition hover:bg-[#38F2E6]/22"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>
          <button
            onClick={handleTestPlay}
            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#FFD166] to-[#E6A94B] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1D1214] shadow transition hover:brightness-110"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Test Play
          </button>
        </div>
      </div>

      {/* Main Editor Body — canvas on top on mobile portrait, classic left sidebar on desktop */}
      <div className="flex flex-1 flex-col-reverse min-h-0 md:flex-row">
        {/* Left Tile Palette (bottom scrollable drawer on mobile portrait) */}
        <aside className="solstice-scroll flex max-h-[36dvh] w-full shrink-0 flex-col gap-3 overflow-y-auto border-t border-white/10 bg-[#0D1224] p-3 md:max-h-none md:w-48 md:border-t-0 md:border-r">
          <button
            onClick={() => setSelectedTile('EMPTY')}
            className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
              selectedTile === 'EMPTY'
                ? 'border-[#FFD166] bg-[#FFD166]/15 text-[#FFD166]'
                : 'border-white/10 bg-white/5 text-[#FFF3D6]/75 hover:border-white/25'
            }`}
          >
            <Eraser className="h-3.5 w-3.5" />
            <span>
              Eraser <span className="hidden md:inline">(Right-Click)</span>
            </span>
          </button>

          {groups.map((group) => (
            <div key={group}>
              <div className="mb-1.5 text-[10px] font-mono-tech uppercase tracking-[0.2em] text-[#FFF3D6]/45">
                {group}
              </div>
              <div className="flex flex-col gap-1">
                {PALETTE.filter((p) => p.group === group).map((item) => {
                  const active = selectedTile === item.tile;
                  return (
                    <button
                      key={item.tile}
                      onClick={() => setSelectedTile(item.tile)}
                      title={item.hint}
                      className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition ${
                        active
                          ? 'border-[#38F2E6] bg-[#38F2E6]/12 text-[#E8FFFD]'
                          : 'border-white/8 bg-white/[0.03] text-[#FFF3D6]/80 hover:border-white/20 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-sm border border-white/30"
                        style={{ backgroundColor: item.swatch }}
                      />
                      <span className="truncate text-[11px] font-medium">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Preview Reality Switch */}
          <div className="mt-auto border-t border-white/10 pt-3">
            <div className="mb-1.5 text-[10px] font-mono-tech uppercase tracking-[0.2em] text-[#FFF3D6]/45">
              Canvas View
            </div>
            <div className="grid grid-cols-2 gap-1">
              <button
                onClick={() => setPreviewReality('solar')}
                className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[10px] font-bold uppercase ${
                  previewReality === 'solar'
                    ? 'bg-[#FFD166]/25 text-[#FFD166] border border-[#FFD166]/55'
                    : 'bg-white/5 text-[#FFF3D6]/60 border border-white/10'
                }`}
              >
                <Sun className="h-3 w-3" /> Solar
              </button>
              <button
                onClick={() => setPreviewReality('eclipse')}
                className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[10px] font-bold uppercase ${
                  previewReality === 'eclipse'
                    ? 'bg-[#38F2E6]/25 text-[#38F2E6] border border-[#38F2E6]/55'
                    : 'bg-white/5 text-[#FFF3D6]/60 border border-white/10'
                }`}
              >
                <Moon className="h-3 w-3" /> Eclipse
              </button>
            </div>
          </div>
        </aside>

        {/* Center Canvas Viewport */}
        <div className="relative flex flex-1 flex-col items-center justify-center bg-[#060812] p-4 min-w-0">
          <div className="relative aspect-[16/9] max-h-full w-full max-w-[960px] overflow-hidden rounded-xl border border-white/15 shadow-2xl">
            <canvas
              ref={canvasRef}
              width={INTERNAL_WIDTH}
              height={INTERNAL_HEIGHT}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onPointerLeave={() => {
                setHoverCell(null);
                handlePointerUp();
              }}
              onContextMenu={(e) => e.preventDefault()}
              className="block h-full w-full cursor-crosshair touch-none"
            />
          </div>

          {/* Status Strip */}
          <div className="mt-2.5 flex w-full max-w-[960px] flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tech">
            <div className="flex items-center gap-3">
              {validation.valid ? (
                <span className="flex items-center gap-1 text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Valid ({validation.shardCount} {validation.shardCount === 1 ? 'shard' : 'shards'})
                </span>
              ) : (
                <span className="flex items-center gap-1 text-rose-300">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {validation.errors[0]}
                </span>
              )}
              {hoverCell && (
                <span className="text-[#FFF3D6]/50">
                  Tile ({hoverCell.col}, {hoverCell.row})
                </span>
              )}
              <span className="text-[#FFF3D6]/40">
                {draft.cols}×{draft.rows}
              </span>
            </div>
            <span className="text-[#FFF3D6]/45">
              <span className="hidden md:inline">
                Left-drag: paint · Right-drag: erase · Esc in Test Play returns here
              </span>
              <span className="md:hidden">Tap/drag to paint · Use Eraser to remove</span>
            </span>
          </div>

          {/* Toast Notification */}
          {toast && (
            <div
              className={`absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold shadow-xl backdrop-blur-md ${
                toast.type === 'ok'
                  ? 'border-[#38F2E6]/50 bg-[#0B1F24]/90 text-[#38F2E6]'
                  : 'border-rose-400/50 bg-[#2A0E17]/90 text-rose-200'
              }`}
            >
              {toast.type === 'ok' ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5" />
              )}
              {toast.text}
            </div>
          )}
        </div>
      </div>

      {/* Export / Import JSON Modal */}
      {jsonModal && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060812]/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#101426] p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold tracking-wider text-[#FFF3D6]">
                {jsonModal === 'export' ? 'Export Level JSON' : 'Import Level JSON'}
              </h3>
              <button
                onClick={() => setJsonModal(null)}
                className="rounded-full p-1 text-[#FFF3D6]/60 hover:bg-white/10 hover:text-[#FFF3D6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              value={jsonText}
              onChange={(e) => {
                setJsonText(e.target.value);
                setJsonError(null);
              }}
              readOnly={jsonModal === 'export'}
              spellCheck={false}
              rows={12}
              placeholder={
                jsonModal === 'import' ? 'Paste exported SOLSTICE JSON here...' : undefined
              }
              className="solstice-scroll mt-3 w-full rounded-xl border border-white/15 bg-[#070A16] p-3 font-mono-tech text-[11px] text-[#E6FFFD] outline-none focus:border-[#38F2E6]/60"
            />
            {jsonError && (
              <div className="mt-2 flex items-center gap-1.5 text-xs text-rose-300">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {jsonError}
              </div>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setJsonModal(null)}
                className="rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-[#FFF3D6]/85 hover:bg-white/10"
              >
                Close
              </button>
              {jsonModal === 'export' ? (
                <button
                  onClick={() => void handleCopyJson()}
                  className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#38F2E6] to-[#2BC2C9] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#0B0E1D] hover:brightness-110"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy JSON
                </button>
              ) : (
                <button
                  onClick={handleConfirmImport}
                  className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#FFD166] to-[#E6A94B] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#1D1214] hover:brightness-110"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import Level
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
