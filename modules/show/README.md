# show

Everything between runs (docs/design.md, "The show"), and the commentary on
them. So far the show folk, who stand still, block their tile and answer a
click, and the commentator.

A dog on a neighbouring tile hears one line per click, in the set's order,
and the first again after the last. The line is a system line in the chat
that only that player sees.

## Kennel cards (R28)

`show:kennel_card` is saved with each character: the best score and the best
rosette of each course and team class, the `card_entries` earned, show points,
the last course run, what the dog has met, where its team has beaten Scarsdale and
its last season with a full card. Version 2 of the card added the last two. `kennel.ts` works out a card
after a run, and `cards.ts` writes it for every dog on the copy when the run
ends, and saves them at once. "Nursery finished" is the entry
`herdwise:class_nursery`. The panel opens with `K`.

`show:grant <player> <card entry>` (admin) puts an entry on a card.

## Content: `content/card_entries/<name>.json`

`{ "name", "description", "kind": "class" | "mark" | "feat", "when": {...} }`.
Everything `when` names must hold for one run: `course`, `class`, `rosette`
(or better), `dogs` and `penned` (or more), `allPenned`, `mostStrays`,
`mostBarks`, `calm` (or more), `withinPar`, `board` and `beatsScarsdale`. An entry with
`season` is not for a run: the season gives it.

## Boards (R32)

Each course has a board for each team class: the ten best scores of the show
day, the best of the season and the all-time record, each with its names and time. The names are the
dogs on the course at the end. Of two equal scores the faster stands higher,
and then the earlier. `board.ts` has the rules and what the panel says;
`boards.ts` keeps them in the module's store, as `board:<course>:<class>`.
The module writes all it keeps with `ctx.savedStore`, in the same save as the
kennel cards, so that a crash can't make the two disagree.
A Today board is cleared at the end of the show day (R33). The season's best is
kept as `season-best:<course>:<class>` with the number of its season, and one of
a season that is over is not shown.

A `herdwise:noticeboard` is read from the next tile with a click or `E`
(intent `show:read`), and `show:boards` answers. With a `course` it shows that
course's three boards, without one the leaders of every course. Scarsdale's
score stands on each.

`show:board-remove <course> <class> <place>` (admin) takes an entry off.

## Show days and seasons (R33)

`calendar.ts` counts them in ticks of running time and saves the count in the
store (`calendar`) every `saveMs` and at each day's end. What happens at a
day's end asks for it with `onDayEnd`, which runs while it is still that day.
`onDayBegin` runs once the next day has begun. All of it goes into one save, so
after a crash a day has ended whole or not at all. The number of days
past joins the seed of every flock (R31).

- `show:calendar` (admin): the season, the day and the time left.
- `show:day-end` (admin): ends the day now, and the season with its last day.
- `show:season-end` (admin): ends the day and the season now.

## Show points (R34)

`season.ts` keeps each character's season in the store as `season:<name>`: its
points, its best score and when that was made, its best rosette of the day on
each course, and the last day it was paid for. A day's end pays everyone at
once, logged in or not. A card only shows the points that stand there, so a
character that was away has them when it next logs in, and a crash can neither
lose nor repeat them. Points are for one season. A rosette on every course in one
season pays `points.fullCard` at once, and gives the entries whose `when` is
`{ "season": "card" }`.

The main board has a page with the standings and the reader's own place. It
stands in parts, and each opens it at the `page` in its props.

## The Valley Cup (R35)

At a season's end `cup.ts` compares the home valley's best of the season on
each course, in any class, with Scarsdale's standing scores, and writes both
totals into the store (`herdwise:valley_cup_record`). A level total does not
win. Scarsdale's scores then move by `cup.step` percent of the scores they
started with, so a season won and one lost bring them back to where they were.
`scarsdale(course)` is the score as it stands. While the home valley holds the
Cup, it is on its stand on the showground (`herdwise:valley_cup`).

An entry whose `when` is `{ "season": "cup" }` goes to everyone who scored in
the season that was won. `won:<name>` in the store keeps it for those who are
away.

## The Shield

At a season's end `shield.ts` engraves the three with the most show points, and
of equals the one whose best score came first. The store
(`herdwise:tarn_fell_shield`) keeps ten seasons. The line it began with is
`shield.first` in the config, and never comes off. A season without points is
not engraved. They get the entries whose `when` is `{ "season": "shield" }`.
The Shield has a tab on the main board.

## The season's lines

`crier.ts` speaks to everyone on the showground as days and seasons turn, one
line every `crier.everyMs`. A new day has its number and how the season stands.
A season's end has a scene: the `cup_home` or `cup_away` lines of the
commentator, and then those of each of the `cast`. The `hat` line is said once
ever, to everyone, after the run in which a team first pens every animal of
`crier.hatCourse` inside par. Lines with such a `when` are never said by the
show folk when a dog talks to them.

