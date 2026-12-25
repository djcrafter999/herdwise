# Herdwise: story

Herdwise has no dialogue or quests module. The story is told by the
commentator's lines during runs, by short lines from the show folk on
the showground, and by the boards. What this file calls quests are show
classes, season goals and feats kept on the kennel card by the game's
own `show` module. Every id here is in `content.md`.

## Premise

It is the two hundredth Tarn Fell Show. You are a young sheepdog entered
for the first time, and the hill farms of Tarn Fell have not held the
Valley Cup for eleven years: it sits on a shelf in Scarsdale, the next
valley over, whose handlers post a standing score on every course and
have yet to be beaten on most of them. Old Wilf Dobson, who lends the
show its sheep, has said this is his last year. Nobody has asked you to
win anything. They would just like to see it done properly once more.

## World

- **Setting:** an upland farming valley in early autumn, some time when
  shows still had a tea tent and a brass bell. Drystone walls, a tarn, a
  beck, bracken going brown. Warm, a bit windy, always mid-afternoon.
- **History:**
  - The show began as a wager between two farms about whose dog could
    fetch sheep off the fell in fog. The course on Tarn Fell still
    follows the line of that first gather.
  - For most of two centuries the Valley Cup passed back and forth with
    Scarsdale. Eleven years ago Scarsdale won it and has kept it.
  - The last Tarn Fell dog to win the Champions Class was Gyp, Wilf
    Dobson's bitch, twelve years ago. Her name is the newest on the
    Shield when the game begins.
  - Old Clegg, the ram, is the grandson of the ram Gyp beat. The
    commentator has opinions about the whole family.
  - Geese and goats were added to the card "for interest" by a
    committee that has regretted it every year since.
- **Factions:** there is no npc module and no hostility table. The two
  sides are a matter of pride only.
  - **Tarn Fell** (the home valley): every player, the show committee
    and the farms. Friendly, dry, sparing with praise.
  - **Scarsdale** (the rival valley): never on the field. It exists as
    its standing scores on the boards, and as Corbett Strang, its
    handler, who leans on the showground rail and is perfectly polite.
- **Places:**
  - **The showground** (`herdwise:showground`): where everyone meets,
    and where the boards, the Shield and the tea tent are.
  - **Nursery Field** (`herdwise:nursery_field`): Wilf's home field.
    Everyone's first run.
  - **Tarn Fell** (`herdwise:tarn_fell`): the old course, the heart of
    the show.
  - **Beck Side** (`herdwise:beck_side`): Nan Peascod's geese and her
    pond, which the geese prefer to any pen.
  - **Crag End** (`herdwise:crag_end`): Tibby Ullock's goats, on ground
    nobody else wanted.
  - **The Shedding Ring** (`herdwise:shedding_ring`): the judge's own
    class, in front of the grandstand.
  - **The Drove Road** (`herdwise:drove_road`): the old road to market,
    with the open moor either side.
  - **The Champions Class** (`herdwise:champions_class`): the top
    pasture, and Old Clegg.

## Tone and voice

Dry, warm and understated. The commentator, Hartley Throstle, never
shouts and never quite approves. Praise is rationed: "tidy" is high
praise and "that'll do" is the highest. Mishaps are funny and nobody is
ever mocked by name for long. Names are northern English hill names. No
modern slang and no fantasy.

Sample lines:

- "And they're away. Twelve sheep, two dogs, and one of the dogs has a
  plan."
- "That was a bark. I'm told it was meant."
- "Penned, with nine seconds in hand. That'll do. That will do very
  nicely."

## Characters

