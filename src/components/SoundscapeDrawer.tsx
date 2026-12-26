import { useEffect } from 'react';
import { Check, Lock, Music, Volume2, VolumeX, X } from 'lucide-react';
import { SOUNDSCAPE_TRACKS } from '../audio/tracks';

interface SoundscapeDrawerProps {
  unlockedTracks: string[];
  activeTrackId: string;
  muted: boolean;
  volume: number;
  onSelectTrack: (trackId: string) => void;
  onChangeVolume: (volume: number) => void;
  onToggleMute: () => void;
  onClose: () => void;
}

export function SoundscapeDrawer({
  unlockedTracks,
  activeTrackId,
  muted,
  volume,
  onSelectTrack,
  onChangeVolume,
  onToggleMute,
  onClose,
}: SoundscapeDrawerProps) {
  const unlockedSet = new Set(unlockedTracks);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060812]/72 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="solstice-scroll max-h-[86dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#38F2E6]/28 bg-[#0E1326]/95 p-5 text-[#FFF3D6] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#38F2E6]/15 text-[#38F2E6]">
              <Music className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold tracking-[0.12em] text-[#FFF3D6]">
                Soundscapes
              </h3>
              <p className="text-[11px] text-[#FFF3D6]/55">
                {unlockedSet.size}/{SOUNDSCAPE_TRACKS.length} collected · Kept forever
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={onToggleMute}
              title={muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#FFF3D6]/85 transition hover:border-[#FFD166]/60 hover:text-[#FFD166]"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={onClose}
              aria-label="Close soundscapes"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#FFF3D6]/70 transition hover:bg-white/10 hover:text-[#FFF3D6]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Master Volume Slider */}
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
          <span className="text-[10px] font-mono-tech uppercase tracking-wider text-[#FFF3D6]/65">
            Volume
          </span>
          <input
            id="solstice-audio-volume"
            name="audioVolume"
            type="range"
            min={0}
            max={100}
            value={muted ? 0 : Math.round(volume * 100)}
            onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
            aria-label="Master audio volume"
            className="h-1.5 flex-1 cursor-pointer accent-[#38F2E6]"
          />
          <span className="w-9 text-right font-mono-tech text-[11px] font-bold text-[#38F2E6]">
            {muted ? 'OFF' : `${Math.round(volume * 100)}%`}
          </span>
        </div>

        {/* Track list — sleek 2-column grid so all 8 soundscapes fit at once with zero scrollbar! */}
        <div className="solstice-scroll mt-2.5 grid max-h-[65vh] grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
          {SOUNDSCAPE_TRACKS.map((track) => {
            const unlocked = unlockedSet.has(track.id);
            const active = activeTrackId === track.id;

            return (
              <button
                key={track.id}
                disabled={!unlocked}
                onClick={() => unlocked && onSelectTrack(track.id)}
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                  active
                    ? 'border-[#38F2E6]/65 bg-[#38F2E6]/12'
                    : unlocked
                    ? 'border-white/12 bg-white/[0.03] hover:border-white/28 hover:bg-white/[0.07]'
                    : 'cursor-not-allowed border-white/8 bg-white/[0.015] opacity-60'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/20"
                    style={{
                      backgroundColor: unlocked ? `${track.accent}24` : 'rgba(255,255,255,0.05)',
                      color: unlocked ? track.accent : 'rgba(255,243,214,0.4)',
                    }}
                  >
                    {unlocked ? <Music className="h-3.5 w-3.5" /> : <Lock className="h-3 w-3" />}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[#FFF3D6]">
                      {track.name}
                    </div>
                    <div className="truncate text-[11px] text-[#FFF3D6]/55">
                      {unlocked ? track.mood : track.unlockHint}
                    </div>
                  </div>
                </div>

                {active ? (
                  <span
                    className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-mono-tech font-bold uppercase ${
                      muted
                        ? 'bg-white/10 text-[#FFF3D6]/60'
                        : 'bg-[#38F2E6]/20 text-[#38F2E6]'
                    }`}
                  >
                    {muted ? (
                      <>
                        <VolumeX className="h-3 w-3" />
                        Muted
                      </>
                    ) : (
                      <>
                        <Check className="h-3 w-3" />
                        Playing
                      </>
                    )}
                  </span>
                ) : unlocked ? (
                  <span className="shrink-0 text-[10px] font-mono-tech uppercase tracking-wider text-[#FFF3D6]/45">
                    Play
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <p className="mt-3 hidden text-center text-[10px] font-mono-tech text-[#FFF3D6]/45 sm:block">
          Shortcuts: [ / ] switch track · M mute · Collect glowing notes mid-level to unlock forever
        </p>
      </div>
    </div>
  );
}
