import * as T from 'three';

const CHROME = { color: 0x3b3d4a, gloss: 1 };
const INK = { color: 0x2c2c36, gloss: 0.42 };

// The letter of the header, cut from a single piece of polished steel.
export function monogram(s, height) {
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
  s.add(body, CHROME, 0, 0.018, -0.3 * scale);
  s.box(INK, 0, 0.009, 0, height * 1.15, 0.018, height * 0.55, { round: 0.004 });
}
