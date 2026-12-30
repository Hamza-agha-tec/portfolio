import * as T from 'three';
import { button, computer, GLASS, KEY, KEYBOARD, keyboard, SWITCH } from './computer.js';
import { DISK, disk, flight, rests, surroundings } from './desk.js';
import { motes, vapor } from './haze.js';
import { play } from './play.js';
import { rng } from './random.js';
import { screen } from './screen.js';
import { breaking, shards } from './shards.js';
import { solid } from './solid.js';
import { grain, PRESS, SUN, surfaces } from './surfaces.js';
import { curve, INSIDE, LEAVE, narrow, range } from './timeline.js';
import { touched } from './touch.js';

// The opening: a computer from around 1990 on a wooden desk, in the last light
// of the day. Its display is the way into the rest of the journey.

const SHADOWS = 1536;

// The camera starts in front of the computer and glides low past the plant. Then
// it swings to the other side, where the dark shelves leave room for the text,
// comes to face the display and dives through it. A phone keeps to the middle and stays
// further away.
const ABOUT = 5.1,
  FRONT = 6.34;
const PUSH = [
    [6.1, 0.78],
    [6.4, 0.34],
    [6.6, 0.1],
    [INSIDE, 0],
  ],
  RUSH = -0.55; // The camera is still moving when it meets the glass
const path = {
  x: curve([
    [0.15, 0],
    [2.1, -0.95],
    [ABOUT - 0.3, 1.5],
    [5.7, 1.5],
    [FRONT, 0],
  ]),
  y: curve([
    [0.15, 2.3],
    [2.1, 1.2],
    [ABOUT - 0.3, 1.9],
    [5.7, 1.9],
    [FRONT, GLASS.y],
  ]),
  z: curve([[0.15, 1], [2.1, 0.72], [ABOUT - 0.3, 0.96], [5.7, 0.95], ...PUSH], 0, RUSH),
  aimX: curve([
    [0.15, 0],
    [2.1, -0.5],
    [ABOUT - 0.3, 1.3],
    [5.7, 1.3],
    [FRONT, 0],
  ]),
  aimY: curve([
    [0.15, 1.02],
    [2.1, 0.86],
    [ABOUT - 0.3, 1.3],
    [5.7, 1.3],
    [FRONT, GLASS.y],
  ]),
};
const tall = {
  y: curve([
    [0.15, 2.9],
    [2.3, 1.7],
    [ABOUT - 0.3, 2.2],
    [5.7, 2.2],
    [FRONT, GLASS.y],
  ]),
  z: curve([[0.15, 1], [2.3, 0.8], [ABOUT - 0.3, 0.94], [5.7, 0.93], ...PUSH], 0, RUSH),
  aimY: curve([
    [0.15, 1.02],
    [2.3, 0.75],
    [ABOUT - 0.3, 0.1],
    [5.7, 0.1],
    [FRONT, GLASS.y],
  ]),
};
const CLOSE = 0.42; // Where the camera ends, just in front of the glass
const FOV = 29;
// The view widens on the way, until it matches the one behind the glass.
const widen = curve([
  [5.9, 0],
  [INSIDE, 1],
]);

// The way out is the way in, backwards. It passes the computer on the other side and
// comes to rest as far away as before.
export const back = (s) => (s > LEAVE ? Math.max(ABOUT, INSIDE + LEAVE - s) : s);

// How far the camera follows the mouse around what it looks at.
const TURN = 0.075,
  RISE = 0.3;