| Character | Role | Where | Wants | Sample line |
|-----------|------|-------|-------|-------------|
| Hartley Throstle (`herdwise:commentator`) | Commentator for forty years; the game's narrator | Commentary box on the showground; heard on every course | A clean run to describe before he retires his hat | "I have seen worse. I have, in fairness, seen a great deal." |
| Mrs Edith Garside (`herdwise:steward`) | Course steward; welcomes new dogs, explains the card, sends back anyone who skips the Nursery | Showground gate | Everything in its proper order | "Nursery Field first, young dog. Everybody starts at Wilf's." |
| Wilf Dobson (`herdwise:shepherd`) | Old shepherd; owns the sheep; teaches the first run | Showground, by the Nursery gate | To see one more good dog before he gives up the farm | "Don't chase 'em. Stand where they'd rather you weren't." |
| Nan Peascod (`herdwise:goose_wife`) | Keeps the geese | By the Beck Side gate | Her geese back dry, for once | "They'll follow the one in front off a cliff. Find the one in front." |
| Tibby Ullock (`herdwise:goatherd`) | Keeps the goats | By the Crag End gate | Someone to admit goats are cleverer than sheep | "One dog? She'll look at you. Two dogs, she'll think about it." |
| Corbett Strang (`herdwise:rival`) | Scarsdale's handler; the voice of the rival scores | Leaning on the rail by the main board | To keep the Cup, and to be given a real contest for it | "Seven-eighty on the Nursery. We sent the young dogs for that one." |
| Miss Prudence Aske (`herdwise:secretary`) | Show secretary; keeps boards, points and the Shield | Secretary's table by the boards | The sums to come out right | "Points are posted at the day's end and not before. I don't make the rules. I do, in fact, make the rules." |
| Dot Mossop (`herdwise:tea_lady`) | Runs the tea tent; owns the practice ducks; gives hints | Tea tent | People to sit down for five minutes | "Lie down by them a while. Works on ducks, works on husbands." |
| Colonel Fenwick-Hale (`herdwise:judge`) | Judge; explains scoring and the Shedding Ring | Judge's chair by the Shedding Ring gate | Quiet dogs | "I mark what the sheep think of you. They are seldom wrong." |

## Plot

The plot is a season at the show. It does not gate play: every act's
content opens as its milestone ships, and after that the acts are simply
the order most players meet things in.

### Act 1: Wilf's field (milestones M1 and M2)

The young dog arrives and is sent to the Nursery Field. Wilf explains
the one idea of the game and the commentator calls a first, probably
ragged, run. The player learns pressure, the gate and the pen, then bark
and crouch and what they cost. The act ends on Tarn Fell itself, the old
course, with a first rosette on the card and Throstle remarking that the
last dog he saw take that bridge so quietly was called Gyp.

### Act 2: The card (milestone M3)

The showground opens. The player meets the steward, the secretary and
the tea tent, reads the boards, and finds Corbett Strang beside them,
pleasant and unbeaten. Teams form. The player learns that boards reset
with the show day, that Scarsdale's score stands on every course, and
that the valley has not held the Cup in eleven years. The act ends with
a team's name on a Today board.

### Act 3: Fur, feather and horn (milestone M4)

The rest of the card: Nan's geese at Beck Side, Tibby's goats at Crag
End, the Colonel's Shedding Ring, the long Drove Road and finally the
Champions Class and Old Clegg. Each keeper gives one piece of advice
that is the key to their animals. The act ends when a team pens Clegg's
flock, and Wilf, who has not said much, says "Gyp did it in less. Not
much less."

### Act 4: The Valley Cup (milestone M5)

Seasons begin. Seven show days of points, the Shield for the top three
handlers, and the whole server's best scores against Scarsdale's total.
Throstle's lines begin to count the days. If Tarn Fell wins, the Cup
comes home and Scarsdale sends better dogs next season. If it loses,
Strang is gracious and the Cup stays where it is. Either way the next
season starts the morning after.

Milestones M6 and M7 add no story: they are art, sound, balance and
launch.

## Quests

Kept by the `show` module on the kennel card. "Stages" are what the
module checks. Rewards are records only (R36).

### `herdwise:class_nursery` - The Nursery Class (main, milestone M1)

- **Giver:** Wilf Dobson (`herdwise:shepherd`)
- **Stages:** enter `herdwise:nursery_field`; start a run; end a run with
  at least 6 of 12 sheep penned.
- **Rewards:** a rosette for the course; every other course opens (R38).
- **Flags set:** kennel card "Nursery finished".

### `herdwise:class_open` - The Open Class, Tarn Fell (main, milestone M2)

- **Giver:** Mrs Garside (`herdwise:steward`)
- **Stages:** end a run on `herdwise:tarn_fell` with a rosette.
- **Rewards:** the rosette earned; Throstle's "Gyp" line the first time.
- **Flags set:** card entry for the course and class.
- **Prerequisite:** `herdwise:class_nursery`.

