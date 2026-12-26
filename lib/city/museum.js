import * as T from 'three';
import { art, block, column, sign, paint } from './geometry.js';
import {
  slab,
  lobby,
  lettering,
  graphite,
  steel,
  oak,
  enamel,
  accent,
  ice,
  strip,
  poster,
} from './architecture.js';
import { PROJECTS } from '../../content/projects.js';

export function museum(M) {
  const g = new T.Group();
  lobby(g, M, 20, 10, 4.36);
  // Deep glazed base and timber soffit below three overlapping gallery volumes.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = s * (2.78 + i * 1.23);
      block(g, i % 3 === 0 ? strip : oak, x, 2.21, 5.09, 0.058, 4.4, 0.28);
    }
    column(g, graphite, s * 5.6, 2.34, 6.46, 0.153, 0.178, 4.77, 14).rotation.z = s * 0.32;
    column(g, enamel, s * 8.72, 2.25, 5.47, 0.14, 0.15, 4.5);
  }
  slab(g, oak, 0, 4.44, 1.18, 22.29, 0.26, 13.13, 2.58);
  for (let i = -31; i <= 31; i++) block(g, graphite, i * 0.31, 4.31, 6.21, 0.041, 0.058, 2.85);
  slab(g, strip, 0, 4.5, 1.2, 22.53, 0.11, 13.26, 2.58);
  slab(g, enamel, 0, 4.98, 1.2, 22.64, 0.94, 13.35, 2.59);
  slab(g, M.glass, -0.1, 7.85, 0.8, 21.57, 5.06, 13.09, 2.65);
  for (let i = -18; i <= 18; i++) block(g, graphite, i * 0.451, 7.83, 7.37, 0.061, 4.89, 0.175);
  for (const s of [-1, 1])
    for (let i = -4; i <= 4; i++) block(g, graphite, s * 10.79 - 0.1, 7.83, 0.8 + i * 0.93, 0.16, 4.88, 0.06);
  slab(g, graphite, -0.1, 8.28, 0.8, 21.66, 0.18, 13.16, 2.68);
  // Asymmetrical aluminium enclosure with an integrated exhibition poster.
  slab(g, enamel, 3.47, 8.44, 1.46, 15.83, 2.65, 13.42, 2.55);
  slab(g, graphite, 3.47, 7.13, 1.46, 15.78, 0.092, 13.43, 2.56);
  lettering(g, 'M U S E U M', 1.45, 8.46, 8.186, 17, 1.78, '#101824', 117);
  for (let i = 0; i < 11; i++) block(g, graphite, 6.93 + i * 0.179, 8.46, 8.21, 0.05, 2.56, 0.172);
  slab(g, enamel, -1.31, 10.7, 0.32, 21.12, 1.26, 14.06, 2.85);
  slab(g, strip, -1.31, 10.07, 0.32, 21.11, 0.072, 14.04, 2.87);
  slab(g, M.glass, -2.13, 12.41, -0.56, 14.66, 2.43, 9.77, 2.61);
  slab(g, enamel, -2.13, 13.73, -0.56, 15.62, 0.31, 10.69, 2.61);
  for (let i = -6; i <= 6; i++) block(g, graphite, -2.13 + i * 0.77, 12.41, 4.36, 0.046, 2.49, 0.12);
  block(g, graphite, -6.7, 6.95, 7.78, 4.54, 9.91, 0.58);
  sign(g, poster(0), -6.7, 6.95, 8.086, 4.32, 9.65);
  block(g, accent, -8.99, 6.97, 7.78, 0.052, 9.91, 0.62);
  // Finely framed main entrance sized for the avatar.
  block(g, graphite, 0, 3.49, 7.46, 5.7, 1.14, 0.49);
  block(g, strip, 0, 2.9, 7.46, 5.7, 0.072, 0.49);
  lettering(g, 'P R O J E C T S', 0, 3.5, 7.72, 7.27, 0.71);
  for (const s of [-1, 1]) {
    block(g, graphite, s * 2.74, 1.54, 7.42, 0.22, 3.08, 0.55);
    block(g, strip, s * 2.64, 1.49, 7.69, 0.035, 2.91, 0.035);
    block(g, M.door, s * 1.273, 1.455, 7.26, 2.51, 2.91, 0.11);
    block(g, strip, s * 0.212, 1.39, 7.42, 0.033, 1.35, 0.08);
  }
  return { group: g, door: new T.Vector3(0, 0, 8.1), height: 13.9 };
}