export function deskCamera(scroll, aspect, x = 0, y = 0) {
  const s = back(scroll),
    phone = narrow(aspect),
    // The text stands beside the computer on a wide screen, and below it on others.
    side = aspect > 1 ? (scroll > LEAVE ? -1 : 1) : 0,
    mix = (key) => T.MathUtils.lerp(path[key](s), (tall[key] || path[key])(s), phone);
  // Far enough to see the whole keyboard, which is closer than the monitor, and the disks
  // beside it or in front of it.
  const slope = Math.tan((FOV * Math.PI) / 360) * aspect,
    front = KEYBOARD.z + 0.44;
  const far = Math.max(
    6.95,
    front + (KEYBOARD.width / 2 + 0.07) / slope,
    Math.min(8.35, 1.55 + 2.25 / slope)
  );
  const follow = 1 - range(s, 5.6, 6.4),
    turn = TURN * x * follow,
    targetX = path.aimX(s) * side,
    aside = path.x(s) * side - targetX,
    away = T.MathUtils.lerp(CLOSE, far, mix('z'));
  return {
    x: targetX + aside * Math.cos(turn) + away * Math.sin(turn),
    y: mix('y') - RISE * y * follow,
    z: away * Math.cos(turn) - aside * Math.sin(turn),
    targetX,
    targetY: mix('aimY'),
    fov: T.MathUtils.lerp(FOV, T.MathUtils.lerp(53, 65, phone), widen(s)),
  };
}

// What is written on the keys. Every letter is a small sheet which moves with its key.
function legends(keys, down) {
  const wide = 2.6,
    deep = 0.711,
    c = document.createElement('canvas');
  c.width = 1536;
  c.height = 420;
  const pen = c.getContext('2d');
  pen.font = 'bold 27px monospace';
  pen.textAlign = 'center';
  pen.fillStyle = '#2f1c0b';
  const position = [],
    uv = [],
    slot = [],
    index = [];
  keys.forEach(({ x, z, label }, i) => {
    if (label === ' ') return;
    pen.fillText(label, 768 + (x * c.width) / wide, 218 + ((z - 0.007) * c.height) / deep);
    const first = position.length / 3;
    for (const [a, b] of [
      [-0.06, -0.06],
      [0.06, -0.06],
      [-0.06, 0.05],
      [0.06, 0.05],
    ]) {
      position.push(x + a, KEY.bottom + KEY.high + 0.0025, z + b);
      uv.push(0.5 + (x + a) / wide, 0.5 - (z + b) / deep);
      slot.push(i + 1);
    }
    index.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('slot', new T.Float32BufferAttribute(slot, 1));
  geometry.setIndex(index);
  const map = new T.CanvasTexture(c);
  map.anisotropy = 4;
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      defines: { KEYS: down.length },
      transparent: true,
      depthWrite: false,
      uniforms: { map: { value: map }, down: { value: down } },
      vertexShader: `
        varying vec2 at;
        ${PRESS}
        void main(){
          at=uv;
          gl_Position=projectionMatrix*viewMatrix*vec4((modelMatrix*vec4(position,1.)).xyz+press(),1.);
        }`,
      fragmentShader: `
        varying vec2 at;
        uniform sampler2D map;
        void main(){gl_FragColor=vec4(.184,.11,.043,texture2D(map,at).a*.8);}`,
    })
  );
  mesh.position.set(0, KEYBOARD.y, KEYBOARD.z);
  mesh.rotation.x = KEYBOARD.tilt;
  return mesh;
}

