import { describe, expect, it } from 'vitest';
import { findSpawnTile, overlapsSolid, createPlayerAt } from '../src/engine/physics';
import { arrivalAt } from '../src/engine/world';
import { SOLSTICE_WORLD as WORLD } from '../src/levels/worldRooms';
import { exploreRoom } from './helpers/roomBot';

const rooms = Object.values(WORLD.rooms);

describe('world map', () => {
  it('links every door both ways, with matching sides', () => {
    const opposite = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' };
    for (const room of rooms) {
      for (const door of room.room!.doors) {
        const to = WORLD.links[`${room.id}:${door.id}`];
        expect(to, `${room.id}:${door.id} leads nowhere`).toBeDefined();
        const other = WORLD.rooms[to.room].room!.doors.find((d) => d.id === to.door);
        expect(other, `${room.id}:${door.id} -> missing door`).toBeDefined();
        expect(other!.side).toBe(opposite[door.side]);
        expect(WORLD.links[`${to.room}:${to.door}`]).toEqual({ room: room.id, door: door.id });
      }
    }
  });

  it('connects every room to the start', () => {
    const seen = new Set([WORLD.startRoom]);
    const queue = [WORLD.startRoom];
    while (queue.length > 0) {
      for (const door of WORLD.rooms[queue.pop()!].room!.doors) {
        for (const room of rooms) {
          const to = WORLD.links[`${room.id}:${door.id}`];
          if (to && seen.has(room.id) && !seen.has(to.room)) {
            seen.add(to.room);
            queue.push(to.room);
          }
        }
      }
    }
    expect(seen.size).toBe(rooms.length);
  });

  it('never puts an arriving player inside a wall, in either reality', () => {
    for (const room of rooms) {
      for (const door of room.room!.doors) {
        const at = arrivalAt(room, door.id);
        expect(at, `${room.id}:${door.id}`).not.toBeNull();
        const p = createPlayerAt(at!.col, at!.row);
        for (const reality of ['solar', 'eclipse'] as const) {
          expect(overlapsSolid(room, p.x, p.y, p.w, p.h, reality), `${room.id}:${door.id}`).toBe(false);
        }
      }
    }
  });
});

// A bot plays each room with the real physics, using only the buttons the phone has
describe.each(rooms.map((r) => [r.id, r] as const))('%s', (_id, room) => {
  const shardCount = room.tiles.flat().filter((t) => t.startsWith('SHARD_')).length;
  const starts = room.room!.doors.map((d) => arrivalAt(room, d.id)!);

  it('can be crossed from any door to any other, with every shard reachable', () => {
    for (const at of starts) {
      for (const reality of ['solar', 'eclipse'] as const) {
        const res = exploreRoom(room, { ...at, reality });
        expect([...res.doors].sort()).toEqual(room.room!.doors.map((d) => d.id).sort());
        expect(res.shards.size).toBe(shardCount);
      }
    }
  }, 30000);

  it('has nowhere to get stuck', () => {
    const found = exploreRoom(room, { ...starts[0], reality: 'solar' }, { exhaust: true, maxStates: 12000 });
    if (room.id === WORLD.startRoom) {
      found.stands.push({ ...findSpawnTile(room), reality: 'solar' });
    }
    const stuck = found.stands.filter(
      (s) => exploreRoom(room, s, { stopAtAnyDoor: true, maxStates: 8000 }).doors.size === 0
    );
    expect(stuck).toEqual([]);
  }, 60000);
});
