# show

Everything between runs (docs/design.md, "The show"), and the commentary on
them. So far the show folk, who stand still, block their tile and answer a
click, and the commentator. The boards and show days come later.

A dog on a neighbouring tile hears one line per click, in the set's order,
and the first again after the last. The line is a system line in the chat
that only that player sees.

## Kennel cards (R28)

`show:kennel_card` is saved with each character: the best score and the best
rosette of each course and team class, the `card_entries` earned, show points,
the last course run and what the dog has met. `kennel.ts` works out a card
after a run, and `cards.ts` writes it for every dog on the copy when the run
ends, and saves them at once. "Nursery finished" is the entry
`herdwise:class_nursery`. The panel opens with `K`.

`show:grant <player> <card entry>` (admin) puts an entry on a card.

## Content: `content/card_entries/<name>.json`

`{ "name", "description", "kind": "class" | "mark" | "feat", "when": {...} }`.
Everything `when` names must hold for one run: `course`, `class`, `rosette`
(or better), `dogs` and `penned` (or more), `allPenned`, `mostStrays`,
`mostBarks`, `calm` (or more), `withinPar` and `board`.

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
running.

## Config

| Field | Default | Meaning |
|-------|---------|---------|
| `bandanas` | none | Dog sprites in the order a team gets them (R42). The first is for a dog without a team. |
| `commentary.name` | | Who speaks. |
| `commentary.everyMs` | 6000 | From one line to the next, at least. |
| `commentary.resultMs` | 3000 | From the end of a run to the score, at least. |
| `commentary.sets` | | The `lines` for each kind of event. |

Without `commentary` there is none.

## Content: `content/lines/<name>.json`

`{ "lines": [{ "text": "..." }] }`: what one of the show folk says, in order,
or the lines the commentator picks from. A line of commentary can have `when`
(such as `red`), and can name facts: `{dog}`, `{total}`, `{penned}`, `{time}`,
`{gate}`, `{score}`. A capital, `{Dog}`, starts a sentence. `FACTS` in
`commentary.ts` says which set knows which.

## Placed entities

- `herdwise:show_folk` `{ name, sprite, lines }`

## Intents

- `show:talk` `{ entity }`: refused with `not_folk` or `too_far`.

## API (`ctx.use('show')`)

- `config`
- `folk(instance)`: the show folk on a map copy.
