# Herdwise: content list

Everything the game ships, with ids. Rule numbers (R1 to R42) refer to
`design.md`. Herdwise uses no stats, combat, npc, inventory, quests,
dialogue or shops module, so several of the usual tables are short or
empty, and the game's own content types take their place.

## Maps

All maps have one floor (0) and use the tileset `herdwise:fell`. Courses
are `perParty`; the showground is shared. "Walls" are drystone walls that
block movement and sight.

| Id | Name | Size (tiles) | Floors | Contents | Milestone |
|----|------|--------------|--------|----------|-----------|
| `herdwise:showground` | The Showground | 56 x 40 | 1 | Arrival gate in the south; a ring of seven course gates (portals) round the edge, each with its keeper and a noticeboard; main board, secretary's table and the Shield in the middle; commentary box; tea tent; a fenced 12 x 10 practice paddock with 5 ducks and a small pond; grandstand as scenery | M1 as a stub with one gate; full in M3 |
| `herdwise:nursery_field` | Nursery Field | 40 x 30 | 1 | Handlers' ring in the south-west; release point 22 tiles north-east; one gate 2 tiles wide in a cross wall; pen 5 x 4 with a 2-tile mouth in the south-east; walls all round, no escape edge, no hazards | M1 |
| `herdwise:tarn_fell` | Tarn Fell | 64 x 48 | 1 | Release point high in the north by the tarn; gate 1 (2 wide) in the intake wall; a beck across the middle with one bridge 2 tiles wide, which is gate 2; a bracken bank 10 x 6 beside the bridge approach; gate 3 (1 wide); pen 5 x 4 with a 1-tile mouth; one escape edge on the east side behind the bracken | M2 |
| `herdwise:beck_side` | Beck Side | 60 x 40 | 1 | 14 geese released in a yard in the west; a walled lane 3 tiles wide with two bends; gate 1 (1 wide) at the lane end; a ford 4 tiles long over the beck; a duck pond 8 x 6 beside the path after the ford; gate 2 (1 wide); pen 6 x 4 with a 1-tile mouth | M4 |
| `herdwise:crag_end` | Crag End | 56 x 48 | 1 | 10 goats released spread over a slope in the north; three crag outcrops (dead-end ledges 3 to 5 tiles deep, reached by one tile); two bog patches; gates 1, 2 and 3 (each 1 wide) down a zigzag wall; pen 5 x 4 with a 1-tile mouth; escape edge along the north | M4 |
| `herdwise:shedding_ring` | The Shedding Ring | 36 x 30 | 1 | A round ring 24 tiles across; 10 sheep released in the middle, 5 of them marked; one gate (2 wide) that all must pass; pen A (marked) on the west and pen B (unmarked) on the east, each 4 x 3 with a 1-tile mouth; grandstand scenery; no hazards | M4 |
| `herdwise:drove_road` | The Drove Road | 96 x 40 | 1 | 20 sheep released at the west end; a walled road 5 tiles wide running east with four gates (2, 1, 2 and 1 wide); three gaps in the walls that open onto moor with escape edges; a bridge (2 wide, gate 3) over the beck; bracken along one stretch; pen 7 x 5 with a 2-tile mouth at the east end | M4 |
| `herdwise:champions_class` | The Champions Class | 64 x 52 | 1 | 12 sheep and Old Clegg released on a knoll in the north; gate 1 (2 wide); a bog below the knoll; a bracken bank; gate 2 (1 wide) on a bridge; gate 3 (1 wide); pen 6 x 4 with a 1-tile mouth; escape edge on the west | M4 |

## Courses

Content type `courses` (module `trial`), one object per course map.
Marks come from this sum: full marks are the gate points plus 40 per
animal plus calm 100; the target is full marks plus 2 points for each
second between par and the clock; blue is 75 percent of the target, red
is 90 percent, both rounded up. Scarsdale's starting score is about 95
percent of the target.

