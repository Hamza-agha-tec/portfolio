import * as T from 'three';
import { rng } from '../city/util.js';

// Furniture and objects for the apartment, in metres. Each builder adds parts
// to a `solid`, standing on y = 0 around its own origin.

// Surface patterns, drawn by the material in apartment.js.
export const KIND = { plank: 1, grain: 2, cloth: 3, rug: 4, cove: 5, metal: 6, tile: 7 };

const look = (color, gloss = 0, kind = 0, glow = 0) => ({ color, gloss, kind, glow });
export const LOOKS = {
  ink: look(0x2c2c36, 0.42),
  soot: look(0x1d1d26, 0.2),
  rubber: look(0x25252d, 0.08),
  steel: look(0x9298ac, 0.86, KIND.metal),
  chrome: look(0x3b3d4a, 1),
  walnut: look(0x7d5238, 0.34, KIND.grain),
  paper: look(0xcfc9c4, 0.02),
  ivory: look(0xd9d4d6, 0.4),
  slate: look(0x57546c, 0.02, KIND.cloth),
  violet: look(0x7a5fd0, 0.12),
  leaf: look(0x3f7d59, 0.22),
  moss: look(0x2c5f49, 0.22),
  clay: look(0xa9674c, 0.08),
  led: look(0x8a4dff, 0, 0, 1.9),
  ice: look(0x3fc4ff, 0, 0, 1.7),
  warm: look(0xffb36b, 0, 0, 2.6),
};
const L = LOOKS;
const tone = (from, changes) => ({ ...from, ...changes });
const blend = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t);

const disc = (s, look, x, y, z, radius, height, sides = 24, end = radius) =>
  s.add(new T.CylinderGeometry(end, radius, height, sides), look, x, y + height / 2, z);
const orb = (s, look, x, y, z, radius) => s.add(new T.SphereGeometry(radius, 12, 8), look, x, y, z);

const UNIT = 0.01905; // Distance between two keys.
const ROWS = [
  // Key widths. A negative number leaves a gap.
  [1, -0.25, 1, 1, 1, 1, -0.25, 1, 1, 1, 1, -0.25, 1, 1, 1, 1, -0.25, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1],
  [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5, 1],
  [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25, 1],
  [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.75, 1, 1],
  [1.25, 1.25, 1.25, 6.25, 1, 1, 1, 1, 1, 1],
];
export function keyboard(s) {
  const width = 16 * UNIT,
    depth = 6 * UNIT + 0.005;
  s.at(
    0,
    0.017,
    0,
    () => {
      s.box(L.soot, 0, 0, 0, width + 0.022, 0.02, depth + 0.02, { round: 0.006, cell: 0.06 });
      s.box(L.led, 0, -0.009, 0, width + 0.024, 0.003, depth + 0.022);
      for (let i = 0; i < 16; i++) {
        const color = blend(0x8a4dff, 0x35c0ff, i / 15);
        s.box({ color, glow: 1.4 }, (i - 7.5) * UNIT, 0.0104, 0, UNIT, 0.0008, depth - 0.004, { cell: 0.2 });
      }
      ROWS.forEach((row, r) => {
        let x = -width / 2;
        const z = -depth / 2 + (r + 0.5) * UNIT + (r ? 0.005 : 0);
        row.forEach((size, i) => {
          const w = Math.abs(size) * UNIT;
          if (size > 0) {
            const accent = (r === 0 && i === 0) || (r === 3 && size === 2.25);
            const color = accent
              ? 0x9a7bff
              : size !== 1 || r === 0 || x > width / 2 - 1.5 * UNIT
                ? 0x33323f
                : 0x4b495b;
            s.box({ color, gloss: 0.16 }, x + w / 2, 0.0165, z, w - 0.0024, 0.0085, UNIT - 0.0024, {
              cell: 0.2,
              bend(p) {
                if (p.y <= 0) return;
                p.x -= Math.sign(p.x) * 0.0019;
                p.z -= Math.sign(p.z) * 0.0019;
              },
            });
          }
          x += w;
        });
      });
      disc(s, L.steel, width / 2 - UNIT / 2, 0.011, -depth / 2 + UNIT / 2, 0.0082, 0.013, 18);
    },
    0,
    0.085
  );
  s.shadow(0, 0.015, 0, width + 0.02, 0.024, depth + 0.02);
}

