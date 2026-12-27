import {
  CHAPTERS,
  CLEAR,
  CONTACT,
  curve,
  DIVE,
  EXIT,
  GATE,
  LEAVE,
  MOUTH,
  narrow,
  ORBIT,
  SHOWS,
} from './timeline.js';

// How the lens treats each part of the journey. Like the camera paths, all of
// it follows from the scroll position alone.
const glow = curve([
  [0, 0.62],
  [1.2, 0.85],
  [2.4, 1.15],
  [3.4, 1.1],
  [4, 0.75],
  [4.5, 0.5],
  [6.2, 0.55],
  [GATE.at, 1.1],
  [7.5, 0.8],
  [CHAPTERS.finale, 0.75],
  [DIVE, 0.9],
  [MOUTH, 1.25],
  [EXIT - 0.15, 1.1],
  [SHOWS[0] - 0.3, 0.6],
  [LEAVE, 0.62],
  [LEAVE + 0.7, 0.95],
  [ORBIT, 0.4],
  [CLEAR, 0.6],
  [CONTACT, 0.72],
]);
// Only what is brighter than this shines, from 0 to 1.
const floor = curve([
  [0, 0.78],
  [2, 0.62],
  [3.6, 0.6],
  [4.4, 0.72],
  [6.2, 0.72],
  [7, 0.66],
  [EXIT, 0.66],
  [SHOWS[0], 0.8],
  [LEAVE, 0.8],
  [LEAVE + 0.6, 0.62],
  [ORBIT - 0.2, 0.92],
  [CLEAR, 0.8],
  [CONTACT, 0.8],
]);
// Softness outside the subject, in thousandths of the height of the frame.
const soft = curve([
  [7.6, 0],
  [CHAPTERS.skills + 0.25, 5],
  [CHAPTERS.finale - 0.3, 5],
  [CHAPTERS.finale + 0.3, 0],
  [LEAVE + 0.2, 0],
  [LEAVE + 0.75, 5],
  [ORBIT - 0.5, 4],
  [ORBIT - 0.15, 0],
]);
// How far moving forwards stretches the frame, and splits its colors.
const rush = curve([
  [0.5, 0],
  [1.3, 1],
  [3.5, 1],
  [4.3, 0.15],
  [6.1, 0.2],
  [GATE.at - 0.1, 1],
  [7.2, 0.8],
  [7.6, 0.2],
  [DIVE + 0.3, 0.2],
  [MOUTH, 1.2],
  [EXIT - 0.1, 1.2],
  [EXIT + 0.35, 0.25],
  [LEAVE + 0.3, 0.3],
  [LEAVE + 0.8, 0.9],
  [CLEAR, 0.9],
  [CONTACT - 0.6, 0.3],
]);
const split = curve([
  [6.4, 0],
  [GATE.at - 0.06, 1],
  [GATE.at + 0.12, 0.7],
  [7.3, 0],
  [DIVE + 0.35, 0],
  [MOUTH + 0.05, 0.6],
  [EXIT - 0.1, 0.35],
  [EXIT + 0.25, 0],
]);

export function mood(s, aspect) {
  const tall = narrow(aspect),
    city = s > LEAVE;
  return {
    glow: glow(s),
    floor: floor(s),
    soft: soft(s) * (1 - 0.4 * tall),
    rush: rush(s),
    split: split(s),
    // The subject: its center and half its size, as parts of the frame.
    subject: city
      ? [0.5, 0.46, 1.4, 0.2]
      : [0.5 + 0.2 * (1 - tall), 0.5 + 0.13 * tall, 0.3 + 0.3 * tall, 0.42 - 0.08 * tall],
  };
}
