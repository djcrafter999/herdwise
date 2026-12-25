import { capture } from '@flagstone-engine/cli';

/** Five bots in one team, each in its own bandana, and the player without a team. Saves bandanas.png. */
export const bandanas = capture(async (c) => {
  const leader = await c.bot('gyp');
  await leader.moveTo(26, 33);
  for (const [i, name] of ['moss', 'nell', 'fly', 'cap'].entries()) {
    const dog = await c.bot(name);
    await leader.intent('parties:invite', { name });
    const answer = await dog.intent('parties:answer', { entity: leader.self().id, accept: true });
    c.expect(answer.ok, `${name} did not join`);
    await dog.moveTo(27 + i, 33);
  }
  await c.wait(1000);
  await c.shot('bandanas');
});
