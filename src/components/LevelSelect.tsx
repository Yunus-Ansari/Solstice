import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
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
  | { kind: 'carousel' }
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
  numeral: string;
  title: string;
  accent: string;
  border: string;
  gradient: string;
  startIndex: number;
  endIndex: number;
}

const CAMPAIGN_CHAPTERS: ChapterDef[] = [
  {
    id: 'ch-1',
    numeral: 'CHAPTER I',
    title: 'Dawn Ruins',
    accent: '#FFD166',
    border: 'rgba(255, 209, 102, 0.34)',
    gradient: 'from-[#2D1E19] via-[#15172B] to-[#0E1224]',
    startIndex: 0,
    endIndex: 4,
  },
  {
    id: 'ch-2',
    numeral: 'CHAPTER II',
    title: 'Mirror Canyon',
    accent: '#38F2E6',
    border: 'rgba(56, 242, 230, 0.32)',
    gradient: 'from-[#102630] via-[#12182D] to-[#0D1222]',
    startIndex: 4,
    endIndex: 8,
  },
  {
    id: 'ch-3',
    numeral: 'CHAPTER III',
    title: 'Shattered Aqueduct',
    accent: '#C4B5FD',
    border: 'rgba(196, 181, 253, 0.32)',
    gradient: 'from-[#21183A] via-[#14162E] to-[#0D1122]',
    startIndex: 8,
    endIndex: 12,
  },
  {
    id: 'ch-4',
    numeral: 'CHAPTER IV',
    title: 'Eclipse Crown',
    accent: '#FDA4AF',
    border: 'rgba(253, 164, 175, 0.34)',
    gradient: 'from-[#301626] via-[#18152C] to-[#0D1020]',
    startIndex: 12,
    endIndex: 16,
  },
  {
    id: 'ch-5',
    numeral: 'CHAPTER V',
    title: 'Hollow Underworld',
    accent: '#38F2E6',
    border: 'rgba(56, 242, 230, 0.38)',
    gradient: 'from-[#0B1D2E] via-[#10142A] to-[#1A1026]',
    startIndex: 16,
    endIndex: 17,
  },
];

