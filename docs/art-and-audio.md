# Herdwise: art and audio

The engine takes art as PNG sheets, imported with `npx flagstone art
inspect`, `tileset` and `sprite`. Packs as bought go in `art-source/`
(git-ignored); every source and licence is listed in `CREDITS.md`; a
repository with paid art stays private. The scaffold's placeholder art
carries milestones M1 to M5, so nothing waits on art until M6.

## Style

- **Look:** a bright early-autumn afternoon on a northern hill farm.
  Greens going to gold, grey drystone, rust-brown bracken, a slate-blue
  tarn and beck, cream canvas and red-white bunting on the showground.
  Soft, slightly storybook pixel art with clear outlines. The mood is a
  village show seen from the grandstand: tidy, sunny, a little windy.
- **Tile size and scale:** 32 x 32. Animals and dogs each fill most of
  one tile so that the flock's shape reads as a solid mass.
- **Character style:** dogs are black-and-white collies with a coloured
  bandana large enough to read at a glance. Sheep are round, off-white,
  dark-faced. Geese are white and upright, ducks small and brown, goats
  shaggy grey with horns, and Old Clegg is half as big again as a sheep
  within his tile, with curled horns. Show folk are four-fifths-height
  figures in tweed, aprons and hats, standing still.
- **UI feel:** a painted show board: cream panels, dark green borders,
  serif numerals, rosette colours (white, blue, red) used only for
  rosettes. The run card is small and stays out of the middle of the
  screen.

Reading the flock matters more than beauty. Three things must be
visible without the interface: which way an animal faces, whether it is
grazing, walking or alarmed (head down, head up, ears back and a dust
puff), and where pressure ends (the ring).

## Sourcing plan

1. **First choice: original art** drawn with the Flagstone plugin's
   pixel-art skill, which needs no licence and no approval. The whole
   asset list is small enough for this: one tileset, twelve sprite sheets
   and seven particle types.
2. **Free packs** only where original art falls short, and only with
   the owner's yes on a decision card in the project chat, because the
   project instructions count any third-party art or sound as needing it. Acceptable licences:
   CC0, or CC-BY with the credit in `CREDITS.md`. Not acceptable:
   share-alike, non-commercial, or "free for personal use".
3. **Paid packs** are not planned, so the packet does not need a private
   repository. If the owner ever approves one, the repository goes private
   before any of its art is added, and the pack stays in `art-source/`.
4. **Sound** is synthesized with the plugin's sound skill: barks,
   bleats, honks, bell, horn, crowd and three short pieces of music. No
   recorded animal sounds, which would be third-party.

