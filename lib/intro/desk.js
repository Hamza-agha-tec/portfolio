import * as T from 'three';
import { SLOT } from './computer.js';
import { pothos } from './foliage.js';
import { print, WIDE } from './terminal.js';
import { clamp, range } from './timeline.js';

// Everything around the computer: disks, a mug, a plant, the window with its
// blinds, and the shelves behind.

export const MUG = { x: 1.98, z: 0.62 };
export const POT = { x: -2.1, z: -0.5 };
export const DISK = { wide: 0.74, deep: 0.76, thick: 0.05 };
// The blinds hang at x. Their slats are one pitch apart, also in the light which
// the shader lets through.
export const BLINDS = { x: -3.08, pitch: 0.2, low: 0.05, high: 3.75, back: -2.9, front: 3.4 };

const WOOD = { color: 0x55290f, gloss: 1, kind: 1 },
  SHELF = { color: 0x4a2412, gloss: 0.5, kind: 1 },
  PANEL = { color: 0x3a1d0f, gloss: 0.3, kind: 5 },
  CORK = { color: 0x5b3620, kind: 2 },
  CLAY = { color: 0xa88860, gloss: 0.6, kind: 2 },
  COFFEE = { color: 0x1b0c06, gloss: 1 },
  PLASTIC = { color: 0x17120f, gloss: 0.6 },
  PRINT = { color: 0x33241a },
  EDGE = { color: 0x2b221c, gloss: 0.6 },
  METAL = { color: 0x9c968a, gloss: 1 },
  PAPER = { color: 0xd8c39b },
  INK = { color: 0x85704f },
  GOLD = { color: 0xb98a45, gloss: 1 },
  SLAT = { color: 0x8a4517, kind: 6 },
  CORD = { color: 0xb98c55 };

const turned = (points, sides) =>
  new T.LatheGeometry(
    points.map(([r, y]) => new T.Vector2(r, y)),
    sides
  );

// A disk around its middle. The shutter is at the back, so it goes into the drive first.
export function disk(s, name, stripe) {
  const { wide, deep, thick } = DISK;
  s.box(PLASTIC, 0, 0, 0, wide, thick, deep, { round: 0.014 });
  // The label with its lines, and the metal shutter.
  s.box(EDGE, 0, 0.0235, 0.13, 0.6, 0.008, 0.44, { round: 0.003 });
  s.box(PAPER, 0, 0.026, 0.13, 0.57, 0.008, 0.41, { round: 0.003 });
  s.sheet({ color: stripe }, 0, 0.0306, -0.045, 0.57, 0.05, 1, 0, -Math.PI / 2);
  // The name comes from a dot printer, and is stretched for a look from the front.
  const text = name.toUpperCase(),
    dot = Math.min(0.0112, 0.5 / (text.length * WIDE));
  print(text, (x, y) =>
    s.sheet(
      PRINT,
      -0.25 + (x + 0.5) * dot,
      0.0308,
      0.012 + y * 0.0185,
      dot * 1.06,
      0.0196,
      1,
      0,
      -Math.PI / 2
    )
  );
  for (let i = 0; i < 2; i++) s.box(INK, 0, 0.0303, 0.24 + i * 0.056, 0.5, 0.0012, 0.005);
  s.box(EDGE, 0.02, 0.0235, -0.255, 0.4, 0.008, 0.24);
  s.box(METAL, 0.045, 0.026, -0.255, 0.31, 0.01, 0.235, { round: 0.003 });
  s.box(PLASTIC, 0.12, 0.0305, -0.255, 0.075, 0.004, 0.16);
  s.box(EDGE, -0.32, 0.0255, 0.33, 0.035, 0.003, 0.035);
}

// Where the disks lie. They need a place which this shape of screen shows: beside the
// computer on a wide one, and in front of it on others. `half` gives how far the picture
// reaches to each side at a depth, and `front` is the edge of the desk which it shows.
export function rests(half, front) {
  if (half(1.55) < 2.2) {
    const z = 1.67 + Math.max(0.43, (front - 1.67) * 0.37),
      apart = Math.min(0.46, half(z) * 0.4);
    return [
      { x: apart, y: 0.026, z: z + 0.03, ry: -0.2, rz: 0 },
      { x: -apart, y: 0.026, z, ry: 0.13, rz: 0 },
    ];
  }
  const x = clamp(half(1) - 0.42, 1.98, 2.52);
  return [
    { x: -1.8, y: 0.052, z: 1.42, ry: 0.08, rz: 0.05 },
    { x: -x, y: 0.026, z: 0.84, ry: 0.3, rz: 0 },
  ];
}

