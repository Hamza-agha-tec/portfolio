import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as T from 'three';
import { core } from '../lib/intro/core.js';
import { SKILLS } from '../content/skills.js';
import { SECTION_IDS } from '../content/sections.js';
import { batch } from '../lib/intro/geometry.js';
import { coasts, cities } from '../lib/intro/atlas.js';
import {
  pose,
  fitEmblem,
  climbCamera,
  spaceCamera,
  CHAPTERS,
  CONTACT,
  CORE,
  DIVE,
  EXIT,
  LEAVE,
  MOUTH,
  PLACES,
  SHAFT,
  ORBIT,
  DISPLAY,
  GATE,
  HOME,
  INSIDE,
  LENGTH,
  STOPS,
  SHOWS,
  chapter,
  coreCamera,
  hold,
  nextStop,
  still,
  WORK,
  worldCamera,
} from '../lib/intro/timeline.js';
import { mood } from '../lib/intro/mood.js';
import { air, CUES, cues } from '../lib/intro/score.js';
import { scatter } from '../lib/intro/swarm.js';
import { createEmblem } from '../lib/intro/emblem.js';
import { gallery } from '../lib/intro/gallery.js';
import { governor, STEPS } from '../lib/intro/quality.js';

test('The camera passes through the emblem after its parts separate', () => {
  let prev = pose(0);
  assert.equal(prev.title, 1);
  for (let i = 1; i <= 100; i++) {
    const state = pose((CHAPTERS.flight * i) / 100);
    assert.ok(state.distance <= prev.distance);
    assert.ok(state.split >= prev.split);
    if (state.distance < 1) assert.ok(state.split > 0.85);
    assert.equal(state.title * state.about, 0);
    prev = state;
  }
  assert.equal(prev.city, 1);
  assert.deepEqual(pose(-1), pose(0));
  assert.deepEqual(pose(LENGTH + 1), pose(LENGTH));
});

test('The assembly returns to exactly the same pose when scrolling backwards', () => {
  const logo = createEmblem();
  const snapshot = (t) => {
    logo.separate(t);
    logo.group.updateMatrixWorld(true);
    return logo.group.children.map((o) => o.matrixWorld.toArray());
  };
  const start = snapshot(0),
    mid = snapshot(0.46);
  assert.notDeepEqual(snapshot(1), mid);
  assert.deepEqual(snapshot(0.46), mid);
  assert.deepEqual(snapshot(0), start);
});

test('Reduced motion holds the camera steady, with enough space for a narrow phone', () => {
  for (const p of [0, 0.25, 0.55, 0.78, 1]) {
    assert.equal(pose(p, true).distance, 9);
    assert.equal(pose(p, true).roll, 0);
  }
  for (const aspect of [0.38, 0.48, 0.75, 1, 1.78, 2.2]) {
    const width = 2 * 8 * Math.tan((20 * Math.PI) / 180) * aspect;
    assert.ok(fitEmblem(aspect) * 3.6 < width);
  }
});

test('Every chapter and station is reachable in both directions, including reduced motion', () => {
  const names = [
    '',
    'about',
    'core',
    ...SKILLS.map(() => 'station'),
    'work',
    ...Array(5).fill('project'),
    ...Array(3).fill('path'),
    'contact',
  ];
  assert.equal(STOPS.length, names.length);
  STOPS.forEach((stop, i) => {
    assert.equal(chapter(pose(stop)), names[i]);
    assert.equal(still(stop), stop);
    assert.equal(nextStop(stop + 0.002, -1), STOPS[Math.max(0, i - 1)]);
    assert.equal(nextStop(stop - 0.002, 1), STOPS[Math.min(STOPS.length - 1, i + 1)]);
  });
  SKILLS.forEach((skill, i) => {
    const state = pose(hold(i), true);
    assert.equal(state.area, i);
    assert.equal(state.caption, 1);
    assert.equal(state.power[i], 1);
  });
  assert.equal(pose(SHOWS.at(-1)).exhibit, 1);
  assert.equal(pose(LENGTH).contact, 1);
  assert.equal(pose(LENGTH).exhibit, 0);
  for (const boundary of [3.2, 6.5, 8, 8.95, 13.7, 16.6, 28, 29.4, 31]) {
    const frame = still(boundary);
    assert.deepEqual(pose(boundary, true), pose(frame, true));
    assert.ok(nextStop(frame, 1) > frame || frame === LENGTH);
  }
});

