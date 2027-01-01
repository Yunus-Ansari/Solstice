import type { Reality } from '../engine/types';
import { isTv } from '../storage/tv';
import { DEFAULT_TRACK_ID, getTrackById, type SoundscapeTrack } from './tracks';

interface ActiveTrackHandle {
  id: string;
  bus: GainNode;
  reverbSend: GainNode;
  filter: BiquadFilterNode;
  sources: AudioScheduledSourceNode[];
  lfoOsc?: OscillatorNode;
  chordTimer?: number;
  melodyTimer?: number;
  chordIndex: number;
  alive: boolean;
}

/**
 * Studio-grade procedural Web Audio API engine for SOLSTICE:
 * - Real 3.6-second stereo algorithmic Hall Convolution Reverb
 * - Master DynamicsCompressor / limiter for warm, full loudness without clipping
 * - Evolving slow 4-chord jazz/ambient progressions (never flat static drones!)
 * - Soft pink-noise rain, LFO-breathing ocean surf, and gentle wind beds
 * - Dreamy harp / kalimba / celesta melodies & tactile musical SFX
 */
/**
 * The mapmaker's tune, one entry an eighth: a note, HOLD to keep singing it, or 0 to breathe. The music
 * of the game is slow, high and in major. This is a walking song: low, in six-eight, in an old mode that
 * begins and ends on D. It shares its notes with the music, so the two never grate on each other.
 */
const HUM_BEAT = 0.235;
const HOLD = -1;
const HUM_TUNE: Record<Reality, number[]> = {
  solar: [
    62, HOLD, 64, 65, HOLD, 67, 69, HOLD, HOLD, 69, HOLD, 67,
    65, HOLD, 67, 64, HOLD, 60, 62, HOLD, HOLD, HOLD, HOLD, 0,
    62, HOLD, 64, 65, HOLD, 67, 69, HOLD, 72, 74, HOLD, 72,
    71, HOLD, 67, 69, HOLD, HOLD, HOLD, HOLD, 0, 69, 71, 72,
    74, HOLD, 72, 71, HOLD, 69, 67, HOLD, 64, 67, HOLD, HOLD,
    65, HOLD, 67, 64, HOLD, 60, 62, HOLD, HOLD, HOLD, HOLD, HOLD,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  ],
  // The same song, remembered half asleep
  eclipse: [
    57, HOLD, HOLD, 60, HOLD, HOLD, 62, HOLD, HOLD, HOLD, HOLD, 64,
    65, HOLD, HOLD, 64, HOLD, HOLD, 60, HOLD, HOLD, HOLD, HOLD, 0,
    57, HOLD, HOLD, 60, HOLD, HOLD, 62, HOLD, HOLD, 67, HOLD, HOLD,
    65, HOLD, 64, 60, HOLD, HOLD, 62, HOLD, HOLD, HOLD, HOLD, HOLD,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  ],
};
/** How far the music steps back for somebody who hums right beside you */
const MUSIC_BEHIND_HUM = 0.45;

interface Hum {
  /** Everything the voice passes through on its way to the ear */
  out: GainNode;
  air: BiquadFilterNode;
  tap: GainNode;
  /** The singer: pitch, loudness and tremble are moved, the sound itself never stops */
  pitch: AudioParam[];
  voice: AudioParam;
  tremble: AudioParam;
  sources: AudioScheduledSourceNode[];
  timer: number;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbReturn: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private activeTrack: ActiveTrackHandle | null = null;
  private currentTrackId: string = DEFAULT_TRACK_ID;
  private currentReality: Reality = 'solar';
  private inWater = false;
  private flowIntensity = 0;
  private muted = false;
  private volume = 0.85;
  private closed = false;

  constructor(initialMuted = false, initialTrackId = DEFAULT_TRACK_ID, initialVolume = 0.85) {
    this.muted = initialMuted;
    this.currentTrackId = initialTrackId;
    this.volume = Math.max(0, Math.min(1, initialVolume));
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public getTrackId(): string {
    return this.currentTrackId;
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.muted && this.volume > 0) this.muted = false;
    this.applyMasterGain();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyMasterGain();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private applyMasterGain(): void {
    if (!this.masterGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    const target = this.muted ? 0 : this.volume * 0.92;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.04);
  }

  public unlock(): void {
    if (typeof window === 'undefined' || this.closed) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx({ latencyHint: 'playback' });

        // Warm master bus with gentle DynamicsCompressor so loud chords & SFX never clip
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 3.2;
        comp.attack.value = 0.015;
        comp.release.value = 0.28;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume * 0.92;

        comp.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        // Use lightweight 1.0s mono impulse on mobile (3.6s stereo ConvolverNode crackles/stutters Android WebAudio!)
        const isMobileAudio =
          isTv() ||
          window.innerWidth < 900 ||
          Boolean(window.matchMedia?.('(pointer: coarse)').matches);
        this.reverbNode = this.ctx.createConvolver();
        this.reverbNode.buffer = this.createHallImpulse(
          isMobileAudio ? 1.0 : 2.2,
          isMobileAudio ? 3.2 : 2.5,
          isMobileAudio ? 1 : 2
        );
        this.reverbReturn = this.ctx.createGain();
        this.reverbReturn.gain.value = isMobileAudio ? 0.34 : 0.52;
        this.reverbNode.connect(this.reverbReturn);
        this.reverbReturn.connect(comp);

        this.dryDest = comp;
        this.music = this.ctx.createGain();
        this.music.connect(comp);
        this.createNoiseBuffers();

        // Pause audio immediately when switching tabs, locking screen, or leaving the app!
        document.addEventListener('visibilitychange', this.handleVisibility);
        window.addEventListener('pagehide', this.handlePageHide);
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.activeTrack) {
      this.startTrack(getTrackById(this.currentTrackId));
    }
  }

