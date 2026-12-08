/**
 * Building interiors. Each lives in its own scene, built lazily the first
 * time you walk in, so the city costs nothing while you are inside and the
 * interior costs nothing until you enter.
 *
 * Content still lives in HTML: exhibits are clickable props that open the
 * same panel as the exterior buildings.
 */
import * as THREE from 'three';
import { mesh, boxGeo, collider } from './util.js';

function label(text, { w = 512, h = 128, bg = '#15222a', fg = '#f4ead9', size = 54, font = 'Georgia, serif' } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg;
  ctx.font = size + 'px ' + font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Shell: floor, four walls with a doorway gap on +Z, ceiling, lighting. */
function room(M, { w = 15, d = 13, h = 4.6, floorMat, wallMat, doorW = 2.2 }) {
  const g = new THREE.Group();
  const colliders = [];
  const t = 0.3;

  const floor = mesh(new THREE.BoxGeometry(w, 0.3, d), floorMat, 0, -0.15, 0);
  floor.castShadow = false;
  g.add(floor);
  const ceil = mesh(new THREE.BoxGeometry(w, 0.3, d), M.paint, 0, h + 0.15, 0);
  g.add(ceil);

  const wall = (sw, sh, sd, x, y, z) => {
    const m = mesh(new THREE.BoxGeometry(sw, sh, sd), wallMat, x, y, z);
    g.add(m);
    return m;
  };
  wall(w, h, t, 0, h / 2, -d / 2);            // back
  wall(t, h, d, -w / 2, h / 2, 0);            // left
  wall(t, h, d, w / 2, h / 2, 0);             // right
  const side = (w - doorW) / 2;
  wall(side, h, t, -(doorW / 2 + side / 2), h / 2, d / 2);
  wall(side, h, t, doorW / 2 + side / 2, h / 2, d / 2);
  wall(doorW, h - 3.0, t, 0, h - (h - 3.0) / 2, d / 2);

  collider(colliders, 0, -d / 2 - 0.2, w + 2, 1.2);
  collider(colliders, -w / 2 - 0.2, 0, 1.2, d + 2);
  collider(colliders, w / 2 + 0.2, 0, 1.2, d + 2);
  collider(colliders, -(doorW / 2 + side / 2), d / 2 + 0.2, side, 1.2);
  collider(colliders, doorW / 2 + side / 2, d / 2 + 0.2, side, 1.2);

  // skirting
  [[0, -d / 2 + t / 2 + 0.06, w, 0.12], [0, d / 2 - t / 2 - 0.06, w, 0.12]].forEach(([x, z, sw, sd]) => {
    const s = mesh(new THREE.BoxGeometry(sw, 0.22, sd), M.trim, x, 0.11, z);
    s.castShadow = false;
    g.add(s);
  });

  // windows on the side walls, with warm light coming through
  [-1, 1].forEach((s) => {
    [-d / 4, d / 4].forEach((z) => {
      const win = mesh(new THREE.BoxGeometry(0.1, 1.8, 1.5), M.glassLit, (s * w) / 2 - s * 0.1, 2.4, z);
      g.add(win);
      const frame = mesh(new THREE.BoxGeometry(0.16, 2.1, 1.8), M.trim, (s * w) / 2 - s * 0.04, 2.4, z);
      frame.castShadow = false;
      g.add(frame);
      const l = new THREE.PointLight(0xffd2a0, 4.5, 11, 2);
      l.position.set((s * w) / 2 - s * 1.2, 2.5, z);
      g.add(l);
    });
  });

  // ceiling lamps
  [-w / 4, w / 4].forEach((x) => {
    const fix = mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.16, 18), M.lamp, x, h - 0.45, 0);
    g.add(fix);
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), M.darkMetal, x, h - 0.2, 0));
    const l = new THREE.PointLight(0xffe0b8, 10, 16, 2);
    l.position.set(x, h - 0.7, 0);
    l.castShadow = true;
    l.shadow.mapSize.set(512, 512);
    l.shadow.bias = -0.004;
    g.add(l);
  });

  g.add(new THREE.AmbientLight(0xa8bcc8, 0.3));
  return { group: g, colliders, w, d, h };
}

