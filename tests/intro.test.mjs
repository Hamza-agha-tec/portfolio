import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as T from 'three';
import { core } from '../lib/intro/core.js';
import { airmail } from '../lib/intro/mail.js';
import { feed } from '../lib/intro/printer.js';
import { JOURNEY } from '../content/journey.js';
import { PROJECTS } from '../content/projects.js';
import { SKILLS } from '../content/skills.js';
import { SECTION_IDS } from '../content/sections.js';
import { batch } from '../lib/intro/geometry.js';
import {
  pose,
  CHAPTERS,
  CONTACT,
  CORE,
  RING,
  bearing,
  DIVE,
  EXIT,
  LEAVE,
  MOUTH,
  PLACES,
  SHAFT,
  DEPART,
  GATE,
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
} from '../lib/intro/timeline.js';
import { mood } from '../lib/intro/mood.js';
import { air, CUES, cues } from '../lib/intro/score.js';
import { sound } from '../lib/intro/sound.js';
import { scatter } from '../lib/intro/swarm.js';
import { boot, DARK, LOAD, noises, STARTED } from '../lib/intro/boot.js';
import { GLASS, KEYBOARD, keyboard, SLOT, SWITCH } from '../lib/intro/computer.js';
import { DISK, flight } from '../lib/intro/desk.js';
import { COLUMNS, cursor, LEFT, letter, ROWS, TITLE } from '../lib/intro/letters.js';
import { play as operate, REACH, UNKNOWN, waking } from '../lib/intro/play.js';
import { back, deskCamera, layout, retro } from '../lib/intro/retro.js';
import { breaking } from '../lib/intro/shards.js';
import { solid } from '../lib/intro/solid.js';
import { print, WIDE } from '../lib/intro/terminal.js';
import { touched } from '../lib/intro/touch.js';
import { gallery } from '../lib/intro/gallery.js';
import { governor, STEPS } from '../lib/intro/quality.js';

// Runs a builder, which pauses between its steps, to the end.
function built(job) {
  let part;
  do part = job.next();
  while (!part.done);
  return part.value;
}

test('The opening gives way to the text, and the ends of the page hold still', () => {
  assert.equal(pose(0).title, 1);
  for (let s = 0; s < CHAPTERS.core; s += 0.02) assert.equal(pose(s).title * pose(s).about, 0);
  assert.deepEqual(pose(-1), pose(0));
  assert.deepEqual(pose(LENGTH + 1), pose(LENGTH));
});

test('Every chapter and station is reachable in both directions, including reduced motion', () => {
  const names = [
    '',
    'about',
    'desktop',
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
  for (const boundary of [2.6, 6.5, 8, 8.95, 13.7, 16.6, 28, 29.4, 31]) {
    const frame = still(boundary);
    assert.deepEqual(pose(boundary, true), pose(frame, true));
    assert.ok(nextStop(frame, 1) > frame || frame === LENGTH);
  }
});

test('The camera comes straight through the glass, without a jump', () => {
  assert.equal(pose(INSIDE).portal, 1);
  for (const aspect of [0.46, 0.83, 1, 1.66, 2.14]) {
    const a = coreCamera(GATE.at - 0.00001, aspect),
      b = coreCamera(GATE.at + 0.00001, aspect);
    for (const prop of Object.keys(b)) assert.ok(Math.abs(a[prop] - b[prop]) < 0.001, prop);
    let { z } = coreCamera(5.9, aspect);
    for (let s = 5.92; s < 7.2; s += 0.02) {
      const next = coreCamera(s, aspect);
      assert.ok(next.z < z);
      z = next.z;
    }
  }
});

test('Desktop skill cards keep their front edge and slot lights in frame', () => {
  for (const aspect of [1.25, 1.36, 1.66, 2.14]) {
    SKILLS.forEach(({ name }, area) => {
      const path = coreCamera(hold(area), aspect);
      const camera = new T.PerspectiveCamera(path.fov, aspect, 0.4, 170);
      camera.position.set(path.x, path.y, path.z);
      camera.rotation.set(path.pitch, path.yaw, path.roll, 'YXZ');
      camera.updateMatrixWorld();
      const x = RING * Math.sin(bearing(area)),
        z = RING * Math.cos(bearing(area));
      const yaw = Math.atan2(path.x - x, path.z - z);
      for (const edge of [-1.775, 1.775]) {
        const front = new T.Vector3(edge, -0.95, 1.275)
          .applyAxisAngle(new T.Vector3(0, 1, 0), yaw)
          .add(new T.Vector3(x, 0, z))
          .project(camera);
        assert.ok(Math.abs(front.x) < 1 && Math.abs(front.y) < 1, name + ' at ' + aspect);
      }
    });
  }
});

test('All tool labels project onto their selectable station models on desktop and mobile', () => {
  // Canvas is only used to paint the station textures. Picking uses the real camera and 3D scene.
  const context = new Proxy(
    { createLinearGradient: () => ({ addColorStop() {} }) },
    { get: (o, k) => o[k] || (() => {}) }
  );
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  let lab;
  try {
    lab = built(core());
  } finally {
    delete globalThis.document;
  }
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
    const { rush, shaft, paper } = air(s, 0);
    assert.equal(rush + shaft + paper, 0);
  }
  for (const s of [0, 5, 10, WORK, SHOWS[0], LENGTH]) assert.equal(air(s, 3).shaft, 0);
  assert.ok(air(MOUTH, 3).shaft > 0.5 && air(MOUTH, -3).shaft > 0.5 && air(20, 6).rush > air(20, 1).rush);
  // The rollers are heard while the paper moves, and only then.
  const sheet = SHOWS.length - 3;
  for (let s = 0; s <= LENGTH; s += 0.01) {
    const at = (s - SHOWS[sheet]) / (SHOWS[1] - SHOWS[0]),
      moves = at > 0 && at < 2 && Math.abs(feed(at + 0.004) - feed(at - 0.004)) > 1e-4;
    if (air(s, 2).paper > 0) assert.ok(moves, s);
  }
  assert.ok(air(SHOWS[sheet] + 0.7, 2).paper > 0.9);
});

