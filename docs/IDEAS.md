# Solstice: brainstorming notes

Ideas to discuss later. **This file is not part of the game.** Nothing loads it, and it is not
included in the website, the Windows app or the Android app.

An idea here is not a decision. When one is agreed, it moves to "Decided" and gets built.

## To discuss

### Better-looking art without losing speed (raised 30 Dec 2026)

The lanterns, water, ice, hearts, player, stone, enemies and the new areas are done (see Decided), and so are the
Sun and Moon blocks and the background of the Dawn Ruins. The people you meet, the Trials' background, the
shards and the title screen are still in the old style.

**In the game now, but still waiting for a yes.** Each can be swapped or changed:

- The five enemies, asleep on the side where they are harmless: `characters/enemies.png`
- The stone, style C "carved" in the ruins and style A "rock" in the canyon and caves: `characters/stone.png`
- The crumbling platform, style B "cracked stone": `characters/crumbling-platform.png`
- The thorns and the flowers that launch you, in place of the spikes and springs: `world/thorns-and-flowers.png`
- The six Dawn Ruins rooms with a ruined city behind them, the shaft of the Old Well, and the new Sun and
  Moon blocks: `world/dawn-ruins-rooms.png`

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

1. Are the enemies, the stone, the crumbling platform, and the thorns and flowers right?
2. Are the Dawn Ruins rooms, and the Sun and Moon blocks, right?
3. What comes next: the people you meet, or the background of the Trials?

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

### A map, given by a mapmaker who hums (raised 30 Dec 2026)

**Built so far (31 Dec 2026):** the map screen. Tab, or the map button on a phone, opens it. It shows
every room you have walked through, rest points, closed gates, ways not explored yet, and where you are.
It is free from the start for now.

**The wish:** more like Hollow Knight. The mapmaker gives you the paper, you get or buy a quill, and
then the map fills in as you explore. Suggestion: first paper free, quill bought with shards.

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

### A different dash and attack for Sun and Moon (raised 30 Dec 2026)

Shifting changes the world, but the traveler stays the same. Each side should feel like its own
character. **Look at this together with the attack button. Not agreed, and not to be built yet.**

- **No new buttons for it:** the same Dash and Attack buttons do something different on each side, so
  phones stay simple.
- **First suggestion:** in the Sun, holding Jump glides. In the Moon, Dash passes through thin walls.
- **Attack:** each side gets its own strike, easy to tell apart at a glance.
- **Rooms can use it:** glide over a gap, shift in midair, then dash through a wall.
- **Fits the story:** if the traveler is half of a split person, the Moon side borrows the other
  half's strength, and the Mirror Twin fights with the same moves.
- **When:** before the other biomes are built, because their rooms have to be designed around it.

Questions to settle:

1. What does each side's attack look like?
2. Does the player have both sides from the start, or find the second one later?

### What the player's character is called (raised 30 Dec 2026)

For now it is **the pilgrim**. Two other names were liked and are kept to talk about later:

1. **The Seeker**
2. **The Keeper of the Light.** Very close to the Lantern Keeper, who is already in the game, so one of the
   two would need another name.

### Rework the pets (raised 31 Dec 2026)

The four pets (firefly, jelly, moonlet, prism) are still in the old style and only float beside the
pilgrim. The user wants them reworked. **To talk about before anything is built.**

- **New look:** the same care as the pilgrim and the new creatures, and small enough not to hide the
  pilgrim on a phone.
- **Alive when you stop:** when the pilgrim has stood still for about ten seconds, it plays with its
  pet for a moment. Short and rare, and it stops as soon as you move.
- **Two directions so far:** a wisp of light that lives in the lantern and comes out, or a small
  creature that quietly follows along the ground.
- **A place in the story:** a reason why it follows the pilgrim.

Questions to settle:

1. A wisp from the lantern, a small creature, or both?
2. Keep the four pets and redraw them, or start again?
3. Is a pet found in the world, or picked in the menu as now?

### More characters, with a story to follow (raised 30 Dec 2026)

Explore only has the Lantern Keeper and the Echo Spirit. Hollow Knight feels alive because many
characters live in it, each with their own small story.

- **Looks:** pictures of possible people are in `CHARACTERS.md`. All four Knights are kept.
- **Possible characters:** the humming mapmaker, a lost wanderer you keep meeting in new places, and
  a merchant who trades for shards. The Trials already have a Relic Scholar and stone Monoliths
  that could appear in the world too.
- **Keep it short:** a line or two each time you meet, with new lines as you get further.
- **Room for them:** the world has twelve rooms now, so there are places to find someone.

Questions to settle:

1. What is the main story they all hint at? See "The story" above.
2. How do you talk to them: walk close, as now, or press up like the bench?

### Playing on a TV with only its remote (raised 31 Dec 2026)

The app shows on the home screen of an Android TV and plays with a game controller. The remote comes later.

- A remote has arrows, OK and Back, so jump, shift and dash need a layout that works with so few buttons.
- Menus would work with it first; whole rooms may be too hard without a controller.

### More things that react (raised 31 Dec 2026)

Fourteen kinds of props are in the game (see Decided). Ideas for later: ropes to cut, water wheels to turn,
bells that open something when rung in the right order, and people who react when you break their pots.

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
- A wrought-iron lantern and velvet bench at every rest point. Pressing up at the bench sits, which
  saves the spot and brings hearts back one at a time. Touching the lantern also saves the spot. Low
  graphics drops the wide glow. The phone joystick points up, so there is no separate
  Sit button. Built 30 Dec 2026.
- New look for the player: number 9 in `CHARACTERS.md`, a hooded pilgrim in an open cloak. Looks behind
  and thinks when standing still, and the head follows the camera up and down. The clasp at the neck
  and the eyes show when a dash is ready, in place of the green gem. Built 30 Dec 2026; the choice is
  "for now".
