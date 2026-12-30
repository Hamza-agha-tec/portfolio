import { MESSAGE } from './boot.js';
import {
  CHAPTERS,
  clamp,
  CONTACT,
  curve,
  DESK,
  DIVE,
  EXIT,
  FEED,
  GATE,
  LEAVE,
  MOUTH,
  range,
  SHOWS,
  STEP,
  STOPS,
} from './timeline.js';

// Which sound effects the journey makes. There is no music: a visitor who stops
// scrolling hears nothing. Everything here is a plain function of the scroll, so
// it runs backwards as well as forwards. `sound.js` turns it into sound. What the
// computer on the desk does by itself is told by `play.js`.

const { finale } = CHAPTERS;
const SHEET = SHOWS.length - 3; // The first of the three sheets in the printer
const LINES = 7; // How often the print head runs across a sheet

// How much of the shaft is around the camera.
const inside = curve([
  [DIVE + 0.3, 0],
  [MOUTH, 0.75],
  [EXIT - 0.2, 1],
  [EXIT + 0.12, 0],
]);
// Whether the paper moves.
function feeding(s) {
  const at = (s - SHOWS[SHEET]) / STEP,
    part = at - Math.floor(at);
  if (at < 0 || at > 2) return 0;
  return range(part, FEED[0], FEED[0] + 0.08) * (1 - range(part, FEED[1] - 0.08, FEED[1]));
}

// What is heard for as long as the visitor moves, from 0 to 1. `speed` is in
// screens per second.
export function air(s, speed) {
  const pace = Math.abs(speed),
    shaft = clamp(inside(s), 0, 1);
  return {
    // The shaft has a sound of its own, so the open air steps back there.
    rush: clamp(pace / 6, 0, 1) ** 1.4 * (1 - 0.6 * shaft),
    shaft: shaft * clamp(pace / 1.2, 0, 1),
    // The shaft rises in pitch on the way through.
    climb: range(s, DIVE + 0.3, EXIT),
    paper: feeding(s) * clamp(pace / 1.6, 0, 1),
  };
}

// Single sounds at fixed positions. `note` tells similar ones apart.
export const CUES = [
  { at: DESK, name: 'hello' },
  { at: GATE.at, name: 'glass' },
  { at: 7.4, name: 'chips', note: 6 },
  ...STOPS.slice(4, 10).map((at, note) => ({ at: at - 0.18, name: 'relay', note })),
  { at: finale + 0.14, name: 'chips', note: 7 },
  { at: DIVE + 0.18, name: 'latch' },
  { at: DIVE + 0.47, name: 'charge' },
  { at: EXIT - 0.04, name: 'spin' },
  ...SHOWS.slice(0, SHEET).map((at, note) => ({ at: at - 0.36, name: 'shuffle', note })),
  { at: SHOWS[SHEET] - 0.42, name: 'feed' },
  ...[0, 1].flatMap((sheet) => [
    ...Array.from({ length: LINES }, (_, i) => ({
      at: SHOWS[SHEET + sheet] + STEP * (FEED[0] + ((FEED[1] - FEED[0]) * (i + 0.5)) / LINES),
      name: 'print',
      note: i,
    })),
    { at: SHOWS[SHEET + sheet] + STEP * (FEED[1] + 0.03), name: 'carriage' },
  ]),
  { at: LEAVE + 0.12, name: 'glass', note: 1 },
  ...MESSAGE.map((at, note) => ({ at, name: 'letter', note })),
  { at: CONTACT - 0.64, name: 'message' },
  { at: CONTACT - 0.4, name: 'paper' },
];
// The cues between two positions, in either direction. Someone who jumps far
// ahead hears the air rush by, and not every cue on the way.
export function cues(from, to, speed = 0) {
  if (Math.abs(speed) > 7 || Math.abs(to - from) > 0.9) return [];
  const [a, b] = from < to ? [from, to] : [to, from];
  return CUES.filter(({ at }) => at > a && at <= b);
}