export function mouse(s) {
  s.add(new T.SphereGeometry(1, 22, 14).scale(0.031, 0.031, 0.057), tone(L.ink, { gloss: 0.3 }), 0, 0.006, 0);
  s.box(tone(L.led, { glow: 1.4 }), 0, 0.0345, -0.025, 0.005, 0.006, 0.02, { round: 0.002 });
  s.shadow(0, 0.012, 0, 0.05, 0.02, 0.09);
}

export function mug(s) {
  const profile = [
    [0.001, 0.002],
    [0.036, 0],
    [0.04, 0.004],
    [0.0415, 0.03],
    [0.0415, 0.09],
    [0.04, 0.094],
    [0.038, 0.091],
    [0.037, 0.02],
    [0.001, 0.014],
  ].map(([x, y]) => new T.Vector2(x, y));
  s.add(new T.LatheGeometry(profile, 24), L.ivory);
  s.add(
    new T.TorusGeometry(0.025, 0.0048, 8, 18, Math.PI * 1.16),
    L.ivory,
    0.041,
    0.047,
    0,
    0,
    0,
    -Math.PI * 0.58
  );
  disc(s, look(0x3a1d10, 0.7), 0, 0.077, 0, 0.0375, 0.001, 28);
  disc(s, L.walnut, 0, -0.004, 0, 0.052, 0.005, 28);
  s.shadow(0, 0.046, 0, 0.066, 0.09, 0.066);
}

// An articulated lamp. Its head hangs at the returned point.
export function lamp(s) {
  const elbow = [-0.1, 0.33, 0.01],
    neck = [0.13, 0.52, 0.09],
    head = [0.165, 0.468, 0.1];
  disc(s, L.ink, 0, 0, 0, 0.085, 0.014, 32, 0.08);
  disc(s, L.steel, 0, 0.014, 0, 0.014, 0.016, 16);
  for (const z of [-0.012, 0.012]) {
    s.rod(L.ink, [0, 0.026, z], [elbow[0], elbow[1], elbow[2] + z], 0.0045);
    s.rod(L.ink, [elbow[0], elbow[1], elbow[2] + z], [neck[0], neck[1], neck[2] + z], 0.0045);
  }
  s.add(new T.CylinderGeometry(0.013, 0.013, 0.042, 14), L.steel, ...elbow, 0, Math.PI / 2);
  s.add(new T.CylinderGeometry(0.011, 0.011, 0.04, 14), L.steel, ...neck, 0, Math.PI / 2);
  s.rod(L.ink, neck, [head[0], head[1] + 0.04, head[2]], 0.006);
  s.add(new T.CylinderGeometry(0.024, 0.066, 0.075, 28, 1, true), L.ink, ...head);
  disc(s, L.ink, head[0], head[1] + 0.036, head[2], 0.0245, 0.006, 24, 0.018);
  // The inside of the shade, seen from below and across the room.
  s.add(
    new T.CylinderGeometry(0.0225, 0.0645, 0.074, 28, 1, true).scale(-1, 1, 1),
    tone(L.warm, { glow: 1.5 }),
    ...head
  );
  s.add(new T.SphereGeometry(0.03, 16, 12), tone(L.warm, { glow: 5 }), head[0], head[1] - 0.006, head[2]);
  return head;
}

