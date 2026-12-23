import { FIXED_DT, MAX_FRAME_DT } from './constants';

export class FixedTimestepLoop {
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private running = false;

  // FPS measurement
  private fpsFrames = 0;
  private fpsTimer = 0;
  public fps = 60;

  private onTick: (dt: number) => void;
  private onRender: (alpha: number, fps: number) => void;

  constructor(onTick: (dt: number) => void, onRender: (alpha: number, fps: number) => void) {
    this.onTick = onTick;
    this.onRender = onRender;
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = performance.now();
    this.accumulator = 0;
    this.fpsFrames = 0;
    this.fpsTimer = 0;
    this.rafId = requestAnimationFrame(this.frame);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public resetAccumulator(): void {
    this.accumulator = 0;
    this.lastTimestamp = performance.now();
  }

  private frame = (timestamp: number): void => {
    if (!this.running) return;

    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const clampedDt = Math.max(0, Math.min(rawDt, MAX_FRAME_DT));

    this.fpsFrames++;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsTimer);
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    this.accumulator += clampedDt;
    let steps = 0;
    while (this.accumulator >= FIXED_DT && steps < 6) {
      this.onTick(FIXED_DT);
      this.accumulator -= FIXED_DT;
      steps++;
    }

    const alpha = this.accumulator / FIXED_DT;
    this.onRender(alpha, this.fps);
    this.rafId = requestAnimationFrame(this.frame);
  };
}
