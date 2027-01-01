import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioEngine } from '../src/audio/audioEngine';

/** Stands in for the browser's sound system: every number can be set, every node connected */
const param = () => ({
  value: 0,
  cancelScheduledValues: vi.fn(),
  setValueAtTime: vi.fn(),
  linearRampToValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
  setTargetAtTime(this: { value: number }, v: number) {
    this.value = v;
  },
});
const node = () => ({
  gain: param(), frequency: param(), detune: param(), Q: param(), pan: param(),
  threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(),
  connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
});

class FakeContext {
  static made: FakeContext[] = [];
  state = 'running';
  currentTime = 0;
  sampleRate = 100;
  destination = { speakers: true };
  gains: ReturnType<typeof node>[] = [];
  constructor() {
    FakeContext.made.push(this);
  }
  createGain() {
    const g = node();
    this.gains.push(g);
    return g;
  }
  createDynamicsCompressor = node;
  createConvolver = node;
  createBiquadFilter = node;
  createOscillator = node;
  createBufferSource = node;
  createStereoPanner = node;
  createBuffer(_channels: number, length: number) {
    return { getChannelData: () => new Float32Array(length) };
  }
  suspend = async () => void (this.state = 'suspended');
  resume = async () => void (this.state = 'running');
  close = async () => void (this.state = 'closed');
  /** How loud the one way out to the speakers is */
  get loudness() {
    return this.gains.find((g) => g.connect.mock.calls.some(([to]) => to === this.destination))!.gain.value;
  }
}

describe('switching the sound on and off', () => {
  let page: EventTarget & { hidden: boolean };

  beforeEach(() => {
    vi.useFakeTimers();
    FakeContext.made = [];
    page = Object.assign(new EventTarget(), { hidden: false });
    const win = Object.assign(new EventTarget(), {
      AudioContext: FakeContext,
      innerWidth: 1280,
      setInterval: (f: () => void, ms: number) => setInterval(f, ms),
      clearInterval: (id?: number) => clearInterval(id),
      setTimeout: (f: () => void, ms: number) => setTimeout(f, ms),
    });
    vi.stubGlobal('window', win);
    vi.stubGlobal('document', page);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('goes silent and comes back with every press', () => {
    const audio = new AudioEngine();
    audio.unlock();
    const [ctx] = FakeContext.made;
    expect(ctx.loudness).toBeGreaterThan(0);
    for (let i = 0; i < 3; i++) {
      expect(audio.toggleMute()).toBe(true);
      expect(ctx.loudness).toBe(0);
      expect(audio.toggleMute()).toBe(false);
      expect(ctx.loudness).toBeGreaterThan(0);
    }
  });

  it('leaves nothing playing once it is closed', () => {
    const audio = new AudioEngine();
    audio.unlock();
    const [ctx] = FakeContext.made;
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    audio.close();
    expect(ctx.state).toBe('closed');
    expect(vi.getTimerCount()).toBe(0);

    // Neither coming back to the page nor a late key press may wake it again
    page.dispatchEvent(new Event('visibilitychange'));
    audio.unlock();
    audio.toggleMute();
    audio.playJump();
    expect(ctx.state).toBe('closed');
    expect(FakeContext.made).toHaveLength(1);
  });
});
