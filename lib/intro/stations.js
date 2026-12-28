import * as T from 'three';
import { rng } from './random.js';
import { machine, METAL, SKIN, wires } from './machine.js';
import { artwork, glazing, pane } from './panes.js';
import { solid } from './solid.js';

// One station for each skill area, in the order of content/skills.js. A station
// is modeled around its own origin and faces +z, about three units wide. Its
// platform lies at TOP. Every tool of the area has one part, numbered from 1.
export const ACCENTS = [0xafec77, 0xffb54c, 0x74dbab, 0xf9d280, 0xff9460, 0xc2e36a];
const TOP = -0.95;
const M = METAL;
const light = (color, glow = 1.8) => ({ color, glow });
const AMBER = light(0xffb349),
  LIME = light(0x86cf50),
  MINT = light(0x68eab0, 1.5);
// Mark a look as belonging to a tool, so it reacts to the pointer.
const of = (part) => (look) => ({ ...look, kind: (look.kind || 0) + 16 * part });
const ring = (s, look, radius, thick, x, y, z, rx = Math.PI / 2, sides = 72) =>
  s.add(new T.TorusGeometry(radius, thick, 8, sides), look, x, y, z, 0, rx);
const tube = (s, look, radius, height, x, y, z, sides = 48, end = radius) =>
  s.add(new T.CylinderGeometry(end, radius, height, sides), look, x, y, z);
const ball = (s, look, radius, [x, y, z]) => s.add(new T.SphereGeometry(radius, 16, 12), look, x, y, z);
const TAU = Math.PI * 2;

// A slab with round corners, facing +z.
function slab(w, h, d, r, bevel) {
  const x = w / 2 - bevel,
    y = h / 2 - bevel,
    shape = new T.Shape();
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  shape.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2);
  shape.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  shape.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return new T.ExtrudeGeometry(shape, {
    depth: d - 2 * bevel,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 6,
  }).translate(0, 0, bevel - d / 2);
}

function padlock(s, body, bow, size) {
  s.add(slab(size, size * 0.8, size * 0.36, size * 0.14, size * 0.04), body, 0, -size * 0.22, 0);
  s.add(new T.TorusGeometry(size * 0.28, size * 0.07, 10, 24, Math.PI), bow, 0, size * 0.32, 0);
  for (const x of [-1, 1])
    s.rod(bow, [x * size * 0.28, size * 0.12, 0], [x * size * 0.28, size * 0.33, 0], size * 0.07);
  s.box(light(0xffffff, 1.4), 0, -size * 0.22, size * 0.19, size * 0.09, size * 0.24, size * 0.02);
}

// Plug-in daughterboard on a pair of pin headers. A row of six LEDs
// identifies the slot, matching the controls beside the skill name.
function platform(s, slot) {
  const ceramic = { color: 0xe1cba0, gloss: 0.28 };
  const board = { color: 0x14613e, gloss: 0.3, kind: SKIN.board };
  s.box(board, 0, TOP - 0.058, 0, 3.55, 0.116, 2.55, { round: 0.035 });
  s.box(M.dark, 0, TOP - 0.26, 0, 3.26, 0.28, 2.22, { round: 0.045 });
  s.box(ceramic, 0, TOP - 0.46, 0, 3.06, 0.13, 2.04, { round: 0.028 });
  for (const side of [-1, 1]) {
    s.box(M.dark, 0, -2.86, side * 0.81, 2.95, 0.28, 0.33);
    for (let k = 0; k < 18; k++) {
      const x = (k - 8.5) * 0.16;
      s.box(M.gold, x, -2.08, side * 0.81, 0.063, 1.31, 0.063);
      s.box(M.gold, x, TOP - 0.24, side * 1.14, 0.085, 0.245, 0.11);
    }
    for (const back of [-1, 1]) {
      const x = side * 1.57,
        z = back * 1.08;
      tube(s, M.gold, 0.105, 0.05, x, TOP + 0.025, z, 12);
      tube(s, M.steel, 0.076, 0.065, x, TOP + 0.042, z, 6);
      s.box(M.dark, x, TOP + 0.076, z, 0.11, 0.006, 0.022, { ry: 0.63 });
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.25;
    s.box(M.resin, x, TOP + 0.034, 1.11, 0.205, 0.07, 0.19);
    s.box(
      i === slot ? light(ACCENTS[slot], 2.2) : { color: 0x59402a },
      x,
      TOP + 0.07,
      1.145,
      0.136,
      0.07,
      0.13
    );
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = sign * (0.88 + i * 0.12);
      s.box(ceramic, x, TOP + 0.04, 1.105, 0.06, 0.08, 0.165);
      s.box(M.steel, x, TOP + 0.04, 1.19, 0.062, 0.085, 0.035);
    }
  }
}