  private handleVisibility = (): void => {
    if (!this.ctx) return;
    if (document.hidden) {
      void this.ctx.suspend().catch(() => {});
    } else if (!this.muted) {
      void this.ctx.resume().catch(() => {});
    }
  };

  private handlePageHide = (): void => {
    void this.ctx?.suspend().catch(() => {});
  };

  /**
   * Ends this engine for good. Without it, an engine the game no longer holds would go on
   * playing with no button left that could silence it.
   */
  public close(): void {
    this.closed = true;
    const ctx = this.ctx;
    if (!ctx) return;
    document.removeEventListener('visibilitychange', this.handleVisibility);
    window.removeEventListener('pagehide', this.handlePageHide);
    window.clearInterval(this.activeTrack?.chordTimer);
    window.clearInterval(this.activeTrack?.melodyTimer);
    if (this.activeTrack) this.activeTrack.alive = false;
    this.activeTrack = null;
    this.river = null;
    window.clearInterval(this.hum?.timer);
    this.hum = null;
    this.music = null;
    this.ctx = null;
    this.masterGain = null;
    this.dryDest = null;
    void ctx.close().catch(() => {});
  }

  private dryDest: AudioNode | null = null;
  /** All of the music goes through here, so that it can step back behind a voice */
  private music: GainNode | null = null;

