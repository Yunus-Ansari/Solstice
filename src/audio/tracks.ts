export interface SoundscapeTrack {
  id: string;
  name: string;
  mood: string;
  accent: string;
  unlockHint: string;
  sourceLevelId: string | null;
  /** Optional real recorded loop (e.g. /audio/dawn-sanctum.mp3) */
  audioUrl?: string;
  solarCutoff: number;
  eclipseCutoff: number;
  /** Peaceful warm major chord progression (Hz arrays, slow gentle crossfade) */
  chordProgression: number[][];
  chordHoldMs: number;
  /** Soft reverb send amount (0..1) */
  reverbSend: number;
  /** Gentle sunlit pentatonic melody notes (sine only — zero harshness!) */
  melodyNotes?: number[];
  melodyIntervalMs?: number;
  melodyWave?: OscillatorType;
  /** Optional whisper-quiet natural ambiance (<= 0.04 to avoid static hiss) */
  noiseKind?: 'rain' | 'surf' | 'breeze';
  noiseFreq?: number;
  noiseGain?: number;
}

/**
 * All 8 Solstice Soundscapes redesigned for pure calm, warm, relaxing ambiance:
 * - Warm open major & major-add9 chords ONLY (zero creepy/minor/dissonant voicings!)
 * - Soft pure sine melodies tailored for both headphones & phone speakers
 * - Gentle Solar/Eclipse warmth without eerie low-pass muffling or loud static hiss
 */
export const SOUNDSCAPE_TRACKS: SoundscapeTrack[] = [
  {
    id: 'dawn-sanctum',
    name: 'Dawn Sanctum',
    mood: 'Calm C major sunlit lullaby',
    accent: '#FFD166',
    unlockHint: 'Unlocked from the start',
    sourceLevelId: null,
    solarCutoff: 980,
    eclipseCutoff: 680,
    // C -> F -> G -> C (warm open major)
    chordProgression: [
      [196.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 349.23],
      [196.0, 246.94, 293.66, 392.0],
      [196.0, 261.63, 329.63, 440.0],
    ],
    chordHoldMs: 10500,
    reverbSend: 0.45,
    melodyNotes: [392.0, 440.0, 523.25, 587.33, 659.25],
    melodyIntervalMs: 3600,
    melodyWave: 'sine',
  },
  {
    id: 'glass-horizon',
    name: 'Glass Horizon',
    mood: 'Soft F major floating chimes',
    accent: '#38F2E6',
    unlockHint: 'Secret vault in 01 · Dawnbreak Causeway',
    sourceLevelId: 'level-1',
    solarCutoff: 1080,
    eclipseCutoff: 740,
    // F -> C -> Bb -> C
    chordProgression: [
      [174.61, 220.0, 261.63, 349.23],
      [196.0, 261.63, 329.63, 392.0],
      [174.61, 233.08, 293.66, 349.23],
      [196.0, 261.63, 329.63, 392.0],
    ],
    chordHoldMs: 10200,
    reverbSend: 0.5,
    melodyNotes: [349.23, 392.0, 440.0, 523.25, 587.33],
    melodyIntervalMs: 3400,
    melodyWave: 'sine',
  },
  {
    id: 'amber-rain',
    name: 'Amber Rain',
    mood: 'Cozy whisper rain & warm G major',
    accent: '#F4A261',
    unlockHint: 'Secret ledge in 02 · Split Caravan',
    sourceLevelId: 'level-2',
    solarCutoff: 920,
    eclipseCutoff: 640,
    // G -> C -> D -> G
    chordProgression: [
      [196.0, 246.94, 293.66, 392.0],
      [196.0, 261.63, 329.63, 392.0],
      [185.0, 220.0, 293.66, 369.99],
      [196.0, 246.94, 293.66, 392.0],
    ],
    chordHoldMs: 11200,
    reverbSend: 0.45,
    melodyNotes: [392.0, 440.0, 493.88, 587.33, 659.25],
    melodyIntervalMs: 3900,
    melodyWave: 'sine',
    noiseKind: 'breeze',
    noiseFreq: 420,
    noiseGain: 0.03,
  },
  {
    id: 'tidal-moon',
    name: 'Tidal Moon',
    mood: 'Peaceful oasis harp in C major',
    accent: '#72EFDD',
    unlockHint: 'High alcove in 03 · Mirror Canyon',
    sourceLevelId: 'level-3',
    solarCutoff: 960,
    eclipseCutoff: 660,
    // C -> Am -> F -> G (classic soothing progression)
    chordProgression: [
      [196.0, 261.63, 329.63, 392.0],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 349.23],
      [196.0, 246.94, 293.66, 392.0],
    ],
    chordHoldMs: 11000,
    reverbSend: 0.48,
    melodyNotes: [329.63, 392.0, 440.0, 523.25, 659.25],
    melodyIntervalMs: 3700,
    melodyWave: 'sine',
  },
  {
    id: 'astral-lotus',
    name: 'Astral Lotus',
    mood: 'Warm D major pentatonic kalimba',
    accent: '#C4B5FD',
    unlockHint: 'High vault in 04 · Twin Minarets',
    sourceLevelId: 'level-4',
    solarCutoff: 1050,
    eclipseCutoff: 720,
    // D -> G -> A -> D
    chordProgression: [
      [185.0, 220.0, 293.66, 369.99],
      [196.0, 246.94, 293.66, 392.0],
      [220.0, 277.18, 329.63, 440.0],
      [185.0, 220.0, 293.66, 369.99],
    ],
    chordHoldMs: 9800,
    reverbSend: 0.48,
    melodyNotes: [293.66, 329.63, 369.99, 440.0, 587.33],
    melodyIntervalMs: 3100,
    melodyWave: 'sine',
  },
  {
    id: 'velvet-drift',
    name: 'Velvet Drift',
    mood: 'Soft evening breeze in Eb major',
    accent: '#A78BFA',
    unlockHint: 'High crumble path in 07 · Shattered Aqueduct',
    sourceLevelId: 'level-7',
    solarCutoff: 900,
    eclipseCutoff: 620,
    // Eb -> Ab -> Bb -> Eb
    chordProgression: [
      [196.0, 233.08, 311.13, 392.0],
      [207.65, 261.63, 311.13, 415.3],
      [174.61, 233.08, 293.66, 349.23],
      [196.0, 233.08, 311.13, 392.0],
    ],
    chordHoldMs: 11400,
    reverbSend: 0.45,
    melodyNotes: [311.13, 349.23, 392.0, 466.16, 523.25],
    melodyIntervalMs: 4000,
    melodyWave: 'sine',
    noiseKind: 'breeze',
    noiseFreq: 360,
    noiseGain: 0.025,
  },
  {
    id: 'solstice-bloom',
    name: 'Solstice Bloom',
    mood: 'Gentle sunrise sanctuary',
    accent: '#FFE599',
    unlockHint: 'Secret vault in 11 · Eclipse Citadel',
    sourceLevelId: 'level-11',
    solarCutoff: 1060,
    eclipseCutoff: 720,
    // F -> G -> C -> F
    chordProgression: [
      [174.61, 220.0, 261.63, 349.23],
      [196.0, 246.94, 293.66, 392.0],
      [196.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 392.0],
    ],
    chordHoldMs: 10400,
    reverbSend: 0.5,
    melodyNotes: [392.0, 440.0, 523.25, 587.33, 659.25],
    melodyIntervalMs: 3300,
    melodyWave: 'sine',
  },
  {
    id: 'starlight-crown',
    name: 'Starlight Crown',
    mood: 'Serene finale music box',
    accent: '#FDE68A',
    unlockHint: 'Crown alcove in 13 · Crown of Solstice',
    sourceLevelId: 'level-13',
    solarCutoff: 1100,
    eclipseCutoff: 760,
    // G -> D -> C -> G
    chordProgression: [
      [196.0, 246.94, 293.66, 392.0],
      [185.0, 220.0, 293.66, 369.99],
      [196.0, 261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66, 440.0],
    ],
    chordHoldMs: 10000,
    reverbSend: 0.52,
    melodyNotes: [392.0, 493.88, 523.25, 587.33, 659.25],
    melodyIntervalMs: 3200,
    melodyWave: 'sine',
  },
];

