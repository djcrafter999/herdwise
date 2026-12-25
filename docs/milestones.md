# Herdwise: milestones

From the scaffolded starter game to launch. Rule numbers are from
`design.md`; ids are from `content.md`. Every milestone ends with a
playable build, passing `npx flagstone validate` and `npx flagstone
test`, and a `flagstone capture` clip in the milestone's visual report.

| # | Name | Goal | Size |
|---|------|------|------|
| M1 | Twelve sheep and a pen | Two dogs steer twelve sheep through a gate into a pen against a clock, on placeholder art | M |
| M2 | The whole of the flock rules | Alarm, gaits, bark, crouch, hazards, strays, scoring and commentary; Tarn Fell | L |
| M3 | The showground | The hub, teams, boards, kennel cards, bandanas, show folk and the practice ducks | M |
| M4 | Fur, feather and horn | Geese, goats, shedding, the Drove Road and Old Clegg: all seven courses | L |
| M5 | The season | Show days, show points, the Shield and the Valley Cup against Scarsdale | M |
| M6 | Looks and sounds like a show | Final art, sound, music, effects and interface polish | M |
| M7 | Balance, load and launch | Tuned numbers, a load test that sets the stock budget, deployment and launch | M |

## M1: Twelve sheep and a pen

**Goal.** Two players walk into the Nursery Field as dogs, get behind
twelve sheep, push them through a gate and into a pen before the clock
runs out, and see how many they penned.

**Includes.** The scaffold cut down to the five engine modules. The
`flock` module with pressure, line of sight, cohesion and step choice
(R1 to R6) for `herdwise:sheep`, with every animal walking. The `trial`
module with the ring, start post, bell, clock, one gate, the pen and a
plain result (R15 to R17, R30, R31). `herdwise:nursery_field` and a
stub `herdwise:showground` with one course gate and `herdwise:shepherd`.
The pressure ring. Story Act 1, first half; `herdwise:class_nursery` is
recorded in M3 when the card exists.

**Done when.**

- [x] `npx flagstone validate` passes with only parties, instances,
  chat, audio, particles and the game-local modules enabled, and no
  starter content left.
- [x] A scenario test with two bot dogs pens at least 10 of 12 sheep on
  `herdwise:nursery_field` inside 240 s by standing and walking only.
- [x] Scenario tests pass for R1, R2, R3, R4, R5, R6, R15, R16, R17, R30
  and R31.
- [x] Two teams in two copies of the course do not see or affect each
  other's sheep (scenario test).
- [x] A first reading of what the flock costs, with 20 copies of the
  Nursery Field running at once, is in the visual report.
- [x] A capture clip shows a flock moving through the gate and the pen
  closing, on the scaffold's placeholder tiles and sprites.

**Playtest.** Two browser tabs, one party. Walk behind the sheep
together, then from one side only, and watch the flock curve. Stand in
the gate and see it refuse. Try to pen alone.

**Risks.** Sheep jam in the gate or slide past dogs on diagonals:
fallback is the open question in `design.md` (diagonals off, wider
gates). The flock looks jittery: raise momentum or the stay threshold
within their ranges.

## M2: The whole of the flock rules

**Goal.** The flock now has nerves. Press too hard and it bolts, lie
down and it settles, bark and it scatters, and at the end a commentator
tells you your score and why.

**Includes.** Alarm, gaits and bolting (R7 to R9); bark and crouch (R10
to R13); strays, lost animals, bog, bracken and water (R18 to R22); the
full score and rosettes (R27, R28); the run card and results panel;
commentary sets for runs (R40) sent by a first version of the `show`
module; `herdwise:tarn_fell`; particles `herdwise:dust`,
`herdwise:bark_ring`, `herdwise:pen_flourish`; the first sounds. Story
Act 1, second half; `herdwise:class_open`.

**Done when.**

- [ ] Scenario tests pass for R7 to R13, R18 to R22, R27, R28 and R40,
  one test or more per rule.
- [ ] A scripted two-bot run on `herdwise:tarn_fell` earns a blue
  rosette or better without barking, and the same script with a bark at
  the bridge scores lower.
