import {
  CHAPTERS,
  CONTACT,
  curve,
  DEPART,
  DIVE,
  EXIT,
  GATE,
  LEAVE,
  MOUTH,
  narrow,
  SHOWS,
} from './timeline.js';

// How the lens treats each part of the journey. Like the camera paths, all of
// it follows from the scroll position alone.
const glow = curve([
  [0, 0.6],
  [6.2, 0.55],
  [GATE.at, 1.1],
  [7.5, 0.8],
  [CHAPTERS.finale, 0.75],
  [DIVE, 0.9],
  [MOUTH, 1.25],
  [EXIT - 0.15, 1.1],
  [SHOWS[0] - 0.3, 0.6],
  [LEAVE, 0.62],
  [LEAVE + 0.2, 1],
  [DEPART + 0.3, 0.7],
  [CONTACT, 0.7],
]);
// Only what is brighter than this shines, from 0 to 1.
const floor = curve([
  [0, 0.78],
  [6.2, 0.74],
  [7, 0.66],
  [EXIT, 0.66],
  [SHOWS[0], 0.8],
  [LEAVE, 0.78],
  [CONTACT, 0.76],
]);
// Softness outside the subject, in thousandths of the height of the frame.
const soft = curve([
  [7.6, 0],
  [CHAPTERS.skills + 0.25, 5],
  [CHAPTERS.finale - 0.3, 5],
  [CHAPTERS.finale + 0.3, 0],
]);
// How far moving forwards stretches the frame, and splits its colors.
const rush = curve([
  [0.5, 0],
  [2, 0.2],
  [6.1, 0.2],
  [GATE.at - 0.1, 1],
  [7.2, 0.8],
  [7.6, 0.2],
  [DIVE + 0.3, 0.2],
  [MOUTH, 1.2],
  [EXIT - 0.1, 1.2],
  [EXIT + 0.35, 0.25],
  [LEAVE - 0.2, 0.3],
  [LEAVE + 0.1, 0.9],
  [DEPART + 0.2, 0.2],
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
  [LEAVE - 0.1, 0],
  [LEAVE + 0.06, 0.8],
  [DEPART - 0.1, 0],
]);

export function mood(s, aspect) {
  const tall = narrow(aspect);
  return {
    glow: glow(s),
    floor: floor(s),
    soft: soft(s) * (1 - 0.4 * tall),
    rush: rush(s),
    split: split(s),
    // The subject: its center and half its size, as parts of the frame.
    subject: [0.5 + 0.2 * (1 - tall), 0.5 + 0.13 * tall, 0.3 + 0.3 * tall, 0.42 - 0.08 * tall],
  };
}
