import * as T from 'three';
import { mesh } from './util.js';

const cube = new T.BoxGeometry();

export function block(parent, material, x, y, z, w, h, d) {
  const part = mesh(cube, material, x, y, z);
  part.scale.set(w, h, d);
  parent.add(part);
  return part;
}

export function column(parent, material, x, y, z, top, bottom, height, sides = 12) {
  const part = mesh(new T.CylinderGeometry(top, bottom, height, sides), material, x, y, z);
  parent.add(part);
  return part;
}

export function ball(parent, material, x, y, z, w, h = w, d = w) {
  const part = mesh(new T.SphereGeometry(1, 12, 8), material, x, y, z);
  part.scale.set(w, h, d);
  parent.add(part);
  return part;
}

export function art(width, height, draw) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  draw(c.getContext('2d'), width, height);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({ map, toneMapped: false });
}

export function sign(parent, mat, x, y, z, width, height) {
  const obj = new T.Mesh(new T.PlaneGeometry(width, height), mat);
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}

// Bake a static group into indexed meshes. Flat colors share one draw call via vertex colors.
// Keep the root transform and userData (landmark or exhibit ID) for picking.
export function batch(group) {
  group.updateWorldMatrix(true, true);
  const inverse = group.matrixWorld.clone().invert();
  const colors = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  // Preallocate each buffer once. Large groups (leaves, windows) otherwise
  // need several copies of each vertex during startup on mobile browsers.
  const batches = new Map();
  group.traverse((obj) => {
    if (!obj.isMesh) return;
    const m = obj.material;
    const key = m.isMeshLambertMaterial && !m.map && !m.transparent ? colors : m;
    if (!batches.has(key)) batches.set(key, { parts: [], vertices: 0, indices: 0 });
    const b = batches.get(key);
    b.parts.push(obj);
    const count = obj.geometry.attributes.position.count;
    b.vertices += count;
    b.indices += obj.geometry.index?.count ?? count;
  });
  const matrix = new T.Matrix4(),
    normal = new T.Matrix3(),
    v = new T.Vector3();
  group.clear();
  for (const [mat, { parts, vertices, indices }] of batches) {
    const pos = new T.BufferAttribute(new Float32Array(vertices * 3), 3);
    const norm = new T.BufferAttribute(new Float32Array(vertices * 3), 3);
    const colorsOut = mat.vertexColors ? new T.BufferAttribute(new Float32Array(vertices * 3), 3) : null;
    const uvOut = mat.map ? new T.BufferAttribute(new Float32Array(vertices * 2), 2) : null;
    const index = vertices < 65535 ? new Uint16Array(indices) : new Uint32Array(indices);
    let offset = 0,
      base = 0;
    for (const obj of parts) {
      const { material: m, geometry: geo } = obj;
      const { position, normal: normals, uv, color } = geo.attributes;
      matrix.multiplyMatrices(inverse, obj.matrixWorld);
      normal.getNormalMatrix(matrix);
      for (let i = 0; i < position.count; i++) {
        const k = base + i;
        v.fromBufferAttribute(position, i).applyMatrix4(matrix);
        pos.setXYZ(k, v.x, v.y, v.z);
        v.fromBufferAttribute(normals, i).applyNormalMatrix(normal);
        norm.setXYZ(k, v.x, v.y, v.z);
        if (colorsOut) {
          if (color && m.vertexColors) colorsOut.setXYZ(k, color.getX(i), color.getY(i), color.getZ(i));
          else colorsOut.setXYZ(k, m.color.r, m.color.g, m.color.b);
        }
        if (uvOut) uvOut.setXY(k, uv.getX(i), uv.getY(i));
      }
      const n = geo.index?.count ?? position.count;
      for (let j = 0; j < n; j++) index[offset++] = base + (geo.index ? geo.index.getX(j) : j);
      base += position.count;
    }
    const geo = new T.BufferGeometry();
    geo.setIndex(new T.BufferAttribute(index, 1));
    geo.setAttribute('position', pos);
    geo.setAttribute('normal', norm);
    if (uvOut) geo.setAttribute('uv', uvOut);
    if (colorsOut) geo.setAttribute('color', colorsOut);
    const obj = mesh(geo, mat);
    if (mat.isMeshBasicMaterial) obj.castShadow = false;
    group.add(obj);
  }
  return group;
}

export function paint(color) {
  return new T.MeshLambertMaterial({ color });
}
