import * as T from 'three';
import { rng } from './random.js';
import { board, CEILING, FLOOR } from './board.js';
import { AIR, glows, machine, METAL as M, SHARED, SKIN, wires } from './machine.js';
import { monogram } from './monogram.js';
import { solid } from './solid.js';
import { ACCENTS, stations } from './stations.js';
import { AREAS, bearing, CORE as HEIGHT, coreCamera, hold, RING, GATE, range } from './timeline.js';
import { tunnel } from './tunnel.js';

// Inside the machine: a processor the size of a house, floating between two
// circuit boards. Six stations around it stand for the skill areas.

const FLAT = 99; // Light is worked out for every pixel, so faces stay whole.
const { gold, dark, resin, alloy } = M;
const cover = { color: 0x23222f, gloss: 0.96, kind: SKIN.plate };

const spot = (radius, angle) => [radius * Math.sin(angle), radius * Math.cos(angle)];

// Parts on the board: chips, capacitors, heat sinks and rows of memory. Low
// ones stand near the camera path and tall ones far away, like a skyline.
function* landscape() {
  const rand = rng(912),
    s = solid(FLAT),
    used = [];
  for (let i = 0; i < AREAS; i++) used.push([...spot(RING, bearing(i)), 2.7]);
  const strip = (x, y, z, w, d, color = 0x8a4dff) => s.box({ color, glow: 1.5 }, x, y, z, w, 0.03, d);
  for (let k = 0; k < 620 && used.length < 190; k++) {
    if (k % 60 === 59) yield;
    const radius = 5.6 + 40 * rand() ** 0.8,
      angle = rand() * Math.PI * 2;
    const [x, z] = spot(radius, angle).map((v) => Math.round(v * 2) / 2);
    const far = Math.max(0, radius - 21),
      kind = rand();
    const size = far ? 1 + rand() * 1.3 : 0.5 + rand() * 0.8;
    if (Math.abs(x) < 5 + size && z > 10) continue;
    if (used.some(([u, v, r]) => Math.hypot(u - x, v - z) < r + size * 1.15)) continue;
    used.push([x, z, size]);
    const top = far ? 0.8 + Math.min(4.2, far * 0.3) * rand() : 0.8;
    s.at(
      x,
      FLOOR,
      z,
      () => {
        if (kind < 0.42 || (!far && kind < 0.62)) {
          // A chip on its contacts, sometimes stacked.
          const w = size * 1.5,
            d = size * (0.9 + rand() * 0.6);
          s.box({ ...gold, kind: SKIN.contacts }, 0, 0.05, 0, w + 0.22, 0.08, d + 0.22);
          s.box(resin, 0, 0.24, 0, w, 0.3, d, { round: far ? 0 : 0.03 });
          // Some carry a status light, or a lit edge.
          if (kind < 0.3) s.box({ color: 0x9a6bff, glow: 0.9 }, 0, 0.3, 0, w + 0.015, 0.018, d + 0.015);
          if (!far)
            for (let i = 0; i < 3; i++)
              s.box(
                { color: i % 2 ? 0x8a4dff : 0x45c8ff, glow: 1.5 },
                w * 0.36 - i * 0.12,
                0.395,
                d * 0.36,
                0.05,
                0.02,
                0.05
              );
          if (far && kind < 0.24) {
            s.box(alloy, 0, 0.44, 0, w * 0.74, 0.12, d * 0.74);
            s.box(resin, 0, top * 0.5 + 0.3, 0, w * 0.6, top, d * 0.6);
            strip(0, top + 0.32, 0, w * 0.62, d * 0.62, kind < 0.12 ? 0x38b6ff : 0x8a4dff);
          }
        } else if (kind < 0.66) {
          for (const [dx, dz] of [
            [-0.5, -0.5],
            [0.5, -0.5],
            [-0.5, 0.5],
            [0.5, 0.5],
          ]) {
            if (rand() < 0.2) continue;
            const h = Math.min(top, size * (0.8 + rand() * 0.5)),
              r = size * 0.36,
              sides = far ? 10 : 16;
            s.add(
              new T.CylinderGeometry(r, r, h, sides, 1, true),
              { color: 0x17162a, gloss: 0.5 },
              dx * size,
              h / 2,
              dz * size
            );
            s.add(new T.CylinderGeometry(r * 0.86, r, 0.05, sides), alloy, dx * size, h + 0.02, dz * size);
          }
        } else if (kind < 0.84) {
          const w = size * 1.7,
            h = Math.min(top, size * 1.5),
            n = Math.round(w / 0.19);
          s.box(alloy, 0, 0.08, 0, w, 0.16, size * 1.4);
          for (let i = 0; i < n; i++)
            s.box(
              { ...alloy, color: 0x2b2b44 },
              -w / 2 + ((i + 0.5) * w) / n,
              h / 2 + 0.16,
              0,
              0.06,
              h,
              size * 1.4
            );
        } else {
          for (let i = 0; i < 3; i++) {
            const at = (i - 1) * size * 0.55,
              h = Math.min(top + 0.4, size * 1.5);
            s.box({ color: 0x242048, gloss: 0.3, kind: SKIN.board }, at, h / 2, 0, 0.09, h, size * 1.8);
            for (let j = 0; j < 4; j++)
              s.box(resin, at + 0.07, h * 0.52, (j - 1.5) * size * 0.42, 0.07, h * 0.5, size * 0.32);
            s.box(
              { color: i % 2 ? 0x8a4dff : 0x38b6ff, glow: 1.6 },
              at,
              h + 0.015,
              0,
              0.05,
              0.03,
              size * 1.7
            );
          }
        }
      },
      Math.floor(rand() * 4) * (Math.PI / 2)
    );
  }
  // The shaft of light rises from a socket below the processor.
  s.at(0, FLOOR, 0, () => {
    const tube = (radius, h, y, look, end = radius) =>
      s.add(new T.CylinderGeometry(end, radius, h, 72), look, 0, y, 0);
    tube(3.5, 0.14, 0.07, dark);
    tube(3.1, 0.1, 0.19, M.steel, 3);
    tube(2.3, 0.16, 0.3, dark);
    for (const [r, look] of [
      [3.42, 0x8a4dff],
      [2.24, 0x38b6ff],
    ])
      s.add(
        new T.TorusGeometry(r, 0.022, 6, 96),
        { color: look, glow: 1.8 },
        0,
        r > 3 ? 0.15 : 0.39,
        0,
        0,
        Math.PI / 2
      );
    for (let i = 0; i < 24; i++) {
      const [x, z] = spot(2.72, (i / 24) * Math.PI * 2);
      s.box(i % 4 ? dark : gold, x, 0.29, z, 0.2, 0.12, 0.42, { ry: (i / 24) * Math.PI * 2 });
    }
  });
  return s.geometry();
}