// The way of a disk from the desk over the keyboard into the drive. `go` is how far it
// has come, and `lift` how much it rises to meet the pointer.
export function flight(rest, go, lift = 0) {
  // It rises before it moves to the side, and comes down to the drive at an angle. Both
  // keep it clear of the keys.
  const over = range(go, 0.13, 0.64),
    arc = range(go, 0, 0.31) * (1 - range(go, 0.34, 0.66)),
    deep = range(go, 0.58, 1) * (DISK.deep + 0.12) - 0.1,
    steep = 0.22 * (1 - range(deep, 0.26, 0.56)),
    left = DISK.deep / 2 - deep;
  const to = {
    x: SLOT.x,
    y: SLOT.y + left * Math.sin(steep),
    z: SLOT.z + left * Math.cos(steep),
  };
  const mix = (key) => rest[key] + (to[key] - rest[key]) * over;
  return {
    x: mix('x'),
    y: mix('y') + 0.62 * arc + 0.085 * lift * (1 - over),
    z: mix('z') + 0.35 * arc,
    ry: rest.ry * (1 - over),
    rx: 0.6 * arc - steep * over + 0.13 * lift * (1 - over),
    rz: rest.rz * (1 - over) * (1 - lift) + 0.12 * (rest.x - SLOT.x) * arc,
  };
}

function pencil(s, length) {
  const lead = { color: 0x1d1714, gloss: 1 },
    wood = { color: 0xbf9560 },
    paint = { color: 0x9a5a12, gloss: 1 },
    r = 0.034;
  const part = (from, to, a, b, look, sides = 6) => {
    const g = new T.CylinderGeometry(b, a, to - from, sides, 1);
    s.add(g, look, (from + to) / 2, r, 0, 0, 0, -Math.PI / 2);
  };
  part(0, 0.06, 0.03, 0.03, { color: 0x8f4a3a }, 14);
  part(0.06, 0.15, r, r, METAL, 14);
  part(0.15, length - 0.14, r, r, paint);
  part(length - 0.14, length - 0.03, r, 0.009, wood, 14);
  part(length - 0.03, length, 0.009, 0.001, lead, 14);
}

function mug(s) {
  s.at(MUG.x, 0, MUG.z, () => {
    s.add(
      turned(
        [
          [0, 0.001],
          [0.37, 0.001],
          [0.385, 0.012],
          [0.385, 0.03],
          [0.37, 0.042],
          [0, 0.042],
        ],
        44
      ),
      CORK
    );
    s.add(
      turned(
        [
          [0, 0.044],
          [0.226, 0.044],
          [0.25, 0.056],
          [0.264, 0.086],
          [0.274, 0.24],
          [0.276, 0.46],
          [0.273, 0.6],
          [0.267, 0.614],
          [0.257, 0.614],
          [0.25, 0.6],
          [0.248, 0.5],
        ],
        52
      ),
      CLAY
    );
    s.add(new T.CircleGeometry(0.25, 40), COFFEE, 0, 0.545, 0, 0, -Math.PI / 2);
    const handle = [
      [0.262, 0.5],
      [0.36, 0.52],
      [0.44, 0.46],
      [0.462, 0.35],
      [0.425, 0.235],
      [0.34, 0.17],
      [0.262, 0.16],
    ].map(([x, y]) => new T.Vector3(x, y, 0));
    const tube = new T.TubeGeometry(new T.CatmullRomCurve3(handle), 26, 0.034, 9);
    s.add(tube, CLAY, 0, 0, 0, -0.32);
  });
}

function* plant(s, rand) {
  s.at(POT.x, 0, POT.z, () => {
    s.add(
      turned(
        [
          [0, 0.001],
          [0.46, 0.001],
          [0.5, 0.03],
          [0.51, 0.07],
          [0.49, 0.072],
          [0.46, 0.035],
          [0, 0.03],
        ],
        44
      ),
      CORK
    );
    s.add(
      turned(
        [
          [0.33, 0.035],
          [0.352, 0.05],
          [0.41, 0.5],
          [0.446, 0.82],
          [0.455, 0.835],
          [0.458, 0.93],
          [0.448, 0.945],
          [0.42, 0.945],
          [0.41, 0.92],
          [0.4, 0.84],
        ],
        52
      ),
      CLAY
    );
    s.add(new T.CircleGeometry(0.41, 32), { color: 0x1d110a, kind: 2 }, 0, 0.88, 0, 0, -Math.PI / 2);
  });
  yield;
  yield* pothos(s, POT.x, 0.9, POT.z, rand);
}