// Pages, components and the design on top of them.
function frontend({ solidMesh, sheet, group }) {
  const set = new T.Group();
  set.position.set(0.02, 0.98, 0);
  set.rotation.set(0, -0.5, 0);
  group.add(set);
  const sheets = ['browser', 'parts', 'design'].map((name, i) =>
    sheet(name, 2.16, { part: i + 1, body: [0.86, 0.62, 0.3][i] }, set)
  );
  const rails = solidMesh((s) => {
    for (const x of [-1.16, 1.16])
      for (const y of [-0.77, 0.77]) {
        s.rod(M.steel, [x, y, -1.05], [x, y, 1.05], 0.012);
        for (const z of [-1.05, 1.05]) ball(s, AMBER, 0.028, [x, y, z]);
      }
  }, set);
  solidMesh((s) => {
    // The brackets of a tag.
    s.at(
      -0.72,
      TOP + 0.3,
      0.86,
      () => {
        const bar = (x, y, turn, length = 0.3) =>
          s.box(M.chrome, x, y, 0, length, 0.085, 0.13, { rz: turn, round: 0.02 });
        for (const side of [-1, 1]) {
          bar(side * 0.36, 0.085, side * -0.62);
          bar(side * 0.36, -0.085, side * 0.62);
        }
        bar(0, 0, 1.24, 0.46);
        s.box(M.dark, 0, -0.25, 0, 1.1, 0.08, 0.34, { round: 0.02 });
        s.box(AMBER, 0, -0.215, 0.175, 0.9, 0.02, 0.01);
      },
      0.12
    );
  });
  return {
    spots: [
      [-0.72, 1.5, -0.3, 0.75],
      [0.1, 1.0, 0, 0.62],
      [0.86, 0.56, 0.4, 0.78],
    ],
    update(time, focus) {
      sheets.forEach((mesh, i) => {
        const k = i - 1;
        mesh.position.set(
          k * (0.1 + 0.34 * focus),
          -k * (0.05 + 0.24 * focus) + 0.03 * Math.sin(time * 0.8 + i * 1.7),
          k * (0.16 + 0.5 * focus)
        );
      });
      set.rotation.y = -0.5 + 0.06 * Math.sin(time * 0.4);
      rails.scale.z = 0.35 + 0.65 * focus;
    },
  };
}

