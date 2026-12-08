/**
 * District exteriors. Local space: +Z faces the plaza, so the door anchor is
 * always on +Z. Each builder returns { group, door, footprint }.
 */
import * as THREE from 'three';
import { mesh, boxGeo } from './util.js';

/** Framed window with a sill, reads far better than a flat emissive quad. */
function windowUnit(M, w, h, lit = true) {
  const g = new THREE.Group();
  const frame = mesh(boxGeo(w + 0.18, h + 0.18, 0.14, 0.03), M.trim, 0, 0, 0);
  g.add(frame);
  g.add(mesh(boxGeo(w, h, 0.08, 0.02), lit ? M.glassLit : M.glass, 0, 0, 0.05));
  const mull = mesh(boxGeo(0.05, h, 0.12, 0.01), M.trim, 0, 0, 0.06);
  g.add(mull);
  g.add(mesh(boxGeo(w + 0.34, 0.1, 0.3, 0.03), M.trim, 0, -h / 2 - 0.14, 0.08));
  return g;
}

function arch(M, r, depth, mat) {
  const g = new THREE.Group();
  const a = mesh(new THREE.TorusGeometry(r, 0.18, 8, 24, Math.PI), mat, 0, 0, 0);
  g.add(a);
  g.add(mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.2, 10), mat, -r, -1.1, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.2, 10), mat, r, -1.1, 0));
  g.userData.depth = depth;
  return g;
}

function doorway(M, w = 1.8, h = 2.8) {
  const g = new THREE.Group();
  g.add(mesh(boxGeo(w + 0.5, h + 0.35, 0.3, 0.05), M.trim, 0, h / 2 - 0.1, -0.06));
  g.add(mesh(boxGeo(w, h, 0.12, 0.03), M.wood, 0, h / 2, 0.08));
  g.add(mesh(new THREE.SphereGeometry(0.09, 12, 8), M.metal, w / 2 - 0.3, h / 2, 0.17));
  return g;
}

function steps(M, w, count = 3) {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const s = mesh(boxGeo(w - i * 0.3, 0.18, 0.9 - i * 0.14, 0.02), M.wallStone, 0, 0.09 + i * 0.18, 0.55 - i * 0.22);
    g.add(s);
  }
  return g;
}

function acUnit(M, x, y, z) {
  const g = new THREE.Group();
  g.add(mesh(boxGeo(0.7, 0.5, 0.4, 0.04), M.metal, 0, 0, 0));
  g.add(mesh(new THREE.TorusGeometry(0.17, 0.04, 6, 14), M.darkMetal, 0, 0, 0.21));
  g.position.set(x, y, z);
  return g;
}

/* ------------------------------------------------------------------ */

export function riad(M) {
  const g = new THREE.Group();
  const W = 9, D = 8, H = 5.2;
  g.add(mesh(boxGeo(W, H, D, 0.12), M.wallWarm, 0, H / 2, 0));
  g.add(mesh(boxGeo(W + 0.5, 0.45, D + 0.5, 0.06), M.trim, 0, H + 0.18, 0));
  // parapet with cut-outs
  for (let i = 0; i < 7; i++) {
    g.add(mesh(boxGeo(0.55, 0.7, 0.3, 0.04), M.wallWarm, -3.6 + i * 1.2, H + 0.72, D / 2 + 0.1));
  }
  // upper storey, set back
  g.add(mesh(boxGeo(6, 3, 5.4, 0.12), M.wallWarm, 0, H + 1.5, -0.9));
  g.add(mesh(boxGeo(6.5, 0.4, 5.9, 0.06), M.trim, 0, H + 3.15, -0.9));
  // tiled band
  g.add(mesh(boxGeo(W + 0.12, 0.9, D + 0.12, 0.04), M.zellige, 0, 1.3, 0));

  const dw = doorway(M);
  dw.position.set(0, 0, D / 2 + 0.02);
  g.add(dw);
  g.add(arch(M, 1.5, 0.3, M.trim).translateY(3.0).translateZ(D / 2 + 0.05));
  const st = steps(M, 3.2);
  st.position.z = D / 2 + 0.5;
  g.add(st);

  [[-3.0, 3.1], [3.0, 3.1]].forEach(([x, y]) => {
    const wu = windowUnit(M, 1.1, 1.5);
    wu.position.set(x, y, D / 2 + 0.06);
    g.add(wu);
  });
  [[-2.0, H + 2.0], [2.0, H + 2.0]].forEach(([x, y]) => {
    const wu = windowUnit(M, 0.9, 1.2);
    wu.position.set(x, y, 1.8);
    g.add(wu);
  });
  [-1, 1].forEach((s) => {
    const wu = windowUnit(M, 1.1, 1.5);
    wu.position.set((s * W) / 2 + s * 0.06, 3.1, 0.5);
    wu.rotation.y = (s * Math.PI) / 2;
    g.add(wu);
  });
  g.add(acUnit(M, -3.2, 4.2, -D / 2 - 0.22));

  return { group: g, door: new THREE.Vector3(0, 0, D / 2 + 1.1), footprint: { w: W, d: D }, height: H + 3.4 };
}

