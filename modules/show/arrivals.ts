import type { ServerContext } from '@flagstone-engine/server';
import type { Cards } from './cards.ts';
import type { showModule } from './shared.ts';

/** R38: a dog that has not finished the Nursery and comes to any other course is sent back to the showground, with a word from the steward. */
export function sendBack(ctx: ServerContext<typeof showModule>, cards: Cards): void {
  const { nursery } = ctx.config;
  if (nursery === undefined) return;
  const { courses } = ctx.use('trial');
  const chat = ctx.use('chat');
  const lines = ctx.content('lines');
  ctx.onPlayerArrive((instance, dog) => {
    if (!courses.has(instance.mapId) || instance.mapId === nursery.course || cards.of(dog).entries.includes(nursery.entry)) return;
    const { startMap, startPosition } = ctx.world.config;
    instance.requestTransfer(dog, { map: startMap, ...startPosition });
    const words = lines.get(nursery.lines)?.lines.filter((line) => line.when === 'sent_back') ?? [];
    const line = words[instance.tick % Math.max(words.length, 1)];
    if (line !== undefined) chat.system(`${nursery.name}: ${line.text}`, [dog]);
  });
}