/** Clickable content object. Hovering highlights it; clicking opens the panel. */
function exhibit(M, id, text, x, z, ry = 0) {
  const g = new THREE.Group();
  g.add(mesh(boxGeo(1.3, 0.95, 0.7, 0.05), M.wallStone, 0, 0.47, 0));
  g.add(mesh(boxGeo(1.45, 0.1, 0.85, 0.03), M.trim, 0, 1.0, 0));
  const panel = mesh(new THREE.BoxGeometry(1.25, 0.72, 0.06),
    new THREE.MeshStandardMaterial({ map: label(text), emissiveMap: label(text), emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.5 }),
    0, 1.45, 0.02);
  panel.rotation.x = -0.32;
  g.add(panel);
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 8), M.darkMetal, 0, 1.2, -0.1));
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  g.traverse((o) => { if (o.isMesh) { o.userData.did = id; o.userData.exhibit = true; } });
  return g;
}

/* ------------------------- per-district rooms ------------------------- */

function riadInterior(M, id) {
  const r = room(M, { w: 15, d: 13, h: 5.2, floorMat: M.zellige, wallMat: M.wallWarm });
  const g = r.group;
  // courtyard pool
  const pool = mesh(new THREE.BoxGeometry(4.2, 0.4, 4.2), M.wallStone, 0, 0.2, -1);
  g.add(pool);
  const water = mesh(new THREE.BoxGeometry(3.6, 0.3, 3.6), M.water, 0, 0.32, -1);
  water.castShadow = false;
  g.add(water);
  collider(r.colliders, 0, -1, 4.6, 4.6);
  // arcade columns
  [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => {
    const x = sx * 4.4, z = sz * 4.2;
    g.add(mesh(new THREE.CylinderGeometry(0.26, 0.32, 3.6, 16), M.trim, x, 1.8, z));
    g.add(mesh(new THREE.TorusGeometry(0.9, 0.16, 8, 20, Math.PI), M.trim, x, 3.6, z));
    collider(r.colliders, x, z, 0.8, 0.8);
  }));
  // seating
  [-1, 1].forEach((s) => {
    const b = mesh(boxGeo(3.2, 0.5, 1.1, 0.08), M.fabric, s * 5.2, 0.3, 2.2);
    g.add(b);
    collider(r.colliders, s * 5.2, 2.2, 3.4, 1.3);
  });
  g.add(exhibit(M, id, 'About', -3.2, -4.4));
  g.add(exhibit(M, id, 'Rabat', 3.2, -4.4));
  return r;
}

function workshopInterior(M, id) {
  const r = room(M, { w: 16, d: 13, h: 5.4, floorMat: M.wood, wallMat: M.wallClay });
  const g = r.group;
  const screen = new THREE.MeshStandardMaterial({ color: 0x0f2026, emissive: 0x2f7d8c, emissiveIntensity: 1.1, roughness: 0.35 });
  // workbenches with monitors
  [-1, 1].forEach((s) => {
    const x = s * 4.6;
    g.add(mesh(boxGeo(4.6, 0.16, 1.5, 0.03), M.wood, x, 0.95, -2.4));
    [[-1.4], [1.4]].forEach(([dx]) => g.add(mesh(boxGeo(0.14, 0.9, 1.3, 0.02), M.darkMetal, x + dx, 0.47, -2.4)));
    for (let i = 0; i < 2; i++) {
      const mx = x - 1.0 + i * 2.0;
      g.add(mesh(boxGeo(1.5, 0.9, 0.08, 0.03), screen, mx, 1.6, -2.8));
      g.add(mesh(boxGeo(0.3, 0.3, 0.3, 0.03), M.darkMetal, mx, 1.1, -2.8));
    }
    collider(r.colliders, x, -2.4, 4.8, 1.8);
  });
  // tool wall
  g.add(mesh(boxGeo(7, 2.4, 0.16, 0.02), M.wood, 0, 2.6, -6.3));
  for (let i = 0; i < 12; i++) {
    g.add(mesh(boxGeo(0.14, 0.7 + (i % 3) * 0.2, 0.1, 0.02), M.metal, -3 + i * 0.55, 2.6, -6.15));
  }
  // crates
  const rand = [[-5.8, 3.4], [-4.6, 4.2], [5.6, 3.8]];
  rand.forEach(([x, z], i) => {
    g.add(mesh(boxGeo(1.2, 1.2, 1.2, 0.04), M.wood, x, 0.6 + (i % 2) * 1.2, z));
    collider(r.colliders, x, z, 1.4, 1.4);
  });
  g.add(exhibit(M, id, 'Projects', 0, 3.6));
  g.add(exhibit(M, id, 'Lifium', -2.6, 0.4, 0.4));
  g.add(exhibit(M, id, 'Quant Lab', 2.6, 0.4, -0.4));
  return r;
}