  private createHallImpulse(durationSec: number, decay: number, channels = 2): AudioBuffer {
    const rate = this.ctx!.sampleRate;
    const len = Math.floor(rate * durationSec);
    const impulse = this.ctx!.createBuffer(channels, len, rate);
    for (let ch = 0; ch < channels; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // Soft fade-in + exponential velvet decay + gentle high-frequency damping
        const env = Math.min(1, i / (rate * 0.04)) * Math.pow(1 - t, decay);
        const raw = (Math.random() * 2 - 1) * env;
        lp = lp * 0.72 + raw * 0.28;
        data[i] = lp * 1.4;
      }
    }
    return impulse;
  }

  private createNoiseBuffers(): void {
    if (!this.ctx) return;
    // Crisp white noise for subtle puffs/whooshes
    const sLen = Math.round(this.ctx.sampleRate * 0.5);
    const white = this.ctx.createBuffer(1, sLen, this.ctx.sampleRate);
    const wData = white.getChannelData(0);
    for (let i = 0; i < sLen; i++) {
      wData[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = white;

    // 4-second stereo pink noise buffer for silky rain, ocean surf, and warm breeze
    const pLen = this.ctx.sampleRate * 4;
    const pink = this.ctx.createBuffer(2, pLen, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const pData = pink.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < pLen; i++) {
        const n = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + n * 0.0555179;
        b1 = 0.99332 * b1 + n * 0.0750759;
        b2 = 0.96900 * b2 + n * 0.1538520;
        b3 = 0.86650 * b3 + n * 0.3104856;
        b4 = 0.55000 * b4 + n * 0.5329522;
        b5 = -0.7616 * b5 - n * 0.0168980;
        pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + n * 0.5362) * 0.085;
        b6 = n * 0.115926;
      }
    }
    this.pinkNoiseBuffer = pink;
  }

  public setTrack(trackId: string): void {
    const next = getTrackById(trackId);
    this.currentTrackId = next.id;
    if (!this.ctx || !this.dryDest) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (this.activeTrack?.id === next.id) return;
    this.startTrack(next);
  }

  private stopActiveTrack(fadeSec = 0.9): void {
    const prev = this.activeTrack;
    if (!prev || !this.ctx) return;
    this.activeTrack = null;
    prev.alive = false;

    if (prev.chordTimer !== undefined) window.clearInterval(prev.chordTimer);
    if (prev.melodyTimer !== undefined) window.clearInterval(prev.melodyTimer);

    const now = this.ctx.currentTime;
    prev.bus.gain.cancelScheduledValues(now);
    prev.bus.gain.setTargetAtTime(0.0001, now, fadeSec / 4);
    prev.reverbSend.gain.cancelScheduledValues(now);
    prev.reverbSend.gain.setTargetAtTime(0.0001, now, fadeSec / 4);

    window.setTimeout(() => {
      for (const s of prev.sources) {
        try { s.stop(); s.disconnect(); } catch {}
      }
      if (prev.lfoOsc) {
        try { prev.lfoOsc.stop(); prev.lfoOsc.disconnect(); } catch {}
      }
      try {
        prev.bus.disconnect();
        prev.reverbSend.disconnect();
        prev.filter.disconnect();
      } catch {}
    }, Math.round(fadeSec * 1000) + 150);
  }

  /**
   * Plays something every `every` seconds by the clock of the audio itself, a little ahead of
   * time. A busy frame can't make it late, and while the audio is paused (the tab is hidden)
   * nothing piles up to sound all at once afterwards.
   */
  private repeat(first: number, every: number, play: (t: number) => void): number {
    let next = this.ctx!.currentTime + first;
    const fill = () => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      // After a long stall go on from here instead of catching up
      if (next < now) next = now + 0.02;
      while (next < now + 0.35) {
        play(next);
        next += every;
      }
    };
    fill();
    return window.setInterval(fill, 100);
  }

  private startTrack(track: SoundscapeTrack): void {
    if (!this.ctx || !this.dryDest || !this.reverbNode) return;
    this.stopActiveTrack(0.85);

    const now = this.ctx.currentTime;
    const bus = this.ctx.createGain();
    bus.gain.setValueAtTime(0.0001, now);
    bus.gain.setTargetAtTime(0.42, now, 0.45); // FULL, warm, lush ambient loudness!

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value =
      this.currentReality === 'solar' ? track.solarCutoff : track.eclipseCutoff;
    filter.Q.value = 0.75; // silky smooth, zero nasal resonance

    const reverbSend = this.ctx.createGain();
    reverbSend.gain.value = track.reverbSend * 0.75;

    filter.connect(bus);
    bus.connect(this.music ?? this.dryDest);
    filter.connect(reverbSend);
    reverbSend.connect(this.reverbNode);

    const handle: ActiveTrackHandle = {
      id: track.id,
      bus,
      reverbSend,
      filter,
      sources: [],
      chordIndex: 0,
      alive: true,
    };

    // 1. Evolving lush 4-chord ambient pad progression (each chord swells in & breathes out softly!)
    const playChord = (t: number) => {
      if (!this.ctx || !handle.alive) return;
      const chord = track.chordProgression[handle.chordIndex % track.chordProgression.length];
      handle.chordIndex = (handle.chordIndex + 1) % track.chordProgression.length;

      const holdSec = track.chordHoldMs / 1000;
      const totalSec = holdSec + 2.6; // smooth crossfade overlap into next chord!

      chord.forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = idx === 0 ? 'sine' : idx % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.value = freq;
        // Subtle stereo warmth detuning
        osc.detune.value = (idx % 2 === 0 ? 1 : -1) * (3 + idx * 0.9);

        const voiceGain = this.ctx.createGain();
        const peak = (idx === 0 ? 0.24 : 0.145) / Math.sqrt(chord.length);
        voiceGain.gain.setValueAtTime(0.0001, t);
        voiceGain.gain.linearRampToValueAtTime(peak, t + holdSec * 0.34);
        voiceGain.gain.linearRampToValueAtTime(peak * 0.92, t + holdSec * 0.72);
        voiceGain.gain.exponentialRampToValueAtTime(0.0001, t + totalSec);

        // Soft stereo spread if supported
        if (this.ctx.createStereoPanner) {
          const pan = this.ctx.createStereoPanner();
          pan.pan.value = ((idx / Math.max(1, chord.length - 1)) * 2 - 1) * 0.55;
          osc.connect(voiceGain);
          voiceGain.connect(pan);
          pan.connect(filter);
        } else {
          osc.connect(voiceGain);
          voiceGain.connect(filter);
        }

        osc.start(t);
        osc.stop(t + totalSec + 0.1);
      });
    };

    handle.chordTimer = this.repeat(0.02, track.chordHoldMs / 1000, playChord);

    // 2. Soft relaxing pink-noise bed (rain / ocean surf / gentle temple breeze)
    if (track.noiseKind && this.pinkNoiseBuffer) {
      const noiseSrc = this.ctx.createBufferSource();
      noiseSrc.buffer = this.pinkNoiseBuffer;
      noiseSrc.loop = true;

      const nFilter = this.ctx.createBiquadFilter();
      nFilter.type = track.noiseKind === 'rain' ? 'bandpass' : 'lowpass';
      nFilter.frequency.value = track.noiseFreq ?? 500;
      nFilter.Q.value = track.noiseKind === 'rain' ? 0.45 : 0.6;

      const nGain = this.ctx.createGain();
      nGain.gain.value = (track.noiseGain ?? 0.12) * 0.9;

      noiseSrc.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(bus);
      noiseSrc.start();
      handle.sources.push(noiseSrc);

      if (track.noiseKind === 'surf') {
        const lfo = this.ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.11; // ~9-second calm tide wave breathing
        const lfoDepth = this.ctx.createGain();
        lfoDepth.gain.value = (track.noiseGain ?? 0.25) * 0.6;
        lfo.connect(lfoDepth);
        lfoDepth.connect(nGain.gain);
        lfo.start();
        handle.lfoOsc = lfo;
      }
    }

    // 3. Dedicated INTENSE rhythmic boss synth pulse (driving bass + percussion + sharp arp!)
    if (track.id === 'boss-battle') {
      const bassNotes = [73.42, 73.42, 58.27, 58.27, 49.0, 49.0, 55.0, 55.0]; // D2, Bb1, G1, A1
      const arpNotes = [293.66, 349.23, 440.0, 466.16, 440.0, 329.63, 293.66, 220.0];
      let step = 0;
      const playBossBeat = (t: number) => {
        if (!this.ctx || !handle.alive || this.muted) return;

        // Driving punchy bass pulse
        const bassOsc = this.ctx.createOscillator();
        const bassFilter = this.ctx.createBiquadFilter();
        const bassGain = this.ctx.createGain();
        bassOsc.type = 'sawtooth';
        bassOsc.frequency.value = bassNotes[Math.floor(step / 2) % bassNotes.length];
        bassFilter.type = 'lowpass';
        bassFilter.frequency.setValueAtTime(520, t);
        bassFilter.frequency.exponentialRampToValueAtTime(140, t + 0.19);
        bassGain.gain.setValueAtTime(0.0001, t);
        bassGain.gain.linearRampToValueAtTime(0.22, t + 0.015);
        bassGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
        bassOsc.connect(bassFilter);
        bassFilter.connect(bassGain);
        bassGain.connect(this.dryDest!);
        bassOsc.start(t);
        bassOsc.stop(t + 0.23);

        // Sharp ticking arp note
        const arpOsc = this.ctx.createOscillator();
        const arpGain = this.ctx.createGain();
        arpOsc.type = 'triangle';
        arpOsc.frequency.value = arpNotes[step % arpNotes.length];
        arpGain.gain.setValueAtTime(0.0001, t);
        arpGain.gain.linearRampToValueAtTime(0.11, t + 0.01);
        arpGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        arpOsc.connect(arpGain);
        arpGain.connect(filter);
        arpOsc.start(t);
        arpOsc.stop(t + 0.18);

        step++;
      };
      handle.melodyTimer = this.repeat(0.02, 0.227, playBossBeat); // ~132 BPM driving pulse!
    } else if (track.melodyNotes && track.melodyNotes.length > 0) {
      let lastNote = -1;
      const playNote = (t: number) => {
        if (!this.ctx || !handle.alive || this.muted) return;
        const notes = track.melodyNotes!;
        let idx = Math.floor(Math.random() * notes.length);
        if (idx === lastNote) idx = (idx + 1) % notes.length;
        lastNote = idx;

        const baseFreq = notes[idx];
        const freq = this.currentReality === 'eclipse' ? baseFreq * 0.5 : baseFreq;

        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const mg = this.ctx.createGain();
        const og = this.ctx.createGain();

        osc.type = track.melodyWave ?? 'sine';
        osc.frequency.value = freq;
        overtone.type = 'sine';
        overtone.frequency.value = freq * 2;

        mg.gain.setValueAtTime(0.0001, t);
        mg.gain.linearRampToValueAtTime(0.14, t + 0.045);
        mg.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);

        og.gain.setValueAtTime(0.0001, t);
        og.gain.linearRampToValueAtTime(0.04, t + 0.03);
        og.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);

        osc.connect(mg);
        overtone.connect(og);
        og.connect(mg);
        mg.connect(filter);

        osc.start(t);
        overtone.start(t);
        osc.stop(t + 3.3);
        overtone.stop(t + 1.5);
      };

      handle.melodyTimer = this.repeat(0.7, (track.melodyIntervalMs ?? 2600) / 1000, playNote);
    }

    this.activeTrack = handle;
  }

  public setReality(reality: Reality): void {
    this.currentReality = reality;
    this.updateAmbientFilter();
  }

  /** Adaptive underwater muffled warmth + subtle flow brightness while moving/dashing! */
  public setEnvironment(inWater: boolean, flowIntensity: number): void {
    const clampedFlow = Math.max(0, Math.min(1, flowIntensity));
    if (inWater === this.inWater && Math.abs(clampedFlow - this.flowIntensity) < 0.08) return;
    this.inWater = inWater;
    this.flowIntensity = clampedFlow;
    this.updateAmbientFilter();
  }

  private river: { gain: GainNode; tone: BiquadFilterNode } | null = null;
  private riverLevel = 0;
  /** The rush of a river: 0 is silent, 1 is right beside it. Under water only the low part is left */
  public setRiver(near: number): void {
    const level = Math.max(0, Math.min(1, near)) ** 1.6;
    if (!this.ctx || !this.dryDest || !this.pinkNoiseBuffer) return;
    if (!this.river) {
      if (level === 0) return;
      const source = this.ctx.createBufferSource();
      source.buffer = this.pinkNoiseBuffer;
      source.loop = true;
      const tone = this.ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 1500;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      source.connect(tone);
      tone.connect(gain);
      gain.connect(this.dryDest);
      source.start();
      this.river = { gain, tone };
    }
    if (Math.abs(level - this.riverLevel) < 0.02 && !(level === 0 && this.riverLevel > 0)) return;
    this.riverLevel = level;
    this.river.gain.gain.setTargetAtTime(level * 0.34, this.ctx.currentTime, 0.22);
    this.river.tone.frequency.setTargetAtTime(this.inWater ? 480 : 1500, this.ctx.currentTime, 0.15);
  }

  private hum: Hum | null = null;
  private humLevel = 0;
  private humBeat = 0;
  /**
   * The mapmaker's tune: 0 is silent, 1 is right beside them. From afar it is also dull, as if it came
   * around a corner. While they talk they only murmur it. Close by, the music makes room for it.
   */
  public setHum(near: number, talking = false): void {
    if (!this.ctx || !this.dryDest) return;
    const level = Math.max(0, Math.min(1, near)) * (talking ? 0.22 : 1);
    if (level === this.humLevel || (level > 0 && Math.abs(level - this.humLevel) < 0.003 + this.humLevel * 0.03)) return;
    this.humLevel = level;
    const now = this.ctx.currentTime;
    this.music?.gain.setTargetAtTime(1 - MUSIC_BEHIND_HUM * level, now, 0.5);
    if (level === 0) {
      this.stopHum();
      return;
    }
    const hum = (this.hum ??= this.startHum());
    hum.out.gain.setTargetAtTime(level * 0.5, now, 0.25);
    hum.air.frequency.setTargetAtTime(700 + 2900 * level, now, 0.25);
    // The pencil only carries a few steps
    hum.tap.gain.setTargetAtTime(talking ? 0 : Math.max(0, level - 0.25) * 0.5, now, 0.25);
  }

  private stopHum(): void {
    const { hum, ctx } = this;
    this.hum = null;
    if (!hum || !ctx) return;
    window.clearInterval(hum.timer);
    hum.out.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    hum.tap.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    for (const s of hum.sources) s.stop(ctx.currentTime + 1.2);
    hum.sources[0].onended = () => {
      hum.out.disconnect();
      hum.tap.disconnect();
    };
  }

  /** A voice with the mouth closed: a buzz from the throat that only gets out through the nose */
  private startHum(): Hum {
    const ctx = this.ctx!;
    const gain = (value: number): GainNode => {
      const g = ctx.createGain();
      g.gain.value = value;
      return g;
    };
    const filter = (type: BiquadFilterType, frequency: number, q: number): BiquadFilterNode => {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = frequency;
      f.Q.value = q;
      return f;
    };
    const out = gain(0);
    const tap = gain(0);
    this.connectSfx(out, 0.3);
    this.connectSfx(tap, 0.12);
    const air = filter('lowpass', 1500, 0.3);
    air.connect(out);
    const voice = gain(0);
    voice.connect(air);

    const trembleDepth = gain(0);
    const tremble = ctx.createOscillator();
    tremble.frequency.value = 5.1;
    tremble.connect(trembleDepth);
    const throat = ctx.createOscillator();
    throat.type = 'sawtooth';
    const chest = ctx.createOscillator();
    chest.type = 'sine';
    for (const o of [throat, chest]) {
      o.frequency.value = 220;
      trembleDepth.connect(o.detune);
    }
    // Chest, the closed mouth, and the two places where a nose rings
    const chestLoud = gain(0.34);
    chest.connect(chestLoud);
    chestLoud.connect(voice);
    for (const [type, hz, q, loud] of [['lowpass', 330, 1.1, 0.62], ['bandpass', 980, 3.2, 0.2], ['bandpass', 2350, 4, 0.07]] as const) {
      const f = filter(type, hz, q);
      const g = gain(loud);
      throat.connect(f);
      f.connect(g);
      g.connect(voice);
    }
    const sources: AudioScheduledSourceNode[] = [throat, chest, tremble];
    if (this.pinkNoiseBuffer) {
      const breath = ctx.createBufferSource();
      breath.buffer = this.pinkNoiseBuffer;
      breath.loop = true;
      const nose = filter('bandpass', 1500, 0.8);
      const quiet = gain(0.05);
      breath.connect(nose);
      nose.connect(quiet);
      quiet.connect(voice);
      sources.push(breath);
    }
    for (const s of sources) s.start();
    const hum: Hum = { out, air, tap, pitch: [throat.frequency, chest.frequency], voice: voice.gain, tremble: trembleDepth.gain, sources, timer: 0 };
    this.humBeat = 0;
    hum.timer = this.repeat(0.15, HUM_BEAT, (t) => this.humNote(hum, t));
    return hum;
  }

  /** One eighth of the tune: slide to the next note, hold it, or breathe in */
  private humNote(hum: Hum, t: number): void {
    const tune = HUM_TUNE[this.currentReality];
    const i = this.humBeat++ % tune.length;
    const note = tune[i];
    // A pencil keeps time on the edge of the board
    if (i % 6 === 0 || i % 6 === 3) this.humTap(hum, t, i % 6 === 0 ? 1 : 0.5);
    if (note === HOLD) return;
    if (note === 0) {
      hum.voice.setTargetAtTime(0, t, 0.05);
      hum.tremble.setTargetAtTime(0, t, 0.05);
      return;
    }
    let beats = 1;
    while (tune[i + beats] === HOLD) beats++;
    const hz = 440 * 2 ** ((note - 69) / 12);
    const fresh = i === 0 || tune[i - 1] === 0;
    for (const p of hum.pitch) {
      if (fresh) p.setValueAtTime(hz * 0.94, t);
      p.setTargetAtTime(hz, t, fresh ? 0.05 : 0.026);
    }
    // Each note leans in a little and lets go, heavier on the first step of the bar
    hum.voice.setTargetAtTime(0.5, t - 0.03 > 0 ? t - 0.03 : t, 0.02);
    hum.voice.setTargetAtTime(i % 6 === 0 ? 1 : 0.84, t + 0.03, 0.05);
    hum.voice.setTargetAtTime(0.66, t + beats * HUM_BEAT * 0.55, 0.16);
    hum.tremble.setTargetAtTime(0, t, 0.03);
    if (beats > 2) hum.tremble.setTargetAtTime(20, t + 0.3, 0.22);
  }

  private humTap(hum: Hum, t: number, loud: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1150, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.03);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16 * loud, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    osc.connect(g);
    g.connect(hum.tap);
    osc.start(t);
    osc.stop(t + 0.06);
    osc.onended = () => g.disconnect();
  }

  private updateAmbientFilter(): void {
    if (!this.ctx || !this.activeTrack) return;
    const track = getTrackById(this.activeTrack.id);
    const now = this.ctx.currentTime;
    const baseCutoff = this.currentReality === 'solar' ? track.solarCutoff : track.eclipseCutoff;
    // Underwater gently muffles into a soothing warm cocoon; movement subtly brightens!
    const targetCutoff = this.inWater
      ? Math.min(340, baseCutoff * 0.42)
      : baseCutoff * (0.94 + this.flowIntensity * 0.24);
    this.activeTrack.filter.frequency.cancelScheduledValues(now);
    this.activeTrack.filter.frequency.setTargetAtTime(targetCutoff, now, this.inWater ? 0.16 : 0.28);
  }

  /** Helper to route warm SFX into master + soft reverb tail */
  private connectSfx(node: AudioNode, reverbAmt = 0.22): void {
    if (!this.dryDest || !this.ctx) return;
    node.connect(this.dryDest);
    if (this.reverbNode && reverbAmt > 0) {
      const send = this.ctx.createGain();
      send.gain.value = reverbAmt;
      node.connect(send);
      send.connect(this.reverbNode);
    }
  }

  /** Warm golden harp strum (Solar) vs dreamy crystalline glass chord (Eclipse) */
  public playShift(toReality: Reality): void {
    this.setReality(toReality);
    if (!this.ctx || !this.dryDest || this.muted) return;
    const now = this.ctx.currentTime;

    const notes =
      toReality === 'solar'
        ? [293.66, 369.99, 440.0, 554.37, 659.25] // Warm Dmaj9 harp sweep
        : [369.99, 440.0, 554.37, 739.99, 880.0]; // Cool shimmering F#m9 bell chord

    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = toReality === 'solar' ? 'triangle' : 'sine';
      const t = now + i * 0.022;
      osc.frequency.setValueAtTime(freq * (toReality === 'solar' ? 0.96 : 1.02), t);
      osc.frequency.exponentialRampToValueAtTime(freq, t + 0.06);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11 / Math.sqrt(i + 1), t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.58);

      osc.connect(g);
      this.connectSfx(g, 0.42);
      osc.start(t);
      osc.stop(t + 0.62);
    });
  }

  public playShiftDenied(): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(98, now + 0.11);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(g);
    this.connectSfx(g, 0.1);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /** Warm marimba/breath jump swell */
  public playJump(): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(510, now + 0.11);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    this.connectSfx(g, 0.18);
    osc.start(now);
    osc.stop(now + 0.16);
    this.playNoiseBurst(0.06, 700, 1800, 0.08);
  }

  /** Crisp woody wall-kick harmonic */
  public playWallJump(): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.1);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(g);
    this.connectSfx(g, 0.22);
    osc.start(now);
    osc.stop(now + 0.16);
    this.playNoiseBurst(0.05, 1100, 2600, 0.08);
  }

  /** Air Dash silky whoosh + shimmering tail */
  public playDash(): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const now = this.ctx.currentTime;
    this.playNoiseBurst(0.16, 2200, 420, 0.22);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.16);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(g);
    this.connectSfx(g, 0.3);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /** Soft cushioned landing thud scaled by impact velocity */
  public playLand(impact: number): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const strength = Math.min(1, Math.max(0.22, impact / 580));
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.085);
    g.gain.setValueAtTime(0.2 * strength, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    osc.connect(g);
    this.connectSfx(g, 0.08);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** Euphoric spring harp glissando + gentle sub bounce */
  public playBounce(): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const now = this.ctx.currentTime;

    // Warm sub lift
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(420, now + 0.16);
    sg.gain.setValueAtTime(0.22, now);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    sub.connect(sg);
    this.connectSfx(sg, 0.2);
    sub.start(now);
    sub.stop(now + 0.24);

    // Sparkling chord burst
    [523.25, 659.25, 1046.5].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.028;
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      osc.connect(g);
      this.connectSfx(g, 0.42);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  /** Crisp stone crumble drop when a crumbling block breaks */
  public playCrumble(): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    this.playNoiseBurst(0.14, 620, 180, 0.16);
  }

  /** A ruin gathers itself stone by stone, locks into place, or comes apart */
  public playRuins(what: 'rise' | 'stand' | 'fall'): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const t = this.ctx.currentTime;
    if (what === 'stand') {
      [293.66, 440, 587.33].forEach((f, i) => this.ping(f, t + i * 0.03, 1.3, 0.075 / (1 + i * 0.4), 'sine', 0.6));
      this.ping(98, t, 0.22, 0.2, 'triangle', 0.3);
      return;
    }
    const up = what === 'rise';
    this.playNoiseBurst(up ? 0.5 : 0.3, up ? 160 : 620, up ? 480 : 140, up ? 0.07 : 0.16);
    const scale = [146.83, 174.61, 220, 261.63, 293.66, 349.23, 440, 523.25];
    for (let i = 0; i < 8; i++) {
      const f = scale[up ? i : 7 - i];
      this.ping(f, t + (up ? 0.3 + i * 0.1 : i * 0.045) + Math.random() * 0.03, up ? 0.16 : 0.1, 0.06, 'triangle', 0.35);
    }
  }

  /** One short ringing tone, the building block of clinks and bells */
  /** Stone that moves: a heavy foot, or a whole statue waking and setting again */
  public playStatue(what: 'wake' | 'sleep' | 'step', near: number): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const now = this.ctx.currentTime;
    const loud = near * near;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const length = what === 'step' ? 0.24 : 0.6;
    osc.frequency.setValueAtTime(what === 'step' ? 92 : what === 'wake' ? 58 : 110, now);
    osc.frequency.exponentialRampToValueAtTime(what === 'wake' ? 104 : 44, now + length);
    g.gain.setValueAtTime((what === 'step' ? 0.2 : 0.26) * loud, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + length);
    osc.connect(g);
    this.connectSfx(g, 0.3);
    osc.start(now);
    osc.stop(now + length + 0.02);
    this.playNoiseBurst(length, what === 'wake' ? 260 : 520, what === 'wake' ? 620 : 140, (what === 'step' ? 0.05 : 0.11) * loud);
    if (what === 'wake') this.ping(587, now + 0.5, 0.9, 0.05 * loud);
  }

  private ping(freq: number, at: number, length: number, volume: number, type: OscillatorType = 'sine', echo = 0.3): void {
    const osc = this.ctx!.createOscillator();
    const g = this.ctx!.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(volume, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(g);
    this.connectSfx(g, echo);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  /** Something breaks: a crack, then its pieces landing one after another */
  public playSmash(material: string): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const [low, high, base, length] =
      material === 'wood' ? [160, 900, 190, 0.07]
      : material === 'glass' ? [1800, 5200, 2300, 0.2]
      : material === 'crystal' ? [1200, 4200, 1500, 0.3]
      : material === 'cap' ? [140, 700, 320, 0.12]
      : [420, 2200, 820, 0.09];
    this.playNoiseBurst(0.13, high, low, 0.2);
    const t = this.ctx.currentTime;
    for (let i = 0; i < 5; i++) {
      const at = t + 0.01 + i * 0.055 + Math.random() * 0.04;
      this.ping(base * (0.8 + Math.random() * 0.9), at, length, 0.075 / (1 + i * 0.4), material === 'wood' ? 'triangle' : 'sine', 0.2);
    }
  }

  /** Bells and chimes, always in tune with each other */
  public playRing(kind: 'bell' | 'chime', pitch: number, force: number): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const scale = [293.66, 349.23, 440, 523.25, 587.33];
    const at = Math.floor(pitch * scale.length) % scale.length;
    const t = this.ctx.currentTime;
    const v = 0.05 + force * 0.06;
    if (kind === 'bell') {
      [1, 2.4, 3.01, 4.5].forEach((m, i) => this.ping(scale[at] * m, t, 1.9 / (1 + i * 0.7), v / (1 + i * 1.1), 'sine', 0.6));
    } else {
      for (let i = 0; i < 4; i++) this.ping(scale[(at + i * 2) % 5] * (i > 1 ? 4 : 2), t + i * 0.07, 1.1, v * 0.6, 'sine', 0.6);
    }
  }

  /** Radiant emerald chime when grabbing a Dash Refill Orb */
  public playOrbRefill(): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const now = this.ctx.currentTime;
    [659.25, 987.77].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + i * 0.04;
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.15, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(g);
      this.connectSfx(g, 0.48);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  /** Sparkling celesta shard pickup arpeggio */
  public playShard(collected: number): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const now = this.ctx.currentTime;
    const transpose = Math.pow(1.06, Math.min(collected - 1, 5));
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.value = f * transpose;
      const t = now + i * 0.048;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(g);
      this.connectSfx(g, 0.52);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  /** Breathtaking celestial discovery cascade for unlocking a permanent Audio Relic */
  public playRelicUnlock(): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [293.66, 369.99, 440.0, 554.37, 659.25, 880.0, 1174.66];
    notes.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.value = f;
      const t = now + i * 0.068;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.15, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);
      osc.connect(g);
      this.connectSfx(g, 0.72);
      osc.start(t);
      osc.stop(t + 1.4);
    });
  }

  /** Warm golden bell chime when lighting a mid-level Checkpoint Lantern */
  public playCheckpoint(): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const now = this.ctx.currentTime;
    [440.0, 554.37, 659.25, 880.0].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + i * 0.055;
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(g);
      this.connectSfx(g, 0.62);
      osc.start(t);
      osc.stop(t + 0.95);
    });
  }

  /** Soft gentle oasis splash when entering or leaving warm water */
  public playSplash(): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    this.playNoiseBurst(0.18, 950, 340, 0.14);
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.09);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(g);
    this.connectSfx(g, 0.35);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  /** Soft muted pulse when a Prism Turret emits an energy orb */
  public playTurretFire(): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.12);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    osc.connect(g);
    this.connectSfx(g, 0.32);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /** Crisp rewarding harmonic chime when phasing straight through a ghosted enemy */
  public playPhaseDodge(): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      const t = now + i * 0.025;
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(g);
      this.connectSfx(g, 0.45);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  /** Crisp glass shatter + soft low sub thump (tactile, never harsh) */
  public playDeath(): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const now = this.ctx.currentTime;
    this.playNoiseBurst(0.22, 1600, 220, 0.19);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.22);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(g);
    this.connectSfx(g, 0.25);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  /** Serene triumphant finale chord bathed in hall reverb */
  public playComplete(): void {
    if (!this.ctx || !this.dryDest || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [293.66, 369.99, 440.0, 554.37, 659.25, 880.0, 1174.66];
    chord.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = i < 2 ? 'triangle' : 'sine';
      osc.frequency.value = f;
      const t = now + i * 0.055;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
      osc.connect(g);
      this.connectSfx(g, 0.68);
      osc.start(t);
      osc.stop(t + 1.85);
    });
  }

  public dispose(): void {
    this.stopActiveTrack(0.08);
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  private playNoiseBurst(
    duration: number,
    startFreq: number,
    endFreq: number,
    volume: number
  ): void {
    if (!this.ctx || !this.dryDest || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    filter.Q.value = 1.0;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(g);
    this.connectSfx(g, 0.25);
    src.start(now);
    src.stop(now + duration + 0.02);
  }
}
