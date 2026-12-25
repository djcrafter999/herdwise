# trial

A team's run on a course: the handlers' ring, the start post, the clock,
gates and the pen (docs/design.md, R15 to R17 and R30). Strays, and the
score come later.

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
| `bellMs` | 3000 | From the bell to the start of the clock (R30). |
| `postSprite` | | Sprite of the posts, with the animations `start` and `pen`. |

## Content: `content/courses/<name>.json`

One course, with the same ID as its map: its name, clock, par, rosette marks
and Scarsdale's first score. Its stock is on the map's release point
(`flock`). Only the clock is read so far.

## Placed entities

- `herdwise:handlers_ring` `{ width, height, mouth, fence }`: placed on the
  ring's top left tile. `mouth` lists the opening's tiles, and `fence` is the
  tile that shuts them. Draw the mouth open on the map, so that
  `flagstone map check` can reach the course.
- `herdwise:start_post`, `herdwise:pen_post`: a dog uses them from a
  neighbouring tile. They block their own tile.
- `herdwise:gate` `{ number, width, height, direction }`: the gap's tiles,
  from the top left one, and the way through.
- `herdwise:pen` `{ width, height, mouth, fence }`: the pen's tiles, from the
  top left one. The mouth lies outside them.

## Intents

- `trial:use` `{}`: uses the post beside the dog. Refused with `no_post`; at
  the start post with `not_leader`, `not_in_ring` or `running`; at the pen
  post with `not_running` or `pen_empty`.

## Events

Sent to everyone on the copy, and to other modules:

- `trial:bell` `{ course }`
- `trial:started` `{ course, endTick }`
- `trial:gatePassed` `{ entity, gate, points }`
- `trial:ended` `{ course, reason, secondsLeft, penned, total, gatePoints }`:
  `reason` is `time` or `pen`. `secondsLeft` is what the time bonus counts, so 0 when the clock ran out.
- `trial:reset` `{ course }`: the course is back as it began.

## Run card

Each dog on a course has the component `trial:card`, which only its own
player gets: clock, penned of total, next gate and gate points, and after the
run how it ended. The next gate is the first one that an animal outside the
pen still has to pass. `card.ts` turns it into words.

## API (`ctx.use('trial')`)

- `config`
- `run(instance)`: the run on a course copy (`phase`, `until`, `gatePoints`,
  `calm`, `total`, `result`), or undefined on any other map.
- `penned(instance)`: the animals inside the pen now.

## Tests and captures

`field.ts` has the helpers that scenario tests use to reach the field and
start a run. `drive.ts` is the brain of two bot dogs that pen a flock by
standing and walking only, and `nursery.ts` sets it up for the Nursery Field.
`run.test.ts` and `captures/nursery.ts` use them. None of these three are
part of the game.