| Course id (same as its map) | Stock | Gates | Clock (s) | Par (s) | Full marks | Target | Blue mark | Red mark | Scarsdale start | Milestone |
|-----------------------------|-------|-------|-----------|---------|------------|--------|-----------|----------|-----------------|-----------|
| `herdwise:nursery_field` | 12 `herdwise:sheep` | 1 | 240 | 150 | 640 | 820 | 615 | 738 | 780 | M1 |
| `herdwise:tarn_fell` | 12 `herdwise:sheep` | 3 | 360 | 240 | 760 | 1000 | 750 | 900 | 950 | M2 |
| `herdwise:beck_side` | 14 `herdwise:goose` | 2 | 360 | 250 | 800 | 1020 | 765 | 918 | 970 | M4 |
| `herdwise:crag_end` | 10 `herdwise:goat` | 3 | 420 | 300 | 650 | 890 | 668 | 801 | 845 | M4 |
| `herdwise:shedding_ring` | 5 `herdwise:sheep`, 5 `herdwise:marked_sheep` | 1 | 300 | 200 | 550 | 750 | 563 | 675 | 712 | M4 |
| `herdwise:drove_road` | 20 `herdwise:sheep` | 4 | 540 | 400 | 1300 | 1580 | 1185 | 1422 | 1500 | M4 |
| `herdwise:champions_class` | 12 `herdwise:sheep`, 1 `herdwise:ram` | 3 | 480 | 340 | 815 | 1095 | 822 | 986 | 1040 | M4 |

Scarsdale's seven starting scores add up to 6797, the first Valley Cup
total to beat (R35).

## NPCs and monsters

There are no `npc` module NPCs. Animals are the `flock` module's content
type `stock` and its own entity type. Show folk are the `show` module's
placed entity type `herdwise:show_folk`: they stand still, block their
tile and answer a click with lines. "Faction" is the side they belong
to in the story only.

### Stock

Numbers are in `design.md` under "The flock". Loot: none.

| Id | Name | Faction | Behaviour | Stats sketch | Loot | Where | Milestone |
|----|------|---------|-----------|--------------|------|-------|-----------|
| `herdwise:sheep` | Swaledale ewe | Wilf's flock | Bunches tightly, moves as a block (R3 to R9) | F 5, cohesion 2, bolts at 70 | none | Nursery Field, Tarn Fell, Drove Road, Champions Class, Shedding Ring | M1 |
| `herdwise:marked_sheep` | Marked ewe | Wilf's flock | As sheep; belongs in pen A (R26). Red mark on the fleece | as sheep | none | Shedding Ring | M4 |
| `herdwise:goose` | Goose | Nan's geese | Follows the goose ahead, panics together, makes for the pond (R23) | F 4, cohesion 4, bolts at 60 | none | Beck Side | M4 |
| `herdwise:duck` | Show duck | Dot's ducks | A small goose. Never scores (R41) | F 3, cohesion 4, bolts at 60 | none | Showground practice paddock | M3 |
| `herdwise:goat` | Fell goat | Tibby's goats | Spreads out, digs in against one dog, runs for crags (R24) | F 3, cohesion 1, bolts at 80 | none | Crag End | M4 |
| `herdwise:ram` | Old Clegg | Wilf's flock | Moves only for two dogs, leads the sheep, charges (R25) | F 4 with two dogs, never bolts | none | Champions Class | M4 |

### Show folk

| Id | Name | Faction | Behaviour | Stats sketch | Loot | Where | Milestone |
|----|------|---------|-----------|--------------|------|-------|-----------|
| `herdwise:steward` | Mrs Edith Garside | Tarn Fell | Stands; speaks `herdwise:lines_steward` | none | none | Showground arrival gate | M3 |
| `herdwise:shepherd` | Wilf Dobson | Tarn Fell | Stands; speaks `herdwise:lines_shepherd` | none | none | Showground, Nursery gate (in the M1 stub too) | M1 |
| `herdwise:commentator` | Hartley Throstle | Tarn Fell | Stands in his box; speaks `herdwise:lines_commentator`; the voice of every commentary set | none | none | Showground commentary box | M3 |
| `herdwise:secretary` | Miss Prudence Aske | Tarn Fell | Stands; speaks `herdwise:lines_secretary` | none | none | Showground, by the main board | M3 |
| `herdwise:tea_lady` | Dot Mossop | Tarn Fell | Stands; speaks `herdwise:lines_tea_lady` | none | none | Showground tea tent | M3 |
| `herdwise:rival` | Corbett Strang | Scarsdale | Stands; speaks `herdwise:lines_rival` | none | none | Showground, rail by the main board | M3 |
| `herdwise:goose_wife` | Nan Peascod | Tarn Fell | Stands; speaks `herdwise:lines_goose_wife` | none | none | Showground, Beck Side gate | M4 |
| `herdwise:goatherd` | Tibby Ullock | Tarn Fell | Stands; speaks `herdwise:lines_goatherd` | none | none | Showground, Crag End gate | M4 |
| `herdwise:judge` | Colonel Fenwick-Hale | Tarn Fell | Sits; speaks `herdwise:lines_judge` | none | none | Showground, Shedding Ring gate | M4 |

