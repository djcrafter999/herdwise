# Herdwise: engine notes

- **Targets:** Flagstone v1.6.0, pinned exactly (checked 2027-01-02;
  v1.4.0 from 2026-12-27, and v1.3.0 from the kickoff until then. v1.5.0
  was tested but never merged). Needs v1.6.0 or later: the game asks
  `ctx.reducedMotion()`, and captures press panel buttons
- **Packet made:** 2026-12-22 on v1.2.2, Game Studio round
  2026-12-v1.2.2-r8. Brought up to v1.3.0 on 2026-12-25.

Checked against the engine repository at commit `263d7ca` ("Flagstone
1.3.0"): `docs/02-architecture.md`, `docs/05-modules.md`,
`docs/07-ai-authoring-toolchain.md`, `docs/performance.md`, the READMEs
of the five modules used, the source of the core and of those modules,
and the open issues. Things marked "read" were read in that source but
not run; the first backlog issue that touches each one should confirm it.

## Engine changes from v1.5.0 to v1.6.0

Checked in the changelog, in the source of the installed packages, and in a
browser at 390, 844, 1024 and 1280 px wide.

| Change in v1.6.0 | What it means here |
|---|---|
| Added: a window that opens takes the keyboard | Ends [#130](https://github.com/djcrafter999/herdwise/issues/130). The kennel card and the noticeboard still pass it on to the board inside, because that is the part that Page Down scrolls |
| Changed: particles hold back for a player who asks for reduced motion, unless they are `essential`; `ctx.reducedMotion()` | Ends [#134](https://github.com/djcrafter999/herdwise/issues/134). The bark ring is `essential`: it stands for the bark and shows its reach. Dust, feathers, splashes and the pen flourish are decoration. A whistle has a still mark, and a bolt has the alarm sign. The game's own check of the setting is gone |
| Added: `player.button(panel, text)` in captures | Ends [#140](https://github.com/djcrafter999/herdwise/issues/140). The captures join a team with it |
| Added: a row of window buttons on touch screens (`windowButtons`) | Kept: it opens the party list, the sound settings and the kennel card without a keyboard. On a touch screen the run card and the results stand below it, and the kennel card and the noticeboard leave it free |
| Fixed: HUD panels with a class of their own were measured wrongly | No panel of the game has one. The layout is the same |
| Added: `ctx.holdWalking()` and `ctx.canStep()` | Can replace `modules/flock/keys.ts` ([#142](https://github.com/djcrafter999/herdwise/issues/142)). Tried with the `bowled-over` capture, and it works. Not done yet: the stand-in's own tests go with it |
| Added: `uiTextScale` and `mapText`, and a dark panel behind the party list | Used for [#129](https://github.com/djcrafter999/herdwise/issues/129): `uiTextScale` 1.25, names 12 px and floating text 14 px. The game's own boards use `textSize` from the client package, so they grow with the rest |
| Changed: `teleport` can fail where it used to say "ok"; `validate` can show TW1080 | Nothing: only tests and captures use `teleport`, and they pass. `validate` shows no warning |
| Changed: a module's keys 1 to 9 rest while a dialogue is open | Nothing: the game has no such keys, and the dialogue module is off |
| No change to the database | The one of v1.5.0 below still comes with an update from v1.4.0 |

## Engine changes from v1.4.0 to v1.5.0

Checked in the changelog, in the source of the installed packages, and in a
browser with both versions side by side.

| Change in v1.5.0 | What it means here |
|---|---|
| Character IDs are never used again, which changes the database | **Back the database up before the first start on v1.5.0.** An older version refuses the database afterwards. A save made on v1.4.0 loads with nothing lost |
| Fixed: the server clock in the page is right again after a stall | Ends [#82](https://github.com/djcrafter999/herdwise/issues/82). It corrects itself when the next message from the server arrives, so on a field where nothing at all moves the run card can be ahead until then |
| Fixed: Enter and Space press the focused button | Ends [#92](https://github.com/djcrafter999/herdwise/issues/92): a dog can join a team by keyboard. The captures use Enter |
| Fixed: the browser tab and the login page show the game's name, and the status line no longer covers the chat box | Ends [#119](https://github.com/djcrafter999/herdwise/issues/119) |
| Fixed: no "Lv 1" and no health bar without the stats module | Ends [#122](https://github.com/djcrafter999/herdwise/issues/122) |
| Added: Escape closes the window that opened last | Half of [#130](https://github.com/djcrafter999/herdwise/issues/130). The game's own Escape key is gone |
| Fixed: a phone shows the page at its real width, about 390 px | The noticeboard ran off both sides, the kennel card was a little too wide, and the results lay over the run card, which itself covered the team list and the windows at the top. They fit now: on a narrow page the run card and the results stand in the column at the left, below the team list and the party window |
| Fixed: effect layers draw in their order when shapes and sprites mix | The game's layers set no `order`, so they draw in the order they are added, as before. A bark among the sheep looks the same on both versions |
| Fixed: a sound at an entity out of view is silent, and no longer at full volume | Barks, bleats and the like are heard within 16 tiles, as meant. The bell and the horn have no place, so every dog on the course still hears them |
| Fixed: a planned stop of the server no longer puts players out until they reload | Good for updates. Nothing to change |
| Added: `minTiles`, the fewest tiles a screen shows | Not used: the default is the zoom of earlier versions |
| Fixed: `mana` comes back from 0; health survives a login; bonuses to a maximum go in `onPlayerEnter` | Nothing: the stats module is off |
| Docs: the restore steps delete the `-wal` and `-shm` files first | The game has no copy of the old steps. The operators' notes ([#67](https://github.com/djcrafter999/herdwise/issues/67)) take the new ones |

The rest is for modules that are off (`shops`, `guilds`, `building`, `npc`)
or needs nothing here.

## Engine changes from v1.3.0 to v1.4.0

Checked in the changelog and in the source of the installed packages.

| Change in v1.4.0 | What it means here |
|---|---|
| Fixed: walkers in a crowd could wait for each other for good | Dogs and animals in a gate or a pen mouth free themselves: one that stepped aside walks on after 10 steps, and one that waits looks for another way after 10 seconds. The game had no stand-in for this |
| Added: `ctx.savedStore`, written in the same save as the characters | For the boards and the show points, which must agree with the kennel cards. Comes in a pull request of its own |
| Added: a sound at a tile can name the copy it is for (`instance`) | See "Sounds" below. The game plays no sound at a bare tile, so nothing changes |
| Changed: the `Dockerfile` and the systemd unit set `MALLOC_MMAP_THRESHOLD_` | Added to both files here: about 70 MB less memory after logins |
| Changed: a guard that throws refuses the intent (`guard_failed`) and is logged | The guard in `flock` doesn't throw |
| Changed: `saveNow` during a module's `setup` saves after the first tick | The game doesn't call it there |
| Added: a guard for one intent with its data, `ctx.character`, command aliases, item containers, plots, spawner and respawn settings | Not needed now |

The `client`, `parties`, `chat`, `particles` and renderer sources are the
same as in v1.3.0, so v1.4.0 fixed none of the known problems.

## Engine changes since the packet

None at the kickoff: the packet was brought up to v1.3.0, the version the
game started on. Found at the kickoff on the installed
v1.3.0:

- **A module can steer its own entities (tested).** In a throwaway scenario
  test, an entity with the core position, movement and blocker components
  took a step set on its movement component, reserved the tile it was
  stepping onto, and needed 4 ticks at 200 ms. The step starts on the next
  tick, so set-to-arrival was 5 ticks. The M1 issues still have to prove
  the whole flock.
- **Its speed can change between steps (tested).** Setting `speedMs` to 400
  made the next step take 8 ticks, and setting it back made it 4 again. See
  the gap on walking speed below.
- **No cutting corners past a blocker (tested).** With another entity on
  one of the two tiles beside a diagonal, the engine did not take the
  diagonal. It re-planned by itself and stepped straight instead. So `flock`
  should offer a diagonal only when both side tiles are free, or the engine
  picks the step.
- **`instances` is not in `package.json`.** The scaffold gets it only
  through `kit-rpg`. The first M1 issue (#1) took the kit out and added
  `@flagstone-engine/instances` at exactly 1.3.0.

## Engine changes since the packet was first written

From v1.2.2 to v1.3.0. No engine module's own code changed, and no gap
below was closed.

| Change in v1.3.0 | What it means here |
|---|---|
| Fixed: a long walk around walls or uneven ground stopped for good at the first entity in its way (v1.2.2 only) | Dogs click to walk among sheep all the time. This is why the game needs v1.3.0 or later |
| Fixed: a bot's `moveTo` answered `stopped` while it was only waiting for another walker | The scripted bot teams in every milestone rely on it |
| A save writes only what changed | Almost nothing to gain: no map is saved, only kennel cards |

Older versions are worse still: before v1.2.2 a sound played at a tile
reached nobody on a `perParty` map, and walkers could jam in a one-tile
gap.

## Modules

| Module | On? | Config that matters (in words) | Why |
|--------|-----|--------------------------------|-----|
| parties | on | Most members 5 (the default). XP and loot settings are unused | A team of dogs; the leader starts runs |
| instances | on | Empty copies kept for 300,000 ms (the default); at most 60 private copies per map | A private copy of each course per team |
| chat | on | Local range 12, global and whisper on, the default flood limits | Team talk; the commentator's system lines |
| audio | on | 16 voices (the default); cross-fade 2,000 ms | Barks, bleats, bell, crowd, music |
| particles | on | 2,000 particles (the default) | Dust, bark ring, feathers, flourish |
| stats, flags, inventory, combat, npc, quests, shops, dialogue, skills, trade, guilds, pvp, building | off | - | Nothing to fight, own, buy or level. The game's own modules keep its records and lines |
| lighting, weather | off | - | Always a bright afternoon; nothing in play reads light or weather |

List the five modules one by one. Do not use `kit-rpg`: the scaffold
starts from it, and the first backlog issue replaces it. With no kit
the game still has maps, movement, portals, spawn points and triggers
from the core.

Project settings that matter: player step time 200 ms; diagonal movement
on (see the open question in `design.md`); tile size 32; start map
`herdwise:showground`; the view radius left at its default.

## Game-local modules

| Id | What it does | Depends on | Milestone |
|----|--------------|------------|-----------|
| `flock` | Content type `stock`; the animal entity type and flock component; the think system every 4 ticks; bark, crouch and whistle intents and a movement guard; release points, the paddock, the stock budget; client effect layer for the ring, marks, cooldown and alarm sign | core; optional: audio, particles, parties (who is on a team for whistle marks) | M1 |
| `trial` | Content type `courses`; placed types for ring, start post, gates, pens, pen post and escape edges; the run, clock, strays, calm, score, class and reset; run card and results panel | `flock`; optional: parties, instances, audio, particles | M1 |
| `show` | Content types `lines` and `card_entries`; placed types for show folk and noticeboards; the saved kennel card component; boards, calendar, show points, Valley Cup and Shield in the module's store; bandanas; the Nursery check; commentary; card and board panels; admin commands | `trial`; chat (system lines); optional: parties | stub in M1 and M2, full in M3, season in M5 |

The engine requires a module's own components, intents and events to be
named after the module, such as `flock:bark`. Ids like `herdwise:bark` in
`content.md` are the game's names for them. Placed types and content keep
their `herdwise:` ids.

Each is made with `npx flagstone module new <id>` and keeps the engine's
module rules: every number in config or content, a README, tests, and a
version and migration on the saved kennel card from day one.

## Hooks and scripts

- **Formula hooks:** none replaced. There is no damage or XP.
- **Instance policies:** `perParty` from the instances module on all
  seven course maps; the showground is `shared`. The modules follow new
  and released copies to spawn and clear flocks and run state. The engine
  also makes one shared copy of every map at boot and does not announce
  it: set up the showground's paddock at boot, and spawn no flock in the
  shared copy of a course.
- **Moving animals:** `flock` sets each animal's next step on the core
  movement component every beat, for its own entity type, which has no
  leash. It uses the core's occupancy and free-tile queries, the
  line-of-sight query and the public pathfinder with a small node budget
  (for R5 only). Read: an entity with the core movement and blocker
  components reserves its destination tile and takes the tile's move cost
  as a player does; the npc module moves its NPCs the same way. Without
  the blocker component, others could walk through it.
  - A step set by the module starts on the next run of the core movement
    system, so an animal that steps every beat is still in mid-step when
    it thinks. Plan its next step from the tile it is stepping onto.
  - Choose only free tiles, and clear a step that did not start by the
    next beat. If the tile was taken meanwhile, the engine may wait,
    re-plan or step the animal aside by itself, outside the flock rules.
  - A guard only refuses new orders. A crouch must also clear the dog's
    remaining path. A bowl-over cuts it to the next tile, because the dog's
    own client may be drawing that step already.
- **Walking keys:** the client draws a step before the server allows it, and
  a module can stop a click but not a key. While a dog lies bowled over,
  `modules/flock/keys.ts` holds the keys back on the page. That is a stand-in
  ([#142](https://github.com/djcrafter999/herdwise/issues/142)), and
  `ctx.holdWalking()` of v1.6.0 can take its place. A crouch
  needs none: a move key stands the dog up.
- **Run-time tiles:** `trial` closes a pen mouth with a tile override
  and clears it on reset. Course maps do not save tiles. Read: a tile
  that becomes blocked pushes anyone on it to the nearest free tile, so
  count the pen after the mouth closes.
- **Moving players:** the Nursery check and the reset use the public
  transfer and positioning calls. Read: a transfer to the map the player
  is already on keeps them in the same copy and puts them on the nearest
  free tile, at the end of the tick. If it fails, the reset leaves dogs
  where they are and only requires them to walk into the ring.
- **Player sprite:** bandanas set the player's core sprite component
  from the `show` module. The engine saves a
  player's sprite and animation, so both are set again on every arrival, or
  a dog would come back in an old colour or still crouched. Confirmed in M3
  (tested).
- **Poses:** read: a moving entity is always drawn with its `walk`
  animation; the animation a module sets shows only while it stands. A
  held crouch works. An alarmed or charging pose on the move needs a
  second sprite sheet that the module switches to.
- **Sounds:** a sound played at a bare tile goes to the players in every
  copy of that map. On a course, name the copy (`instance`, since v1.4.0),
  play it at an entity (heard in that entity's copy only) or pass the list
  of players. Today the bell and the horn pass the list, and every other
  sound is a cue on an event that only the players of one copy are sent.
- **Map and tile properties:** tile tags `bog`, `bracken`, `pond`,
  `ford`, `crag` and `beck`, read by `flock`. Tile move cost for bog (3),
  pond and ford (2). Map property `music` from the audio module.
- **Server-only content:** none needed. Nothing is hidden from players.
- **Saved data:** the kennel card component on characters; the `show`
  module's store for boards, the calendar, pending show points,
  Scarsdale's scores, the Shield and the Cup record. Animals and runs
  are never saved. Parties and course copies are not saved by the engine.
  The store is written at once and characters every 10 seconds, so after
  a crash the two can disagree. Where one action writes both (a result on
  a board and a card, a pending payment), ask the engine to save those
  players in the same tick; flagstone-engine's crash test on v1.3.0 kept
  both sides that way.
- **Admin commands the game relies on:** the engine's `instances:list`
  and `instances:close`, `chat:mute` and `chat:announce`; the game's own
  commands to show the calendar, end a show day or season, remove a
  board entry and show the stock count.
- **Determinism:** no wall clock and no unseeded randomness. Show days
  are days of running time, counted in ticks. That is the design (R33),
  not a stand-in for a calendar. The engine's tick count starts again at 0 after a
  restart, so the module saves the ticks elapsed. Each run has its own
  random numbers from a seed made of the course and the show day; the
  world's shared ones would differ between teams.

## Performance budget

- **Players:** 10 to 60 per world at launch, against the engine's
  measured 100.
- **Animals:** at most 600 at once (R37, unconfirmed until measured),
  against the engine's measured
  1,000 wandering NPCs. A flock animal costs more than a wandering rat:
  every 4 ticks it reads up to 5 dogs with a line-of-sight check each,
  and its flockmates within range. The largest flock is 20. A worst case
  of 30 teams on the Drove Road is exactly 600.
- **Per copy:** at most 20 animals and 5 dogs on a map of at most 96 x
  52 tiles. No copy has other entities that think.
- **Pathfinding:** only for R5 when the flock's centre is out of sight,
  once per 5 beats per animal at most, with a node budget of about 400.
- **Network:** an animal that rests sends nothing. A bolting flock of 20
  sends about 100 steps a second to at most 5 players.
- **Saving:** no map saves tiles or entities, so a save holds only the
  kennel cards of up to 60 players. The engine team's advice for v1.3.0 is
  at most 10,000 tiles or 2,000 saved entities changed between two saves;
  this game is nowhere near it. In view on a course: at most 20 animals
  and 5 dogs, against about 500.
- **A first reading in M1** ("Prove the first playable with two bot dogs
  and a capture") shows early whether the flock is far too dear.
- **The load test in M7** sets the real numbers. If the flock system
  cannot hold 600, lower the budget and the player cap together, or let
  grazing and held animals think every other beat.

## Engine gaps

None of these stops the game. Each is a missing feature. A stand-in in the
game's code has an `ENGINE-GAP` comment and an open issue here (label
`engine`). An engine bug gets no stand-in: it goes under "Known engine
problems" below, and the game doesn't work around it. When
one is worth raising, the game project sends it to the flagstone-engine
project as a message, with the plugin's engine-bug-report skill, and
never posts on the engine's repository. v1.6.0 closes none of the gaps
below (checked in its source on 2027-01-02). It closed the one on buttons in
captures, which is gone from this list.

### Modules cannot steer npc-module NPCs (open issue 13)

- **Needed for:** the whole game, M1
- **Stand-in in the game:** animals are the `flock` module's own entity
  type, steered step by step. The npc module is off.
- **Issue here:** [#137](https://github.com/djcrafter999/herdwise/issues/137)
- **Engine's answer:** issue 13 is open and covers it.
- **Message draft:** none needed. A use case to add if asked: Herdwise
  steers up to 20 animals a course every 200 ms with its own entity type,
  because an npc NPC cannot be given a step or a path beyond its leash.

### No way to change walking speed in play (open issue 24)

- **Kickoff, 2026-12-25: closed for the flock's own animals on v1.3.0.** The
  core reads `speedMs` from the movement component at each step, and a
  module can set it (tested, see above). Not tested for player dogs. The
  design keeps one speed (R1, R8), so nothing in the plan changes.
- **Needed for:** gaits (R8), M2
- **Stand-in in the game:** one step time for everything; animals rest
  between steps to walk or trot, and a bolt is a step every beat.
- **Engine's answer:** issue 24 is open and covers it.
- **Message draft:** none needed.

### No per-entity tint (open issue 15)

- **Needed for:** bandanas (R42) and the marked sheep, M3 and M4
- **Stand-in in the game:** five dog sprite sheets and a separate
  marked-sheep sheet.
- **Issue here:** [#138](https://github.com/djcrafter999/herdwise/issues/138)
- **Engine's answer:** issue 15 is open and covers it.
- **Message draft:** none needed.

### No one-shot animations and no second name-tag line (open issues 33 and 31)

- **Needed for:** a bark animation; a rosette shown under a dog's name,
  M6
- **Stand-in in the game:** the bark is shown by the ring particle and
  the sound; crouch is a held animation set by the module; rosettes are
  shown on the kennel card and boards only.
- **Issue here:** [#139](https://github.com/djcrafter999/herdwise/issues/139)
- **Engine's answer:** issues 33 and 31 are open and cover them.
- **Message draft:** none needed.

### A party is lost after a longer disconnect

- **Needed for:** teams that survive a dropped connection mid-run, M3
- **What the engine already does:** a dropped character stays in the
  world for `server.lingerMs` (10 seconds by default, up to 600), and a
  reconnect in that time keeps its party and its copy. A login after that
  still returns to the same copy while it runs. Only the party is lost.
- **Stand-in in the game:** the leader invites the dog again. The class
  is set by the peak number of dogs, so the team is not moved down a
  class. The game could also put the dog back in the team by itself, with
  the parties module's `invite` and `answer` calls (read, not run). That is
  optional, and would change R39: nothing in the milestone 3 report or in
  the play checks of 2026-12-25 calls the second invitation a nuisance, so
  it is not built. If 10 seconds proves short, raise `lingerMs`, but the dog stands
  on the course meanwhile and still presses the flock.
- **Engine's answer:** nothing to ask. The setting covers short drops.
- **Message draft:** none needed.

### No think budget for many module entities

- **Needed for:** a higher stock budget than 600, M7
- **Stand-in in the game:** the budget in R37, and thinking every other
  beat for animals that are grazing or held.
- **Engine's answer:** unconfirmed: not asked yet. The engine's
  `docs/performance.md` lists a think budget as planned for NPCs only.
- **Message draft:** none yet. If the M7 load test shows the core's
  per-entity cost, and not the flock rules, is the limit, write one then
  with the measurements.

## Known engine problems

The kickoff started on engine 1.3.0, and the version in brackets is the
one that a problem was found on. Read this list before an engine
upgrade, and check each entry against the new version. An entry gives the
problem, the stand-in and where it is in the code, when to remove it, and
its issue here (label `engine`).

- **On a short phone page the chat covers the character page** (1.6.0, and
  1.5.0 too, [#156](https://github.com/djcrafter999/herdwise/issues/156)): a
  new player can't tap the name field. Seen at 320 x 568, 360 x 560 to 600
  and 390 x 560 to 600. No stand-in. The flagstone-engine project knows of it.
  The larger text makes the chat 18 px taller, so the fault reaches pages about
  20 px higher: to 630 px, where it ended at 610. From 640 px it is free.
- **The party window cuts its "Character name" hint** (1.6.0,
  [#157](https://github.com/djcrafter999/herdwise/issues/157)): with
  `uiTextScale` 1.25 the last letters don't fit, least of all on a phone. At 1
  it is cut only at 320 and 360 px wide. Typing is not affected. No stand-in.

v1.5.0 fixed #82, #92, #119 and #122, and v1.6.0 fixed #130 and #134 and gave
the settings for #129.
