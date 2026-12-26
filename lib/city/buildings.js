import * as T from 'three';
import { museum } from './museum.js';
import { PLAN } from './plan.js';
import { mesh } from './util.js';
import { block, column, ball, sign } from './geometry.js';
import {
  slab,
  lobby,
  lettering,
  graphite,
  oak,
  steel,
  enamel,
  accent,
  ice,
  strip,
  poster,
} from './architecture.js';

function landmark(id, assemble) {
  return (M) => {
    const group = new T.Group();
    const { w, d } = PLAN[id];
    lobby(group, M, w, d);
    const height = assemble(group, M, w, d);
    return { group, door: new T.Vector3(0, 0, d / 2 + 0.94), height };
  };
}

// A duplex studio above a street-facing portrait gallery.
const studio = landmark('about', (g, M, w, d) => {
  slab(g, graphite, 0, 4.12, 0.2, w + 0.84, 0.52, d + 1.4);
  slab(g, strip, 0, 3.89, 0.2, w + 0.91, 0.047, d + 1.44);
  slab(g, M.glass, 0, 6, 0, w - 1, 3.6, d - 0.45);
  for (let i = 0; i < 22; i++) {
    const x = -4.18 + i * 0.222;
    block(g, oak, x, 6, d / 2 + 0.57, 0.105, 3.84, 0.5).rotation.y = 0.4;
  }
  block(g, enamel, -w / 2 + 0.06, 6.19, 0, 0.43, 3.88, d + 1.65);
  block(g, enamel, 0, 8.13, 0, w + 0.38, 0.43, d + 1.65);
  block(g, graphite, 2.08, 5.27, 4, 3.78, 2.1, 0.19);
  lettering(g, 'STUDIO', 2.08, 5.27, 4.11, 5.5, 0.95);
  for (let i = 0; i < 3; i++) block(g, steel, 2 + i * 0.78, 6.85, 3.91, 0.07, 2, 0.14);
  sign(g, poster(2), -2.87, 1.91, d / 2 + 0.22, 1.68, 3.12);
  return 8.5;
});

const campus = landmark('education', (g, M, w, d) => {
  for (let i = 0; i < 4; i++) {
    const shift = i % 2 ? 0.78 : -0.78;
    const y = 4.1 + i * 3.03;
    slab(g, enamel, shift, y, 0.2, w + 1.4, 0.44, d + 1.4, 1.1);
    slab(g, M.glass, shift, y + 1.6, 0, w - 0.11, 2.82, d, 0.85);
    for (let j = 0; j < 24; j++) {
      const x = shift - 5.26 + j * 0.46;
      block(g, j % 5 ? steel : enamel, x, y + 1.6, d / 2 + 0.08, 0.068, 2.87, 0.41).rotation.y = -0.38;
    }
    slab(g, strip, shift, y - 0.221, 0.2, w + 1.27, 0.058, d + 1.31, 1.13);
  }
  slab(g, enamel, 0.78, 16.23, 0, w + 1.18, 0.4, d + 1.6, 1.1);
  block(g, graphite, -3.98, 7.41, d / 2 + 0.91, 2.22, 14.8, 0.53);
  sign(g, poster(1), -3.98, 9.42, d / 2 + 1.2, 2.1, 4.2);
  block(g, graphite, 0.48, 4.72, 4.8, 6.42, 1.14, 0.37);
  lettering(g, 'C A M P U S', 0.48, 4.72, 5, 8.1, 0.89);
  return 16.5;
});

