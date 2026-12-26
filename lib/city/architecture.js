import * as T from 'three';
import { art, block, column, paint, sign } from './geometry.js';
import { mesh } from './util.js';

export const graphite = paint(0x192331);
export const steel = paint(0x63717e);
export const enamel = paint(0xe9edf3);
export const oak = paint(0x9f6944);
export const accent = new T.MeshBasicMaterial({ color: 0xff5a2b });
export const strip = new T.MeshBasicMaterial({ color: 0xffe2ac });
export const ice = new T.MeshBasicMaterial({ color: 0xc0f5ff });

// A continuous perimeter rather than overlapping cylinders. Real normals let the
// setting sun and reflected skyline roll around each corner of the curtain wall.
export function slab(parent, material, x, y, z, w, h, d, r = 0.22, segments = 10) {
  const positions = [],
    normals = [],
    uv = [],
    index = [],
    rim = [];
  r = Math.min(r, w / 2 - 0.001, d / 2 - 0.001);
  for (let corner = 0; corner < 4; corner++) {
    const cx = (corner === 0 || corner === 3 ? 1 : -1) * (w / 2 - r);
    const cz = (corner < 2 ? 1 : -1) * (d / 2 - r);
    for (let step = 0; step <= segments; step++) {
      const a = ((corner + step / segments) * Math.PI) / 2;
      rim.push([cx + r * Math.cos(a), cz + r * Math.sin(a), Math.cos(a), Math.sin(a)]);
    }
  }
  const n = rim.length;
  for (let i = 0; i < n; i++) {
    const [px, pz, nx, nz] = rim[i];
    for (const side of [-1, 1]) {
      positions.push(px, (side * h) / 2, pz, px, (side * h) / 2, pz);
      normals.push(nx, 0, nz, 0, side, 0);
      uv.push(i / n, (side + 1) / 2, px / w + 0.5, pz / d + 0.5);
    }
    const k = 4 * i,
      next = 4 * ((i + 1) % n);
    index.push(k, k + 2, next, next, k + 2, next + 2);
    if (i > 0 && i < n - 1) index.push(1, k + 1, next + 1, 3, next + 3, k + 3);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  const obj = mesh(geo, material, x, y, z);
  parent.add(obj);
  return obj;
}

export function lettering(g, text, x, y, z, width, height, color = '#f6fcff', size = 108) {
  const material = art(1536, 160, (c, w, h) => {
    c.fillStyle = color;
    c.font = 'bold ' + size + 'px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, w / 2, h / 2, w - 12);
  });
  material.alphaTest = 0.36;
  sign(g, material, x, y, z, width, height);
}

export function lobby(g, M, width, depth, h = 4) {
  const front = depth / 2;
  slab(g, M.glass, 0, h / 2, 0, width, h, depth, 0.58);
  for (let s of [-1, 1]) {
    for (let i = 0; i <= Math.floor(width / 2) - 2; i++) {
      const x = s * (1.52 + (i * (width / 2 - 2.04)) / (Math.floor(width / 2) - 2));
      block(g, graphite, x, h / 2, front, 0.085, h, 0.17);
    }
    for (let i = 0; i < depth; i++)
      block(g, steel, (s * width) / 2, h / 2, i - depth / 2 + 0.5, 0.1, h, 0.073);
    block(g, graphite, s * 1.56, 1.74, front + 0.21, 0.22, 3.48, 0.42);
    block(g, M.door, s * 0.718, 1.55, front + 0.085, 1.37, 3.08, 0.09);
    block(g, steel, s * 0.72, 0.34, front + 0.18, 1.42, 0.08, 0.04);
    block(g, strip, s * 0.22, 1.44, front + 0.25, 0.035, 1.06, 0.09);
    block(g, strip, s * 1.46, 1.58, front + 0.445, 0.045, 3.16, 0.025);
  }
  block(g, graphite, 0, 3.35, front + 0.22, 3.35, 0.32, 0.46);
  block(g, strip, 0, 3.16, front + 0.45, 2.96, 0.05, 0.05);
  block(g, steel, 0, 3.1, front, width, 0.057, 0.14);
  block(g, graphite, 0, 0.08, front, width, 0.16, 0.19);
  slab(g, graphite, 0, 3.59, front + 0.88, 4.82, 0.18, 2.46, 0.37);
  slab(g, strip, 0, 3.48, front + 0.88, 4.68, 0.046, 2.38, 0.35);
}

// Printed generative artwork for the gallery and transit displays.
export function poster(variant = 0) {
  return art(512, 896, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w * 0.5, h);
    const [base, mid, edge] = [
      ['#ff532a', '#ff673b', '#291827'],
      ['#0b2147', '#145cd1', '#05d7ee'],
      ['#381179', '#7045ef', '#fd9588'],
    ][variant % 3];
    grad.addColorStop(0, base);
    grad.addColorStop(0.48, mid);
    grad.addColorStop(1, edge);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w * 0.5, h * 0.53);
    ctx.rotate(-0.53);
    for (let i = 0; i < 108; i++) {
      ctx.beginPath();
      ctx.ellipse(
        60 * Math.cos(i * 0.04),
        i * 4 - 212,
        251 - i * 0.82,
        85 + i * 0.19,
        i * 0.017,
        0,
        Math.PI * 2
      );
      ctx.strokeStyle = i < 68 ? 'rgba(255,251,232,.84)' : 'rgba(18,14,26,.84)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 25px Arial';
    ctx.fillText(['FORM / MOTION', 'SIGNAL / SPACE', 'CODE / LIGHT'][variant % 3], 29, 54);
    ctx.font = 'bold 26px Arial';
    ctx.fillText('RABAT', 29, h - 33);
    ctx.fillText('↗', w - 59, h - 33);
  });
}
