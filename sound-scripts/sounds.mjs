/**
 * Herdwise's sound effects, synthesized (no recordings). Placeholders until M6.
 *
 *   sh sound-scripts/build.sh    -> content/sounds/<id>.ogg
 */
import {
  BELL,
  RATE,
  bandpass,
  buffer,
  highpass,
  hz,
  lowpass,
  mix,
  noise,
  normalize,
  partials,
  reverb,
  shape,
  voice,
  wav,
} from './lib/synth.mjs';

const out = (id, buf, peak) => wav(`data/audio-out/${id}.wav`, normalize(buf, peak));

/** A short, dull knock. */
const knock = (seconds, seed, cutoff, decay = 60) =>
  shape(lowpass(noise(seconds, seed), cutoff), (t) => Math.exp(-t * decay));

/** A throat: a buzz whose pitch follows `pitch(t)`, before the mouth shapes it. */
const throat = (seconds, pitch, harmonics = 14) => {
  const b = buffer(seconds);
  let phase = 0;
  for (let i = 0; i < b.length; i++) {
    phase += (2 * Math.PI * pitch(i / RATE)) / RATE;
    for (let n = 1; n <= harmonics; n++) b[i] += Math.sin(n * phase) / n;
  }
  return b;
};

/** A mouth: the sum of a few resonances `[hz, q, gain]`. */
const mouth = (buf, formants) => {
  const b = new Float64Array(buf.length);
  for (const [centre, q, gain] of formants) mix(b, bandpass(buf.slice(), centre, q), 0, gain);
  return b;
};

