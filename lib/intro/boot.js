import { cursor, LEFT, TITLE } from './letters.js';
import { WIDE } from './terminal.js';
import { clamp, DEPART, range } from './timeline.js';

// What the display of the computer shows. Every function here returns the whole picture
// for a moment, so any moment can be drawn directly.

// The computer starts when the visitor arrives. These are seconds after that.
export const TUBE = 0.55;
const TEXT = 1.05,
  COMMAND = 2.15,
  KEY = 0.045,
  CLEAR = 2.72;
export const TYPING = 2.82;
const PACE = 0.055,
  NAME = 'portfolio',
  LETTERS = TITLE.join('').length;
export const STARTED = TYPING + LETTERS * PACE + 0.05;
const BLINK = 1.06;
// A disk is read. These are seconds after it was picked up.
export const LOAD = { clear: 0.24, type: 0.34, pace: 0.05, read: 1.02, open: 1.62 };
// The line for what the visitor types, and how much fits.
const PROMPT = 5;
export const LONGEST = 18;

// What is left of a movement which slows down towards its end.
const rest = (done) => (1 - done) ** 3;
// Phosphor needs a moment to go dark.
const fading = (t) => (t < 0 ? 1 : Math.exp(-t / 0.05));

export const place = (line) => 14 + line * 13;
const after = ({ line, text }) => ({ x: LEFT + text.length * WIDE, y: place(line) + 1, w: 6, h: 9 });

export function boot(t) {
  const lines = [],
    write = (from, line, text, warm) => t >= from && lines.push({ line, text, warm });
  const disk = t > 1.68 && t < 2 ? 1 : t > 2.6 && t < 2.8 ? 0.8 : 0;
  const fade = fading(t - CLEAR);
  if (fade > 0.02) {
    const memory = Math.min(640, 64 * Math.ceil((t - 1.2) / 0.042));
    write(TEXT, 0, 'HAMZA OS 1.0', true);
    write(1.2, 2, `MEMORY  ${String(memory).padStart(3, '0')}K${t > 1.64 ? '  OK' : ''}`);
    write(1.68, 3, `DRIVE A:${t > 1.98 ? '      OK' : ''}`);
    write(2.04, PROMPT, 'A:\\>' + NAME.slice(0, Math.max(0, Math.floor((t - COMMAND) / KEY))));
  }
  const title = clamp(Math.floor((t - TYPING) / PACE), 0, LETTERS);
  // The block stays lit while something is written, then it blinks.
  const beat = t > STARTED ? (t - STARTED) % BLINK : 0;
  const line = title < TITLE[0].length ? 0 : 1;
  return {
    lines,
    fade,
    title,
    bright: 1,
    lamp: range(t, 0.3, 0.36),
    disk,
    // The beam first draws a bright line, which then opens to the whole picture.
    wide: 1 - rest(range(t, TUBE, TUBE + 0.2)),
    high: 0.012 + 0.988 * (1 - rest(range(t, TUBE + 0.17, TUBE + 0.44))),
    flash: t < TUBE ? 0 : rest(range(t, TUBE + 0.14, TUBE + 0.62)),
    sway: t < TUBE ? 0 : 0.03 * (1 - range(t, TUBE + 0.2, TUBE + 0.75)),
    on: range(t, TUBE, TUBE + 0.25),
    block: {
      ...(t < TYPING
        ? after(lines.at(-1) || { line: 0, text: '' })
        : cursor(line, title - line * TITLE[0].length)),
      light: t < TEXT || (t >= CLEAR && t < TYPING) ? 0 : beat < 0.58 ? 1 : Math.exp((0.58 - beat) / 0.06),
    },
  };
}

// What can be heard while it starts: the second, the sound and its note.
const NOISES = [
  [TUBE, 'tube'],
  [TEXT, 'beep'],
  ...Array.from({ length: 10 }, (_, i) => [1.2 + 0.042 * i, 'count', i]),
  [1.68, 'seek'],
  [2.6, 'seek', 1],
];
// Between two moments. Whoever skips a part of the start hears only that the tube comes on.
export const noises = (from, to) =>
  NOISES.filter(([at, name]) => at > from && at <= to && (name === 'tube' || to - from < 0.5));

// The picture falls together into a line and then into a dot. `view` is what the
// display showed when the power went, `t` seconds ago.
export const DARK = 0.5;
export const shut = (view, t) => ({
  ...view,
  lamp: 0,
  disk: 0,
  sway: 0,
  high: Math.min(view.high, 0.012 + 0.988 * rest(range(t, 0, 0.13))),
  wide: Math.min(view.wide, rest(range(t, 0.1, 0.34))),
  flash: view.on * 0.9 * range(t, 0.03, 0.12) * (1 - range(t, 0.24, 0.46)),
  on: view.on * (1 - range(t, 0.2, 0.44)),
});

// A disk is read: the page is cleared, its name typed, and then the drive runs.
export function load(view, name, t) {
  if (t < LOAD.clear) return view;
  const lines = [
    { line: 0, text: 'A:\\>' + name.slice(0, Math.max(0, Math.floor((t - LOAD.type) / LOAD.pace))) },
  ];
  if (t >= LOAD.read)
    lines.push({
      line: 2,
      text: 'LOADING' + '.'.repeat(clamp(Math.ceil((t - LOAD.read) / 0.045), 0, 12)),
      warm: true,
    });
  const bright = view.bright * fading(t - LOAD.clear);
  return {
    ...view,
    lines: t < LOAD.type ? [] : lines,
    fade: 1,
    bright,
    title: bright > 0.02 ? view.title : 0,
    disk: t < LOAD.read ? 0 : Math.sin(t * 43) > -0.7 ? 1 : 0.25,
    block: { ...after(lines.at(-1)), light: t < LOAD.type ? 0 : 1 },
  };
}

// What the visitor types stands on a line of its own below the title.
export const prompt = (view, text, light = 1) => {
  const line = { line: PROMPT, text };
  return { ...view, lines: [line], fade: light, block: { ...after(line), light: view.block.light } };
};

// While the visitor comes back out of the display, it announces the letter which follows them.
const NEWS = '1 NEW MESSAGE',
  READ = { from: DEPART + 0.42, to: DEPART + 0.86 };
// Where its letters appear along the scroll.
export const MESSAGE = [...NEWS].flatMap((letter, i) =>
  letter === ' ' ? [] : [READ.from + ((READ.to - READ.from) * (i + 1)) / NEWS.length]
);
export function inbox(view, s) {
  const typed = Math.floor(clamp((s - READ.from) / (READ.to - READ.from), 0, 1) * NEWS.length);
  return typed ? prompt(view, NEWS.slice(0, typed)) : view;
}

// The characters which are struck at a moment. The keys move with them.
const strikes = (text, from, pace, t) =>
  [...text].filter((_, i) => Math.abs(t - from - (i + 0.8) * pace) < 0.042);
export const struck = (t) => [
  ...strikes(NAME + '\n', COMMAND, KEY, t),
  ...strikes(TITLE.join(''), TYPING, PACE, t),
];
export const loading = (name, t) => strikes(name + '\n', LOAD.type, LOAD.pace, t);