// A strip which follows the curved back of a book. The back starts at z = 0.
function back(width, height, bulge, lift = 0) {
  const g = new T.PlaneGeometry(width, height, 6, 1),
    { position, normal } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const t = (2 * position.getX(i)) / width;
    position.setZ(i, bulge * (1 - t * t) + lift);
    const n = new T.Vector3((4 * bulge * t) / width, 0, 1).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}

function book(s, color, width, h, bands) {
  const cover = { color, gloss: 0.6 },
    bulge = width * 0.17;
  s.box(cover, 0, h / 2, -0.01, width, h, 0.54);
  s.add(back(width, h, bulge), cover, 0, h / 2, 0.262);
  for (const y of [bands, bands + 0.035, h - bands])
    s.add(back(width, 0.009, bulge, 0.002), GOLD, 0, y, 0.262);
  if (width > 0.16)
    s.add(back(width * 0.5, 0.055, bulge * 0.25, bulge * 0.75 + 0.003), GOLD, 0, h * 0.6, 0.262);
}

function* shelves(s, rand) {
  s.box(PANEL, 0, 2.3, -3.75, 22, 12, 0.3);
  s.box(SHELF, -1.42, 2.4, -2.95, 0.16, 8, 0.95, { round: 0.012 });
  s.box(SHELF, 4.62, 2.4, -2.95, 0.16, 8, 0.95, { round: 0.012 });
  const COVERS = [0x1d3b30, 0x5a3218, 0x18302b, 0x6b3b1a, 0x2a211b, 0x3f2414, 0x223329, 0x74502a];
  for (let row = 0; row < 6; row++) {
    yield;
    const y = 0.2 + row * 1.2;
    s.box(SHELF, 1.6, y, -2.92, 5.9, 0.1, 0.92, { round: 0.012 });
    let x = -1.3;
    while (x < 4.4) {
      // Volumes of one series stand together. Some rows have a gap, with a book
      // which leans into it.
      const color = COVERS[Math.floor(rand() * COVERS.length)],
        size = 0.7 + rand() * 0.32,
        width = 0.13 + rand() * 0.09,
        many = 1 + Math.floor(rand() * 5),
        bands = 0.12 + rand() * 0.16;
      for (let k = 0; k < many && x + width < 4.5; k++) {
        const h = many > 2 ? size : size * (0.88 + rand() * 0.16);
        s.at(x + width / 2, y + 0.05, -2.8 - rand() * 0.05, () => book(s, color, width - 0.006, h, bands));
        x += width;
      }
      if (many > 2 && rand() < 0.3) {
        s.at(
          x + 0.07 + size * 0.18,
          y + 0.05,
          -2.82,
          () => book(s, COVERS[row + 1], 0.12, size * 0.94, bands),
          0,
          0,
          0.19
        );
        x += 0.2 + size * 0.18;
      }
    }
  }
}

function blinds(s) {
  const { x, pitch, low, high, back, front } = BLINDS,
    long = front - back,
    middle = (front + back) / 2;
  s.box(PANEL, x - 0.3, 2.4, back - 0.75, 0.2, 9, 1.5);
  s.box(PANEL, x - 0.3, 6, middle, 0.2, 4.4, long + 0.1);
  s.box({ color: 0xffa44c, glow: 1, kind: 7 }, x - 0.42, 1.9, middle, 0.02, 4.6, long + 0.6);
  // The frame, with one bar in the middle of the window.
  for (const z of [back, 0.62]) s.box(SHELF, x - 0.2, 2, z, 0.16, 5, 0.13, { round: 0.01 });
  s.box(SHELF, x - 0.12, -0.02, middle, 0.44, 0.09, long + 0.3, { round: 0.012 });
  for (let y = low + 0.1; y < high; y += pitch) {
    s.box(SLAT, x, y, middle, 0.19, 0.014, long, { rz: -0.8, cell: 0.6 });
  }
  for (const z of [-2.3, -1.1, 0.1, 1.5]) {
    s.box(CORD, x + 0.088, 2, z, 0.006, 4, 0.034);
    s.box(CORD, x - 0.088, 2, z, 0.006, 4, 0.034);
  }
}

export function* surroundings(s, rand) {
  mug(s);
  yield;
  yield* plant(s, rand);
  // Closer to the visitor, where only a phone sees the desk.
  s.at(-0.62, 0, 4.5, () => pencil(s, 1.25), -0.3);
  // The desk reaches far towards the visitor, because a phone sees more of it.
  s.box(WOOD, 0, -0.11, 3.1, 14, 0.22, 13.4, { round: 0.02 });
  yield;
  blinds(s);
  yield* shelves(s, rand);
}