// A rack of servers which passes requests on to a locked store.
function backend({ solidMesh, lines, group }) {
  const go = of(1),
    store = of(2);
  const rack = new T.Group();
  rack.position.set(-0.52, TOP, -0.1);
  rack.rotation.y = 0.42;
  group.add(rack);
  const W = 1.3,
    D = 1.05,
    H = 2.78;
  const blade = (s, y, seed) => {
    s.box(go(M.dark), 0, y, -0.04, W - 0.16, 0.27, D - 0.1);
    s.box(go({ color: 0x443c31, gloss: 0.5, kind: SKIN.blade }), 0, y, D / 2 - 0.07, W - 0.13, 0.28, 0.05);
    for (const x of [-1, 1])
      s.box(go(M.steel), x * (W / 2 - 0.12), y, D / 2 - 0.02, 0.03, 0.2, 0.06, { round: 0.008 });
    for (let i = 0; i < 5; i++)
      s.box(
        go((seed * 7 + i * 3) % 5 ? (i % 2 ? AMBER : MINT) : LIME),
        W / 2 - 0.22 - i * 0.055,
        y + 0.07,
        D / 2 - 0.04,
        0.03,
        0.03,
        0.02
      );
    s.box(go(light(0x86cf50, 1.3)), -0.18, y - 0.085, D / 2 - 0.042, 0.56, 0.018, 0.01);
  };
  solidMesh((s) => {
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        s.box(go(M.alloy), (x * W) / 2, H / 2, (z * D) / 2, 0.08, H, 0.08, { round: 0.012 });
    for (const y of [0.05, H - 0.04]) s.box(go(M.alloy), 0, y, 0, W + 0.1, 0.1, D + 0.1, { round: 0.015 });
    for (const x of [-1, 1])
      s.box(go(light(0x86cf50, 1.7)), x * (W / 2 + 0.001), H / 2, D / 2 + 0.042, 0.022, H - 0.3, 0.008);
    s.box(go({ color: 0x191814, gloss: 0.3 }), 0, H / 2, -D / 2, W, H - 0.15, 0.03);
    for (const i of [0, 1, 3, 4, 6, 7]) blade(s, 0.29 + i * 0.315, i);
  }, rack);
  const sliding = [2, 5].map((i) => solidMesh((s) => blade(s, 0.29 + i * 0.315, i), rack));

  const drum = [1.06, 0.12];
  solidMesh((s) => {
    for (let i = 0; i < 3; i++) {
      const y = TOP + 0.24 + i * 0.43;
      tube(s, store(M.dark), 0.5, 0.34, drum[0], y, drum[1]);
      for (const side of [-1, 1])
        ring(s, store(M.chrome), 0.5, 0.03, drum[0], y + side * 0.17, drum[1], Math.PI / 2, 48);
      ring(s, store(i === 1 ? AMBER : LIME), 0.503, 0.014, drum[0], y, drum[1], Math.PI / 2, 48);
    }
  });
  const guard = solidMesh((s) => {
    padlock(s, store(M.chrome), store(M.steel), 0.42);
  });
  const halo = solidMesh((s) => {
    ring(s, store(M.steel), 0.44, 0.018, 0, 0, 0, Math.PI / 2, 48);
    for (let i = 0; i < 8; i++)
      s.box(
        store(AMBER),
        Math.sin((i / 8) * TAU) * 0.44,
        0,
        Math.cos((i / 8) * TAU) * 0.44,
        0.03,
        0.05,
        0.09,
        {
          ry: (i / 8) * TAU,
        }
      );
  });
  // Requests come in from the left, and go on to the store.
  const routes = [
    [
      [-1.9, 1.95, 0.9],
      [-1.45, 1.95, 0.75],
      [-0.95, 1.72, 0.58],
    ],
    [
      [0.18, 1.3, 0.3],
      [0.62, 1.62, 0.36],
      [1.06, 1.2, 0.2],
      [1.06, 0.4, 0.12],
    ],
    [
      [0.18, 0.55, 0.46],
      [0.4, 0.35, 0.62],
      [0.72, 0.05, 0.46],
    ],
  ].map((points) => new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))));
  lines(
    routes.flatMap((route, k) => {
      const points = route.getPoints(14);
      return points.slice(1).map((to, i) => ({
        from: points[i].toArray(),
        to: to.toArray(),
        along: i * 0.1,
        width: 0.014,
        color: k === 1 ? 0xffc467 : 0x84bf63,
        seed: k * 0.3,
        speed: 0.7,
        area: 1,
      }));
    })
  );
  const packets = Array.from({ length: 6 }, (_, i) => {
    const mesh = solidMesh((s) => {
      s.box(i % 2 ? light(0xffe39c, 1.6) : light(0xa4ee76, 2), 0, 0, 0, 0.075, 0.075, 0.075, {
        round: 0.012,
      });
      s.box(M.steel, 0, 0, 0, 0.1, 0.02, 0.1);
    });
    mesh.userData = { route: routes[i % 3], shift: i * 0.37 };
    return mesh;
  });
  return {
    spots: [
      [-0.52, 0.5, 0.1, 1.15],
      [1.06, 0.1, 0.12, 0.72],
    ],
    update(time, focus) {
      sliding.forEach((mesh, i) => (mesh.position.z = focus * (0.2 + 0.1 * Math.sin(time * 0.7 + i * 2.4))));
      guard.position.set(drum[0], 1 + 0.03 * Math.sin(time * 1.1), drum[1]);
      guard.rotation.y = -0.2 + 0.5 * Math.sin(time * 0.6);
      halo.position.set(drum[0], 0.86, drum[1]);
      halo.rotation.y = time * 0.5;
      for (const mesh of packets) {
        const t = (time * 0.32 + mesh.userData.shift) % 1;
        mesh.userData.route.getPoint(t, mesh.position);
        mesh.rotation.set(time, time * 1.3, 0);
        mesh.scale.setScalar(Math.max(0.001, focus * Math.min(1, 6 * t, 6 * (1 - t))));
      }
    },
  };
}

