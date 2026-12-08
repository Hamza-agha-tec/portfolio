/**
 * Everything that is not a district building: plaza, streets, surrounding
 * blocks, street furniture. Returns the group plus the colliders walk mode
 * needs.
 */
import * as THREE from 'three';
import { rng, mesh, plane, boxGeo, collider } from './util.js';

export const PLAZA_R = 24;
export const RING_R = 31;

export function buildWorld(M) {
  const g = new THREE.Group();
  const colliders = [];
  const lampTargets = [];
  const rand = rng(90210);

  /* ---- ground ---- */
  const ground = plane(700, 700, M.pavement, -0.02);
  ground.material = M.road;
  g.add(ground);

  // plaza disc
  const plaza = mesh(new THREE.CylinderGeometry(PLAZA_R, PLAZA_R, 0.5, 96), M.pavement, 0, 0.25, 0);
  plaza.castShadow = false;
  g.add(plaza);
  const rim = mesh(new THREE.CylinderGeometry(PLAZA_R + 0.45, PLAZA_R + 0.45, 0.62, 96), M.curb, 0, 0.31, 0);
  rim.castShadow = false;
  g.add(rim);

  // decorative inlay ring
  const inlay = mesh(new THREE.RingGeometry(14.6, 15.8, 96), M.zellige, 0, 0.52, 0);
  inlay.rotation.x = -Math.PI / 2;
  inlay.castShadow = false;
  g.add(inlay);

  /* ---- ring road + outer pavement ---- */
  const ringRoad = mesh(new THREE.RingGeometry(PLAZA_R + 0.5, RING_R, 96), M.road, 0, 0.02, 0);
  ringRoad.rotation.x = -Math.PI / 2;
  ringRoad.castShadow = false;
  g.add(ringRoad);

  const outerWalk = mesh(new THREE.RingGeometry(RING_R, RING_R + 3, 96), M.pavement, 0, 0.14, 0);
  outerWalk.rotation.x = -Math.PI / 2;
  outerWalk.castShadow = false;
  g.add(outerWalk);

  // lane markings on the ring road
  const dash = new THREE.MeshStandardMaterial({ color: 0xd9d2c0, roughness: 0.8 });
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r = (PLAZA_R + RING_R) / 2;
    const d = mesh(new THREE.PlaneGeometry(1.6, 0.18), dash, Math.cos(a) * r, 0.045, Math.sin(a) * r);
    d.rotation.x = -Math.PI / 2;
    d.rotation.z = -a;
    d.castShadow = false;
    g.add(d);
  }

  /* ---- fountain ---- */
  const f = new THREE.Group();
  f.add(mesh(new THREE.CylinderGeometry(3.4, 3.7, 0.9, 40), M.wallStone, 0, 0.45, 0));
  f.add(mesh(new THREE.TorusGeometry(3.4, 0.22, 10, 40), M.zellige, 0, 0.9, 0));
  const w = mesh(new THREE.CylinderGeometry(3.15, 3.15, 0.1, 40), M.water, 0, 0.88, 0);
  w.castShadow = false;
  f.add(w);
  f.add(mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.8, 16), M.wallStone, 0, 1.8, 0));
  f.add(mesh(new THREE.SphereGeometry(0.45, 20, 14), M.zellige, 0, 2.85, 0));
  g.add(f);
  collider(colliders, 0, 0, 7.6, 7.6);

  /* ---- radial footpaths ---- */
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + i * (Math.PI / 3);
    const p = mesh(new THREE.PlaneGeometry(3.6, PLAZA_R - 4), M.pavement,
      Math.cos(a) * ((PLAZA_R + 4) / 2), 0.52, Math.sin(a) * ((PLAZA_R + 4) / 2));
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = -a + Math.PI / 2;
    p.castShadow = false;
    g.add(p);
  }

  /* ---- street furniture ---- */
  const lampGeo = {
    pole: new THREE.CylinderGeometry(0.1, 0.14, 5.2, 10),
    arm: new THREE.CylinderGeometry(0.07, 0.07, 1.2, 8),
    head: boxGeo(0.7, 0.26, 0.5, 0.08),
    base: new THREE.CylinderGeometry(0.28, 0.34, 0.4, 12),
  };
  function streetlight(x, z, inwardAngle, withLight) {
    const l = new THREE.Group();
    l.add(mesh(lampGeo.base, M.darkMetal, 0, 0.2, 0));
    l.add(mesh(lampGeo.pole, M.darkMetal, 0, 2.7, 0));
    const arm = mesh(lampGeo.arm, M.darkMetal, 0.5, 5.2, 0);
    arm.rotation.z = Math.PI / 2;
    l.add(arm);
    l.add(mesh(lampGeo.head, M.lamp, 1.0, 5.1, 0));
    if (withLight) {
      const pl = new THREE.PointLight(0xffc877, 18, 22, 2);
      pl.position.set(1.0, 4.9, 0);
      l.add(pl);
    }
    l.position.set(x, 0, z);
    l.rotation.y = inwardAngle;
    collider(colliders, x, z, 0.7, 0.7);
    return l;
  }
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI / 2 + (i + 0.5) * (Math.PI / 6);
    const r = PLAZA_R - 1.6;
    g.add(streetlight(Math.cos(a) * r, Math.sin(a) * r, -a + Math.PI, i % 2 === 0));
  }

  const benchSeat = boxGeo(2.0, 0.12, 0.62, 0.04);
  const benchBack = boxGeo(2.0, 0.5, 0.1, 0.04);
  const benchLeg = boxGeo(0.12, 0.45, 0.56, 0.03);
  function bench(x, z, ry) {
    const b = new THREE.Group();
    b.add(mesh(benchSeat, M.wood, 0, 0.5, 0));
    const back = mesh(benchBack, M.wood, 0, 0.78, -0.26);
    back.rotation.x = -0.18;
    b.add(back);
    b.add(mesh(benchLeg, M.darkMetal, -0.8, 0.25, 0));
    b.add(mesh(benchLeg, M.darkMetal, 0.8, 0.25, 0));
    b.position.set(x, 0, z);
    b.rotation.y = ry;
    collider(colliders, x, z, 2.2, 1.0);
    return b;
  }
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i + 0.5) * (Math.PI / 3);
    const r = 9.5;
    g.add(bench(Math.cos(a) * r, Math.sin(a) * r, -a + Math.PI / 2));
  }

  /* ---- planting ---- */
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 4.2, 10);
  const frondGeo = new THREE.ConeGeometry(0.42, 2.8, 7);
  function palm(x, z, s, r) {
    const p = new THREE.Group();
    p.add(mesh(trunkGeo, M.trunk, 0, 2.1, 0));
    for (let i = 0; i < 7; i++) {
      const pivot = new THREE.Group();
      pivot.rotation.y = (i / 7) * Math.PI * 2 + r() * 0.4;
      const fr = mesh(frondGeo, M.foliage, 1.05, 4.1, 0);
      fr.rotation.z = Math.PI * 0.62;
      pivot.add(fr);
      p.add(pivot);
    }
    const pot = mesh(new THREE.CylinderGeometry(0.95, 0.8, 0.7, 16), M.wallStone, 0, 0.35, 0);
    p.add(pot);
    p.scale.setScalar(s);
    p.position.set(x, 0, z);
    collider(colliders, x, z, 1.8, 1.8);
    return p;
  }
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i + 0.5) * (Math.PI / 3);
    const r = 21.3;
    g.add(palm(Math.cos(a) * r, Math.sin(a) * r, 0.9 + rand() * 0.25, rand));
  }

  /* ---- parked cars ---- */
  const carBody = boxGeo(1.9, 0.62, 4.3, 0.26);
  const carCabin = boxGeo(1.72, 0.58, 2.1, 0.3);
  const wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 14);
  const carPaints = [0x8a2f2a, 0x2c3e50, 0xd8d3c6, 0x3f5e4a, 0x6b6f76];
  function car(x, z, ry, color) {
    const c = new THREE.Group();
    const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.55 });
    c.add(mesh(carBody, paint, 0, 0.72, 0));
    c.add(mesh(carCabin, M.glass, 0, 1.24, -0.18));
    [[-0.95, 1.4], [0.95, 1.4], [-0.95, -1.4], [0.95, -1.4]].forEach(([wx, wz]) => {
      const wm = mesh(wheel, M.darkMetal, wx, 0.34, wz);
      wm.rotation.z = Math.PI / 2;
      c.add(wm);
    });
    c.add(mesh(boxGeo(0.4, 0.14, 0.08, 0.03), M.glassLit, -0.6, 0.8, 2.16));
    c.add(mesh(boxGeo(0.4, 0.14, 0.08, 0.03), M.glassLit, 0.6, 0.8, 2.16));
    c.position.set(x, 0, z);
    c.rotation.y = ry;
    collider(colliders, x, z, 2.6, 4.8);
    return c;
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.33;
    const r = RING_R - 2.4;
    g.add(car(Math.cos(a) * r, Math.sin(a) * r, -a, carPaints[i % carPaints.length]));
  }

  /* ---- surrounding city blocks (instanced for depth) ---- */
  const fillerGeo = new THREE.BoxGeometry(1, 1, 1);
  const COUNT = 120;
  const filler = new THREE.InstancedMesh(fillerGeo, M.filler, COUNT);
  const tint = new THREE.Color();
  const palette = [0x8a8071, 0x6f7a80, 0x9a8c78, 0x5f6a72, 0x7d7266, 0x8e9aa0];
  filler.castShadow = true;
  filler.receiveShadow = true;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  let n = 0;
  for (let ring = 0; ring < 5 && n < COUNT; ring++) {
    const r = 62 + ring * 22;
    const per = 18 + ring * 5;
    for (let i = 0; i < per && n < COUNT; i++) {
      const a = (i / per) * Math.PI * 2 + ring * 0.21;
      const jitter = (rand() - 0.5) * 9;
      const h = 7 + rand() * (8 + ring * 6);
      const wdt = 7 + rand() * 7;
      const dpt = 7 + rand() * 7;
      pos.set(Math.cos(a) * (r + jitter), h / 2, Math.sin(a) * (r + jitter));
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + (rand() - 0.5) * 0.5);
      scl.set(wdt, h, dpt);
      m4.compose(pos, q, scl);
      tint.setHex(palette[Math.floor(rand() * palette.length)]).multiplyScalar(0.72 + rand() * 0.5);
      filler.setColorAt(n, tint);
      filler.setMatrixAt(n++, m4);
      if (ring === 0) collider(colliders, pos.x, pos.z, wdt + 1, dpt + 1);
    }
  }
  filler.count = n;
  filler.instanceMatrix.needsUpdate = true;
  if (filler.instanceColor) filler.instanceColor.needsUpdate = true;
  g.add(filler);

  // keep walkers on the plaza
  return { group: g, colliders, lampTargets };
}
