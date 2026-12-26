import test from 'node:test';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import assert from 'node:assert/strict';
import * as T from 'three';
import { BUILDERS } from '../lib/city/buildings.js';
import { Walker } from '../lib/city/controls.js';
import { buildInterior } from '../lib/city/interiors.js';
import { buildWorld } from '../lib/city/world.js';
import { PLAN, START } from '../lib/city/plan.js';
import { DISTRICT_IDS } from '../content/districts.js';
import { PROJECTS } from '../content/projects.js';
import { batch } from '../lib/city/geometry.js';

// Exercise real meshes, doors and collisions without a GPU. Only canvas lettering is stubbed.
globalThis.document = {
  createElement: () => ({
    getContext: () =>
      new Proxy(
        {},
        { get: (_, key) => (String(key).includes('Gradient') ? () => ({ addColorStop() {} }) : () => {}) }
      ),
  }),
};
const mats = new Proxy({}, { get: () => new T.MeshLambertMaterial() });
const scene = new T.Scene();
const world = buildWorld(mats);
const tick = (walker, frames) => {
  for (let i = 0; i < frames; i++) walker.update(1 / 60, i / 60);
};

test('Walking follows the camera in every quadrant, including behind the plaza', () => {
  const w = new Walker(new T.PerspectiveCamera());
  for (const angle of [0, 0.73, Math.PI / 2, Math.PI, -2.7]) {
    w.spawn(scene, 0, 0, 0, []);
    w.look(-angle / 0.005, 16);
    w.keys.add('KeyW');
    tick(w, 60);
    const forward = w.camera.getWorldDirection(new T.Vector3()).setY(0).normalize();
    assert.ok(w.position.clone().normalize().dot(forward) > 0.999);
    assert.ok(w.position.length() > 1.85 && w.position.length() < 2.16);
  }
});

test('Jump lands, and reset clears held movement', () => {
  const w = new Walker(new T.PerspectiveCamera());
  w.spawn(scene, 0, 0, 0, []);
  w.leap();
  tick(w, 10);
  assert.ok(w.jump > 0);
  w.keys.add('KeyW');
  w.resetInput();
  tick(w, 60);
  assert.equal(w.jump, 0);
  assert.equal(w.position.z, 0);
});

test('Every room starts with a clear camera and an accessible door', () => {
  const w = new Walker(new T.PerspectiveCamera());
  assert.deepEqual(Object.keys(PLAN).sort(), [...DISTRICT_IDS].sort());
  for (const id of DISTRICT_IDS) {
    const room = buildInterior(mats, id);
    assert.ok(room.exhibits.length);
    if (id === 'projects') {
      assert.deepEqual(
        room.exhibits.map((e) => e.userData.title),
        PROJECTS.map((p) => p.name)
      );
    }
    w.spawn(room.scene, room.spawn.x, room.spawn.z, 0, room.colliders, room.size);
    tick(w, 3);
    assert.equal(w.position.distanceTo(room.spawn), 0, id);
    assert.ok(w.actor.root.visible && w.camera.position.z < room.exitZ - 0.2, id);
    w.keys.add('KeyS');
    tick(w, 120);
    assert.ok(room.exitZ - w.position.z < 1.6 && w.position.z < room.exitZ, id);
  }
});

test('The starting path reaches the museum without passing through the entrance', () => {
  const w = new Walker(new T.PerspectiveCamera());
  const { x, z } = PLAN.projects;
  const door = BUILDERS.projects(mats).door.add(new T.Vector3(x, 0, z));
  w.spawn(scene, START.x, START.z, 0, world.colliders);
  w.keys.add('KeyW');
  tick(w, 540);
  assert.ok(w.position.distanceTo(door) < 2.35);
  assert.ok(w.position.z >= door.z - 0.5);
});

test('Combining pre-batched scenery preserves leaf colors', () => {
  const g = new T.Group();
  const tree = new T.Group();
  tree.add(new T.Mesh(new T.BoxGeometry(), new T.MeshLambertMaterial({ color: 0x006600 })));
  g.add(batch(tree));
  const rgb = batch(g).children[0].geometry.attributes.color;
  assert.equal(rgb.getX(0), 0);
  assert.ok(rgb.getY(0) > 0);
});

test('Each landmark has a clear exit point facing the plaza', () => {
  const w = new Walker(new T.PerspectiveCamera());
  for (const [id, lot] of Object.entries(PLAN)) {
    const yaw = (lot.turn * Math.PI) / 2;
    const door = BUILDERS[id](mats)
      .door.applyAxisAngle(new T.Vector3(0, 1, 0), yaw)
      .add(new T.Vector3(lot.x, 0, lot.z));
    const spawn = door.clone().add(new T.Vector3(0, 0, 2.65).applyAxisAngle(new T.Vector3(0, 1, 0), yaw));
    w.spawn(scene, spawn.x, spawn.z, yaw + Math.PI, world.colliders);
    tick(w, 1);
    assert.ok(w.position.distanceTo(spawn) < 0.01, id);
    w.keys.add('KeyS');
    tick(w, 60);
    assert.ok(w.position.distanceTo(door) < 2.35, id);
  }
});

