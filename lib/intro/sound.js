import { rng } from './random.js';
import { air, cues } from './score.js';

// Optional sound effects, those of a computer from around 1990 on a wooden desk. Every one is
// made here from oscillators and noise, so there are no recordings to download. It works in any
// audio context, also in one which renders to memory for a check.

const hertz = (note) => 440 * 2 ** ((note - 69) / 12);
const MOST = 72; // Voices at the same time. Later ones are left out.

export function sound(context) {
  const { sampleRate } = context,
    rand = rng(11);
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
  const wave = (type, frequency, to) => {
    const node = context.createOscillator();
    node.type = type;
    node.frequency.value = frequency;
    node.connect(to);
    return node;
  };
  const ease = (param, value, time = 0.1) => param.setTargetAtTime(value, context.currentTime, time);
  // No two strokes of a key are the same.
  const near = (value, spread = 0.08) => value * (1 + (rand() * 2 - 1) * spread);

  // Everything passes a limiter, so nothing can become loud by accident.
  const limit = context.createDynamicsCompressor();
  Object.entries({ threshold: -12, knee: 10, ratio: 8, attack: 0.003, release: 0.18 }).forEach(
    ([name, value]) => (limit[name].value = value)
  );
  const output = gain(0, context.destination);
  limit.connect(output);
  // Very low waves only move the loudspeaker.
  const dry = filter('highpass', 38, 0.7, limit);

  // Recordings, written by hand -------------------------------------------
  function record(seconds, sides, write) {
    const buffer = context.createBuffer(sides, Math.round(sampleRate * seconds), sampleRate);
    for (let side = 0; side < sides; side++) write(buffer.getChannelData(side), side);
    return buffer;
  }
  // Blends the end into the start, so a loop has no click.
  const FADE = 2400;
  function seam(data) {
    for (let i = 0; i < FADE; i++) {
      const k = i / FADE,
        at = data.length - FADE + i;
      data[at] = data[at] * (1 - k) + data[i] * k;
    }
  }
  // A small room with a desk in it: a few near walls, then a short dark tail.
  const space = context.createConvolver();
  space.buffer = record(0.85, 2, (data, side) => {
    let soft = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / data.length;
      soft += (rand() * 2 - 1 - soft) * (0.5 - 0.4 * t);
      data[i] = soft * (1 - t) ** 4 * Math.min(1, i / 500) * 0.8;
    }
    [0.0061, 0.0113, 0.0178, 0.0262].forEach((at, i) => {
      data[Math.round((at + side * 0.0017) * sampleRate)] += 0.55 * 0.72 ** i;
    });
  });
  space.connect(gain(0.5, limit));
  const wet = gain(1, space);
  // Noise with more energy at the bottom, like moving air.
  const hiss = record(3, 2, (data) => {
    let low = 0,
      mid = 0;
    for (let i = 0; i < data.length; i++) {
      const white = rand() * 2 - 1;
      low += (white - low) * 0.02;
      mid += (white - mid) * 0.2;
      data[i] = low * 2 + mid * 0.5 + white * 0.3;
    }
    seam(data);
  });
  // One blow of something small and hard, which rings for a few milliseconds.
  function blow(data, at, level, [first, second], fade, rough) {
    const start = Math.round(at * sampleRate),
      end = Math.min(data.length, start + Math.round(sampleRate * fade * 6));
    for (let i = start; i < end; i++) {
      const t = (i - start) / sampleRate;
      data[i] +=
        level *
        Math.exp(-t / fade) *
        (Math.sin(6.2832 * first * t) * 0.55 +
          Math.sin(6.2832 * second * t) * 0.4 +
          (rand() * 2 - 1) * rough);
    }
  }
  // The needles of the printer write words, letter by letter and column by column.
  const PRINTED = 1.5;
  const needles = record(PRINTED, 1, (data) => {
    let word = 5;
    for (let column = 0, letter = 0; column / 780 < PRINTED - 0.02; column++) {
      if (column % 6 === 5) {
        letter++;
        if (letter > word) {
          letter = 0;
          word = 2 + Math.floor(rand() * 7);
        }
        continue;
      }
      if (letter === word || rand() < 0.16) continue;
      blow(data, column / 780, 0.35 + rand() * 0.5, [1180, 2760], 0.00055, 0.5);
    }
  });
  // The motor which turns the rollers goes in steps.
  const motor = record(1, 1, (data) => {
    for (let i = 0; i < 96; i++) blow(data, i / 96, i % 2 ? 0.5 : 0.62, [265, 730], 0.0022, 0.22);
    seam(data);
  });
  // A modem speaks in two tones, too fast to understand.
  const carrier = record(2, 1, (data) => {
    let turn = 0,
      pitch = 1270;
    for (let i = 0; i < data.length; i++) {
      if (i % Math.round(sampleRate / 450) === 0) pitch = [1070, 1270, 2025, 2225][Math.floor(rand() * 4)];
      turn += (6.2832 * pitch) / sampleRate;
      data[i] = Math.sin(turn) * 0.5;
    }
    seam(data);
  });

  // What goes on for as long as the visitor moves --------------------------
  function stream(buffer, type, frequency, q, send) {
    const level = gain(0, dry);
    level.connect(gain(send, wet));
    const node = filter(type, frequency, q, level),
      source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = FADE / sampleRate;
    source.connect(node);
    source.start();
    return { source, level: level.gain, frequency: node.frequency, rate: source.playbackRate };
  }
  const rush = stream(hiss, 'bandpass', 420, 0.6, 0.3),
    line = stream(hiss, 'bandpass', 500, 2.4, 0.4),
    data = stream(carrier, 'bandpass', 900, 0.9, 0.5),
    paper = stream(motor, 'lowpass', 2600, 0.7, 0.3);

  // The small speaker inside the computer can only squeak.
  const speaker = filter(
    'highpass',
    420,
    0.8,
    filter('peaking', 1900, 1.2, filter('lowpass', 3600, 0.7, dry))
  );

  // Single voices ----------------------------------------------------------
  let voices = 0;
  // Opens the way out for one voice. `flat` holds its level until the end, like a beep.
  function voice(at, hold, level, { pan = 0, send = 0.25, attack = 0.002, flat = false, into } = {}) {
    if (voices >= MOST) return null;
    voices++;
    const env = gain(0),
      out = into ? env : context.createStereoPanner();
    if (into) env.connect(into);
    else {
      out.pan.value = Math.max(-1, Math.min(1, pan));
      env.connect(out);
      out.connect(dry);
      out.connect(gain(send, wet));
    }
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + attack);
    if (flat) {
      env.gain.setValueAtTime(level, at + hold - 0.004);
      env.gain.linearRampToValueAtTime(0, at + hold);
    } else env.gain.exponentialRampToValueAtTime(0.0001, at + hold);
    return {
      env,
      // The last source to start also cleans up.
      run(source, ...from) {
        source.start(at, ...from);
        source.stop(at + hold + 0.01);
        source.onended = () => {
          voices--;
          out.disconnect();
        };
      },
    };
  }
  // Noise around one frequency. Short ones are knocks and clicks, long ones slide.
  function knock(at, frequency, hold, level, { q = 1.2, type = 'bandpass', bend, ...rest } = {}) {
    const way = voice(at, hold, level, rest);
    if (!way) return;
    const node = filter(type, frequency, q, way.env),
      source = context.createBufferSource();
    if (bend) {
      node.frequency.setValueAtTime(frequency, at);
      node.frequency.exponentialRampToValueAtTime(bend, at + hold);
    }
    source.buffer = hiss;
    source.loop = true;
    source.connect(node);
    way.run(source, rand() * 2.5);
  }
  function tone(at, frequency, hold, level, { type = 'sine', bend, ...rest } = {}) {
    const way = voice(at, hold, level, rest);
    if (!way) return;
    const node = wave(type, frequency, way.env);
    if (bend) {
      node.frequency.setValueAtTime(frequency, at);
      node.frequency.exponentialRampToValueAtTime(bend, at + hold);
    }
    way.run(node);
  }
  const beep = (at, frequency, hold, level = 0.13) =>
    tone(at, frequency, hold, level, { type: 'square', flat: true, into: speaker, attack: 0.001 });
  // Two waves, one of which bends the other. The sound cards of that time played like this.
  function ring(at, note, hold, level, { ratio = 2, bright = 1.6, ...rest } = {}) {
    const way = voice(at, hold, level, { send: 0.6, attack: 0.004, ...rest });
    if (!way) return;
    const frequency = hertz(note),
      node = wave('sine', frequency, way.env),
      swing = gain(0, node.frequency),
      other = wave('sine', frequency * ratio, swing);
    swing.gain.setValueAtTime(frequency * bright, at);
    swing.gain.exponentialRampToValueAtTime(frequency * 0.02, at + hold * 0.7);
    other.start(at);
    other.stop(at + hold + 0.01);
    way.run(node);
  }
  // A recording from above, from a random place in it.
  function replay(buffer, at, hold, level, { rate = 1, from = 0, ...rest } = {}) {
    const way = voice(at, hold, level, { flat: true, ...rest });
    if (!way) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(way.env);
    way.run(source, from);
  }
  // Sparks: single grains, thick at the start and thin at the end.
  function crackle(at, seconds, count, level, options) {
    for (let i = 0; i < count; i++)
      knock(
        at + seconds * rand() ** 1.8,
        2600 + rand() * 5200,
        0.004 + rand() * 0.008,
        level * (0.3 + rand() * 0.7),
        {
          q: 2,
          attack: 0.0005,
          ...options,
          pan: rand() * 1.2 - 0.6,
        }
      );
  }
  // The arm of a disk drive moves from track to track.
  function steps(at, count, gap, frequency, level, options) {
    for (let i = 0; i < count; i++) {
      const start = at + i * gap;
      knock(start, near(frequency * 5), 0.012, level * 0.8, { q: 2.5, ...options });
      tone(start, near(frequency, 0.03), 0.02, level * 0.7, { type: 'triangle', ...options });
    }
  }
  // A small motor starts, runs and stops.
  function whirr(at, seconds, from, to, level, options) {
    tone(at, from, seconds, level * 0.5, {
      type: 'sawtooth',
      bend: to,
      attack: seconds * 0.3,
      into: filter('lowpass', 900, 0.5, dry),
    });
    knock(at, from * 9, seconds, level, { bend: to * 9, q: 1.4, attack: seconds * 0.3, ...options });
  }

  // Every effect gets its start, a note which tells similar ones apart, its place from left to
  // right, and whether the visitor goes back through the journey.
  const effects = {
    // The desk
    key(at, note, pan) {
      const deep = near(note ? 0.7 : 1, 0.07),
        level = near(1, 0.22);
      knock(at, 4300 * deep, 0.011, 1.2 * level, { pan, attack: 0.0007, send: 0.12 });
      knock(at + 0.0015, 1250 * deep, 0.042, 2 * level, { pan, q: 2 });
      tone(at + 0.0015, 230 * deep, 0.055, 0.34 * level, { pan, bend: 130 * deep });
      // The wire under a wide key rattles.
      if (note) knock(at + 0.017, near(2300), 0.028, 0.6 * level, { pan, q: 3 });
    },
    up(at, note, pan) {
      const deep = near(note ? 0.8 : 1, 0.07);
      knock(at, 5200 * deep, 0.008, 0.55, { pan, attack: 0.0007, send: 0.1 });
      knock(at + 0.001, 1800 * deep, 0.024, 0.6, { pan, q: 2 });
    },
    switch(at, note, pan) {
      const deep = note ? 1.15 : 1;
      knock(at, 2100 * deep, 0.016, 0.7, { pan, attack: 0.0007 });
      knock(at + 0.002, 620 * deep, 0.07, 1, { pan, q: 2.5 });
      tone(at + 0.002, 165 * deep, 0.11, 0.42, { pan, bend: 88 });
      knock(at + 0.085, 3300, 0.014, 0.34, { pan });
      knock(at + 0.087, 1400, 0.03, 0.26, { pan, q: 3 });
    },
    // The coils of the display shake, and dust jumps on the glass.
    tube(at) {
      tone(at, 118, 0.75, 0.5, { bend: 49, attack: 0.012 });
      tone(at, 100, 0.5, 0.1, { type: 'sawtooth', into: filter('lowpass', 520, 0.6, dry), attack: 0.02 });
      knock(at + 0.03, 7200, 0.75, 0.12, { type: 'highpass', q: 0.5, attack: 0.05 });
      tone(at + 0.05, 5200, 0.6, 0.006, { bend: 9800, attack: 0.3 });
      crackle(at + 0.05, 0.7, 16, 0.35);
    },
    sleep(at) {
      tone(at + 0.04, 2400, 0.34, 0.07, { bend: 70, attack: 0.006 });
      tone(at + 0.05, 120, 0.4, 0.32, { bend: 42, attack: 0.01 });
      crackle(at + 0.06, 0.5, 9, 0.28);
    },
    beep: (at) => beep(at, 988, 0.13),
    count: (at, note) => beep(at, 1300 + note * 45, 0.009, 0.13),
    letter: (at, note) => beep(at, 1480 + (note % 3) * 60, 0.012, 0.13),
    seek(at, note) {
      whirr(at, 0.42, 62, 88, 0.2);
      if (note) steps(at + 0.05, 5, 0.021, 210, 0.42);
      else {
        steps(at + 0.05, 9, 0.0125, 175, 0.42);
        steps(at + 0.22, 2, 0.05, 230, 0.5);
      }
    },
    lift(at, note, pan) {
      knock(at, 2300, 0.11, 0.36, { bend: 3600, q: 0.8, attack: 0.03, pan });
      knock(at + 0.012, near(1900), 0.018, 0.9, { q: 3, pan });
      tone(at + 0.012, near(520), 0.03, 0.16, { bend: 400, pan });
    },
    insert(at, note, pan) {
      knock(at, 1500, 0.15, 0.34, { bend: 2600, q: 0.9, attack: 0.05, pan });
      knock(at + 0.13, 900, 0.05, 1, { q: 2, pan });
      tone(at + 0.13, 190, 0.09, 0.4, { bend: 95, pan });
      knock(at + 0.165, 3100, 0.02, 0.5, { q: 2.5, pan });
    },
    // The drive looks for the disk, finds it and reads.
    read(at, note, pan) {
      whirr(at, 0.95, 58, 92, 0.24, { pan });
      steps(at + 0.1, 7, 0.0135, 175, 0.42, { pan });
      steps(at + 0.3, 2, 0.06, 220, 0.5, { pan });
      steps(at + 0.5, 4, 0.034, 200, 0.42, { pan });
      steps(at + 0.74, 1, 0.01, 180, 0.5, { pan });
    },
    eject(at, note, pan) {
      knock(at, 2700, 0.014, 0.5, { pan });
      knock(at + 0.035, 760, 0.06, 1, { q: 2, pan });
      tone(at + 0.035, 150, 0.08, 0.36, { bend: 240, pan });
      knock(at + 0.05, 2600, 0.16, 0.3, { bend: 1400, q: 0.9, attack: 0.02, pan });
    },
    // Plastic comes to rest on wood, and falls flat.
    lay(at, note, pan) {
      [0, 0.058, 0.094].forEach((late, i) => {
        const level = 0.5 ** i;
        knock(at + late, near(1650), 0.022, 0.6 * level, { q: 2, pan });
        tone(at + late, near(260), 0.06, 0.26 * level, { bend: 180, pan });
      });
    },
    error(at) {
      beep(at + 0.03, 330, 0.09, 0.14);
      beep(at + 0.15, 247, 0.2, 0.14);
    },

    // Hamza OS
    // The button of the mouse, down and up.
    tick(at) {
      knock(at, near(3700, 0.04), 0.009, 0.8, { attack: 0.0006, send: 0.12 });
      knock(at + 0.001, 1500, 0.016, 0.7, { q: 2.5, send: 0.12 });
      knock(at + 0.062, near(4400, 0.04), 0.007, 0.5, { attack: 0.0006, send: 0.12 });
    },
    open(at) {
      ring(at + 0.05, 72, 0.16, 0.16);
      ring(at + 0.11, 79, 0.34, 0.16);
    },
    close(at) {
      ring(at + 0.05, 76, 0.14, 0.14);
      ring(at + 0.1, 67, 0.28, 0.15);
    },
    hide: (at) => ring(at + 0.05, 67, 0.22, 0.15, { bright: 1 }),
    // The greeting of the desktop: a warm chord, one string after the other.
    hello(at, note, pan, back) {
      if (back) return effects.bye(at);
      [48, 55, 64, 67, 71, 74].forEach((note, i) =>
        ring(at + i * 0.07, note, 1.9 - i * 0.08, 0.15, { pan: i * 0.16 - 0.4, bright: 1.2 })
      );
      ring(at + 0.56, 79, 1.7, 0.13, { ratio: 3.01, bright: 0.8 });
      ring(at + 0.74, 83, 1.5, 0.09, { ratio: 3.01, bright: 0.8, pan: 0.3 });
    },
    bye(at) {
      [79, 74, 67, 60].forEach((note, i) =>
        ring(at + i * 0.13, note, 0.9 + i * 0.12, 0.15, { pan: 0.3 - i * 0.2, bright: 1.1 })
      );
    },

    // The journey
    // Through the glass: a spark, and the picture breaks into pixels.
    glass(at, note, pan, back) {
      tone(at, 96, 0.5, 0.5, { bend: 44, attack: 0.01 });
      knock(at, back ? 5200 : 1300, 0.42, 0.34, { bend: back ? 1100 : 6400, q: 1, attack: 0.04 });
      crackle(at, 0.55, 18, 0.5);
      for (let i = 0; i < 9; i++)
        tone(at + 0.03 + i * 0.034, hertz(76 + Math.floor(rand() * 5) * 5), 0.03, 0.035 * (1 - i / 12), {
          type: 'square',
          pan: rand() * 1.4 - 0.7,
          send: 0.6,
        });
    },
    // The six groups of parts on the board switch on, each one a step higher.
    relay(at, note) {
      const high = [60, 62, 64, 67, 69, 72][note] ?? 64;
      knock(at, 2500, 0.012, 0.6, { attack: 0.0007 });
      knock(at + 0.002, 880, 0.04, 0.75, { q: 3 });
      tone(at + 0.002, 310, 0.04, 0.2, { bend: 210 });
      knock(at + 0.021, 3200, 0.01, 0.25);
      ring(at + 0.03, high, 0.6, 0.15);
      ring(at + 0.1, high + 7, 0.5, 0.09);
    },
    // A single chip is chosen.
    pick(at, note) {
      knock(at, 3000, 0.01, 0.8);
      ring(at + 0.008, 67 + ((note * 5) % 12), 0.4, 0.2);
    },
    // Electricity runs along the copper.
    chips(at, note) {
      for (let i = 0; i < 12; i++)
        knock(at + i * 0.028 + rand() * 0.008, 1900 + rand() * 2400, 0.009, 0.36 * (1 - i / 18), {
          q: 3,
          pan: i / 8 - 0.7,
        });
      ring(at + 0.04, note > 6 ? 55 : 48, 0.8, 0.2, { bright: 2.4 });
    },
    latch(at) {
      knock(at, 1500, 0.02, 0.7);
      knock(at + 0.003, 430, 0.1, 0.9, { q: 3 });
      tone(at + 0.003, 104, 0.2, 0.42, { bend: 60 });
      [412, 977, 1530, 2210].forEach((frequency, i) =>
        tone(at + 0.003, frequency, 0.42 - i * 0.08, 0.06 / (1 + i * 0.6), { send: 0.7 })
      );
    },
    // The computer dials in.
    charge(at) {
      beep(at, 2100, 0.16, 0.07);
      replay(carrier, at + 0.18, 0.4, 0.2, { into: speaker, from: rand() });
      knock(at + 0.44, 1700, 0.5, 0.36, { q: 0.8, attack: 0.05 });
      whirr(at + 0.1, 0.9, 50, 130, 0.16);
    },
    spin(at) {
      whirr(at, 0.85, 120, 46, 0.3);
      steps(at + 0.32, 5, 0.018, 190, 0.4);
      ring(at + 0.05, 64, 0.9, 0.12);
      ring(at + 0.12, 71, 0.9, 0.1);
    },
    // One disk goes behind the others, the next comes to the front.
    shuffle(at, note) {
      const high = 1 + note * 0.05;
      knock(at, 1700 * high, 0.13, 0.3, { bend: 3300 * high, q: 0.9, attack: 0.05, pan: -0.25 });
      knock(at + 0.12, 1500 * high, 0.024, 0.7, { q: 2.2, pan: 0.1 });
      tone(at + 0.12, 300 * high, 0.05, 0.2, { bend: 210, pan: 0.1 });
      knock(at + 0.17, 2500 * high, 0.014, 0.3, { q: 3, pan: 0.15 });
    },
    feed(at) {
      replay(motor, at, 0.42, 0.42, { rate: 1.35 });
      knock(at + 0.44, 1100, 0.04, 0.6, { q: 2 });
      tone(at + 0.44, 170, 0.07, 0.24, { bend: 110 });
    },
    // One line. The head writes in both directions.
    print(at, note) {
      const way = note % 2 ? -1 : 1,
        hold = 0.2 + rand() * 0.06;
      replay(needles, at, hold, 0.42, { rate: near(1, 0.03), from: rand() * 1.1, pan: 0.18 * way });
      replay(motor, at + hold, 0.035, 0.3, { rate: 1.6, pan: -0.2 * way });
    },
    carriage(at) {
      knock(at, 900, 0.17, 0.3, { bend: 2400, q: 1.6, attack: 0.03 });
      replay(motor, at, 0.17, 0.22, { rate: 2.1 });
      knock(at + 0.17, 1300, 0.03, 0.75, { q: 2, pan: -0.35 });
      tone(at + 0.17, 210, 0.06, 0.26, { bend: 140, pan: -0.35 });
    },
    message(at) {
      beep(at, 988, 0.09);
      beep(at + 0.11, 1319, 0.2);
    },
    paper(at) {
      knock(at, 2600, 0.26, 0.3, { bend: 5200, q: 0.6, attack: 0.07, pan: -0.15 });
      crackle(at + 0.03, 0.25, 12, 0.22, { q: 1 });
      knock(at + 0.24, 1300, 0.05, 0.26, { q: 1 });
    },
  };

  // Follows the journey ----------------------------------------------------
  let before = null;
  const play = (name, note = 0, pan = 0, back = false, late = 0) =>
    effects[name]?.(context.currentTime + 0.004 + late, note, pan, back);
  return {
    names: Object.keys(effects),
    play,
    volume(value, time = 0.1) {
      if (!value) before = null;
      ease(output.gain, value * 0.8, time);
    },
    update(s, speed) {
      const now = air(s, speed),
        silent = (value) => (value < 0.002 ? 0 : value);
      ease(rush.level, silent(now.rush) * 0.5);
      ease(rush.frequency, 320 + now.rush * 700);
      ease(line.level, silent(now.shaft) * 0.5);
      ease(line.frequency, 380 * 5 ** now.climb);
      ease(data.level, silent(now.shaft) * 0.075);
      ease(data.frequency, 700 * 3 ** now.climb);
      ease(data.rate, 0.6 + now.climb * 0.9);
      ease(paper.level, silent(now.paper) * 0.3, 0.05);
      ease(paper.rate, 0.55 + Math.min(1.2, Math.abs(speed) * 0.45));
      const back = before !== null && s < before,
        list = before === null ? [] : cues(before, s, speed);
      if (back) list.reverse();
      // Several at once would be one loud bang.
      list.slice(0, 4).forEach(({ name, note }, i) => play(name, note, 0, back, i * 0.045));
      before = s;
    },
    dispose() {
      [rush, line, data, paper].forEach(({ source }) => source.stop());
      output.disconnect();
    },
  };
}