// A phone, and work which waits outside it until the ring brings it back.
function mobile({ solidMesh, sheet, group }) {
  const app = of(1),
    sync = of(2);
  const phone = new T.Group();
  phone.position.y = 1.02;
  group.add(phone);
  solidMesh((s) => {
    s.add(slab(1.26, 2.52, 0.13, 0.15, 0.03), app(M.chrome));
    s.add(slab(1.19, 2.45, 0.02, 0.13, 0.004), app({ color: 0x050d09, gloss: 0.5 }), 0, 0, 0.06);
    s.add(slab(1.16, 2.42, 0.02, 0.12, 0.004), app({ color: 0x133323, gloss: 0.6 }), 0, 0, -0.062);
    s.add(slab(0.5, 0.52, 0.05, 0.13, 0.015), app(M.alloy), 0.28, 0.9, -0.085, Math.PI);
    for (const [x, y] of [
      [0.18, 1],
      [0.38, 1],
      [0.18, 0.8],
    ]) {
      s.add(new T.CylinderGeometry(0.08, 0.08, 0.05, 24), app(M.steel), x, y, -0.115, 0, Math.PI / 2);
      s.add(
        new T.CylinderGeometry(0.06, 0.06, 0.06, 24),
        app({ color: 0x111a13, gloss: 0.7 }),
        x,
        y,
        -0.117,
        0,
        Math.PI / 2
      );
    }
    for (const y of [0.55, 0.28]) s.box(app(M.steel), 0.632, y, 0, 0.02, 0.2, 0.05, { round: 0.008 });
  }, phone);
  const face = sheet('phone', 1.13, { part: 1, body: 0.98, radius: 0.12, lit: 1.12 }, phone);
  face.position.z = 0.076;
  solidMesh((s) => {
    tube(s, M.alloy, 0.42, 0.1, 0, TOP + 0.05, 0, 40);
    ring(s, light(0xbaf58d, 2), 0.36, 0.014, 0, TOP + 0.105, 0, Math.PI / 2, 40);
  });
  const loop = solidMesh((s) => {
    ring(s, sync(M.steel), 1.36, 0.024, 0, 0, 0, Math.PI / 2, 110);
    ring(s, sync(LIME), 1.31, 0.009, 0, 0, 0, Math.PI / 2, 110);
    for (const a of [0, Math.PI]) {
      // Two arrows chase each other.
      s.add(
        new T.ConeGeometry(0.1, 0.24, 4),
        sync(AMBER),
        1.36 * Math.cos(a),
        0,
        1.36 * Math.sin(a),
        -a,
        a ? -Math.PI / 2 : Math.PI / 2
      );
      for (let i = 1; i < 8; i++)
        s.box(
          sync(light(0xffb349, 1.6 - i * 0.18)),
          1.36 * Math.cos(a - i * 0.09),
          0.035,
          1.36 * Math.sin(a - i * 0.09),
          0.06,
          0.012,
          0.07,
          { ry: -(a - i * 0.09) }
        );
    }
  });
  const cards = [
    [-1.22, 1.85, 0.5, 0.42],
    [1.24, 1.42, 0.42, -0.42],
    [-1.2, 0.72, 0.6, 0.38],
  ].map(([x, y, z, turn]) => {
    const mesh = sheet('card', 0.98, { part: 2, body: 0.8, radius: 0.08 });
    mesh.userData = { x, y, z, turn };
    return mesh;
  });
  return {
    spots: [
      [0, 1.02, 0, 0.95],
      [-1.2, 1.2, 0.5, 0.62],
    ],
    more: [
      [1, 1.24, 1.42, 0.42, 0.5],
      [1, 0.9, 0.05, 1, 0.4],
    ],
    update(time, focus) {
      phone.rotation.set(
        0.04 * Math.sin(time * 0.5),
        -0.3 + 0.3 * Math.sin(time * 0.45) - (1 - focus) * 2.6,
        0
      );
      phone.position.y = 1.02 + 0.035 * Math.sin(time * 0.9);
      loop.position.set(0, 0.08, 0);
      loop.rotation.set(0.2, -time * 0.55, 0.12, 'XZY');
      cards.forEach((mesh, i) => {
        const { x, y, z, turn } = mesh.userData;
        const t = (time * 0.12 + i / 3) % 1;
        const out =
          focus * Math.min(T.MathUtils.smoothstep(t, 0, 0.16), 1 - T.MathUtils.smoothstep(t, 0.84, 1));
        mesh.position.set(
          x * (0.25 + 0.75 * out),
          y - (1 - out) * 0.2 + 0.03 * Math.sin(time + i * 2),
          z * out + 0.12
        );
        mesh.rotation.y = turn * out;
        mesh.scale.setScalar(Math.max(0.001, out));
      });
    },
  };
}

