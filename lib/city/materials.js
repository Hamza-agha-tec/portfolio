/** Shared PBR materials. Built once per scene so textures are reused. */
import * as THREE from 'three';
import { plaster, asphalt, pavement, roofTile, wood, zellige, windowGrid } from './textures.js';

const std = (opts) => new THREE.MeshStandardMaterial(opts);

export function buildMaterials() {
  const wallWarm = plaster(0xd8c6a8, 2);
  const wallPale = plaster(0xe6dcc6, 2);
  const wallClay = plaster(0xb07a5c, 2);
  const wallStone = plaster(0x9aa3a0, 2);
  const road = asphalt(10);
  const walk = pavement(10);
  const roof = roofTile(0x8c4a35, 3);
  const plank = wood(0x6b4a2f, 2);
  const tile = zellige(3);

  return {
    wallWarm: std({ ...wallWarm, roughness: 0.92 }),
    wallPale: std({ ...wallPale, roughness: 0.9 }),
    wallClay: std({ ...wallClay, roughness: 0.94 }),
    wallStone: std({ ...wallStone, roughness: 0.88 }),
    trim: std({ color: 0xf0e8d6, roughness: 0.75 }),
    roof: std({ ...roof, roughness: 0.85 }),
    road: std({ ...road, roughness: 0.95 }),
    pavement: std({ ...walk, roughness: 0.93 }),
    curb: std({ color: 0xcdc3ae, roughness: 0.9 }),
    wood: std({ ...plank, roughness: 0.68 }),
    zellige: std({ ...tile, roughness: 0.25, metalness: 0.05 }),
    metal: std({ color: 0x6d7378, roughness: 0.38, metalness: 0.85 }),
    darkMetal: std({ color: 0x33383c, roughness: 0.5, metalness: 0.7 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x9fc4cf, roughness: 0.06, metalness: 0,
      transmission: 0.85, thickness: 0.3, transparent: true, opacity: 0.55,
    }),
    glassLit: std({ color: 0xffd9a0, emissive: 0xe9a33c, emissiveIntensity: 0.85, roughness: 0.3 }),
    lamp: std({ color: 0xfff0d2, emissive: 0xffc877, emissiveIntensity: 2.2, roughness: 0.4 }),
    water: new THREE.MeshPhysicalMaterial({
      color: 0x3f8f96, roughness: 0.05, metalness: 0.15,
      transmission: 0.25, thickness: 0.6, transparent: true, opacity: 0.92,
    }),
    foliage: std({ color: 0x4a7350, roughness: 0.88 }),
    trunk: std({ color: 0x6b5540, roughness: 0.92 }),
    fabric: std({ color: 0xc14e3a, roughness: 0.95 }),
    carpet: std({ color: 0x7a3b34, roughness: 1 }),
    filler: std({ color: 0xffffff, roughness: 0.92, emissiveMap: windowGrid(6, 10), emissive: 0xffffff, emissiveIntensity: 0.3 }),
    dome: std({ color: 0xaeb7ba, roughness: 0.34, metalness: 0.55 }),
    paint: std({ color: 0xe8e2d2, roughness: 0.6 }),
  };
}

export function disposeMaterials(m) {
  Object.values(m).forEach((mat) => mat && mat.dispose && mat.dispose());
}