test('The apartment doors open before entering and the lab camera matches the monitor', () => {
  for (const aspect of [0.46, 0.83, 1, 1.66, 2.14]) {
    const entry = worldCamera(4.35, aspect);
    assert.equal(pose(4.35).doors, 1);
    assert.ok(entry.z < HOME.z && Math.abs(entry.x) < 1);
    const gate = worldCamera(GATE.at, aspect);
    const origin = [0, HOME.floor, HOME.z];
    ['x', 'y', 'z'].forEach((axis, i) =>
      assert.ok(Math.abs(gate[axis] - origin[i] - HOME.scale * DISPLAY[axis]) < 1e-6)
    );
    const a = coreCamera(GATE.at - 0.00001, aspect),
      b = coreCamera(GATE.at + 0.00001, aspect);
    for (const prop of Object.keys(a)) assert.ok(Math.abs(a[prop] - b[prop]) < 0.001, prop);
    assert.equal(pose(INSIDE).portal, 1);
    const med = worldCamera(INSIDE, aspect);
    const height = 2 * (med.z - gate.z) * Math.tan((med.fov * Math.PI) / 360);
    assert.ok(height < DISPLAY.height * HOME.scale && height * aspect < DISPLAY.width * HOME.scale);
  }
});

test('All tool labels project onto their selectable station models on desktop and mobile', () => {
  // Canvas is only used to paint the station textures. Picking uses the real camera and 3D scene.
  const context = new Proxy(
    { createLinearGradient: () => ({ addColorStop() {} }) },
    { get: (o, k) => o[k] || (() => {}) }
  );
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  const build = core();
  let part;
  try {
    do {
      part = build.next();
    } while (!part.done);
  } finally {
    delete globalThis.document;
  }
  const lab = part.value;
  for (const aspect of [0.4, 0.46, 0.8, 1, 1.25, 1.36, 1.66, 2.14])
    for (const x of [-1, 0, 1]) {
      SKILLS.forEach(({ name, tools }, area) => {
        const path = coreCamera(hold(area), aspect, x);
        const camera = new T.PerspectiveCamera(path.fov, aspect, 0.4, 170);
        camera.position.set(path.x, path.y, path.z);
        camera.rotation.set(path.pitch, path.yaw, path.roll, 'YXZ');
        camera.updateMatrixWorld();
        lab.update(0, { ...pose(hold(area)), turn: path.yaw }, camera, new T.Vector2(960, 640));
        tools.forEach((tool, i) => {
          const point = lab.anchor(camera, area, i);
          assert.ok(
            Math.abs(point.x) < 1 && Math.abs(point.y) < 1,
            name + ' ' + tool.name + ' in viewport at ' + aspect + ', pointer ' + x
          );
          assert.equal(lab.pick(camera, area, point.x, point.y), i, name + ' ' + tool.name);
        });
      });
    }
});

test('The camera dives straight through the processor and never turns back', () => {
  for (const aspect of [0.46, 0.8, 1.33, 1.78, 2.14]) {
    // It leans back a little first, like someone about to jump.
    const start = DIVE + 0.22;
    let previous = coreCamera(start, aspect).z;
    assert.ok(previous - coreCamera(DIVE, aspect).z < 1.5);
    for (let s = start + 0.01; s <= EXIT + 0.001; s += 0.01) {
      const { x, y, z, pitch } = coreCamera(s, aspect);
      assert.ok(z < previous + 1e-6, 'The camera turns back at ' + s);
      previous = z;
      if (s < MOUTH) continue;
      // Inside the shaft it has to stay clear of the walls.
      assert.ok(Math.abs(x) < CORE / 2 && Math.abs(pitch) < 0.05, 'Off course at ' + s);
      assert.ok(Math.abs(y - coreCamera(EXIT, aspect).y) < 0.2);
    }
    assert.ok(previous < -SHAFT * 0.8, 'It reaches the far end');
  }
  assert.equal(pose(DIVE).launch, 0);
  assert.equal(pose(EXIT).launch, 1);
  // Without motion the flight is left out.
  for (let s = WORK; s < SHOWS[0]; s += 0.05) assert.ok([WORK, SHOWS[0]].includes(still(s)));
});