// Discs of storage behind one table, and a ring of linked ones around them.
function database({ solidMesh, sheet, lines }) {
  const table = of(1),
    around = of(2);
  const X = -0.34;
  const discs = [0, 1, 2].map((i) =>
    solidMesh((s) => {
      tube(s, table(M.dark), 0.9, 0.42, 0, 0, 0, 72);
      for (const side of [-1, 1]) {
        ring(s, table(M.chrome), 0.9, 0.032, 0, side * 0.21, 0);
        tube(s, table({ color: 0x194126, gloss: 0.4, kind: SKIN.board }), 0.82, 0.02, 0, side * 0.212, 0, 72);
        ring(s, table(light(0x86cf50, 1.4)), 0.7, 0.01, 0, side * 0.224, 0);
      }
      ring(s, table(i === 1 ? AMBER : light(0xffb349, 1.1)), 0.904, 0.013, 0, 0.06, 0);
      for (let k = 0; k < 44; k++) {
        const a = (k / 44) * TAU,
          on = (k * 5 + i * 3) % 7;
        s.box(
          table(on ? { color: 0x3d4e38, gloss: 0.4 } : MINT),
          Math.sin(a) * 0.905,
          -0.07,
          Math.cos(a) * 0.905,
          0.07,
          0.07,
          0.02,
          { ry: a }
        );
      }
    })
  );
  const rows = sheet('rows', 1.72, { part: 1, body: 0.86, radius: 0.08 });
  const guard = solidMesh((s) => padlock(s, around(M.chrome), around(M.steel), 0.36));
  const orbit = solidMesh((s) => {
    ring(s, around(M.steel), 1.42, 0.016, 0, 0, 0, Math.PI / 2, 110);
    ring(s, around(AMBER), 1.39, 0.007, 0, 0, 0, Math.PI / 2, 110);
  });
  orbit.position.set(X, 0.86, 0);
  orbit.rotation.set(0.26, 0, -0.3);
  const links = [0, 1, 2].map(() => sheet('link', 0.6, { part: 2, body: 0.8, radius: 0.05 }));
  lines(
    [0, 1, 2].map((i) => ({
      from: [X, TOP, 0],
      to: [X, 2.35, 0],
      width: 0.1 - i * 0.03,
      color: 0xffc467,
      seed: i * 0.3,
      speed: 0.6 + i * 0.2,
      area: 3,
    }))
  );
  const at = new T.Vector3();
  return {
    spots: [
      [0.72, 0.55, 0.9, 0.95],
      [X, 1.95, 0, 0.62],
    ],
    more: [
      [0, X - 0.2, 0.3, 0.3, 0.95],
      [1, -1.5, 1.3, 0.3, 0.45],
    ],
    update(time, focus) {
      discs.forEach((mesh, i) => {
        mesh.position.set(X, TOP + 0.42 + i * (0.46 + 0.2 * focus) + 0.02 * Math.sin(time * 0.9 + i), 0);
        mesh.rotation.y = time * (i % 2 ? -0.22 : 0.16);
      });
      rows.position.set(0.62 + 0.14 * focus, 0.42 + 0.02 * Math.sin(time * 0.8), 0.75 + 0.35 * focus);
      rows.rotation.y = -0.36 + 0.04 * Math.sin(time * 0.5);
      rows.scale.setScalar(0.55 + 0.45 * focus);
      guard.position.set(X, 2.1 + 0.16 * focus + 0.03 * Math.sin(time * 1.1), 0);
      guard.rotation.y = 0.45 * Math.sin(time * 0.6);
      links.forEach((mesh, i) => {
        const a = time * 0.22 + (i / 3) * TAU;
        at.set(Math.cos(a) * 1.42, 0, Math.sin(a) * 1.42)
          .applyEuler(orbit.rotation)
          .add(orbit.position);
        mesh.position.copy(at);
        mesh.rotation.y = 0.24 * Math.cos(a);
        mesh.scale.setScalar(0.4 + 0.6 * focus);
      });
    },
  };
}

// Gears of a build, containers on a loop and a history with branches.
const PITCH = 0.1;
function gear(teeth) {
  const r = (teeth * PITCH) / 2,
    shape = new T.Shape(),
    point = (radius, a) => [Math.cos(a) * radius, Math.sin(a) * radius];
  for (let i = 0; i < teeth; i++)
    for (const [radius, at] of [
      [r - 0.055, -0.3],
      [r - 0.055, -0.27],
      [r + 0.05, -0.13],
      [r + 0.05, 0.13],
      [r - 0.055, 0.27],
    ]) {
      const p = point(radius, ((i + at) / teeth) * TAU);
      i || at !== -0.3 ? shape.lineTo(...p) : shape.moveTo(...p);
    }
  const holes = teeth > 12 ? 6 : 5,
    middle = r * 0.56;
  for (let i = 0; i < holes; i++) {
    const hole = new T.Path();
    hole.absarc(...point(middle, (i / holes) * TAU), r * (teeth > 12 ? 0.2 : 0.17), 0, TAU, true);
    shape.holes.push(hole);
  }
  const depth = 0.16;
  return new T.ExtrudeGeometry(shape, {
    depth,
    bevelSize: 0.012,
    bevelThickness: 0.015,
    bevelSegments: 2,
    curveSegments: 8,
  }).translate(0, 0, -depth / 2);
}