## Items

None. The inventory module is off and nothing is carried, worn, bought
or dropped. Rosettes and the Shield are records (see "Records").

## Loot tables

None.

## Skills and status effects

The skills module is off. Dog commands are intents of the `flock`
module; statuses are states in its flock component or on a dog.

| Id | Name | Cost / cooldown | Targeting and shape | Effect | Learned from | Milestone |
|----|------|-----------------|---------------------|--------|--------------|-----------|
| `herdwise:bark` | Bark | 8 s cooldown | Self; circle of 6 tiles, line of sight | R10, R11 | Every dog, always | M2 |
| `herdwise:crouch` | Crouch | none; 400 ms to stand | Self; holds within 5 tiles | R12, R13 | Every dog, always | M2 |
| `herdwise:whistle` | Whistle mark | 2 s cooldown | A tile within 12 tiles | R14 | Every dog, always | M3 |
| `herdwise:held` | Held (animal) | while the conditions of R12 last | - | Does not move; alarm decays twice as fast | A crouched dog | M2 |
| `herdwise:bolting` | Bolting (animal) | while alarm is at or over the bolt threshold | - | R9 | Alarm | M2 |
| `herdwise:bogged` | Bogged (animal) | 8 s | - | R20 | Bolting into bog | M2 |
| `herdwise:gone_to_ground` | Gone to ground (animal) | until flushed | - | R21 | 3 s calm in bracken | M2 |
| `herdwise:dug_in` | Dug in (goat) | 4 s | - | R24 | 3 s of one dog's pressure | M4 |
| `herdwise:charging` | Charging (ram) | up to 4 tiles | Toward one dog | R25 | Crowding or barking at Clegg | M4 |
| `herdwise:bowled_over` | Bowled over (dog) | 3 s | - | R25: no move, bark, crouch or pressure | A charge that arrives | M4 |

## Quests

The quests module is off. These are entries of the `show` module's
content type `card_entries`, checked when a run ends or a show day or
season closes. Details are in `story.md`.

| Id | Name | Giver | Objectives | Rewards | Milestone |
|----|------|-------|------------|---------|-----------|
| `herdwise:class_nursery` | The Nursery Class | `herdwise:shepherd` | End a Nursery Field run with 6 or more penned | Rosette; other courses open (R38) | M1 |
| `herdwise:class_open` | The Open Class | `herdwise:steward` | A rosette on `herdwise:tarn_fell` | Rosette | M2 |
| `herdwise:first_board` | A name on the board | `herdwise:secretary` | A score that enters a Today board | Card mark | M3 |
| `herdwise:class_geese` | The Goose Drive | `herdwise:goose_wife` | A rosette on `herdwise:beck_side` | Rosette | M4 |
| `herdwise:class_goats` | The Goat Gather | `herdwise:goatherd` | A rosette on `herdwise:crag_end` | Rosette | M4 |
| `herdwise:class_shedding` | The Shedding Ring | `herdwise:judge` | A rosette on `herdwise:shedding_ring` | Rosette | M4 |
| `herdwise:class_drove` | The Drove Road | `herdwise:steward` | A rosette on `herdwise:drove_road` | Rosette | M4 |
| `herdwise:class_champion` | The Champions Class | `herdwise:shepherd` | A rosette on `herdwise:champions_class` | Rosette | M4 |
| `herdwise:season_card` | A full card | `herdwise:secretary` | A rosette on all seven courses in one season | Card mark; 5 show points once a season | M5 |
| `herdwise:beat_scarsdale` | Better than Scarsdale | `herdwise:rival` | Beat Scarsdale's standing score, per course | Card mark per course | M5 |
| `herdwise:valley_cup` | The Valley Cup | `herdwise:commentator` | Home valley total over Scarsdale's at a season's end | The Cup on the showground; card mark | M5 |
| `herdwise:feat_clean_sheet` | Clean sheet | none | All penned, no strays, calm 100 | Card mark | M3 |
| `herdwise:feat_silent_run` | Not a word | none | Red rosette, no barks | Card mark | M3 |
| `herdwise:feat_brace` | A proper brace | none | Red rosette, Brace class, `herdwise:tarn_fell` | Card mark | M3 |
| `herdwise:feat_full_pack` | Full pack | none | A rosette with five dogs | Card mark | M3 |
| `herdwise:feat_wilfs_dozen` | Wilf's dozen | none | 12 penned on `herdwise:nursery_field` inside par | Card mark | M3 |
| `herdwise:feat_dry_geese` | Dry geese | none | A rosette on `herdwise:beck_side`, no goose on a pond tile | Card mark | M4 |
| `herdwise:feat_cleggs_respect` | Clegg's respect | none | A rosette on `herdwise:champions_class`, no dog bowled over | Card mark | M4 |
| `herdwise:feat_shield` | On the Shield | none | Top three on show points at a season's end | Name on `herdwise:tarn_fell_shield` | M5 |