// Stands in for the audio of a browser. It keeps every source and refuses what a browser refuses.
function silence() {
  const sources = [],
    finite = (...values) => assert.ok(values.every(Number.isFinite), values.join(' '));
  const param = () => ({
    value: 0,
    setValueAtTime: finite,
    linearRampToValueAtTime: finite,
    setTargetAtTime(value, at, time) {
      finite(value, at, time);
      this.target = value;
    },
    exponentialRampToValueAtTime(value, at) {
      finite(value, at);
      assert.ok(value > 0);
    },
  });
  const node = (names) => () => ({
    ...Object.fromEntries(names.map((name) => [name, param()])),
    connect: (to) => assert.ok(to),
    disconnect() {},
  });
  const source = (names) => {
    const one = node(names)();
    one.start = (at = 0) => {
      finite(at);
      one.from = at;
    };
    one.stop = (at = 0) => {
      finite(at);
      assert.ok(at >= one.from);
      one.to = at;
    };
    sources.push(one);
    return one;
  };
  return {
    sources,
    currentTime: 2,
    sampleRate: 8000,
    destination: {},
    createGain: node(['gain']),
    createBiquadFilter: node(['frequency', 'Q', 'gain']),
    createStereoPanner: node(['pan']),
    createConvolver: node([]),
    createDynamicsCompressor: node(['threshold', 'knee', 'ratio', 'attack', 'release']),
    createOscillator: () => source(['frequency']),
    createBufferSource: () => source(['playbackRate']),
    createBuffer(sides, length) {
      const data = Array.from({ length: sides }, () => new Float32Array(length));
      return { getChannelData: (side) => data[side] };
    },
  };
}
test('Every sound which the page asks for exists, is short, and ends by itself', () => {
  const context = silence(),
    { names, play, update, volume } = sound(context),
    going = context.sources.length;
  const files = ['components', 'lib/intro'].flatMap((folder) =>
      readdirSync(folder)
        .filter((name) => name.endsWith('.js') && name !== 'sound.js')
        .map((name) => readFileSync(folder + '/' + name, 'utf8'))
    ),
    asked = new Set([...CUES.map(({ name }) => name), ...noises(0, STARTED).map(([, name]) => name)]);
  for (const text of files)
    for (const [, name, other] of text.matchAll(
      /\b(?:say|noise|voice\.play)\((?:[^'()]*\? )?'(\w+)'(?: : '(\w+)')?/g
    ))
      [name, other].filter(Boolean).forEach((one) => asked.add(one));
  for (const [, name] of [...noises(1, 1.4), ...noises(1.6, 1.9)]) asked.add(name);
  assert.ok(asked.size > 25);
  for (const name of asked) assert.ok(names.includes(name), name);
  for (const name of names) assert.ok(asked.has(name), name + ' is never heard');
  for (const name of names)
    for (const note of [0, 1, 5])
      for (const back of [false, true]) {
        const before = context.sources.length;
        play(name, note, 0.4, back);
        const own = context.sources.slice(before);
        assert.ok(own.length, name);
        for (const { from, to, onended } of own) {
          assert.ok(from >= 2 && to < 2 + 3, name);
          onended?.();
        }
      }
  // Someone who plays many at once does not fill the memory.
  for (let i = 0; i < 400; i++) play('key');
  const full = context.sources.length;
  play('key');
  assert.equal(context.sources.length, full);
  context.sources.forEach(({ onended }) => onended?.());
  // The journey itself: a cue on the way is heard, and nothing while the visitor rests.
  volume(1);
  update(GATE.at - 0.1, 1);
  const quiet = context.sources.length;
  update(GATE.at - 0.1, 0);
  assert.equal(context.sources.length, quiet);
  update(GATE.at + 0.1, 1);
  assert.ok(context.sources.length > quiet);
  assert.ok(context.sources.slice(0, going).every(({ to }) => to === undefined));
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

test('The project stack shows the right disk going forward and back on both screen shapes', () => {
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  try {
    const exhibits = built(gallery());
    const labels = new Map();
    let index;
    const renderer = {
      clearDepth() {},
      render(scene, camera) {
        if (scene !== exhibits.scene) return;
        scene.updateMatrixWorld();
        camera.updateMatrixWorld();
        const disks = [];
        scene.traverseVisible((node) => {
          if (node.material?.uniforms.map?.value?.isCanvasTexture) disks.push(node);
        });
        assert.equal(disks.length, PROJECTS.length - index);
        const disk = disks[0];
        const map = disk.material.uniforms.map.value;
        if (labels.has(index)) assert.equal(map, labels.get(index));
        labels.set(index, map);
        const center = disk.getWorldPosition(new T.Vector3()).project(camera);
        assert.ok(Math.abs(center.x) < 0.6 && Math.abs(center.y) < 0.6);
        assert.ok(exhibits.hitExhibit(index, center.x, center.y));
        assert.ok(!exhibits.hitExhibit(index, -0.95, -0.95));
        for (const x of [-1.55, 1.55])
          for (const y of [-2.14, 0.58]) {
            const point = disk.localToWorld(new T.Vector3(x, y, 0.125)).project(camera);
            assert.ok(Math.max(Math.abs(point.x), Math.abs(point.y)) < 1, PROJECTS[index].name);
          }
      },
    };
    for (const aspect of [1.66, 0.46, 1.05, 0.4]) {
      for (let i = 0; i < PROJECTS.length; i++) {
        index = aspect > 1 ? i : PROJECTS.length - 1 - i;
        exhibits.draw(renderer, aspect, pose(SHOWS[index]).slide, 0, 0, 0);
      }
    }
    assert.equal(new Set(labels.values()).size, PROJECTS.length);
  } finally {
    delete globalThis.document;
  }
});

test('Journey feeds one page per stop and holds it at rest in either direction', () => {
  for (const i of [0, 1, 2, 1, 0]) {
    for (const drift of [-0.15, 0, 0.15]) assert.equal(feed(i + drift), i);
  }
  for (let step = 1; step <= 200; step++) {
    const motion = feed(step / 100) - feed((step - 1) / 100);
    assert.ok(motion >= 0 && motion < 0.025);
  }
});

test('Each Journey sheet fits the camera, opens its details and yields to the preview', () => {
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  try {
    const exhibits = built(gallery());
    const { camera, scene } = exhibits;
    const renderer = {
      clearDepth() {},
      render(root) {
        root.updateMatrixWorld();
        camera.updateMatrixWorld();
      },
    };
    for (const aspect of [0.4, 0.46, 0.85, 1.05, 1.66, 2.14]) {
      for (const i of [0, 1, 2, 1, 0]) {
        const index = PROJECTS.length + i;
        const state = pose(SHOWS[index], true);
        assert.equal(chapter(state), 'path');
        exhibits.draw(renderer, aspect, state.slide, 0, 0, 0);
        let sheet;
        scene.traverseVisible((part) => {
          if (part.material?.uniforms?.travel) sheet = part;
        });
        assert.equal(sheet.material.uniforms.travel.value, i, JOURNEY[i].name);
        const center = sheet.localToWorld(new T.Vector3(0, 1, -0.4)).project(camera);
        assert.ok(exhibits.hitExhibit(index, center.x, center.y));
        assert.ok(!exhibits.hitExhibit(index, -0.95, 0.95));
        const points = sheet.geometry.attributes.position;
        for (let j = 0; j < points.count; j++) {
          const screen = sheet.localToWorld(new T.Vector3().fromBufferAttribute(points, j)).project(camera);
          assert.ok(Math.max(Math.abs(screen.x), Math.abs(screen.y)) < 1, JOURNEY[i].name + ' at ' + aspect);
        }
        exhibits.draw(renderer, aspect, state.slide, 0, 0, 0, null, true);
        assert.ok(!exhibits.hitExhibit(index, center.x, center.y));
      }
    }
  } finally {
    delete globalThis.document;
  }
});

test('The eight gallery scenes render in either direction and reuse their geometry', () => {
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  try {
    const exhibits = built(gallery());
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
        exhibits.draw(renderer, aspect, state.slide, i, 0, 0, null, true);
        assert.ok(visible > 10);
        if (aspect > 1) counts.push(visible);
        else assert.equal(visible, counts[index]);
      }
    }
  } finally {
    delete globalThis.document;
  }
});

test('The letter comes out of the display, can be picked and folds away on reverse scroll', () => {
  const gradient = { addColorStop() {} };
  const context = new Proxy({}, { get: () => () => gradient });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  try {
    const mail = built(airmail());
    const renderer = {
      clearDepth() {},
      render(scene, camera) {
        camera.updateMatrixWorld();
        scene.updateMatrixWorld();
      },
    };
    for (const aspect of [0.46, 0.78, 1, 1.05, 1.6, 2.14]) {
      const x = aspect <= 1 ? 0 : 0.44;
      const y = aspect <= 1 ? 0.28 : -0.28;
      const from = { x: aspect <= 1 ? 0.5 : 0.7, y: 0.3, wide: 0.3 };
      for (const s of [CONTACT, CONTACT - 0.2, CONTACT - 1, CONTACT]) {
        mail.draw(renderer, aspect, s, 0, 0, 0, from);
        assert.equal(mail.hit(x, y), s > CONTACT - 1);
        assert.equal(mail.hit(-0.92, -0.9), false);
      }
      assert.ok(mail.hit(x, y + 0.17), 'Click on the raised note at ' + aspect);
    }
  } finally {
    delete globalThis.document;
  }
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

const SHAPES = [0.38, 0.46, 0.56, 0.82, 1, 1.14, 1.16, 1.33, 1.78, 2.4];
function deskView(s, aspect, x = 0, y = 0) {
  const path = deskCamera(s, aspect, x, y);
  const view = new T.PerspectiveCamera(path.fov, aspect, 0.06, 84);
  view.position.set(path.x, path.y, path.z);
  view.lookAt(path.targetX, path.targetY, 0);
  view.updateMatrixWorld();
  return view;
}
function put(at) {
  const mesh = new T.Object3D();
  mesh.position.set(at.x, at.y, at.z);
  mesh.rotation.set(at.rx, at.ry, at.rz, 'YXZ');
  mesh.updateMatrixWorld();
  return mesh;
}

test('The opening shows the whole computer, and its glass fills the frame at the end', () => {
  const monitor = [
    [-1.29, 0.55, 0],
    [1.29, 2.49, 0],
  ];
  const side = KEYBOARD.width / 2,
    keys = [-side, side].map((x) => [x, KEYBOARD.y, KEYBOARD.z + 0.44]);
  const pane = [-1, 1].map((k) => [(k * GLASS.width) / 2, GLASS.y + (k * GLASS.height) / 2, GLASS.z]);
  for (const aspect of SHAPES) {
    const edges = (s, points) => {
      const view = deskView(s, aspect);
      return points.map((p) => new T.Vector3(...p).project(view));
    };
    for (const p of edges(0, [...monitor, ...keys]))
      assert.ok(Math.max(Math.abs(p.x), Math.abs(p.y)) < 1, 'cut off at ' + aspect);
    for (const p of edges(INSIDE, pane)) assert.ok(Math.min(Math.abs(p.x), Math.abs(p.y)) > 1);
  }
});

test('The computer starts in order, and ends with the whole title and a blinking block', () => {
  const dark = boot(0);
  assert.deepEqual([dark.lamp, dark.on, dark.title, dark.lines.length, dark.block.light], [0, 0, 0, 0, 0]);
  const written = new Set();
  let last = dark;
  for (let t = 0; t <= STARTED + 0.001; t += 0.01) {
    const state = boot(t);
    for (const key of ['lamp', 'on', 'wide', 'high', 'title'])
      assert.ok(state[key] >= last[key] && Number.isFinite(state[key]), key + ' at ' + t);
    for (const { text } of state.lines) {
      written.add(text);
      assert.ok(LEFT + text.length * WIDE < COLUMNS - 10, text + ' is too long');
    }
    last = state;
  }
  assert.ok(written.has('MEMORY  640K  OK') && written.has('A:\\>portfolio'));
  const end = boot(STARTED);
  assert.deepEqual([end.title, end.lines.length, end.block.light], [TITLE.join('').length, 0, 1]);
  assert.deepEqual(
    [end.lamp, end.on, end.wide, end.high, end.flash, end.sway, end.disk],
    [1, 1, 1, 1, 0, 0, 0]
  );
  // Only the block changes from now on.
  const lights = [];
  for (let t = STARTED; t < STARTED + 5; t += 0.05) {
    const state = boot(t);
    lights.push(state.block.light);
    assert.deepEqual({ ...state, block: 0, fade: 0 }, { ...end, block: 0, fade: 0 });
  }
  assert.ok(Math.max(...lights) === 1 && Math.min(...lights) < 0.01);
  // Every character has a drawing, and every dot is on the display.
  for (const character of new Set([...written].join('').replaceAll(' ', ''))) {
    let dots = 0;
    print(character, () => dots++);
    assert.ok(dots > 1, 'Nothing is drawn for ' + character);
  }
  TITLE.forEach((word, line) =>
    [...word].forEach((name, place) => {
      let dots = 0;
      letter(line, place, (x, y) => {
        dots++;
        assert.ok(x > 10 && x < COLUMNS - 10 && y > 10 && y < ROWS - 10);
      });
      assert.ok(dots > 50, 'Nothing is drawn for ' + name);
    })
  );
  const block = cursor(1, TITLE[1].length);
  assert.ok(block.x + block.w < COLUMNS - 10);
});

test('Retro desk has a finite batched mesh and a separate masked display', () => {
  const context = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  try {
    // One long step would hold up the page while it opens.
    let steps = 0;
    const job = retro();
    const desk = built({ next: () => (steps++, job.next()) });
    assert.ok(steps > 40, 'the desk is built in small steps');
    assert.ok(desk.scene.children.length < 12);
    for (const { geometry } of desk.scene.children) {
      geometry.computeBoundingSphere();
      assert.ok(Number.isFinite(geometry.boundingSphere.radius));
    }
    assert.equal(desk.scene.children.filter((o) => o.material.stencilWrite).length, 1);
    // The case hides the corners of the glass only if it is drawn first.
    const glass = desk.scene.children.find((o) => o.material.stencilWrite);
    for (const part of desk.scene.children)
      if (part !== glass && !part.material.transparent) assert.ok(part.renderOrder < glass.renderOrder);
    // The picture which breaks, and the pieces which fly.
    assert.equal(desk.overlay.children.length, 2);
    desk.dispose();
  } finally {
    delete globalThis.document;
  }
});

test('The camera follows the mouse on the desk, and meets the glass in the middle', () => {
  for (const aspect of SHAPES) {
    assert.notDeepEqual(deskCamera(0, aspect, 1, 1), deskCamera(0, aspect));
    for (let s = 6.4; s <= INSIDE; s += 0.02)
      assert.deepEqual(deskCamera(s, aspect, -1, 1), deskCamera(s, aspect));
    let last = deskCamera(0, aspect, 1, -1);
    for (let s = 0.01; s <= INSIDE; s += 0.01) {
      const next = deskCamera(s, aspect, 1, -1);
      for (const key of Object.keys(next)) {
        const limit = key === 'fov' ? 1.2 : 0.3;
        assert.ok(Math.abs(next[key] - last[key]) < limit, `${key} jumps at ${s} on ${aspect}`);
      }
      if (s > 5.9) assert.ok(next.z < last.z, 'The camera turns back at ' + s);
      last = next;
    }
  }
  // The display breaks after the text has left, and nothing of it is left at the end.
  assert.equal(breaking(5.96), 0);
  assert.ok(breaking(INSIDE) > 1);
});

test('The way out leads back through the glass to the desk, without a jump', () => {
  const pane = [-1, 1].map((k) => [(k * GLASS.width) / 2, GLASS.y + (k * GLASS.height) / 2, GLASS.z]);
  const seen = (s, aspect) => {
    const view = deskView(s, aspect);
    return pane.map((p) => new T.Vector3(...p).project(view));
  };
  for (const aspect of SHAPES) {
    for (const p of seen(LEAVE + 1e-6, aspect)) assert.ok(Math.min(Math.abs(p.x), Math.abs(p.y)) > 1);
    let last = deskCamera(LEAVE + 1e-6, aspect, 1, -1);
    for (let s = LEAVE + 0.01; s <= LENGTH; s += 0.01) {
      const next = deskCamera(s, aspect, 1, -1);
      for (const key of Object.keys(next))
        assert.ok(Math.abs(next[key] - last[key]) < (key === 'fov' ? 1.2 : 0.3), `${key} jumps at ${s}`);
      if (s < LEAVE + 1) assert.ok(next.z > last.z, 'The camera turns back at ' + s);
      last = next;
    }
    // The text and the letter need the display in view: beside the text, or above it.
    const [low, high] = seen(CONTACT, aspect);
    assert.ok(high.x < 1 && high.y < 1 && low.y > -1, 'The display is cut off at ' + aspect);
    if (aspect > 1.3) assert.ok(low.x > -0.1, 'The display is behind the text at ' + aspect);
    if (aspect < 0.62) assert.ok(low.y > 0, 'The display is behind the text at ' + aspect);
  }
  assert.equal(back(LEAVE), LEAVE);
  assert.ok(breaking(back(LEAVE + 1e-6)) > 1);
  assert.equal(breaking(back(DEPART)), 0);
});

test('Every disk, key and the power button is found where it is drawn', () => {
  const keys = built(keyboard(solid(30), solid(30)));
  assert.equal(new Set(keys.map((key) => key.code)).size, keys.length);
  const tilt = new T.Matrix4().makeRotationX(KEYBOARD.tilt).setPosition(0, KEYBOARD.y, KEYBOARD.z);
  for (const aspect of SHAPES) {
    const disks = layout(aspect).map((at, i) => ({
      name: i ? 'skills' : 'projects',
      mesh: put(flight(at, 0)),
    }));
    for (const [x, y] of [
      [0, 0],
      [1, 1],
      [-1, -1],
    ]) {
      const view = deskView(0, aspect, x, y),
        near = (point) => {
          const { x, y } = point.project(view);
          assert.ok(Math.abs(x) < 1 && Math.abs(y) < 1, 'Out of view at ' + aspect);
          return touched(view, x, y, 0.01, disks, keys);
        };
      for (const { name, mesh } of disks)
        assert.equal(near(mesh.position.clone()), name, name + ' at ' + aspect);
      assert.equal(near(new T.Vector3(SWITCH.x, SWITCH.y, SWITCH.z)), 'power');
      keys.forEach(({ x, z, code }, i) =>
        assert.equal(near(new T.Vector3(x, 0.184, z).applyMatrix4(tilt)), i, code + ' at ' + aspect)
      );
      assert.equal(touched(view, 0, 0.95, 0.01, disks, keys), null);
    }
  }
});

test('A disk flies into the drive without touching the keyboard or the case', () => {
  const back = new T.Matrix4().makeRotationX(KEYBOARD.tilt).setPosition(0, KEYBOARD.y, KEYBOARD.z).invert();
  const corners = [];
  for (const x of [-0.5, 0, 0.5])
    for (const z of [-0.5, 0, 0.5]) corners.push([x * DISK.wide, -DISK.thick / 2, z * DISK.deep]);
  for (const aspect of SHAPES)
    for (const rest of layout(aspect)) {
      let last = flight(rest, 0);
      for (let go = 0; go <= 1.0001; go += 0.01) {
        const at = flight(rest, go),
          mesh = put(at);
        assert.ok(Math.hypot(at.x - last.x, at.y - last.y, at.z - last.z) < 0.14, 'A jump at ' + go);
        last = at;
        for (const corner of corners) {
          const point = new T.Vector3(...corner).applyMatrix4(mesh.matrixWorld);
          assert.ok(point.y > -0.001, 'Below the desk at ' + go);
          if (point.z < SLOT.z - 0.001) {
            assert.ok(Math.abs(at.x - SLOT.x) < 0.02, 'Beside the drive at ' + go);
            assert.ok(Math.abs(point.y - SLOT.y) < 0.09, `Not in the slot at ${go}: ${point.y - SLOT.y}`);
          }
          const { x, y, z } = point.applyMatrix4(back);
          if (Math.abs(x) < KEYBOARD.width / 2 && Math.abs(z) < 0.44)
            assert.ok(y > 0.184, `Through the keyboard at ${go} on ${aspect}`);
        }
      }
      assert.ok(last.z + DISK.deep / 2 < SLOT.z + 0.01, 'The disk sticks out');
    }
});

// The desk with a clock which is moved by hand.
function player() {
  const keys = built(keyboard(solid(30), solid(30))),
    state = operate(keys, ['projects', 'skills']);
  let time = 0,
    view;
  const run = (seconds, s = 0, reduced = false) => {
    for (const end = time + seconds; time < end; ) view = state.step((time += 1 / 60), s, reduced);
    return view;
  };
  run(STARTED + 0.1);
  return { state, run, write: (text) => [...text].forEach((name) => state.type(name)) };
}
const written = (view) => view.lines.map(({ text }) => text);

test('A disk opens its section once, and comes back when the visitor returns', () => {
  const { state, run, write } = player();
  state.point('projects');
  run(0.1);
  assert.ok(state.moving);
  run(0.7);
  assert.deepEqual([...state.lift, state.moving], [1, 0, false]);
  state.point(null);
  state.act('projects');
  run(LOAD.open - 0.1);
  assert.equal(state.take(), null);
  assert.ok(written(run(0.2)).includes('A:\\>projects'));
  assert.equal(state.take(), 'projects');
  assert.equal(state.take(), null);
  assert.equal(state.go[0], 1);
  // One disk at a time.
  state.act('skills');
  run(0.1);
  assert.equal(state.go[1], 0);
  state.eject();
  const { title, lines } = run(2);
  assert.deepEqual([title, lines.length, state.moving], [TITLE.join('').length, 0, false]);
  // The same by typing, and nothing opens for someone who has scrolled on.
  write('Skillsx');
  state.type('Backspace');
  assert.deepEqual(written(run(0.1)), ['A:\\>skills']);
  state.type('Enter');
  run(LOAD.open - 0.2);
  assert.ok(state.go[1] > 0.9);
  run(2, 1.4);
  assert.deepEqual([state.take(), state.moving], [null, false]);
  state.type('q');
  state.type('Enter');
  assert.deepEqual(written(run(0.1)), [UNKNOWN]);
  assert.equal(run(2).lines.length, 0);
  // Typing does not wait until the disk which has been read is out of the drive.
  write('projects');
  state.type('Enter');
  run(LOAD.open + 0.1);
  assert.equal(state.take(), 'projects');
  write('skills');
  state.type('Enter');
  run(LOAD.open + 1);
  assert.deepEqual([state.take(), state.go[0]], ['skills', 0]);
});

test('The power button works, and a computer which is off starts again along the scroll', () => {
  const { state, run, write } = player();
  state.act('power');
  assert.equal(state.on, false);
  const off = run(DARK + 0.1);
  assert.deepEqual([off.on, off.lamp], [0, 0]);
  write('abc');
  assert.equal(run(0.1).lines.length, 0);
  // It starts with the scroll, goes dark on the way back, and is complete at the glass.
  assert.ok(run(0.1, 1).lamp > 0);
  assert.equal(run(0.1, 0).lamp, 0);
  const through = run(0.1, 5.95);
  assert.deepEqual([through.on, through.title, state.on], [1, TITLE.join('').length, true]);
  state.act('power');
  assert.equal(state.on, true, 'The button is out of reach here');
  run(0.1, 0);
  state.act('power');
  state.act('power');
  assert.equal(run(0.1).title, 0);
  assert.equal(run(STARTED).title, TITLE.join('').length);
  // A disk needs the computer, so it switches it on.
  state.act('power');
  state.act('skills');
  run(LOAD.open + 0.1);
  assert.deepEqual([state.on, state.take()], [true, 'skills']);
  for (let from = 0; from <= REACH; from += 0.1) {
    let last = 0;
    for (let s = from; s < 5.9; s += 0.05) {
      assert.ok(waking(from, s) >= last);
      last = waking(from, s);
    }
    assert.deepEqual([waking(from, from), waking(from, 5.9)], [0, 1]);
  }
});

test('The desk tells what can be heard, in order and once', () => {
  const { state, run, write } = player();
  const heard = () => state.noises().map(({ name }) => name);
  const beside = (list) => list.filter((name) => !['key', 'up', 'count'].includes(name));
  // The start of the computer.
  const start = heard();
  assert.deepEqual(beside(start), ['tube', 'beep', 'seek', 'seek']);
  assert.equal(start.filter((name) => name === 'count').length, 10);
  // The keys go down by themselves for the command, and come back up.
  assert.ok(start.includes('key') && start.includes('up'));
  run(4);
  heard();
  run(2);
  assert.deepEqual(heard(), []);
  // A disk goes in, is read, comes out and lies down again.
  state.act('projects');
  run(LOAD.open + 1.2);
  assert.deepEqual(beside(heard()), ['lift', 'insert', 'read']);
  state.take();
  state.eject();
  run(2);
  assert.deepEqual(beside(heard()), ['eject', 'lay']);
  // A wrong word, and one stroke of a key.
  write('q');
  state.type('Enter');
  run(0.1);
  assert.deepEqual(beside(heard()), ['error']);
  run(3);
  heard();
  state.act('power');
  run(1);
  assert.deepEqual(heard(), ['switch', 'sleep']);
  state.act('power');
  run(3);
  assert.deepEqual(beside(heard()), ['switch', 'tube', 'beep', 'seek', 'seek']);
  // Whoever scrolls through the start hears the tube, and not everything at once.
  state.act('power');
  run(1);
  heard();
  run(0.1, 5.95);
  assert.deepEqual(beside(heard()), ['tube']);
});

test('The display announces the letter, and stays dark after the shutdown', () => {
  const { state, run } = player();
  assert.deepEqual(written(run(0.1, DEPART)), []);
  const part = written(run(0.1, DEPART + 0.6))[0];
  assert.ok(part.length > 1 && part.length < 13);
  assert.deepEqual(written(run(0.1, CONTACT)), ['1 NEW MESSAGE']);
  assert.deepEqual(written(run(0.1, DEPART)), []);
  run(0.1, CONTACT);
  state.leave();
  assert.deepEqual([run(DARK, CONTACT).on, run(3, CONTACT).lamp], [0, 0]);
  // It is still off at the start, and scrolling on starts it.
  assert.equal(run(2, 0).on, 0);
  assert.equal(run(0.1, 5.95).title, TITLE.join('').length);
  assert.deepEqual(written(run(0.1, CONTACT)), ['1 NEW MESSAGE']);
});

test('Keys go down and come back, also with reduced motion', () => {
  const { state, run } = player();
  const a = state.find('a', 'KeyQ'),
    enter = state.find('Enter', 'Enter');
  assert.ok(a >= 0 && enter >= 0 && state.find('PageDown', 'PageDown') === -1);
  // What is written on the key counts, and the numbers on the right have keys of their own.
  assert.equal(state.find('a', 'KeyA'), a);
  assert.notEqual(state.find('5', 'Digit5'), state.find('5', 'Numpad5'));
  for (const reduced of [false, true]) {
    state.press(a, 'KeyA');
    state.press(enter, 7);
    run(0.3, 0, reduced);
    assert.deepEqual([state.down[a], state.down[enter]], [1, 1]);
    state.release('KeyA');
    run(0.5, 0, reduced);
    assert.deepEqual([state.down[a], state.down[enter]], [0, 1]);
    state.release();
    run(0.5, 0, reduced);
    assert.ok(state.down.every((v) => v === 0));
  }
  // Without motion a disk opens its section at once.
  state.act('projects');
  run(0.02, 0, true);
  assert.deepEqual([state.take(), state.moving], ['projects', false]);
});