- [ ] The same seed and the same bot inputs give the same score on two
  runs (R2, R31).
- [ ] Every number in the two tables under "The flock" in `design.md`
  is read from content or config, and a test fails if one is missing.
- [ ] The results panel shows each line of R27 and they add up to the
  total.
- [ ] A capture clip shows a bolt, a crouch that settles it and a pen.

**Playtest.** Run Tarn Fell with two tabs. Rush the flock at the bridge
and count the strays. Do it again with one dog crouched at the bridge
end. Bark into the bracken to flush one out.

**Risks.** Bolting feels unfair because a bolt cannot be caught from
behind: keep bolts short by tuning decay, and teach heading off in
Wilf's lines. Too many commentary lines: the 6 s limit and priorities
are the control.

## M3: The showground

**Goal.** There is somewhere to be between runs. Players meet, form
teams, see today's best scores, wear their team's colours and tease the
ducks.

**Includes.** The full `herdwise:showground`; the `show` module's
kennel card, Today and all-time boards and board panel (R32, without the
season parts), team classes (R29), bandanas (R42), the Nursery check
(R38), joining and leaving (R39), show folk and their line sets, the
practice paddock with `herdwise:duck` (R41), the whistle mark (R14),
the stock budget (R37), the first five feats and `herdwise:first_board`.
Story Act 2.

**Done when.**

- [ ] Scenario tests pass for R14, R29, R32, R36, R37, R38, R39, R41
  and R42.
- [ ] A new character can go from first login to a finished Nursery run
  and a rosette on the card with no chat and no outside help (capture).
- [ ] A board entry survives a server restart (scenario test with
  `world.restart`).
- [ ] Three teams of different sizes finish the same course and appear
  on three different boards.
- [ ] Each of the nine show folk placed so far answers a click with a
  line that fits the character's card.

**Playtest.** Three tabs: form a team of two, leave the third alone.
Run the Nursery, compare boards. Log one tab out mid-run. Bark at the
ducks, then try to bark by the tea tent.

**Risks.** Parties are lost on logout, and on a disconnect longer than
10 seconds: the run carries on (R39), the dog can return to the same copy
and the leader can invite it again; `engine-notes.md` has the details.
Five bandana sprites depend on setting a player's sprite from a module,
which was read in the engine's source and not run: if it fails, show the
colour as a marker on the effect layer.

## M4: Fur, feather and horn

**Goal.** The card is complete. Geese that follow each other into the
pond, goats that ignore you, two pens to sort a flock into, a long road
with holes in its walls, and a ram with a temper.

**Includes.** `herdwise:goose`, `herdwise:goat`,
`herdwise:marked_sheep` and `herdwise:ram` (R23 to R26); the courses
`herdwise:beck_side`, `herdwise:crag_end`, `herdwise:shedding_ring`,
`herdwise:drove_road` and `herdwise:champions_class`; their keepers and
line sets; commentary for geese, goats and charges; two more feats; the
class entries for all five. Story Act 3.

**Done when.**

- [ ] Scenario tests pass for R23, R24, R25 and R26, including a goat
  that digs in for one dog and moves for two, and a dog bowled over by
  Clegg.
- [ ] For each of the five new courses a scripted bot team earns a white
  rosette or better, and the script is kept as a regression test.
- [ ] 14 geese pass a 1-tile gate in file without stopping for more
  than 3 s (scenario test).
- [ ] `flagstone map check` reports no unreachable area on any course.
- [ ] A capture clip per course in the visual report.

**Playtest.** Each new course with two and with four tabs. Try one dog
against a goat. Send the geese past the pond with and without a dog
between them and the water. Stand in front of Clegg, then lie down in
front of him.

**Risks.** The ram is frustrating rather than funny: shorten the bowl
time and make the snort warning longer. The Drove Road's 20 sheep cost
too much thinking: drop to 16 and scale its marks. Shedding is too hard
without a way to split: the 2-tile gate in the ring is there to split
on, and the ring can be made larger.

## M5: The season

**Goal.** Runs now add up to something. Each show day pays points, a
season crowns three handlers on the Shield, and the whole server finds
out whether it has brought the Cup home.