## Dialogues

The dialogue module is off. These are objects of the `show` module's
content type `lines`: a named set of lines, each line with an optional
condition on the kennel card, the boards or the run. "Lines" is the
least number the set ships with.

| Id | NPC | Purpose | Opens shop / starts quest | Lines | Milestone |
|----|-----|---------|---------------------------|-------|-----------|
| `herdwise:lines_shepherd` | `herdwise:shepherd` | The one idea; tool tips; the Gyp story in three parts | Points to `herdwise:class_nursery`, `herdwise:class_champion` | 14 | M1 (4 lines), M3 (rest); the third part of the Gyp story with `herdwise:class_champion` in M4 |
| `herdwise:lines_steward` | `herdwise:steward` | Welcome; Nursery first (R38); where gates lead | Points to `herdwise:class_open`, `herdwise:class_drove` | 12 | M3 |
| `herdwise:lines_commentator` | `herdwise:commentator` | Today's leaders; days left | Announces `herdwise:valley_cup` | 10 | M3 |
| `herdwise:lines_secretary` | `herdwise:secretary` | Time left in the day and season; points; the Shield | Points to `herdwise:first_board`, `herdwise:season_card` | 10 | M3 |
| `herdwise:lines_tea_lady` | `herdwise:tea_lady` | The ducks; hints; gossip | none | 16 | M3 |
| `herdwise:lines_rival` | `herdwise:rival` | Scarsdale's scores; respect; the Cup | Points to `herdwise:beat_scarsdale` | 14 | M3 (6 lines), M5 (rest) |
| `herdwise:lines_goose_wife` | `herdwise:goose_wife` | How geese think | Points to `herdwise:class_geese` | 8 | M4 |
| `herdwise:lines_goatherd` | `herdwise:goatherd` | How goats think | Points to `herdwise:class_goats` | 8 | M4 |
| `herdwise:lines_judge` | `herdwise:judge` | How the score is made; two pens | Points to `herdwise:class_shedding` | 10 | M4 |
| `herdwise:commentary_start` | commentator | The bell (priority 1, lowest) | - | 8 | M2 |
| `herdwise:commentary_lift` | commentator | First animal moved by a dog (2) | - | 8 | M2 |
| `herdwise:commentary_bark` | commentator | A bark (3) | - | 8 | M2 |
| `herdwise:commentary_hold` | commentator | 3 or more animals held by a crouch (4) | - | 8 | M2 |
| `herdwise:commentary_bog` | commentator | An animal bogged or gone to ground (5) | - | 8 | M2 |
| `herdwise:commentary_gate` | commentator | The last animal of the group through a gate, or a gate missed (6) | - | 12 | M2 |
| `herdwise:commentary_bolt` | commentator | 3 or more animals bolting (7) | - | 10 | M2 |
| `herdwise:commentary_stray` | commentator | A stray counted (8) | - | 10 | M2 |
| `herdwise:commentary_lost` | commentator | An animal lost (9) | - | 8 | M2 |
| `herdwise:commentary_charge` | commentator | Clegg charges or bowls a dog over (10) | - | 10 | M4 |
| `herdwise:commentary_time` | commentator | One minute left; time up (11) | - | 8 | M2 |
| `herdwise:commentary_pen` | commentator | Pen closed (12) | - | 10 | M2 |
| `herdwise:commentary_result` | commentator | The score and rosette, with lines per colour and for beating Scarsdale (13, highest) | - | 16 | M2 |
| `herdwise:commentary_geese` | commentator | Extra lines mixed into other sets on Beck Side | - | 10 | M4 |
| `herdwise:commentary_goats` | commentator | Extra lines mixed into other sets on Crag End | - | 10 | M4 |
| `herdwise:commentary_season` | commentator | Day count, Cup standing, both season endings, the hat | - | 16 | M5 |

