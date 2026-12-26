import * as T from 'three';
import { asphalt, pavement, wood } from './textures.js';

export function buildMaterials(envMap) {
  const facade = (color, reflectivity) =>
    new T.MeshPhongMaterial({
      color,
      specular: 0x8398ac,
      shininess: 64,
      envMap,
      combine: T.MixOperation,
      reflectivity,
    });
  return {
    glass: facade(0x1d3c56, 0.29),
    azure: facade(0x23628b, 0.39),
    silver: facade(0x556c82, 0.63),
    door: facade(0x121927, 0.084),
    water: facade(0x118c9f, 0.44),
    road: new T.MeshPhongMaterial({ ...asphalt(5), specular: 0x121215 }),
    pavement: new T.MeshPhongMaterial({ ...pavement(13), specular: 0x252a30, shininess: 12 }),
    wood: new T.MeshPhongMaterial({ ...wood(0xa06944, 3), specular: 0x24201e }),
  };
}
