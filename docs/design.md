# Herdwise: design

What the game is. Read this before changing the game, and keep it
current: when a rule, map or system changes, change it here in the same
commit. Plans and bugs are issues in this repository, not notes here.

## Pitch

You and your friends are sheepdogs at the Tarn Fell Show, and together
you must move one skittish flock across a hillside course, through its
gates and into the pen before the clock runs out. You never touch the
animals. Each one moves away from any dog that is near, toward its
flockmates and away from trouble, so the flock is a soft shape that the
team presses from several sides. It is for small groups of friends who
like a co-operative skill game with a ten-minute session, a score to beat
and plenty to laugh about when someone runs in too fast and twelve sheep
go twelve ways.

## Pillars

1. **You steer by where you stand.** Position is the main tool. Bark and
   crouch are the only other two, and each has a cost.
2. **One flock, several dogs.** Every course is built so that a team
   pressing from two or three sides does what one dog cannot.
3. **Calm beats fast.** The quickest way to the pen is a flock that never
   bolts. Score, commentary and sound all reward quiet work.
4. **Nothing to grind.** No stat, item or unlock ever changes a number in
   a run. A new player and a season champion run the same course with the
   same dog.

## Players and sessions

- **Players per world:** 10 to 60 on one server at launch (see the stock
  budget, R37). A trial takes 1 to 5 dogs. Many trials run at once, each
  in its team's own copy of the course.
- **How players relate:** co-operation inside a team, friendly rivalry
  between teams on the boards, and the whole server together against the
  rival valley's standing scores. There is no combat and no PvP.
- **First 10 minutes:** A new player appears as a dog at the showground
  gate. The steward, Mrs Garside, says where to go, and old Wilf Dobson
  sends them into the Nursery Field alone. A faint ring around the dog
  shows how near the sheep will let it come. The player walks behind
  twelve sheep, sees them drift away, eases them through one wide gate
  and into the pen, and hears the commentator call it. A white or blue
  rosette appears on their kennel card. Back at the showground they see
  the boards and other teams gathering, and join or form one.
- **A typical session:** 20 to 40 minutes. Meet at the showground, form a
  team of 2 to 5, walk through a course gate, run the course two or three
  times to climb the Today board, then try another class, perhaps with
  geese or goats.
- **Long-term goals:** a red rosette on every course in each team class,
  the feats on the kennel card, show points over a seven-day season, a
  name on the Tarn Fell Shield, and the server-wide Valley Cup against
  Scarsdale.

## Core loop

**Minute to minute.** Read the flock's shape. Take a position that
presses it the way it should go while a team-mate holds the other flank.
Ease off when heads come up. Head off a stray, hold the flock with a
crouch while someone opens the angle to the gate, and bark only when
nothing else will do.

**A run (3 to 9 minutes).** Start at the post, lift the flock from where
it grazes, drive it through each gate in order, cross the hazard the
course is built around, and pen it. Closing the pen ends the run and the
score comes up: gates, pen, time left, calm, strays.

**A session.** Run, compare with the Today board and with Scarsdale's
standing score, talk about what went wrong, run again or change class.

**The season.** Seven show days make a season. Each day's boards pay
show points, the season's best scores go toward the Valley Cup, and the
season's top handlers are engraved on the Shield.

## Rules

Every rule is enforced by a game-local module and has a scenario test.
Numbers marked "tunable" live in content or config with the ranges given
in the tables under Systems. Distances are in tiles, measured in a
straight line between tile centres unless a rule says otherwise.

**Movement and thinking**

- **R1 One speed.** Every dog and every animal takes 200 ms to step one
  tile. Nothing changes an entity's step time during play. Diagonal steps
  are allowed for dogs and animals.
- **R2 The beat.** Animals think once every 4 ticks (200 ms), all animals
  of a course copy on the same beat, in entity id order, using only that
  copy's seeded random numbers. The same seed and the same dog inputs
  give the same run.
- **R3 Pressure.** A standing dog within an animal's flight distance F,
  with line of sight to it, pushes that animal directly away with weight
  F minus the distance plus 1. Pushes from several dogs add up.
- **R4 Walls hide dogs.** A dog with no line of sight to an animal (a
  wall or a closed gate between them) puts no pressure on it and adds no
  alarm.