export function headphones(s) {
  const y = 0.215,
    radius = 0.083;
  disc(s, L.walnut, 0, 0, 0, 0.056, 0.012, 32);
  s.rod(L.steel, [0, 0.01, 0], [0, y + radius - 0.012, 0], 0.006, 0.006, 14);
  s.box(L.walnut, 0, y + radius - 0.01, 0, 0.05, 0.012, 0.038, { round: 0.005, cell: 0.02 });
  s.add(new T.TorusGeometry(radius, 0.0072, 8, 24, Math.PI).scale(1, 1, 1.9), L.ink, 0, y, 0);
  s.add(
    new T.TorusGeometry(radius - 0.0065, 0.0055, 6, 12, Math.PI * 0.5).scale(1, 1, 2.1),
    L.slate,
    0,
    y,
    0,
    0,
    0,
    Math.PI * 0.25
  );
  for (const side of [-1, 1]) {
    s.rod(L.steel, [side * radius, y + 0.004, 0], [side * (radius + 0.004), y - 0.04, 0], 0.0035);
    s.add(
      new T.CylinderGeometry(0.036, 0.04, 0.02, 28),
      L.ink,
      side * (radius + 0.006),
      y - 0.047,
      0,
      0,
      0,
      -side * Math.PI * 0.5
    );
    s.add(
      new T.TorusGeometry(0.0285, 0.0115, 8, 20),
      L.rubber,
      side * (radius - 0.013),
      y - 0.047,
      0,
      Math.PI / 2
    );
    s.add(
      new T.TorusGeometry(0.0275, 0.0014, 4, 22),
      L.led,
      side * (radius + 0.0165),
      y - 0.047,
      0,
      Math.PI / 2
    );
  }
  s.shadow(0, y - 0.03, 0, 0.19, 0.08, 0.07);
}

export function notebook(s) {
  s.box(L.violet, 0, 0.0015, 0, 0.15, 0.003, 0.212, { round: 0.001, cell: 0.05 });
  s.box(L.paper, 0.001, 0.0085, 0, 0.145, 0.011, 0.206, { cell: 0.05 });
  s.box(L.violet, 0, 0.0155, 0, 0.15, 0.003, 0.212, { round: 0.001, cell: 0.05 });
  s.box(L.ink, 0.056, 0.0172, 0, 0.005, 0.001, 0.213, { cell: 0.3 });
  s.rod(L.steel, [-0.045, 0.0215, 0.062], [0.02, 0.0215, -0.066], 0.0042, 0.0042, 12);
  s.rod(L.ink, [0.02, 0.0215, -0.066], [0.026, 0.0205, -0.078], 0.0042, 0.001, 12);
  s.shadow(0, 0.009, 0, 0.15, 0.016, 0.21);
}

export function soundbar(s, width = 0.6) {
  s.box(tone(L.slate, { color: 0x3b3948 }), 0, 0.036, 0, width, 0.058, 0.08, { round: 0.022, cell: 0.07 });
  for (const side of [-1, 1])
    s.box(L.steel, side * (width / 2 - 0.004), 0.036, 0, 0.012, 0.06, 0.082, { round: 0.006, cell: 0.08 });
  s.box(tone(L.ice, { glow: 1.4 }), 0, 0.022, 0.0405, 0.05, 0.0022, 0.001);
  s.shadow(0, 0.036, 0, width, 0.06, 0.08);
}

// The housing behind a display, its stand, and a slim lamp along its top edge.
// The bow matches the picture in displays.js.
export function monitor(s, { width, height, y, bow = 0, bar = true, foot = 0.34 }) {
  const curve = {
    round: 0.006,
    cell: [bow ? 0.11 : 0.4, 0.2, 0.1],
    bend(p, n) {
      n.x -= 2 * bow * p.x * n.z;
      n.normalize();
      p.z += bow * p.x * p.x;
    },
  };
  s.box(L.soot, 0, y, -0.0215, width + 0.022, height + 0.024, 0.03, curve);
  s.box(tone(L.soot, { gloss: 0.3 }), 0, y - height / 2 - 0.012, -0.012, width + 0.02, 0.012, 0.022, curve);
  s.box(L.soot, 0, y, -0.055, 0.34, Math.min(0.3, height * 0.5), 0.05, { round: 0.02 });
  s.box(L.steel, 0, y * 0.5 - 0.01, -0.085, 0.055, y, 0.02, { round: 0.006, cell: 0.08 });
  s.box(L.steel, 0, 0.005, -0.02, foot, 0.01, 0.2, { round: 0.004, cell: 0.07 });
  if (bar) {
    const top = y + height / 2 + 0.03;
    s.add(new T.CylinderGeometry(0.0115, 0.0115, 0.5, 16), L.ink, 0, top, 0.022, 0, 0, Math.PI / 2);
    s.box({ color: 0xdfe6ff, glow: 2.2 }, 0, top - 0.0108, 0.026, 0.47, 0.003, 0.008);
    s.box(L.ink, 0, top - 0.018, -0.012, 0.06, 0.05, 0.05, { round: 0.008 });
  }
  // A light behind the housing separates it from the dark window.
  for (const side of [-1, 1])
    s.box(L.led, side * width * 0.26, y + height * 0.27, -0.043, width * 0.34, 0.006, 0.006);
  s.shadow(0, y, -0.03, width, height, 0.04);
  s.shadow(0, y * 0.4, -0.085, 0.055, y * 0.8, 0.02);
}

