# trial

A team's run on a course: the handlers' ring, the start post, the clock,
gates, the pen, strays and lost animals (docs/design.md, R9, R15 to R19, R27, R28, R30
and R31). The score comes later.

Every copy of a course map holds one run. The ring's mouth is shut from the
start. The leader uses the start post when every dog on the course is in the
ring; a bell rings, and 3 seconds later the clock starts and the ring opens.
A dog without a party leads itself. The flock stands still
until the clock starts, so that every team meets the same one.

An animal scores a gate when it comes in on the right side and goes out on
the other, once, and not after a later gate. Animals in the pen are counted
where they stand, so one that walks out again doesn't count. Any dog beside
the pen post closes the pen once an animal is inside, and that ends the run.
Alarm falls twice as fast in the pen.

The calm starts at 100. Every second that an animal bolts takes 1 from it, down
to 0 (R9). Time adds up over all animals: three that bolt for 4 seconds cost 12.

Once a second the run looks for strays (R18). The flock is the largest group of
animals joined by gaps of 3 tiles or less. An animal more than 10 tiles from its
middle for 5 seconds without a break is a stray. It can count again only after
it has been back within 4 tiles. `strays.ts` holds the arithmetic. The penned
animals can be that largest group too, as R18 has no exception for them.

An animal that steps onto an escape edge is gone (R19): it is lost, and it is
one stray, whether or not it was counted as one on its way out. The run goes on
without it, and it stays in the total.

After a run the leader uses the start post once to put the course back
exactly as it began, with every dog in the ring, and again to start (R31).

```ts
import { trial } from '#trial';

modules: [[trial, { postSprite: 'herdwise:posts' }]]
```

In the client, click a post or press E beside it.

## Config

| Field | Default | Meaning |
|-------|---------|---------|
| `gatePoints` | 5 | Points for an animal through a gate (R15). |
| `penPoints` | 40 | Points for an animal in the pen at the end (R27). |
| `secondPoints` | 2 | Points for a second left on the clock (R27). |
| `bowledCost` | 10 | Calm lost each time the ram bowls a dog over (R25). |
| `strayCost` | 15 | Points taken for a stray (R27). |
| `sounds` | | `{ bell, horn }`: sounds for every dog on the copy. The bell rings at the start and at one minute left, the horn when the time is up. None without it. |
| `bellMs` | 3000 | From the bell to the start of the clock (R30). |
| `groupGap` | 3 | Animals this near each other are one group (tiles, R18). |
| `postSprite` | | Sprite of the posts, with the animations `start` and `pen`. |

## Content: `content/courses/<name>.json`

One course, with the same ID as its map: its name, clock, par, rosette marks
and Scarsdale's first score, and `forTeams` (false on the Nursery Field), which only sets what the run card says to a dog that is alone. Its stock is on the map's release point
(`flock`). Only the clock is read so far.

## Placed entities

- `herdwise:handlers_ring` `{ width, height, mouth, fence }`: placed on the
  ring's top left tile. `mouth` lists the opening's tiles, and `fence` is the
  tile that shuts them. Draw the mouth open on the map, so that
  `flagstone map check` can reach the course.
- `herdwise:start_post`, `herdwise:pen_post` `{ side? }`: a dog uses them from a
  neighbouring tile. They block their own tile.
- `herdwise:gate` `{ number, width, height, direction }`: the gap's tiles,
  from the top left one, and the way through.
- `herdwise:escape_edge` `{ width, height }`: open ground where an animal is
  lost, from the top left tile. Dogs walk on it as on any other.
- `herdwise:pen` `{ width, height, mouth, fence, side? }`: the pen's tiles, from the
  top left one. The mouth lies outside them. A shedding course has two pens and two
  pen posts, with `side` `A` for the animals whose species is `marked` and `B` for the others (R26).

## Intents

- `trial:use` `{}`: uses the post beside the dog. Refused with `no_post`; at
  the start post with `not_leader`, `not_ready`, `not_in_ring` or `running`; at the pen
  post with `not_running`, `pen_empty` or, with another pen still open, `pen_shut`.

## Events

Sent to everyone on the copy, and to other modules:

- `trial:bell` `{ course }`
- `trial:started` `{ course, endTick }`
- `trial:gatePassed` `{ entity, gate, points }`
- `trial:gateCleared` `{ entity, gate }`: no other animal within
  `strayDistance` tiles still has to pass that gate.
- `trial:gateMissed` `{ entity, gate }`: it passed a later gate first (R15).
- `trial:minuteLeft` `{ course }`
- `trial:penClosed` `{ post, pen, side }`: the tile of the pen post and the middle of
  the pen, for the sound and the flourish. The run ends when every pen is shut.
- `trial:strayed` `{ entity, strays }`, `trial:lost` `{ entity, lost }`: each
  with the count so far. A lost animal that wasn't a stray yet sends both.
- `trial:ended` `{ course, reason, secondsLeft, penned, wrong, total, strays, lost,
  gatePoints, penPoints, timePoints, calm, strayPoints, wrongPoints, score, rosette, dogs, class, barks, bowled, dipped }`:
  `reason` is `time` or `pen`. `gatePoints`, `penPoints`, `timePoints`, `calm`,
  `strayPoints` and `wrongPoints` (both 0 or less) add up to `score`, which stops at 0 (R27).
  `rosette` is `white`, `blue`, `red` or null (R28). `score.ts` works them out.
- `trial:reset` `{ course }`: the course is back as it began.

## Two pens

On a shedding course (R26) `penned` counts the animals in their right pen: only those earn pen points,
make up the half that a white rosette takes, and must be all of them before the seconds left count.
`wrong` counts the others that stand in a pen, and each takes `wrongPenCost`. A pen that is shut keeps
what is in it, right or wrong.

## Run card

Each dog on a course has the component `trial:card`, which only its own
player gets: the clock, penned of total (or both pens), the next gate, where that gate and the flock are, strays, calm, the
course's rosette marks, whether a dog is alone on a course for teams, and after the run its result. The next gate is the
first one that an animal outside the pen still has to pass.

The client shows it as the run card at the top of the screen, with a line on what
to do next and which way that is. When the run is
over, the results panel shows every line of the sum, the rosette and the
marks, and the card says how to run again. `card.ts` turns both into words.

## API (`ctx.use('trial')`)

- `config`
- `run(instance)`: the run on a course copy (`course`, `phase`, `until`, `gatePoints`,
  `calm`, `strays`, `lost`, `total`, `result`), or undefined on any other map.
- `penned(instance)`: the animals inside the pen now; with two pens, those in the right one.
- `redraw()`: draws the flock again on every copy where no run has begun, for a new show day (R31).

## Tests and captures

`field.ts` has the helpers that scenario tests use to reach a course and
start a run, and `ascii.ts` makes a small course from a drawing.

`drive.ts` is the brain of a team of bot dogs that pens a flock by standing and
walking only. On every beat it plays a few dozen plans forward by the flock's
rules and follows the best one. `drovers.ts` sets it up for each course, and
`bots.ts` runs it. The run test of each course and
`captures/nursery.ts` use them. The dogs are sensitive: a change to a rule or
to a map can send a run another way, and then the habits in `drovers.ts` want
another look. None of these are part of the game.