function BigChapterCard({
  chapter,
  previewLevel,
  clearedCount,
  totalCount,
  badge,
  onSelect,
}: {
  chapter: ChapterDef;
  previewLevel?: LevelData;
  clearedCount: number;
  totalCount: number;
  badge?: string;
  onSelect: () => void;
}) {
  const thumbRef = useRef<HTMLCanvasElement | null>(null);
  const pct = totalCount > 0 ? Math.round((clearedCount / totalCount) * 100) : 0;

  useEffect(() => {
    if (thumbRef.current && previewLevel) {
      renderLevelThumbnail(thumbRef.current, previewLevel);
    }
  }, [previewLevel]);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group relative flex h-[400px] w-[300px] shrink-0 snap-center flex-col overflow-hidden rounded-3xl border bg-gradient-to-b text-left transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_28px_64px_rgba(0,0,0,0.65)] sm:h-[450px] sm:w-[355px] ${chapter.gradient}`}
      style={{
        borderColor: chapter.border,
        boxShadow: '0 18px 44px rgba(0,0,0,0.48), inset 0 1px 0 rgba(255,255,255,0.08)',
      }}
    >
      {/* Full-bleed poster preview */}
      <div className="relative flex-1 overflow-hidden bg-[#070914]">
        {previewLevel && (
          <canvas
            ref={thumbRef}
            width={400}
            height={280}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D1122] via-[#0D1122]/35 to-transparent" />

        <div className="absolute top-4 left-4 flex items-center gap-2">
          <span
            className="rounded-full border px-3 py-1 text-[10px] font-mono-tech font-bold uppercase tracking-[0.22em] backdrop-blur-md"
            style={{
              borderColor: chapter.border,
              color: chapter.accent,
              backgroundColor: 'rgba(7, 10, 22, 0.72)',
            }}
          >
            {chapter.numeral}
          </span>
          {badge && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#FFD166]/45 bg-[#070A16]/75 px-2.5 py-1 text-[9px] font-mono-tech font-bold uppercase tracking-wider text-[#FFD166] backdrop-blur-md">
              <Sparkles className="h-2.5 w-2.5" />
              {badge}
            </span>
          )}
        </div>
      </div>

      {/* Minimal clean footer */}
      <div className="relative flex flex-col gap-4 p-6 pt-3">
        <div className="flex items-end justify-between gap-3">
          <h2 className="font-display text-2xl font-bold tracking-[0.1em] text-[#FFF7DF]">
            {chapter.title}
          </h2>
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-lg transition group-hover:scale-110"
            style={{ backgroundColor: chapter.accent, color: '#0B0E1D' }}
          >
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono-tech text-[#FFF3D6]/60">
            <span>{badge ? '1 Playable · 3 Soon' : `${clearedCount}/${totalCount} Cleared`}</span>
            <span style={{ color: chapter.accent }} className="font-bold">
              {pct}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${pct}%`, backgroundColor: chapter.accent }}
            />
          </div>
        </div>
      </div>
    </button>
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
  const [view, setView] = useState<ActiveView>({ kind: 'carousel' });
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const activeChapter =
    view.kind === 'chapter'
      ? CAMPAIGN_CHAPTERS.find((c) => c.id === view.id) ?? null
      : null;

  const scrollCarousel = (dir: -1 | 1) => {
    carouselRef.current?.scrollBy({ left: dir * 380, behavior: 'smooth' });
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-gradient-to-b from-[#0A0E22] via-[#11152C] to-[#171124] text-[#FFF3D6]">
      {/* Minimal Header */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-7">
        <div className="flex items-center gap-3.5">
          <button
            onClick={() => (view.kind === 'carousel' ? onBack() : setView({ kind: 'carousel' }))}
            className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#FFF3D6]/90 transition hover:border-[#FFD166]/60 hover:text-[#FFD166]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {view.kind === 'carousel' ? 'Menu' : 'Chapters'}
          </button>
          <h1 className="font-display text-xl font-bold tracking-[0.18em] text-[#FFF7DF] sm:text-2xl">
            {view.kind === 'chapter' && activeChapter
              ? activeChapter.title
              : view.kind === 'random'
              ? 'Random Sanctums'
              : view.kind === 'custom'
              ? 'Custom Creations'
              : 'Chapters'}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenSoundscapes}
            className="flex items-center gap-1.5 rounded-full border border-[#C4B5FD]/35 bg-[#C4B5FD]/10 px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-[#DDD6FE] transition hover:bg-[#C4B5FD]/20"
          >
            <Music className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {unlockedTracks.length}/{SOUNDSCAPE_TRACKS.length}
            </span>
          </button>
          {view.kind === 'carousel' && (
            <div className="hidden items-center gap-1.5 sm:flex">
              <button
                type="button"
                onClick={() => scrollCarousel(-1)}
                aria-label="Scroll left"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#FFF3D6]/85 transition hover:border-[#FFD166]/60 hover:text-[#FFD166]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollCarousel(1)}
                aria-label="Scroll right"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#FFF3D6]/85 transition hover:border-[#FFD166]/60 hover:text-[#FFD166]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Full-viewport Content */}
      {view.kind === 'carousel' && (
        <div className="flex flex-1 items-center overflow-hidden px-5 sm:px-8">
          <div
            ref={carouselRef}
            className="solstice-scroll flex w-full items-center gap-6 overflow-x-auto snap-x snap-mandatory py-6"
          >
            {CAMPAIGN_CHAPTERS.map((chapter) => {
              const slice = campaignLevels.slice(chapter.startIndex, chapter.endIndex);
              const clearedCount = slice.filter((l) => records[l.id]?.completed).length;
              return (
                <BigChapterCard
                  key={chapter.id}
                  chapter={chapter}
                  previewLevel={slice[0]}
                  clearedCount={clearedCount}
                  totalCount={chapter.id === 'ch-5' ? 4 : slice.length}
                  badge={chapter.id === 'ch-5' ? 'Preview' : undefined}
                  onSelect={() => setView({ kind: 'chapter', id: chapter.id })}
                />
              );
            })}

            {/* Random Sanctums Big Card */}
            <button
              type="button"
              onClick={() => setView({ kind: 'random' })}
              className="group relative flex h-[400px] w-[300px] shrink-0 snap-center flex-col justify-between overflow-hidden rounded-3xl border border-[#C4B5FD]/35 bg-gradient-to-b from-[#231942] via-[#141730] to-[#0D1022] p-6 text-left transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_28px_64px_rgba(0,0,0,0.65)] sm:h-[450px] sm:w-[355px]"
              style={{
                boxShadow: '0 18px 44px rgba(0,0,0,0.48), inset 0 1px 0 rgba(255,255,255,0.08)',
              }}
            >
              <div className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-[#C4B5FD]/15 blur-3xl" />
              <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[#C4B5FD]/40 bg-[#C4B5FD]/14 text-[#C4B5FD]">
                <Shuffle className="h-8 w-8" />
              </div>
              <div className="relative space-y-2">
                <span className="text-[10px] font-mono-tech font-bold uppercase tracking-[0.26em] text-[#C4B5FD]">
                  Endless Mode
                </span>
                <h2 className="font-display text-3xl font-bold tracking-[0.08em] text-[#FFF7DF]">
                  Random Sanctums
                </h2>
                <div className="pt-2 text-xs font-mono-tech font-bold text-[#C4B5FD]">
                  Open Generator →
                </div>
              </div>
            </button>

            {/* Custom Creations Big Card */}
            <button
              type="button"
              onClick={() => setView({ kind: 'custom' })}
              className="group relative flex h-[400px] w-[300px] shrink-0 snap-center flex-col justify-between overflow-hidden rounded-3xl border border-[#38F2E6]/32 bg-gradient-to-b from-[#0E2933] via-[#10182C] to-[#0B1020] p-6 text-left transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_28px_64px_rgba(0,0,0,0.65)] sm:h-[450px] sm:w-[355px]"
              style={{
                boxShadow: '0 18px 44px rgba(0,0,0,0.48), inset 0 1px 0 rgba(255,255,255,0.08)',
              }}
            >
              <div className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-[#38F2E6]/12 blur-3xl" />
              <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[#38F2E6]/40 bg-[#38F2E6]/14 text-[#38F2E6]">
                <Grid3x3 className="h-8 w-8" />
              </div>
              <div className="relative space-y-2">
                <span className="text-[10px] font-mono-tech font-bold uppercase tracking-[0.26em] text-[#38F2E6]">
                  Level Editor
                </span>
                <h2 className="font-display text-3xl font-bold tracking-[0.08em] text-[#FFF7DF]">
                  Custom Levels
                </h2>
                <div className="pt-2 text-xs font-mono-tech font-bold text-[#38F2E6]">
                  {customLevels.length} Saved →
                </div>
              </div>
            </button>

            {/* Locked Mystery Chapter VI Card */}
            <div className="flex h-[400px] w-[280px] shrink-0 snap-center flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-white/15 bg-white/[0.02] p-6 text-center sm:h-[450px] sm:w-[310px]">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-[#C4B5FD]/70">
                <Lock className="h-7 w-7" />
              </div>
              <div className="text-[10px] font-mono-tech font-bold uppercase tracking-[0.28em] text-[#C4B5FD]/70">
                Chapter VI
              </div>
              <h3 className="font-display text-2xl font-bold tracking-[0.12em] text-[#FFF3D6]/65">
                Coming Soon
              </h3>
            </div>
          </div>
        </div>
      )}

      {view.kind === 'chapter' && activeChapter && (
        <div className="solstice-scroll flex-1 overflow-y-auto px-6 py-8">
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

      {view.kind === 'random' && (
        <div className="flex flex-1 items-center justify-center p-6">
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

      {view.kind === 'custom' && (
        <div className="solstice-scroll flex-1 overflow-y-auto px-6 py-8">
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
