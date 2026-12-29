import * as T from 'three';
import { PROJECTS } from '../../content/projects.js';
import { retro } from './retro.js';
import { ascent } from './ascent.js';
import { core } from './core.js';
import { district } from './district.js';
import { earth } from './earth.js';
import { gallery } from './gallery.js';
import { lens } from './lens.js';
import { mood } from './mood.js';
import { governor, STEPS } from './quality.js';
import { rain } from './rain.js';
import { sky } from './space.js';
import {
  CLEAR,
  coreCamera,
  cover,
  DEPART,
  DIVE,
  EXIT,
  GLIMPSE,
  INSIDE,
  LEAVE,
  LENGTH,
  MOUTH,
  ORBIT,
  pose,
  range,
  SHOWS,
  still,
} from './timeline.js';

// The camera layer for preparing one part of a scene at a time.
const ALONE = 31;
// The quality which suits this device. It is kept when the scene is built again.
let suited = 0;

// Whether the pictures are drawn without a graphics card.
function emulated(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name);
}
// Without one, Chrome shows an empty canvas now and then while the chapters are
// built. Keeping the last picture prevents that. It costs a copy of every frame,
// so other devices do without it.
function create() {
  const options = { antialias: true, powerPreference: 'high-performance' };
  const renderer = new T.WebGLRenderer(options);
  if (!emulated(renderer.getContext())) return renderer;
  renderer.dispose();
  renderer.forceContextLoss();
  return new T.WebGLRenderer({ ...options, preserveDrawingBuffer: true });
}

