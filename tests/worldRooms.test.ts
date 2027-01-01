import { describe, expect, it } from 'vitest';
import { findSpawnTile, overlapsSolid, createPlayerAt } from '../src/engine/physics';
import { arrivalAt } from '../src/engine/world';
import { SOLSTICE_WORLD as WORLD } from '../src/levels/worldRooms';
import { climbOn, exploreRoom, findTraps } from './helpers/roomBot';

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
        for (const heading of [1, -1] as const) {
          const at = arrivalAt(room, door.id, heading);
          expect(at, `${room.id}:${door.id}`).not.toBeNull();
          const p = createPlayerAt(at!.col, at!.row);
          for (const reality of ['solar', 'eclipse'] as const) {
            expect(overlapsSolid(room, p.x, p.y, p.w, p.h, reality), `${room.id}:${door.id}`).toBe(false);
          }
        }
      }
    }
  });
});

describe('gates', { timeout: 30000 }, () => {
  const { levers, lamps, behind } = WORLD.gates;
  const reached = new Map<string, ReturnType<typeof exploreRoom>>();
  const reach = (id: string) => {
    const known = reached.get(id);
    if (known) return known;
    const room = WORLD.rooms[id];
    // Coming in by a door that isn't behind the gate, with the gate still shut
    const door = room.room!.doors.find((d) => !behind[id]?.includes(d.id))!;
    const res = exploreRoom(room, { ...arrivalAt(room, door.id)!, reality: 'solar' }, { gatesShut: true, exhaust: true, maxStates: 40000 });
    reached.set(id, res);
    return res;
  };
  const find = (id: string, tile: string) =>
    WORLD.rooms[id].tiles.flatMap((row, r) => row.flatMap((t, c) => (t === tile ? [`${c},${r}`] : [])));

  it('every gate inside a room has something that opens it', () => {
    const gated = rooms.filter((r) => find(r.id, 'LOCKED_GATE').length > 0).map((r) => r.id);
    expect(gated.sort()).toEqual([...new Set([...Object.values(levers), ...lamps])].sort());
  });

  it.each(Object.keys(levers))('the lever in %s can be reached with the gate shut', (id) => {
    const [lever, ...more] = find(id, 'LEVER');
    expect(more).toEqual([]);
    expect(reach(id).touched).toContain(lever);
  });

  it.each(lamps)('all lamps in %s can be lit with the gate shut', (id) => {
    const all = find(id, 'LAMP');
    expect(all.length).toBeGreaterThan(1);
    const { touched } = reach(id);
    for (const lamp of all) expect(touched).toContain(lamp);
  });

  it('gates really are in the way until they open', () => {
    for (const [id, doors] of Object.entries(behind)) {
      for (const door of doors) expect(reach(id).doors).not.toContain(door);
    }
  });

  it('the whole world can be reached from the start, opening gates on the way', () => {
    // A door counts once the room it leaves from has been reached and it is not behind a shut gate
    const seen = new Set([WORLD.startRoom]);
    const open = new Set<string>();
    for (let before = -1; before !== seen.size + open.size; ) {
      before = seen.size + open.size;
      for (const id of [...seen]) {
        if (levers[id]) open.add(levers[id]);
        for (const door of WORLD.rooms[id].room!.doors) {
          if (behind[id]?.includes(door.id) && !open.has(id)) continue;
          const to = WORLD.links[`${id}:${door.id}`];
          if (behind[to.room]?.includes(to.door)) open.add(to.room);
          seen.add(to.room);
        }
      }
    }
    expect([...seen].sort()).toEqual(rooms.map((r) => r.id).sort());
  });
});

// A bot plays each room with the real physics, using only the buttons the phone has
describe.each(rooms.map((r) => [r.id, r] as const))('%s', (_id, room) => {
  const shardCount = room.tiles.flat().filter((t) => t.startsWith('SHARD_')).length;
  // A floor opening can be left on either side
  const starts = room.room!.doors.flatMap((d) =>
    (d.side === 'bottom' ? ([1, -1] as const) : ([1] as const)).map((h) => arrivalAt(room, d.id, h)!)
  );

  // Each way in is a test of its own, so that they can be run side by side
  const ways = ([['Sun', 'solar'], ['Moon', 'eclipse']] as const).flatMap(([sky, reality]) =>
    starts.map((at, i) => [sky, i + 1, { ...at, reality }] as const)
  );
  it.each(ways)(
    'can be crossed from any door to any other, with every shard reachable, coming in by %s, way %i',
    (_sky, _way, at) => {
      const res = exploreRoom(room, at, { maxStates: 200000 });
      expect([...res.doors].sort()).toEqual(room.room!.doors.map((d) => d.id).sort());
      climbOn(room, res);
      expect(res.shards.size).toBe(shardCount);
    },
    120000
  );

  it('has nowhere to get stuck', () => {
    const from = room.id === WORLD.startRoom ? findSpawnTile(room) : starts[0];
    const { stands, traps } = findTraps(room, { col: from.col, row: from.row, reality: 'solar' });
    expect(stands).toBeGreaterThan(50);
    expect(traps).toEqual([]);
  }, 60000);
});
