# flock

The animals of a course. They walk away from the dogs they can see, keep
near their flockmates and pick their steps by the sum of it all, faster the
more alarmed they are (docs/design.md, R2 to R13 and R20 to
R23).

Animals think on a beat of 4 ticks, in entity ID order, with random numbers
of their course copy's own. Distances are straight lines between tiles, so a
flight distance is a circle round the dog. `think.ts` holds the arithmetic.

Where the design leaves a case open, this is what the module does:

- Momentum lapses when an animal stays. Otherwise a sheep that ran off
  would keep a pull away from the flock and never come back.
- An animal never steps against its total. When the way is taken, a pressed
  animal slips sideways, and one that no dog presses waits.
- R6 holds for a bolting animal too: with no dog near nothing drives it on, so
  it stands where it is until its alarm has fallen under the bolt threshold.
  Then it walks back to the flock.
- An animal that is pushed off its path to a flock it can't see makes for
  the nearest tile of that path.

## Room at the arrival gate

On a map with a paddock, the showground, dogs walk through one another
(`passing.ts`), so a crowd that stands still can't shut in a dog that arrives.
An arriving dog still gets a tile of its own. In and right beside the paddock,
and on every course, dogs block one another and the animals as always.

## Species with habits of their own

A species' `traits` say what it does that sheep don't (R23, R24):

- `files` (geese): while a dog presses any goose, all that are within cohesion
  range of one another walk in one file. The first one goes on the way it went,
  or was pushed, and slips sideways along a wall. Each of the others makes for the tile that
  the one ahead of it came from. The one ahead is the nearest that nobody
  follows yet, so a bunch of geese unwinds like a thread from a ball. The first
  one stays first until more geese are ahead of it than behind, or until it has found no
  way on for more than 8 beats: then the one with room to walk that is farthest from the dogs leads.
  With no dog near,
  geese keep together as sheep do.
- `panics` (geese): one that a dog has made bolt adds `panicAlarm` a beat to each
  within `panicRadius`, until they bolt too. Those don't pass it on unless a dog drives
  them as well. Otherwise a bunch of geese would keep itself at full alarm for good. One that
  only caught the panic bolts along in its file, as it has no dog to run from.
- `swims` (geese and ducks): the nearest pond tile in sight within `pondRange`
  draws it with `pondWeight`. On a pond tile it takes no notice of a single
  standing dog, doesn't walk in file and isn't drawn to other water.

- `digs` (goats): one that the same lone standing dog has pressed for `digInAfterMs` without a break is
  `dug_in` for `digInMs`: it stands, and that dog neither moves nor alarms it. A bark, or any other
  standing dog within its flight distance, ends it at once (R24). `flock:dugIn` tells of each time.
- `climbs` (goats): from an alarm of 30 on, also while it bolts, the nearest crag tile in sight within
  `cragRange` draws it with `cragWeight`. On crag it isn't drawn to other crag (R24).
- `pairs` (the ram): it takes no notice of any dog unless two or more standing ones that it can see are within its
  flight distance (R25).
- `leads` (the ram): the others of its herd that can see it within `leadRange` are drawn to it with `leadWeight`
  on top of their cohesion, until they are within their comfort radius. One that bolts isn't (R25).
- `charges` (the ram): a standing dog within `crowdTiles` in front of it, less than 90 degrees off the way it
  faces, crowds it. After a second it is `snorting` and stands (`flock:snorted`), and after `chargeAfterMs` it is
  `charging` (`flock:charged`): a step on every beat, straight for that dog, `chargeTiles` at most. A bark of a standing dog
  within `provokeTiles` sets it off at once, and otherwise it doesn't mind barks. If it gets next to the dog, the dog is bowled over for `bowledOverMs`
  (`flock:bowledOver`): it can't walk, bark or crouch, and no animal minds it. It may still whistle. A dog that lies down or gets out of sight in time
  is left alone (R25).
- `marked` (marked sheep): nothing here. `trial` reads it: pen A is for them (R26).

A species with a `herd` flocks with that species as if it were one of them.

## Alarm and gaits

Each animal has an alarm from 0 to 100 that dogs near it raise (R7). It rests
two beats after a step while it walks, one while it trots and none while it
bolts (R8). A change of gait counts at once, also in the middle of a rest.
Alarm falls faster on ground that another module names with `settleOn`:
`trial` names the pen (R16).

A bolting animal forgets the flock, and on one beat in four, drawn at random,
it takes its second-best step (R9). Players know it by its gait, `bolt`: that
is the status `herdwise:bolting` of docs/content.md.

## Ground

