// Metres, north is -Z. All landmarks face their local +Z.
export const PLAN = {
  projects: { x: 0, z: -21, turn: 0, w: 20, d: 10 },
  education: { x: -21, z: -10, turn: 1, w: 12, d: 8 },
  about: { x: -21, z: 10, turn: 1, w: 9, d: 8 },
  skills: { x: 0, z: 21, turn: 2, w: 9, d: 9 },
  freelance: { x: 21, z: 11, turn: -1, w: 12, d: 8 },
  contact: { x: 23, z: -10, turn: -1, w: 7, d: 6 },
};
export const LIMIT = 50;
export const START = { x: 0, z: 4 };
export const STREETS = [-29, 29];

export function rect({ x, z, turn, w, d }) {
  const rotated = Math.abs(turn) === 1;
  return { x, z, width: rotated ? d : w, depth: rotated ? w : d };
}

export const QUAY = 32;