test('Light and sound change without a jump along the whole journey', () => {
  const flat = (s, aspect) => [...Object.values(mood(s, aspect)).flat(), ...Object.values(air(s, 3))];
  for (const aspect of [0.46, 1.78]) {
    let previous = flat(0, aspect);
    for (let s = 0; s <= LENGTH; s += 0.005) {
      const next = flat(s, aspect);
      assert.ok(next.every((value) => Number.isFinite(value) && value > -1e-9));
      // The subject moves while nothing is soft, so only the others are compared.
      next.forEach((value, i) => {
        if (i < 5 || i > 8) assert.ok(Math.abs(value - previous[i]) < 0.12, [s, i, value].join(' '));
      });
      previous = next;
    }
  }
});

test('Sounds follow the scroll in both directions and stay out of a jump', () => {
  assert.ok(CUES.every(({ at }, i) => at > 0 && at < CONTACT && (!i || at > CUES[i - 1].at)));
  const down = [],
    up = [];
  for (let i = 0; i < LENGTH * 40; i++) {
    down.push(...cues(i / 40, (i + 1) / 40));
    up.push(...cues((i + 1) / 40, i / 40));
  }
  assert.deepEqual(down, CUES);
  assert.deepEqual(up, CUES);
  assert.deepEqual(cues(0, 1.5), []);
  assert.deepEqual(cues(1.4, 1.5, -12), []);
  // There is no music or ambience: without movement nothing is heard.
  for (let s = 0; s <= LENGTH; s += 0.05) {
    const { rush, shaft } = air(s, 0);
    assert.equal(rush + shaft, 0);
  }
  for (const s of [0, 5, 10, WORK, SHOWS[0], LENGTH]) assert.equal(air(s, 3).shaft, 0);
  assert.ok(air(MOUTH, 3).shaft > 0.5 && air(MOUTH, -3).shaft > 0.5 && air(20, 6).rush > air(20, 1).rush);
});

test('Points of light cover a model evenly, also when it has repeated parts', () => {
  const root = new T.Group(),
    slab = new T.Mesh(new T.BoxGeometry(4, 0.001, 1)),
    posts = new T.InstancedMesh(new T.BoxGeometry(1, 0.001, 1), new T.MeshBasicMaterial(), 4);
  for (let i = 0; i < 4; i++) posts.setMatrixAt(i, new T.Matrix4().makeTranslation(i - 1.5, 2, 0));
  root.add(slab, posts);
  root.rotation.y = 1;
  const steps = scatter(root, new T.Matrix4().makeTranslation(0, 5, 0), 800, 3);
  let step = steps.next();
  while (!step.done) {
    // Drawing may turn the model while its points are still being placed.
    root.rotation.y += 0.7;
    step = steps.next();
  }
  assert.equal(step.value.length, 800);
  const upper = step.value.filter(([, y]) => y > 6);
  assert.ok(Math.abs(upper.length - 400) < 8);
  assert.ok(Math.abs(upper.filter(([x]) => x < 0).length - 200) < 14);
  for (const [x, y, z] of step.value)
    assert.ok(
      Math.abs(x) < 2.001 && Math.abs(z) < 0.501 && (Math.abs(y - 5) < 0.01 || Math.abs(y - 7) < 0.01)
    );
});