export function workshop(M) {
  const g = new THREE.Group();
  const W = 10, D = 8, H = 7;
  g.add(mesh(boxGeo(W, H, D, 0.1), M.wallClay, 0, H / 2, 0));
  g.add(mesh(boxGeo(W + 0.4, 0.5, D + 0.4, 0.06), M.trim, 0, H + 0.2, 0));
  // sawtooth roof
  for (let i = 0; i < 4; i++) {
    const saw = mesh(boxGeo(1.9, 1.9, D, 0.05), M.roof, -3.6 + i * 2.4, H + 1.2, 0);
    saw.rotation.z = Math.PI / 4;
    g.add(saw);
    const sky = mesh(boxGeo(0.12, 1.5, D - 0.6, 0.02), M.glassLit, -3.6 + i * 2.4 + 0.95, H + 1.6, 0);
    sky.rotation.z = Math.PI / 4;
    g.add(sky);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.42, 0.52, 4.4, 14), M.wallClay, -4.2, H + 2.2, -2.6));
  g.add(mesh(new THREE.TorusGeometry(0.48, 0.09, 8, 16), M.darkMetal, -4.2, H + 4.2, -2.6));

  // roller door + personnel door
  g.add(mesh(boxGeo(3.6, 3.2, 0.2, 0.03), M.metal, -2.6, 1.6, D / 2 + 0.06));
  for (let i = 0; i < 7; i++) {
    g.add(mesh(boxGeo(3.6, 0.08, 0.26, 0.02), M.darkMetal, -2.6, 0.5 + i * 0.42, D / 2 + 0.1));
  }
  const dw = doorway(M, 1.6, 2.6);
  dw.position.set(2.8, 0, D / 2 + 0.02);
  g.add(dw);
  const st = steps(M, 2.6);
  st.position.set(2.8, 0, D / 2 + 0.5);
  g.add(st);

  [[-0.1, 4.6], [2.8, 4.6], [-4.3, 4.6]].forEach(([x, y]) => {
    const wu = windowUnit(M, 1.3, 1.6);
    wu.position.set(x, y, D / 2 + 0.06);
    g.add(wu);
  });
  [-1, 1].forEach((s) => {
    [2.6, 5.0].forEach((y) => {
      const wu = windowUnit(M, 1.2, 1.4);
      wu.position.set((s * W) / 2 + s * 0.06, y, -1.2);
      wu.rotation.y = (s * Math.PI) / 2;
      g.add(wu);
    });
  });
  g.add(acUnit(M, 3.6, 5.6, -D / 2 - 0.22));
  g.add(acUnit(M, 2.4, 5.6, -D / 2 - 0.22));

  return { group: g, door: new THREE.Vector3(2.8, 0, D / 2 + 1.1), footprint: { w: W, d: D }, height: H + 3 };
}

