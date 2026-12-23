export interface SoundscapeTrack {
  id: string;
  name: string;
  mood: string;
  accent: string;
  unlockHint: string;
  sourceLevelId: string | null;
  solarCutoff: number;
  eclipseCutoff: number;
  /** Slow evolving 4-chord ambient progression (Hz arrays, each held ~8-11s with gentle crossfade!) */
  chordProgression: number[][];
  chordHoldMs: number;
  /** Warm reverb send amount (0..1) */
  reverbSend: number;
  /** Optional gentle melodic harp / Rhodes / kalimba notes */
  melodyNotes?: number[];
  melodyIntervalMs?: number;
  melodyWave?: OscillatorType;
  /** Optional soft rain / ocean surf / warm breeze pink-noise bed */
  noiseKind?: 'rain' | 'surf' | 'breeze';
  noiseFreq?: number;
  noiseGain?: number;
}

export const SOUNDSCAPE_TRACKS: SoundscapeTrack[] = [
  {
    id: 'dawn-sanctum',
    name: 'Dawn Sanctum',
    mood: 'Warm Dmaj9 sunrise chords',
    accent: '#FFD166',
    unlockHint: 'Unlocked from the start',
    sourceLevelId: null,
    solarCutoff: 1180,
    eclipseCutoff: 420,
    // Dmaj9 -> Bm9 -> Gmaj9 -> A13sus4
    chordProgression: [
      [146.83, 185.0, 220.0, 277.18, 329.63],
      [123.47, 146.83, 220.0, 277.18, 329.63],
      [98.0, 146.83, 185.0, 220.0, 246.94],
      [110.0, 146.83, 196.0, 220.0, 293.66],
    ],
    chordHoldMs: 9200,
    reverbSend: 0.72,
    melodyNotes: [440.0, 493.88, 554.37, 659.25, 739.99],
    melodyIntervalMs: 3200,
    melodyWave: 'sine',
    noiseKind: 'breeze',
    noiseFreq: 420,
    noiseGain: 0.08,
  },
  {
    id: 'glass-horizon',
    name: 'Glass Horizon',
    mood: 'Dreamy Fmaj9 Rhodes & chimes',
    accent: '#38F2E6',
    unlockHint: 'Secret upper vault in 01 · First Light',
    sourceLevelId: 'level-1',
    solarCutoff: 1550,
    eclipseCutoff: 560,
    // Fmaj9 -> Dm9 -> Bbmaj9 -> C9sus4
    chordProgression: [
      [174.61, 220.0, 261.63, 329.63, 392.0],
      [146.83, 174.61, 220.0, 261.63, 329.63],
      [116.54, 174.61, 220.0, 261.63, 293.66],
      [130.81, 174.61, 233.08, 293.66, 392.0],
    ],
    chordHoldMs: 8800,
    reverbSend: 0.85,
    melodyNotes: [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5],
    melodyIntervalMs: 2100,
    melodyWave: 'sine',
  },
  {
    id: 'amber-rain',
    name: 'Amber Rain',
    mood: 'Gentle rainfall & velvet Cm9',
    accent: '#F4A261',
    unlockHint: 'High rhythm secret in 02 · Split Horizon',
    sourceLevelId: 'level-2',
    solarCutoff: 960,
    eclipseCutoff: 380,
    // Cm9 -> Abmaj9 -> Fm9 -> Bb13sus4
    chordProgression: [
      [130.81, 155.56, 196.0, 233.08, 293.66],
      [103.83, 155.56, 196.0, 233.08, 261.63],
      [87.31, 130.81, 155.56, 196.0, 261.63],
      [116.54, 155.56, 174.61, 233.08, 261.63],
    ],
    chordHoldMs: 9600,
    reverbSend: 0.78,
    melodyNotes: [392.0, 466.16, 523.25, 587.33, 698.46],
    melodyIntervalMs: 3600,
    melodyWave: 'triangle',
    noiseKind: 'rain',
    noiseFreq: 1200,
    noiseGain: 0.24,
  },
  {
    id: 'tidal-moon',
    name: 'Tidal Moon',
    mood: 'Ocean waves & floating Em9',
    accent: '#72EFDD',
    unlockHint: 'Elevated bounce alcove in 03 · Mirror Thorns',
    sourceLevelId: 'level-3',
    solarCutoff: 1080,
    eclipseCutoff: 350,
    // Em9 -> Cmaj9 -> Am9 -> B7sus4
    chordProgression: [
      [164.81, 196.0, 246.94, 293.66, 369.99],
      [130.81, 164.81, 196.0, 246.94, 293.66],
      [110.0, 164.81, 196.0, 246.94, 329.63],
      [123.47, 164.81, 220.0, 246.94, 329.63],
    ],
    chordHoldMs: 10400,
    reverbSend: 0.88,
    melodyNotes: [493.88, 587.33, 659.25, 739.99, 987.77],
    melodyIntervalMs: 3400,
    melodyWave: 'sine',
    noiseKind: 'surf',
    noiseFreq: 460,
    noiseGain: 0.34,
  },
  {
    id: 'astral-lotus',
    name: 'Astral Lotus',
    mood: 'Pentatonic kalimba & temple air',
    accent: '#C4B5FD',
    unlockHint: 'Hidden phase alcove in 04 · Twin Chimney',
    sourceLevelId: 'level-4',
    solarCutoff: 1380,
    eclipseCutoff: 490,
    // Am9 -> Fmaj9 -> Dm9 -> Em11
    chordProgression: [
      [110.0, 164.81, 196.0, 246.94, 261.63],
      [87.31, 130.81, 174.61, 220.0, 261.63],
      [146.83, 174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66, 392.0],
    ],
    chordHoldMs: 8600,
    reverbSend: 0.86,
    melodyNotes: [440.0, 493.88, 523.25, 659.25, 783.99, 880.0],
    melodyIntervalMs: 1750,
    melodyWave: 'sine',
  },
  {
    id: 'solstice-bloom',
    name: 'Solstice Bloom',
    mood: 'Soaring lush Dmaj9 sanctuary',
    accent: '#FFE599',
    unlockHint: 'Upper lock-vault in 05 · Solstice Trial',
    sourceLevelId: 'level-5',
    solarCutoff: 1520,
    eclipseCutoff: 480,
    // Dmaj9 -> Gmaj9 -> Bm11 -> A6/9
    chordProgression: [
      [146.83, 185.0, 220.0, 277.18, 329.63],
      [196.0, 246.94, 293.66, 369.99, 440.0],
      [123.47, 146.83, 185.0, 220.0, 329.63],
      [110.0, 164.81, 185.0, 246.94, 277.18],
    ],
    chordHoldMs: 9000,
    reverbSend: 0.84,
    melodyNotes: [587.33, 659.25, 739.99, 880.0, 1108.73, 1174.66],
    melodyIntervalMs: 2250,
    melodyWave: 'triangle',
    noiseKind: 'surf',
    noiseFreq: 380,
    noiseGain: 0.14,
  },
  {
    id: 'velvet-drift',
    name: 'Velvet Drift',
    mood: 'Midnight rain & warm Rhodes haze',
    accent: '#A78BFA',
    unlockHint: 'Crumbling secret ledge in 07 · Crumble Spire',
    sourceLevelId: 'level-7',
    solarCutoff: 1020,
    eclipseCutoff: 340,
    // Ebmaj9 -> Cm9 -> Abmaj9 -> Bb9sus4
    chordProgression: [
      [155.56, 196.0, 233.08, 293.66, 349.23],
      [130.81, 155.56, 196.0, 233.08, 293.66],
      [103.83, 155.56, 196.0, 233.08, 261.63],
      [116.54, 155.56, 207.65, 261.63, 349.23],
    ],
    chordHoldMs: 10200,
    reverbSend: 0.88,
    melodyNotes: [466.16, 523.25, 587.33, 698.46, 783.99],
    melodyIntervalMs: 2900,
    melodyWave: 'sine',
    noiseKind: 'rain',
    noiseFreq: 980,
    noiseGain: 0.18,
  },
  {
    id: 'starlight-crown',
    name: 'Starlight Crown',
    mood: 'Celestial finale harp & choir',
    accent: '#FDE68A',
    unlockHint: 'Crown alcove in 10 · Crown of Solstice',
    sourceLevelId: 'level-10',
    solarCutoff: 1620,
    eclipseCutoff: 520,
    // Gmaj9 -> Em11 -> Cmaj9 -> D6/9
    chordProgression: [
      [196.0, 246.94, 293.66, 369.99, 440.0],
      [164.81, 196.0, 246.94, 293.66, 440.0],
      [130.81, 164.81, 196.0, 246.94, 329.63],
      [146.83, 185.0, 220.0, 246.94, 329.63],
    ],
    chordHoldMs: 8800,
    reverbSend: 0.9,
    melodyNotes: [587.33, 659.25, 739.99, 783.99, 987.77, 1174.66],
    melodyIntervalMs: 1950,
    melodyWave: 'sine',
    noiseKind: 'breeze',
    noiseFreq: 520,
    noiseGain: 0.1,
  },
];

export const DEFAULT_TRACK_ID = 'dawn-sanctum';

export function getTrackById(id: string): SoundscapeTrack {
  return SOUNDSCAPE_TRACKS.find((t) => t.id === id) ?? SOUNDSCAPE_TRACKS[0];
}
