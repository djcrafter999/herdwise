# show

Everything between runs (docs/design.md, "The show"). So far only the show
folk: they stand still, block their tile and answer a click. The boards, show
days and commentary come later.

A dog on a neighbouring tile hears one line per click, in the set's order,
and the first again after the last. The line is a system line in the chat
that only that player sees.

## Content: `content/lines/<name>.json`

`{ "lines": [{ "text": "..." }] }`: what one of the show folk says.

## Placed entities

- `herdwise:show_folk` `{ name, sprite, lines }`

## Intents

- `show:talk` `{ entity }`: refused with `not_folk` or `too_far`.

## API (`ctx.use('show')`)

- `config`
- `folk(instance)`: the show folk on a map copy.