export function observatory(M) {
  const g = new THREE.Group();
  const R = 3.4, H = 9;
  g.add(mesh(new THREE.CylinderGeometry(R + 1.2, R + 1.7, 1.4, 36), M.wallStone, 0, 0.7, 0));
  g.add(mesh(new THREE.CylinderGeometry(R, R + 0.5, H, 36), M.wallPale, 0, 1.4 + H / 2, 0));
  g.add(mesh(new THREE.CylinderGeometry(R + 0.55, R + 0.55, 0.5, 36), M.trim, 0, 1.4 + H, 0));
  const dome = mesh(new THREE.SphereGeometry(R + 0.1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), M.dome, 0, 1.6 + H, 0);
  g.add(dome);
  // dome slit
  const slit = mesh(boxGeo(0.9, R + 0.4, R * 2 + 0.6, 0.04), M.darkMetal, 0, 1.6 + H + (R + 0.4) / 2 - 0.4, 0);
  g.add(slit);
  g.add(mesh(new THREE.SphereGeometry(0.3, 14, 10), M.lamp, 0, 1.6 + H + R + 0.5, 0));
  const ring = mesh(new THREE.TorusGeometry(R + 2.2, 0.12, 10, 56), M.metal, 0, 1.6 + H, 0);
  ring.rotation.set(Math.PI * 0.44, 0, Math.PI * 0.1);
  g.add(ring);

  const dw = doorway(M, 1.7, 2.7);
  dw.position.set(0, 1.4, R + 0.3);
  g.add(dw);
  const st = steps(M, 3, 5);
  st.position.set(0, 0, R + 1.0);
  st.scale.set(1, 1.6, 1.8);
  g.add(st);

  for (let i = 0; i < 8; i++) {
    const a = i * 0.78;
    const y = 3.2 + i * 0.78;
    const wu = windowUnit(M, 0.7, 1.0);
    wu.position.set(Math.sin(a) * (R + 0.18), y, Math.cos(a) * (R + 0.18));
    wu.rotation.y = a;
    g.add(wu);
  }
  return { group: g, door: new THREE.Vector3(0, 0, R + 2.0), footprint: { w: R * 2.4, d: R * 2.4 }, height: H + R + 2 };
}

export function souk(M) {
  const g = new THREE.Group();
  const W = 12, D = 8, H = 4.2;
  g.add(mesh(boxGeo(W, H, D, 0.1), M.wallWarm, 0, H / 2, 0));
  g.add(mesh(boxGeo(W + 0.5, 0.45, D + 0.5, 0.06), M.trim, 0, H + 0.2, 0));
  g.add(mesh(boxGeo(W + 0.1, 1.0, D + 0.1, 0.04), M.zellige, 0, 1.1, 0));

  // arcade along the front
  for (let i = 0; i < 5; i++) {
    const x = -4.4 + i * 2.2;
    const a = arch(M, 0.95, 0.3, M.trim);
    a.position.set(x, 3.0, D / 2 + 0.9);
    g.add(a);
    g.add(mesh(new THREE.CylinderGeometry(0.24, 0.3, 3.0, 14), M.trim, x - 0.95, 1.5, D / 2 + 0.9));
  }
  g.add(mesh(boxGeo(W, 0.3, 2.3, 0.05), M.wood, 0, 3.95, D / 2 + 0.9));
  // pitched tiled roof
  [-1, 1].forEach((s2) => {
    const pitch = mesh(boxGeo(W + 0.8, 0.26, D * 0.62, 0.04), M.roof, 0, H + 1.25, (s2 * D) / 4.4);
    pitch.rotation.x = s2 * 0.42;
    g.add(pitch);
  });
  g.add(mesh(boxGeo(W + 0.9, 0.3, 0.45, 0.05), M.roof, 0, H + 2.05, 0));

  const dw = doorway(M, 2.0, 2.9);
  dw.position.set(0, 0, D / 2 + 0.02);
  g.add(dw);

  // market stalls out front
  const cloths = [0xc14e3a, 0x2f6f6a, 0xcf9a2e];
  for (let i = 0; i < 3; i++) {
    const x = -3.4 + i * 3.4;
    const z = D / 2 + 3.4;
    g.add(mesh(boxGeo(2.4, 0.9, 1.5, 0.05), M.wood, x, 0.55, z));
    const canopy = mesh(boxGeo(2.9, 0.1, 2.0, 0.03), new THREE.MeshStandardMaterial({ color: cloths[i], roughness: 0.95 }), x, 2.3, z);
    canopy.rotation.x = -0.2;
    g.add(canopy);
    [-1, 1].forEach((s) => g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8), M.darkMetal, x + s * 1.3, 1.2, z)));
    for (let k = 0; k < 3; k++) {
      g.add(mesh(new THREE.SphereGeometry(0.22, 12, 8), M.zellige, x - 0.7 + k * 0.7, 1.15, z + 0.2));
    }
  }

  [[-4.6, 2.9], [4.6, 2.9]].forEach(([x, y]) => {
    const wu = windowUnit(M, 1.1, 1.3);
    wu.position.set(x, y, D / 2 + 0.06);
    g.add(wu);
  });
  return { group: g, door: new THREE.Vector3(0, 0, D / 2 + 1.2), footprint: { w: W, d: D }, height: H + 1 };
}