export function mountIntro(host, onResize) {
  const renderer = create();
  if (!renderer.capabilities.isWebGL2) {
    renderer.dispose();
    throw new Error('The introduction needs WebGL 2');
  }
  renderer.autoClear = false;
  const world = new T.Scene();
  const camera = new T.PerspectiveCamera(40, 1, 0.06, 84),
    inner = new T.PerspectiveCamera(42, 1, 0.4, 170);
  camera.rotation.order = inner.rotation.order = 'YXZ';
  const canvas = renderer.domElement;
  const desk = retro(),
    front = lens(renderer);

  // Later chapters are built while the introduction plays. A builder pauses
  // between parts, and hands over a test when it has to wait for the GPU.
  let lab, exhibits, blocks, drops, climb, night, planet;
  const programs = new Set(); // Shaders which have been used before
  const glass = []; // Materials which are drawn through the display
  const frame = new T.Vector2();
  const chapters = [
    {
      from: 5.9,
      to: EXIT,
      job: (function* () {
        const machine = yield* core();
        machine.scene.traverse((o) => {
          if (!o.material || o === machine.mouth || glass.includes(o.material)) return;
          Object.assign(o.material, { stencilRef: 1, stencilFunc: T.EqualStencilFunc });
          glass.push(o.material);
        });
        const { shaft } = machine;
        yield* shaders(machine.scene, inner);
        yield* shaders(shaft.scene, inner);
        aim(inner, coreCamera(8.2, camera.aspect));
        machine.update(0, { ...pose(8.2), turn: 0 }, inner, frame);
        yield* warm([machine.scene], inner, () => renderer.render(machine.scene, inner));
        shaft.update(MOUTH, inner, false);
        yield* warm([shaft.scene], inner, () => renderer.render(shaft.scene, inner));
        lab = machine;
      })(),
    },
    {
      from: GLIMPSE,
      to: DEPART,
      job: (function* () {
        const show = gallery();
        yield;
        for (let i = 0; i < SHOWS.length; i++) {
          yield* show.prepare(i);
          yield;
        }
        yield* shaders(show.sky, show.camera);
        yield* shaders(show.scene, show.camera);
        // Each exhibit, and the points of light on the way to the next one.
        const known = new Set();
        const archive = () => show.draw(renderer, camera.aspect, 0, 0, 0, 0);
        yield* warm([show.sky, show.scene], show.camera, archive, known);
        const journal = () => show.draw(renderer, camera.aspect, PROJECTS.length, 0, 0, 0);
        yield* warm([show.sky, show.scene], show.camera, journal, known);
        for (let slide = 0; slide < SHOWS.length; slide += 0.5) {
          const paint = () => show.draw(renderer, camera.aspect, slide, 0, 0, 0, null, true);
          yield* warm([show.sky, show.scene], show.camera, paint, known);
        }
        exhibits = show;
      })(),
    },
    {
      from: LEAVE,
      to: CLEAR,
      job: (function* () {
        const way = yield* ascent();
        yield;
        blocks = district();
        yield;
        drops = rain(innerWidth < 700 ? 500 : 900);
        drops.renderOrder = 5;
        world.fog = blocks.fog;
        world.add(blocks.group, drops, way.city);
        yield* shaders(world, way.camera);
        yield* shaders(way.sky, way.camera);
        way.aim(ORBIT - 0.3, camera.aspect, 0, 0, 0);
        yield* warm([world], way.camera, () => renderer.render(world, way.camera));
        yield* warm([way.sky], way.camera, () => renderer.render(way.sky, way.camera));
        climb = way;
      })(),
    },
    {
      from: ORBIT,
      to: LENGTH,
      job: (function* () {
        night = sky(renderer);
        yield night.prepare(compiled);
        night.paint();
        yield finished();
        const globe = yield* earth(renderer, night.texture, compiled, finished);
        onePixel(() => globe.draw(LENGTH, camera.aspect, 0, 0, 0));
        yield finished();
        planet = globe;
      })(),
    },
  ];

  function compiled(part, view, scene) {
    const materials = renderer.compile(part, view, scene);
    return () => {
      for (const material of materials)
        if (!renderer.properties.get(material).currentProgram.isReady()) return false;
      return true;
    };
  }
  // The same for a whole group, one part in each step.
  function* shaders(group, view, scene = group) {
    const tests = [];
    const parts = [];
    group.traverse((part) => part.material && parts.push(part));
    for (const part of parts) {
      tests.push(compiled(part, view, scene));
      yield;
    }
    yield () => tests.every((done) => done());
  }
  // True once the GPU has done everything it was given so far.
  function finished() {
    const gl = renderer.getContext(),
      mark = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!mark) return null;
    gl.flush();
    return () => gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.UNSIGNALED;
  }
  // Draw one pixel of a new chapter. Its buffers and textures reach the GPU
  // here, and not in the first frame which shows them.
  function onePixel(paint) {
    renderer.setScissorTest(true);
    renderer.setScissor(0, 0, 1, 1);
    paint();
    renderer.setScissorTest(false);
  }
  // A whole chapter would hold up the page, so its parts come one at a time. The
  // camera only sees the part which is moved to a layer of its own.
  function* warm(groups, view, paint, known = new Set()) {
    const parts = [];
    function show(part) {
      const { mask } = view.layers,
        culled = part?.frustumCulled;
      view.layers.set(ALONE);
      if (part) Object.assign(part, { frustumCulled: false }).layers.enable(ALONE);
      onePixel(paint);
      if (part) Object.assign(part, { frustumCulled: culled }).layers.disable(ALONE);
      view.layers.mask = mask;
    }
    // Painting decides which parts are in use.
    show();
    yield;
    for (const group of groups)
      for (const child of group.children)
        child.traverseVisible((part) => part.material && !known.has(part) && parts.push(part));
    for (const part of parts) {
      known.add(part);
      show(part);
      // A driver completes a shader when it is first used, and that takes a while.
      const { currentProgram } = renderer.properties.get(part.material);
      yield programs.has(currentProgram) ? null : finished();
      programs.add(currentProgram);
    }
  }
  function step(chapter) {
    chapter.begun = true;
    const next = chapter.job.next();
    chapter.done = next.done;
    chapter.wait = next.value;
  }
  const needs = (chapter, s) => s >= chapter.from && s <= chapter.to;
  // Spend a few milliseconds on the chapter which is needed next.
  function work(milliseconds, s) {
    const end = performance.now() + milliseconds;
    while (performance.now() < end) {
      const next = chapters.find((c) => !c.done && needs(c, s)) || chapters.find((c) => !c.done);
      if (!next || (next.wait && !next.wait())) return;
      step(next);
    }
  }

  host.appendChild(canvas);
  let width, height;
  const quality = governor(suited);
  front.level = STEPS[suited].lens;
  function resize() {
    width = host.clientWidth;
    height = host.clientHeight;
    if (!width || !height) return;
    const { detail } = STEPS[quality.step];
    const ratio = detail * Math.min(devicePixelRatio, 1.7, Math.sqrt(2900000 / (width * height)));
    renderer.setDrawingBufferSize(width, height, ratio);
    renderer.getDrawingBufferSize(frame);
    front.resize(frame.x, frame.y);
    camera.aspect = inner.aspect = width / height;
    onResize();
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  // The first frame waits for its shaders. Compiling them does not hold up the page.
  let first = [compiled(desk.scene, camera), compiled(desk.overlay, camera), compiled(front.parts, camera)];
  function opening() {
    if (first && first.every((done) => done())) first = null;
    return !first;
  }

  let goal = 0,
    before = 0,
    speed = 0,
    calm = false,
    last = [0, 0];
  function measure() {
    const now = performance.now(),
      gap = now - before;
    before = now;
    if (calm) return quality.pause();
    const { detail } = STEPS[quality.step];
    if (!quality.frame(gap, busy())) return;
    suited = quality.step;
    front.level = STEPS[suited].lens;
    if (STEPS[suited].detail !== detail) resize();
  }
  // Movement along the scroll in screens per second, eased over a few frames.
  function pacing(s) {
    const now = performance.now(),
      dt = Math.max(0.004, (now - last[1]) / 1000);
    const moved = dt < 0.25 ? (s - last[0]) / dt : 0;
    speed += (Math.max(-8, Math.min(8, moved)) - speed) * (1 - Math.exp(-dt * 14));
    last = [s, now];
    return Math.abs(speed) < 0.02 ? 0 : speed;
  }
  const busy = () => chapters.some((c) => !c.done);

  function aim(view, path) {
    view.position.set(path.x, path.y, path.z);
    view.rotation.set(path.pitch, path.yaw, path.roll);
    view.fov = path.fov;
    view.updateProjectionMatrix();
    view.updateMatrixWorld();
  }

  // The city from above, on the way to the clouds. The planet takes its
  // place while they cover the frame.
  function drawClimb(s, time, x, y) {
    const { camera: high, sky: overhead } = climb;
    climb.aim(s, camera.aspect, time, x, y);
    if (s < ORBIT) {
      blocks.update(time, 1, 0.45);
      const rainfall = 1 - range(high.position.y, 2, 14);
      drops.visible = rainfall > 0;
      drops.material.uniforms.clock.value = time;
      drops.material.uniforms.amount.value = rainfall;
      // A cloud which fills the frame hides the city completely.
      if (cover(s) < 1) renderer.render(world, high);
    } else {
      planet.draw(s, camera.aspect, time, x, y);
      renderer.clearDepth();
    }
    renderer.render(overhead, high);
  }

  // The glass opens onto the technology core. Only that part is drawn until
  // the camera is close enough for it to fill the frame.
  function drawCore(s, time, x, y, state, mark) {
    const path = coreCamera(s, inner.aspect, x, y),
      through = s < INSIDE;
    aim(inner, path);
    lab.shaft.update(s, inner, path.z > 1.42);
    lab.update(time, { ...state, turn: path.yaw }, inner, frame, mark);
    for (const material of glass) material.stencilWrite = through;
    if (through) renderer.clearDepth();
    // The shaft fills the frame as soon as the camera is inside its opening.
    if (s < DIVE || path.z > 1.42) renderer.render(lab.scene, inner);
    if (through) desk.shatter(renderer, camera, s);
    if (state.part > 0) {
      renderer.clearDepth();
      renderer.render(lab.shaft.scene, inner);
    }
  }

  function drawExhibits(s, time, x, y, state, preview) {
    const { exit } = lab?.shaft || {};
    const from = s < SHOWS[0] && exit && { ...exit, settled: range(s, EXIT - 0.24, SHOWS[0] - 0.12) };
    if (from && s < EXIT) {
      const path = coreCamera(s, inner.aspect, x, y);
      aim(inner, path);
      lab.shaft.update(s, inner, false);
      Object.assign(from, exit);
    } else if (from) Object.assign(from, { x: 0, y: 0, away: 0 });
    exhibits.draw(renderer, camera.aspect, state.slide, time, x, y, from, preview);
  }

  return {
    canvas,
    get busy() {
      return busy();
    },
    // The browser can take the graphics memory back at any time.
    get lost() {
      return renderer.getContext().isContextLost();
    },
    // Whether frames are left out on purpose.
    set calm(value) {
      calm = value;
    },
    get rabat() {
      return planet.mark;
    },
    // Where the visitor is heading. That place is built before the others.
    set heading(scroll) {
      goal = scroll;
    },
    // Whether the frame at this position can be drawn without a pause.
    open(scroll, reduced) {
      const s = reduced ? still(scroll) : scroll;
      return chapters.every((c) => c.done || !needs(c, s));
    },
    // The same for the first frame, or for a place which the visitor jumps to.
    ready(scroll) {
      const s = still(scroll);
      work(20, s);
      return opening() && chapters.every((c) => c.done || (!needs(c, s) && !needs(c, scroll)));
    },
    // What the visitor can do on the desk, and what a pointer finds there.
    desk: { play: desk.play, pick: desk.pick, anchor: desk.anchor },
    hitExhibit(index, x, y) {
      return exhibits?.hitExhibit(index, x, y);
    },
    pick(area, x, y) {
      return lab && area >= 0 ? lab.pick(inner, area, x, y) : -1;
    },
    anchor(area, tool) {
      return lab?.anchor(inner, area, tool);
    },
    draw(scroll, time, x, y, reduced, mark, preview) {
      if (!reduced) measure();
      const s = reduced ? still(scroll) : scroll;
      for (const chapter of chapters) while (!chapter.done && needs(chapter, s)) step(chapter);
      const rush = chapters.some((c) => !c.done && needs(c, goal));
      work(Math.max(5, Math.min(10, quality.pace * 0.3)), rush ? goal : s);
      const state = pose(s);
      renderer.clear();
      if (s < INSIDE) desk.draw(renderer, camera, s, time, reduced, x, y);
      if (s > LEAVE && s < CLEAR) drawClimb(s, time, x, y);
      else if (s >= CLEAR) planet.draw(s, camera.aspect, time, x, y);
      // The exhibition appears at the end of the shaft, which is drawn over it.
      if (s > GLIMPSE && s < DEPART) drawExhibits(s, time, x, y, state, preview);
      if (state.portal > 0 && s < EXIT) drawCore(s, time, x, y, state, mark);
      front.draw(mood(s, camera.aspect), reduced ? 0 : pacing(s));
    },
    dispose() {
      observer.disconnect();
      const resources = new Set();
      const collect = (o) => {
        if (o.isInstancedMesh) o.dispose();
        if (o.geometry) resources.add(o.geometry);
        if (o.material) {
          resources.add(o.material);
          if (o.material.map) resources.add(o.material.map);
          for (const { value } of Object.values(o.material.uniforms || {}))
            if (value?.isTexture) resources.add(value);
        }
      };
      for (const scene of [
        world,
        desk.scene,
        desk.overlay,
        lab?.scene,
        lab?.shaft.scene,
        exhibits?.scene,
        exhibits?.sky,
        climb?.sky,
        planet?.scene,
      ])
        scene?.traverse(collect);
      resources.forEach((o) => o.dispose());
      night?.dispose();
      desk.dispose();
      planet?.dispose();
      front.dispose();
      renderer.dispose();
      // Phones allow only a few of these, and collect old ones late.
      if (!this.lost) renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