export function computer(s) {
  const w = 0.225,
    h = 0.47,
    d = 0.44;
  s.box(L.soot, 0, h / 2 + 0.012, 0, w, h, d, { round: 0.008, cell: 0.12, shade: true });
  for (const x of [-0.08, 0.08]) s.box(L.steel, x, 0.006, 0, 0.022, 0.012, d - 0.05);
  // Three fans behind the front mesh.
  for (let i = 0; i < 3; i++) {
    const y = 0.093 + i * 0.144,
      color = blend(0x22a8ff, 0x8a3dff, i / 2);
    s.add(new T.TorusGeometry(0.057, 0.0042, 6, 32), { color, glow: 1.9 }, 0, y, d / 2 + 0.002);
    s.add(new T.TorusGeometry(0.0175, 0.0025, 4, 18), { color, glow: 1 }, 0, y, d / 2 + 0.002);
    for (let k = 0; k < 7; k++)
      s.at(
        0,
        y,
        d / 2 + 0.001,
        () => s.box(tone(L.ink, { color: 0x3c3a4e }), 0.036, 0, 0, 0.032, 0.013, 0.003, { rx: 0.5 }),
        0,
        0,
        (k / 7) * 6.283
      );
  }
  // Parts behind the side glass: memory, a cooler and the graphics card.
  const x = -w / 2 - 0.001,
    face = (look, y, z, height, depth) => s.box(look, x, y, z, 0.003, height, depth);
  face(tone(L.soot, { gloss: 0.7, color: 0x15151d }), h / 2 + 0.012, 0, h - 0.03, d - 0.03);
  for (let i = 0; i < 4; i++)
    face({ color: blend(0x22a8ff, 0x8a3dff, i / 3), glow: 1.7 }, 0.345, 0.02 + i * 0.017, 0.11, 0.0055);
  s.add(new T.TorusGeometry(0.04, 0.0035, 6, 24), L.led, x, 0.35, -0.07, Math.PI / 2);
  face(tone(L.steel, { gloss: 0.5 }), 0.196, 0.0, 0.042, 0.29);
  face(L.ice, 0.219, 0.0, 0.004, 0.26);
  face(tone(L.ink, { color: 0x3a3950 }), 0.08, 0.0, 0.085, 0.3);
}