## Shops

None.

## Other content types

### Placed entity types

| Id | Module | What it is | Milestone |
|----|--------|------------|-----------|
| `herdwise:release_point` | flock | Where a course's animals appear, with a spread radius | M1 |
| `herdwise:handlers_ring` | trial | The fenced area dogs start in (R30) | M1 |
| `herdwise:start_post` | trial | The leader starts or restarts a run here (R30, R31) | M1 |
| `herdwise:gate` | trial | A numbered gap with a direction (R15) | M1 |
| `herdwise:pen` | trial | The pen's tiles; `A` or `B` on a shedding course (R16, R26) | M1 |
| `herdwise:pen_post` | trial | A dog closes the pen here (R16) | M1 |
| `herdwise:escape_edge` | trial | Tiles where an animal is lost (R19) | M2 |
| `herdwise:show_folk` | show | A standing character with a line set | M1 |
| `herdwise:noticeboard` | show | Opens the board panel for one course, or for all on the main board | M3 |
| `herdwise:valley_cup` | show | The Valley Cup on its stand, while the home valley holds it (R35) | M5 |
| `herdwise:paddock` | flock | The showground area where dog commands work and ducks live (R41) | M3 |

Course gates on the showground and the way back are core `portal`
entities. Arrival points are core `spawn_point` entities.

### Tile tags

| Tag | On | Meaning |
|-----|----|---------|
| `bog` | bog tiles (move cost 3) | R20 |
| `bracken` | bracken tiles | R21 |
| `pond` | pond tiles (move cost 2) | R22, R23 |
| `ford` | ford tiles (move cost 2) | R22; splash sound and particles |
| `crag` | crag ledge tiles | R24 |
| `beck` | beck tiles (blocks movement, not sight) | R22 |

### Records

Kept by the `show` module: on the kennel card (a saved component per
character) or in the module's store (world-wide).

| Id | Name | What it is | Milestone |
|----|------|------------|-----------|
| `herdwise:rosette_white` | White rosette | A finished run with half or more penned (R28) | M2 |
| `herdwise:rosette_blue` | Blue rosette | A score at or over the blue mark | M2 |
| `herdwise:rosette_red` | Red rosette | A score at or over the red mark | M2 |
| `herdwise:tarn_fell_shield` | The Tarn Fell Shield | The top three characters of each of the last ten seasons. Starts with one line: "Gyp, W. Dobson" | M5 |
| `herdwise:valley_cup_record` | The Valley Cup | Each season's two totals and who holds the Cup | M5 |

### Sprites

| Id | What | Milestone |
|----|------|-----------|
| `herdwise:dog_red`, `herdwise:dog_blue`, `herdwise:dog_green`, `herdwise:dog_yellow`, `herdwise:dog_white` | The dog with each bandana (R42): walk in 4 directions, crouch, bark | M1 as one placeholder; five in M3; final art M6 |
| `herdwise:sheep_sprite`, `herdwise:marked_sheep_sprite`, `herdwise:goose_sprite`, `herdwise:duck_sprite`, `herdwise:goat_sprite`, `herdwise:ram_sprite` | Animals: walk in 4 directions, graze, alarmed | Placeholders when the species ships; final art M6 |
| `herdwise:valley_cup` | The Valley Cup, on its stand by the main board | Placeholder M5; final M6 |
| `herdwise:folk` | One sheet with the nine show folk, standing | Placeholder M3; final M6 |
| `herdwise:fell` | The tileset: grass in three shades, drystone wall, gate posts, open and closed pen gate, beck, bridge, ford, pond, bog, bracken, crag, road, showground turf, tents, boards, fences | Placeholder M1; final M6 |

