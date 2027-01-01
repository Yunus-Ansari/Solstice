/**
 * Phase 1 Story Mode & Friendly NPCs (100% client-side, 0 DB bytes, 0 Vercel API calls).
 *
 * Each NPC anchors automatically to the level's SPAWN or CHECKPOINT tile with a small
 * horizontal offset so it never floats in midair and never alters level collision/tests.
 */
export type NpcKind = 'keeper' | 'monolith' | 'scholar' | 'spirit' | 'mapmaker';

export interface StoryNpcDef {
  levelId: string;
  kind: NpcKind;
  name: string;
  /** Which landmark tile to stand beside */
  anchor: 'spawn' | 'checkpoint';
  /** Offset in tiles horizontally from the anchor (positive = right, negative = left) */
  offsetCols: number;
  /** Stands on this tile [col, row] instead of beside a landmark */
  at?: [number, number];
  /** 1-2 poetic lines shown as a non-blocking whisper when the player walks near */
  line: string;
  /** A conversation that comes before `line`, one part after another */
  talk?: string[];
  /** What they say instead when you come back later, one part after another */
  later?: string[];
  /** Optional chapter label shown quietly above speaker name */
  chapter?: string;
  /** Extra height for the speech bubble, to clear something tall beside them */
  bubbleLift?: number;
}