export function chair(s) {
  const mesh = tone(L.slate, { color: 0x413f4f });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.283 + 0.3,
      x = Math.sin(a) * 0.31,
      z = Math.cos(a) * 0.31;
    s.rod(L.steel, [0, 0.105, 0], [x, 0.07, z], 0.021, 0.013, 10);
    s.add(new T.CylinderGeometry(0.029, 0.029, 0.036, 16), L.soot, x, 0.031, z, a, 0, Math.PI / 2);
  }
  s.rod(L.ink, [0, 0.1, 0], [0, 0.26, 0], 0.03, 0.03, 16);
  s.rod(tone(L.steel, { color: 0x4c5061 }), [0, 0.24, 0], [0, 0.42, 0], 0.016, 0.016, 14);
  s.box(L.ink, 0, 0.415, 0.01, 0.2, 0.05, 0.26, { round: 0.02 });
  // The front edge of the seat rolls down and its middle is slightly hollow.
  s.box(mesh, 0, 0.475, 0.015, 0.51, 0.075, 0.49, {
    round: 0.034,
    cell: [0.075, 0.1, 0.075],
    bend(p) {
      p.y += 0.16 * p.x * p.x - 0.55 * Math.max(0, p.z - 0.1) ** 2 * 1.6;
    },
  });
  const spine = (y) => -0.235 - 0.13 * (y - 0.5) + 0.07 * Math.sin((y - 0.52) * 4.6);
  // A tensioned back in a slim frame. It wraps around the sitter.
  const wrap = {
    round: 0.012,
    cell: [0.07, 0.055, 0.1],
    bend(p) {
      const y = p.y + 0.86;
      p.x *= 1 - 0.32 * Math.max(0, y - 0.82) - 0.3 * Math.max(0, 0.68 - y);
      p.z += spine(y) + 1.05 * p.x * p.x;
    },
  };
  s.box(mesh, 0, 0.86, 0, 0.47, 0.62, 0.026, wrap);
  for (const x of [-0.236, 0.236])
    s.box(L.ink, 0, 0.86, 0, 0.022, 0.64, 0.034, {
      ...wrap,
      bend(p) {
        p.x += x;
        wrap.bend(p);
      },
    });
  for (const y of [0.55, 1.17])
    s.box(L.ink, 0, 0.86, 0, 0.48, 0.022, 0.034, {
      ...wrap,
      bend(p) {
        p.y += y - 0.86;
        wrap.bend(p);
      },
    });
  s.box(L.violet, 0, 0.86, 0, 0.03, 0.6, 0.012, {
    ...wrap,
    bend(p) {
      wrap.bend(p);
      p.z -= 0.022;
    },
  });
  s.rod(L.steel, [0, 0.4, -0.1], [0, 0.44, -0.29], 0.022, 0.02, 12);
  s.rod(L.steel, [0, 0.43, -0.29], [0, 0.74, spine(0.74) - 0.034], 0.02, 0.014, 12);
  s.rod(L.steel, [0, 1.12, spine(1.12) - 0.02], [0, 1.27, spine(1.22) - 0.035], 0.011, 0.011, 10);
  s.box(mesh, 0, 1.29, spine(1.24) + 0.005, 0.27, 0.13, 0.05, {
    round: 0.024,
    cell: 0.07,
    bend(p) {
      p.z += 1.3 * p.x * p.x;
    },
  });
  for (const side of [-1, 1]) {
    s.rod(L.steel, [side * 0.16, 0.42, -0.03], [side * 0.3, 0.45, -0.03], 0.013);
    s.rod(L.steel, [side * 0.3, 0.44, -0.03], [side * 0.3, 0.67, -0.03], 0.015);
    s.box(L.ink, side * 0.3, 0.688, 0.015, 0.082, 0.032, 0.27, { round: 0.014, cell: 0.05 });
  }
  s.shadow(0, 0.475, 0.01, 0.5, 0.07, 0.47);
  s.shadow(0, 0.86, -0.27, 0.42, 0.6, 0.05);
  s.shadow(0, 0.08, 0, 0.4, 0.05, 0.05);
  s.shadow(0, 0.08, 0, 0.05, 0.05, 0.4);
  s.shadow(0, 0.26, 0, 0.06, 0.32, 0.06);
}