- **R5 Cohesion.** An animal farther than its comfort radius from the
  centre of the flockmates within its cohesion range is pulled toward
  that centre with its species' cohesion weight. If the centre is out of
  sight, the pull follows a path found with the core pathfinder, planned
  again at most once every 5 beats per animal.
- **R6 Choosing a step.** Each beat an animal that is due to step adds
  its pushes, pulls and a momentum of 1 in the direction of its last
  step. If the total is under 1.5 it stays. Otherwise it steps to the
  free neighbouring tile that best matches the total. It never steps onto
  a tile that holds another entity, a blocking tile or a portal, and ties
  are broken by the seeded random numbers.
- **R7 Alarm.** Each animal has an alarm from 0 to 100. Each beat it
  gains its species' near gain for every standing dog in sight within
  half of F, its far gain for every other standing dog in sight within F,
  and loses its decay when no standing dog in sight is within F.
- **R8 Gaits.** Alarm under 30 is a walk: one step, then two beats of
  rest. Alarm from 30 up to the species' bolt threshold is a trot: one
  step, then one beat of rest. At or above the bolt threshold the animal
  bolts: a step every beat, the same pace as a dog.
- **R9 Bolting.** A bolting animal ignores cohesion, and on one beat in
  four it takes its second-best step. Every second an animal spends
  bolting takes 1 from the run's calm, which starts at 100 and cannot go
  below 0.

**The dog's three tools**

- **R10 Bark.** A bark reaches every animal within 6 tiles that the dog
  can see. Each gains its species' bark alarm and, for 5 beats, an extra
  push of weight 10 directly away from the dog. A bark ends "dug in" and
  "gone to ground" on the animals it reaches.
- **R11 Bark cooldown.** A dog can bark once every 8 seconds. A bark
  during the cooldown is refused and nothing happens.
- **R12 Crouch.** A crouched dog cannot step. Its flight distance counts
  as 1 for every species. An animal within 5 tiles in sight of a
  crouched dog, with no standing dog in sight within its F, is held: it
  does not move and its alarm falls at twice its decay.
- **R13 Standing up.** Any move order stands a crouched dog up. For 400
  ms after standing up the dog still counts as crouched for R3 and R7.
- **R14 Whistle mark.** A dog can mark a tile within 12 tiles once every
  2 seconds. Its team sees a marker for 4 seconds and hears a whistle
  from that spot. A mark has no effect on any animal.

**Courses**

- **R15 Gates.** Each course numbers its gates. An animal that steps
  through gate k in the right direction, having not yet passed gate k or
  any later gate, scores 5 gate points. Passing a later gate first
  forfeits the earlier ones.
- **R16 The pen.** An animal inside the pen's tiles is penned. A dog next
  to the pen post closes the pen when at least one animal is inside.
  Closing blocks the pen mouth and ends the run. Pen tiles double an
  animal's alarm decay.
- **R17 The clock.** Each course has a clock that starts on the bell. At
  zero the run ends, animals inside the pen count as penned, and there is
  no time bonus.
- **R18 Strays.** An animal more than 10 tiles from the centre of the
  largest group for 5 seconds without a break is a stray, counted once.
  It can count again only after it has been back within 4 tiles of that
  centre. A group is animals joined by gaps of 3 tiles or less.
- **R19 Lost animals.** An animal that steps onto an escape tile at the
  course edge is lost. It leaves the course, scores nothing more, and
  counts as one stray.
- **R20 Bog.** Walking and trotting animals treat bog tiles as blocked. A
  bolting animal may enter one and is then bogged for 8 seconds: it
  cannot move, and afterwards its alarm is 20. Bog costs a dog 3 times
  the step time.
- **R21 Bracken.** An animal with alarm under 30 that stands in bracken
  for 3 seconds goes to ground: it ignores cohesion, and ignores dogs
  farther than 2 tiles. A standing dog within 2 tiles, or any bark that
  reaches it, flushes it.
- **R22 Water.** Beck tiles block every entity. Ford and pond tiles cost
  every entity twice the step time.
- **R30 Starting a run.** The team leader starts a run at the start post
  when every team member who is on the course stands inside the handlers'
  ring. A bell sounds, and 3 seconds later the clock starts and the ring
  opens. Before the bell the ring's fence keeps dogs in.
