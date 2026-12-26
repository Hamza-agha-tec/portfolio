import * as T from 'three';
import { rng, mesh, collider } from './util.js';
import { block, column, paint, sign } from './geometry.js';
import { graphite, steel, oak, enamel, strip, accent, ice, lettering, poster, slab } from './architecture.js';

export function lamp(group, x, z) {
  const direction = x > 0 ? -1 : 1;
  block(group, graphite, x, 2.65, z, 0.096, 5.3, 0.146);
  block(group, graphite, x + direction * 0.61, 5.25, z, 1.36, 0.1, 0.15);
  block(group, ice, x + direction * 0.62, 5.19, z, 1.16, 0.036, 0.116);
  block(group, strip, x, 1, z + 0.075, 0.047, 1.13, 0.02);
  block(group, steel, x, 0.132, z, 0.2, 0.27, 0.24);
}

export function bench(group, x, z) {
  for (const s of [-1, 1]) block(group, graphite, x + s * 1, 0.28, z, 0.134, 0.56, 0.76);
  for (let i = 0; i < 8; i++) block(group, oak, x, 0.546, z - 0.36 + i * 0.103, 2.87, 0.116, 0.089);
  block(group, strip, x, 0.45, z + 0.3, 2.62, 0.029, 0.033);
}

function tree(group, x, z, scale, rand) {
  const t = new T.Group(),
    trunk = paint(0x58443c);
  column(t, trunk, 0, 1.96, 0, 0.068, 0.184, 3.92, 9);
  const greens = [0x536735, 0x819446, 0x324d3e, 0x657b36, 0x91a445, 0x36543a].map(paint);
  const leaf = new T.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4;
    const dx = Math.sin(a),
      dz = Math.cos(a);
    const branch = column(t, trunk, dx * 0.5, 2.86 + i * 0.138, dz * 0.5, 0.02, 0.071, 1.94, 6);
    branch.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dx, 1.58, dz).normalize());
    for (let j = 0; j < 13; j++) {
      const d = 0.29 + rand() * 1.58;
      const y = 4.3 + i * 0.12 + rand() * 1.22 - d * 0.53;
      const clump = mesh(
        leaf,
        greens[Math.floor(rand() * greens.length)],
        dx * d + rand() * 0.9 - 0.45,
        y,
        dz * d + rand() * 0.9 - 0.45
      );
      const size = 0.29 + rand() * 0.48;
      clump.scale.set(size, size * 0.71, size * 0.89);
      clump.rotation.set(rand() * 0.72, rand() * 3, rand() * 0.36);
      t.add(clump);
    }
  }
  t.position.set(x, 0, z);
  t.scale.setScalar(scale);
  group.add(t);
}

export function landscaping(g, colliders) {
  const rand = rng(71),
    soil = paint(0x293933),
    grass = [0x557435, 0x779354, 0x8fa648].map(paint);
  const leaf = new T.ConeGeometry(0.075, 1, 4);
  function garden(x, z, width, depth, hasTree) {
    slab(g, graphite, x, 0.19, z, width, 0.41, depth, 0.34);
    slab(g, enamel, x, 0.425, z, width + 0.1, 0.109, depth + 0.1, 0.35);
    slab(g, soil, x, 0.483, z, width - 0.37, 0.027, depth - 0.37, 0.22);
    block(g, strip, x, 0.3, z + depth / 2 + 0.012, width - 0.77, 0.025, 0.02);
    for (let i = 0; i < width * depth * 14; i++) {
      const h = 0.24 + rand() * 0.58;
      const o = mesh(
        leaf,
        grass[i % 3],
        x + (rand() - 0.5) * (width - 0.51),
        0.42 + h * 0.36,
        z + (rand() - 0.5) * (depth - 0.51)
      );
      o.scale.y = h;
      o.rotation.z = rand() - 0.5;
      o.rotation.x = rand() - 0.5;
      g.add(o);
    }
    if (hasTree) {
      tree(g, x, z, 1 + rand() * 0.34, rand);
      collider(colliders, x, z, 0.49, 0.49);
    }
    collider(colliders, x, z, width, depth, true);
  }
  for (const s of [-1, 1]) {
    garden(s * 7.38, 2.87, 4.11, 1.58, true);
    garden(s * 9.8, -10.61, 4.6, 1.45, true);
    garden(s * 9.9, 11.38, 4.9, 1.96, true);
    for (const z of [-20, 0, 20]) garden(s * 14.26, z, 1.76, 3.56, true);
    if (s === -1) for (const z of [-24, -11, 10, 23]) garden(-31.92, z, 1.62, 3.46, true);
    for (const x of [-21, -5, 7, 22]) garden(x, s * 32, 2.82, 1.24, true);
  }
}