export const STORY_NPCS: StoryNpcDef[] = [
  // Connected world — Dawn Ruins
  {
    levelId: 'first-light',
    kind: 'keeper',
    name: 'Lantern Keeper',
    anchor: 'spawn',
    offsetCols: -2,
    chapter: 'DAWN RUINS',
    line: 'This gate opens from far away, pilgrim. Its lever stands past the last caravan. Follow the light to the right.',
  },
  {
    levelId: 'first-light',
    kind: 'spirit',
    name: 'Echo Spirit',
    anchor: 'spawn',
    offsetCols: 24,
    line: 'Golden walls are solid only in the Sun, blue ones only in Eclipse. Shift, and walk through.',
  },
  {
    levelId: 'lantern-rest',
    kind: 'keeper',
    name: 'Lantern Keeper',
    anchor: 'checkpoint',
    // Beyond the bench: close enough to talk to someone resting, with a clear gap
    offsetCols: 3.9,
    bubbleLift: 14,
    line: 'Sit on the bench and your hearts return. If you fall, you will wake here. Paths lead up, onward, and below: dash at the cracked floor.',
  },
  {
    levelId: 'starfall-vault',
    kind: 'keeper',
    name: 'Lantern Keeper',
    anchor: 'checkpoint',
    offsetCols: 3.9,
    bubbleLift: 14,
    chapter: 'MIRROR CANYON',
    line: 'Four lamps went out in this hall. Your lantern can wake them. When all four burn, the inner gate will open.',
  },
  {
    levelId: 'hollow-gate',
    kind: 'spirit',
    name: 'Echo Spirit',
    anchor: 'checkpoint',
    offsetCols: 4.4,
    bubbleLift: 14,
    chapter: 'HOLLOW UNDERWORLD',
    line: 'The lake is deeper than it looks. Swim down, in the Sun, and there is a way under the wall.',
  },
  {
    levelId: 'twin-minarets',
    kind: 'spirit',
    name: 'Echo Spirit',
    anchor: 'checkpoint',
    offsetCols: 2,
    line: 'In the Sun, warm air climbs between the towers. Let it carry you.',
  },
  {
    levelId: 'dawnbreak-causeway',
    kind: 'spirit',
    name: 'Echo Spirit',
    anchor: 'checkpoint',
    offsetCols: 0,
    at: [102, 23],
    line: 'A giant from the older days. It sleeps under the Sun. At night it wakes, and walks as it always has.',
  },
  // The village
  {
    levelId: 'evenfall',
    kind: 'mapmaker',
    name: 'Mapmaker',
    bubbleLift: 20,
    anchor: 'checkpoint',
    offsetCols: 0,
    at: [14, 15],
    chapter: 'EVENFALL',
    talk: [
      'Hm-hm-hmmm... oh! Footsteps. I thought that was my own foot, keeping time.',
      'You followed the humming, did you not? Good. That is what it is for.',
      'I make maps. I walk, I look, I hum, and then I draw what I saw.',
      'And you came through the ruins? On foot? With only that little lantern?',
      '...You do not say much. That is all right. Most places do not, and I like them best.',
    ],
    line: 'Here, my map of the ruins. Take it! Where the line is dotted, you have not been yet.',
    later: [
      'Ah, the quiet one! Come closer. The ink needs a moment anyway.',
      'I have drawn this village eleven times. It comes out a little different every time.',
      'When you hear me humming out there, come and find me. I will have something new for you.',
    ],
  },
  {
    levelId: 'evenfall',
    kind: 'keeper',
    name: 'Lantern Keeper',
    anchor: 'checkpoint',
    offsetCols: 5,
    bubbleLift: 14,
    line: 'Nothing will hurt you in Evenfall. Sit down, and stay as long as you like.',
  },
  {
    levelId: 'evenfall',
    kind: 'scholar',
    name: 'Relic Scholar',
    anchor: 'checkpoint',
    offsetCols: 0,
    at: [55, 17],
    line: 'The store is closed for now. I come by every day to look.',
  },
  // The mapmaker, out drawing the other areas
  {
    levelId: 'mirror-canyon',
    kind: 'mapmaker',
    name: 'Mapmaker',
    bubbleLift: 20,
    anchor: 'checkpoint',
    offsetCols: 0,
    at: [107, 31],
    talk: [
      'Hm-hmm... wait. Are you you, or are you the reflection?',
      'Hold still. Dust on the cloak, dust on the boots... Reflections are never that dusty. Hello!',
      'This canyon is the same on both sides. So I drew one half, and folded the paper.',
      'Then I got lost. Twice. Inside my own map.',
    ],
    line: 'It is right now, I promise. Here, take it. And if you meet me in there, say hello.',
    later: [
      'You again! Or the other one. Either way, it is good to see you.',
      'Left in the Moon, right in the Sun. I say it aloud at every corner.',
    ],
  },
  {
    levelId: 'dust-cellar',
    kind: 'mapmaker',
    name: 'Mapmaker',
    bubbleLift: 20,
    anchor: 'checkpoint',
    offsetCols: 0,
    at: [27, 42],
    talk: [
      'Hm-hmm... shh. Listen. Do you hear that? My tune comes back, a moment later.',
      'At first I thought somebody else was humming down here. It was rather nice.',
      'Do you like the dark? No? Me neither. I keep my lantern very full.',
      'I drew as far as the light would reach. Beyond that I only wrote: careful.',
    ],
    line: 'There, mind the wet ink! The underworld is yours now. The map of it, I mean.',
    later: [
      'Still down here? So am I. The echo and I are working on a second verse.',
      'If you lose your way, follow the humming back. I will leave my light on for you.',
    ],
  },
  {
    levelId: 'skyway-relay',
    kind: 'mapmaker',
    name: 'Mapmaker',
    bubbleLift: 20,
    anchor: 'checkpoint',
    offsetCols: 0,
    at: [98, 12],
    talk: [
      'Hm-hm... hold on to your hood! The wind has taken two maps from me already.',
      'One went over that edge. A bird has the other. I hope it is useful to the bird.',
      'You climbed all the way up here? Then look back a moment. That was all you.',
      'Down there it felt so big. From up here, it fits on one sheet of paper.',
    ],
    line: 'This is the last one, so hold it with both hands. The heights. Take good care of it!',
    later: [
      'Careful, a loose sheet! ...No. That was only a cloud.',
      'The view is good, but the wind is bad for paper. I stay for the view.',
    ],
  },
  // Act I — Dawn Ruins
  {
    levelId: 'level-1',
    kind: 'keeper',
    name: 'Lantern Keeper',
    anchor: 'spawn',
    offsetCols: -1.6,
    chapter: 'ACT I · DAWN RUINS',
    line: 'The sky broke in two, pilgrim. Shift between Sun and Eclipse—and climb.',
  },
  {
    levelId: 'level-1',
    kind: 'spirit',
    name: 'Echo Spirit',
    anchor: 'checkpoint',
    offsetCols: -1.1,
    line: 'Warm water holds your breath in the Sun; it turns to solid glass at dusk.',
  },
  {
    levelId: 'level-2',
    kind: 'scholar',
    name: 'Relic Scholar',
    anchor: 'spawn',
    offsetCols: -1.3,
    line: 'A glowing note waits high above the caravan—listen closely.',
  },
  {
    levelId: 'level-3',
    kind: 'monolith',
    name: 'Dawn Monolith',
    anchor: 'spawn',
    offsetCols: -1.3,
    line: 'Here the canyon remembers one sky. Shift boldly; thorns become flowers.',
  },
  {
    levelId: 'level-4',
    kind: 'keeper',
    name: 'Lantern Keeper',
    anchor: 'checkpoint',
    offsetCols: -1.0,
    chapter: 'ACT II · TWIN HEIGHTS',
    line: 'Halfway between dawn and shadow, the spires begin to test your rhythm.',
  },
  // Act II — Shattered Aqueduct & Shifting Vaults
  {
    levelId: 'level-6',
    kind: 'spirit',
    name: 'Tide Spirit',
    anchor: 'spawn',
    offsetCols: -1.2,
    line: 'Do not rush the crumbling stone. Your dash remembers the air.',
  },
  {
    levelId: 'level-7',
    kind: 'monolith',
    name: 'Aqueduct Monolith',
    anchor: 'spawn',
    offsetCols: -1.2,
    chapter: 'ACT III · AQUEDUCT',
    line: 'Pilgrims crossed these broken arches by trusting what only appears in shadow.',
  },
  {
    levelId: 'level-8',
    kind: 'scholar',
    name: 'Relic Scholar',
    anchor: 'checkpoint',
    offsetCols: -1.0,
    line: 'Every soundscape you reclaim brings a note of the old sky back to life.',
  },
  // Act III — Citadel Locks
  {
    levelId: 'level-10',
    kind: 'keeper',
    name: 'Lantern Keeper',
    anchor: 'spawn',
    offsetCols: -1.3,
    chapter: 'ACT IV · CITADEL',
    line: 'Phase-locks silence your lantern. Choose your form before stepping inside.',
  },
  {
    levelId: 'level-11',
    kind: 'monolith',
    name: 'Citadel Monolith',
    anchor: 'spawn',
    offsetCols: -1.2,
    line: 'Time slows in the violet seal. Only steady leaps answer the lock.',
  },
  {
    levelId: 'level-13',
    kind: 'spirit',
    name: 'Crown Spirit',
    anchor: 'spawn',
    offsetCols: -1.3,
    line: 'Few have reached the Crown of Solstice. The Sovereign watches ahead.',
  },
  // Act IV — Ascent & Finale
  {
    levelId: 'level-14',
    kind: 'scholar',
    name: 'Relic Scholar',
    anchor: 'spawn',
    offsetCols: -1.2,
    chapter: 'FINALE · THE CROWN',
    line: 'The labyrinth was built to separate dawn from dusk. Unify them.',
  },
  {
    levelId: 'level-15',
    kind: 'keeper',
    name: 'Lantern Keeper',
    anchor: 'spawn',
    offsetCols: -1.2,
    line: 'One spire left, Horizon Bearer. Keep your lantern burning bright.',
  },
  {
    levelId: 'level-16',
    kind: 'monolith',
    name: 'Sovereign Monolith',
    anchor: 'spawn',
    offsetCols: -1.3,
    line: 'Before you stands the Eclipse Sovereign. Harmonize the broken sky.',
  },
  // Chapter V — The Hollow Underworld (Preview)
  {
    levelId: 'level-17',
    kind: 'scholar',
    name: 'Cavern Scholar',
    anchor: 'spawn',
    offsetCols: -1.2,
    chapter: 'CHAPTER V · UNDERWORLD',
    line: 'Below the ruins sleep forgotten tunnels. Drop deep—secrets wait underground.',
  },
  {
    levelId: 'level-20',
    kind: 'monolith',
    name: 'Abyssal Monolith',
    anchor: 'spawn',
    offsetCols: -1.2,
    chapter: 'BOSS · TIDE LEVIATHAN',
    line: 'Freeze the abyss beneath your feet and strike the Leviathan core.',
  },
];

export function getNpcsForLevel(levelId: string): StoryNpcDef[] {
  return STORY_NPCS.filter((n) => n.levelId === levelId);
}
