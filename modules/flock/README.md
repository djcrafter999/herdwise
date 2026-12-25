# flock

The animals of a course. They walk away from the dogs they can see, keep
near their flockmates and pick their steps by the sum of it all
(docs/design.md, R2 to R6). Alarm and the faster gaits (R7 to R9) come next.

Animals think on a beat of 4 ticks, in entity ID order, with random numbers
of their course copy's own. Distances are straight lines between tiles, so a
flight distance is a circle round the dog. `think.ts` holds the arithmetic.

Where the design leaves a case open, this is what the module does:

- Momentum lapses when an animal stays. Otherwise a sheep that ran off
  would keep a pull away from the flock and never come back.
- An animal never steps against its total. When the way is taken, a pressed
  animal slips sideways, and one that no dog presses waits.
- An animal that is pushed off its path to a flock it can't see makes for
  the nearest tile of that path.

Every new copy of a course map gets its animals from the map's release
points. They start on the same tiles in every copy, because the draw is
seeded by the map and the config's `seed`. The shared copy that the engine
makes of each map at boot gets none. Animals block their tile and are never
saved.

```ts
import { flock } from '#flock';

modules: [[flock, {}]]
```

## Config

| Field | Default | Meaning |
|-------|---------|---------|
| `seed` | 1 | Seed of the draw. Fixed for now; the show day joins it later (R31). |
| `stepMs` | 200 | Time an animal takes to walk one tile (R1). |
| `walkRestBeats` | 2 | Beats of rest after a walking step (R8). |
| `momentumWeight` | 1 | Pull in the direction of the last step (R6). |
| `stayThreshold` | 1.5 | An animal whose total is under this stays (R6). |
| `pathEveryBeats` | 5 | Beats between path searches of one animal (R5). |
| `pathBudget` | 400 | Most tiles one path search looks at (R5). |

## Content: `content/stock/<name>.json`

One species: its name, its sprite and the numbers in docs/design.md, "The
flock". `herdwise:sheep` is the first.

## Placed entities

- `herdwise:release_point` `{ stock, count, radius }`: `count` animals
  appear on free tiles within `radius` tiles of it.

## Components

- `flock:animal` `{ stock }`: marks an animal. Seen by players, not saved.

## API (`ctx.use('flock')`)

- `config`
- `animals(instance)`: the animals on a course copy, in entity ID order.
- `spawn(instance, stock, at)`: puts one animal on a tile; null if the tile
  is not free.
- `clear(instance)`: takes every animal off a course copy.
- `reset(instance)`: draws the flock again, on the same tiles as the first
  time.
- `hold(instance, held)`: holds a flock still, or lets it go. `trial` holds it
  until the clock starts, so a team that waits meets the same flock as one
  that doesn't.

## Pressure ring

Each dog on a course has the component `flock:reach`, the flight distance of
the course's species. Its own player sees a faint ring there.