function tower(g, M, x, z, w, d, floors, style, rand, distant) {
  const h = floors * 3.17;
  const base = new T.Group();
  base.position.set(x, 0, z);
  const facade = style === 1 ? M.azure : style === 2 ? M.silver : M.glass;
  const frame = style === 0 ? graphite : style === 1 ? steel : enamel;
  if (style === 3) base.rotation.y = 0.23;
  const radius = style === 1 ? w * 0.24 : 0.24;
  slab(base, facade, 0, h * 0.5, 0, w, h, d, radius, 5);
  const heightStep = distant ? 2 : 1;
  for (let level = 0; level <= floors; level += heightStep) {
    const y = level * 3.17;
    const over = style === 2 ? 0.92 : style === 1 ? 0.47 : 0.11;
    slab(base, frame, 0, y, 0, w + over, style === 2 ? 0.36 : 0.205, d + over, radius, 4);
    if (style === 1 && level % 5 === 0) slab(base, ice, 0, y - 0.14, 0, w + over, 0.048, d + over, radius, 4);
  }
  for (let k = 0; k < 4; k++) {
    const wall = new T.Group();
    wall.rotation.y = (k * Math.PI) / 2;
    const half = k % 2 ? w * 0.5 : d * 0.5,
      span = (k % 2 ? d : w) - 2 * radius;
    const count = Math.ceil(span / (distant ? 2.25 : 1.52)),
      step = span / count;
    for (let j = 0; j <= count; j++) {
      const xx = -span / 2 + j * step;
      const fin = style === 0 && j % 3 === 0;
      block(
        wall,
        fin ? enamel : frame,
        xx,
        h * 0.5,
        half + 0.015,
        fin ? 0.163 : 0.056,
        h,
        fin ? 0.72 : 0.122
      );
      for (let row = 0; row < floors; row++) {
        if (j === count || rand() > 0.33) continue;
        const y = row * 3.17 + 1.6;
        const lit = rand() < 0.43;
        const pane = lit ? (rand() > 0.5 ? strip : ice) : graphite;
        block(
          wall,
          pane,
          xx + step / 2,
          y + 0.27,
          half + 0.025,
          step * 0.81,
          lit ? 0.14 + rand() * 1.42 : 1.78,
          0.028
        );
        if (lit && !distant) block(wall, steel, xx + step / 2, y + 0.37, half + 0.052, 0.04, 2.27, 0.025);
      }
    }
    base.add(wall);
  }
  slab(base, graphite, 0, h + 0.43, 0, w + 0.21, 0.74, d + 0.21, radius);
  slab(base, style === 2 ? strip : ice, 0, h + 0.79, 0, w + 0.26, 0.063, d + 0.26, radius);
  block(base, steel, 0, h + 1.3, 0, w * 0.63, 2.81, d * 0.67);
  if (floors > 11) {
    column(base, steel, 0, h + 5, 0, 0.044, 0.16, 7.45);
    column(base, accent, 0, h + 8.76, 0, 0.105, 0.105, 0.21);
  }
  g.add(base);
}