// A flat plate cut from a polygon in the plane of the board.
function plate(points, height, bevel = 0.05) {
  const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: height - 2 * bevel,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 1,
  });
  return geometry.rotateX(-Math.PI / 2).translate(0, bevel, 0);
}

// The layers of the processor, each around its own origin.
function* processor(material) {
  const group = new T.Group(),
    layer = (build) => {
      const s = solid(FLAT);
      build(s);
      const mesh = new T.Mesh(s.geometry(), material);
      group.add(mesh);
      return mesh;
    };
  const base = layer((s) => {
    s.box({ ...dark, gloss: 0.5 }, 0, 0, 0, 6.6, 0.2, 6.6, { round: 0.06 });
    s.sheet({ ...gold, kind: SKIN.contacts }, 0, 0.102, 0, 6.2, 6.2, 2, 0, -Math.PI / 2);
    for (const [x, z] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ]) {
      s.box({ color: 0x8a4dff, glow: 2 }, x * 3.305, 0, z * 3.305, x ? 0.02 : 6.4, 0.05, z ? 0.02 : 6.4);
      for (let i = 0; i < 22; i++) {
        const at = (i - 10.5) * 0.285;
        s.box(gold, x * 3.1 + (x ? 0 : at), -0.28, z * 3.1 + (z ? 0 : at), 0.07, 0.4, 0.07);
      }
    }
  });
  yield;
  const substrate = layer((s) => {
    s.box({ color: 0x1f1b46, gloss: 0.34 }, 0, 0, 0, 5.9, 0.16, 5.9, { round: 0.05 });
    s.sheet({ color: 0x1b1840, gloss: 0.36, kind: SKIN.board }, 0, 0.082, 0, 5.7, 5.7, 2, 0, -Math.PI / 2);
    const rand = rng(77);
    for (const side of [0, 1, 2, 3])
      s.at(
        0,
        0.08,
        0,
        () => {
          for (let i = 0; i < 15; i++) {
            const x = (i - 7) * 0.3;
            s.box({ color: i % 3 ? 0xb9a58c : 0x6d5a52, gloss: 0.2 }, x, 0.05, 2.12, 0.1, 0.1, 0.19);
            for (const dx of [-0.075, 0.075]) s.box(M.steel, x + dx, 0.05, 2.12, 0.03, 0.105, 0.2);
          }
          for (const x of [-2.35, 2.35]) s.box(resin, x, 0.08, 2.35, 0.55, 0.16, 0.55, { round: 0.02 });
          for (let i = 0; i < 9; i++) s.box(gold, (i - 4) * 0.42 + rand() * 0.1, 0.012, 2.6, 0.2, 0.02, 0.1);
        },
        (side * Math.PI) / 2
      );
  });
  yield;
  const die = layer((s) => {
    // A polished frame around six cores, one for each area.
    s.box({ ...dark, gloss: 0.5 }, 0, -0.02, 0, 3.5, 0.1, 2.6, { round: 0.03 });
    for (const side of [-1, 1]) {
      s.box(M.chrome, 0, 0.07, side * 1.2, 3.62, 0.2, 0.2, { round: 0.05 });
      s.box(M.chrome, side * 1.71, 0.07, 0, 0.2, 0.2, 2.2, { round: 0.05 });
    }
    for (let i = 0; i < 6; i++) {
      const x = ((i % 3) - 1) * 1.05,
        z = i < 3 ? -0.53 : 0.53;
      s.box({ color: 0xffffff, glow: i, kind: SKIN.die }, x, 0.08, z, 0.98, 0.12, 0.99, { round: 0.02 });
    }
    s.box({ color: 0xa88bff, glow: 1.1 }, 0, 0.05, 0, 3.1, 0.04, 0.03);
    for (const x of [-0.525, 0.525]) s.box({ color: 0xa88bff, glow: 1.1 }, x, 0.05, 0, 0.03, 0.04, 2.1);
  });
  yield;
  const corner = solid(FLAT);
  corner.add(
    plate(
      [
        [0.1, 1.72],
        [1.72, 0.1],
        [2.5, 0.1],
        [2.82, 0.42],
        [2.82, 2.5],
        [2.5, 2.82],
        [0.42, 2.82],
        [0.1, 2.5],
      ],
      0.3
    ),
    cover
  );
  corner.box({ color: 0x9a6bff, glow: 2.2 }, 1.1, 0.12, 1.1, 1.9, 0.05, 0.02, { ry: Math.PI / 4 });
  const quarter = corner.geometry();
  const corners = [0, 1, 2, 3].map(() => {
    const mesh = new T.Mesh(quarter, material);
    group.add(mesh);
    return mesh;
  });
  yield;
  const crest = layer((s) => {
    s.add(
      plate(
        [
          [0, 1.56],
          [1.56, 0],
          [0, -1.56],
          [-1.56, 0],
        ].reverse(),
        0.26
      ),
      { ...dark, gloss: 0.62 }
    );
    s.at(0, 0.27, 0.62, () => monogram(s, 1.3), 0, -Math.PI / 2);
  });
  // Rings which carry the processor.
  const ring = (radius, thick, marks) => {
    const s = solid(FLAT);
    s.add(new T.TorusGeometry(radius, thick, 8, 132), M.chrome, 0, 0, 0, 0, Math.PI / 2);
    s.add(
      new T.TorusGeometry(radius - thick * 1.6, 0.013, 5, 132),
      { color: 0x8a5cff, glow: 1.7 },
      0,
      0,
      0,
      0,
      Math.PI / 2
    );
    for (let i = 0; i < marks; i++) {
      const a = (i / marks) * Math.PI * 2,
        [x, z] = spot(radius, a);
      if (i % (marks / 4) === 0) s.box(M.steel, x, 0, z, 0.5, 0.24, 0.3, { ry: a, round: 0.05 });
      else if (i % 3 === 0) s.box(gold, x, 0, z, 0.05, 0.16, 0.16, { ry: a });
    }
    return new T.Mesh(s.geometry(), material);
  };
  const rings = [ring(4.75, 0.06, 72), ring(5.3, 0.045, 60)];
  return { group, base, substrate, die, corners, crest, rings };
}