The module reads tile tags, on any layer:

- `bog`: walking and trotting animals treat it as blocked. A bolting one may run
  in; it is `bogged` for 8 seconds, once for each time it steps into a bog tile,
  and has an alarm of 20 when it is let go (R20). Give the tile a move cost of 3.
- `bracken`: a calm animal that stands on one bracken tile for 3 seconds has
  `gone_to_ground`. It ignores the flock and every dog that is more than 2 tiles
  away, so those don't alarm it either. A standing dog within 2 tiles or a bark
  flushes it (R21). An animal that keeps walking through bracken stays up.
- `beck` tiles block movement and not sight. `ford` and `pond` tiles have a move
  cost of 2 (R22), and every step onto one makes a splash. `pond` draws geese.

## Dog commands

- **Bark** (`flock:bark`, Space): every animal within 6 tiles that the dog can
  see gains its species' bark alarm, and for 5 beats it is pushed straight away
  from the spot where the dog barked (R10). A dog barks once every 8 seconds
  (R11).

- **Crouch** (`flock:crouch`, C): a crouched dog presses at 1 tile only and
  alarms nobody. Animals within 5 tiles that it can see stand still, and their
  alarm falls twice as fast, as long as no standing dog presses them (R12).
  Holding stops a bolt too. C again stands the dog up, and so does any move
  order. A bare `core:step` or `core:moveTo` is refused with `crouched` as it
  does; the client sends the stand-up first on a click, so one click is enough.
  For 400 ms after standing up the dog still doesn't press, and it no longer
  holds (R13).

A command is refused with `no_flock` on a map without animals. Animals that are
held until the clock starts hear no bark, so that every team meets the same
flock (R31).

## Animals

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
| `seed` | 1 | Seed of the draw. The show day is added to it, once `show` has named it with `drawBy` (R31). |
| `stockBudget` | 600 | Most animals in the whole world (R37). |
| `stepMs` | 200 | Time an animal takes to walk one tile (R1). |
| `walkRestBeats` | 2 | Beats of rest after a walking step (R8). |
| `trotRestBeats` | 1 | Beats of rest after a trotting step (R8). |
| `trotThreshold` | 30 | An animal trots from this alarm on (R8). |
| `settleFactor` | 2 | How many times faster alarm falls in a pen (R16) or held (R12). |
| `boltWobble` | 4 | A bolting animal goes astray on one beat in this many (R9). |
| `barkRadius`, `barkPush`, `barkBeats`, `barkCooldownMs` | 6, 10, 5, 8000 | The bark: reach, weight and length of its push, and the time between two (R10, R11). |
| `holdRadius`, `standUpMs` | 5, 400 | The crouch: how near it holds, and how long pressure takes to return (R12, R13). |
| `bleatGapMs` | 340 | Between two alarmed bleats of one flock, at least. |
| `whistleRange`, `whistleCooldownMs`, `whistleMs` | 12, 2000, 4000 | How far off a mark may be (tiles), the time between two, and how long one is seen (R14). |
| `dust` | | Particles under an animal that trots or bolts. None without it. |
| `strayDistance`, `strayMs`, `strayReturn` | 10, 5000, 4 | Strays (R18), counted by `trial`. |
| `bogMs`, `brackenMs` | 8000, 3000 | Bog and bracken (R20, R21). |
| `boggedAlarm` | 20 | Alarm of an animal that a bog lets go (R20). |
| `flushRadius` | 2 | A dog this near flushes an animal gone to ground (tiles, R21). |
| `panicRadius`, `panicAlarm` | 2, 5 | How far a goose's panic goes, and the alarm it adds on a beat (R23). |
| `pondRange`, `pondWeight` | 4, 2 | How near water draws a goose, and how strongly (R23). |
| `splashGapMs` | 250 | Between two splashes that are heard on one course, at least. |
| `digInAfterMs`, `digInMs` | 3000, 4000 | Goats (R24). |
| `chargeAfterMs`, `chargeTiles`, `bowledOverMs` | 2000, 4, 3000 | The ram: the time a dog may crowd him, how far he charges, and how long a dog lies (R25). |
| `crowdTiles`, `provokeTiles`, `snortMs` | 2, 3, 1000 | How near a dog crowds him, how near a bark provokes him, and how long he snorts first (R25). |
| `leadRange`, `leadWeight` | 8, 3 | How far he draws sheep, and how strongly (R25). |
| `momentumWeight` | 1 | Pull in the direction of the last step (R6). |
| `stayThreshold` | 1.5 | An animal whose total is under this stays (R6). |
| `pathEveryBeats` | 5 | Beats between path searches of one animal (R5). |
| `pathBudget` | 400 | Most tiles one path search looks at (R5). |