### `herdwise:first_board` - A name on the board (main, milestone M3)

- **Giver:** Miss Aske (`herdwise:secretary`)
- **Stages:** finish a run whose score enters any Today board.
- **Rewards:** feat entry on the card; a line from Corbett Strang.
- **Flags set:** feat "On the board".

### `herdwise:class_geese` - The Goose Drive, Beck Side (main, milestone M4)

- **Giver:** Nan Peascod (`herdwise:goose_wife`)
- **Stages:** end a run on `herdwise:beck_side` with a rosette.
- **Rewards:** the rosette earned.
- **Prerequisite:** `herdwise:class_nursery`.

### `herdwise:class_goats` - The Goat Gather, Crag End (main, milestone M4)

- **Giver:** Tibby Ullock (`herdwise:goatherd`)
- **Stages:** end a run on `herdwise:crag_end` with a rosette.
- **Rewards:** the rosette earned.
- **Prerequisite:** `herdwise:class_nursery`.

### `herdwise:class_shedding` - The Shedding Ring (main, milestone M4)

- **Giver:** Colonel Fenwick-Hale (`herdwise:judge`)
- **Stages:** end a run on `herdwise:shedding_ring` with a rosette.
- **Rewards:** the rosette earned.
- **Prerequisite:** `herdwise:class_nursery`.

### `herdwise:class_drove` - The Drove Road (main, milestone M4)

- **Giver:** Mrs Garside (`herdwise:steward`)
- **Stages:** end a run on `herdwise:drove_road` with a rosette.
- **Rewards:** the rosette earned.
- **Prerequisite:** `herdwise:class_nursery`.

### `herdwise:class_champion` - The Champions Class (main, milestone M4)

- **Giver:** Wilf Dobson (`herdwise:shepherd`)
- **Stages:** end a run on `herdwise:champions_class` with a rosette.
- **Rewards:** the rosette earned; Wilf's "Gyp did it in less" line the
  first time.
- **Prerequisite:** `herdwise:class_nursery`.

### `herdwise:season_card` - A full card (main, milestone M5)

- **Giver:** Miss Aske (`herdwise:secretary`)
- **Stages:** earn a rosette on all seven courses within one season.
- **Rewards:** feat entry; 5 show points, once a season.
- **Flags set:** feat "Full card", with the season number.

### `herdwise:beat_scarsdale` - Better than Scarsdale (main, milestone M5)

- **Giver:** Corbett Strang (`herdwise:rival`)
- **Stages:** be in a team that beats Scarsdale's standing score on a
  course. Counted per course, seven in all.
- **Rewards:** a mark against that course on the card; a different line
  from Strang for the first, fourth and seventh.
- **Flags set:** card "Beat Scarsdale" per course.

### `herdwise:valley_cup` - The Valley Cup (main, server-wide, milestone M5)

- **Giver:** Hartley Throstle (`herdwise:commentator`), at the season's
  start
- **Stages:** at the season's end the home valley's total is higher than
  Scarsdale's (R35).
- **Rewards:** the Cup is shown on the showground until the next
  season's end; every character who scored that season gets the feat
  "Brought it home".
- **Flags set:** store record of the season's result.

### Feats (side, milestones M3 to M5)

| Id | Name | Checked at the end of a run | Milestone |
|----|------|-----------------------------|-----------|
| `herdwise:feat_clean_sheet` | Clean sheet | Every animal penned, no strays, calm 100 | M3 |
| `herdwise:feat_silent_run` | Not a word | A red rosette with no bark by any dog | M3 |
| `herdwise:feat_brace` | A proper brace | A red rosette in the Brace class on `herdwise:tarn_fell` | M3 |
| `herdwise:feat_full_pack` | Full pack | A rosette with five dogs | M3 |
| `herdwise:feat_wilfs_dozen` | Wilf's dozen | All 12 penned on `herdwise:nursery_field` inside par | M3 |
| `herdwise:feat_dry_geese` | Dry geese | A rosette on `herdwise:beck_side` with no goose on a pond tile | M4 |
| `herdwise:feat_cleggs_respect` | Clegg's respect | A rosette on `herdwise:champions_class` with no dog bowled over | M4 |
| `herdwise:feat_shield` | On the Shield | Finish a season in the top three on show points | M5 |

