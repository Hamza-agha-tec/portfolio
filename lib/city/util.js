import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** Deterministic PRNG so the city looks the same on every load. */
export function rng(seed = 1337) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const boxGeo = (w, h, d, r = 0.06) => new RoundedBoxGeometry(w, h, d, 2, r);

export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function plane(w, d, mat, y = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.receiveShadow = true;
  return m;
}

/** Axis-aligned blocker for walk mode. */
export function collider(list, x, z, w, d) {
  list.push(new THREE.Box2(
    new THREE.Vector2(x - w / 2, z - d / 2),
    new THREE.Vector2(x + w / 2, z + d / 2)
  ));
}

export function tagPickable(obj, id) {
  obj.traverse((o) => { if (o.isMesh) o.userData.did = id; });
}
