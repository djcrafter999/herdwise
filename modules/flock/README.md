# flock

The animals of a course. They walk away from the dogs they can see
(docs/design.md, R2 to R4). Keeping together and choosing a step in full
(R5, R6) come next, then alarm and the faster gaits (R7 to R9).

Animals think on a beat of 4 ticks, in entity ID order, with random numbers
of their course copy's own. Distances are straight lines between tiles, so a
flight distance is a circle round the dog. `think.ts` holds the arithmetic.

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