export function academy(M) {
  const g = new THREE.Group();
  const W = 12, D = 8, H = 6;
  g.add(mesh(boxGeo(W + 1.4, 1.0, D + 1.4, 0.06), M.wallStone, 0, 0.5, 0));
  g.add(mesh(boxGeo(W, H, D, 0.1), M.wallPale, 0, 1 + H / 2, 0));
  g.add(mesh(boxGeo(W + 0.6, 0.6, D + 0.6, 0.06), M.trim, 0, 1 + H + 0.25, 0));

  // portico
  for (let i = 0; i < 6; i++) {
    const x = -4.6 + i * 1.84;
    g.add(mesh(new THREE.CylinderGeometry(0.34, 0.4, 5.4, 18), M.trim, x, 3.7, D / 2 + 1.5));
    g.add(mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.3, 18), M.trim, x, 1.15, D / 2 + 1.5));
    g.add(mesh(new THREE.CylinderGeometry(0.5, 0.42, 0.34, 18), M.trim, x, 6.55, D / 2 + 1.5));
  }
  g.add(mesh(boxGeo(W + 0.4, 0.7, 3.6, 0.05), M.trim, 0, 7.05, D / 2 + 1.0));
  const ped = mesh(new THREE.CylinderGeometry(0.02, 2.0, W + 0.4, 3), M.wallPale, 0, 8.0, D / 2 + 1.0);
  ped.rotation.z = Math.PI / 2;
  ped.scale.set(1, 1, 0.55);
  g.add(ped);

  // pitched tiled roof behind the pediment
  [-1, 1].forEach((s2) => {
    const pitch = mesh(boxGeo(W + 0.6, 0.26, D * 0.6, 0.04), M.roof, 0, 1 + H + 1.1, (s2 * D) / 4.6);
    pitch.rotation.x = s2 * 0.4;
    g.add(pitch);
  });
  g.add(mesh(boxGeo(W + 0.7, 0.3, 0.45, 0.05), M.roof, 0, 1 + H + 1.85, 0));
  const dome = mesh(new THREE.SphereGeometry(2.2, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.dome, 0, 1 + H + 0.4, -1.0);
  g.add(dome);
  g.add(mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.5, 28), M.trim, 0, 1 + H + 0.35, -1.0));
  g.add(mesh(new THREE.SphereGeometry(0.26, 14, 10), M.lamp, 0, 1 + H + 2.8, -1.0));

  const dw = doorway(M, 2.2, 3.2);
  dw.position.set(0, 1, D / 2 + 0.02);
  g.add(dw);
  const st = steps(M, 6, 4);
  st.position.set(0, 0, D / 2 + 1.1);
  st.scale.set(1, 1.5, 2.6);
  g.add(st);

  [[-3.6, 4.2], [3.6, 4.2]].forEach(([x, y]) => {
    const wu = windowUnit(M, 1.2, 2.0);
    wu.position.set(x, y, D / 2 + 0.06);
    g.add(wu);
  });
  [-1, 1].forEach((s) => {
    [-2, 0, 2].forEach((z) => {
      const wu = windowUnit(M, 1.1, 1.8);
      wu.position.set((s * W) / 2 + s * 0.06, 4.2, z);
      wu.rotation.y = (s * Math.PI) / 2;
      g.add(wu);
    });
  });
  return { group: g, door: new THREE.Vector3(0, 0, D / 2 + 2.6), footprint: { w: W, d: D }, height: H + 4 };
}

