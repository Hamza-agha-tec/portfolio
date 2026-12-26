import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mesh, boxGeo } from './util.js';
import { batch, block, paint } from './geometry.js';

// The local CC0 rigs are prepared only for a 3D visit. Each pedestrian has its own skeleton.
export async function loadActors() {
  const loader = new GLTFLoader();
  return Promise.all(
    ['man', 'woman-casual', 'man-in-suit'].map((name) => loader.loadAsync('/models/' + name + '.glb'))
  );
}

export function shadow(width, depth) {
  const obj = new T.Mesh(
    new T.CircleGeometry(1, 28),
    new T.MeshBasicMaterial({
      color: 0x0e1821,
      transparent: true,
      opacity: 0.27,
      depthWrite: false,
    })
  );
  obj.rotation.x = -Math.PI / 2;
  obj.scale.set(width, depth, 1);
  obj.position.y = 0.042;
  return obj;
}

function daypack(model) {
  const pack = new T.Group();
  const nylon = paint(0x141c28),
    webbing = paint(0x364351),
    trim = paint(0xeff2f4),
    orange = paint(0xff5931);
  pack.add(mesh(boxGeo(0.338, 0.468, 0.164, 0.067), nylon, 0, 0, 0));
  pack.add(mesh(boxGeo(0.29, 0.24, 0.072, 0.039), webbing, 0, -0.077, -0.077));
  for (const s of [-1, 1]) {
    block(pack, nylon, s * 0.121, 0.137, 0.057, 0.047, 0.26, 0.105).rotation.x = 0.38;
    block(pack, nylon, s * 0.089, -0.085, -0.116, 0.03, 0.226, 0.011);
    block(pack, webbing, s * 0.052, 0.24, 0.004, 0.02, 0.057, 0.026);
  }
  block(pack, webbing, 0, 0.267, 0.004, 0.115, 0.017, 0.026);
  block(pack, trim, -0.014, 0.107, -0.085, 0.021, 0.073, 0.006).rotation.z = -0.41;
  block(pack, trim, 0.018, 0.107, -0.085, 0.021, 0.073, 0.006).rotation.z = -0.41;
  block(pack, orange, 0.089, -0.16, -0.126, 0.031, 0.037, 0.011);
  batch(pack);
  // Attach in the model's bind pose so both shoulders and the pack follow the torso twist.
  model.updateMatrixWorld(true);
  pack.position.set(0, 1.276, -0.238);
  model.getObjectByName('Torso').attach(pack);
}

export function character(asset, color, player = false) {
  const root = new T.Group();
  const contact = shadow(0.34, 0.24);
  root.add(contact);
  // Physics and collision tests can construct the controller without a rendering context.
  if (!asset) return { root, animate() {}, reset() {} };
  const model = clone(asset.scene);
  model.scale.setScalar(0.388);
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    const m = (obj.material = obj.material.clone());
    const palette = player
      ? {
          Shirt: 0xff531f,
          Shirt2: 0x222933,
          Hair: 0x19191c,
          Hair2: 0x31262a,
          Skin: 0xc98960,
          Pants: 0x253144,
          Shoes: 0xf1f2ed,
          Socks: 0x111621,
        }
      : { Shirt: color, Pants: 0x263648 };
    if (m.name in palette) m.color.setHex(palette[m.name]);
    m.metalness = 0;
    m.roughness = 0.77;
    obj.receiveShadow = true;
    obj.castShadow = player;
    obj.frustumCulled = false;
  });
  if (player) daypack(model);
  model.rotation.y = Math.PI;
  const pivot = new T.Group();
  pivot.add(model);
  root.add(pivot);
  const mixer = new T.AnimationMixer(model);
  const clips = {};
  for (const clip of asset.animations) {
    const action = mixer.clipAction(clip).play();
    action.paused = true;
    clips[clip.name] = action;
  }
  let phase = 0,
    stride = 0,
    run = 0,
    lean = 0;
  const damp = T.MathUtils.damp;
  function reset() {
    stride = run = lean = phase = 0;
    pivot.position.y = 0;
    pivot.rotation.z = 0;
    contact.material.opacity = 0.27;
    for (const [name, action] of Object.entries(clips)) action.weight = name === 'Idle' ? 1 : 0;
    mixer.update(0);
  }
  reset();

  function animate(dt, speed, time, { jumpPhase = -1, height = 0, runningJump = false, turn = 0 } = {}) {
    // Match the contact frames in the two clips, keeping cadence continuous when Shift changes.
    const moving = T.MathUtils.smoothstep(speed, 0, 1.1);
    stride = damp(stride, moving, 16, dt);
    run = damp(run, clips.Run ? T.MathUtils.smoothstep(speed, 2.2, 4.6) : 0, 11, dt);
    phase = (phase + (dt * speed) / T.MathUtils.lerp(1.8, 3.87, run)) % 1;
    const air = jumpPhase < 0 ? 0 : Math.min(1, jumpPhase * 10, (1 - jumpPhase) * 6);
    const ground = 1 - air;
    function sample(name, weight, progress) {
      const action = clips[name];
      if (!action) return;
      action.weight = weight;
      action.time = progress * action.getClip().duration;
    }
    sample('Idle', ground * (1 - stride), (time / 4.1667) % 1);
    sample('Walk', ground * stride * (1 - run), phase);
    sample('Run', ground * stride * run, (phase + 0.285) % 1);
    // The jump clips already include hip lift. Map their takeoff and landing to the physics clock.
    const t = Math.max(jumpPhase, 0);
    const launch = runningJump ? 0.235 : 0.285,
      land = runningJump ? 0.8 : 0.68;
    const pose =
      t < 0.13
        ? (launch * t) / 0.13
        : t > 0.82
          ? land + ((1 - land) * (t - 0.82)) / 0.18
          : launch + ((land - launch) * (t - 0.13)) / 0.69;
    sample('Jump', runningJump ? 0 : air, pose);
    sample('RunningJump', runningJump ? air : 0, pose);
    pivot.position.y = height * (runningJump ? 0.64 : 0.45);
    lean = damp(lean, T.MathUtils.clamp(turn, -1, 1) * Math.min(speed / 4, 1), 8, dt);
    pivot.rotation.z = lean * 0.14;
    contact.material.opacity = 0.27 - height * 0.14;
    mixer.update(0);
  }
  return { root, animate, reset };
}
