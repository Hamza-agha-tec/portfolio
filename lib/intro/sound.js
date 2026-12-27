import { rng } from '../city/util.js';
import { chord, cues, mix } from './score.js';

// Optional sound for the journey. Every tone is made here from oscillators and
// noise, so there are no recordings to download. It works in any audio context,
// also in one which renders to memory for a check.

const hertz = (note) => 440 * 2 ** ((note - 69) / 12);
const BEAT = 60 / 96 / 2;

export function sound(context) {
  const { currentTime: born, sampleRate } = context;
  const stops = [];
  const gain = (value, to) => {
    const node = context.createGain();
    node.gain.value = value;
    if (to) node.connect(to);
    return node;
  };
  const filter = (type, frequency, q, to) => {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    node.connect(to);
    return node;
  };
  const tone = (type, frequency, to) => {
    const node = context.createOscillator();
    node.type = type;
    node.frequency.value = frequency;
    node.connect(to);
    return node;
  };
  const ease = (param, value, time = 0.12) => param.setTargetAtTime(value, context.currentTime, time);

  // Everything passes a limiter, so nothing can become loud by accident.
  const limit = context.createDynamicsCompressor();
  Object.entries({ threshold: -14, knee: 12, ratio: 8, attack: 0.004, release: 0.22 }).forEach(
    ([name, value]) => (limit[name].value = value)
  );
  const output = gain(0, context.destination);
  limit.connect(output);
  const dry = gain(1, limit);

  // A large room, from noise which fades away.
  const rand = rng(11),
    length = Math.round(sampleRate * 2.6),
    echo = context.createBuffer(2, length, sampleRate);
  for (let side = 0; side < 2; side++) {
    const data = echo.getChannelData(side);
    let soft = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      soft += (rand() * 2 - 1 - soft) * (0.75 - 0.6 * t);
      data[i] = soft * (1 - t) ** 3.2 * Math.min(1, i / 300);
    }
  }
  const space = context.createConvolver();
  space.buffer = echo;
  space.connect(gain(0.55, limit));
  const wet = gain(1, space);

  // Noise with more energy at the bottom, like wind and distant traffic.
  const hiss = context.createBuffer(2, sampleRate * 4, sampleRate);
  for (let side = 0; side < 2; side++) {
    const data = hiss.getChannelData(side);
    let low = 0,
      mid = 0;
    for (let i = 0; i < data.length; i++) {
      const white = rand() * 2 - 1;
      low += (white - low) * 0.02;
      mid += (white - mid) * 0.2;
      data[i] = low * 2.6 + mid * 0.5 + white * 0.16;
    }
    // Blend the end into the start, so the loop has no click.
    const fade = 4000;
    for (let i = 0; i < fade; i++) {
      const k = i / fade,
        at = data.length - fade + i;
      data[at] = data[at] * (1 - k) + data[i] * k;
    }
  }
  const noise = context.createBufferSource();
  noise.buffer = hiss;
  noise.loop = true;
  noise.loopStart = 4000 / sampleRate;
  noise.start();
  stops.push(noise);
  const air = (type, frequency, q, send = 0.15) => {
    const level = gain(0, dry);
    level.connect(gain(send, wet));
    const node = filter(type, frequency, q, level);
    noise.connect(node);
    return { level: level.gain, frequency: node.frequency };
  };
  const city = air('lowpass', 210, 0.4),
    rain = air('highpass', 3800, 0.3, 0.05),
    wind = air('bandpass', 420, 0.9, 0.3),
    rush = air('bandpass', 700, 0.7, 0.35),
    shaft = air('bandpass', 400, 1.6, 0.4);

  // Two sets of voices take turns, so chords melt into each other.
  const color = filter('lowpass', 600, 0.6, dry);
  color.connect(gain(0.7, wet));
  const banks = [0, 1].map(() => {
    const level = gain(0, color);
    const voices = Array.from({ length: 5 }, (_, i) => {
      const part = gain(i ? 0.04 : 0.06, level),
        // The second tone is quieter, so the pair shimmers but never cancels out.
        second = gain(0.55, part);
      return [part, second].map((to, j) => {
        const node = tone(i ? 'sawtooth' : 'triangle', 110, to);
        node.detune.value = j * (i ? 9 + i : 3);
        node.start();
        stops.push(node);
        return node;
      });
    });
    return { level: level.gain, voices };
  });
  let bank = 0,
    playing = null,
    changed = -9;

  // A tone which rises with the flight through the shaft.
  const engine = gain(0, dry);
  engine.connect(gain(0.4, wet));
  const muffle = filter('lowpass', 500, 2, engine);
  const motors = [0, 7, 12].map((step) => {
    const node = tone('sawtooth', 41, muffle);
    node.detune.value = step * 100 + (step ? 4 : 0);
    node.start();
    stops.push(node);
    return node;
  });

  // Short tones ------------------------------------------------------------
  let voices = 0;
  function pluck(
    note,
    at,
    level,
    { type = 'sine', hold = 0.5, pan = 0, send = 0.6, bend = 0, attack = 0.006 } = {}
  ) {
    if (voices > 40) return;
    const env = gain(0),
      side = context.createStereoPanner();
    side.pan.value = pan;
    env.connect(side);
    side.connect(dry);
    side.connect(gain(send, wet));
    const node = tone(type, hertz(note), env);
    if (bend) node.frequency.exponentialRampToValueAtTime(hertz(note + bend), at + hold);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + hold);
    node.start(at);
    node.stop(at + hold + 0.05);
    voices++;
    node.onended = () => {
      voices--;
      side.disconnect();
    };
  }
  // Glass and metal ring at uneven intervals.
  function bell(note, at, level, hold, pan) {
    pluck(note, at, level, { hold, pan });
    pluck(note + 12.05, at, level * 0.45, { hold: hold * 0.7, pan });
    pluck(note + 19.6, at, level * 0.22, { hold: hold * 0.4, pan });
    pluck(note + 28.3, at, level * 0.1, { hold: hold * 0.2, pan });
  }
  function gust(at, from, to, seconds, level) {
    const env = gain(0, dry);
    env.connect(gain(0.6, wet));
    const node = filter('bandpass', from, 1.1, env),
      source = context.createBufferSource();
    source.buffer = hiss;
    source.connect(node);
    node.frequency.setValueAtTime(from, at);
    node.frequency.exponentialRampToValueAtTime(to, at + seconds);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + seconds * 0.35);
    env.gain.linearRampToValueAtTime(0, at + seconds);
    source.start(at, rand() * 2, seconds + 0.1);
    source.onended = () => env.disconnect();
  }
  const boom = (at, note, level, hold = 1.5) =>
    pluck(note + 12, at, level, { hold, bend: -13, send: 0.3, attack: 0.035 });

  const effects = {
    shatter(at) {
      boom(at, 31, 0.42);
      gust(at, 500, 3600, 1, 0.3);
      for (let i = 0; i < 9; i++)
        bell(
          74 + [0, 3, 7, 10, 12, 15, 19, 22, 24][i],
          at + 0.05 + i * 0.055,
          0.028,
          1.4,
          (rand() - 0.5) * 1.6
        );
    },
    door(at) {
      boom(at, 36, 0.24, 0.5);
      gust(at, 1800, 240, 0.7, 0.16);
    },
    portal(at) {
      boom(at, 33, 0.4);
      gust(at, 300, 5200, 0.7, 0.26);
      for (let i = 0; i < 6; i++) pluck(57 + i * 7, at + i * 0.045, 0.04, { hold: 0.7, pan: i / 3 - 0.8 });
    },
    chime(at, note) {
      bell(69 + note, at, 0.055, 1.8, 0.2);
      bell(76 + note, at + 0.09, 0.03, 1.5, -0.3);
    },
    pulse(at, note) {
      boom(at, 30 + note, 0.5, 2);
      gust(at, 160, 1500, 1.1, 0.24);
    },
    unlock(at) {
      for (let i = 0; i < 4; i++) {
        pluck(45, at + i * 0.07, 0.16, { type: 'triangle', hold: 0.09, bend: -9, pan: i % 2 ? 0.5 : -0.5 });
        pluck(96 + i, at + i * 0.07, 0.02, { hold: 0.12, pan: i % 2 ? 0.5 : -0.5 });
      }
      gust(at + 0.1, 260, 1400, 0.8, 0.16);
    },
    arrive(at, note) {
      boom(at, 29, 0.32, 2);
      gust(at, 2600, 200, 1.4, 0.2);
      [65, 72, 76, 79].forEach((n, i) => bell(n + note, at + 0.08 * i, 0.03, 2.4, i / 2 - 0.75));
    },
    // Points of light settle into a shape.
    build(at, note) {
      for (let i = 0; i < 7; i++)
        pluck(77 + note + [0, 7, 12, 4, 16, 19, 24][i], at + i * 0.075, 0.02, {
          hold: 0.5,
          pan: rand() * 1.4 - 0.7,
        });
      bell(65 + note, at + 0.55, 0.05, 2, 0.25);
    },
    home(at) {
      [50, 57, 62, 66, 69, 76].forEach((n, i) => bell(n + 12, at + i * 0.13, 0.04, 3.2, i / 3 - 0.8));
    },
    tick(at) {
      pluck(88, at, 0.035, { hold: 0.09, send: 0.3 });
      pluck(95, at + 0.035, 0.022, { hold: 0.12, send: 0.4 });
    },
  };
  const play = (name, note = 0) => effects[name](context.currentTime + 0.01, note);

  let before = null,
    beat = born,
    count = 0;
  return {
    play,
    volume: (value, time = 0.35) => ease(output.gain, value * 0.8, time),
    // Call it for every frame with the scroll position, and its speed in
    // screens per second.
    update(s, speed) {
      const now = context.currentTime,
        level = mix(s, speed);
      ease(city.level, level.city * 0.34);
      ease(rain.level, level.rain * 0.05);
      ease(wind.level, level.wind * (0.2 + 0.08 * Math.sin(now * 0.7) + 0.05 * Math.sin(now * 1.9)));
      ease(wind.frequency, 380 + 170 * Math.sin(now * 0.43) + 260 * level.wind);
      ease(rush.level, level.rush * 0.42, 0.09);
      ease(rush.frequency, 320 + 1500 * level.rush, 0.09);
      ease(shaft.level, level.shaft * 0.32);
      ease(shaft.frequency, 260 * 9 ** level.climb);
      ease(engine.gain, level.shaft * 0.085);
      ease(muffle.frequency, 240 * 8 ** level.climb);
      for (const node of motors) ease(node.frequency, 41.2 * 2 ** level.climb);
      ease(color.frequency, 190 * 13 ** level.bright, 0.25);

      const notes = chord(s);
      if (notes !== playing && now - changed > 0.55) {
        ease(banks[bank].level, 0, playing ? 0.5 : 0.01);
        bank = 1 - bank;
        banks[bank].voices.forEach((pair, i) =>
          pair.forEach((node) => node.frequency.setValueAtTime(hertz(notes[i]), now))
        );
        playing = notes;
        changed = now;
      }
      ease(banks[bank].level, level.pad, 0.45);

      if (before !== null) for (const { name, note } of cues(before, s, speed)) play(name, note);
      before = s;

      // Notes of the chord run along in a fixed rhythm, a little ahead of time.
      if (beat < now) beat = now + 0.02;
      while (beat < now + 0.12) {
        const quick = level.notes > 0.42,
          at = [0, 2, 4, 1, 3, 2, 4, 3][count % 8];
        if (level.notes > 0.02 && (quick || count % 4 === 0) && (count * 7) % 11 < 8)
          pluck(playing[at] + (quick ? 12 : 24), beat, 0.055 * level.notes + 0.006, {
            type: quick ? 'triangle' : 'sine',
            hold: quick ? 0.26 : 1.6,
            pan: Math.sin(count * 1.7) * 0.6,
          });
        beat += BEAT;
        count++;
      }
    },
    dispose() {
      for (const node of stops) node.stop();
      output.disconnect();
    },
  };
}