// Traces lead from the socket to every station and climb up to its platform.
function supply() {
  const list = [];
  for (let i = 0; i < AREAS; i++) {
    const angle = bearing(i),
      place = (r, w, y) => [
        r * Math.sin(angle) + w * Math.cos(angle),
        y,
        r * Math.cos(angle) - w * Math.sin(angle),
      ];
    for (let k = -4; k <= 4; k++) {
      const near = k * 0.17,
        wide = k * 0.31,
        y = FLOOR + 0.03,
        turn = 5.6 + Math.abs(k) * 0.1,
        foot = RING - Math.sqrt(1.35 ** 2 - wide * wide * 0.8);
      const route = [
        place(3.5, near, y),
        place(turn, near, y),
        place(turn + Math.abs(wide - near), wide, y),
        place(foot, wide, y),
        place(foot, wide, -1.15),
      ];
      let along = 0;
      for (let j = 0; j < route.length - 1; j++) {
        const [from, to] = [route[j], route[j + 1]];
        list.push({
          from,
          to,
          along,
          width: 0.022,
          area: i,
          seed: k * 0.37 + i * 0.21,
          speed: 0.5 + 0.06 * (k & 3),
          color: k & 1 ? 0x8f5cff : 0x58b8ff,
        });
        along += Math.hypot(...to.map((v, n) => v - from[n]));
      }
    }
  }
  // Data which rises between the boards.
  const rand = rng(31);
  for (let i = 0; i < 90; i++) {
    const radius = i % 5 ? 22 + rand() * 26 : 6.2 + rand() * 2,
      angle = rand() * Math.PI * 2;
    const [x, z] = spot(radius, angle);
    if (Math.abs(x) < 4.6 && z > 9) continue;
    if (radius < 10 && Math.abs((((angle * 3) / Math.PI + 0.5) % 1) - 0.5) > 0.24) continue;
    const up = i % 2;
    list.push({
      from: [x, up ? FLOOR : CEILING, z],
      to: [x, up ? CEILING : FLOOR, z],
      width: 0.018 + 0.02 * rand(),
      seed: rand(),
      speed: 0.25 + rand() * 0.5,
      color: rand() < 0.4 ? 0x59b9ff : 0x8456ff,
    });
  }
  return list;
}

