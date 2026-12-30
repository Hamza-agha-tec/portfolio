import * as T from 'three';

// The computer of the opening: a tube monitor on a flat case, and a keyboard
// with separate keys. Everything goes into one mesh, made by `solid.js`.

const SHELL = { color: 0xb3946a },
  FRONT = { color: 0xb99b72 },
  INSET = { color: 0x96784f },
  SHADE = { color: 0x664c31 },
  DARK = { color: 0x1c120c },
  POWER = { color: 0x84ff2c, glow: 1, kind: 8 },
  ACCESS = { color: 0x84ff2c, glow: 1, kind: 9 };
const CAP = { color: 0xb89d76, kind: 4 },
  SIDE = { color: 0x8f7450, kind: 4 };

// The glass sits in the front of the monitor. `z` is the depth of its edge, and `swell`
// says how much the middle of every side bows outwards.
export const GLASS = { y: 1.6, z: 0.05, width: 1.98, height: 1.29, corner: 0.2, swell: 0.065 };
export const KEYBOARD = { y: 0.092, z: 1.23, tilt: 0.095, width: 2.74 };
export const KEY = { bottom: 0.076, high: 0.108, deep: 0.125 };
export const TRAVEL = 0.05; // How far a key goes down
// The drive: the place of its slot, on the front of the case.
export const SLOT = { x: 0.75, y: 0.28, z: 0.335 };
export const SWITCH = { x: 0.85, y: 0.695, z: 0.166, width: 0.13, height: 0.07 };

