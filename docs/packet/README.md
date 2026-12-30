# Herdwise: development packet

A complete plan for building **Herdwise** with the Flagstone engine.
It was made in the Game Studio project, round 2026-12-v1.2.2-r8, and
targets Flagstone **v1.3.0** or later. (It was written on v1.2.2 and
brought up to v1.3.0 on 2026-12-25.)

This folder is kept as it came. Game Studio sent ten changes on 2026-12-27;
they are in `docs/`, which wins where the two differ.

> You and your friends are sheepdogs, and together you must move one
> skittish flock across a hillside course and into the pen before the
> clock runs out.

## How to use this packet

1. Create a GitHub repository for the game (private if it will hold paid
   art) and a new Claude Code project with that repository attached. Use
   an environment whose network allows `registry.npmjs.org`. The project
   needs the Flagstone plugin. No paid art is planned (see
   `art-and-audio.md`).
2. Drag this packet into the project: the `herdwise.zip`, or the single
   file `herdwise-packet.md` if zips are awkward. Both hold the same thing.
3. Send the first message: **"Start from KICKOFF.md in the packet."** It
   runs the plugin's new-game skill, which sets the game up and has the
   text for the project's instructions. This packet carries none.

## What's inside

| File | What it is | Where it ends up in the game repo |
|------|------------|-----------------------------------|
| `README.md` | This page | `docs/packet/README.md` |
| `KICKOFF.md` | Runs the new-game skill, and says what is special to this game | `docs/packet/KICKOFF.md` |
| `design.md` | What the game is: pitch, rules, systems, maps, modules | `docs/design.md` (replaces the scaffold's) |
| `story.md` | World, characters, plot, quests, dialogue beats | `docs/story.md` |
| `content.md` | Every map, NPC, item, skill, quest and shop, with ids | `docs/content.md` |
| `milestones.md` | Milestones from first playable to launch | `docs/milestones.md` |
| `backlog.md` | Issues to open, grouped by milestone | GitHub issues |
| `art-and-audio.md` | Style guide and asset list with licensing | `docs/art-and-audio.md` |
| `engine-notes.md` | Engine version, modules, config, gaps | `docs/engine-notes.md` |

## At a glance

- **Genre and tone:** co-operative skill game; sporty, good-humoured,
  told in the voice of a village-show commentator
- **Players per world:** 10 to 60 on one server, in teams of 1 to 5 dogs
  per trial, many trials at once
- **Modules:** parties, instances, chat, audio, particles (5 engine
  modules, no `kit-rpg`), plus three game-local modules: `flock`, `trial`
  and `show`
- **Milestones:** 7, from first playable to launch, with 70 backlog issues
- **Scope:** small

## Things to know before starting

- **The flock rules are the whole game.** `design.md` numbers every rule
  (R1 to R42) and gives each number a tuning range. Every backlog issue
  names the rules it tests. Change a number in `design.md` and in the
  flock content in the same pull request.
- **The scaffold is a full RPG starter.** Milestone 1 begins by taking
  the kit out: this game has no stats, combat, inventory, quests or
  dialogue. What `story.md` calls quests are show classes and feats kept
  by the game's own `show` module.
- **Nothing a player earns makes a run easier.** Rosettes, show points
  and the Shield are records. Keep it that way.
- **Animals are the game's own entities**, not `npc` module NPCs, because
  the npc module cannot steer an NPC (flagstone-engine#13). Everything moves
  at one speed (flagstone-engine#24); animals differ by how often they rest
  between steps.