// Two walkable rings of shopfronts, transit stops and high-rise offices around the square.
export function neighborhood(g, M, colliders) {
  const rand = rng(461);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = [-23, -14.6, 14.6, 23][i],
        w = 8.12;
      const shop = new T.Group();
      shop.position.set(x, 0, s * 22);
      shop.rotation.y = s === 1 ? Math.PI : 0;
      const h = [17, 10, 12, 21][i];
      // A planted roof and solar array face the south side of each shop.
      slab(shop, graphite, 0, h + 0.19, 0, w - 1, 0.24, 6.6, 0.24);
      for (let k = -2; k <= 2; k++) {
        block(shop, M.azure, k * 1.24, h + 0.61, -1.1, 1.19, 0.12, 2.86).rotation.x = 0.25;
        block(shop, steel, k * 1.24, h + 0.36, -1.1, 0.083, 0.55, 1.93);
      }
      slab(shop, paint(0x607c44), 0, h + 0.43, 1.85, w - 2, 0.27, 1.53, 0.27);
      slab(shop, i % 2 ? M.azure : M.glass, 0, h / 2, 0, w, h, 7.5, 0.38);
      for (let j = 4; j < h; j += 2.77) slab(shop, steel, 0, j, 0, w + 0.11, 0.145, 7.64, 0.42);
      for (let j = -5; j <= 5; j++)
        block(shop, i % 2 ? graphite : oak, j * 0.728, h / 2, 3.85, 0.118, h, 0.297);
      slab(shop, graphite, 0, 3.56, 0.41, w + 0.16, 0.74, 8.84, 0.36);
      slab(shop, strip, 0, 3.19, 0.42, w + 0.17, 0.068, 8.84, 0.36);
      slab(shop, enamel, 0, h, 0.01, w + 0.24, 0.29, 7.77, 0.39);
      lettering(shop, ['MARINA', 'CAFÉ 24', 'N O V A', 'GALLERY'][i], 0, 3.56, 4.851, 6.75, 0.75);
      g.add(shop);
    }
    for (let i = -3; i <= 2; i++) {
      const x = i === 2 ? 26 : i === 1 ? 13 : i * 14 + 3;
      if (Math.abs(x) < 6) continue;
      const z = s * 45;
      const floors = [13, 10, 6, 5, 9, 8][i + 3];
      tower(g, M, x, z, 12, 13, floors, (i + 5) % 3, rand, false);
      collider(colliders, x, z, 12, 13);
    }
    for (let i = -4; i <= 2; i++) {
      if ((i === 0 || i === 1) && s === -1) continue;
      tower(
        g,
        M,
        i * 18 - 11,
        s * (68 + rand() * 8),
        13.9,
        15,
        10 + Math.floor(rand() * 13),
        (i + 5) % 4,
        rand,
        true
      );
    }
  }
  for (let i = -2; i <= 2; i++) {
    tower(g, M, -45, i * 14, 12.5, 12, 7 + Math.floor(rand() * 7), (i + 3) % 3, rand, false);
    collider(colliders, -45, i * 14, 12.5, 12);
  }
  for (let i = -3; i <= 3; i++)
    tower(g, M, -70, i * 18, 16, 16, 13 + Math.floor(rand() * 13), (i + 4) % 4, rand, true);
  slab(g, M.glass, -21, 4, 0, 7.5, 8, 7.33, 0.35);
  for (let i = 0; i < 12; i++) block(g, oak, -17.21, 4, -3.21 + i * 0.58, 0.3, 8, 0.1);
  for (let z of [-35, 35]) {
    const station = new T.Group();
    station.position.set(5.4, 0, z);
    station.rotation.y = z > 0 ? Math.PI : 0;
    block(station, graphite, 0, 2.82, 0, 6.01, 0.175, 1.92);
    block(station, strip, 0, 2.71, 0.8, 5.8, 0.063, 0.085);
    for (const x of [-2.67, 2.67]) block(station, steel, x, 1.36, -0.59, 0.138, 2.78, 0.18);
    block(station, M.glass, 0, 1.41, -0.65, 5.41, 2.66, 0.11);
    bench(station, -0.68, 0);
    sign(station, poster(1), 1.78, 1.37, -0.5, 1.37, 2.35);
    g.add(station);
    collider(colliders, 5.4, z, 5.63, 1.57);
  }
}
