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
  STOPS,
} from './timeline.js';

// Which sound effects the journey makes. There is no music: a visitor who stops
// scrolling hears nothing. Everything here is a plain function of the scroll, so
// it runs backwards as well as forwards. `sound.js` turns it into tones.

const { finale } = CHAPTERS;

// How much of the shaft is around the camera.
const inside = curve([
  [DIVE + 0.3, 0],
  [MOUTH, 0.75],
  [EXIT - 0.2, 1],
  [EXIT + 0.12, 0],
]);

// The air which passes the camera, from 0 to 1. `speed` is in screens per second.
export function air(s, speed) {
  const pace = Math.abs(speed),
    shaft = clamp(inside(s), 0, 1);
  return {
    // The shaft has a sound of its own, so the open air steps back there.
    rush: clamp(pace / 6, 0, 1) ** 1.4 * (1 - 0.6 * shaft),
    shaft: shaft * clamp(pace / 1.2, 0, 1),
    // The shaft rises in pitch on the way through.
    climb: range(s, DIVE + 0.3, EXIT),
  };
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