Feats give no points and nothing else (R36). They set a feat entry on
the kennel card.

## Dialogue beats

The show folk do not open a dialogue window. Clicking or pressing E next
to one sends one to three system lines, chosen from that character's
line set by what the kennel card and the boards say. Line sets are in
`content.md`.

- **Mrs Garside** (`herdwise:lines_steward`): a welcome on first login;
  "Nursery first" until the Nursery is finished and whenever R38 sends a
  dog back; after that, which gate leads where, and a reminder of the
  class the dog has not yet tried.
- **Wilf Dobson** (`herdwise:lines_shepherd`): the one idea ("stand where
  they'd rather you weren't"); then one tip per tool as the card shows
  the dog has used it (crouch after a first bolt, bark last); the Gyp
  story in three parts, the third only after `herdwise:class_champion`.
- **Nan Peascod** (`herdwise:lines_goose_wife`): geese follow the one in
  front; keep them off the pond; do not bark near them.
- **Tibby Ullock** (`herdwise:lines_goatherd`): one dog is ignored; goats
  go uphill when worried; a bark works once.
- **Colonel Fenwick-Hale** (`herdwise:lines_judge`): how the score is
  made, one line of R27 at a time; how the two pens work.
- **Miss Aske** (`herdwise:lines_secretary`): how long is left in the
  show day and the season; the dog's show points; who is on the Shield.
- **Dot Mossop** (`herdwise:lines_tea_lady`): invites the dog to try the
  ducks; a random hint; gossip about Throstle and Clegg.
- **Corbett Strang** (`herdwise:lines_rival`): quotes Scarsdale's
  standing score on the course the dog last ran; grudging respect once a
  score is beaten; before a season ends, the state of the Cup.
- **Hartley Throstle** (`herdwise:lines_commentator`): on the showground
  he reads out the day's leading team and the count of days left. On
  courses he speaks through the commentary sets below.

**Commentary during a run.** One set per event, chosen by priority (R40),
highest first: result, pen closed, time up, ram charge, lost animal,
stray, bolt, gate, bog, hold, bark, lift, start. Each set has at least
eight lines so that a session does not repeat itself, and species sets
add lines that only make sense for geese, goats or the ram. Three
running jokes carry the story: Throstle's hat (he will eat it, he says,
the day anyone pens Clegg's flock inside par), the committee's regret
about the geese, and the eleven years.

Sample lines by set:

- Start: "Bell's gone. In your own time, which is to say in mine."
- Lift: "Nicely lifted. They've noticed the dog, and the dog's noticed
  it's been noticed."
- Gate: "Through the first, all twelve. You could post a letter through
  that."
- Bolt: "Ah. They've remembered an appointment."
- Stray: "One's gone to look at the view."
- Bark: "A bark. Bold. We shall see."
- Hold: "Down she goes, and the whole flock breathes out."
- Bog: "That one's in the soft ground. It'll be along when it's ready."
- Charge: "Clegg has taken exception. Clegg generally does."
- Time: "And that's time. The sheep have won this one on points."
- Pen: "Gate's shut. Count them. Count them again."
- Result, red: "That'll do. I shan't say it twice."
- Season: "Day five of seven, and Scarsdale are forty points to the
  good. I mention it only in passing."

## Endings and endgame

The story has a turning point and no end. A season closes with one of
two scenes on the showground, told in lines from Throstle, Aske and
Strang:

- **The Cup comes home.** Throstle reads the total, Strang shakes
  hands and promises better dogs, the Cup stands by the boards for the
  next season, and Wilf says the game's rarest line: "That'll do, the
  lot of you." Scarsdale's scores rise by 2 percent.
- **The Cup stays in Scarsdale.** Strang is kind about it, Aske says
  the sums were close (they give the gap), and Scarsdale's scores ease
  by 2 percent.

After either, a new season starts at once with cleared boards. The
endgame is the card (21 rosette slots, 8 feats), the Shield, the daily
boards and beating last season's valley total. Throstle eats his hat, in
one line, the first time any team on the server pens Clegg's flock inside
par.