function cover(project, index) {
  return art(1024, 600, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, project.color);
    grad.addColorStop(1, '#0c1324');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(787, 296);
    const tones = ['#67ffd3', '#93b6ff', '#ffab49', '#e7a1ff', '#6ddcff'];
    ctx.strokeStyle = tones[index];
    ctx.lineWidth = 3;
    if (typeof project.samples[0] === 'number') {
      for (let i = 0; i < project.samples.length; i++) {
        const y = project.samples[i] * 4;
        ctx.fillStyle = tones[index];
        ctx.fillRect(-198 + 34 * i, 194 - y, 19, y);
        ctx.fillStyle = '#ffffff55';
        ctx.fillRect(-198 + 34 * i, -202, 19, 390 - y);
      }
    } else {
      for (let j = 0; j < 60; j++) {
        ctx.rotate(0.038 + index * 0.004);
        ctx.beginPath();
        if (index === 3) ctx.rect(-168, -142 + j * 1.8, 290, 252);
        else ctx.ellipse(0, 0, 225, 26 + j * 2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px Arial';
    ctx.fillText('0' + (index + 1) + '     /     ' + project.category.toUpperCase(), 48, 70);
    ctx.font = 'bold 86px Arial';
    const lines = project.name.length > 14 ? ['Campus', 'delivery robot'] : [project.name];
    lines.forEach((line, i) => ctx.fillText(line, 45, 310 + i * 78, 476));
    ctx.font = '32px Arial';
    ctx.fillText(project.tools.join('   /   '), 48, h - 53);
  });
}

export function gallery(M, room) {
  const r = room(M, { w: 20, d: 22.8, h: 7.4, floorMat: paint(0x48515d), wallMat: graphite });
  const g = r.decor;
  for (let i = -36; i <= 36; i++) {
    block(g, oak, i * 0.25, 3.66, -11.06, 0.106, 7.32, 0.28);
  }
  block(g, graphite, 0, 5.48, -10.75, 12.6, 2.85, 0.32);
  lettering(g, 'SELECTED WORK', 0, 5.49, -10.55, 18.9, 1.75);
  for (let i = -4; i <= 4; i++) {
    block(g, steel, i * 2, 0.004, 0, 0.023, 0.008, r.d);
    block(g, steel, 0, 0.004, i * 2, r.w, 0.008, 0.023);
  }
  for (const side of [-1, 1]) {
    block(g, strip, side * 2, 0.012, 0, 0.035, 0.013, 19.8);
    for (const z of [-7, 0, 7]) {
      block(g, accent, side * 9.73, 3.61, z, 0.24, 7.22, 0.091);
      block(g, strip, side * 9.73, 3.61, z + 0.15, 0.24, 7.22, 0.048);
    }
  }
  for (let i = 0; i < 3; i++) {
    const ring = new T.Mesh(new T.TorusGeometry(2.1 + i * 0.89, 0.051, 7, 88), i === 1 ? accent : strip);
    ring.position.set(0, 5.79 + i * 0.43, -1.65);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }
  const slots = [
    [0, -6.65, 0],
    [-5.36, -4.18, 0.52],
    [5.36, -4.18, -0.52],
    [-7.05, 1.37, 1.05],
    [7.05, 1.37, -1.05],
  ];
  slots.forEach(([x, z, a], i) => {
    const p = PROJECTS[i];
    const display = new T.Group();
    if (i > 2) display.scale.setScalar(0.85);
    display.userData = { exhibit: true, did: 'projects', project: i, title: p.name };
    display.position.set(x, 0, z);
    display.rotation.y = a;
    slab(display, graphite, 0, 0.14, 0, 3.88, 0.28, 1.04, 0.19);
    slab(display, i === 0 ? accent : ice, 0, 0.284, 0, 3.87, 0.04, 1.03, 0.19);
    block(display, graphite, 0, 0.76, 0, 2.48, 0.92, 0.37);
    block(display, enamel, 0, 2.26, 0, 3.86, 2.36, 0.21);
    block(display, graphite, 0, 2.26, 0.114, 3.8, 2.3, 0.055);
    sign(display, cover(p, i), 0, 2.26, 0.148, 3.65, 2.14);
    for (let k = -8; k <= 8; k++) block(display, oak, k * 0.136, 0.71, 0.21, 0.056, 0.76, 0.08);
    r.group.add(display);
  });
  return r;
}
