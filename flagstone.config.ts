import { audio } from '@flagstone-engine/audio';
import { chat } from '@flagstone-engine/chat';
import { instances } from '@flagstone-engine/instances';
import { particles } from '@flagstone-engine/particles';
import { parties } from '@flagstone-engine/parties';
import { defineGame } from '@flagstone-engine/schema';
import { flock } from '#flock';
import { show } from '#show';
import { trial } from '#trial';

export default defineGame({
  id: 'herdwise',
  name: 'Herdwise',
  version: '0.1.0',
  tileSize: 32,
  startMap: 'herdwise:showground',
  startPosition: { x: 28, y: 35 },
  // R1: every dog takes 200 ms a tile, diagonals included.
  allowDiagonal: true,
  player: { sprite: 'herdwise:dog_red', speedMs: 200 },
  // The five engine modules of docs/engine-notes.md, with no RPG kit.
  modules: [
    [parties, { maxSize: 5 }],
    [chat, { localRange: 12, global: true, whisper: true }],
    [instances, { emptyLifetimeMs: 300_000, maxInstances: 60 }],
    [audio, { maxVoices: 16, crossfadeMs: 2000 }],
    [particles, { maxParticles: 2000 }],
    [flock, { dust: 'herdwise:dust' }],
    [trial, { postSprite: 'herdwise:posts', sounds: { bell: 'herdwise:snd_bell', horn: 'herdwise:snd_horn' } }],
    [
      show,
      {
        bandanas: ['herdwise:dog_red', 'herdwise:dog_blue', 'herdwise:dog_green', 'herdwise:dog_yellow', 'herdwise:dog_white'],
        shield: { first: 'Gyp, W. Dobson' },
        nursery: {
          course: 'herdwise:nursery_field',
          entry: 'herdwise:class_nursery',
          name: 'Mrs Garside',
          lines: 'herdwise:lines_steward',
        },
        crier: {
          name: 'Hartley Throstle',
          lines: 'herdwise:commentary_season',
          cast: [
            { name: 'Miss Aske', lines: 'herdwise:lines_secretary' },
            { name: 'Corbett Strang', lines: 'herdwise:lines_rival' },
            { name: 'Wilf Dobson', lines: 'herdwise:lines_shepherd' },
          ],
          hatCourse: 'herdwise:champions_class',
        },
        commentary: {
          name: 'Hartley Throstle',
          sets: {
            start: 'herdwise:commentary_start',
            lift: 'herdwise:commentary_lift',
            bark: 'herdwise:commentary_bark',
            hold: 'herdwise:commentary_hold',
            bog: 'herdwise:commentary_bog',
            gate: 'herdwise:commentary_gate',
            bolt: 'herdwise:commentary_bolt',
            stray: 'herdwise:commentary_stray',
            lost: 'herdwise:commentary_lost',
            charge: 'herdwise:commentary_charge',
            time: 'herdwise:commentary_time',
            pen: 'herdwise:commentary_pen',
            result: 'herdwise:commentary_result',
          },
          courses: {
            'herdwise:beck_side': 'herdwise:commentary_geese',
            'herdwise:crag_end': 'herdwise:commentary_goats',
          },
        },
      },
    ],
  ],
});
