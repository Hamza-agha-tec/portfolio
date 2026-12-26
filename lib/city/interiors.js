import * as T from 'three';
import { gallery } from './museum.js';
import { mesh, boxGeo, collider, rng } from './util.js';
import { batch, block, column, paint, sign, art } from './geometry.js';
import { slab, graphite, steel, enamel, oak, strip, ice, accent, poster, lettering } from './architecture.js';

// A shared entrance keeps a clear return route behind the player in every room.
// Batch scenery separately so interaction targets remain individually selectable.
function room(M, { w = 15, d = 17, h = 5.6, floorMat = M.wood, wallMat = enamel, window = false } = {}) {
  const group = new T.Group(),
    decor = new T.Group(),
    colliders = [];
  block(decor, floorMat, 0, -0.14, 0, w, 0.28, d);
  block(decor, graphite, 0, h + 0.12, 0, w, 0.24, d);
  block(decor, wallMat, 0, h / 2, -d / 2, w, h, 0.28);
  block(decor, wallMat, 0, h / 2, d / 2, w, h, 0.28);
  if (window) sign(decor, view(), 0, h / 2, -d / 2 + 0.153, w - 0.31, h - 0.54);
  for (const s of [-1, 1]) {
    block(decor, wallMat, (s * w) / 2, h / 2, 0, 0.28, h, d);
    for (const y of [0.17, h - 0.25]) {
      block(decor, graphite, s * (w / 2 - 0.17), y, 0, 0.15, 0.29, d);
      block(decor, strip, s * (w / 2 - 0.248), y, 0, 0.02, 0.037, d);
    }
    collider(colliders, 0, s * (d / 2 + 0.2), w + 2, 1.2);
    collider(colliders, s * (w / 2 + 0.2), 0, 1.2, d + 2);
    block(decor, ice, s * w * 0.26, h - 0.19, 0, 0.095, 0.07, d - 0.8);
    const light = new T.PointLight(s === 1 ? 0xffe2cc : 0xcde4ff, 36, 18);
    light.position.set(s * w * 0.236, h - 1, -1);
    group.add(light);
    if (window)
      for (let i = 0; i < 4; i++)
        block(decor, graphite, s * (1 + i * 2), h / 2, -d / 2 + 0.19, 0.086, h, 0.15);
  }
  for (let i = -Math.floor(w * 1.5) + 1; i < w * 1.5; i++)
    block(decor, steel, i * 0.33, h - 0.052, 0, 0.09, 0.125, d);
  group.add(new T.HemisphereLight(0xfffbef, 0xafc4e8, 1.85));
  const exit = block(group, M.door, 0, 1.57, d / 2 - 0.19, 2.7, 3.14, 0.097);
  exit.userData.exit = true;
  const door = new T.Group();
  door.position.z = d / 2 - 0.28;
  door.rotation.y = Math.PI;
  for (const s of [-1, 1]) {
    block(door, steel, s * 1.35, 1.57, 0, 0.086, 3.14, 0.16);
    block(door, strip, s * 0.11, 1.56, 0.075, 0.03, 1.15, 0.08);
  }
  block(door, graphite, 0, 3.37, 0, 2.8, 0.53, 0.16);
  lettering(door, 'EXIT', 0, 3.37, 0.087, 4.88, 0.46);
  decor.add(door);
  return { group, decor, colliders, w, d, h, exit };
}

function view() {
  return art(1536, 640, (ctx, w, h) => {
    const rand = rng(8),
      sky = ctx.createLinearGradient(0, 0, 0, h);
    for (const [y, c] of [
      [0, '#425da5'],
      [0.29, '#db91ab'],
      [0.51, '#ffb383'],
      [0.55, '#7382aa'],
      [1, '#0b2148'],
    ])
      sky.addColorStop(y, c);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff5ca';
    ctx.beginPath();
    ctx.arc(946, 275, 46, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 200; i++)
      ctx.fillRect(924 + (rand() - 0.5) * 202, 353 + rand() * 280, 6 + rand() * 42, 1);
    for (let i = 0; i < 44; i++) {
      const x = rand() * w;
      if (Math.abs(x - 920) < 228) continue;
      const top = 131 + rand() * 379;
      ctx.fillStyle = i < 22 ? '#566188' : '#232d51';
      ctx.fillRect(x, top, 78, h - top);
      for (let y = top + 12; y < h; y += 14)
        for (let j = 0; j < 7; j++) {
          ctx.fillStyle = rand() > 0.73 ? '#ffd39a' : '#495576';
          ctx.fillRect(x + 5 + j * 10, y, 6, 7);
        }
    }
  });
}

