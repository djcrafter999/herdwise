# show

Everything between runs (docs/design.md, "The show"), and the commentary on
them. So far the show folk, who stand still, block their tile and answer a
click, and the commentator. The boards and show days come later.

A dog on a neighbouring tile hears one line per click, in the set's order,
and the first again after the last. The line is a system line in the chat
that only that player sees.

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
