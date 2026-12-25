# Kickoff: start Herdwise from this packet

**Run the plugin's new-game skill** (`flagstone-studio:new-game`) with
this packet. It sets up the repository, the project's instructions, the
backlog and the first pull request. If this session doesn't have the
skill, stop and ask Jacob to add the flagstone-studio plugin.

## What the skill needs from this packet

| | |
|---|---|
| **Title** | Herdwise |
| **Game id** (for `flagstone new`) | `herdwise`; content ids are `herdwise:<name>` |
| **Written for engine** | v1.3.0 or later (first written on v1.2.2). The skill picks the version to install; don't go below 1.3.0. |
| **Backlog** | Open it: 7 milestones from `milestones.md` and 70 issues from `backlog.md` |

## Check early

Details for each point are in `engine-notes.md`. "Read" means read in the
engine's source at v1.3.0 and not run.

- **The engine version. The game needs v1.3.0 or later.** On v1.2.2 a
  dog on a long walk can stop for good at the first sheep in its way, and
  scenario tests that walk bots can fail for the same reason. Affects M1.
- **Animals steered by the game's own module.** The whole game rests on
  this. Read: an entity with the core movement and blocker components
  reserves its next tile and pays its move cost like a player. The M1
  issues "Scaffold the flock module with sheep that stand still" and "Add
  the beat, pressure and line of sight" prove it. If it fails, stop and
  report it: the plan has no fallback for this.
- **What the flock costs (unconfirmed).** Nobody has measured this
  flock's thinking, so the budget of 600 animals (R37) is a guess. The
  last M1 issue takes a first reading and the M7 load test sets the
  number. If the M1 reading is poor, let held and grazing animals think
  every other beat before building more courses. Affects M1, M4 and M7.
- **Diagonal steps.** If animals slip past dogs through corners in the M1
  playtest, use the fallback under "Open questions" in `design.md`.
  Affects M1.
- **Sounds on a private course.** A sound played at a tile reaches every
  team on that course map, not only the team that made it. Play it at an
  entity, or name the players who should hear it. Affects M2, M3 and M4.
- **A dropped connection.** Read: a dog stays in the world, in its party
  and on its course for 10 seconds after a disconnect. Confirm it in the
  M3 issue "Send dogs who skip the Nursery back". Affects M3.
- **Poses while moving.** Read: the client always draws a moving entity
  with its `walk` animation, so an alarmed pose shows only between steps.
  Settle how a bolting animal looks before drawing the sheets. Affects M6.
