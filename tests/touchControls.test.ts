import { describe, expect, it } from 'vitest';
import { InputManager } from '../src/engine/input';
import { STORY_NPCS } from '../src/data/storyNpcs';
import { GameSimulation } from '../src/engine/simulation';
import { paginateSpeech, speechPageAt } from '../src/engine/speech';
import { stickVector, trailBase } from '../src/engine/touchStick';
import { SOLSTICE_WORLD as WORLD } from '../src/levels/worldRooms';

const at = (deg: number, dist = 40) =>
  stickVector(Math.cos((deg * Math.PI) / 180) * dist, -Math.sin((deg * Math.PI) / 180) * dist, 40);

describe('phone joystick', () => {
  it('points in all eight directions', () => {
    expect([0, 45, 90, 135, 180, 225, 270, 315].map((d) => at(d))).toEqual([
      { moveX: 1, moveY: 0 },
      { moveX: 1, moveY: -1 },
      { moveX: 0, moveY: -1 },
      { moveX: -1, moveY: -1 },
      { moveX: -1, moveY: 0 },
      { moveX: -1, moveY: 1 },
      { moveX: 0, moveY: 1 },
      { moveX: 1, moveY: 1 },
    ]);
  });

  it('keeps running level when the thumb wobbles, and rests in the middle', () => {
    for (const d of [-30, -15, 15, 25]) expect(at(d)).toEqual({ moveX: 1, moveY: 0 });
    expect(at(90, 8)).toEqual({ moveX: 0, moveY: 0 });
  });

  it('trails a thumb past the rim so turning back is quick', () => {
    expect(trailBase({ x: 0, y: 0 }, { x: 30, y: 0 }, 40)).toEqual({ x: 0, y: 0 });
    expect(trailBase({ x: 0, y: 0 }, { x: 100, y: 0 }, 40)).toEqual({ x: 60, y: 0 });
  });

  it('aims the dash with and without a jump, and never jumps by itself', () => {
    const input = new InputManager();
    input.setTouchInput({ moveX: 0, moveY: -1 });
    const up = input.consumeTick();
    expect(up.moveY).toBe(-1);
    expect(up.jumpPressed || up.jumpHeld).toBe(false);

    for (const [moveX, moveY] of [[0, -1], [1, -1], [0, 1], [-1, 1], [-1, 0]]) {
      const sim = new GameSimulation(WORLD.rooms['first-light'], { initialMode: 'playing' });
      sim.player.y -= 60;
      input.setTouchInput({ moveX, moveY, dashHeld: true });
      sim.step(input.consumeTick(), 1 / 60);
      input.setTouchInput({ dashHeld: false });
      input.consumeTick();
      expect([Math.sign(sim.player.dashDirX), Math.sign(sim.player.dashDirY)]).toEqual([moveX, moveY]);
    }
  });

  it('counts a tap that starts and ends between two game steps', () => {
    const input = new InputManager();
    input.setTouchInput({ dashHeld: true });
    input.setTouchInput({ dashHeld: false });
    expect(input.consumeTick().dashPressed).toBe(true);
    expect(input.consumeTick().dashPressed).toBe(false);
  });
});

describe('character speech', () => {
  const measure = (s: string) => s.length * 7;

  it('splits every line into short parts without losing a word', () => {
    for (const npc of STORY_NPCS) {
      for (const [width, lines] of [[250, 2], [250, 3], [300, 1]]) {
        const pages = paginateSpeech(npc.line, width, lines, measure);
        expect(pages.flat().join(' ')).toBe(npc.line);
        for (const page of pages) {
          expect(page.length).toBeLessThanOrEqual(lines);
          for (const l of page) expect(measure(l)).toBeLessThanOrEqual(width);
        }
      }
    }
  });

  it('shows each part in turn, then starts over', () => {
    const pages = [['one'], ['two']];
    expect([0, 2.7, 5.3].map((t) => speechPageAt(pages, t))).toEqual([0, 1, 0]);
  });

  it('tells the screen who is talking', () => {
    const sim = new GameSimulation(WORLD.rooms['first-light'], { initialMode: 'playing' });
    expect(sim.getSnapshot().speech?.name).toBe('Lantern Keeper');
    sim.player.x += 400;
    expect(sim.getSnapshot().speech).toBeNull();
  });
});

