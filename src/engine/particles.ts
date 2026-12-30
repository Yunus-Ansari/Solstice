import { INTERNAL_HEIGHT, INTERNAL_WIDTH } from './constants';
import type { AmbientMote, Particle, ParticleKind, Reality } from './types';

const MAX_PARTICLES = 280;

export class ParticleSystem {
  public particles: Particle[] = [];
  public motes: AmbientMote[] = [];

  constructor() {
    this.initMotes();
  }

  private initMotes(): void {
    this.motes = [];
    for (let i = 0; i < 42; i++) {
      this.motes.push({
        x: Math.random() * INTERNAL_WIDTH,
        y: Math.random() * INTERNAL_HEIGHT,
        size: 1.2 + Math.random() * 2.4,
        speedX: (Math.random() - 0.5) * 14,
        speedY: -8 - Math.random() * 16,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.2 + Math.random() * 0.5,
      });
    }
  }

  public clear(): void {
    this.particles = [];
  }

  private push(p: Particle): void {
    if (this.particles.length >= MAX_PARTICLES) {
      // O(1) ring-like overwrite avoids shifting the whole array
      this.particles[0] = p;
      return;
    }
    this.particles.push(p);
  }

  public update(dt: number, reality: Reality, time: number): void {
    // Update ambient floating motes (drift upward in both; slightly faster embers in eclipse)
    const speedScale = reality === 'solar' ? 0.85 : 1.15;
    for (const m of this.motes) {
      m.x += (m.speedX + Math.sin(time * 0.9 + m.phase) * 8) * dt * speedScale;
      m.y += m.speedY * dt * speedScale;
      if (m.y < -8) {
        m.y = INTERNAL_HEIGHT + 8;
        m.x = Math.random() * INTERNAL_WIDTH;
      }
      if (m.x < -8) m.x = INTERNAL_WIDTH + 8;
      if (m.x > INTERNAL_WIDTH + 8) m.x = -8;
    }

    // Update active particles with O(1) swap-pop removal
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        const last = this.particles.length - 1;
        if (i !== last) this.particles[i] = this.particles[last];
        this.particles.pop();
        continue;
      }
      if (p.kind === 'ring') {
        p.size += p.vx * dt;
      } else {
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.vRot * dt;
        if (p.kind === 'puff' || p.kind === 'dust') {
          p.vx *= Math.pow(0.08, dt);
          if (p.kind === 'dust') p.size += 9 * dt;
        }
      }
    }
  }

  private accentColor(reality: Reality): string {
    return reality === 'solar' ? '#FFF3D6' : '#38F2E6';
  }

  private secondaryColor(reality: Reality): string {
    return reality === 'solar' ? '#E6C28B' : '#8B7BFF';
  }

  public emitJumpPuff(x: number, y: number, reality: Reality): void {
    const color = this.accentColor(reality);
    for (let i = 0; i < 8; i++) {
      const spread = (Math.random() - 0.5) * 140;
      this.push({
        x: x + (Math.random() - 0.5) * 14,
        y,
        vx: spread,
        vy: -20 - Math.random() * 60,
        size: 3 + Math.random() * 3.5,
        life: 0,
        maxLife: 0.24 + Math.random() * 0.14,
        color: i % 2 === 0 ? color : this.secondaryColor(reality),
        alpha: 0.85,
        gravity: 40,
        kind: 'puff',
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public emitLandDust(x: number, y: number, impact: number, reality: Reality): void {
    const count = Math.min(12, Math.max(4, Math.round(impact / 65)));
    const color = this.secondaryColor(reality);
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      this.push({
        x: x + side * (2 + Math.random() * 6),
        y: y - 1,
        vx: side * (45 + Math.random() * 95),
        vy: -18 - Math.random() * 55,
        size: 1.6 + Math.random() * 2.2,
        life: 0,
        maxLife: 0.26 + Math.random() * 0.24,
        color,
        alpha: 0.34,
        gravity: 60,
        kind: 'dust',
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public emitFootstep(x: number, y: number, dir: number, reality: Reality): void {
    this.push({
      x: x - dir * 4,
      y: y - 1,
      vx: -dir * (25 + Math.random() * 40),
      vy: -15 - Math.random() * 25,
      size: 2 + Math.random() * 2.2,
      life: 0,
      maxLife: 0.22 + Math.random() * 0.1,
      color: this.secondaryColor(reality),
      alpha: 0.55,
      gravity: 60,
      kind: 'dust',
      rotation: 0,
      vRot: 0,
    });
  }

  /** Clay pieces, and the small lights that were sleeping inside */
  public emitJarBreak(x: number, y: number, vx: number, reality: Reality): void {
    for (let i = 0; i < 9; i++) {
      this.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y - Math.random() * 12,
        vx: vx * 0.35 + (Math.random() - 0.5) * 190,
        vy: -60 - Math.random() * 150,
        size: 2 + Math.random() * 3.2,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        color: i % 3 === 0 ? '#C98B62' : reality === 'solar' ? '#6E4034' : '#3B4A86',
        alpha: 1,
        gravity: 620,
        kind: 'shatter',
        rotation: Math.random() * 6,
        vRot: (Math.random() - 0.5) * 16,
      });
    }
    for (let i = 0; i < 7; i++) {
      this.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y - 6,
        vx: (Math.random() - 0.5) * 50,
        vy: -30 - Math.random() * 50,
        size: 1.4 + Math.random() * 1.4,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.7,
        color: reality === 'solar' ? '#FFE3A0' : '#9FF7F0',
        alpha: 0.95,
        gravity: -26,
        kind: 'dust',
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public emitWallSpark(x: number, y: number, wallDir: -1 | 1, reality: Reality): void {
    const color = this.accentColor(reality);
    // Dust where the feet rub the stone
    this.push({
      x,
      y: y + 11,
      vx: -wallDir * (12 + Math.random() * 26),
      vy: -30 - Math.random() * 30,
      size: 1.8 + Math.random() * 2.2,
      life: 0,
      maxLife: 0.3 + Math.random() * 0.16,
      color: this.secondaryColor(reality),
      alpha: 0.5,
      gravity: 10,
      kind: 'dust',
      rotation: 0,
      vRot: 0,
    });
    // Sparks where the hand holds on
    {
      this.push({
        x,
        y: y - 12 + (Math.random() - 0.5) * 4,
        vx: -wallDir * (20 + Math.random() * 45),
        vy: -35 - Math.random() * 60,
        size: 1.2 + Math.random() * 1.4,
        life: 0,
        maxLife: 0.18 + Math.random() * 0.12,
        color,
        alpha: 0.9,
        gravity: 220,
        kind: 'spark',
        rotation: Math.random() * Math.PI,
        vRot: 6,
      });
    }
  }

  /** A flower throwing somebody: petals torn loose, and spores that hang in the air behind them */
  public emitBloomBurst(x: number, y: number, reality: Reality): void {
    const petals = reality === 'solar' ? ['#FFF4CF', '#F2B04A'] : ['#E9E4FF', '#8E82F0'];
    const spore = reality === 'solar' ? '#A8FFF4' : '#FFE08A';
    for (let i = 0; i < 12; i++) {
      const angle = -Math.PI * (0.08 + Math.random() * 0.84);
      const speed = 90 + Math.random() * 150;
      this.push({
        x: x + (Math.random() - 0.5) * 22,
        y: y - 4,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 2.6,
        life: 0,
        maxLife: 0.5 + Math.random() * 0.45,
        color: petals[i % 2],
        alpha: 0.95,
        gravity: 260,
        kind: 'shard',
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 9,
      });
    }
    for (let i = 0; i < 18; i++) {
      this.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y - Math.random() * 10,
        vx: (Math.random() - 0.5) * 70,
        vy: -60 - Math.random() * 330,
        size: 1.4 + Math.random() * 1.8,
        life: 0,
        maxLife: 0.6 + Math.random() * 0.7,
        color: i % 4 === 0 ? '#FFFFFF' : spore,
        alpha: 0.9,
        gravity: 120,
        kind: 'puff',
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public emitBounceBurst(x: number, y: number, padColor: string): void {
    // Expanding ring
    this.push({
      x,
      y,
      vx: 240, // expansion rate px/s
      vy: 0,
      size: 10,
      life: 0,
      maxLife: 0.26,
      color: padColor,
      alpha: 0.95,
      gravity: 0,
      kind: 'ring',
      rotation: 0,
      vRot: 0,
    });
    for (let i = 0; i < 16; i++) {
      const angle = -Math.PI * (0.1 + Math.random() * 0.8);
      const speed = 110 + Math.random() * 210;
      this.push({
        x: x + (Math.random() - 0.5) * 20,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.5 + Math.random() * 3,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.2,
        color: i % 3 === 0 ? '#FFFFFF' : padColor,
        alpha: 0.95,
        gravity: 340,
        kind: 'spark',
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 12,
      });
    }
  }

  public emitShardPickup(x: number, y: number, color: string): void {
    this.push({
      x,
      y,
      vx: 210,
      vy: 0,
      size: 8,
      life: 0,
      maxLife: 0.34,
      color,
      alpha: 0.95,
      gravity: 0,
      kind: 'ring',
      rotation: 0,
      vRot: 0,
    });
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const speed = 75 + Math.random() * 145;
      this.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 3.5,
        life: 0,
        maxLife: 0.4 + Math.random() * 0.22,
        color: i % 3 === 0 ? '#FFFFFF' : color,
        alpha: 1,
        gravity: 90,
        kind: 'shard',
        rotation: angle,
        vRot: (Math.random() - 0.5) * 10,
      });
    }
  }

  public emitRelicPickup(x: number, y: number, color: string): void {
    // Double expanding harmonic resonance rings
    this.push({
      x,
      y,
      vx: 250,
      vy: 0,
      size: 10,
      life: 0,
      maxLife: 0.45,
      color,
      alpha: 0.95,
      gravity: 0,
      kind: 'ring',
      rotation: 0,
      vRot: 0,
    });
    this.push({
      x,
      y,
      vx: 155,
      vy: 0,
      size: 6,
      life: 0,
      maxLife: 0.52,
      color: '#FFFFFF',
      alpha: 0.85,
      gravity: 0,
      kind: 'ring',
      rotation: 0,
      vRot: 0,
    });
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const speed = 70 + Math.random() * 170;
      this.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        size: 3 + Math.random() * 3.5,
        life: 0,
        maxLife: 0.5 + Math.random() * 0.25,
        color: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? color : '#38F2E6',
        alpha: 1,
        gravity: 40,
        kind: 'shard',
        rotation: angle,
        vRot: (Math.random() - 0.5) * 10,
      });
    }
  }

  public emitPhaseShiftBurst(x: number, y: number, reality: Reality): void {
    const color = reality === 'solar' ? '#FFD166' : '#38F2E6';
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const speed = 60 + Math.random() * 110;
      this.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.2 + Math.random() * 2.5,
        life: 0,
        maxLife: 0.22 + Math.random() * 0.14,
        color,
        alpha: 0.9,
        gravity: 0,
        kind: 'spark',
        rotation: angle,
        vRot: 8,
      });
    }
  }

  /** Sparks thrown back by a dash, with dust when it starts from the ground */
  public emitDash(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    feetY: number | null,
    reality: Reality
  ): void {
    const back = Math.atan2(-dirY, -dirX);
    for (let i = 0; i < 9; i++) {
      const angle = back + (Math.random() - 0.5) * 1.1;
      const speed = 70 + Math.random() * 150;
      this.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 1.6 + Math.random() * 2,
        life: 0,
        maxLife: 0.24 + Math.random() * 0.2,
        color: reality === 'solar' ? '#FFD166' : '#38F2E6',
        alpha: 0.9,
        gravity: 40,
        kind: 'spark',
        rotation: angle,
        vRot: 6,
      });
    }
    if (feetY !== null && dirX !== 0) {
      const dir = Math.sign(dirX);
      for (let i = 0; i < 6; i++) this.emitFootstep(x - dir * i * 2, feetY, dir * (1 + i * 0.4), reality);
    }
  }

  public emitDeathShatter(x: number, y: number, reality: Reality): void {
    const primary = reality === 'solar' ? '#FFD166' : '#38F2E6';
    const secondary = reality === 'solar' ? '#E6C28B' : '#FF5E7E';
    this.push({
      x,
      y,
      vx: 290,
      vy: 0,
      size: 6,
      life: 0,
      maxLife: 0.22,
      color: primary,
      alpha: 0.95,
      gravity: 0,
      kind: 'ring',
      rotation: 0,
      vRot: 0,
    });
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const speed = 90 + Math.random() * 230;
      const kind: ParticleKind = i % 2 === 0 ? 'shatter' : 'spark';
      this.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        size: 3.5 + Math.random() * 4.5,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.24,
        color: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? primary : secondary,
        alpha: 1,
        gravity: 420,
        kind,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 18,
      });
    }
  }

  public emitReform(x: number, y: number, reality: Reality): void {
    const color = this.accentColor(reality);
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2;
      const dist = 34 + Math.random() * 14;
      this.push({
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        vx: -Math.cos(angle) * 165,
        vy: -Math.sin(angle) * 165,
        size: 2.5 + Math.random() * 2.5,
        life: 0,
        maxLife: 0.2,
        color,
        alpha: 0.9,
        gravity: 0,
        kind: 'reform',
        rotation: angle,
        vRot: 0,
      });
    }
  }

  public emitSplash(x: number, y: number): void {
    // Crisp expanding surface ripple ring + water droplets
    this.push({
      x,
      y,
      vx: 150,
      vy: 0,
      size: 6,
      life: 0,
      maxLife: 0.36,
      color: '#CCFBF1',
      alpha: 0.85,
      gravity: 0,
      kind: 'ring',
      rotation: 0,
      vRot: 0,
    });
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      this.push({
        x: x + side * (2 + Math.random() * 8),
        y: y - 2,
        vx: side * (35 + Math.random() * 85),
        vy: -90 - Math.random() * 110,
        size: 2.2 + Math.random() * 2.5,
        life: 0,
        maxLife: 0.34 + Math.random() * 0.16,
        color: i % 2 === 0 ? '#99F6E4' : '#ECFEFF',
        alpha: 0.9,
        gravity: 420,
        kind: 'dust',
        rotation: 0,
        vRot: 0,
      });
    }
  }

  public emitPortalAmbient(x: number, y: number, reality: Reality): void {
    const color = Math.random() > 0.5 ? '#FFD166' : '#38F2E6';
    const angle = Math.random() * Math.PI * 2;
    const dist = 14 + Math.random() * 10;
    this.push({
      x: x + Math.cos(angle) * dist,
      y: y + Math.sin(angle) * dist,
      vx: -Math.sin(angle) * 28,
      vy: Math.cos(angle) * 28 - 10,
      size: 1.8 + Math.random() * 1.8,
      life: 0,
      maxLife: 0.45 + Math.random() * 0.25,
      color: reality === 'solar' ? color : '#38F2E6',
      alpha: 0.75,
      gravity: 0,
      kind: 'portal',
      rotation: angle,
      vRot: 0,
    });
  }
}