**Includes.** Show days and seasons (R33), show points (R34), the
Valley Cup and Scarsdale's moving scores (R35), season boards (R32), the
Shield, `herdwise:season_card`, `herdwise:beat_scarsdale`,
`herdwise:valley_cup`, `herdwise:feat_shield`,
`herdwise:commentary_season` and the rest of `herdwise:lines_rival`;
admin commands to show and move the calendar. Story Act 4.

**Done when.**

- [ ] Scenario tests pass for R33, R34 and R35, using an admin command
  to end a show day and a season.
- [ ] A season won raises every Scarsdale score by 2 percent, a season
  lost lowers it, and neither leaves the 90 to 110 percent range (test).
- [ ] Show days, points, the Shield and the Cup record survive a server
  restart in the middle of a season (test).
- [ ] Both season endings play their lines on the showground (capture).
- [ ] No test for R1 to R31 gives a different result for a character
  with a full card than for a new one (R36).

**Playtest.** Use the admin command to step through seven short show
days with two teams. Check the points by hand against the boards. Lose
a season on purpose and read Strang's lines.

**Risks.** A show day counted in running time drifts from the real day
if the server is restarted or stopped: acceptable for launch, and the
gap is written up in `engine-notes.md`. On a quiet server one team takes
every podium: that is fine, and the Cup gives them something larger to
beat.

## M6: Looks and sounds like a show

**Goal.** It looks like a hill show on a bright afternoon and sounds
like one: brass band, bleating, a murmuring crowd and a bell.

**Includes.** Everything in `art-and-audio.md`: the final
`herdwise:fell` tileset, dog, animal and folk sprites, all particles and
sounds, music, the crowd that rises near the pen, the alarm sign and
interface polish on the run card, results, kennel card and boards.
`CREDITS.md` complete.

**Done when.**

- [ ] No placeholder tile or sprite from the scaffold is used on any
  map (checked by a validate rule or a test that lists sprite ids).
- [ ] Every sound and particle id in `content.md` exists and is used.
- [ ] Never more than 16 sounds at once in a 20-sheep bolt (test or
  measured in the client).
- [ ] Each animal's gait can be told apart at a glance in a still:
  graze, walk, alarmed.
- [ ] `CREDITS.md` lists every source and licence, and the repository
  holds no file from a paid pack outside `art-source/`.
- [ ] Screenshots of every map and panel in the visual report.

**Playtest.** Play each course with sound on. Listen for where the
flock is with eyes on the pen. Check the five bandanas can be told apart
on a busy showground.

**Risks.** Sprites cannot show a one-shot bark (engine issue 33): the
bark is carried by the ring and the sound, and crouch is a held animation
set by the module. A moving animal is always drawn with its walk
animation, so an alarmed walk needs its own sheet (`engine-notes.md`,
"Poses"). Too many voices: bleats are
rate-limited per flock.

## M7: Balance, load and launch

**Goal.** The marks are fair, the server holds a full showground, and
the game is running where players can reach it.

**Includes.** Tuning of every number within its range, final course
marks and Scarsdale's starting scores, the load test that sets the
stock budget and player cap, the deploy files, backups, a moderators'
note, and the launch itself.

**Done when.**

- [ ] On each course, of ten scripted or recorded team runs of mixed
  skill, between one and three beat Scarsdale's starting score, and at
  least eight earn a rosette.
- [ ] A load test with 60 bot dogs in 20 teams and 400 or more animals
  thinking keeps the 99th-percentile tick under 40 ms, and the budget
  in R37 is set from what it shows.
- [ ] The full test suite and every course's regression script pass on
  the final numbers.
- [ ] The production server starts from the deploy files, saves, and
  restores a backup with boards and cards intact.
- [ ] Jacob has said yes to the release in the project chat.

**Playtest.** A full evening with real players if any can be found:
five or more teams at once, every course, a show day ending in the
middle of it.

**Risks.** The flock system costs more than wandering NPCs and the
budget must fall: lower the cap on players, or think for held and
grazing animals every other beat. Marks set by bots do not match
people: keep a way to change marks from content without a release, and
revisit after the first season.