// The light is stationary, and so is almost everything on the desk. Its depth is drawn
// once and kept. Only a disk on its way needs a new copy, which takes one draw call.
function shadows(fixed, moving) {
  const light = new T.OrthographicCamera(-4.1, 4.1, 3, -3, 0.1, 20);
  light.position
    .copy(SUN)
    .multiplyScalar(8)
    .add(new T.Vector3(-0.4, 1, 0));
  light.lookAt(-0.4, 1, 0);
  light.updateMatrixWorld();
  const target = () => {
    const depth = new T.DepthTexture(SHADOWS, SHADOWS);
    depth.compareFunction = T.LessEqualCompare;
    depth.minFilter = depth.magFilter = T.LinearFilter;
    // Only the depth counts. The picture next to it is as small as it can be.
    return new T.WebGLRenderTarget(SHADOWS, SHADOWS, { depthTexture: depth, format: T.RedFormat });
  };
  const kept = target(),
    used = target(),
    cast = new T.ShaderMaterial({
      side: T.DoubleSide,
      // The window and its slats are part of the light itself.
      vertexShader: `
        varying float x;
        void main(){vec4 p=modelMatrix*vec4(position,1.);x=p.x;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: 'varying float x;void main(){if(x<-2.94)discard;gl_FragColor=vec4(1.);}',
    });
  const scenes = [fixed, moving].map((parts) => {
    const scene = new T.Scene();
    for (const { geometry } of parts) scene.add(new T.Mesh(geometry, cast));
    return scene;
  });
  scenes[0].userData.target = kept;
  return {
    scene: scenes[0],
    depth: used.depthTexture,
    matrix: new T.Matrix4().multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse),
    // Everything which never moves, before the first call of `draw`.
    *prepare(renderer) {
      for (const one of [used, kept]) {
        renderer.setRenderTarget(one);
        renderer.clear();
        renderer.setRenderTarget(null);
        yield;
      }
      for (const part of scenes[0].children) {
        for (const other of scenes[0].children) other.visible = other === part;
        renderer.setRenderTarget(kept);
        renderer.render(scenes[0], light);
        renderer.setRenderTarget(null);
        yield;
      }
    },
    draw(renderer) {
      moving.forEach((mesh, i) => {
        const copy = scenes[1].children[i];
        copy.position.copy(mesh.position);
        copy.rotation.copy(mesh.rotation);
      });
      const gl = renderer.getContext(),
        buffer = (one) => renderer.properties.get(one).__webglFramebuffer;
      renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, buffer(kept));
      renderer.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, buffer(used));
      gl.blitFramebuffer(0, 0, SHADOWS, SHADOWS, 0, 0, SHADOWS, SHADOWS, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      renderer.setRenderTarget(used);
      renderer.render(scenes[1], light);
      renderer.setRenderTarget(null);
    },
    dispose() {
      for (const one of [kept, used]) {
        one.depthTexture.dispose();
        one.dispose();
      }
      cast.dispose();
    },
  };
}

// Where the disks lie on a screen of this shape. All of them are in the first picture.
export function layout(aspect) {
  const from = deskCamera(0, aspect),
    angle = (from.fov * Math.PI) / 360,
    down = Math.atan2(from.y - from.targetY, from.z) + angle;
  return rests((z) => (from.z - z) * Math.tan(angle) * aspect, from.z - from.y / Math.tan(down));
}

// The disks, and the color of the stripe on their label. Their names are those of the
// dialogs which they open.
const DISKS = [
  ['projects', 0xb5521b],
  ['skills', 0x4d6b2c],
];

// It is built in small steps, so the page answers while it loads. The GPU needs longest for
// the shaders of the display and the desk, so `early` is given a part with each of them
// before the models are built.
export function* retro(early) {
  const rand = rng(206),
    scene = new T.Scene(),
    overlay = new T.Scene();
  const model = (fine, build) => {
    const s = solid(fine);
    build(s);
    return s.geometry();
  };
  const display = screen(),
    { face } = display;
  early?.(display.mesh);
  yield;
  early?.(face);
  yield;
  // From front to back, so hidden surfaces cost little.
  const caps = solid(30),
    rest = solid(30);
  const keys = yield* keyboard(rest, caps);
  yield;
  const names = DISKS.map(([name]) => name),
    state = play(keys, names),
    material = surfaces(state.down, names.length),
    { uniforms } = material;
  early?.(new T.Mesh(undefined, material));
  yield;
  computer(rest);
  yield;
  yield* surroundings(rest, rand);
  yield;
  const fixed = rest.geometry();
  yield;
  const cap = caps.geometry(),
    slot = new Float32Array(caps.count);
  keys.forEach(({ first, last }, i) => slot.fill(i + 1, first, last));
  cap.setAttribute('slot', new T.BufferAttribute(slot, 1));

  yield;
  const still = [new T.Mesh(fixed), new T.Mesh(cap)],
    knob = new T.Mesh(model(30, button)),
    disks = DISKS.map(([name, stripe]) => new T.Mesh(model(30, (s) => disk(s, name, stripe))));
  yield;
  const pattern = yield* grain();
  yield;
  const shade = shadows(still, disks);
  uniforms.depth.value = shade.depth;
  uniforms.sun.value = shade.matrix;
  uniforms.grain.value = pattern;
  for (const mesh of [...still, knob, ...disks]) mesh.material = material;
  for (const mesh of disks) mesh.rotation.order = 'YXZ';
  knob.position.set(SWITCH.x, SWITCH.y, SWITCH.z);
  yield;
  const letters = legends(keys, state.down);
  yield;
  const dust = motes(rand),
    steam = vapor(pattern);
  scene.add(still[1], ...disks, knob, still[0], letters, display.mesh, steam, dust);
  yield;
  const pieces = shards();
  overlay.add(face, pieces);

  let lying = [],
    shape = 0,
    view = null;
  // Puts the disks where they are now. Returns whether their shadows need a new picture.
  function arrange(aspect) {
    if (shape === aspect && !state.moving) return false;
    if (shape !== aspect) {
      lying = layout(aspect);
      shape = aspect;
    }
    disks.forEach((mesh, i) => {
      const at = flight(lying[i], state.go[i], state.lift[i]);
      mesh.position.set(at.x, at.y, at.z);
      mesh.rotation.set(at.rx, at.ry, at.rz);
      uniforms.laid.value[i].set(at.x, at.z, Math.cos(at.ry), Math.sin(at.ry));
      uniforms.high.value[i] = Math.max(0, at.y - DISK.thick / 2);
    });
    return true;
  }
  const spot = new T.Vector3();
  return {
    scene,
    overlay,
    // What throws a shadow.
    casting: shade.scene,
    // What the visitor can do here.
    play: state,
    // Draws the shadows ahead of the first picture.
    *prepare(renderer, aspect) {
      yield* shade.prepare(renderer);
      if (arrange(aspect)) shade.draw(renderer);
    },
    // `time` counts from the first picture. A visitor who scrolls does not wait for
    // the computer to start, and one who prefers less motion finds it running.
    draw(renderer, camera, s, time, reduced, x = 0, y = 0) {
      const path = deskCamera(s, camera.aspect, x, y),
        late = s > LEAVE ? 1 : 0; // It got dark while the visitor was away
      camera.fov = path.fov;
      camera.position.set(path.x, path.y, path.z);
      camera.lookAt(path.targetX, path.targetY, 0);
      camera.updateProjectionMatrix();
      view = camera;
      const picture = state.step(time, s, reduced);
      if (arrange(camera.aspect)) shade.draw(renderer);
      knob.position.z = SWITCH.z + 0.036 - 0.034 * state.button;
      display.draw(picture, time);
      const { on, flash, high, lamp, disk: busy } = picture;
      uniforms.late.value = late;
      uniforms.lit.value.set(on * (0.25 + 0.75 * high) + 2.2 * flash * high, lamp, busy);
      dust.material.uniforms.clock.value = steam.material.uniforms.clock.value = time;
      display.late = late;
      dust.visible = steam.visible = !late;
      dust.material.uniforms.height.value = renderer.domElement.height / 2;
      renderer.render(scene, camera);
    },
    // Draws the display over the technology core, as far as it is still there.
    shatter(renderer, camera, s) {
      const loose = breaking(back(s));
      face.visible = loose < 1;
      face.material.uniforms.loose.value = pieces.material.uniforms.loose.value = loose;
      renderer.render(overlay, camera);
    },
    // What is at a place in the last picture: a disk, 'power', the number of a key or null.
    pick(x, y, reach) {
      if (!view) return null;
      const list = disks.map((mesh, i) => ({ name: names[i], mesh, away: state.go[i] > 0.7 }));
      return touched(view, x, y, reach, list, keys);
    },
    // Where a label for one of these parts belongs in the last picture.
    anchor(part) {
      if (part === 'power') spot.set(SWITCH.x, SWITCH.y + 0.09, SWITCH.z);
      else {
        const mesh = disks[names.indexOf(part)];
        spot.set(0, 0.05, -DISK.deep / 2).applyMatrix4(mesh.matrixWorld);
      }
      return spot.project(view);
    },
    // The display in the last picture: its center and its width, as parts of the frame.
    glass() {
      const [left, right] = [-1, 1].map((end) =>
        spot
          .set((end * GLASS.width) / 2, GLASS.y, GLASS.z)
          .project(view)
          .toArray()
      );
      return {
        x: (left[0] + right[0] + 2) / 4,
        y: (2 - left[1] - right[1]) / 4,
        wide: (right[0] - left[0]) / 2,
      };
    },
    dispose: shade.dispose,
  };
}