test('The eight gallery scenes render in either direction and reuse their geometry', () => {
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  try {
    const exhibits = gallery();
    const counts = [];
    let visible;
    const renderer = {
      clearDepth() {},
      render(scene, camera) {
        if (scene !== exhibits.scene) return;
        scene.updateMatrixWorld();
        assert.ok(camera.projectionMatrix.elements.every(Number.isFinite));
        visible = 0;
        scene.traverseVisible((node) => {
          // Repeated parts share one draw call, but each still counts as a part of the model.
          if (node.isMesh) visible += node.isInstancedMesh ? node.count : 1;
          assert.ok(node.matrixWorld.elements.every(Number.isFinite));
        });
      },
    };
    for (const aspect of [1.66, 0.46]) {
      for (let i = 0; i < SHOWS.length; i++) {
        const index = aspect > 1 ? i : SHOWS.length - i - 1;
        const state = pose(SHOWS[index], true);
        assert.equal(state.index, index);
        assert.equal(state.exhibit, 1);
        exhibits.draw(renderer, aspect, state.slide, i, 0, 0);
        assert.ok(visible > 10);
        if (aspect > 1) counts.push(visible);
        else assert.equal(visible, counts[index]);
      }
    }
  } finally {
    delete globalThis.document;
  }
});

test('The climb hands over to the camera in space without a jump, and never drops', () => {
  for (const aspect of [0.46, 0.8, 1.33, 1.78, 2.14]) {
    const below = climbCamera(ORBIT - 1e-5, aspect),
      above = climbCamera(ORBIT, aspect);
    for (const key of Object.keys(above)) assert.ok(Math.abs(below[key] - above[key]) < 0.002, key);
    let previous = climbCamera(LEAVE, aspect).y;
    for (let s = LEAVE; s < ORBIT - 0.1; s += 0.02) {
      const { y } = climbCamera(s, aspect);
      assert.ok(y >= previous - 1e-6, 'The camera drops at ' + s);
      previous = y;
    }
  }
});

test('The flight ends in front of Rabat, clear of the text, at every screen shape', () => {
  const degrees = Math.PI / 180;
  for (const aspect of [0.42, 0.46, 0.6, 0.75, 1, 1.33, 1.6, 1.78, 2.14]) {
    const path = spaceCamera(LENGTH, aspect);
    const camera = new T.PerspectiveCamera(path.fov, aspect, 0.001, 100);
    camera.position
      .set(
        Math.cos(path.height) * Math.sin(path.yaw),
        Math.sin(path.height),
        Math.cos(path.height) * Math.cos(path.yaw)
      )
      .multiplyScalar(path.distance);
    camera.rotation.set(path.tilt - path.height, path.yaw, path.roll, 'YXZ');
    camera.updateMatrixWorld();
    const rabat = new T.Vector3()
      .setFromSphericalCoords(1, (90 - 34.02) * degrees, -6.84 * degrees)
      .applyAxisAngle(new T.Vector3(0, 1, 0), path.spin);
    assert.ok(camera.position.clone().sub(rabat).dot(rabat) > 0, 'Rabat is on the near side');
    const at = rabat.project(camera);
    at.x += path.shift[0];
    at.y += path.shift[1];
    assert.equal(path.focus, 1);
    assert.ok(Math.abs(at.x) < 0.85 && Math.abs(at.y) < 0.7, 'In the frame at ' + aspect);
    if (aspect > 1.3) assert.ok(at.x > 0.1, 'Right of the text at ' + aspect);
    if (aspect < 0.62) assert.ok(at.y > 0, 'Above the text at ' + aspect);
  }
});