{
  // snd_bark: one short "wuff", falling in pitch, with breath in it
  const buzz = throat(0.45, (t) => 330 + 260 * Math.exp(-t * 14));
  const b = mouth(buzz, [
    [620, 2, 1],
    [1250, 3, 0.7],
    [2500, 4, 0.25],
  ]);
  mix(b, bandpass(noise(0.45, 21), 1100, 1), 0, 0.5);
  out('snd_bark', shape(b, (t) => Math.min(1, t / 0.008) * Math.exp(-t * 15)), 0.75);
}
{
  // snd_bleat_alarm: a sheep's "meh", short and shaking
  const buzz = throat(0.75, (t) => 400 + 40 * Math.sin(Math.PI * Math.min(1, t / 0.6)) - 60 * t, 18);
  const b = mouth(buzz, [
    [780, 3, 1],
    [1750, 4, 0.8],
    [2700, 5, 0.3],
  ]);
  mix(b, bandpass(noise(0.75, 22), 1800, 1.5), 0, 0.12);
  const shake = (t) => 0.62 + 0.38 * Math.sin(2 * Math.PI * 11 * t);
  out('snd_bleat_alarm', shape(b, (t) => Math.min(1, t / 0.03) * shake(t) * Math.min(1, Math.max(0, (0.62 - t) / 0.2))), 0.6);
}
{
  // snd_whistle: a shepherd's whistle through the fingers, up and then down
  const b = buffer(0.9);
  const note = (t0, seconds, pitch, gain) => {
    const part = buffer(seconds);
    let phase = 0;
    for (let i = 0; i < part.length; i++) {
      const t = i / RATE;
      phase += (2 * Math.PI * pitch(t / seconds)) / RATE;
      part[i] = Math.sin(phase) + 0.12 * Math.sin(2 * phase);
    }
    mix(b, shape(part, (t) => Math.min(1, t / 0.02) * Math.min(1, Math.max(0, (seconds - t) / 0.06))), t0, gain);
    mix(b, shape(bandpass(noise(seconds, 61), 2600, 2), (t) => Math.min(1, t / 0.02) * Math.exp(-t * 9)), t0, 0.25);
  };
  note(0, 0.24, (k) => 1700 + 900 * k * k, 0.8);
  note(0.29, 0.42, (k) => 2500 - 700 * k, 1);
  out('snd_whistle', reverb(b, { wet: 0.12 }), 0.5);
}
{
  // snd_gate_clack: a wooden gate knocks twice against its post
  const b = buffer(0.7);
  for (const [i, [t, gain]] of [
    [0, 1],
    [0.16, 0.55],
  ].entries()) {
    mix(b, knock(0.3, 31 + i, 700), t, 1.2 * gain);
    partials(b, t, 310, [[1, 1, 0.05], [2.7, 0.5, 0.03], [4.1, 0.3, 0.02]], { gain: 0.5 * gain });
  }
  out('snd_gate_clack', b, 0.65);
}
{
  // snd_pen_close: the hurdle drags, knocks home, and the latch drops
  const b = buffer(1.3);
  mix(b, shape(bandpass(noise(0.5, 41), 500, 1), (t) => Math.sin((Math.PI * t) / 0.5) * (0.7 + 0.3 * Math.sin(70 * t))), 0, 0.5);
  mix(b, knock(0.4, 42, 320, 35), 0.5, 1.6);
  partials(b, 0.5, 170, [[1, 1, 0.09], [2.7, 0.4, 0.05]], { gain: 0.5 });
  mix(b, shape(highpass(noise(0.06, 43), 2000), (t) => Math.exp(-t * 80)), 0.72, 0.5);
  partials(b, 0.72, 2100, [[1, 0.3, 0.05], [1.5, 0.2, 0.04]], { gain: 0.4 });
  out('snd_pen_close', b, 0.7);
}
{
  // snd_bell: the show's brass handbell, rung twice
  const b = buffer(3.6);
  const small = BELL.map(([ratio, amp, decay, detune]) => [ratio, amp, decay * 0.35, detune]);
  for (const [i, t] of [0, 0.42].entries()) {
    partials(b, t, hz('B5'), small, { gain: 0.45 });
    mix(b, shape(highpass(noise(0.04, 51 + i), 1500), (s) => Math.exp(-s * 90)), t, 0.25);
  }
  out('snd_bell', reverb(b, { wet: 0.2 }), 0.7);
}
{
  // snd_horn: one long note on a hunting horn
  const b = buffer(2.4);
  const brass = [1, 0.8, 0.65, 0.45, 0.3, 0.2, 0.12, 0.07].map((amp, i) => [i + 1, amp]);
  voice(b, 0, 1.7, hz('F3'), { harmonics: brass, attack: 0.09, release: 0.35, vibrato: 0.002 });
  voice(b, 0.02, 1.7, hz('F3') * 1.003, { harmonics: brass, attack: 0.12, release: 0.35, vibrato: 0.003 });
  out('snd_horn', reverb(lowpass(b, 2400), { wet: 0.25 }), 0.75);
}
{
  // snd_honk: a goose, two notes, the second one higher and cross
  const b = buffer(0.62);
  const honk = (t0, seconds, low, high, gain) => {
    const buzz = throat(seconds, (t) => low + (high - low) * Math.min(1, t / 0.05) - 90 * t, 20);
    const part = mouth(buzz, [
      [950, 5, 1],
      [1900, 6, 0.8],
      [3100, 6, 0.35],
    ]);
    mix(part, bandpass(noise(seconds, 71), 1500, 1.5), 0, 0.15);
    mix(b, shape(part, (t) => Math.min(1, t / 0.012) * Math.min(1, Math.max(0, (seconds - t) / 0.07))), t0, gain);
  };
  honk(0, 0.17, 330, 420, 0.7);
  honk(0.21, 0.32, 400, 540, 1);
  out('snd_honk', b, 0.55);
}
{
  // snd_goat: a goat that won't: lower than a sheep, long, with a hard rattle
  const buzz = throat(0.95, (t) => 300 + 70 * Math.min(1, t / 0.08) - 50 * t, 16);
  const b = mouth(buzz, [
    [620, 4, 1],
    [1500, 5, 0.9],
    [2500, 6, 0.45],
  ]);
  mix(b, bandpass(noise(0.95, 91), 1500, 1.2), 0, 0.14);
  const rattle = (t) => (t < 0.12 ? 1 : 0.5 + 0.5 * Math.sign(Math.sin(2 * Math.PI * 15 * t)) * 0.8);
  out('snd_goat', lowpass(shape(b, (t) => Math.min(1, t / 0.02) * rattle(t) * Math.min(1, Math.max(0, (0.85 - t) / 0.25))), 4200), 0.55);
}
{
  // snd_splash: one foot into shallow water, and the drops that fall back
  const b = buffer(0.6);
  mix(b, shape(bandpass(noise(0.35, 81), 900, 0.8), (t) => Math.min(1, t / 0.01) * Math.exp(-t * 16)), 0, 1);
  mix(b, shape(highpass(noise(0.3, 82), 2500), (t) => Math.min(1, t / 0.03) * Math.exp(-t * 18)), 0.02, 0.35);
  for (const [t, note] of [[0.16, 880], [0.24, 1250], [0.33, 1050]]) partials(b, t, note, [[1, 1, 0.03]], { gain: 0.12 });
  out('snd_splash', b, 0.45);
}
{
  // snd_ram_snort: a hoof scrapes, and two hard breaths through the nose
  const b = buffer(0.95);
  mix(b, shape(bandpass(noise(0.22, 101), 2600, 1.2), (t) => Math.min(1, t / 0.05) * Math.max(0, 1 - t / 0.22)), 0, 0.35);
  for (const [t0, gain] of [[0.26, 0.8], [0.58, 1]]) {
    mix(b, shape(bandpass(noise(0.32, 102 + t0), 620, 1.1), (t) => Math.min(1, t / 0.015) * Math.exp(-t * 9)), t0, gain);
    mix(b, shape(throat(0.3, (t) => 95 - 60 * t, 20), (t) => Math.min(1, t / 0.02) * Math.exp(-t * 10)), t0, gain * 0.3);
  }
  out('snd_ram_snort', b, 0.7);
}
{
  // snd_thump: a dog goes over in the grass: a low knock, a flop, and a short breath out
  const b = buffer(0.7);
  partials(b, 0, 72, [[1, 1, 0.09], [1.7, 0.4, 0.05]], { gain: 1 });
  mix(b, shape(lowpass(noise(0.2, 111), 700), (t) => Math.exp(-t * 26)), 0, 0.8);
  mix(b, shape(lowpass(noise(0.25, 112), 1100), (t) => Math.min(1, t / 0.02) * Math.exp(-t * 18)), 0.17, 0.45);
  out('snd_thump', b, 0.8);
}