## The Nursery first (R38)

A dog without the card entry `nursery.entry` that arrives on any course but
`nursery.course` goes back to the start of the showground, with a `sent_back`
line from the steward's set (`arrivals.ts`).

## Bandanas (R42)

`bandanas.ts` sets each dog's sprite: the first free colour of its team when it
joins, kept until it leaves, and the first colour without a team. It sets the
sprite again on every arrival, because the engine saves it.

## Commentary (R40)

The commentator speaks to the dogs on a course copy, as system lines, at most
one every `everyMs`. When several events wait, the most important wins and
the others are dropped. `commentary.ts` has the order and fills in the lines,
and `booth.ts` listens to `flock` and `trial`. The score comes once the end
of the run has been told, `resultMs` after it at the earliest.

Which line is said comes from random numbers of its own, seeded by the
course, so it never changes what the flock does. A line isn't said twice
running. A course can have a set of its own: each of its lines has a `cue`, the kind of event it is
for, and is picked as if it stood in that event's set (geese on Beck Side, goats on Crag End).

## Config

| Field | Default | Meaning |
|-------|---------|---------|
| `bandanas` | none | Dog sprites in the order a team gets them (R42). The first is for a dog without a team. |
| `boardSize` | 10 | Scores on a Today board. |
| `calendar.dayMs` | 86,400,000 | A show day, in running time. |
| `calendar.days` | 7 | Show days in a season. |
| `points` | 1, 2, 3 and 5, 3, 1 and 5 | Show points for a `white`, `blue` or `red` rosette, for the `places` on a Today board, and for a `fullCard`. |
| `cup.step`, `cup.least`, `cup.most` | 2, 90, 110 | How far Scarsdale's scores move with a season, and between what, in percent of those they started with. |
| `cup.kept` | 10 | Results of past seasons in the record. |
| `shield.first` | none | The line the Shield began with. |
| `shield.places`, `shield.kept` | 3, 10 | Handlers engraved for a season, and seasons kept. |
| `crier` | none | Who speaks as days and seasons turn, from which `lines`, how often, the `cast` of a season's end and the `hatCourse`. |
| `calendar.saveMs` | 1,000 | How often the time of day is noted for the next save, which comes every 10 seconds. |
| `nursery` | | The first `course`, the card `entry` that opens the others, and the `name` and `lines` of who sends a dog back (R38). |
| `commentary.name` | | Who speaks. |
| `commentary.everyMs` | 6000 | From one line to the next, at least. |
| `commentary.resultMs` | 3000 | From the end of a run to the score, at least. |
| `commentary.sets` | | The `lines` for each kind of event. |
| `commentary.courses` | none | By course, more `lines` that are said only there. |

Without `commentary` there is none.

## Content: `content/lines/<name>.json`

`{ "lines": [{ "text": "..." }] }`: what one of the show folk says, or
the lines the commentator picks from. One of the show folk says the first
line of the set that the dog has not heard since it logged in and that fits;
after the last they start again. A line fits when its `if` holds: `has` or
`lacks` a card entry, `met` (`bolt`, `crouch` or `bark` on a course),
`lastCourse`, `beat` (the best on that course is over Scarsdale's score),
`beaten` (on how many courses its team has done so), `ahead`, `lastDay`, `cup`
(who holds it), `engraved` and `hat`.
It can name `{dog}`, `{course}`, `{theirs}` and `{best}` (the last course,
Scarsdale's score there and the dog's best), `{leaders}`, `{leading}` and
`{field}` (the best score on any Today board). Of the season it can name `{day}`,
`{days}`, `{left}`, `{hours}`, `{season}`, `{home}` and `{scarsdale}` (the two
totals), `{gap}`, `{newest}` (the last names on the Shield) and `{points}` (the
dog's own). A line that names something
nobody knows yet is not said. `talk.ts` has these rules. The first line of
the steward's set that fits is said to every new character as it arrives.

 A line of commentary can have `when`
(such as `red`), and can name facts: `{dog}`, `{total}`, `{penned}`, `{time}`,
`{gate}`, `{score}`. A capital, `{Dog}`, starts a sentence. `FACTS` in
`commentary.ts` says which set knows which.

## Placed entities

- `herdwise:show_folk` `{ name, sprite, animation, lines }`
- `herdwise:valley_cup` `{ name, sprite }`: shown while the home valley holds the Cup. Its tile should block.

## Intents

- `show:talk` `{ entity }`: refused with `not_folk` or `too_far`.

## API (`ctx.use('show')`)

- `config`
- `folk(instance)`: the show folk on a map copy.
- `standings()`: everyone with show points this season, the most first.
- `shield()`: the seasons on the Shield, the oldest first.
- `scarsdale(course)`, `cup()`: Scarsdale's score as it stands, and the Cup with both totals so far.
- `today()`: the season, the show day and how many days are past.