`numbers.test.ts` compares
every number with the tables in docs/design.md.

## Content: `content/stock/<name>.json`

One species: its name (shown over the animal only with `nameplate`), its sprite, the numbers in docs/design.md, "The
flock", and its `traits`. So far `herdwise:sheep`, `herdwise:duck` and `herdwise:goose`.

## Placed entities

- `herdwise:release_point` `{ stock, count, radius }`: `count` animals
  appear on free tiles within `radius` tiles of it.
- `herdwise:paddock` `{ width, height, stock, count }`: animals that live on
  the shared copy of a map from the start, and never leave this area. On such
  a map dog commands work only inside it, and are refused elsewhere with
  `not_here` (R41).

## The stock budget (R37)

Each copy of a course asks for its whole flock when it is made. While that
would take the world past `stockBudget` it waits, and copies get their
animals in the order they asked. When its last dog leaves, a copy's animals
go at once, `flock:emptied` tells the other modules, and it asks again when a
dog comes back. The admin command `flock:stock` says how many animals are out
and how many copies wait.

## Components

- `flock:animal` `{ stock, gait, status }`: marks an animal; `gait` is `walk`,
  `trot` or `bolt`, and `status` is `held`,
  `bogged`, `gone_to_ground` or null. Seen by players, not saved. Alarm itself stays on the server.

- `flock:tools` `{ barkedMs, barkReadyMs }`: when this dog barked, and when it
  can again, in server time. Only its own player gets it.

- `flock:crouch` `{ down, upTick }`: whether this dog is crouched, and once it
  is up, from when it counts as standing. Others see its `crouch` animation.

## Intents and events

- `flock:crouch` `{ down? }`: crouches or stands up; without `down`, the other
  of the two. Refused with `no_flock` or `not_here`.
- `flock:bark` `{}`: refused with `cooldown`, `no_flock` or `not_here`.
- `flock:whistle` `{ x, y }`: marks a tile for the team (R14). Refused with
  `too_far`, `cooldown`, `no_flock` or `not_here`. The game keeps no mark:
  `flock:whistled` `{ entity, tile, ms }` goes to the dog and its team on the
  same copy, and their browsers show the mark for `ms`.
- `flock:stirred` `{ entity }`, to other modules only: a standing animal has
  begun to walk because a dog or a bark drives it.
- `flock:stuck` `{ entity, status }`, to other modules only: it is `bogged`
  or `gone_to_ground`.
- `flock:stocked` and `flock:emptied` `{}`, to other modules only: a copy's
  animals have appeared, or are gone with its last dog.
- `flock:bleated` `{ entity, stock }`: an animal starts to bolt; at most one
  every `bleatGapMs` for each flock. Sent to everyone on its copy of the map.
- `flock:bolted` `{ entity, stock }`: the same, for every animal that starts to bolt.
- `flock:splashed` `{ entity, water, heard }`: a dog or an animal stepped onto a `ford`
  or `pond` tile. `heard` is true at most once every `splashGapMs`. Both go to everyone on the copy.
- `flock:barked` `{ entity, x, y, floor, reached }`: a dog barked; sent to
  everyone on the copy. `reached` counts the animals that heard it.

## API (`ctx.use('flock')`)

- `config`
- `animals(instance)`: the animals on a course copy, in entity ID order.
- `isStocked(instance)`: whether a copy has its animals.
- `alarm(instance, animal)`, `setAlarm(instance, animal, alarm)`
- `settleOn(isSettling)`: names ground where alarm falls faster.
- `drawBy(day)`: names the show day, which joins the seed of every flock drawn from then on (R31).
- `spawn(instance, stock, at)`: puts one animal on a tile; null if the tile
  is not free.
- `remove(instance, animal)`: takes one animal off a course copy.
- `clear(instance)`: takes every animal off a course copy.
- `reset(instance)`: draws the flock again, on the same tiles as the first
  time.
- `hold(instance, held)`: holds a flock still, or lets it go. `trial` holds it
  until the clock starts, so a team that waits meets the same flock as one
  that doesn't.

## Pressure ring and bark arc

Each dog on a course has the component `flock:reach`, the flight distance of
the course's species. On a map with a paddock it is 0 outside of that. Its own player sees a faint ring there. While
the dog is crouched the ring is blue and broken, and shows how far it holds. After a bark an
arc round the dog closes until it can bark again. It runs on the browser's
server clock, so it can be ahead after a server stall (docs/engine-notes.md,
issue #82); the server decides.
