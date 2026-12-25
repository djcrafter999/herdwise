import { defineClient } from '@flagstone-engine/client';
import { Post, trialModule, UseIntent } from './shared.ts';

/** What a refused use of a post tells the player. */
const REFUSALS: Readonly<Record<string, string>> = {
  no_post: 'Stand beside the post first.',
  not_leader: 'Only the team leader can start the run.',
  not_in_ring: 'Every dog must be in the ring first.',
  running: 'The run has already started.',
  over: 'This run is over.',
  not_running: 'No run is on.',
  pen_empty: 'The pen is empty.',
};

export const trial = defineClient(trialModule, (ctx) => {
  const use = async (): Promise<void> => {
    const answer = await ctx.send(UseIntent, {});
    const self = ctx.self();
    if (!answer.ok && self !== null) ctx.floatText(self, REFUSALS[answer.code] ?? answer.code, '#ffffff', 2000);
  };
  ctx.bind('KeyE', 'Use the post', () => void use());
  ctx.onEntityClick((id) => {
    if (ctx.entity(id)?.get(Post) === undefined) return false;
    void use();
    return true;
  });
  return {};
});