A moving entity is always drawn with its `walk` animation (read in the
engine's source at v1.3.0). The alarmed, snort and charge poses in the
list below therefore show only while an animal stands between steps. To
show alarm on the move, put the alarmed walk on a second sheet and let
the `flock` module switch the animal's sprite. Decide this in the M6
issue "Agree the art sources", before anything is drawn.

Placeholder art is swapped out in M6. Until then: the scaffold's
character sprite was every dog until M3, which drew a simple collie in
five colours (`art-scripts/dogs.mjs`). Its rat sprite is every animal
(tinted copies per species as separate sheets). Its lettered grass, wall and water tiles stood in for the fell until
`art-scripts/ground.mjs` drew over them, in the same order.

## Asset list

| Asset | Kind (tileset / sprite / icon / effect) | Frames or tiles | Used by | Milestone | Placeholder ok until |
|-------|-----------------------------------------|-----------------|---------|-----------|----------------------|
| `herdwise:fell` | tileset | About 96 tiles: grass x3, road, showground turf, wall pieces x12, gate posts x4, pen gate open and closed, beck x6, bridge x4, ford x2, pond x6, bog x3, bracken x3, crag x6, fences x8, tents x12, boards x4, grandstand x8, bunting x4, tarn x6 | every map | M6 | M6 |
| `herdwise:dog_red`, `herdwise:dog_blue`, `herdwise:dog_green`, `herdwise:dog_yellow`, `herdwise:dog_white` | sprite | Each: walk 4 directions x 4 frames, crouch 4 directions x 1, bark 4 directions x 2. The green bandana has white spots, because it looks like the red one to some players | players | M6 | M6 (drawn placeholders since M3) |
| `herdwise:sheep_sprite` | sprite | Graze 2, walk 4 directions x 4, alarmed 4 directions x 2 | `herdwise:sheep` | M6 | M6 (drawn placeholders since M3) |
| `herdwise:marked_sheep_sprite` | sprite | As sheep, with a red mark that shows from every side, also from the front | `herdwise:marked_sheep` | M6 | M6 |
| `herdwise:goose_sprite` | sprite | Stand 2, walk 4 x 4, alarmed (wings out) 4 x 2 | `herdwise:goose` | M6 | M6 |
| `herdwise:duck_sprite` | sprite | Stand 2, walk 4 x 4, alarmed 4 x 2 | `herdwise:duck` | M6 | M6 (drawn placeholders since M3) |
| `herdwise:goat_sprite` | sprite | Stand 2, walk 4 x 4, dug in 4 x 1, alarmed 4 x 2 | `herdwise:goat` | M6 | M6 |
| `herdwise:ram_sprite` | sprite | Stand 2, walk 4 x 4, snort 4 x 2, charge 4 x 2 | `herdwise:ram` | M6 | M6 |
| `herdwise:folk` | sprite | 9 figures x 2 idle frames | the nine show folk | M6 | M6 (drawn placeholders since M3) |
| Rosettes | icon | 3 (white, blue, red), 16 x 16 and 32 x 32 | card, boards, results | M6 | M6 (coloured squares) |
| The Shield and the Cup | icon | 2, 64 x 64, plus a 1-tile Cup for the showground | board panel, showground | M6 | M6 |
| Pressure ring, whistle marker, alarm sign, bark cooldown arc | sprite | `herdwise:rings` and `herdwise:marks`, drawn by `art-scripts/marks.mjs` and placed by the client effect layer. Sprites or soft circles only: lines and plain shapes are slow on weak computers | `flock` client | M1 to M3 | final from the start |
| `herdwise:dust`, `herdwise:bark_ring`, `herdwise:pen_flourish` | effect | Particle definitions, soft round sprite | `flock`, `trial` | M2 | tuned M6 |
| `herdwise:whistle_mark` | effect | Particle definition | `flock` | M3 | tuned M6 |
| `herdwise:splash`, `herdwise:feathers` | effect | Particle definitions; feather sprite 2 frames | `flock` | M4 | tuned M6 |
| `herdwise:rosette_burst` | effect | Particle definition in three colours | `trial` | M6 | - |

## Lighting, particles and weather

Lighting and weather are off: the show is always a bright afternoon,
and nothing in play depends on light. Particles are on.

- Particles draw under nothing that matters here, since there is no
  darkness (flagstone-engine#35 does not affect this game).
- Keep the count low: dust is at most 4 particles a second per running
  animal, so a 20-sheep bolt stays under 200 at once against the
  module's 2,000 limit.
- `herdwise:bark_ring` should reach exactly 6 tiles, so that the effect
  teaches the bark's radius.

## Audio

Positional sounds matter in this game: a bleat off-screen tells a dog
where a stray went. Keep ranges generous (16 tiles for alarm sounds) and
stay under the audio module's 16 voices by limiting bleats to 3 a second
per flock.

| Sound / music | Use | Map or event | Milestone |
|---------------|-----|--------------|-----------|
| `herdwise:snd_bark` | A dog barks | bark, at the dog | M2 |
| `herdwise:snd_whistle` | Whistle mark | at the marked tile, to the team | M3 |
| `herdwise:snd_bleat_calm` | Now and then from a walking flock | courses with sheep | M6 |
| `herdwise:snd_bleat_alarm` | A sheep starts to bolt | at the sheep | M2 |
| `herdwise:snd_honk` | Geese and ducks alarmed | at the bird | M4 |
| `herdwise:snd_goat` | A goat digs in | at the goat | M4 |
| `herdwise:snd_ram_snort` | One second before a charge | at Clegg | M4 |
| `herdwise:snd_thump` | A dog bowled over | at the dog | M4 |
| `herdwise:snd_hooves` | Loop under 3 or more running animals | at the group's centre | M6 |
| `herdwise:snd_splash` | Ford and pond steps | at the tile | M4 |
| `herdwise:snd_gate_clack` | The last of a group through a gate | at the gate | M2 |
| `herdwise:snd_pen_close` | Pen closed | at the pen post | M2 |
| `herdwise:snd_bell` | Start bell; one minute left | to the team | M2 |
| `herdwise:snd_horn` | Time up | to the team | M2 |
| `herdwise:snd_crowd_murmur` | Ambient loop | all maps | M6 |
| `herdwise:snd_crowd_rise` | Half the animals within 6 tiles of the pen | to the team | M6 |
| `herdwise:snd_crowd_cheer` | Blue or red rosette | to the team | M6 |
| `herdwise:snd_crowd_groan` | Stray, lost animal, wrong pen | to the team | M6 |
| `herdwise:mus_showground` | Brass band march, about 90 s loop | `herdwise:showground` | M6 |
| `herdwise:mus_course` | Quiet fiddle and tin whistle, about 120 s loop, low in the mix | all seven courses | M6 |
| `herdwise:mus_results` | 4 s brass sting | results panel | M6 |
