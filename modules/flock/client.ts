import { defineClient } from '@flagstone-engine/client';
import { flockModule } from './shared.ts';

/** Nothing to draw yet: the engine draws the animals. The pressure ring comes with the run card. */
export const flock = defineClient(flockModule, () => ({}));
