import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Diamond,
  Grid3x3,
  Lock,
  Music,
  Pencil,
  Play,
  Plus,
  ShieldCheck,
  Shuffle,
  Skull,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import { SOUNDSCAPE_TRACKS, getTrackById } from '../audio/tracks';
import { getDailySeed } from '../levels/generator';
import type {
  GeneratorDifficulty,
  GeneratorTheme,
  LevelData,
  LevelRecord,
} from '../engine/types';
import { renderLevelThumbnail } from '../render/renderer';
import { formatTimeMs } from '../storage/storage';

interface LevelSelectProps {
  campaignLevels: LevelData[];
  customLevels: LevelData[];
  records: Record<string, LevelRecord>;
  unlockedTracks: string[];
  onPlayLevel: (level: LevelData, campaignIndex: number) => void;
  onGenerateRandom: (opts: {
    difficulty: GeneratorDifficulty;
    theme: GeneratorTheme;
    seed: string;
    size: 'compact' | 'scrolling';
  }) => void;
  onEditCustom: (level: LevelData) => void;
  onDeleteCustom: (levelId: string) => void;
  onCreateNew: () => void;
  onOpenSoundscapes: () => void;
  onBack: () => void;
}

type ActiveView =
  | { kind: 'map' }
  | { kind: 'chapter'; id: string }
  | { kind: 'random' }
  | { kind: 'custom' };

function countShards(level: LevelData): number {
  let count = 0;
  for (const row of level.tiles) {
    for (const t of row) {
      if (t === 'SHARD_SOLAR' || t === 'SHARD_ECLIPSE' || t === 'SHARD_UNIVERSAL') {
        count++;
      }
    }
  }
  return count;
}

function getDifficultyMeta(index?: number): { label: string; color: string } | null {
  if (index === undefined) return null;
  if (index <= 1) return { label: 'Easy', color: '#86EFAC' };
  if (index <= 5) return { label: 'Normal', color: '#38F2E6' };
  if (index <= 8) return { label: 'Hard', color: '#FDBA74' };
  if (index <= 11) return { label: 'Expert', color: '#FCA5A5' };
  return { label: 'Master', color: '#FDE047' };
}