function observatoryInterior(M, id) {
  const r = room(M, { w: 13, d: 13, h: 6.4, floorMat: M.wallStone, wallMat: M.wallPale });
  const g = r.group;
  // telescope on a pier
  g.add(mesh(new THREE.CylinderGeometry(1.1, 1.4, 1.2, 24), M.wallStone, 0, 0.6, -1));
  const yoke = new THREE.Group();
  yoke.position.set(0, 1.2, -1);
  yoke.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.6, 14), M.metal, 0, 0.8, 0));
  const tube = mesh(new THREE.CylinderGeometry(0.52, 0.62, 4.6, 24), M.metal, 0, 2.3, 0);
  tube.rotation.z = 0.55;
  tube.rotation.x = -0.25;
  yoke.add(tube);
  yoke.add(mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.8, 14), M.darkMetal, -1.1, 3.4, 0.5));
  g.add(yoke);
  collider(r.colliders, 0, -1, 3.0, 3.0);
  // control desk
  const screen = new THREE.MeshStandardMaterial({ color: 0x08181e, emissive: 0x3fa89b, emissiveIntensity: 1.0, roughness: 0.3 });
  g.add(mesh(boxGeo(3.6, 0.14, 1.2, 0.03), M.darkMetal, -4.2, 0.9, 3.0));
  g.add(mesh(boxGeo(1.6, 0.95, 0.07, 0.03), screen, -4.2, 1.6, 2.6));
  collider(r.colliders, -4.2, 3.0, 3.8, 1.4);
  // star charts
  [[-6.3, 0], [-6.3, -3]].forEach(([x, z]) => {
    const chart = mesh(new THREE.BoxGeometry(0.08, 1.6, 2.2),
      new THREE.MeshStandardMaterial({ map: label('STAR CHART', { bg: '#101c24', fg: '#9fc0d0', size: 44 }), roughness: 0.8 }), x, 2.6, z);
    g.add(chart);
  });
  g.add(exhibit(M, id, 'Skills', 4.2, 2.6, -0.5));
  g.add(exhibit(M, id, 'Stack', 4.6, -2.4, -1.2));
  return r;
}

function soukInterior(M, id) {
  const r = room(M, { w: 17, d: 12, h: 4.8, floorMat: M.zellige, wallMat: M.wallWarm });
  const g = r.group;
  // shelving along both walls
  [-1, 1].forEach((s) => {
    const x = s * 7.0;
    for (let lvl = 0; lvl < 3; lvl++) {
      g.add(mesh(boxGeo(0.7, 0.12, 9.5, 0.02), M.wood, x, 0.9 + lvl * 1.1, 0));
      for (let i = 0; i < 7; i++) {
        const z = -3.9 + i * 1.3;
        const col = [0xc14e3a, 0x2f6f6a, 0xcf9a2e, 0xe8e2d2][(i + lvl) % 4];
        g.add(mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.55, 12),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }), x, 1.25 + lvl * 1.1, z));
      }
    }
    collider(r.colliders, x, 0, 1.0, 10);
  });
  // counter
  g.add(mesh(boxGeo(5.2, 1.0, 1.1, 0.05), M.wood, 0, 0.5, -3.6));
  g.add(mesh(boxGeo(5.4, 0.1, 1.3, 0.03), M.zellige, 0, 1.05, -3.6));
  collider(r.colliders, 0, -3.6, 5.6, 1.4);
  // hanging lanterns
  [-3, 0, 3].forEach((x) => {
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6), M.darkMetal, x, 4.0, 1.5));
    g.add(mesh(new THREE.OctahedronGeometry(0.42), M.lamp, x, 3.2, 1.5));
    const l = new THREE.PointLight(0xffc877, 6, 9, 2);
    l.position.set(x, 3.2, 1.5);
    g.add(l);
  });
  // rugs
  [[-3.5, 3.0], [3.5, 3.0]].forEach(([x, z]) => {
    const rug = mesh(new THREE.BoxGeometry(3.4, 0.06, 2.2), M.carpet, x, 0.04, z);
    rug.castShadow = false;
    g.add(rug);
  });
  g.add(exhibit(M, id, 'Freelance', 0, 2.2));
  return r;
}