test('The packed map holds usable coastlines and cities', () => {
  // Each shape is a flat list: longitude, latitude, longitude, latitude...
  const inside = ([x, y], ring) => {
    let odd = false;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const [ax, ay, bx, by] = [ring[i], ring[i + 1], ring[j], ring[j + 1]];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
    }
    return odd;
  };
  const land = coasts();
  const dry = (point) => land.filter((ring) => inside(point, ring)).length % 2 === 1;
  for (const point of [
    [-6.5, 33.6],
    [2.3, 48.8],
    [37.6, 55.7],
    [-100, 40],
    [134, -25],
  ])
    assert.ok(dry(point));
  for (const point of [
    [-20, 34],
    [-150, 20],
    [80, -30],
    [5, 38.5],
  ])
    assert.ok(!dry(point));
  const towns = cities();
  assert.ok(towns.length > 1000);
  assert.ok(
    towns.some(([x, y]) => Math.hypot(x + 6.84, y - 34.02) < 0.3),
    'Rabat is on the map'
  );
});

test('Every direct link opens the introduction at a stop with matching text', () => {
  const chapters = {
    about: 'about',
    projects: 'work',
    skills: 'core',
    freelance: 'path',
    education: 'path',
    contact: 'contact',
  };
  assert.deepEqual(Object.keys(PLACES).sort(), [...SECTION_IDS].sort());
  for (const id of SECTION_IDS)
    for (const reduced of [false, true]) {
      assert.ok(STOPS.includes(PLACES[id]));
      assert.equal(chapter(pose(PLACES[id], reduced)), chapters[id]);
    }
});

test('Combining groups which are already batched keeps their colors', () => {
  const outer = new T.Group(),
    tree = new T.Group();
  tree.add(new T.Mesh(new T.BoxGeometry(), new T.MeshLambertMaterial({ color: 0x006600 })));
  outer.add(batch(tree));
  const rgb = batch(outer).children[0].geometry.attributes.color;
  assert.equal(rgb.getX(0), 0);
  assert.ok(rgb.getY(0) > 0);
});

// Plays the frames of a device. `pace` gives its milliseconds per frame at a step.
function play(quality, pace, frames = 2000, busy = false) {
  const steps = [quality.step];
  for (let i = 0; i < frames; i++) if (quality.frame(pace(quality.step), busy)) steps.push(quality.step);
  return steps;
}

test('The quality only drops as far as a device needs', () => {
  assert.deepEqual(
    play(governor(), () => 16.7),
    [0]
  );
  // Smooth from the fourth step on.
  assert.deepEqual(
    play(governor(), (step) => 40 - step * 6),
    [0, 1, 2, 3]
  );
  // A rebuilt scene starts at the step which suited the device before.
  assert.deepEqual(
    play(governor(3), () => 16.7),
    [3]
  );
});

test('A slow display gets the full quality back when no step helps', () => {
  const quality = governor();
  const steps = play(quality, () => 33.4);
  assert.deepEqual(steps, [...STEPS.keys(), 0]);
  assert.equal(quality.pace, 33.4);
  // It searches again only when the scene really becomes slower.
  assert.deepEqual(
    play(quality, () => 36),
    [0]
  );
  assert.ok(play(quality, () => 60).length > 1);
  // Steps which do help are kept, down to the first one which is as fast as the rest.
  assert.equal(play(governor(), (step) => (step < 2 ? 60 : 33.4)).at(-1), 2);
});

test('Pauses and building work do not lower the quality', () => {
  const quality = governor();
  assert.deepEqual(
    play(quality, () => 1000),
    [0]
  );
  assert.deepEqual(
    play(quality, () => 28, 2000, true),
    [0]
  );
  for (let i = 0; i < 200; i++) {
    if (i % 20 === 0) quality.pause();
    assert.equal(quality.frame(90, false), false);
  }
});

// GLSL leaves smoothstep undefined when its first edge is the larger one, so the
// picture could differ from one phone to the next.
test('Shaders give the edges of smoothstep in rising order', () => {
  const folder = new URL('../lib/intro/', import.meta.url);
  let count = 0;
  for (const file of readdirSync(folder)) {
    const source = readFileSync(new URL(file, folder), 'utf8');
    for (const [call, a, b] of source.matchAll(/smoothstep\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,/g)) {
      count++;
      assert.ok(Number(a) < Number(b), file + ': ' + call);
    }
  }
  assert.ok(count > 50);
});