/**
 * Dedicated intense procedural Boss Battle theme (0 KB audio asset!)
 * Plays ONLY during boss fights — deep pulsing D minor + dramatic ticking energy!
 */
export const BOSS_BATTLE_TRACK: SoundscapeTrack = {
  id: 'boss-battle',
  name: 'Sovereign Eclipse',
  mood: 'Intense dual-reality boss battle',
  accent: '#FB7185',
  unlockHint: 'Boss Arena Finale',
  sourceLevelId: null,
  solarCutoff: 1450,
  eclipseCutoff: 1150,
  // Dramatic driving D minor -> Bb -> Gm -> A tension
  chordProgression: [
    [146.83, 220.0, 293.66, 349.23],
    [116.54, 174.61, 233.08, 293.66],
    [196.0, 233.08, 293.66, 392.0],
    [110.0, 164.81, 220.0, 277.18],
  ],
  chordHoldMs: 3600,
  reverbSend: 0.28,
  melodyNotes: [293.66, 349.23, 440.0, 466.16, 440.0, 329.63],
  melodyIntervalMs: 420,
  melodyWave: 'triangle',
};

export const DEFAULT_TRACK_ID = 'dawn-sanctum';

export function getTrackById(id: string): SoundscapeTrack {
  if (id === BOSS_BATTLE_TRACK.id) return BOSS_BATTLE_TRACK;
  return SOUNDSCAPE_TRACKS.find((t) => t.id === id) ?? SOUNDSCAPE_TRACKS[0];
}