export function lighthouse(M) {
  const g = new THREE.Group();
  const H = 13;
  g.add(mesh(boxGeo(7, 2.2, 6, 0.1), M.wallStone, 0, 1.1, 0));
  g.add(mesh(boxGeo(5.2, 2.6, 4.4, 0.1), M.wallPale, 0.4, 3.4, 0.3));
  g.add(mesh(boxGeo(5.7, 0.4, 4.9, 0.05), M.trim, 0.4, 4.85, 0.3));
  g.add(mesh(new THREE.CylinderGeometry(1.3, 2.1, H, 28), M.wallPale, -1.0, 2.2 + H / 2, -0.6));
  // painted bands
  [0.28, 0.58, 0.86].forEach((t) => {
    const r = 2.1 + (1.3 - 2.1) * t;
    g.add(mesh(new THREE.CylinderGeometry(r + 0.03, r + 0.06, 1.1, 28), M.wallClay, -1.0, 2.2 + H * t, -0.6));
  });
  g.add(mesh(new THREE.CylinderGeometry(1.85, 1.85, 0.35, 28), M.trim, -1.0, 2.2 + H, -0.6));
  // gallery railing
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.8, 6), M.darkMetal, -1.0 + Math.cos(a) * 1.7, 2.2 + H + 0.55, -0.6 + Math.sin(a) * 1.7));
  }
  g.add(mesh(new THREE.TorusGeometry(1.7, 0.05, 6, 28), M.darkMetal, -1.0, 2.2 + H + 0.95, -0.6).rotateX(Math.PI / 2));
  g.add(mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.5, 20), M.lamp, -1.0, 2.2 + H + 0.9, -0.6));
  g.add(mesh(new THREE.ConeGeometry(1.5, 1.6, 20), M.dome, -1.0, 2.2 + H + 2.45, -0.6));
  g.add(mesh(new THREE.SphereGeometry(0.22, 12, 10), M.lamp, -1.0, 2.2 + H + 3.35, -0.6));
  const beacon = new THREE.PointLight(0xffc877, 60, 40, 2);
  beacon.position.set(-1.0, 2.2 + H + 0.9, -0.6);
  g.add(beacon);

  const dw = doorway(M, 1.7, 2.6);
  dw.position.set(0.4, 2.2, 2.22);
  g.add(dw);
  const st = steps(M, 2.8, 5);
  st.position.set(0.4, 0, 2.9);
  st.scale.set(1, 2.6, 2.2);
  g.add(st);

  [[1.9, 3.6], [-1.2, 3.6]].forEach(([x, y]) => {
    const wu = windowUnit(M, 0.9, 1.2);
    wu.position.set(x, y, 2.26);
    g.add(wu);
  });
  [6, 9.5].forEach((y) => {
    const wu = windowUnit(M, 0.7, 1.0);
    wu.position.set(-1.0, y, 0.9);
    g.add(wu);
  });
  return { group: g, door: new THREE.Vector3(0.4, 0, 3.9), footprint: { w: 7, d: 6 }, height: H + 6 };
}

export const BUILDERS = {
  about: riad,
  projects: workshop,
  skills: observatory,
  freelance: souk,
  education: academy,
  contact: lighthouse,
};