// Specks of light which drift through the haze.
function sparks(shared, count) {
  const rand = rng(6),
    position = [],
    seed = [];
  for (let i = 0; i < count; i++) {
    const [x, z] = spot(3 + 30 * rand(), rand() * Math.PI * 2);
    position.push(x, FLOOR + (CEILING - FLOOR) * rand(), z);
    seed.push(rand(), rand());
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute('seed', new T.Float32BufferAttribute(seed, 2));
  const points = new T.Points(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: shared,
      vertexShader: `
        attribute vec2 seed;
        uniform float clock,energy;
        uniform vec2 frame;
        varying float level;
        varying vec3 paint;
        void main(){
          vec3 p=position;
          p.y=${FLOOR.toFixed(1)}+mod(p.y+clock*(.08+.3*seed.x*seed.x),${(CEILING - FLOOR).toFixed(1)});
          p.xz+=vec2(sin(clock*.31+seed.y*40.),cos(clock*.27+seed.x*50.))*.3;
          vec4 view=modelViewMatrix*vec4(p,1.);
          float z=-view.z;
          level=(.25+.75*energy)*(.35+.65*sin(clock*(1.+seed.x*2.)+seed.y*60.)*.5+.3)*smoothstep(.8,3.,z)*exp(-z*.03);
          paint=mix(vec3(.58,.42,1.),vec3(.72,.88,1.),seed.y);
          gl_PointSize=clamp(frame.y*(.03+.04*seed.x)/z,1.5,14.);
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader: `
        varying float level;
        varying vec3 paint;
        void main(){
          float r=length(gl_PointCoord-.5);
          gl_FragColor=vec4(paint,level*(exp(-38.*r*r)+.15*exp(-10.*r*r)));
        }`,
    })
  );
  points.frustumCulled = false;
  return points;
}

// Six broken rings echo the six stations. Their lights travel down the
// monitor's axis, beyond the glass, without covering the processor.
function entry(shared) {
  const arcs = [];
  for (let i = 0; i < 6; i++) {
    const radius = 3.6 + i * 0.27;
    const z = GATE.z - 1.2 - i * 2.8;
    const point = (t) => [radius * Math.cos(t), GATE.y - 0.015 * i * i + radius * Math.sin(t), z];
    for (let j = 0; j < 96; j++) {
      if ((j + i * 3) % 16 < 3) continue;
      const a = (j * Math.PI) / 48;
      arcs.push({
        from: point(a),
        to: point(a + Math.PI / 48),
        along: radius * a,
        color: i % 3 === 0 ? 0x75dfff : 0xb28bff,
        width: 0.022,
        seed: i * 0.16,
        speed: 0.32,
      });
    }
    for (let k = 0; k < 18; k++) {
      const [x, y] = point((k * Math.PI) / 9);
      arcs.push({
        from: [x, y, z],
        to: [x, y, z - 2.72],
        color: 0x886dff,
        width: 0.012,
        seed: k * 0.22,
        speed: 0.54,
      });
    }
  }
  const gate = wires(shared, arcs);
  gate.renderOrder = 12;
  return gate;
}

export function* core() {
  const shared = SHARED(),
    scene = new T.Scene();
  const floor = yield* board(shared, AIR);
  scene.add(floor);
  const metal = machine(shared);
  const ground = new T.Mesh(yield* landscape(), metal);
  const above = new T.Mesh(ground.geometry, metal);
  above.position.y = FLOOR + CEILING;
  above.scale.y = -1;
  const chip = yield* processor(metal);
  chip.group.position.y = HEIGHT;
  chip.group.rotation.order = 'YXZ';
  const [inner, outer] = chip.rings;
  inner.position.y = outer.position.y = HEIGHT;
  scene.add(ground, above, chip.group, inner, outer);
  yield;
  // The opening between the covers. It marks the part of the frame which shows
  // the shaft behind it, and wears a lit rim.
  const mouth = new T.Mesh(
    new T.CircleGeometry(2.06, 8, Math.PI / 8).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x05030f, depthWrite: false })
  );
  mouth.material.userData.mask = true;
  Object.assign(mouth.material, {
    transparent: true,
    stencilWrite: true,
    stencilRef: 3,
    stencilZPass: T.ReplaceStencilOp,
  });
  mouth.renderOrder = 20;
  mouth.position.y = 0.36;
  const lip = solid(FLAT);
  for (let i = 0; i < 8; i++)
    lip.at(
      0,
      0,
      0,
      () => {
        lip.box(M.chrome, 0, 0.02, 1.98, 1.72, 0.16, 0.13, { round: 0.03 });
        lip.box({ color: 0xa98cff, glow: 2.4 }, 0, 0.05, 1.905, 1.58, 0.05, 0.02);
      },
      (i * Math.PI) / 4
    );
  const rim = new T.Mesh(lip.geometry(), metal);
  rim.position.y = 0.34;
  chip.group.add(mouth, rim);
  const shaft = tunnel(shared, chip.crest.geometry);
  yield;
  const lines = wires(shared, supply());
  lines.renderOrder = 11;
  const places = Array.from({ length: AREAS }, (_, i) => spot(RING, bearing(i)));
  const light = glows(shared, [
    { at: [0, (FLOOR + CEILING) / 2, 0], size: [5.2, CEILING - FLOOR], color: 0x7d4dff, shape: 1 },
    { at: [0, HEIGHT, 0], size: [17, 13], color: 0x5a35d6, shape: 0 },
    { at: [0, FLOOR + 0.05, 0], size: [11, 11], color: 0x7d4dff, shape: 2 },
    ...places.flatMap(([x, z], area) => [
      { at: [x, -1.02, z], size: [4.6, 4.6], color: ACCENTS[area], shape: 2, area },
      { at: [x, 0.9, z], size: [8, 6.4], color: 0x5a35d6, shape: 0, area },
    ]),
  ]);
  light.renderOrder = 10;
  const motes = sparks(shared, 620);
  motes.renderOrder = 12;
  const gate = entry(shared);
  scene.add(light, lines, motes, gate);
  yield;
  const posts = yield* stations(shared);
  posts.forEach(({ group }, i) => {
    group.position.set(places[i][0], 0, places[i][1]);
    scene.add(group);
  });
  const colors = ACCENTS.map((color) => new T.Color(color));

  const { group, base, substrate, die, corners, crest } = chip;
  const ray = new T.Ray(),
    at = new T.Vector3();
  let aspect = 0,
    clock = 0,
    turned = 0;
  return {
    scene,
    shaft,
    mouth,
    // The part of a station under a point on the screen, or -1.
    pick(camera, area, x, y) {
      ray.origin.setFromMatrixPosition(camera.matrixWorld);
      ray.direction.set(x, y, 0.5).unproject(camera).sub(ray.origin).normalize();
      const { group: post, spots, more } = posts[area];
      let best = 1,
        found = -1;
      [...spots.map((s, i) => [i, ...s]), ...more].forEach(([tool, px, py, pz, r]) => {
        const away = Math.sqrt(ray.distanceSqToPoint(post.localToWorld(at.set(px, py, pz)))) / r;
        if (away < best) [best, found] = [away, tool];
      });
      return found;
    },
    // Where the name of a part belongs on the screen, from -1 to 1.
    anchor(camera, area, tool) {
      const { group: post, spots } = posts[area],
        [x, y, z, r] = spots[tool];
      return post.localToWorld(at.set(x, y + r * 0.72, z)).project(camera);
    },
    update(time, state, camera, frame, mark) {
      const { power, focus, pulse } = state;
      gate.visible = camera.position.z > 27 && state.area < 0;
      if (gate.visible) gate.material.uniforms.alpha.value = 1.75 * range(camera.position.z, 27, 36);
      const energy = 0.12 + 0.88 * (power.reduce((a, b) => a + b, 0) / AREAS);
      shared.clock.value = time;
      shared.energy.value = energy;
      shared.wave.value = pulse;
      shared.power.value = power;
      shared.focus.value = focus;
      shared.frame.value.copy(frame);
      shared.heart.value.set(0, HEIGHT, 0).applyMatrix4(camera.matrixWorldInverse);
      if (aspect !== camera.aspect) {
        // Every station looks at the place where the camera stops for it.
        aspect = camera.aspect;
        posts.forEach(({ group: post }, i) => {
          const view = coreCamera(hold(i), aspect);
          post.rotation.y = Math.atan2(view.x - post.position.x, view.z - post.position.z);
        });
      }
      const dt = Math.min(0.1, Math.max(0, time - clock)),
        ease = time ? 1 - Math.exp(-dt * 11) : 1;
      clock = time;
      turned += dt * (0.15 + 0.85 * focus[4]);
      let near = 0;
      posts.forEach((post, i) => {
        post.own.awake.value = 0.12 + 0.18 * power[i] + 0.7 * focus[i];
        const hot = post.own.hot.value;
        [0, 1, 2].forEach((k) => {
          const goal = mark?.area === i && mark.tool === k ? 1 : 0;
          hot.setComponent(k, hot.getComponent(k) + (goal - hot.getComponent(k)) * ease);
        });
        post.update(time, focus[i], turned);
        if (focus[i] > focus[near]) near = i;
      });
      shared.stage.value.set(places[near][0], places[near][1], focus[near], 0);
      shared.stageColor.value.copy(colors[near]);
      // Rays for the boards, one for each corner of the frame.
      const tall = Math.tan((camera.fov * Math.PI) / 360),
        e = camera.matrixWorld.elements,
        wide = tall * camera.aspect;
      floor.material.uniforms.lens.value.set(
        e[0] * wide,
        e[4] * tall,
        -e[8],
        e[1] * wide,
        e[5] * tall,
        -e[9],
        e[2] * wide,
        e[6] * tall,
        -e[10]
      );

      // The processor turns with the visitor and opens along its axis.
      // At the end it faces the camera, and its covers part around the shaft.
      const { open, turn, face, part, launch } = state,
        toward = (from, to) => from + (to - from) * face;
      group.rotation.set(
        toward(0.66 + 0.03 * Math.sin(time * 0.5), Math.PI / 2),
        toward(turn - 0.32 * open - 0.12, turn),
        0
      );
      group.position.y = HEIGHT + 0.09 * Math.sin(time * 0.62) * (1 - face);
      base.position.y = -1.35 * open - 0.18;
      substrate.position.y = -0.55 * open;
      die.position.y = 0.16 + 0.12 * open;
      const out = 0.85 * open + 0.98 * part;
      corners.forEach((mesh, i) => {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        mesh.rotation.y = (i * Math.PI) / 2;
        mesh.position.set(Math.sin(a) * out, 0.3 + 1.05 * open + 0.35 * part, Math.cos(a) * out);
      });
      crest.position.y = 0.3 + 2.5 * open;
      crest.visible = launch === 0;
      mouth.visible = rim.visible = part > 0;
      mouth.scale.setScalar(Math.max(0.001, part));
      rim.scale.set(Math.max(0.001, part), 1, Math.max(0.001, part));
      inner.rotation.set(
        toward(0.2 + 0.05 * Math.sin(time * 0.21), Math.PI / 2),
        time * 0.09,
        0.12 * (1 - face)
      );
      outer.rotation.set(
        toward(-0.16, Math.PI / 2),
        -time * 0.06,
        (-0.14 + 0.04 * Math.sin(time * 0.17)) * (1 - face)
      );
    },
  };
}
