import * as T from 'three';
import { GLASS, KEYBOARD, SWITCH } from './computer.js';
import { DISK } from './desk.js';

// Finds what a visitor points at on the desk. The shapes are simple boxes, so this
// does not need the models.

const KEYS = 0.184, // The height of the keys above the middle of the keyboard
  ROW = 0.134;
const from = new T.Vector3(),
  to = new T.Vector3(),
  a = new T.Vector3(),
  b = new T.Vector3(),
  back = new T.Matrix4();

// How far along the ray a box begins, or Infinity. The box lies around the origin.
function hit(origin, way, half) {
  let near = 0,
    far = Infinity;
  for (const axis of ['x', 'y', 'z']) {
    if (Math.abs(way[axis]) < 1e-6) {
      if (Math.abs(origin[axis]) > half[axis]) return Infinity;
      continue;
    }
    const one = (-half[axis] - origin[axis]) / way[axis],
      two = (half[axis] - origin[axis]) / way[axis];
    near = Math.max(near, Math.min(one, two));
    far = Math.min(far, Math.max(one, two));
  }
  return near <= far ? near : Infinity;
}

const slab = new T.Vector3(DISK.wide / 2, DISK.thick / 2, DISK.deep / 2),
  knob = new T.Vector3(SWITCH.width / 2, SWITCH.height / 2, 0.03),
  tube = new T.Vector3(GLASS.width / 2 + 0.3, GLASS.height / 2 + 0.3, 0.1),
  board = new T.Matrix4().makeRotationX(KEYBOARD.tilt).setPosition(0, KEYBOARD.y, KEYBOARD.z);

// `x` and `y` go from -1 to 1 across the picture. `reach` is how far beside a part still
// counts, as a share of half the height: a finger is less exact than a mouse. Returns
// the name of a disk, 'power', the number of a key or null.
export function touched(camera, x, y, reach, disks, keys) {
  from.setFromMatrixPosition(camera.matrixWorld);
  to.set(x, y, 0.5).unproject(camera).sub(from).normalize();
  const slack = reach * Math.tan((camera.fov * Math.PI) / 360);
  const half = new T.Vector3();
  const box = (matrix, size, margin) => {
    back.copy(matrix).invert();
    a.copy(from).applyMatrix4(back);
    b.copy(to).transformDirection(back);
    return hit(a, b, half.copy(size).addScalar(margin));
  };
  const place = new T.Matrix4();
  // Nothing behind the monitor counts.
  const wall = box(place.makeTranslation(0, GLASS.y, 0), tube, 0);
  // First what lies exactly below the pointer, and then what is close to it.
  for (const loose of [false, true]) {
    let best = null,
      least = wall + 0.2;
    const offer = (part, matrix, size) => {
      const distance = from.distanceTo(a.setFromMatrixPosition(matrix)),
        far = box(matrix, size, loose ? slack * distance : 0);
      if (far < least) {
        least = far;
        best = part;
      }
    };
    for (const { name, mesh, away } of disks) if (!away) offer(name, mesh.matrixWorld, slab);
    offer('power', place.makeTranslation(SWITCH.x, SWITCH.y, SWITCH.z), knob);
    if (best) return best;
    if (loose) break;
    back.copy(board).invert();
    a.copy(from).applyMatrix4(back);
    b.copy(to).transformDirection(back);
    const far = (KEYS - a.y) / b.y;
    if (!(far > 0)) continue;
    const across = a.x + b.x * far,
      along = a.z + b.z * far;
    const key = keys.findIndex((k) => Math.abs(across - k.x) < k.w / 2 && Math.abs(along - k.z) < ROW / 2);
    if (key >= 0) return key;
  }
  return null;
}