function academyInterior(M, id) {
  const r = room(M, { w: 16, d: 14, h: 5.6, floorMat: M.wood, wallMat: M.wallPale });
  const g = r.group;
  // blackboard
  g.add(mesh(boxGeo(9, 2.6, 0.18, 0.03), M.trim, 0, 2.9, -6.85));
  g.add(mesh(new THREE.BoxGeometry(8.5, 2.2, 0.08),
    new THREE.MeshStandardMaterial({ map: label('IDLD  —  Université Mohammed V', { w: 1024, h: 256, bg: '#1b2a24', fg: '#e8e2d2', size: 62 }), roughness: 0.95 }),
    0, 2.9, -6.72));
  // lectern
  g.add(mesh(boxGeo(1.2, 1.2, 0.8, 0.05), M.wood, -3.4, 0.6, -5.0));
  const top = mesh(boxGeo(1.3, 0.1, 0.9, 0.03), M.wood, -3.4, 1.25, -5.0);
  top.rotation.x = -0.25;
  g.add(top);
  collider(r.colliders, -3.4, -5.0, 1.4, 1.0);
  // tiered seating
  for (let row = 0; row < 4; row++) {
    const z = -2.2 + row * 1.9;
    const y = row * 0.32;
    g.add(mesh(new THREE.BoxGeometry(11, 0.3 + y, 1.7), M.wallStone, 0, (0.3 + y) / 2, z));
    g.add(mesh(boxGeo(10.4, 0.14, 0.7, 0.03), M.wood, 0, 0.3 + y + 0.5, z - 0.35));
    for (let i = 0; i < 5; i++) {
      g.add(mesh(boxGeo(1.5, 0.1, 0.5, 0.02), M.wood, -4.2 + i * 2.1, 0.3 + y + 0.78, z + 0.3));
    }
    collider(r.colliders, 0, z, 11.2, 1.9);
  }
  g.add(exhibit(M, id, 'Education', 3.6, -5.2, -0.5));
  return r;
}

function lighthouseInterior(M, id) {
  const r = room(M, { w: 12, d: 12, h: 7.5, floorMat: M.wallStone, wallMat: M.wallPale });
  const g = r.group;
  // spiral stair
  const steps = 26;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 3.4;
    const y = 0.22 + i * 0.26;
    const st = mesh(boxGeo(2.1, 0.16, 0.75, 0.03), M.wood, Math.cos(a) * 1.5, y, Math.sin(a) * 1.5 - 1.5);
    st.rotation.y = -a;
    g.add(st);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.28, 0.28, 7.2, 16), M.darkMetal, 0, 3.6, -1.5));
  collider(r.colliders, 0, -1.5, 3.6, 3.6);
  // desk with letters
  g.add(mesh(boxGeo(2.8, 0.14, 1.3, 0.03), M.wood, 4.0, 0.95, 2.4));
  [[-0.9, 0.9], [0.9, 0.9], [-0.9, -0.9], [0.9, -0.9]].forEach(([dx, dz]) =>
    g.add(mesh(boxGeo(0.12, 0.9, 0.12, 0.02), M.wood, 4.0 + dx, 0.47, 2.4 + dz)));
  for (let i = 0; i < 4; i++) {
    const p = mesh(boxGeo(0.6, 0.02, 0.44, 0.01), M.paint, 3.5 + (i % 2) * 0.7, 1.04 + i * 0.02, 2.4 + (i % 3) * 0.12);
    p.rotation.y = i * 0.3;
    g.add(p);
  }
  collider(r.colliders, 4.0, 2.4, 3.0, 1.6);
  // big window to the sea
  g.add(mesh(new THREE.BoxGeometry(0.12, 3.0, 3.4), M.glassLit, -5.9, 3.0, 2.0));
  const sea = new THREE.PointLight(0xffd2a0, 9, 14, 2);
  sea.position.set(-4.6, 3.0, 2.0);
  g.add(sea);
  g.add(exhibit(M, id, 'Contact', 0.5, 3.6));
  return r;
}

const INTERIORS = {
  about: riadInterior,
  projects: workshopInterior,
  skills: observatoryInterior,
  freelance: soukInterior,
  education: academyInterior,
  contact: lighthouseInterior,
};

/** Builds a standalone scene for one district, lazily. */
export function buildInterior(M, id) {
  const make = INTERIORS[id];
  if (!make) return null;
  const r = make(M, id);
  const scene = new THREE.Scene();
  scene.add(r.group);
  scene.fog = new THREE.Fog(0x1a252b, 20, 46);
  return {
    scene,
    colliders: r.colliders,
    spawn: new THREE.Vector3(0, 0, r.d / 2 - 1.8),
    exitZ: r.d / 2,
    size: { w: r.w, d: r.d, h: r.h },
  };
}