// One curled leaf along +z, with two sides.
function leaf(length, width, droop) {
  const rows = 7,
    position = [],
    index = [];
  let y = 0,
    z = 0;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      half = width * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(0.995, 0.03 + t ** 0.85 * 0.97)), 0.75);
    position.push(-half, y + half * 0.42, z, 0, y, z, half, y + half * 0.42, z);
    y -= (Math.sin(droop * t) * length) / rows;
    z += (Math.cos(droop * t) * length) / rows;
  }
  for (let i = 0; i < rows; i++)
    for (const k of [0, 1]) {
      const a = i * 3 + k;
      index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
    }
  const count = position.length / 3;
  position.push(...position);
  for (let i = index.length - 3; i >= 0; i -= 3)
    index.push(index[i] + count, index[i + 2] + count, index[i + 1] + count);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function plant(s, { height = 1.7, leaves = 26, size = 0.34, seed = 4, pot = 0.19 } = {}) {
  const rand = rng(seed);
  disc(s, tone(L.ivory, { color: 0x8f8a99, gloss: 0.06 }), 0, 0, 0, pot * 0.78, pot * 1.75, 28, pot);
  disc(s, look(0x1c1512), 0, pot * 1.71, 0, pot * 0.93, 0.008, 24);
  const base = pot * 1.7,
    stems = height > 0.8 ? 3 : 1;
  for (let k = 0; k < stems; k++) {
    const a = k * 2.1 + 0.4,
      lean = height > 0.8 ? 0.13 : 0.01,
      top = height * (1 - k * 0.17);
    const point = (t) => [
      Math.sin(a) * (0.03 + lean * t * t * 1.6),
      base + (top - base) * t,
      Math.cos(a) * (0.03 + lean * t * t * 1.6),
    ];
    for (let i = 0; i < 4; i++)
      s.rod(
        look(0x5b4636, 0.05),
        point(i / 4),
        point((i + 1) / 4),
        0.011 - i * 0.0018,
        0.0095 - i * 0.0018,
        7
      );
    const count = Math.round(leaves / stems);
    for (let i = 0; i < count; i++) {
      const t = 0.24 + (0.78 * (i + rand() * 0.5)) / count,
        length = size * (0.72 + rand() * 0.5) * (1.12 - 0.35 * t);
      const color = blend(0x2d6b4c, 0x6fae78, rand() * 0.75);
      s.add(
        leaf(length, length * 0.62, 0.7 + rand() * 0.9),
        tone(L.leaf, { color }),
        ...point(Math.min(1, t)),
        a + i * 2.4 + rand() * 0.5,
        -0.72 - 0.6 * t + rand() * 0.45
      );
    }
  }
  s.shadow(0, pot * 0.9, 0, pot * 1.7, pot * 1.8, pot * 1.7);
  if (height > 0.8) s.shadow(0, height * 0.72, 0, size * 1.1, height * 0.42, size * 1.1);
}

// A row of books along +x. Returns the width it used.
export function books(s, width, seed) {
  const rand = rng(seed),
    colors = [0x4a4663, 0x8b86a5, 0x6f59b8, 0x2f3047, 0xb9b3c2, 0x3f5f86, 0x9c6a5b, 0x57526e];
  let x = 0;
  while (x < width - 0.05) {
    const w = 0.018 + rand() * 0.032,
      h = 0.2 + rand() * 0.09,
      d = 0.15 + rand() * 0.05,
      color = colors[Math.floor(rand() * colors.length)];
    const lean = x + w > width - 0.09 ? -0.16 : 0;
    s.box({ color, gloss: 0.08 }, x + w / 2, h / 2, 0, w - 0.0015, h, d, { rz: lean });
    if (rand() > 0.45)
      s.box(
        { color: 0xd8d0e8, gloss: 0.2 },
        x + w / 2,
        h * (0.62 + rand() * 0.2),
        d / 2,
        w * 0.6,
        0.012,
        0.001,
        { rz: lean }
      );
    x += w + 0.001;
  }
  s.shadow(width / 2, 0.12, 0, width, 0.24, 0.16);
  return x;
}

export function sofa(s, width = 2.5) {
  const base = tone(L.slate, { color: 0x4c4960 }),
    cushion = tone(L.slate, { color: 0x605c78 });
  const soft = (squash) => ({
    round: 0.055,
    cell: 0.1,
    bend(p) {
      // Cushions swell in the middle.
      p[squash] *= 1.05 - 0.55 * (p.x * p.x);
    },
  });
  s.box(L.soot, 0, 0.05, 0, width - 0.2, 0.1, 0.72);
  s.box(base, 0, 0.2, 0, width, 0.2, 0.92, { round: 0.035, cell: 0.14, shade: true });
  s.box(base, 0, 0.42, -0.38, width, 0.5, 0.17, { round: 0.05, cell: 0.14, shade: true });
  s.box(base, -width / 2 + 0.1, 0.37, 0.02, 0.2, 0.36, 0.86, { round: 0.05, cell: 0.14, shade: true });
  const seat = (width - 0.2) / 2;
  for (let i = 0; i < 2; i++) {
    const x = -width / 2 + 0.2 + seat * (i + 0.5);
    s.box(cushion, x, 0.365, 0.075, seat - 0.012, 0.15, 0.74, { ...soft('y'), shade: true });
    s.box(cushion, x, 0.6, -0.235, seat - 0.03, 0.4, 0.17, { ...soft('z'), rx: -0.17, shade: true });
  }
  const pillow = (color, x, y, z, ry, rz) =>
    s.box(tone(L.slate, { color }), x, y, z, 0.44, 0.42, 0.15, {
      round: 0.07,
      cell: 0.08,
      ry,
      rz,
      rx: -0.3,
      bend(p) {
        const edge = Math.max(Math.abs(p.x), Math.abs(p.y)) / 0.22;
        p.z *= 1.15 - 0.72 * edge * edge;
      },
    });
  pillow(0x8c72e0, -width / 2 + 0.44, 0.61, -0.06, 0.42, 0.06);
  pillow(0xb9b0b6, width / 2 - 0.36, 0.6, -0.08, -0.2, -0.09);
}

