import {
  CHAPTERS,
  clamp,
  CONTACT,
  curve,
  DIVE,
  EXIT,
  GATE,
  LEAVE,
  MOUTH,
  ORBIT,
  range,
  SHOWS,
  STEP,
  STOPS,
} from './timeline.js';

// What the journey sounds like at each scroll position. Everything here is a
// plain function of the scroll, so it runs backwards as well as forwards.
// `sound.js` turns it into tones.

const { intro, flight, home, core, finale } = CHAPTERS;

// Layers, from 0 to 1.
const LAYERS = {
  pad: [
    [0, 0.8],
    [flight, 0.7],
    [home, 0.5],
    [GATE.at, 0.75],
    [core, 0.6],
    [finale, 0.8],
    [MOUTH, 0.45],
    [EXIT, 0.7],
    [LEAVE, 0.7],
    [ORBIT, 0.9],
    [CONTACT, 1],
  ],
  // How open the pad sounds.
  bright: [
    [0, 0.25],
    [1.4, 0.55],
    [flight, 0.45],
    [home, 0.12],
    [6.4, 0.16],
    [GATE.at, 0.8],
    [core, 0.45],
    [finale, 0.6],
    [MOUTH, 0.9],
    [SHOWS[0], 0.4],
    [LEAVE, 0.4],
    [ORBIT, 0.75],
    [CONTACT, 0.5],
  ],
  // The street: traffic far below, and rain which the window shuts out.
  city: [
    [1, 0],
    [2.3, 0.8],
    [3.6, 1],
    [home, 0.22],
    [6.2, 0.12],
    [GATE.at, 0],
    [LEAVE, 0],
    [28.3, 0.9],
    [ORBIT - 0.3, 0.2],
    [ORBIT, 0],
  ],
  rain: [
    [2.4, 0],
    [3.3, 0.8],
    [3.9, 0.8],
    [home, 0.16],
    [6.4, 0.1],
    [GATE.at, 0],
    [LEAVE, 0],
    [28.2, 0.5],
    [28.8, 0],
  ],
  // Notes which run through the circuits.
  notes: [
    [6.6, 0],
    [core, 0.7],
    [finale, 0.8],
    [DIVE, 0.5],
    [MOUTH, 1],
    [EXIT, 0.35],
    [SHOWS[0], 0.3],
    [LEAVE, 0.3],
    [ORBIT, 0],
    [30.4, 0.25],
    [CONTACT, 0.4],
  ],
  shaft: [
    [DIVE + 0.3, 0],
    [MOUTH, 0.75],
    [EXIT - 0.2, 1],
    [EXIT + 0.12, 0],
  ],
  wind: [
    [0, 0.1],
    [1.2, 0.35],
    [flight, 0.6],
    [home, 0.05],
    [LEAVE, 0],
    [28.5, 0.7],
    [ORBIT - 0.15, 1],
    [30.2, 0.12],
    [CONTACT, 0.08],
  ],
};
const layers = Object.entries(LAYERS).map(([name, keys]) => [name, curve(keys)]);

export function mix(s, speed = 0) {
  const out = {};
  for (const [name, at] of layers) out[name] = clamp(at(s), 0, 1);
  // Moving fast is heard as air, except where the shaft already makes it.
  out.rush = clamp(Math.abs(speed) / 6, 0, 1) ** 1.4 * (1 - 0.6 * out.shaft);
  // The shaft rises by an octave on the way through.
  out.climb = range(s, DIVE + 0.3, EXIT);
  return out;
}

// Chords, as MIDI notes from low to high.
const minor = [38, 45, 53, 57, 64],
  street = [34, 46, 53, 57, 62],
  room = [41, 48, 57, 60, 67],
  high = [45, 52, 55, 59, 64],
  wide = [36, 48, 55, 59, 64],
  open = [43, 50, 57, 59, 62],
  tense = [40, 47, 52, 57, 59],
  lift = [43, 50, 53, 58, 65],
  dawn = [38, 45, 54, 57, 64];
const HARMONY = [
  [intro, minor],
  [1.7, street],
  [4, room],
  [GATE.at - 0.2, high],
  ...STOPS.slice(3, 9).map((at, i) => [at - 0.5, [high, room, wide, open, high, street][i]]),
  [finale - 0.3, minor],
  [DIVE + 0.1, tense],
  ...SHOWS.map((at, i) => [at - STEP / 2, [room, open, high, wide, room, minor, street, wide][i]]),
  [LEAVE + 0.1, lift],
  [ORBIT - 0.2, room],
  [CONTACT - 0.9, dawn],
];
export function chord(s) {
  let i = 0;
  while (i < HARMONY.length - 1 && HARMONY[i + 1][0] <= s) i++;
  return HARMONY[i][1];
}

// Single sounds at fixed positions. `note` shifts their pitch.
export const CUES = [
  { at: 1.42, name: 'shatter' },
  { at: 3.98, name: 'door' },
  { at: GATE.at, name: 'portal' },
  ...STOPS.slice(3, 9).map((at, i) => ({ at: at - 0.18, name: 'chime', note: [0, 3, 5, 7, 10, 12][i] })),
  { at: finale + 0.14, name: 'pulse' },
  { at: DIVE + 0.18, name: 'unlock' },
  { at: DIVE + 0.47, name: 'pulse', note: 5 },
  { at: EXIT - 0.04, name: 'arrive' },
  ...SHOWS.map((at, i) => ({ at: at - 0.36, name: 'build', note: [0, 2, 4, 7, 9, 5, 7, 12][i] })),
  { at: LEAVE + 0.16, name: 'arrive', note: -5 },
  { at: ORBIT, name: 'pulse', note: -2 },
  { at: CONTACT - 0.12, name: 'home' },
];
// The cues between two positions, in either direction. Someone who jumps far
// ahead hears the air rush by, and not every cue on the way.
export function cues(from, to, speed = 0) {
  if (Math.abs(speed) > 7 || Math.abs(to - from) > 0.9) return [];
  const [a, b] = from < to ? [from, to] : [to, from];
  return CUES.filter(({ at }) => at > a && at <= b);
}