function kiosk(r, id, title, z) {
  const target = new T.Group();
  target.position.z = z;
  target.userData = { exhibit: true, did: id, title };
  slab(target, graphite, 0, 0.1, 0, 2.54, 0.2, 0.95);
  slab(target, steel, 0, 0.67, 0, 1.5, 1.05, 0.57);
  for (let i = -5; i <= 5; i++) block(target, graphite, i * 0.123, 0.67, 0.294, 0.064, 1.05, 0.065);
  block(target, graphite, 0, 1.55, 0, 2.52, 0.87, 0.23);
  block(target, accent, 0, 1.11, 0, 2.52, 0.05, 0.24);
  lettering(target, title, 0, 1.55, 0.123, 4.44, 0.6);
  r.group.add(target);
}

function seating(r, x, z) {
  const g = r.decor;
  const cloth = paint(0x3f6282);
  const cushion = (dx, y, dz, w, h, d) => g.add(mesh(boxGeo(w, h, d, 0.099), cloth, x + dx, y, z + dz));
  slab(g, graphite, x, 0.154, z, 3.53, 0.22, 1.16);
  cushion(0, 0.78, -0.49, 3.55, 0.94, 0.3);
  for (const s of [-1, 1]) {
    cushion(s * 0.75, 0.43, 0, 1.46, 0.38, 0.9);
    cushion(s * 1.64, 0.57, 0, 0.26, 0.65, 1.07);
  }
  column(g, steel, x, 0.22, z + 1.73, 0.14, 0.29, 0.44);
  column(g, oak, x, 0.5, z + 1.73, 0.78, 0.78, 0.12, 36);
  collider(r.colliders, x, z, 3.55, 1.28, true);
  collider(r.colliders, x, z + 1.73, 1.51, 1.51, true);
}

function desk(r, x, z) {
  const g = r.decor;
  slab(g, oak, x, 0.86, z, 3.24, 0.12, 1.28, 0.13);
  for (const s of [-1, 1]) {
    block(g, steel, x + s * 1.37, 0.42, z, 0.081, 0.84, 1.12);
    block(g, graphite, x + s * 0.7, 1.56, z - 0.21, 1.36, 0.8, 0.08);
    block(g, steel, x + s * 0.7, 1.1, z - 0.25, 0.132, 0.44, 0.12);
    for (let i = 0; i < 11; i++) {
      const width = 0.2 + 0.54 * Math.abs(Math.cos(i * 4 + s));
      block(
        g,
        [ice, accent, steel][i % 3],
        x + s * 0.7 - 0.49 + width / 2,
        1.86 - i * 0.057,
        z - 0.166,
        width,
        0.014,
        0.01
      );
    }
  }
  block(g, graphite, x, 0.947, z + 0.35, 0.76, 0.044, 0.25);
  column(g, graphite, x, 0.32, z + 1, 0.064, 0.29, 0.64);
  slab(g, steel, x, 0.56, z + 1, 0.74, 0.112, 0.72);
  block(g, graphite, x, 1.03, z + 1.32, 0.71, 0.81, 0.13);
  collider(r.colliders, x, z + 0.39, 3.25, 2.07, true);
}

function studio(M, id) {
  const r = room(M),
    g = r.decor;
  seating(r, -4.5, -1.8);
  desk(r, 4.5, -2);
  for (let i = -2; i <= 2; i++) sign(g, poster((i + 2) % 3), i * 2.56, 2.8, -8.32, 2.28, 3.99);
  for (const side of [-1, 1])
    for (let i = 0; i < 19; i++) block(g, oak, side * 7.2, 2.8, -6 + i * 0.39, 0.27, 5.6, 0.15);
  kiosk(r, id, 'About Hamza', -1.4);
  return r;
}

function lab(M, id) {
  const r = room(M, { floorMat: steel, wallMat: graphite, h: 6.5 }),
    g = r.decor;
  const rand = rng(43);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = s * 5.57,
        z = i * 1.48 - 5.8;
      block(g, steel, x, 2.18, z, 1.1, 4.36, 1.39);
      for (let k = 0; k < 18; k++) {
        const y = 0.27 + k * 0.22;
        block(g, graphite, x - s * 0.57, y, z, 0.055, 0.18, 1.23);
        block(g, rand() < 0.21 ? accent : ice, x - s * 0.604, y, z - 0.46, 0.02, 0.048, 0.081);
        block(g, steel, x - s * 0.6, y, z + 0.16, 0.025, 0.063, 0.65);
      }
    }
    collider(r.colliders, s * 5.57, -1.36, 1.19, 10.42);
    block(g, ice, s * 3, 0.021, 0, 0.049, 0.04, 15);
  }
  column(g, graphite, 0, 0.35, -4, 2.4, 2.67, 0.7, 56);
  column(g, ice, 0, 0.723, -4, 2.37, 2.37, 0.065, 56);
  collider(r.colliders, 0, -4, 5.12, 5.12, true);
  const hologram = new T.Mesh(
    new T.TorusKnotGeometry(1.35, 0.435, 144, 12, 3, 4),
    new T.MeshBasicMaterial({ color: 0x56ecff, wireframe: true })
  );
  hologram.position.set(0, 3.36, -4);
  r.group.add(hologram);
  r.update = (t) => {
    hologram.rotation.y = t * 0.38;
    hologram.position.y = 3.36 + 0.18 * Math.sin(t * 1.1);
  };
  kiosk(r, id, 'Skills', -0.4);
  return r;
}

