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

function getDifficultyMeta(index?: number): { label: string; color: string; bg: string } | null {
  if (index === undefined) return null;
  if (index <= 1) return { label: 'Easy', color: '#86EFAC', bg: 'rgba(134, 239, 172, 0.14)' };
  if (index <= 5) return { label: 'Normal', color: '#38F2E6', bg: 'rgba(56, 242, 230, 0.14)' };
  if (index <= 8) return { label: 'Hard', color: '#FDBA74', bg: 'rgba(253, 186, 116, 0.14)' };
  if (index <= 11) return { label: 'Expert', color: '#FCA5A5', bg: 'rgba(252, 165, 165, 0.16)' };
  return { label: 'Master', color: '#FDE047', bg: 'rgba(253, 224, 71, 0.18)' };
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
      {/* Live Canvas Thumbnail */}
      <button
        onClick={onPlay}
        aria-label={`Play ${level.name}${level.subtitle ? ` — ${level.subtitle}` : ''}`}
        className="relative aspect-[16/9] w-full overflow-hidden bg-[#070914] text-left"
      >
        <canvas ref={thumbRef} width={320} height={180} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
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
              {record.medal === 'solar'
                ? 'Gold'
                : record.medal === 'eclipse'
                  ? 'Silver'
                  : 'Clear'}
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
                className="rounded-full border border-white/15 px-1.5 py-0.5 text-[9px] font-mono-tech font-bold uppercase tracking-wider backdrop-blur-sm"
                style={{ color: diffMeta.color, backgroundColor: 'rgba(11, 14, 29, 0.78)' }}
              >
                {diffMeta.label}
              </span>
            )}
          </div>
        )}
        {level.isScrolling && (
          <div className="absolute bottom-2 right-2 rounded-full border border-white/15 bg-[#0B0E1D]/80 px-2 py-0.5 text-[9px] font-mono-tech text-[#E6FFFD]/80">
            {level.cols}×{level.rows}
          </div>
        )}
      </button>

      {/* Details */}
      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold tracking-[0.08em] text-[#FFF3D6] truncate">
              {level.name}
            </h3>
            {level.subtitle && (
              <p className="mt-0.5 text-[11px] text-[#FFF3D6]/55 line-clamp-1">{level.subtitle}</p>
            )}
          </div>
          {relicTrack && (
            <span
              title={
                relicOwned
                  ? `Audio Relic collected: ${relicTrack.name}`
                  : `Contains Audio Relic: ${relicTrack.name}`
              }
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${relicOwned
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

        {/* Custom level management buttons */}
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
  tagline: string;
  accent: string;
  border: string;
  glow: string;
  gradient: string;
  startIndex: number;
  endIndex: number; // exclusive
}

const CAMPAIGN_CHAPTERS: ChapterDef[] = [
  {
    id: 'ch-1',
    numeral: 'CHAPTER I',
    title: 'Dawn Ruins',
    tagline: 'Awaken the lantern, freeze oasis pools, and cross the desert causeways.',
    accent: '#FFD166',
    border: 'rgba(255, 209, 102, 0.30)',
    glow: 'rgba(255, 209, 102, 0.08)',
    gradient: 'from-[#2A1D19]/90 via-[#15172B]/92 to-[#101426]/95',
    startIndex: 0,
    endIndex: 4,
  },
  {
    id: 'ch-2',
    numeral: 'CHAPTER II',
    title: 'Mirror Canyon',
    tagline: 'Alternating reality corridors, crumbling bridges, and shifting vaults.',
    accent: '#38F2E6',
    border: 'rgba(56, 242, 230, 0.28)',
    glow: 'rgba(56, 242, 230, 0.07)',
    gradient: 'from-[#10252E]/90 via-[#12182D]/92 to-[#0E1324]/95',
    startIndex: 4,
    endIndex: 8,
  },
  {
    id: 'ch-3',
    numeral: 'CHAPTER III',
    title: 'Shattered Aqueduct',
    tagline: 'Phase-locks silence your lantern across high updrafts and ancient arches.',
    accent: '#C4B5FD',
    border: 'rgba(196, 181, 253, 0.28)',
    glow: 'rgba(196, 181, 253, 0.07)',
    gradient: 'from-[#1E1736]/90 via-[#14162E]/92 to-[#0E1224]/95',
    startIndex: 8,
    endIndex: 12,
  },
  {
    id: 'ch-4',
    numeral: 'CHAPTER IV',
    title: 'Eclipse Crown',
    tagline: 'Master trials ascending toward the Eclipse Sovereign.',
    accent: '#FDA4AF',
    border: 'rgba(253, 164, 175, 0.30)',
    glow: 'rgba(253, 164, 175, 0.07)',
    gradient: 'from-[#2C1624]/90 via-[#18152C]/92 to-[#0E1122]/95',
    startIndex: 12,
    endIndex: 16,
  },
  {
    id: 'ch-5',
    numeral: 'CHAPTER V',
    title: 'Hollow Underworld',
    tagline: 'Subterranean caverns, drop shafts & the Tide Leviathan ahead.',
    accent: '#38F2E6',
    border: 'rgba(56, 242, 230, 0.35)',
    glow: 'rgba(56, 242, 230, 0.08)',
    gradient: 'from-[#0A192A]/95 via-[#10142A]/95 to-[#1A1026]/95',
    startIndex: 16,
    endIndex: 17,
  },
];

function ChapterPosterCard({
  chapter,
  previewLevel,
  clearedCount,
  totalCount,
  isPreview,
  onSelect,
}: {
  chapter: ChapterDef;
  previewLevel?: LevelData;
  clearedCount: number;
  totalCount: number;
  isPreview?: boolean;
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
      className={`group relative flex w-[285px] shrink-0 snap-center flex-col overflow-hidden rounded-3xl border bg-gradient-to-br text-left transition duration-300 hover:-translate-y-1 hover:shadow-[0_22px_56px_rgba(0,0,0,0.58)] sm:w-[320px] ${chapter.gradient}`}
      style={{
        borderColor: chapter.border,
        boxShadow: '0 14px 36px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08)',
      }}
    >
      {/* Top Preview Banner */}
      <div className="relative h-40 w-full overflow-hidden bg-[#070914]">
        {previewLevel && (
          <canvas
            ref={thumbRef}
            width={360}
            height={200}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E1D] via-[#0B0E1D]/30 to-transparent" />
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span
            className="rounded-full border px-2.5 py-0.5 text-[10px] font-mono-tech font-bold uppercase tracking-[0.2em] backdrop-blur-md"
            style={{
              borderColor: chapter.border,
              color: chapter.accent,
              backgroundColor: 'rgba(7, 10, 22, 0.72)',
            }}
          >
            {chapter.numeral}
          </span>
          {isPreview && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#FFD166]/40 bg-[#070A16]/75 px-2 py-0.5 text-[9px] font-mono-tech font-bold uppercase tracking-wider text-[#FFD166] backdrop-blur-md">
              <Sparkles className="h-2.5 w-2.5" />
              New
            </span>
          )}
        </div>
        <div
          className="absolute right-3 bottom-3 flex h-10 w-10 items-center justify-center rounded-full shadow-lg transition group-hover:scale-110"
          style={{ backgroundColor: chapter.accent, color: '#0B0E1D' }}
        >
          <Play className="ml-0.5 h-4 w-4 fill-current" />
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div>
          <h2 className="font-display text-xl font-bold tracking-[0.1em] text-[#FFF7DF]">
            {chapter.title}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#FFF3D6]/62">
            {chapter.tagline}
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono-tech">
            <span className="text-[#FFF3D6]/55">
              {isPreview ? '1 Playable · 3 Soon' : `${clearedCount}/${totalCount} Cleared`}
            </span>
            <span style={{ color: chapter.accent }} className="font-bold">
              Open →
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
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const activeChapter = activeChapterId
    ? CAMPAIGN_CHAPTERS.find((c) => c.id === activeChapterId) ?? null
    : null;

  const scrollCarousel = (dir: -1 | 1) => {
    carouselRef.current?.scrollBy({ left: dir * 340, behavior: 'smooth' });
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-gradient-to-b from-[#0C1026] via-[#13162D] to-[#1B1325] text-[#FFF3D6]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-6 py-4">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#FFF3D6]/90 transition hover:border-[#FFD166]/60 hover:text-[#FFD166]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-[0.16em] text-[#FFF3D6]">
              Levels
            </h1>
            <p className="text-[11px] text-[#FFF3D6]/55">
              Handcrafted trials, smart random sanctums, or your custom creations
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenSoundscapes}
            className="flex items-center gap-1.5 rounded-full border border-[#C4B5FD]/40 bg-[#C4B5FD]/10 px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-[#DDD6FE] transition hover:bg-[#C4B5FD]/20"
          >
            <Music className="h-3.5 w-3.5" />
            Audio ({unlockedTracks.length}/{SOUNDSCAPE_TRACKS.length})
          </button>
          <button
            onClick={onCreateNew}
            className="flex items-center gap-2 rounded-full border border-[#38F2E6]/45 bg-[#38F2E6]/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#38F2E6] transition hover:bg-[#38F2E6]/20"
          >
            <Plus className="h-3.5 w-3.5" />
            New Level
          </button>
        </div>
      </div>

      {/* Scrollable grid */}
      <div className="solstice-scroll flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto max-w-6xl space-y-8">
          {/* Smart Random Level Generator Card — crisp balanced 2-row grid */}
          <section className="rounded-2xl border border-[#C4B5FD]/30 bg-gradient-to-r from-[#1A1638]/90 via-[#151833]/90 to-[#122036]/90 p-4 sm:p-5 shadow-xl">
            <div className="flex flex-col gap-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-xs font-mono-tech font-bold uppercase tracking-[0.2em] text-[#C4B5FD]">
                    <Shuffle className="h-3.5 w-3.5" />
                    Smart Random Level Generator
                  </div>
                  <p className="mt-0.5 text-xs text-[#FFF3D6]/70">
                    Generates a reachability-verified puzzle with contained oasis pools — shareable by seed.
                  </p>
                </div>
                <button
                  onClick={() => onGenerateRandom({ difficulty, theme, seed, size: worldSize })}
                  className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#C4B5FD] to-[#8B7BFF] px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#0E0A1F] shadow-lg transition hover:brightness-110 active:scale-95"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Generate
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <select
                  id="solstice-random-difficulty"
                  name="randomDifficulty"
                  aria-label="Random level difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as GeneratorDifficulty)}
                  className="w-full rounded-lg border border-white/15 bg-[#0A0E1F] px-3 py-2 text-xs font-medium text-[#FFF3D6] outline-none focus:border-[#C4B5FD]"
                >
                  <option value="gentle">Difficulty: Gentle</option>
                  <option value="balanced">Difficulty: Balanced</option>
                  <option value="trial">Difficulty: Trial</option>
                </select>

                <select
                  id="solstice-random-theme"
                  name="randomTheme"
                  aria-label="Random level theme"
                  value={theme}
                  onChange={(e) => setTheme(e.target.value as GeneratorTheme)}
                  className="w-full rounded-lg border border-white/15 bg-[#0A0E1F] px-3 py-2 text-xs font-medium text-[#FFF3D6] outline-none focus:border-[#C4B5FD]"
                >
                  <option value="mixed">Theme: Mixed</option>
                  <option value="stepping">Sky Stepping</option>
                  <option value="bounce">Bounce Vaults</option>
                  <option value="chimney">Wall Chimneys</option>
                  <option value="phaselock">Phase-Lock</option>
                </select>

                <select
                  id="solstice-random-size"
                  name="randomSize"
                  aria-label="Random level world size"
                  value={worldSize}
                  onChange={(e) => setWorldSize(e.target.value as 'compact' | 'scrolling')}
                  className="w-full rounded-lg border border-white/15 bg-[#0A0E1F] px-3 py-2 text-xs font-medium text-[#FFF3D6] outline-none focus:border-[#38F2E6]"
                >
                  <option value="scrolling">Size: Scrolling (54×17)</option>
                  <option value="compact">Size: Compact (30×17)</option>
                </select>

                <input
                  id="solstice-random-seed"
                  name="randomSeed"
                  type="text"
                  maxLength={12}
                  value={seed}
                  onChange={(e) => setSeed(e.target.value.toUpperCase())}
                  placeholder="Seed (optional)"
                  className="w-full rounded-lg border border-white/15 bg-[#0A0E1F] px-3 py-2 font-mono-tech text-xs text-[#E6FFFD] placeholder:text-[#FFF3D6]/35 outline-none focus:border-[#38F2E6]"
                />
              </div>
            </div>
          </section>

          {/* Campaign Chapters — Horizontal Carousel → Click any chapter to open its levels */}
          {activeChapter ? (
            <section
              className={`relative overflow-hidden rounded-3xl border bg-gradient-to-br p-4 shadow-2xl sm:p-6 ${activeChapter.gradient}`}
              style={{
                borderColor: activeChapter.border,
                boxShadow:
                  '0 18px 48px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.06)',
              }}
            >
              <div
                className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full blur-3xl"
                style={{ backgroundColor: activeChapter.glow }}
              />

              <div className="relative mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-4">
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveChapterId(null)}
                    className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold text-[#FFF3D6]/85 transition hover:border-white/30 hover:bg-white/10"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    All Chapters
                  </button>
                  <div
                    className="text-[10px] font-mono-tech font-bold uppercase tracking-[0.28em]"
                    style={{ color: activeChapter.accent }}
                  >
                    {activeChapter.numeral}
                  </div>
                  <h2 className="font-display text-2xl font-bold tracking-[0.1em] text-[#FFF7DF]">
                    {activeChapter.title}
                  </h2>
                  <p className="max-w-xl text-xs text-[#FFF3D6]/60">{activeChapter.tagline}</p>
                </div>
              </div>

              <div className="relative grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
                        className="flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-4 text-center"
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
            </section>
          ) : (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-mono-tech font-bold uppercase tracking-[0.22em] text-[#FFD166]">
                    Campaign Chapters
                  </div>
                  <p className="text-[11px] text-[#FFF3D6]/50">
                    Swipe or click a chapter card to view its trials
                  </p>
                </div>
                <div className="hidden items-center gap-2 sm:flex">
                  <button
                    type="button"
                    onClick={() => scrollCarousel(-1)}
                    aria-label="Scroll chapters left"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#FFF3D6]/85 transition hover:border-[#FFD166]/60 hover:text-[#FFD166]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollCarousel(1)}
                    aria-label="Scroll chapters right"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#FFF3D6]/85 transition hover:border-[#FFD166]/60 hover:text-[#FFD166]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div
                ref={carouselRef}
                className="solstice-scroll flex gap-5 overflow-x-auto snap-x snap-mandatory pt-1 pb-4"
              >
                {CAMPAIGN_CHAPTERS.map((chapter) => {
                  const slice = campaignLevels.slice(chapter.startIndex, chapter.endIndex);
                  const clearedCount = slice.filter((l) => records[l.id]?.completed).length;
                  return (
                    <ChapterPosterCard
                      key={chapter.id}
                      chapter={chapter}
                      previewLevel={slice[0]}
                      clearedCount={clearedCount}
                      totalCount={chapter.id === 'ch-5' ? 4 : slice.length}
                      isPreview={chapter.id === 'ch-5'}
                      onSelect={() => setActiveChapterId(chapter.id)}
                    />
                  );
                })}

                {/* Locked Mystery Future Chapter */}
                <div className="flex w-[260px] shrink-0 snap-center flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-white/15 bg-white/[0.02] p-6 text-center sm:w-[290px]">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-[#C4B5FD]/70">
                    <Lock className="h-6 w-6" />
                  </div>
                  <div className="text-[10px] font-mono-tech font-bold uppercase tracking-[0.26em] text-[#C4B5FD]/70">
                    Chapter VI
                  </div>
                  <h3 className="font-display text-lg font-bold tracking-[0.12em] text-[#FFF3D6]/65">
                    Coming Soon
                  </h3>
                  <p className="text-xs text-[#FFF3D6]/45">
                    Beyond the Hollow Underworld, a new sky awaits…
                  </p>
                </div>
              </div>
            </section>
          )}

          <section>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-mono-tech uppercase tracking-[0.22em] text-[#38F2E6]">
                <Grid3x3 className="h-3.5 w-3.5" />
                Custom Levels · {customLevels.length}
              </div>
            </div>
            {customLevels.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-white/[0.02] py-12 text-center">
                <Grid3x3 className="h-8 w-8 text-[#38F2E6]/50" />
                <p className="mt-2 text-sm text-[#FFF3D6]/70">No custom levels saved yet</p>
                <button
                  onClick={onCreateNew}
                  className="mt-3 rounded-full border border-[#38F2E6]/45 bg-[#38F2E6]/10 px-4 py-1.5 text-xs font-semibold text-[#38F2E6] transition hover:bg-[#38F2E6]/20"
                >
                  Open Level Editor
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
          </section>
        </div>
      </div>
    </div>
  );
}