function devops({ solidMesh, lines, group }) {
  const make = of(1),
    docker = of(2),
    git = of(3);
  const set = new T.Group();
  set.position.set(-0.52, 1.0, -0.12);
  set.rotation.y = 0.3;
  group.add(set);
  const N = [16, 10, 8],
    main = N[0] * PITCH * 0.5;
  const wheels = [
    [0, 0],
    [0.62, (N[0] + N[1]) * 0.05],
    [-0.92, (N[0] + N[2]) * 0.05],
  ].map(([angle, away], i) => {
    const mesh = solidMesh((s) => {
      const r = N[i] * PITCH * 0.5;
      s.add(gear(N[i]), make(i === 0 ? { color: 0x736553, gloss: 0.92 } : i === 1 ? M.gold : M.steel));
      s.add(new T.TorusGeometry(r * 0.83, 0.011, 6, 64), make(i ? AMBER : LIME), 0, 0, 0.1);
      s.add(new T.CylinderGeometry(r * 0.2, r * 0.2, 0.28, 24), make(M.chrome), 0, 0, 0, 0, Math.PI / 2);
      s.add(new T.CylinderGeometry(r * 0.09, r * 0.09, 0.3, 6), make(M.dark), 0, 0, 0, 0, Math.PI / 2);
    }, set);
    mesh.position.set(Math.cos(angle) * away, Math.sin(angle) * away, 0);
    mesh.userData = { angle, teeth: N[i] };
    return mesh;
  });
  solidMesh((s) => {
    const [, b, c] = wheels.map((w) => w.position);
    const back = -0.22;
    for (const p of [b, c]) s.rod(make(M.dark), [0, 0, back], [p.x, p.y, back], 0.07, 0.05, 8);
    s.rod(make(M.dark), [0, 0, back], [0, TOP - 1.0, back], 0.07, 0.11, 8);
    s.rod(make(M.steel), [0, main * -0.5, back], [0, main * -0.5 - 0.08, back], 0.1);
  }, set);

  // Containers travel along a rail around the platform.
  const crate = (s, x, y, z, i, ry = 0) =>
    s.at(
      x,
      y,
      z,
      () => {
        const color = [0x8b612d, 0x548253, 0xa28c3b, 0x654437][i % 4];
        s.box(docker({ color, gloss: 0.3, kind: SKIN.fins }), 0, 0, 0, 0.44, 0.2, 0.2);
        for (const dx of [-1, 1])
          for (const dy of [-1, 1]) s.box(docker(M.alloy), 0, dy * 0.1, dx * 0.1, 0.46, 0.022, 0.022);
        for (const dx of [-1, 1])
          for (const dz of [-1, 1]) s.box(docker(M.alloy), dx * 0.22, 0, dz * 0.1, 0.022, 0.22, 0.022);
        s.box(docker(i % 2 ? MINT : AMBER), 0.222, 0.045, 0.05, 0.01, 0.03, 0.05);
      },
      ry
    );
  const R = 1.06;
  solidMesh((s) => {
    for (const r of [R - 0.08, R + 0.08]) ring(s, docker(M.steel), r, 0.013, 0, TOP + 0.03, 0);
    ring(s, docker(LIME), R, 0.009, 0, TOP + 0.015, 0);
  });
  const train = solidMesh((s) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      for (let k = 0; k < 1 + (i % 3 === 0); k++)
        crate(s, Math.sin(a) * R, TOP + 0.165 + k * 0.225, Math.cos(a) * R, i + k * 2, a);
    }
  });

  // Commits, with two branches which are merged again.
  const X = 1.18,
    commits = [
      [0, -0.3],
      [0, 0.2],
      [0, 0.72],
      [0, 1.24],
      [0, 1.76],
      [0, 2.3],
      [0.42, 0.62],
      [0.42, 1.08],
      [-0.36, 1.5],
      [-0.36, 1.92],
    ].map(([x, y]) => [X + x, y, 0.28]);
  const routes = [
    [0, 1, 2, 3, 4, 5],
    [1, 6, 7, 4],
    [3, 8, 9, 5],
  ];
  const curves = routes.map((route) => {
    const path = new T.CurvePath();
    for (let i = 0; i < route.length - 1; i++) {
      const a = new T.Vector3(...commits[route[i]]),
        b = new T.Vector3(...commits[route[i + 1]]),
        bend = (b.y - a.y) * 0.55;
      path.add(new T.CubicBezierCurve3(a, a.clone().setY(a.y + bend), b.clone().setY(b.y - bend), b));
    }
    return path;
  });
  solidMesh((s) => {
    commits.forEach((p, i) => {
      s.add(new T.TorusGeometry(0.085, 0.026, 10, 28), git(M.chrome), ...p);
      ball(s, git(i > 7 ? MINT : i > 5 ? AMBER : light(0x97ce59, 2)), 0.055, p);
    });
    s.rod(git(M.steel), [X, TOP, 0.28], [X, -0.38, 0.28], 0.022, 0.022);
    tube(s, git(M.alloy), 0.16, 0.06, X, TOP + 0.03, 0.28, 24);
  });
  lines(
    curves.flatMap((curve, k) => {
      const points = curve.getSpacedPoints(k ? 26 : 12);
      return points.slice(1).map((to, i) => ({
        from: points[i].toArray(),
        to: to.toArray(),
        along: i * 0.12,
        width: 0.034,
        color: [0x97ce59, 0xffc467, 0x68eab0][k],
        seed: k * 0.35,
        speed: 0.55,
        area: 4,
      }));
    })
  );
  return {
    spots: [
      [-0.45, 1.05, 0, 1.0],
      [0, TOP + 0.25, 0.75, 0.62],
      [1.2, 1.2, 0.28, 0.72],
    ],
    more: [
      [1, 0.85, TOP + 0.25, 0.6, 0.5],
      [1, -0.85, TOP + 0.25, 0.6, 0.5],
      [2, 1.2, 0.1, 0.28, 0.5],
      [2, 1.2, 2.1, 0.28, 0.5],
    ],
    update(time, focus, turn) {
      const drive = turn * 0.5;
      wheels[0].rotation.z = drive;
      for (const mesh of wheels.slice(1)) {
        // Teeth of one wheel meet the gaps of the other.
        const { angle, teeth } = mesh.userData;
        mesh.rotation.z = angle + Math.PI + ((angle - drive) * N[0] - Math.PI) / teeth;
      }
      train.rotation.y = -turn * 0.16;
      set.position.y = 1 + 0.02 * focus * Math.sin(time * 0.9);
    },
  };
}

