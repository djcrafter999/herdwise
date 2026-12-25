# trial

A team's run on a course: the handlers' ring, the start post and the clock
(docs/design.md, R17 and R30). Gates and the pen come next.

Every copy of a course map holds one run. The ring's mouth is shut from the
start. The leader uses the start post when every dog on the course is in the
ring; a bell rings, and 3 seconds later the clock starts and the ring opens.
A dog without a party leads itself.

```ts
import { trial } from '#trial';

modules: [[trial, { postSprite: 'herdwise:posts' }]]
```

In the client, click a post or press E beside it.

## Config

| Field | Default | Meaning |
|-------|---------|---------|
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
- `herdwise:start_post`

## Intents

- `trial:use` `{}`: uses the post beside the dog. Refused with `no_post`,
  `not_leader`, `not_in_ring`, `running` or `over`.

## Events

Sent to everyone on the copy, and to other modules:

- `trial:bell` `{ course }`
- `trial:started` `{ course, endTick }`
- `trial:ended` `{ course, reason, secondsLeft }`: `reason` is `time`.
  `secondsLeft` is what the time bonus counts, so 0 when the clock ran out.

## API (`ctx.use('trial')`)

- `config`
- `run(instance)`: the run on a course copy (`phase`, `until`, `result`), or
  undefined on any other map.

`field.ts` has the helpers that scenario tests use to reach the field and
start a run.