export function table(s) {
  s.add(new T.CylinderGeometry(0.47, 0.47, 0.032, 48), L.walnut, 0, 0.36, 0);
  s.add(new T.CylinderGeometry(0.3, 0.3, 0.032, 36), L.ink, 0.44, 0.27, 0.28);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 6.283 + 0.4;
    s.rod(
      L.ink,
      [Math.sin(a) * 0.3, 0.345, Math.cos(a) * 0.3],
      [Math.sin(a) * 0.37, 0, Math.cos(a) * 0.37],
      0.011,
      0.008
    );
    s.rod(
      L.ink,
      [0.44 + Math.sin(a) * 0.17, 0.26, 0.28 + Math.cos(a) * 0.17],
      [0.44 + Math.sin(a) * 0.23, 0, 0.28 + Math.cos(a) * 0.23],
      0.01,
      0.007
    );
  }
  s.at(-0.1, 0.376, 0.04, () => {
    s.box({ color: 0x8d86a8, gloss: 0.1 }, 0, 0.012, 0, 0.27, 0.024, 0.2, { round: 0.003, ry: 0.2 });
    s.box({ color: 0x4a3f7c, gloss: 0.1 }, 0.01, 0.034, 0, 0.23, 0.02, 0.17, { round: 0.003, ry: -0.12 });
  });
  s.at(0.24, 0.376, -0.12, () => plant(s, { height: 0.24, leaves: 11, size: 0.15, seed: 21, pot: 0.052 }));
  s.shadow(0, 0.36, 0, 0.78, 0.03, 0.78, 0.6);
  s.shadow(0.44, 0.27, 0.28, 0.5, 0.03, 0.5, 0.6);
}

// The letter from the introduction, cut from a single piece of polished steel.
export function monogram(s, height = 0.17) {
  const outline = [
    [-1.3, -1.35],
    [-0.6, -1.35],
    [-0.6, -0.3],
    [0.6, -0.3],
    [0.6, -1.35],
    [1.3, -1.35],
    [1.3, 1.35],
    [0.6, 1.35],
    [0.6, 0.3],
    [-0.6, 0.3],
    [-0.6, 1.35],
    [-1.3, 1.35],
  ];
  const scale = height / 2.7;
  const shape = new T.Shape(
    outline.map(([x, y]) => new T.Vector2((x + 0.2 * y) * scale, (y + 1.35) * scale))
  );
  const body = new T.ExtrudeGeometry(shape, {
    depth: 0.6 * scale,
    bevelSize: 0.09 * scale,
    bevelThickness: 0.09 * scale,
    bevelSegments: 3,
    curveSegments: 1,
  });
  s.add(body, L.chrome, 0, 0.018, -0.3 * scale);
  s.box(L.ink, 0, 0.009, 0, height * 1.15, 0.018, height * 0.55, { round: 0.004, cell: 0.03 });
  s.shadow(0, height / 2, 0, height * 0.8, height, height * 0.25);
}

// Two crossed squares, the eight-pointed star of Moroccan tilework, in light.
export function star(s, radius = 0.6) {
  for (const turn of [0, Math.PI / 4])
    for (let i = 0; i < 4; i++) {
      const point = (k) => {
        const a = turn + (k * Math.PI) / 2;
        return [Math.cos(a) * radius, Math.sin(a) * radius, turn ? 0.012 : 0];
      };
      s.rod(
        turn ? tone(L.led, { color: 0x7a3dff, glow: 2.6 }) : tone(L.led, { color: 0xb35cff, glow: 2.6 }),
        point(i),
        point(i + 1),
        0.011,
        0.011,
        8
      );
    }
}