// A cloud of points settles into a graph, with its shortest path lit.
const NODES = [
  [-1.4, 1.1, 0.1],
  [-1.08, 1.98, -0.25],
  [-0.9, 0.55, 0.35],
  [-0.52, 1.36, 0.42],
  [-0.36, 2.38, 0],
  [-0.22, 0.5, -0.35],
  [0.1, 1.8, -0.4],
  [0.2, 1.02, 0.32],
  [0.56, 2.26, 0.3],
  [0.66, 0.42, 0.1],
  [0.86, 1.42, -0.1],
  [1.34, 1.98, 0.1],
  [1.48, 0.98, 0.2],
];
const EDGES = [
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 3],
  [1, 4],
  [2, 3],
  [2, 5],
  [3, 6],
  [3, 7],
  [4, 6],
  [4, 8],
  [5, 7],
  [5, 9],
  [6, 7],
  [6, 8],
  [6, 10],
  [7, 9],
  [7, 10],
  [8, 11],
  [9, 12],
  [10, 11],
  [10, 12],
];
const ROUTE = [0, 3, 7, 10, 11];

function data({ solidMesh, sheet, lines, group, shared }) {
  const graph = of(1),
    frame = of(2),
    cluster = of(3);
  const onRoute = (a, b) =>
    ROUTE.some((n, i) => i && ((ROUTE[i - 1] === a && n === b) || (ROUTE[i - 1] === b && n === a)));
  const net = new T.Group();
  net.position.y = 0.1;
  group.add(net);
  solidMesh((s) => {
    NODES.forEach((p, i) => {
      const k = ROUTE.indexOf(i);
      if (k < 0) ball(s, graph(M.chrome), 0.075, p);
      else {
        ball(
          s,
          graph(light(k === 0 || k === 4 ? 0xffffff : 0xffe39c, 1.4)),
          k === 0 || k === 4 ? 0.09 : 0.07,
          p
        );
        s.add(new T.TorusGeometry(0.135, 0.014, 8, 36), graph(M.steel), ...p);
      }
    });
  }, net);
  lines(
    EDGES.map(([a, b], i) => {
      const lit = onRoute(a, b);
      return {
        from: NODES[a],
        to: NODES[b],
        width: lit ? 0.042 : 0.012,
        color: lit ? 0xffd583 : 0x89cb58,
        seed: i * 0.13,
        speed: 0.4,
        area: 5,
      };
    }),
    net
  );

  // Points along the edges, and the cloud they come from.
  const rand = rng(88),
    count = 620,
    a = [],
    b = [],
    cloud = [],
    seed = [];
  for (let i = 0; i < count; i++) {
    const [from, to] = EDGES[Math.floor(rand() * EDGES.length)];
    a.push(...NODES[from]);
    b.push(...NODES[to]);
    const u = rand() * 2 - 1,
      t = rand() * TAU,
      r = 0.6 + 1.1 * Math.cbrt(rand());
    cloud.push(
      r * Math.sqrt(1 - u * u) * Math.cos(t),
      1.4 + r * u * 0.75,
      r * Math.sqrt(1 - u * u) * Math.sin(t)
    );
    seed.push(rand(), rand());
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(cloud, 3));
  geometry.setAttribute('a', new T.Float32BufferAttribute(a, 3));
  geometry.setAttribute('b', new T.Float32BufferAttribute(b, 3));
  geometry.setAttribute('seed', new T.Float32BufferAttribute(seed, 2));
  const points = new T.Points(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: shared,
      vertexShader: `
        attribute vec3 a,b;
        attribute vec2 seed;
        uniform float clock,focus[6],power[6];
        uniform vec2 frame;
        varying float level;
        varying vec3 paint;
        void main(){
          float t=smoothstep(seed.y*.45,.55+seed.y*.45,focus[5]);
          float w=clock*(.4+seed.x);
          vec3 cloud=position+.12*vec3(sin(w+seed.y*30.),cos(w*.8+seed.x*40.),sin(w*.6+seed.x*20.));
          vec3 edge=mix(a,b,fract(seed.x+clock*(.06+.1*seed.y)))+(seed.y-.5)*.05;
          vec4 view=modelViewMatrix*vec4(mix(cloud,edge,t),1.);
          level=(.2+.5*power[5]+.5*focus[5])*(.45+.55*sin(clock*2.+seed.x*60.))*exp(view.z*.02);
          paint=mix(vec3(.63,1.,.45),vec3(1.,.8,.32),seed.x);
          gl_PointSize=clamp(frame.y*(.045+.05*seed.y*seed.y)/-view.z,2.,16.);
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader: `
        varying float level;
        varying vec3 paint;
        void main(){
          float r=length(gl_PointCoord-.5);
          gl_FragColor=vec4(paint,max(0.,level)*(exp(-46.*r*r)+.14*exp(-11.*r*r)));
        }`,
    })
  );
  points.renderOrder = 12;
  points.frustumCulled = false;
  net.add(points);

  // Columns of a table, as bars.
  const bars = solidMesh((s) => {
    for (let i = 0; i < 7; i++)
      for (let k = 0; k < 4; k++) {
        const h = 0.14 + 0.5 * Math.abs(Math.sin(i * 0.62 + k * 0.9) * Math.cos(i * 0.31 - k * 0.5));
        const paint = new T.Color(0x518735).lerp(new T.Color(0xffc467), h * 1.5);
        s.box(
          frame({ color: paint, gloss: 0.4, glow: 0.35 }),
          (i - 3) * 0.15,
          h / 2,
          (k - 1.5) * 0.15,
          0.105,
          h,
          0.105
        );
        s.box(frame(light(paint, 2)), (i - 3) * 0.15, h, (k - 1.5) * 0.15, 0.107, 0.012, 0.107);
      }
  });
  bars.position.set(0.02, TOP + 0.05, 0.78);
  solidMesh((s) => s.box(frame(M.alloy), 0.02, TOP + 0.025, 0.78, 1.16, 0.05, 0.7, { round: 0.015 }));
  const numbers = sheet('frame', 0.98, { part: 2, body: 0.84, radius: 0.05 });

  // Blocks of one file, spread over a cluster.
  const cubes = [];
  const block = solidMesh((s) => {
    s.box(cluster(M.alloy), 0, 0, 0, 0.2, 0.2, 0.2, { round: 0.025 });
    s.box(cluster(light(0x8fe775, 1.6)), 0, 0, 0.101, 0.09, 0.09, 0.004);
    s.box(cluster(light(0x8fe775, 1.2)), 0, 0, 0, 0.204, 0.012, 0.204);
  });
  for (let i = 0; i < 12; i++) {
    const mesh = i ? new T.Mesh(block.geometry, block.material) : block;
    mesh.userData = { x: (i % 3) - 1, y: Math.floor(i / 6), z: (Math.floor(i / 3) % 2) - 0.5 };
    group.add(mesh);
    cubes.push(mesh);
  }
  return {
    spots: [
      [0, 1.55, 0, 1.0],
      [-0.55, -0.4, 0.85, 0.72],
      [1.05, -0.45, 0.4, 0.5],
    ],
    more: [
      [0, -0.95, 1.4, 0, 0.6],
      [0, 1.05, 1.5, 0, 0.6],
    ],
    update(time, focus) {
      net.rotation.y = 0.16 * Math.sin(time * 0.35);
      bars.scale.y = 0.25 + focus * (0.95 + 0.12 * Math.sin(time * 1.2));
      numbers.position.set(-1.0, -0.22 + 0.02 * Math.sin(time), 0.92);
      numbers.rotation.set(-0.12, 0.34, 0);
      numbers.scale.setScalar(0.5 + 0.5 * focus);
      const gap = 0.21 + focus * (0.075 + 0.02 * Math.sin(time * 0.9));
      cubes.forEach((mesh, i) => {
        const { x, y, z } = mesh.userData;
        mesh.position.set(
          1.02 + x * gap,
          TOP + 0.13 + y * gap + 0.012 * focus * Math.sin(time * 1.4 + i),
          0.42 + z * gap
        );
        mesh.rotation.y = 0;
      });
    },
  };
}

export function* stations(shared) {
  const map = yield* artwork();
  yield;
  const list = [];
  for (const [i, build] of [frontend, backend, mobile, database, devops, data].entries()) {
    const group = new T.Group(),
      own = {
        awake: { value: 0 },
        hot: { value: new T.Vector4() },
        accent: { value: new T.Color(ACCENTS[i]).convertLinearToSRGB() },
      };
    const metal = machine(shared, own),
      glass = glazing(shared, map, own);
    // A mesh is empty at first. Its parts follow one by one, in steps.
    const parts = [];
    const solidMesh = (paint, parent = group) => {
      const mesh = new T.Mesh(new T.BufferGeometry(), metal);
      parts.push([paint, mesh.geometry]);
      parent.add(mesh);
      return mesh;
    };
    const sheet = (name, width, options, parent = group) => {
      const mesh = new T.Mesh(pane(name, width, options), glass);
      mesh.renderOrder = 13;
      parent.add(mesh);
      return mesh;
    };
    const lines = (paths, parent = group) => {
      const mesh = wires(shared, paths);
      mesh.renderOrder = 11;
      parent.add(mesh);
    };
    solidMesh((s) => platform(s, i));
    const { spots, more = [], update } = build({ group, shared, solidMesh, sheet, lines });
    list.push({ group, own, spots, more, update });
    yield;
    for (const [paint, geometry] of parts) {
      const s = solid(99); // Faces stay whole: light is worked out for every pixel.
      paint(s);
      s.geometry(geometry);
      yield;
    }
  }
  return list;
}
