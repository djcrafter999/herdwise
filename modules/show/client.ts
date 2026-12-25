import { defineClient } from '@flagstone-engine/client';
import { cardPanel } from './card-panel.ts';
import { Folk, showModule, TalkIntent } from './shared.ts';

export const show = defineClient(showModule, (ctx) => {
  cardPanel(ctx);
  ctx.onEntityClick((id) => {
    if (ctx.entity(id)?.get(Folk) === undefined) return false;
    void ctx.send(TalkIntent, { entity: id }).then((answer) => {
      const self = ctx.self();
      if (!answer.ok && self !== null) ctx.floatText(self, 'Go a little closer first.', '#ffffff', 2000);
    });
    return true;
  });
  return {};
});
