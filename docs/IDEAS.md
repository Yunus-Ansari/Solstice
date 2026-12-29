# Solstice: brainstorming notes

Ideas to discuss later. **This file is not part of the game.** Nothing loads it, and it is not
included in the website, the Windows app or the Android app.

An idea here is not a decision. When one is agreed, it moves to "Decided" and gets built.

## To discuss

### Better-looking art without losing speed (raised 30 Dec 2026)

The water, hanging lanterns, characters and enemies don't look good enough yet.

- **Draw once, then stamp.** Draw each detailed piece one time onto a hidden canvas, then copy
  that finished picture every frame. Copying is much cheaper than redrawing, so the art can have
  more detail.
- **Extra touches:** soft glow on lanterns, layered backgrounds, a few animation frames for water,
  shading or outlines on characters.
- **Loading screen before entering the world**, so all the pieces are prepared before play starts.
- **Costs to watch:** memory on cheaper phones, blurry pictures if they are prepared at the wrong
  size, and a short wait at the start.
- **Free plans:** the drawing happens on the player's device, so it uses nothing from Vercel or
  MongoDB. Any downloaded art should stay small (target: under 10 MB).

Questions to settle:

1. Which pieces first: water, lanterns, enemies or the main character?
2. Keep the current flat, dark look with more detail, or change the style?

### A chair to rest on at the lanterns (raised 30 Dec 2026)

Right now a rest lantern works just by touching it: hearts refill and it becomes the place you
return to. It does not feel like resting.

- **Idea:** put a chair or bench beside each lantern. Press a button, the traveler sits down, the
  hearts refill and the game saves your spot.
- **Button (preferred):** press up to sit, like the benches in Hollow Knight. Phones have no up
  button, so a small "Sit" button appears there only when you are next to the chair.
- **Watch out:** on the keyboard, up arrow and W also jump. Next to a chair they would have to sit
  instead, with Space still jumping.

Questions to settle:

1. Should touching the lantern still work, or only sitting?

### A map, given by a mapmaker who hums (raised 30 Dec 2026)

Explore has no map yet, small or full-size. The game already remembers which rooms you have visited.

- **Idea:** like in Hollow Knight, a character gives you the map. You have to find them first, then
  the map fills in as you explore.
- **Humming:** the mapmaker hums their own little tune. You hear it before you see them, and it gets
  louder as you get closer, so the sound leads you there.
- **Make it ours:** our own character and our own tune, not copies of the ones in Hollow Knight.
- **Free plans:** the game makes its sounds with code, so a hummed tune would add almost nothing to
  the download.

Questions to settle:

1. Who is it: the Lantern Keeper, or a new character?
2. Is the map free, or does it cost shards?
3. One mapmaker for the whole world, or one hiding in each biome with that biome's map?
4. A full map you open, a small one in the corner, or both? Phones need a button for it.

### More characters, with a story to follow (raised 30 Dec 2026)

Explore only has the Lantern Keeper and the Echo Spirit. Hollow Knight feels alive because many
characters live in it, each with their own small story.

- **Possible characters:** the humming mapmaker, a lost wanderer you keep meeting in new places, and
  a merchant who trades for shards. The Trials already have a Relic Scholar and stone Monoliths
  that could appear in the world too.
- **Keep it short:** a line or two each time you meet, with new lines as you get further.
- **Needs a bigger world first:** see the next idea. Finding someone only feels special when there
  is room to be lost in.

Questions to settle:

1. What is the main story they all hint at? The Trials start it: the sky broke in two.
2. How do you talk to them: walk close, as now, or press up like the chair?

### Bigger rooms, so finding someone means something (raised 30 Dec 2026)

Crossing a room takes only 5 to 10 seconds now. Six of the 39 planned rooms are built, so the world
will grow, but the rooms themselves are also small.

- **Idea:** mix the sizes. Keep small rooms for rest and quiet, and make some rooms two or three
  times larger, with more than one way through.
- **Side paths:** hidden corners off the main path, where characters, shards and secrets can be.
- **Not just longer:** a long empty walk is worse than a short one. Extra space needs something in
  it: a climb, an enemy, a puzzle or a secret.
- **Speed:** the game now draws only what is on screen, so larger rooms should not slow it down.

Questions to settle:

1. Enlarge the six Dawn Ruins rooms first, or build new rooms at the larger size and come back?

### What to do with the 20 original levels

They stay as Trials for now. Decide later whether to keep, rework or fold them into the world.

## Decided

- Connected world with rooms and doors, going up, down, left and right.
- Four hearts instead of one hit, in the connected world.
- Co-op as Sun and Moon.
- The 20 original levels stay as Trials, and the versus race uses them.