// A rounded rectangle whose sides swell, as on the tubes of the time.
function outline(w, h, r, swell) {
  const points = [],
    x = w / 2 - r,
    y = h / 2 - r;
  for (const [cx, cy, turn] of [
    [x, y, 0],
    [-x, y, 1],
    [-x, -y, 2],
    [x, -y, 3],
  ]) {
    for (let k = 0; k <= 6; k++) {
      const a = (turn + k / 6) * (Math.PI / 2);
      points.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    // The straight part up to the next corner.
    const [ax, ay] = points.at(-1),
      long = turn % 2 ? 2 * y : 2 * x,
      [dx, dy] = [
        [-1, 0],
        [0, -1],
        [1, 0],
        [0, 1],
      ][turn];
    for (let k = 1; k < 7; k++) points.push([ax + (dx * long * k) / 7, ay + (dy * long * k) / 7]);
  }
  return points.map(([px, py]) => [
    px * (1 + swell * (1 - ((2 * py) / h) ** 2)),
    py * (1 + swell * 1.3 * (1 - ((2 * px) / w) ** 2)),
  ]);
}

// A smooth skin over a row of outlines. Each one is [width, height, corner,
// swell, y, z, color, light].
function skin(rings) {
  const position = [],
    tint = [],
    index = [],
    paint = new T.Color();
  let across = 0;
  rings.forEach(([w, h, r, swell, y, z, color, light = 1], i) => {
    const line = outline(w, h, r, swell);
    across = line.length;
    paint.set(color).multiplyScalar(light);
    for (const [px, py] of line) {
      position.push(px, py + y, z);
      tint.push(paint.r, paint.g, paint.b);
    }
    if (!i) return;
    for (let k = 0; k < across; k++) {
      const c = i * across + k,
        d = i * across + ((k + 1) % across),
        a = c - across,
        b = d - across;
      index.push(a, b, c, b, d, c);
    }
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute('tint', new T.Float32BufferAttribute(tint, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function monitor(s) {
  const shell = SHELL.color,
    front = FRONT.color,
    { y, z, width, height, corner, swell } = GLASS;
  s.add(
    skin([
      [1.36, 1.04, 0.14, 0.01, 1.6, -1.7, shell, 0.5],
      [1.5, 1.18, 0.16, 0.012, 1.6, -1.66, shell],
      [2.08, 1.58, 0.2, 0.014, 1.56, -1.02, shell],
      [2.34, 1.74, 0.2, 0.014, 1.53, -0.5, shell],
      [2.36, 1.75, 0.2, 0.014, 1.53, -0.4, shell, 0.8],
      [2.33, 1.72, 0.2, 0.014, 1.53, -0.385, shell, 0.24],
      [2.5, 1.86, 0.2, 0.014, 1.52, -0.38, shell, 0.3],
      [2.57, 1.92, 0.19, 0.014, 1.52, -0.36, shell],
      [2.62, 1.96, 0.18, 0.014, 1.52, -0.3, shell],
      [2.66, 1.98, 0.17, 0.014, 1.52, 0.06, front],
      [2.65, 1.975, 0.17, 0.014, 1.52, 0.11, front],
      [2.61, 1.945, 0.165, 0.014, 1.52, 0.147, front],
      [2.55, 1.9, 0.16, 0.014, 1.52, 0.16, front],
      [2.225, 1.505, 0.2, 0.05, y, 0.163, front],
      [2.19, 1.47, 0.2, 0.053, y, 0.155, front],
      [2.16, 1.44, 0.205, 0.056, y, 0.135, front, 0.92],
      [width + 0.05, height + 0.05, corner + 0.01, swell, y, z + 0.03, INSET.color, 0.62],
      [width + 0.02, height + 0.02, corner, swell, y, z + 0.018, DARK.color, 0.8],
      [width - 0.03, height - 0.03, corner, swell, y, z - 0.03, DARK.color, 0.5],
    ]),
    {}
  );
  // Cooling slots, in the chin and along the top.
  for (let j = 0; j < 14; j++)
    s.box(DARK, -0.674 + j * 0.039, 0.692, 0.158, 0.017, 0.092, 0.012, { round: 0.005 });
  for (let j = 0; j < 9; j++) s.box(DARK, 0, 2.398 - j * 0.011, -0.56 - j * 0.052, 1.5, 0.02, 0.02);
  // The badge and the power lamp.
  s.box(SHADE, -1.046, 0.695, 0.16, 0.156, 0.156, 0.014, { round: 0.006 });
  s.box(FRONT, -1.046, 0.695, 0.166, 0.138, 0.138, 0.016, { round: 0.007 });
  for (const x of [-1.077, -1.015]) s.box(DARK, x, 0.695, 0.172, 0.021, 0.09, 0.008);
  s.box(DARK, -1.046, 0.695, 0.172, 0.05, 0.02, 0.008);
  s.box(DARK, SWITCH.x, SWITCH.y, 0.158, SWITCH.width + 0.026, SWITCH.height + 0.026, 0.012, {
    round: 0.005,
  });
  s.box(DARK, 1.03, 0.695, 0.161, 0.13, 0.05, 0.014, { round: 0.006 });
  s.box(POWER, 1.03, 0.695, 0.167, 0.1, 0.025, 0.012, { round: 0.004 });
}

function drive(s) {
  s.at(SLOT.x, SLOT.y - 0.045, SLOT.z, () => {
    s.box(SHADE, 0, 0, 0, 0.87, 0.27, 0.012);
    s.box(INSET, 0, 0, 0.006, 0.845, 0.248, 0.014, { round: 0.006 });
    // The slot, the hollow for a finger and the button.
    s.box(DARK, 0, 0.045, 0.012, 0.77, 0.042, 0.012);
    s.box(SHADE, 0, 0.075, 0.012, 0.24, 0.05, 0.012, { round: 0.005 });
    s.box(SHADE, 0, -0.018, 0.012, 0.21, 0.098, 0.01, { round: 0.004 });
    s.box(INSET, 0, 0.018, 0.018, 0.18, 0.04, 0.02, { round: 0.006 });
    s.box(SHADE, 0.27, -0.066, 0.012, 0.145, 0.066, 0.014, { round: 0.004 });
    s.box(FRONT, 0.27, -0.066, 0.02, 0.128, 0.05, 0.026, { round: 0.007 });
    s.box(ACCESS, -0.3, -0.066, 0.012, 0.05, 0.016, 0.012);
  });
}

export function computer(s) {
  s.box(DARK, 0, 0.03, -0.66, 2.5, 0.06, 1.66);
  s.box(SHELL, 0, 0.236, -0.68, 2.66, 0.396, 1.76, { round: 0.04 });
  s.box(DARK, 0, 0.236, 0.205, 2.58, 0.33, 0.03);
  s.box(FRONT, 0, 0.236, 0.275, 2.67, 0.4, 0.12, { round: 0.032 });
  for (let j = 0; j < 5; j++) {
    s.box(DARK, -0.86, 0.137 + j * 0.043, 0.334, 0.62, 0.017, 0.008, { round: 0.003 });
    s.box(FRONT, -0.86, 0.125 + j * 0.043, 0.336, 0.62, 0.007, 0.008);
  }
  drive(s);
  // The swivel foot below the monitor.
  s.box(SHADE, 0, 0.462, -0.6, 2.1, 0.06, 1.24, { round: 0.02 });
  s.box(INSET, 0, 0.512, -0.56, 2.32, 0.068, 1.3, { round: 0.03 });
  monitor(s);
}

// The power button. It moves along z, and 0 is where it stands when it is pushed in.
export function button(s) {
  const { width, height } = SWITCH;
  s.box(FRONT, 0, 0, 0, width, height, 0.05, { round: 0.009 });
  s.box(SHADE, 0, 0, 0.0245, 0.008, height * 0.42, 0.003);
}

// The codes of the keys on a real keyboard. A dot is a key with its own character.
const CODES = [
  'Backquote . . . . . . . . . . Minus Backspace . . .',
  'Tab . . . . . . . . . . BracketLeft BracketRight . . .',
  'CapsLock . . . . . . . . . Semicolon Enter . . .',
  'ShiftLeft . . . . . . . Comma Period ShiftRight . NumpadDecimal NumpadEnter',
  'ControlLeft AltLeft Space AltRight ControlRight NumpadAdd NumpadSubtract NumpadMultiply',
].map((row) => row.split(' '));
// The case goes into `s` and the keys, which can move, into `caps`. Returns the place
// of every key, what is written on it and its code on a real keyboard.
export function* keyboard(s, caps) {
  const keys = [];
  const rows = [
    [' 1234567890-  789', [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2]],
    [' QWERTYUIOP   456', [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5]],
    [' ASDFGHJKL    123', [1.8, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.2]],
    [' ZXCVBNM      0. ', [2.2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.8]],
    ['                 ', [1.5, 1.5, 8, 1.5, 1.5]],
  ];
  const { bottom, high, deep } = KEY;
  function key(x, row, w, look, label, place) {
    const z = (row - 2) * 0.134;
    const first = caps.count;
    caps.box(look, x, bottom + high / 2, z, w - 0.012, high, deep, {
      round: 0.013,
      bend(p, n) {
        // Narrow at the top, which leans back and is hollow for a finger.
        const up = p.y / high + 0.5,
          inset = 0.019 * up;
        p.x -= Math.sign(p.x) * inset;
        p.z -= Math.sign(p.z) * inset * 0.85 + 0.007 * up;
        if (n.y > 0.8) n.set(n.x - (p.x / w) * 0.75, n.y, n.z - (p.z / deep) * 0.5);
      },
    });
    let code = CODES[row][place];
    if (code === '.') code = (place > 10 ? 'Numpad' : /\d/.test(label) ? 'Digit' : 'Key') + label;
    keys.push({ x, z, w, label, code, first, last: caps.count });
  }
  const tilted = (one, build) => one.at(0, KEYBOARD.y, KEYBOARD.z, build, 0, KEYBOARD.tilt);
  tilted(s, () => {
    s.box(FRONT, 0, 0, 0, KEYBOARD.width, 0.146, 0.88, { round: 0.04 });
    for (const [x, w] of [
      [-0.283, 1.99],
      [1.045, 0.46],
    ])
      s.box({ color: 0x5b432c, kind: 4 }, x, 0.068, 0, w, 0.02, 0.69, { round: 0.008 });
  });
  for (const [row, [labels, widths]] of rows.entries()) {
    yield;
    tilted(caps, () => {
      let left = -1.262;
      widths.forEach((units, k) => {
        const w = units * 0.1467;
        key(left + w / 2, row, w, units > 1 && units < 4 ? SIDE : CAP, labels[k], k);
        left += w;
      });
      for (let k = 0; k < 3; k++)
        key(
          0.9 + 0.1467 * k,
          row,
          0.1467,
          row === 4 || k + row === 2 ? SIDE : CAP,
          labels[14 + k],
          widths.length + k
        );
    });
  }
  yield;
  // The coiled cable, from the back of the keyboard to the case.
  const coil = [];
  for (let i = 0; i <= 330; i++) {
    const f = i / 330,
      a = f * 27 * 2 * Math.PI;
    coil.push(
      new T.Vector3(
        -1.2 - 0.47 * Math.sin(Math.PI * f) + 0.016 * Math.cos(a),
        0.082 + 0.062 * Math.cos(a),
        0.92 - f * 1.02 + 0.062 * Math.sin(a)
      )
    );
  }
  s.add(new T.TubeGeometry(new T.CatmullRomCurve3(coil), 460, 0.021, 6), INSET);
  return keys;
}