- **R31 The same draw for everyone.** Where the animals start and every
  random choice in a run come from a seed made of the course and the
  show day, so every team that day faces the same flock. "Run again"
  puts the course back exactly as it began.

**Species**

- **R23 Geese.** A goose's cohesion pull is toward the nearest goose
  ahead of it in the direction the flock is moving, so geese string out
  in a file. A bolting goose adds 5 alarm a beat to every goose within 2
  tiles. Pond tiles within 4 tiles pull a goose with weight 2, and a
  goose on a pond tile ignores a single dog.
- **R24 Goats.** A goat pressed by exactly one dog for 3 seconds without
  a break digs in for 4 seconds and ignores that dog. Two dogs within F,
  or a bark, end it. A goat with alarm of 30 or more is pulled toward
  crag tiles within 5 tiles with weight 2.
- **R25 The ram.** Old Clegg ignores pressure unless two or more standing
  dogs are in sight within 4 tiles. Sheep within 8 tiles of him are
  pulled toward him with weight 3 on top of their cohesion. A standing
  dog that stays within 2 tiles in front of him for 2 seconds, or any dog
  that barks within 3 tiles, is charged: he runs up to 4 tiles at it, and
  if he arrives next to it the dog is bowled over for 3 seconds. A dog
  bowled over on the move still ends on its next tile. A bowled
  dog cannot move, bark or crouch, puts no pressure on anything, and the
  run loses 10 calm. He never charges a crouched dog.
- **R26 Shedding.** On a shedding course marked animals belong in pen A
  and unmarked animals in pen B. An animal in the right pen scores pen
  points. An animal in the wrong pen scores none and takes 20 from the
  score. The run ends when both pens are closed, or on the clock.

**Scoring and classes**

- **R27 Score.** Gate points (5 each), plus 40 for each penned animal,
  plus 2 for each second left on the clock if every animal that is not
  lost is penned, plus the calm (0 to 100), minus 15 for each stray,
  minus wrong-pen penalties. A score cannot go below 0.
- **R28 Rosettes.** A run that ends with at least half the animals
  penned earns a white rosette. A score at or above the course's blue
  mark earns blue, and at or above its red mark earns red. A character
  keeps the best colour per course and team class.
- **R29 Team classes.** A run's class is set by the largest number of
  dogs on the course at any moment between the bell and the end: Lone
  Dog (1), Brace (2) or Pack (3 to 5).
- **R32 Boards.** Each course keeps, for each class, the ten best scores
  of the show day, the best score of the season and the all-time record,
  each with the team's names and time. Boards survive a server restart.
- **R33 Show days.** A show day is 24 hours of server running time,
  counted in ticks and saved. Seven show days make a season. Today
  boards clear at the end of a show day, season boards at the end of a
  season. Time while the server is off does not count, so nothing on
  screen promises that a day ends at a clock time or on a date.
- **R34 Show points.** When a show day ends, each character gets, for
  each course, 1, 2 or 3 points for the best rosette (white, blue, red)
  they earned there that day, and each member of the teams placed first,
  second and third on each Today board gets 5, 3 and 1 more.