function workspace(M, id) {
  const r = room(M, { window: true }),
    g = r.decor;
  for (const side of [-1, 1]) {
    for (const z of [-5.8, -2.35, 1.1]) {
      desk(r, side * 4.55, z);
      for (const dx of [-1, 1]) column(g, graphite, side * 4.55 + dx, 4.57, z, 0.013, 0.013, 2.14);
      block(g, graphite, side * 4.55, 3.46, z, 2.58, 0.12, 0.22);
      block(g, strip, side * 4.55, 3.39, z, 2.47, 0.05, 0.21);
    }
  }
  kiosk(r, id, 'Client work', -1.75);
  return r;
}

function campus(M, id) {
  const r = room(M, { w: 16, d: 19, h: 6.1 }),
    g = r.decor;
  block(g, graphite, 0, 3.26, -9.21, 10.51, 4.81, 0.21);
  lettering(g, 'IDLD', 0, 3.76, -9.087, 23.1, 2.54);
  lettering(g, 'Université Mohammed V', 0, 2.29, -9.087, 10, 0.77, '#ff936b');
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const z = -3.8 + j * 1.95,
        x = s * 4.21;
      block(g, oak, x, 0.84, z, 4.75, 0.106, 0.59);
      for (let k = -1; k <= 1; k++) {
        block(g, steel, x + k * 1.48, 0.44, z, 0.1, 0.88, 0.52);
        slab(g, graphite, x + k * 1.48, 0.49, z + 0.64, 0.83, 0.134, 0.64);
        block(g, steel, x + k * 1.48, 0.77, z + 0.94, 0.83, 0.64, 0.097);
        block(g, graphite, x + k * 1.48, 0.22, z + 0.64, 0.18, 0.44, 0.48);
      }
      collider(r.colliders, x, z + 0.35, 4.78, 1.39, true);
    }
    for (let i = -10; i <= 10; i++) block(g, oak, s * 7.68, 3, i * 0.78, 0.32, 6, 0.21);
  }
  kiosk(r, id, 'Education', -5.72);
  return r;
}

function lookout(M, id) {
  const r = room(M, { window: true, wallMat: graphite, h: 6.35 }),
    g = r.decor;
  for (const s of [-1, 1]) {
    seating(r, s * 4.45, -4.87);
    seating(r, s * 4.45, 0.17);
    for (let j = 0; j < 3; j++) {
      const ring = mesh(new T.TorusGeometry(0.93, 0.048, 8, 42), strip, s * 4.45, 4.3 + j * 0.46, -3.44);
      ring.rotation.x = 1.57 + j * 0.18;
      g.add(ring);
    }
    block(g, strip, s * 2.01, 0.011, 0, 0.044, 0.017, 16.4);
  }
  kiosk(r, id, 'Contact', -1.51);
  return r;
}

const rooms = {
  about: studio,
  projects: (M) => gallery(M, room),
  skills: lab,
  freelance: workspace,
  education: campus,
  contact: lookout,
};

export function buildInterior(M, id) {
  if (!Object.hasOwn(rooms, id)) return null;
  const r = rooms[id](M, id);
  const scene = new T.Scene();
  scene.add(r.group, batch(r.decor));
  const exhibits = r.group.children.filter((o) => o.userData.exhibit);
  for (const obj of exhibits) {
    const { x, z } = obj.position;
    const width = id === 'projects' ? 3.88 * obj.scale.x : 2.54;
    const cos = Math.abs(Math.cos(obj.rotation.y)),
      sin = Math.abs(Math.sin(obj.rotation.y));
    collider(r.colliders, x, z, width * cos + sin, width * sin + cos);
  }
  return {
    scene,
    exhibits,
    colliders: r.colliders,
    spawn: new T.Vector3(0, 0, r.d / 2 - 5),
    door: r.exit,
    exitZ: r.d / 2,
    size: { w: r.w, d: r.d, h: r.h },
    update: r.update,
  };
}