### Particles

| Id | When | Milestone |
|----|------|-----------|
| `herdwise:dust` | Under an animal that is trotting or bolting | M2 |
| `herdwise:bark_ring` | A ring out to 6 tiles on a bark | M2 |
| `herdwise:splash` | An entity steps on a ford or pond tile | M4 |
| `herdwise:feathers` | A goose or duck starts to bolt | M4 |
| `herdwise:whistle_mark` | On a marked tile for 4 s | M3 |
| `herdwise:pen_flourish` | The pen closes | M2 |
| `herdwise:rosette_burst` | Over each dog when a rosette is earned, in its colour | M6 |

### Sounds

| Id | Kind | Milestone |
|----|------|-----------|
| `herdwise:snd_bark` | Positional, on a bark | M2 |
| `herdwise:snd_whistle` | Positional, on a whistle mark | M3 |
| `herdwise:snd_bleat_calm` | Positional, now and then from walking sheep | M6 |
| `herdwise:snd_bleat_alarm` | Positional, when a sheep starts to bolt | M2 |
| `herdwise:snd_honk` | Positional, geese and ducks when alarmed | M4 |
| `herdwise:snd_goat` | Positional, a goat digging in | M4 |
| `herdwise:snd_ram_snort` | Positional, one second before a charge | M4 |
| `herdwise:snd_thump` | Positional, a dog bowled over | M4 |
| `herdwise:snd_hooves` | Positional loop under 3 or more running animals | M6 |
| `herdwise:snd_splash` | Positional, ford and pond | M4 |
| `herdwise:snd_gate_clack` | Positional, the last animal through a gate | M2 |
| `herdwise:snd_pen_close` | Positional, the pen closes | M2 |
| `herdwise:snd_bell` | To the team, the start bell and one minute left | M2 |
| `herdwise:snd_horn` | To the team, time up | M2 |
| `herdwise:snd_crowd_murmur` | Loop on courses and the showground | M6 |
| `herdwise:snd_crowd_rise` | To the team, when half the animals are within 6 tiles of the pen | M6 |
| `herdwise:snd_crowd_cheer` | To the team, a blue or red rosette | M6 |
| `herdwise:snd_crowd_groan` | To the team, a stray, a lost animal or a wrong pen | M6 |
| `herdwise:mus_showground` | Music: brass band, showground | M6 |
| `herdwise:mus_course` | Music: quiet fiddle and whistle, all courses | M6 |
| `herdwise:mus_results` | A short brass sting on the results panel | M6 |

## Scripts the game needs

All three are game-local modules, each with its own tests and README.

| Script / module | Trigger | Does | Rule |
|-----------------|---------|------|------|
| `flock`: think system | Every 4 ticks in each course copy and the showground | Works out pressure, cohesion, alarm, gait and species behaviour for each animal and sets its next step | R1 to R9, R20 to R25 |
| `flock`: dog commands | Bark, crouch and whistle intents; a guard on movement | Applies bark, crouch, stand-up delay and marks; refuses steps while crouched or bowled over; limits commands on the showground to the paddock | R10 to R14, R25, R41 |
| `flock`: stock keeper | A course copy is created or reset; a run asks for animals | Spawns and removes animals at release points from the day's seed, inside the world budget | R31, R37 |
| `trial`: run | Start post, pen post, the clock, gate and pen and escape tiles | Runs the ring, bell, clock, gate order, pens, strays, lost animals, calm, class and reset; sends run events | R15 to R19, R26, R29 to R31, R39 |
| `trial`: scoring | A run ends | Adds up the score, picks the rosette, shows the results panel, hands the result to `show` | R27, R28 |
| `show`: card and boards | A result arrives; a board or the card is opened | Updates kennel cards, feats, Today, season and all-time boards | R32, R36 |
| `show`: calendar | Every tick count of a show day; server start | Counts show days and seasons, pays show points, settles the Valley Cup, adjusts Scarsdale, engraves the Shield | R33 to R35 |
| `show`: arrivals | A player arrives on any map | Hands out bandanas; sends a dog that has not finished the Nursery back to the showground | R38, R42 |
| `show`: folk and commentary | A click on show folk; run events | Sends lines from a set by condition and priority, at most one every 6 s on a course | R40 |