- New water and ice: whole pools without seams, plants, sunlight, and ripples where you touch the
  water. In the Moon the same pool is frozen, with the same plants inside. Built 30 Dec 2026.
- Swimming happens inside the water: the near side of the pool and its surface cover the player, and the
  cloak floats. The ice has soft snow at the ends, and the lantern shines into it. Built 30 Dec 2026.
- New dash: three blocks instead of two and a half, a fast start that eases off, and a longer wait before
  the next one so rooms don't get easier. It leaves copies of the pilgrim that break into embers. A solid
  ribbon of light was tried first and looked like a rocket. Built 30 Dec 2026.
- The four hearts are lanterns like the one the player carries, with a sun or a moon inside. A lost one goes
  dark and cracks, and the last one flickers. The other ideas are in
  `characters/hearts-lanterns-candles.png`. Built 30 Dec 2026, chosen because it reads best on a phone.
- Closer camera on computers in Explore, the same as a phone held sideways. The player was too small in the
  big rooms. Phones, Trials and two players keep their view. Built 30 Dec 2026.
- Hanging lanterns are bigger, on long chains, with light on the ground below. The player walks through them
  and sets them swinging. Built 30 Dec 2026.
- Climbing out of a floor opening lands you on the side you jump towards. Built 30 Dec 2026.
- The player is called "the pilgrim". Whether the pilgrim is a man or a woman is unknown, on purpose. Nobody in
  the game says he or she, and nobody makes a point of it. Decided 30 Dec 2026.
- The pilgrim keeps the round hood that is in the game: same shape, same size, round opening. A flowing hood
  looked like a headscarf, and four new cloaks (`characters/cloaks.png`) did not fit. The user picked number 1
  in `characters/hood-improved.png`, "same hood, lined inside", and did not want the hood joined to the cloak.
  It may be looked at again later. Built 31 Dec 2026.
- The world is twice as big: twelve rooms and 42 shards in four areas. New are Mirror Canyon, Mirage Thermals
  and Starfall Vault (red canyon), Dust Cellar and The Hollow Gate (dark caves), and Skyway Relay (above the
  clouds). They join the Dawn Ruins from the west, from below and from above, so you can walk in circles.
  Pictures: `world/new-rooms.png`. Two more rest points. Built 30 Dec 2026; the user approved the look on
  31 Dec 2026 ("every one of these looks majestic").
- Gates inside rooms open for good. The lever in Split Caravan opens the west gate of First Light, the lever in
  the Old Well opens the grate in its floor, and four lamps open the inner hall of Starfall Vault. Coming in
  from behind opens a gate too. Stone doors with a broken sun lead to places not built yet. Built 30 Dec 2026.
- Things that answer to you: lamps you light by walking past, jars that break when you dash or land on them,
  grass that bends, birds that fly away (moths of light in the Moon), and caves that are dark except around
  your lantern and the lamps. Low graphics leaves out the grass and birds. Built 30 Dec 2026.
- More to break, everywhere in Explore: pots, vases, stacks, crates, barrels, mirrors, crystals, glowing
  mushrooms, glass lamps, and things that hang from the ceiling. Dash through them, land on them, or jump up
  into the hanging ones. They burst into curved pieces that fly, bounce and come to rest, and clay, wood and
  glass each have their own sound. Bells and chimes swing and ring. No loss of speed was measured at phone
  size. Built 31 Dec 2026; the look is waiting for a yes.
- Controller: every button can be changed and each button does one thing. The map has a button (View/Select).
  Using the controller puts the phone's touch buttons away, touching the screen brings them back, and the
  screen stays on. Android's Back closes what is open or pauses. Built 31 Dec 2026; not yet tried with a real one.
- Android TV: on the home screen of the TV with its own banner, played with a controller, no touch buttons,
  and room left at the edges of the picture. Built 31 Dec 2026; not yet tried on a real TV.
- New app icon for phone, TV, computer and browser: the pilgrim's round hood and golden scarf in front of a
  sky that is half sun, half eclipse (`world/app-icon.png`). Built 31 Dec 2026.
- Real swimming: strokes and kicks, the body tips the way it swims, down dives, up rises to the surface, and a
  jump leaps out. The lake in The Hollow Gate has a way under the wall. Built 30 Dec 2026.
- Rock that a dash can break looks like cracked stone with light behind it. Built 30 Dec 2026.
- Thorns and flowers in place of spikes and springs: one plant that hurts on one side and launches you on the
  other. Burning thorns in the Sun are a night flower in the Moon; ice thorns in the Moon are a golden flower
  in the Sun. The flower is pressed flat, then throws you up in petals and light, seven blocks instead of five
  and a half. Letting go of jump no longer cuts the throw short. A column of wind was the first idea for the
  Sun, but it was too close to the warm-air lifts that are already there. Built 31 Dec 2026; the look is
  waiting for a yes.
- The six older rooms brought up to the standard of the new ones: a ruined city with domes, towers and a
  water bridge, a different part of it behind each room, and a great statue with a lantern behind Lantern
  Rest. The Old Well is a stone shaft with candles, with no sky. Sun blocks are pale stone inlaid with gold and
  Moon blocks are glass with light inside; on the other side a faint outline stays. The warm-air lift is soft
  threads of light. Nothing about how the rooms play has changed. Built 31 Dec 2026; the look is waiting for a yes.
- **31 Dec 2026:** the redrawn rooms and the hood lined inside (not joined to the cloak) are approved.
- **31 Dec 2026:** new in the game: redrawn people, shards, a title screen with the pilgrim at the bench,
  and a different place behind each chapter of the Trials. Can still change once seen.
