import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { range } from './timeline.js';
import { finish, halos } from './finish.js';
import { PROJECTS } from '../../content/projects.js';

export const ACCENTS = [0x4fd6a8, 0xf2bd4e, 0xff9150, 0x86d66a, 0xec7350, 0xffbf75, 0x6fd6a0, 0x9ade5e];

const ink = 0x1f1812,
  metal = 0x8f8067,
  white = 0xeadfc3;
const tau = 2 * Math.PI;

const finishes = {
  [ink]: { metal: 0.12, gloss: 0.78 },
  [metal]: { metal: 1, gloss: 0.8 },
  [white]: { metal: 0, gloss: 0.6 },
};

// Each miniature shares a coordinate system with its own turntable.
export function miniature(index, shared) {
  const root = new T.Group(),
    motion = [],
    flares = [],
    materials = new Map(),
    accent = ACCENTS[index];
  // Parts of the same finish share one material.
  function paint(color, lit = false, box = false) {
    const key = [color, lit, box].join();
    if (!materials.has(key))
      materials.set(key, finish(shared, color, { ...finishes[color], lit: lit ? 1 : 0, box }));
    return materials.get(key);
  }
  const glow = paint(accent, true);
  const cube = new T.BoxGeometry();
  const bars = new Map();
  function add(parent, mesh, x, y, z) {
    parent.add(mesh);
    mesh.position.set(x, y, z);
    return mesh;
  }
  function mesh(parent, g, c, x, y, z) {
    return add(parent, new T.Mesh(g, c.isMaterial ? c : paint(c, false, g === cube)), x, y, z);
  }
  function box(parent, c, x, y, z, w, h, d, r = 0) {
    if (r) return mesh(parent, new RoundedBoxGeometry(w, h, d, 2, r), c, x, y, z);
    // Static windows, keys and rails of the same finish share one draw call.
    if (parent === root) {
      const part = new T.Object3D();
      part.position.set(x, y, z);
      part.scale.set(w, h, d);
      if (!bars.has(c)) bars.set(c, []);
      bars.get(c).push(part);
      return part;
    }
    const part = mesh(parent, cube, c, x, y, z);
    part.scale.set(w, h, d);
    return part;
  }
  function disk(parent, c, x, y, z, r, h) {
    return mesh(parent, new T.CylinderGeometry(r, r, h, 64), c, x, y, z);
  }
  function group(x = 0, y = 0, z = 0) {
    return add(root, new T.Group(), x, y, z);
  }
  function link(points, c = glow, r = 0.019) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    mesh(root, new T.TubeGeometry(curve, 48, r, 6, false), c, 0, 0, 0);
    return curve;
  }
  function packet(curve, offset = 0) {
    const dot = mesh(root, new T.SphereGeometry(0.056, 12, 8), paint(0xffffff, true), 0, 0, 0);
    flare(dot, 0.62);
    motion.push((t) => dot.position.copy(curve.getPointAt((offset + t * 0.31) % 1)));
  }
  function flare(part, size) {
    flares.push([part, size]);
    return part;
  }
  function display(parent, x, y, z, w, h, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = Math.round((640 * h) / w);
    const ctx = canvas.getContext('2d'),
      tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    const screen = finish(shared, white, { map: tex, lit: 1 });
    materials.set(tex, screen);
    mesh(parent, new T.PlaneGeometry(w, h), screen, x, y, z);
    let last = -1;
    motion.push((t) => {
      const step = Math.floor(t * 2);
      if (step === last) return;
      last = step;
      ctx.fillStyle = '#0a1c13';
      ctx.fillRect(0, 0, 640, canvas.height);
      draw(ctx, step);
      tex.needsUpdate = true;
    });
  }
  if (index === 0) {
    const phone = group();
    box(phone, metal, 0, 0, 0, 2.14, 4.24, 0.24, 0.12);
    box(phone, ink, 0, 0, 0.09, 2.09, 4.18, 0.14, 0.07);
    display(phone, 0, 0, 0.166, 1.94, 3.92, (ctx, k) => {
      const n = (k % 8) >> 1;
      const text = (s, y, size, color = '#ffffff') => {
        ctx.fillStyle = color;
        ctx.font = 'bold ' + size + 'px Arial';
        ctx.fillText(s, 50, y);
      };
      ctx.fillStyle = '#050b07';
      ctx.beginPath();
      ctx.roundRect(226, 18, 188, 38, 19);
      ctx.fill();
      text('Lifium', 130, 43, '#65ffda');
      text('Today', 275, 94);
      text(n + ' of 3 complete', 356, 32);
      ctx.fillStyle = '#2a4a37';
      ctx.fillRect(50, 410, 540, 16);
      ctx.fillStyle = '#65ffda';
      ctx.fillRect(50, 410, (540 * n) / 3, 16);
      PROJECTS[0].samples.forEach((s, i) => {
        ctx.fillStyle = i < n ? '#75f8d8' : '#1a3828';
        ctx.beginPath();
        ctx.roundRect(40, 512 + i * 170, 560, 134, 23);
        ctx.fill();
        text((i < n ? '✓   ' : '○   ') + s, 595 + i * 170, 35, i < n ? '#0a2418' : 'white');
      });
      text(n === 3 ? 'Synced' : 'Working offline', 1190, 32, '#ffc56e');
    });
    for (let j = 0; j < 2; j++) box(phone, white, -1.08, 0.72 - j * 0.43, 0, 0.032, 0.32, 0.08);
    motion.push((t) => {
      phone.position.y = 0.1 * Math.sin(1.7 * t);
      phone.rotation.z = -0.12;
    });
  } else if (index === 1) {
    const values = PROJECTS[1].samples;
    for (let i = 0; i < 7; i++) box(root, 0x6b4c30, 0, i * 0.47 - 1.35, -0.4, 4.9, 0.012, 0.012);
    for (let i = 0; i < 13; i++) box(root, 0x6b4c30, i * 0.4 - 2.4, 0.06, -0.4, 0.012, 2.82, 0.012);
    const path = values.map((v, i) => [(i - 5.5) * 0.4, v * 0.038 - 2.08, 0.42]);
    packet(link(path, glow, 0.032));
    path.forEach(([x, y], i) => {
      const bar = group(x, -1.55, 0);
      const color = i && values[i] < values[i - 1] ? 0xd9482f : accent;
      box(bar, color, 0, 0.5, 0, 0.24, 1, 0.34, 0.04);
      box(bar, paint(color, true), 0, 0.99, 0, 0.24, 0.022, 0.34);
      motion.push((t) => (bar.scale.y = y + 1.55 + 0.12 * Math.sin(2 * t + i)));
    });
  } else if (index === 2) {
    // Six sensor boxes with dials send their readings to the receiver between them.
    box(root, 0x6b3f22, 0, -1, 0, 4.75, 0.28, 3.5, 0.06);
    box(root, 0x24523a, 0, -0.845, 0, 4.35, 0.04, 3.1, 0.015);
    const needles = [];
    for (let j = 0; j < 6; j++) {
      const x = ((j % 3) - 1) * 1.55,
        z = j < 3 ? -1 : 1,
        h = [1.05, 1.5, 1.2, 0.74, 0.6, 0.86][j],
        top = h - 0.83,
        front = z + 0.41;
      box(root, 0xb39a6c, x, h / 2 - 0.83, z, 1.02, h, 0.8, 0.07);
      box(root, ink, x, -0.8, z, 0.86, 0.06, 0.66);
      box(root, j % 2 ? 0xc65a34 : 0x1d7a68, x, top - 0.07, front, 0.78, 0.045, 0.012);
      // The dial, with a scale and a needle which follows the reading.
      const dial = add(root, new T.Group(), x - 0.2, top - 0.33, front);
      disk(dial, ink, 0, 0, 0, 0.2, 0.05).rotation.x = Math.PI / 2;
      disk(dial, 0xfff1d0, 0, 0, 0.018, 0.17, 0.05).rotation.x = Math.PI / 2;
      for (let k = 0; k < 7; k++) {
        const a = -2 + k * (2 / 3);
        box(dial, ink, 0.135 * Math.sin(a), 0.135 * Math.cos(a), 0.046, 0.012, 0.035, 0.004).rotation.z = -a;
      }
      const needle = add(dial, new T.Group(), 0, 0, 0.052);
      box(needle, 0xd6452b, 0, 0.055, 0, 0.02, 0.15, 0.008);
      needles.push(needle);
      // Two lamps, a knob and the slots of a small speaker on the taller ones.
      box(root, glow, x + 0.16, top - 0.25, front, 0.07, 0.07, 0.02);
      box(root, j % 2 ? 0x6b4c30 : glow, x + 0.32, top - 0.25, front, 0.07, 0.07, 0.02);
      disk(root, ink, x + 0.24, top - 0.42, front + 0.02, 0.07, 0.09).rotation.x = Math.PI / 2;
      for (let k = 0; k < Math.floor((h - 0.68) / 0.09); k++)
        box(root, ink, x, top - 0.64 - k * 0.09, front, 0.62, 0.03, 0.01);
      disk(root, metal, x + 0.34, top + 0.24, z - 0.2, 0.018, 0.5);
      mesh(root, new T.SphereGeometry(0.05, 16, 10), glow, x + 0.34, top + 0.51, z - 0.2);
      const source = top + 0.51;
      packet(
        link(
          [
            [x + 0.34, source, z - 0.2],
            [x * 0.71 + 0.1, Math.max(1.95, source + 0.5), z * 0.5],
            [0, 2.28, 0],
          ],
          glow,
          0.012
        ),
        j / 6
      );
    }
    // The receiver: a mast with a dish-shaped ring at its top.
    box(root, ink, 0, -0.74, 0, 0.56, 0.18, 0.56, 0.04);
    disk(root, metal, 0, 0.75, 0, 0.045, 2.9);
    for (let k = 0; k < 4; k++) disk(root, 0xb39a6c, 0, 0.75 + k * 0.32, 0, 0.13, 0.05);
    const hub = mesh(root, new T.SphereGeometry(0.2, 32, 20), 0xc65a34, 0, 2.28, 0);
    flare(hub, 1.1);
    const halo = mesh(root, new T.TorusGeometry(0.38, 0.018, 8, 48), metal, 0, 2.28, 0);
    motion.push((t) => {
      needles.forEach((needle, j) => (needle.rotation.z = 0.9 * Math.sin(t * (0.5 + 0.13 * j) + j * 1.7)));
      halo.rotation.set(1.2 + 0.45 * Math.sin(t * 2), t * 0.6, 0);
    });
  } else if (index === 3) {
    // Leave a clear foreground for the courier and its route.
    box(root, ink, 0, -1, 0, 4.9, 0.28, 3.55, 0.12);
    box(root, 0x3c5a3a, 0, -0.846, 0, 4.8, 0.045, 3.46, 0.02);
    box(root, 0x2a2119, 0, -0.81, 0.44, 4.8, 0.035, 1.22);
    for (const x of [-1.43, 0, 1.43]) {
      const h = x === 0 ? 1.53 : 0.91;
      box(root, white, x, h / 2 - 0.82, -0.92, 1.24, h, 0.91, 0.028);
      box(root, 0xa8583a, x, h - 0.8, -0.92, 1.32, 0.085, 1, 0.02);
      for (let n = 0; n < (x === 0 ? 4 : 2); n++) {
        for (let k = -2; k <= 2; k++) {
          box(
            root,
            n === 2 && k % 2 === 0 ? glow : ink,
            x + 0.22 * k,
            h - 1.02 - n * 0.29,
            -0.46,
            0.14,
            0.18,
            0.02
          );
        }
      }
      box(root, ink, x, -0.64, -0.45, 0.27, 0.4, 0.04);
      box(root, 0xa8583a, x, -0.46, -0.35, 0.56, 0.04, 0.27);
      box(root, metal, x, -0.8, -0.31, 0.63, 0.07, 0.27);
    }
    // Clock tower, paths and two lines of trees.
    box(root, 0xc9a878, 0, 0.99, -0.95, 0.58, 0.68, 0.57, 0.025);
    box(root, ink, 0, 1.35, -0.95, 0.69, 0.09, 0.66);
    disk(root, white, 0, 1, -0.65, 0.211, 0.045).rotation.x = Math.PI / 2;
    box(root, ink, 0.048, 1, -0.61, 0.13, 0.029, 0.025);
    box(root, ink, -0.031, 1.065, -0.61, 0.024, 0.16, 0.025).rotation.z = 0.4;
    for (let i = 0; i < 12; i++) {
      const x = -2.18 + i * 0.39;
      box(root, metal, x, -0.815, 1.35, 0.37, 0.05, 0.53);
    }
    for (const x of [-2.17, -0.72, 0.72, 2.17]) {
      for (const z of [-0.29, -1.17, 1.39]) {
        const h = z > 0 ? 0.13 : 0.34;
        disk(root, ink, x, h / 2 - 0.81, z, 0.027, h);
        mesh(
          root,
          new T.IcosahedronGeometry(h * 0.56 + 0.05, 1),
          z > 0 ? 0x6fa046 : 0x4c8038,
          x,
          h * 1.35 - 0.81,
          z
        );
      }
    }
    const road = link(
      [
        [-2, -0.766, 0.2],
        [-1.1, -0.766, 0.26],
        [0.08, -0.766, 0.74],
        [1.13, -0.766, 0.62],
        [2, -0.766, 0.21],
      ],
      glow,
      0.027
    );
    for (const f of [0, 0.5, 1]) {
      const at = road.getPointAt(f);
      disk(root, glow, at.x, -0.77, at.z, 0.109, 0.036);
    }
    const bot = group(),
      wheels = [];
    box(bot, 0xffae48, 0, 0.4, 0, 0.76, 0.53, 0.64, 0.1);
    box(bot, white, 0, 0.66, 0, 0.63, 0.055, 0.48, 0.025);
    box(bot, ink, 0, 0.43, 0.3, 0.55, 0.24, 0.09, 0.04);
    for (const x of [-0.21, 0.21]) {
      box(bot, glow, x * 0.65, 0.43, 0.35, 0.09, 0.09, 0.03);
      for (const z of [-0.33, 0.33]) {
        const wheel = add(bot, new T.Group(), x, 0.13, z);
        disk(wheel, ink, 0, 0, 0, 0.16, 0.1).rotation.x = Math.PI / 2;
        disk(wheel, metal, 0, 0, 0.055, 0.093, 0.02).rotation.x = Math.PI / 2;
        box(wheel, glow, 0, 0, 0.07, 0.13, 0.03, 0.013);
        wheels.push(wheel);
      }
    }
    motion.push((t) => {
      const f = 0.5 + 0.47 * Math.sin(t * 0.8);
      bot.position.copy(road.getPointAt(f));
      bot.rotation.y = -Math.asin(road.getTangentAt(f).z);
      for (const wheel of wheels) wheel.rotation.z = (-road.getLength() * f) / 0.16;
    });
  } else if (index === 4) {
    box(root, ink, 0, -0.65, 0, 5, 0.42, 1.45, 0.09);
    for (let i = 0; i < 21; i++)
      disk(root, metal, i * 0.23 - 2.3, -0.4, 0, 0.105, 1.34).rotation.x = Math.PI / 2;
    for (const x of [-1.8, 1.8]) {
      for (const z of [-0.87, 0.87]) box(root, metal, x, 0.03, z, 0.28, 2.54, 0.28);
      box(root, ink, x, 1.32, 0, 0.54, 0.45, 2.2, 0.06);
      box(root, glow, x, 1.32, 1.11, 0.33, 0.09, 0.02);
    }
    box(root, metal, 0, 1.53, 0, 4.1, 0.16, 0.33);
    for (const side of [-1, 1]) {
      box(root, metal, 0, -0.58, side * 0.72, 5.06, 0.21, 0.08);
      for (let k = -8; k <= 8; k++) {
        box(root, k % 3 === 0 ? glow : ink, k * 0.27, -0.58, side * 0.766, 0.11, 0.17, 0.012).rotation.z =
          -0.32;
      }
      box(root, ink, side * 1.8, -1.22, 0, 0.56, 0.15, 2.32, 0.047);
      for (let j = 0; j < 3; j++) {
        box(root, glow, side * 1.8, 0.78 - j * 0.13, 0.99, 0.17, 0.063, 0.03);
      }
    }
    box(root, ink, 0, 1.62, 0, 4.2, 0.07, 0.39);
    box(root, glow, 0, 1.53, 0.17, 3.4, 0.038, 0.018);
    const head = group();
    box(head, ink, 0, 1.53, 0, 0.49, 0.35, 0.53, 0.05);
    box(head, glow, 0, 1.53, 0.27, 0.25, 0.06, 0.03);
    disk(head, white, 0, 1, 0, 0.16, 0.8);
    disk(head, glow, 0, 0.6, 0, 0.31, 0.12);
    motion.push((t) => (head.position.x = Math.sin(t) * 1.37));
    for (let i = 0; i < 3; i++) {
      const crate = group();
      box(crate, i === 1 ? 0xff8855 : accent, 0, 0, 0, 0.86, 0.68, 0.87, 0.055);
      for (const x of [-0.29, 0.29]) box(crate, ink, x, 0, 0, 0.065, 0.7, 0.89);
      box(crate, white, 0, 0.03, 0.442, 0.33, 0.22, 0.015);
      for (let j = 0; j < 8; j++)
        box(crate, ink, -0.124 + j * 0.035, 0.03, 0.457, j % 3 ? 0.015 : 0.03, 0.155, 0.01);
      motion.push((t) => {
        crate.position.set(((i * 2 + t * 0.8) % 6) - 3, 0.045, 0);
        crate.scale.setScalar(1 - range(Math.abs(crate.position.x), 2, 2.9));
      });
    }
  } else if (index === 5) {
    for (let j = 0; j < 3; j++) {
      const book = group(0, -1 + j * 0.38, 0);
      book.rotation.y = 0.3 * j;
      box(book, j === 1 ? metal : ink, 0, 0, 0, 3.2, 0.37, 2.2, 0.08);
      box(book, white, 0.04, 0, 0.04, 3.14, 0.23, 2.17);
    }
    disk(root, ink, 0, 0.49, 0, 0.95, 0.8);
    box(root, ink, 0, 0.89, 0, 2.77, 0.14, 2.77, 0.05).rotation.y = 0.48;
    disk(root, glow, 0, 1, 0, 0.14, 0.08);
    link(
      [
        [0, 1, 0],
        [1.14, 1, 1],
        [1.44, 0.9, 1.11],
        [1.45, -0.1, 1.11],
      ],
      glow,
      0.035
    );
    disk(root, glow, 1.45, -0.24, 1.11, 0.09, 0.32);
  } else if (index === 6) {
    for (let i = -1; i <= 1; i++) {
      const path = link(
        [
          [-2, -0.6, 0],
          [-1, -0.6, 0],
          [0, i * 1.37, 0],
          [1, 0.55, 0],
          [2, 0.55, 0],
        ],
        i === 0 ? glow : paint(metal),
        0.05
      );
      packet(path, (i + 1) / 3);
      for (const p of i ? [path.points[2]] : path.points) {
        mesh(root, new T.IcosahedronGeometry(0.18, 2), i ? white : accent, ...p.toArray());
        mesh(root, new T.TorusGeometry(0.245, 0.015, 6, 36), glow, ...p.toArray());
      }
    }
  } else {
    box(root, metal, 0, -1.08, 0, 4, 0.16, 2.44, 0.08);
    box(root, ink, 0, 0.22, -1, 4, 2.62, 0.16, 0.08);
    display(root, 0, 0.22, -0.91, 3.78, 2.38, (ctx, k) => {
      ctx.fillStyle = '#14594e';
      ctx.fillRect(0, 0, 640, 44);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = ['#ff9472', '#ffc56e', '#62fbc6'][i];
        ctx.fillRect(18 + i * 25, 16, 12, 12);
      }
      ctx.fillStyle = '#123024';
      ctx.fillRect(0, 44, 123, 362);
      ctx.font = '16px monospace';
      const files = ['app', '  home', '  inbox', '  profile', 'assets', 'tests'];
      files.forEach((file, i) => {
        ctx.fillStyle = i === 1 ? 'white' : '#c9d8b4';
        ctx.fillText(file, 14, 83 + i * 30);
      });
      const lines = [
        'function Dashboard() {',
        '  const tasks = useTasks()',
        '  return (',
        '    <Layout>',
        '      <Today tasks={tasks} />',
        '      <Inbox />',
        '    </Layout>',
        '  )',
        '}',
      ];
      ctx.font = 'bold 21px monospace';
      lines.forEach((line, i) => {
        ctx.fillStyle = ['#ffe2a8', '#ffb25c', '#7df58c'][i % 3];
        ctx.fillText(line, 149, 85 + 29 * i);
      });
      ctx.fillStyle = '#143626';
      ctx.fillRect(124, 341, 520, 70);
      ctx.font = '18px monospace';
      ctx.fillStyle = '#76efc8';
      ctx.fillText('> ' + ['Building...', 'Running tests...', 'All tests passed', 'Ready'][k % 4], 149, 382);
    });
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 4; j++) box(root, ink, (i - 5.5) * 0.29, -0.974, j * 0.26 - 0.69, 0.25, 0.05, 0.22);
    box(root, ink, 0, -0.99, 0.78, 1.26, 0.03, 0.57);
  }
  for (const [color, parts] of bars) {
    const batch = new T.InstancedMesh(
      cube,
      color.isMaterial ? color : paint(color, false, true),
      parts.length
    );
    parts.forEach((part, i) => {
      part.updateMatrix();
      batch.setMatrixAt(i, part.matrix);
    });
    batch.frustumCulled = false;
    root.add(batch);
  }
  if (flares.length) {
    const light = halos(shared, accent, flares.length),
      { position, size } = light.geometry.attributes,
      point = new T.Vector3();
    flares.forEach(([, width], i) => size.setX(i, width));
    root.add(light);
    materials.set(light, light.material);
    motion.push(() => {
      flares.forEach(([part], i) => {
        point.copy(part.position);
        for (let o = part.parent; o !== root; o = o.parent) point.applyMatrix4(o.matrix);
        position.setXYZ(i, ...point);
      });
      position.needsUpdate = true;
    });
  }
  return { root, materials: [...materials.values()], update: (t) => motion.forEach((fn) => fn(t)) };
}