function LevelCard({
  level,
  index,
  record,
  unlockedTracks,
  onPlay,
  onEdit,
  onDelete,
}: {
  level: LevelData;
  index?: number;
  record?: LevelRecord;
  unlockedTracks: string[];
  onPlay: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const thumbRef = useRef<HTMLCanvasElement | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const totalShards = countShards(level);
  const diffMeta = getDifficultyMeta(index);
  const relicTrack = level.audioRelicId ? getTrackById(level.audioRelicId) : null;
  const relicOwned = Boolean(level.audioRelicId && unlockedTracks.includes(level.audioRelicId));
  const medalColor =
    record?.medal === 'solar'
      ? '#FFD166'
      : record?.medal === 'eclipse'
      ? '#38F2E6'
      : '#E6A972';

  useEffect(() => {
    if (thumbRef.current) {
      renderLevelThumbnail(thumbRef.current, level);
    }
  }, [level]);

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#101426]/85 backdrop-blur-md transition hover:-translate-y-0.5 hover:border-[#FFD166]/45 hover:shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
      <button
        onClick={onPlay}
        aria-label={`Play ${level.name}`}
        className="relative aspect-[16/9] w-full overflow-hidden bg-[#070914] text-left"
      >
        <canvas
          ref={thumbRef}
          width={320}
          height={180}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/30">
          <div className="flex h-11 w-11 scale-90 items-center justify-center rounded-full bg-[#FFD166] text-[#1D1214] opacity-0 shadow-lg transition group-hover:scale-100 group-hover:opacity-100">
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          </div>
        </div>
        {record?.completed && (
          <div className="absolute top-2 right-2 flex items-center gap-1">
            {record.flawless && (
              <span
                title="Flawless (0 deaths)"
                className="flex h-5 w-5 items-center justify-center rounded-full border border-emerald-400/50 bg-[#0B0E1D]/85 text-emerald-300"
              >
                <ShieldCheck className="h-3 w-3" />
              </span>
            )}
            <div
              className="flex items-center gap-1 rounded-full border bg-[#0B0E1D]/80 px-2 py-0.5 text-[10px] font-mono-tech font-bold"
              style={{ borderColor: `${medalColor}70`, color: medalColor }}
            >
              <Award className="h-3 w-3" />
              {record.medal === 'solar' ? 'Gold' : record.medal === 'eclipse' ? 'Silver' : 'Clear'}
            </div>
          </div>
        )}
        {index !== undefined && (
          <div className="absolute top-2 left-2 flex items-center gap-1">
            <span className="rounded-full border border-[#FFD166]/35 bg-[#0B0E1D]/82 px-2 py-0.5 text-[10px] font-mono-tech font-bold text-[#FFD166]">
              {String(index + 1).padStart(2, '0')}
            </span>
            {diffMeta && (
              <span
                className="rounded-full border border-white/15 bg-[#0B0E1D]/78 px-1.5 py-0.5 text-[9px] font-mono-tech font-bold uppercase tracking-wider"
                style={{ color: diffMeta.color }}
              >
                {diffMeta.label}
              </span>
            )}
          </div>
        )}
        {level.isScrolling && (
          <div className="absolute right-2 bottom-2 rounded-full border border-white/15 bg-[#0B0E1D]/80 px-2 py-0.5 text-[9px] font-mono-tech text-[#E6FFFD]/80">
            {level.cols}×{level.rows}
          </div>
        )}
      </button>

      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-display text-sm font-bold tracking-[0.08em] text-[#FFF3D6]">
              {level.name}
            </h3>
            {level.subtitle && (
              <p className="mt-0.5 line-clamp-1 text-[11px] text-[#FFF3D6]/55">{level.subtitle}</p>
            )}
          </div>
          {relicTrack && (
            <span
              title={
                relicOwned
                  ? `Audio Relic collected: ${relicTrack.name}`
                  : `Contains Audio Relic: ${relicTrack.name}`
              }
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                relicOwned
                  ? 'border-[#38F2E6]/45 bg-[#38F2E6]/12 text-[#38F2E6]'
                  : 'border-white/20 bg-white/5 text-[#FFF3D6]/60'
              }`}
            >
              {relicOwned ? <CheckCircle2 className="h-3 w-3" /> : <Music className="h-3 w-3" />}
            </span>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-white/8 pt-2.5 text-[11px] font-mono-tech text-[#FFF3D6]/75">
          <span className="flex items-center gap-1" title="Best Time">
            <Timer className="h-3 w-3 text-[#FFD166]/85" />
            {formatTimeMs(record?.bestTimeMs ?? null)}
          </span>
          <span className="flex items-center gap-1" title="Lowest Deaths">
            <Skull className="h-3 w-3 text-rose-300/80" />
            {record?.lowestDeaths ?? '--'}
          </span>
          <span className="flex items-center gap-1" title="Shards">
            <Diamond className="h-3 w-3 fill-[#FFD166]/55 text-[#FFD166]" />
            {record?.maxShardsCollected ?? 0}/{totalShards}
          </span>
        </div>

        {level.isCustom && (onEdit || onDelete) && (
          <div className="mt-2.5 flex items-center gap-2 border-t border-white/8 pt-2.5">
            {onEdit && (
              <button
                onClick={onEdit}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/12 bg-white/5 py-1.5 text-[11px] font-medium text-[#FFF3D6]/85 transition hover:border-[#38F2E6]/50 hover:text-[#38F2E6]"
              >
                <Pencil className="h-3 w-3" />
                Edit
              </button>
            )}
            {onDelete &&
              (confirmDelete ? (
                <div className="flex flex-1 items-center gap-1">
                  <button
                    onClick={onDelete}
                    className="flex-1 rounded-lg bg-rose-500/85 py-1.5 text-[11px] font-bold text-white transition hover:bg-rose-500"
                  >
                    Delete
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-[11px] text-[#FFF3D6]/75"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmDelete(true)}
                  title="Delete custom level"
                  className="flex items-center justify-center rounded-lg border border-white/12 bg-white/5 px-2.5 py-1.5 text-[#FFF3D6]/60 transition hover:border-rose-400/50 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface ChapterDef {
  id: string;
  roman: string;
  title: string;
  realm: string;
  accent: string;
  glow: string;
  startIndex: number;
  endIndex: number;
  /** World map position in % (x, y) */
  mapX: number;
  mapY: number;
  isPreview?: boolean;
}

const CAMPAIGN_CHAPTERS: ChapterDef[] = [
  {
    id: 'ch-1',
    roman: 'I',
    title: 'Dawn Ruins',
    realm: 'Sunlit Temple · 01–04',
    accent: '#FFD166',
    glow: 'rgba(255, 209, 102, 0.35)',
    startIndex: 0,
    endIndex: 4,
    mapX: 11,
    mapY: 54,
  },
  {
    id: 'ch-2',
    roman: 'II',
    title: 'Mirror Canyon',
    realm: 'Shifted Oasis · 05–08',
    accent: '#38F2E6',
    glow: 'rgba(56, 242, 230, 0.35)',
    startIndex: 4,
    endIndex: 8,
    mapX: 29,
    mapY: 45,
  },
  {
    id: 'ch-3',
    roman: 'III',
    title: 'Shattered Aqueduct',
    realm: 'Sky Locks · 09–12',
    accent: '#C4B5FD',
    glow: 'rgba(196, 181, 253, 0.35)',
    startIndex: 8,
    endIndex: 12,
    mapX: 47,
    mapY: 54,
  },
  {
    id: 'ch-4',
    roman: 'IV',
    title: 'Eclipse Crown',
    realm: 'Sovereign Peak · 13–16',
    accent: '#FDA4AF',
    glow: 'rgba(253, 164, 175, 0.35)',
    startIndex: 12,
    endIndex: 16,
    mapX: 65,
    mapY: 45,
  },
  {
    id: 'ch-5',
    roman: 'V',
    title: 'Hollow Underworld',
    realm: 'Subterranean Caverns · 17–20',
    accent: '#2DD4BF',
    glow: 'rgba(45, 212, 191, 0.4)',
    startIndex: 16,
    endIndex: 20,
    mapX: 83,
    mapY: 54,
  },
];

function ChapterPreviewThumb({ level }: { level?: LevelData }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current && level) {
      renderLevelThumbnail(ref.current, level);
    }
  }, [level]);
  return (
    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-white/12 bg-[#070914]">
      <canvas ref={ref} width={480} height={270} className="block h-full w-full" />
    </div>
  );
}

export function LevelSelect({
  campaignLevels,
  customLevels,
  records,
  unlockedTracks,
  onPlayLevel,
  onGenerateRandom,
  onEditCustom,
  onDeleteCustom,
  onCreateNew,
  onOpenSoundscapes,
  onBack,
}: LevelSelectProps) {
  const [difficulty, setDifficulty] = useState<GeneratorDifficulty>('balanced');
  const [theme, setTheme] = useState<GeneratorTheme>('mixed');
  const [worldSize, setWorldSize] = useState<'compact' | 'scrolling'>('scrolling');
  const [seed, setSeed] = useState('');
  const [view, setView] = useState<ActiveView>({ kind: 'map' });
  const [selectedMapId, setSelectedMapId] = useState<string>('ch-1');

  const activeChapter =
    view.kind === 'chapter'
      ? CAMPAIGN_CHAPTERS.find((c) => c.id === view.id) ?? null
      : null;

  const selectedChapter =
    CAMPAIGN_CHAPTERS.find((c) => c.id === selectedMapId) ?? CAMPAIGN_CHAPTERS[0];
  const selectedSlice = campaignLevels.slice(
    selectedChapter.startIndex,
    selectedChapter.endIndex
  );
  const selectedCleared = selectedSlice.filter((l) => records[l.id]?.completed).length;

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[radial-gradient(ellipse_80%_70%_at_50%_18%,rgba(56,242,230,0.08),transparent_55%),radial-gradient(ellipse_60%_50%_at_18%_80%,rgba(255,209,102,0.08),transparent_55%),linear-gradient(180deg,#080B1A_0%,#0E1228_52%,#140F22_100%)] text-[#FFF3D6]">
      {/* Subtle orbital celestial rings behind World Map */}
      {view.kind === 'map' && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute top-1/2 left-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.04]" />
          <div className="absolute top-1/2 left-1/2 h-[820px] w-[820px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.03]" />
          <div className="absolute top-1/2 left-1/2 h-[1120px] w-[1120px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.02]" />
        </div>
      )}

      {/* Minimal Header */}
      <div className="relative z-10 flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-7">
        <div className="flex items-center gap-3.5">
          <button
            onClick={() => (view.kind === 'map' ? onBack() : setView({ kind: 'map' }))}
            className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#FFF3D6]/90 transition hover:border-[#FFD166]/60 hover:text-[#FFD166]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {view.kind === 'map' ? 'Menu' : 'World Map'}
          </button>
          <h1 className="font-display text-xl font-bold tracking-[0.2em] text-[#FFF7DF] sm:text-2xl">
            {view.kind === 'chapter' && activeChapter
              ? activeChapter.title
              : view.kind === 'random'
              ? 'Random Sanctums'
              : view.kind === 'custom'
              ? 'Custom Levels'
              : 'World Map'}
          </h1>
        </div>

        <button
          onClick={onOpenSoundscapes}
          className="flex items-center gap-1.5 rounded-full border border-[#C4B5FD]/35 bg-[#C4B5FD]/10 px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-[#DDD6FE] transition hover:bg-[#C4B5FD]/20"
        >
          <Music className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">
            {unlockedTracks.length}/{SOUNDSCAPE_TRACKS.length}
          </span>
        </button>
      </div>

      {/* VIEW 1: TRUE GAME WORLD MAP (Star-Chart Constellation Path — zero Netflix cards!) */}
      {view.kind === 'map' && (
        <div className="relative z-10 flex flex-1 flex-col justify-between gap-4 overflow-y-auto px-5 py-6 sm:px-8 lg:flex-row lg:items-center lg:gap-8">
          {/* Constellation Star-Chart — scales up generously on large desktop monitors, compact on small screens */}
          <div className="relative flex min-h-[260px] flex-1 flex-col justify-center">
            <div className="relative mx-auto h-[260px] w-full max-w-[780px] sm:h-[340px] lg:h-[460px] lg:max-w-[1040px] xl:h-[520px] xl:max-w-[1160px]">
              {/* Winding Constellation SVG Path */}
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="solstice-path-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#FFD166" stopOpacity="0.85" />
                    <stop offset="35%" stopColor="#38F2E6" stopOpacity="0.75" />
                    <stop offset="68%" stopColor="#C4B5FD" stopOpacity="0.75" />
                    <stop offset="100%" stopColor="#2DD4BF" stopOpacity="0.6" />
                  </linearGradient>
                </defs>
                <path
                  d="M 11 54 C 20 54, 21 45, 29 45 C 37 45, 39 54, 47 54 C 55 54, 57 45, 65 45 C 73 45, 75 54, 83 54 L 94 46"
                  fill="none"
                  stroke="url(#solstice-path-grad)"
                  strokeWidth="0.6"
                  strokeDasharray="1.8 1.5"
                />
              </svg>

              {/* Playable Chapter Nodes */}
              {CAMPAIGN_CHAPTERS.map((chapter) => {
                const isSelected = selectedChapter.id === chapter.id;
                const slice = campaignLevels.slice(chapter.startIndex, chapter.endIndex);
                const cleared = slice.filter((l) => records[l.id]?.completed).length;

                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        setView({ kind: 'chapter', id: chapter.id });
                      } else {
                        setSelectedMapId(chapter.id);
                      }
                    }}
                    style={{
                      left: `${chapter.mapX}%`,
                      top: `${chapter.mapY}%`,
                    }}
                    className="gp-world-node group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-2 rounded-full outline-none focus:outline-none"
                  >
                    <span
                      className={`gp-world-medallion relative flex h-12 w-12 items-center justify-center rounded-full border-2 font-display text-base font-bold transition duration-200 sm:h-16 sm:w-16 sm:text-xl lg:h-20 lg:w-20 lg:text-2xl ${
                        isSelected ? 'scale-115' : 'hover:scale-110'
                      }`}
                      style={{
                        borderColor: chapter.accent,
                        color: isSelected ? '#080B1A' : chapter.accent,
                        backgroundColor: isSelected ? chapter.accent : 'rgba(10, 14, 30, 0.92)',
                        boxShadow: isSelected
                          ? `0 0 34px ${chapter.glow}, 0 0 0 6px rgba(255,255,255,0.08)`
                          : `0 0 18px ${chapter.glow}`,
                      }}
                    >
                      {chapter.roman}
                      {chapter.isPreview && (
                        <Sparkles className="absolute -top-1.5 -right-1.5 h-4 w-4 text-[#FFD166]" />
                      )}
                    </span>
                    <span
                      className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-mono-tech font-bold uppercase tracking-wider transition ${
                        isSelected
                          ? 'bg-[#070A16]/90 text-[#FFF7DF]'
                          : 'bg-[#070A16]/60 text-[#FFF3D6]/70 group-hover:text-[#FFF7DF]'
                      }`}
                    >
                      {chapter.title}
                    </span>
                    <span className="text-[9px] font-mono-tech text-[#FFF3D6]/45">
                      {chapter.isPreview ? 'Preview' : `${cleared}/${slice.length}`}
                    </span>
                  </button>
                );
              })}

              {/* Future Locked VI Node */}
              <div
                style={{ left: '94%', top: '46%' }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1.5 opacity-55"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-white/30 bg-[#0A0E1F]/80 text-[#C4B5FD] sm:h-12 sm:w-12">
                  <Lock className="h-4 w-4" />
                </span>
                <span className="whitespace-nowrap text-[9px] font-mono-tech uppercase tracking-wider text-[#FFF3D6]/50">
                  Soon
                </span>
              </div>
            </div>

            {/* Bottom Utility Mode Pills (Daily, Random & Custom) */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() =>
                  onGenerateRandom({
                    difficulty: 'balanced',
                    theme: 'mixed',
                    seed: getDailySeed(),
                    size: 'scrolling',
                  })
                }
                className="flex items-center gap-2 rounded-full border border-[#FFD166]/40 bg-[#2A1F14]/85 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#FFD166] shadow-lg transition hover:border-[#FFD166]/80 hover:bg-[#3A2B18]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Daily Trial ({getDailySeed()})
              </button>
              <button
                type="button"
                onClick={() => setView({ kind: 'random' })}
                className="flex items-center gap-2 rounded-full border border-[#C4B5FD]/35 bg-[#191432]/85 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#DDD6FE] shadow-lg transition hover:border-[#C4B5FD]/70 hover:bg-[#241B4A]"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Random Sanctums
              </button>
              <button
                type="button"
                onClick={() => setView({ kind: 'custom' })}
                className="flex items-center gap-2 rounded-full border border-[#38F2E6]/35 bg-[#0D232E]/85 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#38F2E6] shadow-lg transition hover:border-[#38F2E6]/70 hover:bg-[#133240]"
              >
                <Grid3x3 className="h-3.5 w-3.5" />
                Custom Levels ({customLevels.length})
              </button>
            </div>
          </div>

          {/* Crisp 16:9 Selected Chapter Inspection Panel (ZERO stretching!) */}
          <aside className="mx-auto w-full max-w-md shrink-0 rounded-3xl border border-white/12 bg-[#0D1124]/92 p-5 shadow-2xl backdrop-blur-md lg:mx-0 lg:w-[400px] xl:w-[430px] lg:p-6">
            <ChapterPreviewThumb level={selectedSlice[0]} />

            <div className="mt-4 flex items-center justify-between gap-2">
              <span
                className="text-[10px] font-mono-tech font-bold uppercase tracking-[0.26em]"
                style={{ color: selectedChapter.accent }}
              >
                Chapter {selectedChapter.roman}
              </span>
              <span className="text-[10px] font-mono-tech text-[#FFF3D6]/55">
                {selectedChapter.isPreview
                  ? '1 Playable · 3 Soon'
                  : `${selectedCleared}/${selectedSlice.length} Cleared`}
              </span>
            </div>

            <h2 className="mt-1 font-display text-2xl font-bold tracking-[0.1em] text-[#FFF7DF]">
              {selectedChapter.title}
            </h2>
            <p className="mt-0.5 text-xs text-[#FFF3D6]/55">{selectedChapter.realm}</p>

            <button
              type="button"
              onClick={() => setView({ kind: 'chapter', id: selectedChapter.id })}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-xs font-extrabold uppercase tracking-[0.18em] text-[#080B1A] shadow-lg transition hover:brightness-110 active:scale-[0.99]"
              style={{ backgroundColor: selectedChapter.accent }}
            >
              <Play className="h-4 w-4 fill-current" />
              Enter Chapter {selectedChapter.roman}
            </button>
          </aside>
        </div>
      )}

      {/* VIEW 2: CHAPTER LEVEL GRID */}
      {view.kind === 'chapter' && activeChapter && (
        <div className="solstice-scroll relative z-10 flex-1 overflow-y-auto px-6 py-8">
          <div className="mx-auto max-w-6xl">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {campaignLevels
                .slice(activeChapter.startIndex, activeChapter.endIndex)
                .map((lvl, localIdx) => {
                  const globalIdx = activeChapter.startIndex + localIdx;
                  return (
                    <LevelCard
                      key={lvl.id}
                      level={lvl}
                      index={globalIdx}
                      record={records[lvl.id]}
                      unlockedTracks={unlockedTracks}
                      onPlay={() => onPlayLevel(lvl, globalIdx)}
                    />
                  );
                })}

              {activeChapter.id === 'ch-5' &&
                ['18 · Sunken Catacombs', '19 · Abyssal Vault', '20 · Tide Leviathan'].map(
                  (label) => (
                    <div
                      key={label}
                      className="flex min-h-[210px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-4 text-center"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#38F2E6]/70">
                        <Lock className="h-4 w-4" />
                      </div>
                      <div className="font-display text-xs font-bold tracking-[0.12em] text-[#FFF3D6]/70">
                        {label}
                      </div>
                      <div className="text-[10px] font-mono-tech uppercase tracking-wider text-[#FFF3D6]/40">
                        Coming Soon
                      </div>
                    </div>
                  )
                )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: RANDOM GENERATOR */}
      {view.kind === 'random' && (
        <div className="relative z-10 flex flex-1 items-center justify-center p-6">
          <section className="w-full max-w-2xl rounded-3xl border border-[#C4B5FD]/35 bg-gradient-to-br from-[#1C163B]/95 via-[#131732]/95 to-[#101C32]/95 p-6 shadow-2xl sm:p-8">
            <div className="flex flex-col gap-5">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono-tech font-bold uppercase tracking-[0.22em] text-[#C4B5FD]">
                  <Shuffle className="h-4 w-4" />
                  Smart Random Generator
                </div>
                <p className="mt-1.5 text-sm text-[#FFF3D6]/65">
                  Creates a reachability-verified world with a shareable seed.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <select
                  id="solstice-random-difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as GeneratorDifficulty)}
                  className="w-full rounded-xl border border-white/15 bg-[#0A0E1F] px-3.5 py-2.5 text-sm text-[#FFF3D6] outline-none focus:border-[#C4B5FD]"
                >
                  <option value="gentle">Difficulty: Gentle</option>
                  <option value="balanced">Difficulty: Balanced</option>
                  <option value="trial">Difficulty: Trial</option>
                </select>

                <select
                  id="solstice-random-theme"
                  value={theme}
                  onChange={(e) => setTheme(e.target.value as GeneratorTheme)}
                  className="w-full rounded-xl border border-white/15 bg-[#0A0E1F] px-3.5 py-2.5 text-sm text-[#FFF3D6] outline-none focus:border-[#C4B5FD]"
                >
                  <option value="mixed">Theme: Mixed</option>
                  <option value="stepping">Sky Stepping</option>
                  <option value="bounce">Bounce Vaults</option>
                  <option value="chimney">Wall Chimneys</option>
                  <option value="phaselock">Phase-Lock</option>
                </select>

                <select
                  id="solstice-random-size"
                  value={worldSize}
                  onChange={(e) => setWorldSize(e.target.value as 'compact' | 'scrolling')}
                  className="w-full rounded-xl border border-white/15 bg-[#0A0E1F] px-3.5 py-2.5 text-sm text-[#FFF3D6] outline-none focus:border-[#38F2E6]"
                >
                  <option value="scrolling">Size: Scrolling (54×17)</option>
                  <option value="compact">Size: Compact (30×17)</option>
                </select>

                <input
                  id="solstice-random-seed"
                  type="text"
                  maxLength={12}
                  value={seed}
                  onChange={(e) => setSeed(e.target.value.toUpperCase())}
                  placeholder="Seed (optional)"
                  className="w-full rounded-xl border border-white/15 bg-[#0A0E1F] px-3.5 py-2.5 font-mono-tech text-sm text-[#E6FFFD] placeholder:text-[#FFF3D6]/35 outline-none focus:border-[#38F2E6]"
                />
              </div>

              <button
                onClick={() => onGenerateRandom({ difficulty, theme, seed, size: worldSize })}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#C4B5FD] to-[#8B7BFF] py-3.5 text-sm font-extrabold uppercase tracking-wider text-[#0E0A1F] shadow-lg transition hover:brightness-110 active:scale-[0.99]"
              >
                <Shuffle className="h-4 w-4" />
                Generate &amp; Play
              </button>
            </div>
          </section>
        </div>
      )}

      {/* VIEW 4: CUSTOM LEVELS */}
      {view.kind === 'custom' && (
        <div className="solstice-scroll relative z-10 flex-1 overflow-y-auto px-6 py-8">
          <div className="mx-auto max-w-6xl space-y-6">
            <div className="flex justify-end">
              <button
                onClick={onCreateNew}
                className="flex items-center gap-2 rounded-full border border-[#38F2E6]/45 bg-[#38F2E6]/12 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#38F2E6] transition hover:bg-[#38F2E6]/22"
              >
                <Plus className="h-4 w-4" />
                Create New Level
              </button>
            </div>

            {customLevels.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/15 bg-white/[0.02] py-20 text-center">
                <Grid3x3 className="h-10 w-10 text-[#38F2E6]/50" />
                <p className="mt-3 text-base text-[#FFF3D6]/70">No custom levels yet</p>
                <button
                  onClick={onCreateNew}
                  className="mt-4 rounded-full border border-[#38F2E6]/45 bg-[#38F2E6]/10 px-5 py-2 text-xs font-semibold text-[#38F2E6] transition hover:bg-[#38F2E6]/20"
                >
                  Open Level Editor
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {customLevels.map((lvl) => (
                  <LevelCard
                    key={lvl.id}
                    level={lvl}
                    record={records[lvl.id]}
                    unlockedTracks={unlockedTracks}
                    onPlay={() => onPlayLevel(lvl, -1)}
                    onEdit={() => onEditCustom(lvl)}
                    onDelete={() => onDeleteCustom(lvl.id)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
