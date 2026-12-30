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

### Bosses that look good and run fast (raised 31 Dec 2026)

The two bosses in the game now, the Eclipse Sovereign and the Tide Leviathan, look bad. They are
simple shapes that the game redraws on every frame. New bosses must look good and must not slow the
game down.

- **Agree the look first:** show a picture of each boss, standing and attacking, before building the
  fight. Nothing goes into the game until the look is approved.
- **Separate moving parts:** body, head, arms and glow are detailed pieces drawn once and then
  stamped each frame, so a boss can breathe, wind up and strike without being redrawn.
- **Clear at a glance:** a strong outline, few colors, and every attack shown by a pose before it
  lands. It must read on a small phone screen.
- **Speed test:** measure the fight against the same room without the boss, and test on a real phone.
  If it is slower, simplify before release.
- **First one:** the Mirror Twin, then rework the two old bosses to the same standard.

Questions to settle:

1. Which boss, from any game, has the look you like most?

### The story: full lore, told in fragments (raised 31 Dec 2026, to talk about next)

**Decided:** players find the story in pieces, as in Hollow Knight, but there is a complete story
behind the pieces. It must not feel cheap.

How to build it:

1. **Write the whole truth first**, in a private story document: what happened, in order, and why.
2. **Give every boss and character a reason:** what they want, what they lost, and what they know or
   get wrong.
3. **Give each biome one chapter** of the past, shown by its ruins as well as its words.
4. **Then break it into pieces:** a line of speech, a carved wall, a boss's place in the world.
   Every piece must be true to the full story, and some only make sense later.
5. **One clear goal from the start**, so nobody is lost, plus a short opening and more than one ending.

What the game already says: there was once one sky and it broke in two; pilgrims crossed these lands;
the labyrinth was built to separate dawn from dusk; the Eclipse Sovereign waits at the top.

A first suggestion, not decided: the sky was broken on purpose, by someone trying to save it.
Everything was split in two that day, including the traveler, and the Mirror Twin is the other half.
Making the sky whole again would leave only one of them.

Questions to settle:

1. Who broke the sky, and were they wrong?
2. Who is the traveler, and why does the lantern matter?
3. What feeling should the ending leave: hopeful, sad, or the player's choice?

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
- **Needs a bigger world first:** the rooms are larger now, but most areas are not built yet. Finding someone only feels special when there
  is room to be lost in.

Questions to settle:

1. What is the main story they all hint at? See "The story" above.
2. How do you talk to them: walk close, as now, or press up like the chair?

### What to do with the 20 original levels

They stay as Trials for now. Decide later whether to keep, rework or fold them into the world.

## Decided

- Connected world with rooms and doors, going up, down, left and right.
- Four hearts instead of one hit, in the connected world.
- Co-op as Sun and Moon.
- The 20 original levels stay as Trials, and the versus race uses them.
- Bigger rooms in mixed sizes, with side paths and secrets. Built for the six Dawn Ruins rooms.
- Phone joystick in place of the left and right buttons: floating in horizontal mode, fixed in
  vertical mode. It aims the dash in eight directions and looks up and down. Built 30 Dec 2026.
- Readable character speech, sized by the real screen. In vertical mode the words go in the space
  between the hearts and the buttons. Built 30 Dec 2026.
