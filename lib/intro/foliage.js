import * as T from 'three';

// A pothos: heart-shaped leaves on arching stems, and vines which hang over the
// rim of the pot.

const AROUND = 44,
  RINGS = 5,
  HALF = 0.45; // Half the width of a leaf which is one unit long

// One leaf, with both of its sides. It hangs from the origin and faces +z. The
// finish holds the place on the leaf, where the shader paints the veins.
function leaf(color, phase) {
  const position = [],
    finish = [],
    tint = [],
    index = [],
    paint = new T.Color(color);
  for (let i = 0; i <= RINGS; i++)
    for (let k = 0; k <= AROUND; k++) {
      const t = (k / AROUND) * 2 * Math.PI,
        r = (i / RINGS) ** 0.8;
      const x = Math.sin(t) ** 3 * HALF * r;
      let y = ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) - 5) / 22) * r;
      if (y > 0) y *= 0.62;
      const side = Math.sqrt(x * x + 0.0006);
      // Folded along the middle, with a tip that curls back and an uneven rim.
      const z = 0.42 * side - 0.34 * y * y + 0.05 * Math.sin(y * 8 + phase) * (side / HALF);
      position.push(x, y, z);
      finish.push(x / HALF, -y, 3);
      tint.push(paint.r, paint.g, paint.b);
    }
  const count = position.length / 3,
    across = AROUND + 1;
  for (let i = 0; i < RINGS; i++)
    for (let k = 0; k < AROUND; k++) {
      const a = i * across + k,
        b = a + 1,
        c = a + across,
        d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  const flat = new T.BufferGeometry();
  flat.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  flat.setIndex(index);
  flat.computeVertexNormals();
  let normal = [...flat.attributes.normal.array];
  // The heart runs clockwise, so its triangles may face away from +z.
  const turned = normal[2 + 3 * (across * 2 + 8)] < 0;
  const front = turned ? flip(index) : index;
  if (turned) normal = normal.map((v) => -v);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([...position, ...position], 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute([...normal, ...normal.map((v) => -v)], 3));
  geometry.setAttribute('finish', new T.Float32BufferAttribute([...finish, ...finish], 3));
  geometry.setAttribute('tint', new T.Float32BufferAttribute([...tint, ...tint], 3));
  geometry.setIndex([...front, ...flip(front).map((i) => i + count)]);
  return geometry;
}
function flip(index) {
  const out = [];
  for (let i = 0; i < index.length; i += 3) out.push(index[i], index[i + 2], index[i + 1]);
  return out;
}

const GREENS = [0x3d6a22, 0x2c5520, 0x527a24, 0x345f25, 0x476f24];
const STEM = { color: 0x66752c };

// Pauses after every few leaves, like all builders of the desk.
export function* pothos(s, x, y, z, rand) {
  const root = new T.Vector3(x, y, z);
  let count = 0;
  // `face` is where the leaf looks, and `tip` where it points.
  function hang(at, face, tip, size) {
    const Z = face.clone().normalize(),
      Y = tip.clone().addScaledVector(Z, -tip.dot(Z)).normalize().negate(),
      X = Y.clone().cross(Z);
    const geometry = leaf(GREENS[count % GREENS.length], rand() * 6).applyMatrix4(
      new T.Matrix4()
        .makeBasis(X, Y, Z)
        .scale(new T.Vector3(size, size, size))
        .setPosition(at)
    );
    count++;
    s.add(geometry, {});
  }
  const stem = (points, radius) =>
    s.add(new T.TubeGeometry(new T.CatmullRomCurve3(points), points.length * 4, radius, 6), STEM);

  // [sideways, up, forwards, direction of the tip, size], relative to the pot.
  for (const [dx, dy, dz, tip, size] of [
    [0.3, 1.18, 0.22, 0.12, 0.62],
    [0.02, 1.02, 0.1, -0.5, 0.52],
    [-0.36, 0.98, 0.18, -0.55, 0.58],
    [0.16, 0.7, 0.42, 0.02, 0.6],
    [-0.5, 0.62, 0.3, -0.75, 0.6],
    [-0.16, 0.48, 0.5, -0.25, 0.54],
    [0.5, 0.78, 0.02, 0.5, 0.56],
    [0.46, 0.42, 0.34, 0.45, 0.48],
    [-0.62, 0.94, -0.24, -0.85, 0.5],
    [-0.1, 1.32, -0.22, -0.3, 0.5],
    [0.3, 0.98, -0.4, 0.4, 0.54],
    [-0.34, 0.66, -0.42, -0.6, 0.52],
    [0.02, 0.8, -0.3, 0.2, 0.5],
    [-0.42, 0.3, 0.44, -0.6, 0.42],
    [0.16, 0.28, 0.5, 0.3, 0.44],
  ]) {
    const at = root.clone().add(new T.Vector3(dx, dy, dz));
    const from = root.clone().add(new T.Vector3(dx * 0.22, -0.03, dz * 0.22)),
      mid = from.clone().lerp(at, 0.55);
    mid.y += 0.1 + 0.08 * dy;
    stem([from, mid, at], 0.011);
    const face = new T.Vector3(dx * 0.7 - 0.22 + (rand() - 0.5) * 0.4, 0.42 + rand() * 0.25, 0.85 + dz * 0.4);
    hang(at, face, new T.Vector3(tip, -1, 0.25 + dz * 0.3), size);
    if (count % 3 === 0) yield;
  }
  // Vines. Their leaves alternate from side to side and shrink towards the end.
  for (const { path, sizes } of [
    {
      path: [
        [-0.1, -0.02, 0.18],
        [-0.34, 0.2, 0.42],
        [-0.6, 0.06, 0.58],
        [-0.68, -0.34, 0.66],
        [-0.66, -0.66, 0.78],
        [-0.86, -0.86, 0.96],
        [-1.02, -0.83, 1.06],
      ],
      sizes: [0.34, 0.36, 0.34, 0.34, 0.32, 0.26],
    },
    {
      path: [
        [0.12, -0.02, 0.2],
        [0.2, 0.16, 0.44],
        [0.26, -0.06, 0.58],
        [0.2, -0.4, 0.62],
        [0.26, -0.62, 0.66],
      ],
      sizes: [0.3, 0.32, 0.28],
    },
  ]) {
    const line = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p).add(root)));
    s.add(new T.TubeGeometry(line, 34, 0.012, 6), STEM);
    yield;
    sizes.forEach((size, i) => {
      const t = 0.3 + (0.7 * i) / (sizes.length - 1),
        at = line.getPoint(t),
        along = line.getTangent(t),
        side = i % 2 ? 1 : -1;
      const out = new T.Vector3(side * 0.09, 0.03, 0.05);
      stem([at, at.clone().addScaledVector(out, 0.5), at.clone().add(out)], 0.007);
      const tip = new T.Vector3(side * 0.62 - 0.12, -0.55, 0.2).addScaledVector(along, 0.5);
      hang(at.add(out), new T.Vector3(side * 0.25 - 0.15, 0.5, 0.9), tip, size);
    });
  }
}
