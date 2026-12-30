import * as T from 'three';
import { CONTACT, range } from './timeline.js';

// The letter at the end. It comes out of the display and lands in front of the computer.

// Each fold has the same UV coordinates as the whole envelope. This keeps
// the diagonal stripes continuous across the seams.
function paper(paint, width = 1024, height = 560) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  paint(ctx);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map, side: T.DoubleSide });
}

function stationery(ctx) {
  ctx.fillStyle = '#f8e6bd';
  ctx.fillRect(0, 0, 1024, 560);
  for (let i = -8; i < 18; i++) {
    ctx.fillStyle = i % 2 ? '#b94738' : '#305778';
    ctx.beginPath();
    const x = i * 70;
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 42, 0);
    ctx.lineTo(x + 422, 560);
    ctx.lineTo(x + 380, 560);
    ctx.fill();
  }
  const g = ctx.createLinearGradient(0, 0, 0, 560);
  g.addColorStop(0, '#fff1cd');
  g.addColorStop(1, '#dbc096');
  ctx.fillStyle = g;
  ctx.fillRect(22, 22, 980, 516);
  ctx.strokeStyle = '#be9a69';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, 960, 496);
}

function note(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, 560);
  g.addColorStop(0, '#fffcdf');
  g.addColorStop(0.52, '#fff4d3');
  g.addColorStop(1, '#c5a07b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 560);
  ctx.fillStyle = '#b6c2b5';
  for (let y = 176; y < 560; y += 60) ctx.fillRect(0, y, 1024, 3);
  ctx.fillStyle = '#e9b9a0';
  ctx.fillRect(72, 0, 3, 560);
  ctx.fillStyle = '#163e35';
  ctx.font = 'bold 106px monospace';
  ctx.fillText('Hello, Hamza!', 102, 141, 810);
  ctx.fillStyle = '#358e69';
  ctx.fillRect(922, 65, 49, 84);
}

function seal(ctx) {
  ctx.scale(256 / 560, 256 / 560);
  ctx.fillStyle = '#762615';
  ctx.fillRect(0, 0, 560, 560);
  for (const [r, color] of [
    [277, '#de6541'],
    [248, '#ac361c'],
    [216, '#f38353'],
    [204, '#be4027'],
  ]) {
    ctx.beginPath();
    ctx.arc(280, 270, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.font = 'bold 348px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#702715';
  ctx.fillText('H', 280, 405);
  ctx.fillStyle = '#ffda98';
  ctx.fillText('H', 280, 392);
}

// Built in steps, one sheet of paper in each.
export function* airmail() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(38, 1, 0.1, 200);
  const envelope = new T.Group();
  scene.add(envelope);
  function add(geometry, material, z) {
    const part = new T.Mesh(geometry, material);
    part.position.z = z;
    envelope.add(part);
    return part;
  }
  function fold(points, material, z) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    const geo = new T.ShapeGeometry(shape);
    const { uv, position } = geo.attributes;
    for (let i = 0; i < position.count; i++)
      uv.setXY(i, 0.5 + position.getX(i) / 4, 0.5 + position.getY(i) / 2.2);
    return add(geo, material, z);
  }
  const front = paper(stationery),
    sides = front.clone();
  yield;
  sides.color.set('#ded4c9');
  add(new T.BoxGeometry(4, 2.2, 0.06), new T.MeshBasicMaterial({ color: '#ae8158' }), -0.08);
  const flap = fold(
    [
      [-2, 1.1],
      [0, -0.38],
      [2, 1.1],
    ],
    sides,
    0.11
  );
  flap.geometry.translate(0, -1.1, 0);
  flap.position.y = 1.1;
  const letter = add(new T.PlaneGeometry(3.64, 2.04), paper(note), 0);
  yield;
  for (const side of [-2, 2])
    fold(
      [
        [side, 1.1],
        [0, -0.24],
        [side, -1.1],
      ],
      sides,
      0.05
    );
  fold(
    [
      [-2, -1.1],
      [0, 0.23],
      [2, -1.1],
    ],
    front,
    0.08
  );
  const stamp = add(new T.CircleGeometry(0.36, 48), paper(seal, 256, 256), 0.14);
  yield;
  const ray = new T.Raycaster();
  return {
    scene,
    camera,
    // `from` is the display it comes out of: its center and width, as parts of the frame.
    draw(renderer, aspect, s, time, x, y, from) {
      const way = range(s, CONTACT - 0.68, CONTACT - 0.24);
      envelope.visible = way > 0;
      if (!way) return;
      const portrait = aspect <= 1;
      const to = portrait
        ? { x: 0.5, y: 0.36, wide: Math.min(aspect * 0.5, 0.27) }
        : { x: 0.72, y: 0.64, wide: Math.min(aspect * 0.22, 0.34) };
      const between = (a, b) => a + (b - a) * way,
        swing = Math.sin(Math.PI * way);
      const wide = between(from.wide * aspect * 0.4, to.wide),
        cx = between(from.x, to.x),
        cy = between(from.y, to.y) - 0.05 * swing;
      camera.position.z = 2 / (Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * wide);
      camera.setViewOffset(aspect, 1, (0.5 - cx) * aspect, 0.5 - cy, aspect, 1);
      // It lies flat behind the glass, turns over on the way and hangs loosely in the air.
      envelope.scale.setScalar(range(way, 0, 0.12));
      envelope.rotation.set(
        (y * 0.09 - 0.14) * way - 0.5 * swing,
        (x * 0.16 + 0.2) * way - 0.9 * swing,
        (0.02 * Math.sin(time) - 0.06) * way + 0.25 * swing
      );
      envelope.position.y = 0.05 * Math.sin(time * 1.4) * way;
      const open = range(s, CONTACT - 0.4, CONTACT - 0.13);
      // Slide the seal onto the bottom fold before the flap swings past it.
      const release = range(s, CONTACT - 0.5, CONTACT - 0.4);
      stamp.position.y = -0.17 - 0.61 * release * (1 - range(open, 0.4, 1));
      flap.rotation.x = -Math.PI * open;
      flap.position.z = 0.11 - 0.15 * open;
      letter.position.y = 1.04 * range(s, CONTACT - 0.19, CONTACT - 0.01);
      renderer.clearDepth();
      renderer.render(scene, camera);
    },
    hit(x, y) {
      if (!envelope.visible) return false;
      ray.setFromCamera({ x, y }, camera);
      return ray.intersectObject(envelope, true).length > 0;
    },
  };
}