test('Visitors can walk to the main museum screen from the aisle', () => {
  const room = buildInterior(mats, 'projects');
  const w = new Walker(new T.PerspectiveCamera());
  w.spawn(room.scene, room.spawn.x, room.spawn.z, 0, room.colliders, room.size);
  w.keys.add('KeyW');
  tick(w, 390);
  const distance = w.position.distanceTo(room.exhibits[0].position);
  assert.ok(distance > 0.5 && distance < 3.1);
});

test('Traffic keeps moving around the block and all actors retain finite coordinates', () => {
  world.update(0, 0);
  const cars = world.group.children.filter((o) => o.name === 'street-car');
  const start = cars.map((o) => o.position.clone());
  for (let i = 0; i < 30; i++) {
    world.update(i / 30, 1 / 30, new T.Vector3());
    world.group.traverse((o) => assert.ok(Number.isFinite(o.position.lengthSq())));
  }
  assert.equal(cars.length, 6);
  cars.forEach((o, i) => assert.ok(o.position.distanceTo(start[i]) > 3));
});

test('Local character rigs play independently and the jump returns the skinned feet to ground', async () => {
  const loader = new GLTFLoader();
  for (const name of ['man', 'woman-casual', 'man-in-suit']) {
    const data = readFileSync(new URL('../public/models/' + name + '.glb', import.meta.url));
    const asset = await loader.parseAsync(
      data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
      ''
    );
    const clips = asset.animations.map((clip) => clip.name);
    assert.ok(clips.includes('Idle') && clips.includes('Walk'));
    if (name !== 'man') continue;
    assert.ok(['Jump', 'RunningJump', 'Run'].every((key) => clips.includes(key)));
    const w = new Walker(new T.PerspectiveCamera(), asset);
    w.spawn(scene, 0, 0, 0, []);
    const body = w.actor.root.children[1];
    const bounds = () => {
      body.updateWorldMatrix(true, true);
      return new T.Box3().setFromObject(body, true);
    };
    assert.ok(Math.abs(bounds().min.y) < 0.04);
    const torso = body.getObjectByName('Torso');
    assert.notEqual(torso, asset.scene.getObjectByName('Torso'));
    w.leap();
    tick(w, 26);
    assert.ok(bounds().min.y > 0.5);
    tick(w, 42);
    assert.ok(Math.abs(bounds().min.y) < 0.04);
    w.keys.add('KeyW');
    w.keys.add('ShiftLeft');
    tick(w, 60);
    assert.ok(w.velocity.length() > 5.8);
    w.leap();
    tick(w, 30);
    assert.ok(w.runningJump && bounds().min.y > 0.55);
    tick(w, 35);
    assert.equal(w.jumpPhase, -1);
  }
});

test('Steering accelerates, banks into a turn and brakes without moving past the sea wall', () => {
  const w = new Walker(new T.PerspectiveCamera());
  w.spawn(scene, 31, -1, 0, []);
  w.stick.x = 0.48;
  tick(w, 1);
  assert.ok(w.velocity.x > 0 && w.velocity.x < 1);
  tick(w, 10);
  assert.ok(w.velocity.x > 1 && w.velocity.x < 1.1);
  w.stick.x = 1;
  tick(w, 42);
  assert.equal(w.position.x, 32);
  w.stick = { x: 0, y: -1 };
  tick(w, 60);
  assert.ok(w.velocity.z < -5.8 && Math.abs(w.actor.root.rotation.y) < 0.01);
  const start = w.position.z;
  w.stick.y = 0;
  tick(w, 29);
  assert.ok(w.position.z < start && w.position.z > start - 0.85);
  assert.equal(w.velocity.length(), 0);
});

test('The third-person zoom respects a wall behind the player', () => {
  const w = new Walker(new T.PerspectiveCamera());
  w.spawn(scene, 0, 0, 0, []);
  w.zoom(2);
  tick(w, 100);
  assert.ok(w.camera.position.z > 6.45);
  w.colliders = [new T.Box2(new T.Vector2(-2, 2), new T.Vector2(2, 4))];
  tick(w, 1);
  assert.ok(w.camera.position.z < 2 && w.camera.position.z > 1.5);
  w.colliders = [];
  tick(w, 1);
  assert.ok(w.camera.position.z < 3);
});
