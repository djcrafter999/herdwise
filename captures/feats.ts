import { capture } from '@flagstone-engine/cli';

/** The kennel card of a dog with every feat of the first courses. Saves feats.png. */
export const feats = capture(async (c) => {
  for (const id of ['class_nursery', 'first_board', 'feat_clean_sheet', 'feat_wilfs_dozen']) await c.admin(`show:grant ${c.player.name} herdwise:${id}`);
  await c.wait(500);
  await c.player.press('k');
  await c.wait(700);
  await c.shot('feats', { clip: 'page' });
});
