import type { CaptureContext } from '@flagstone-engine/cli';

/** The way to a course: the tile before its portal, the portal, a tile beside its start post, and a row only it has. */
const COURSES = {
  nursery: { before: { x: 36, y: 37 }, portal: { x: 36, y: 38 }, post: { x: 5, y: 24 }, below: 20 },
  tarnFell: { before: { x: 53, y: 22 }, portal: { x: 54, y: 22 }, post: { x: 5, y: 42 }, below: 36 },
  beckSide: { before: { x: 2, y: 14 }, portal: { x: 1, y: 14 }, post: { x: 5, y: 34 }, below: 32 },
  sheddingRing: { before: { x: 12, y: 2 }, portal: { x: 12, y: 1 }, post: { x: 5, y: 4 }, below: 2 },
  droveRoad: { before: { x: 53, y: 10 }, portal: { x: 54, y: 10 }, post: { x: 5, y: 19 }, below: 11 },
  championsClass: { before: { x: 28, y: 2 }, portal: { x: 28, y: 1 }, post: { x: 5, y: 4 }, below: 2 },
  cragEnd: { before: { x: 44, y: 2 }, portal: { x: 44, y: 1 }, post: { x: 5, y: 42 }, below: 36 },
} as const;

/** Takes the browser player alone to a course, starts a run and puts it on a tile of the field. */
export async function aloneOn(
  c: CaptureContext,
  course: keyof typeof COURSES,
  at: { readonly x: number; readonly y: number },
): Promise<void> {
  const { before, portal, post, below } = COURSES[course];
  if (course !== 'nursery') await c.admin(`show:grant ${c.player.name} herdwise:class_nursery`);
  await c.admin(`teleport ${c.player.name} ${before.x} ${before.y}`);
  await c.player.walkTo(before.x, before.y);
  await c.player.click(portal.x, portal.y);
  await c.waitFor(async () => (await c.player.at()).y > below, {
    message: 'The player is not on the field.',
  });
  // The view follows.
  await c.wait(500);
  await c.player.walkTo(post.x, post.y);
  // ENGINE-GAP: https://github.com/djcrafter999/herdwise/issues/140. At the post, because a capture can't press a panel's button.
  await c.player.press('e');
  // The bell rings for 3 seconds.
  await c.wait(4000);
  await c.admin(`teleport ${c.player.name} ${at.x} ${at.y}`);
  await c.wait(500);
}

export const aloneOnTheNursery = (c: CaptureContext, at: { readonly x: number; readonly y: number }): Promise<void> =>
  aloneOn(c, 'nursery', at);