- **R35 The Valley Cup.** At the end of a season the home valley's total
  (the season's best score on each course, any class, added up) is
  compared with Scarsdale's total (the sum of its standing scores). If
  the home valley wins, every Scarsdale standing score rises by 2
  percent for the next season; if it loses, they fall by 2 percent. They
  never leave the range of 90 to 110 percent of their starting values.
- **R36 No advantage.** No rosette, point, feat, bandana or record
  changes any number in R1 to R31 for any dog or animal.

**The world**

- **R37 Stock budget.** At most 600 animals exist across the whole world.
  A team whose run would pass that number is told the field is not ready
  and its animals appear, in the order teams asked, when there is room.
  When the last dog leaves a course copy its animals go at once, and a
  run there is over without a result.
- **R38 Nursery first.** A character who has never finished the Nursery
  Field and arrives on any other course is sent back to the showground
  with a line from the steward.
- **R39 Joining and leaving.** A team member who arrives during a run
  joins it as a dog. A member who leaves or disconnects does not stop
  the run, unless it was the last dog there (R37). A dog whose connection drops keeps its place and its team for
  10 seconds. One that logs back in later returns to the same copy while
  that copy still runs, but is out of the team until invited again. If
  the copy is gone, it gets a fresh one, starts in its ring and runs as a Lone Dog.
- **R40 Commentary.** The commentator speaks on the system channel to the
  dogs on that course copy, at most one line every 6 seconds. When
  several events wait, the highest priority wins and the rest are
  dropped.
- **R41 Showground etiquette.** On the showground, bark, crouch and
  whistle work only inside the practice paddock, and its ducks never
  score.
- **R42 Bandanas.** Each dog in a team wears a different bandana colour,
  handed out in join order (red, blue, green, yellow, white). A dog
  without a team wears red.

## Systems

### The flock (game-local module `flock`)

Animals are the `flock` module's own entity type, with the core position,
movement, blocker and sprite components (and a name for the ram), a saved-nowhere flock component
(species, alarm, gait, statuses, next gate) and the core `Unsaved` mark.
The module runs one system every 4 ticks that applies R2 to R9 and the
species rules, then sets each animal's next step through the core
movement component. It uses the core line-of-sight query for R4 and the
core pathfinder for R5. The npc module is not used.

Species numbers (content type `stock`, one object per species):

| Number | Sheep | Goose | Duck | Goat | Ram | Tunable range |
|--------|-------|-------|------|------|-----|---------------|
| Flight distance F (tiles) | 5 | 4 | 3 | 3 | 4, two dogs only | 2 to 7 |
| Cohesion weight | 2 | 4 | 4 | 1 | none | 0 to 5 |
| Cohesion range (tiles) | 8 | 6 | 5 | 5 | none | 4 to 12 |
| Comfort radius (tiles) | 2 | 1 | 1 | 3 | none | 1 to 4 |
| Alarm gain, near, per dog per beat | 3 | 4 | 4 | 2 | 2 | 1 to 6 |
| Alarm gain, far, per dog per beat | 1 | 2 | 2 | 1 | 1 | 0 to 3 |
| Alarm decay per beat | 2 | 1 | 2 | 3 | 3 | 1 to 4 |
| Bolt threshold | 70 | 60 | 60 | 80 | never bolts | 50 to 90 |
| Bark alarm | 40 | 50 | 50 | 25 | charges | 15 to 60 |

Shared numbers (the `flock` module's config):

| Number | Value | Tunable range |
|--------|-------|---------------|
| Beat (ticks) | 4 | fixed: it equals the step time |
| Trot threshold | 30 | 20 to 40 |
| Momentum weight | 1 | 0 to 2 |
| Stay threshold | 1.5 | 1 to 3 |
| Bolt wobble | 1 beat in 4 | 1 in 8 to 1 in 2 |
| Bark radius (tiles) | 6 | 4 to 8 |
| Bark push weight and length | 10 for 5 beats | 6 to 14, 3 to 8 beats |
| Bark cooldown (s) | 8 | 5 to 12 |
| Crouch hold radius (tiles) | 5 | 3 to 7 |
| Stand-up delay (ms) | 400 | 200 to 800 |
| Stray distance, time, return (tiles, s, tiles) | 10, 5, 4 | 8 to 14, 3 to 8, 3 to 6 |
| Bog time (s) | 8 | 5 to 12 |
| Bracken time to go to ground (s) | 3 | 2 to 5 |
| Goat dig-in after and for (s) | 3, 4 | 2 to 5, 3 to 6 |
| Ram charge trigger, reach, bowl time | 2 s, 4 tiles, 3 s | 1 to 3 s, 3 to 6, 2 to 4 s |

Each species is a different problem. Sheep bunch and move as a block.
Geese string out, pass a narrow gate easily, panic together and make for
water. Ducks are small geese for the practice paddock. Goats spread out,
shrug off one dog and run for high ground. The ram cannot be moved by one
dog and the sheep go where he goes.

### Dog commands (in `flock`)

Bark, crouch and whistle mark are intents of the `flock` module with
their own keys. The module's guard refuses steps while crouched or bowled
over. While it is bowled over the browser holds the walking keys back, and a key
that is still down walks again when the dog gets up. A crouched dog's keys are
not held, because a move key stands it up (R13). An arrow is over the player's own dog and a dot over each team-mate.
Nothing is told by colour alone: a ring that holds is broken, the ram's sign
has two strokes, the green bandana has spots, and a rosette has its letter.
For a player whose system asks for less movement, the whistle mark and the
stars over a bowled dog stand still.
The client draws, on an effect layer, a faint ring at the dog's
flight distance for the species on the course (always on in the Nursery
Field, a setting elsewhere), the bark cooldown, and team-mates' whistle
marks.

### Trials (game-local module `trial`)

Owns a course copy's run: the handlers' ring and start post (R30), the
clock (R17), gates (R15), pens (R16, R26), strays and lost animals (R18,
R19), calm (R9), the score (R27), the class (R29) and the reset (R31).
Courses are a content type `courses` (stock, gates, pens, clock, par,
rosette marks, Scarsdale's starting score). Gates, pens, posts, release
points and escape edges are placed entities on the map. The client shows
a run card at the top of the screen (clock, penned of total, next gate,
strays, calm, and what to do next with the way to it; to a dog alone on any
course but the Nursery Field, that it is made for two or more) and a results
panel at the end with each line of the score.

### The show (game-local module `show`)

Owns everything between runs: the boards (R32), show days and seasons
(R33), show points (R34), the Valley Cup (R35), kennel cards (a saved
component on each character: best score and rosette per course and
class, classes and feats earned, show points, the last course run,
what the dog has met and where its team has beaten Scarsdale; the Nursery is finished once its class is earned), bandanas (R42), the
Nursery check (R38), the show folk (each says the line that fits the dog's card and the
boards) and the commentator's lines (R40).
World-wide records live in the module's key-value store.

### Commentary (in `show`)

Events from `flock` and `trial` (bell, lift, gate, bolt, stray, bark,
hold, bog, charge, pen, time, result) each have a priority and a line set.
The module picks a line from the set with the course copy's random
numbers, fills in names and numbers itself, and sends it with the chat
module's system line. Line sets are the game's own content type `lines`,
so the dialogue module is not needed.

### The calendar (in `show`)

The engine's tick count starts again at 0 with the server, so the module
saves the season, the show day and the ticks that have passed of it, with
every save (each 10 seconds) and at each day's end. A crash loses at most
about 11 seconds. Boards, points and the day go into the same save as the
kennel cards, so they always agree. At a
day's end the Today boards are cleared, and every course where no run has
begun gets the new day's flock. A run that is on goes on with its own flock
and counts for the day it ends on. Admin commands show the calendar and end
the day or the season at once.

Scarsdale's scores move in steps of 2 percent of the scores they started
with (R35), so 950 goes to 969, 988, 1007 and so on up to 1045. A level
total leaves the Cup with Scarsdale. Of two characters with the same show
points, the one whose best score of the season came first stands higher.
A dog that has points sees its season on its card and on the main board.

A new day is called on the showground with its number and how the season
stands. A season's end is told there as a short scene, one of two.

### Sound and dust (engine modules `audio` and `particles`)

Positional barks, whistles, bleats and honks, a crowd that murmurs and
then rises as animals reach the pen, a bell and a horn for the clock, and
music per map. Dust under running animals, a ring on a bark, feathers
when geese bolt, a splash at the ford and a flourish on the closed pen.
None of it changes play.

## Progression and economy

There is no XP, level, currency, item or shop. Progress is skill and
records.

- **Rosettes:** white, blue and red per course and class (R28): 7
  courses by 3 classes makes 21 slots to turn red.
- **Feats:** eight named achievements on the kennel card (see
  `content.md`), such as a run with no bark.
- **Show points and the Shield:** points each show day (R34); the top
  three characters of a season are engraved on the Tarn Fell Shield,
  which keeps its last ten seasons.
- **The Valley Cup:** the server together against Scarsdale (R35).
- **Pacing targets:** Nursery finished within 10 minutes of first login.
  A new team earns a rosette of any colour on Tarn Fell within 3 tries.
  A practised team needs about 2 hours to see every course and about 10
  hours to turn most of a card red. Scarsdale's standing score on a
  course should be beaten by roughly the best fifth of teams.

## Multiplayer

- **Teams** are parties of up to 5 (parties module). The leader starts
  and restarts runs. Parties live in memory, so a member who logs out,
  or stays disconnected for more than 10 seconds, leaves the team and can
  be invited back.
- **Course copies:** every course map is `perParty` (instances module). A
  team meets in its own copy; a dog with no team gets its own.
  Copies are released 5 minutes after the last dog leaves.
- **Chat:** local, global, whisper and party channels from the chat and
  parties modules. The commentator uses the system channel. The whistle
  mark is for teams that do not want to type in the middle of a run.
- **Griefing protections:** a course copy only ever holds one team, so
  nobody outside the team can disturb a run. On the shared showground the
  three dog commands work only in the practice paddock (R41), and dogs walk
  through one another outside it, so nobody can be shut in. Boards show
  character names only. The chat module's mutes and word filter apply.
- **Logging out mid-run:** the run carries on without that dog (R39). The
  score still counts, in the class set by the most dogs present (R29).
- **Fair boards:** same draw for every team each day (R31), no carried
  advantage (R36), and class by the peak number of dogs so that a team
  cannot start with five and be scored as two.

## Maps

| Map | Floors | What it is | Instance policy | Connects to |
|-----|--------|------------|-----------------|-------------|
| `herdwise:showground` | 1 | The hub: seven course gates, boards, tea tent, commentary box, the Cup's stand, practice paddock | shared | every course |
| `herdwise:nursery_field` | 1 | 12 sheep, one wide gate, a pen. The first run | perParty | showground |
| `herdwise:tarn_fell` | 1 | 12 sheep, two gates, a beck with one bridge, bracken | perParty | showground |
| `herdwise:beck_side` | 1 | 14 geese, a lane, a ford and a duck pond | perParty | showground |
| `herdwise:crag_end` | 1 | 10 goats, crags, bog and three gates | perParty | showground |
| `herdwise:shedding_ring` | 1 | 10 sheep, 5 of them marked, two pens | perParty | showground |
| `herdwise:drove_road` | 1 | 20 sheep down a long walled road with four gates and open moor edges | perParty | showground |
| `herdwise:champions_class` | 1 | 12 sheep and Old Clegg the ram, three gates | perParty | showground |

Every course is one floor, outdoors, and small enough that a flock is
never more than about two screens from the pen. All seven gates on the
showground are open.

## Modules

Engine modules on: **parties**, **instances**, **chat**, **audio** and
**particles**. The `kit-rpg` preset is not used, and stats, flags,
inventory, combat, npc, quests, shops, dialogue, skills, trade, guilds,
pvp, building, lighting and weather are off. Config is in
`docs/engine-notes.md`.

Game-local modules: **flock** (animals, pressure, dog commands,
hazards), **trial** (runs, gates, pens, clock, scoring) and **show**
(boards, seasons, kennel cards, bandanas, show folk, commentary).

## UI and controls

- **Move:** WASD or arrows to step, click to walk to a tile.
- **Bark:** Space. **Crouch:** C (press again or move to stand).
  **Whistle mark:** Q marks the tile under the mouse.
- **Interact:** E or click next to a start post, pen post, board or one
  of the show folk.
- **Panels:** the run card (always shown on a course), the results panel,
  the kennel card (K), the board panel (opened at a noticeboard), the
  party window (P) and the sound window (O) from the engine, and chat.
  Escape closes the card and the boards, and Page Down scrolls them.
- **Missing from the default UI:** everything except party, chat and
  sound. The three game-local modules add their own panels and the effect
  layer for the pressure ring, marks and the alarm sign over a bolting
  animal.

## Out of scope

- Dog breeds, stats, gear, training or any unlock that changes a run.
- Different walking speeds for anything (flagstone-engine#24).
- Combat, predators that hurt animals, or animals that can be harmed.
- Owning, breeding or selling animals.
- A course editor for players.
- Spectating another team's run (the engine has no spectator camera).
- Night, weather and seasons of the year. The show is always a bright
  afternoon.
- Touch and gamepad controls.

## Open questions

- **Diagonals.** R1 turns diagonal steps on for the whole game. If the
  first milestone shows that diagonal steps make animals slip past dogs
  through corners, turn them off for everything and widen gates by one
  tile.
- **Is Lone Dog fun enough for its own board?** Courses are built for
  teams. If lone runs prove dull beyond the Nursery, keep the class for
  practice and take its board away.
- **Stock budget.** 600 is a guess until the load test in the last
  milestone measures the flock system.