const techLab = landmark('skills', (g, M, w, d) => {
  for (let i = 0; i < 6; i++) {
    const deck = new T.Group();
    deck.rotation.y = i * 0.115;
    deck.position.y = 4 + i * 2.63;
    slab(deck, graphite, 0, 0, 0, 9.64, 0.47, 9.64, 2.1);
    slab(deck, ice, 0, 0.227, 0, 9.67, 0.063, 9.67, 2.1);
    slab(deck, M.glass, 0, 1.42, 0, 8.67, 2.37, 8.67, 2);
    for (let j = 0; j < 4; j++) {
      const bay = new T.Group();
      bay.rotation.y = (j * Math.PI) / 2;
      for (let k = -2; k <= 2; k++) block(bay, steel, k, 1.44, 4.36, 0.08, 2.28, 0.125);
      deck.add(bay);
    }
    g.add(deck);
  }
  slab(g, graphite, 0, 19.9, 0, 8.7, 0.45, 8.7, 2.07);
  const ring = mesh(new T.TorusGeometry(2.13, 0.062, 8, 56), ice, 0, 22.32, 0);
  ring.rotation.z = 0.67;
  ring.rotation.y = 0.76;
  g.add(ring);
  ball(g, accent, 0, 22.3, 0, 0.69);
  block(g, graphite, 0, 4.75, 5.08, 5.3, 1.22, 0.16);
  lettering(g, 'TECH LAB', 0, 4.75, 5.18, 8.1, 0.88);
  return 24.5;
});

const office = landmark('freelance', (g, M, w, d) => {
  slab(g, graphite, 0, 12.26, 0, w, 16.55, d);
  for (let side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const y = 5.68 + i * 3.31;
      block(g, M.glass, 0, y, (side * d) / 2, w - 0.8, 2.82, 0.12);
      block(g, M.glass, (side * w) / 2, y, 0, 0.12, 2.82, d - 0.25);
      for (let j = 0; j < 4; j++) block(g, strip, 1.33 * side + j, y + 0.92, side * 4.11, 0.75, 0.049, 0.03);
    }
    for (let i = -5; i <= 5; i++) block(g, oak, i * 1.04, 12.24, side * 4.29, 0.136, 16.9, 0.6);
  }
  for (const x of [-5.84, 5.84]) block(g, enamel, x, 10.46, 0.12, 0.55, 20.91, 9);
  slab(g, enamel, 0, 20.83, 0, w + 0.5, 0.41, 9.54);
  slab(g, enamel, 0, 4.12, 0.5, w + 0.54, 0.45, 10.4);
  block(g, graphite, 0, 4.49, 5.48, 7.44, 1.45, 0.54);
  lettering(g, 'WORKSPACE', 0, 4.49, 5.77, 9.17, 0.94);
  return 21;
});

// A cantilevered public lookout at the end of the harbour.
const lookout = landmark('contact', (g, M, w, d) => {
  for (let i = 0; i < 9; i++) {
    column(g, M.glass, 0, 4.81 + i * 2, 0, 2.66, 2.66, 1.8, 36);
    column(g, enamel, 0, 3.88 + i * 2, 0, 2.73, 2.73, 0.21, 36);
  }
  for (let s of [-1, 1]) {
    block(g, enamel, 2.66 * s, 11, 0, 0.74, 22, 2.15).rotation.z = 0.034 * s;
    block(g, ice, 2.66 * s, 11, 1.09, 0.112, 22, 0.065).rotation.z = 0.034 * s;
  }
  column(g, enamel, 0, 21.74, 0, 4.22, 2.68, 1.16, 48);
  column(g, M.glass, 0, 23.24, 0, 4.39, 4.13, 2.11, 48);
  for (let i = 0; i < 36; i++)
    column(
      g,
      steel,
      4.32 * Math.sin((i * Math.PI) / 18),
      23.26,
      4.32 * Math.cos((i * Math.PI) / 18),
      0.066,
      0.05,
      2.22,
      6
    );
  column(g, accent, 0, 24.42, 0, 4.58, 4.58, 0.24, 48);
  column(g, graphite, 0, 24.74, 0, 4.22, 4.58, 0.49, 48);
  column(g, steel, 0, 28, 0, 0.045, 0.19, 6);
  ball(g, accent, 0, 31, 0, 0.165);
  slab(g, enamel, 0, 4.08, 0.06, 7.96, 0.39, 6.74);
  block(g, graphite, 0, 4.13, 3.49, 5.16, 1.03, 0.26);
  lettering(g, 'LOOKOUT', 0, 4.12, 3.64, 7.52, 0.85);
  return 29;
});

export const BUILDERS = {
  about: studio,
  projects: museum,
  skills: techLab,
  education: campus,
  freelance: office,
  contact: lookout,
};
