import type { EntityId } from '@flagstone-engine/schema';
import type { ServerContext } from '@flagstone-engine/server';
import { defineSystem, type MapInstance, Name, PlayerControlled } from '@flagstone-engine/sim';
import { Barked, Bleated, Crouch } from '../flock/shared.ts';
import { TEAM_CLASSES } from '../trial/shared.ts';
import type { Boards } from './boards.ts';
import type { Cards } from './cards.ts';
import type { News } from './news.ts';
import type { showModule } from './shared.ts';
import { nextLine, type TalkFacts, together } from './talk.ts';

/** What the show folk say to a dog, chosen by its card and the boards (docs/story.md, "Dialogue beats"). */
export interface Talk {
  /** Says the next line of a set to one dog. False if there is no such set. */
  say(player: EntityId, name: string, set: string): boolean;
}

export function openTalk(ctx: ServerContext<typeof showModule>, boards: Boards, cards: Cards, news: News): Talk {
  const lines = ctx.content('lines');
  const chat = ctx.use('chat');
  const { courses } = ctx.use('trial');
  /** The lines of each set that a player has heard. Forgotten when the player leaves. */
  const heard = new Map<EntityId, Map<string, Set<number>>>();
  ctx.onPlayerLeave((_instance, player) => {
    heard.delete(player);
  });

  const factsFor = (player: EntityId): TalkFacts => {
    const { lastCourse, courses: bests, points } = cards.of(player);
    const run = lastCourse === null ? undefined : courses.get(lastCourse);
    const scores = lastCourse === null ? [] : Object.values(bests[lastCourse] ?? {}).map((best) => best.score);
    const [leader] = boards
      .all()
      .flatMap((course) => TEAM_CLASSES.flatMap((team) => course[team].today.slice(0, 1).map((entry) => ({ entry, field: course.name }))))
      .sort((a, b) => b.entry.score - a.entry.score);
    return {
      ...news(),
      ...(points > 0 && { points }),
      dog: ctx.world.instanceOf(player)?.entities.get(player, Name)?.name ?? 'young dog',
      ...(run !== undefined && lastCourse !== null && { course: run.name, theirs: boards.scarsdale(lastCourse) }),
      ...(scores.length > 0 && { best: Math.max(...scores) }),
      ...(leader !== undefined && { leaders: together(leader.entry.names), leading: leader.entry.score, field: leader.field }),
    };
  };

  const say = (player: EntityId, name: string, id: string): boolean => {
    const set = lines.get(id);
    if (set === undefined) return false;
    const sets = heard.get(player) ?? new Map<string, Set<number>>();
    heard.set(player, sets);
    const already = sets.get(id) ?? new Set<number>();
    sets.set(id, already);
    const text = nextLine(set, cards.of(player), factsFor(player), already);
    if (text !== undefined) chat.system(`${name}: ${text}`, [player]);
    return true;
  };

  // What a dog has met on a course, which Wilf's tips go by.
  const onCourse = (instance: MapInstance): boolean => courses.has(instance.mapId);
  ctx.on(Bleated, (instance) => {
    if (onCourse(instance)) for (const dog of instance.entities.with(PlayerControlled)) cards.meet(dog, 'bolt');
  });
  ctx.on(Barked, (instance, { entity }) => {
    if (onCourse(instance)) cards.meet(entity as EntityId, 'bark');
  });
  ctx.system(
    defineSystem({
      id: 'show:met',
      run(instance) {
        if (!onCourse(instance)) return;
        for (const dog of instance.entities.with(PlayerControlled, Crouch))
          if (instance.entities.get(dog, Crouch)?.down === true) cards.meet(dog, 'crouch');
      },
    }),
  );
  // The steward welcomes a new character without being asked.
  const { nursery } = ctx.config;
  if (nursery !== undefined) cards.onNewcomer((player) => void say(player, nursery.name, nursery.lines));
  return { say };
}
