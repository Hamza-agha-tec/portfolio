import * as T from 'three';
import { PROJECTS } from '../../content/projects.js';
import { retro } from './retro.js';
import { core } from './core.js';
import { gallery } from './gallery.js';
import { airmail } from './mail.js';
import { lens } from './lens.js';
import { mood } from './mood.js';
import { governor, STEPS } from './quality.js';
import {
  CONTACT,
  coreCamera,
  DEPART,
  DIVE,
  EXIT,
  GLIMPSE,
  INSIDE,
  LEAVE,
  LENGTH,
  MOUTH,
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
  const camera = new T.PerspectiveCamera(40, 1, 0.06, 84),
    inner = new T.PerspectiveCamera(42, 1, 0.4, 170);
  camera.rotation.order = inner.rotation.order = 'YXZ';
  const canvas = renderer.domElement;
  const front = lens(renderer);

  // Everything is built in small steps, so the page answers all the time. The desk comes
  // first, and later chapters follow while the introduction plays. A builder pauses
  // between parts, and hands over a test when it has to wait for its shaders.
  let desk, lab, exhibits, mail;
  let pause = null; // Says whether the GPU has caught up, while it has to
  const programs = new Set(); // Shaders which have been used before
  const glass = []; // Materials which are drawn through the display
  const frame = new T.Vector2();
  const chapters = [
    {
      from: 0,
      to: LENGTH,
      job: (function* () {
        const lenses = front.parts;
        // The GPU prepares these while the desk is built.
        // Without the flush they would only be sent to it with the next picture.
        const early = (scene) => {
          scene.traverse((part) => part.material && compiled(part, camera, scene));
          renderer.getContext().flush();
        };
        for (const scene of lenses) {
          early(scene);
          yield;
        }
        const place = yield* retro(early);
        yield* shaders(camera, place.scene, place.overlay, place.casting, ...lenses);
        const shadows = place.prepare(renderer, camera.aspect);
        while (!shadows.next().done) {
          finished();
          yield;
        }
        finished();
        yield;
        for (const scene of [place.scene, ...lenses])
          yield* warm([scene], camera, () => paint(scene, camera));
        desk = place;
      })(),
    },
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
        yield* opened();
        yield* shaders(inner, machine.scene, shaft.scene);
        aim(inner, coreCamera(8.2, camera.aspect));
        machine.update(0, { ...pose(8.2), turn: 0 }, inner, frame);
        yield* warm([machine.scene], inner, () => renderer.render(machine.scene, inner));
        shaft.update(MOUTH, inner, false);
        yield* warm([shaft.scene], inner, () => renderer.render(shaft.scene, inner));
        // The display breaks into pieces on the way to this chapter.
        yield* warm([desk.overlay], camera, () => paint(desk.overlay, camera));
        lab = machine;
      })(),
    },
    {
      from: GLIMPSE,
      to: DEPART,
      job: (function* () {
        const show = yield* gallery();
        yield;
        for (let i = 0; i < SHOWS.length; i++) {
          yield* show.prepare(i);
          yield;
        }
        yield* opened();
        yield* shaders(show.camera, show.sky, show.scene);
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
      from: CONTACT - 0.7,
      to: LENGTH,
      job: (function* () {
        const letter = yield* airmail();
        yield* opened();
        yield* shaders(letter.camera, letter.scene);
        const from = { x: 0.5, y: 0.5, wide: 0.5 };
        const paint = () => letter.draw(renderer, camera.aspect, LENGTH, 0, 0, 0, from);
        yield* warm([letter.scene], letter.camera, paint);
        mail = letter;
      })(),
    },
  ];

  // Some scenes are not drawn to the screen. Their shaders depend on where they are drawn.
  const into = (scene) => renderer.setRenderTarget(scene.userData.target || null);
  function paint(scene, view) {
    into(scene);
    renderer.render(scene, view);
    renderer.setRenderTarget(null);
  }
  function compiled(part, view, scene) {
    into(scene);
    const materials = renderer.compile(part, view, scene);
    renderer.setRenderTarget(null);
    return () => {
      for (const material of materials)
        if (!renderer.properties.get(material).currentProgram.isReady()) return false;
      return true;
    };
  }
  // Until the desk is there, the GPU works on nothing else.
  function* opened() {
    if (!desk) yield () => !!desk;
  }
  // The same for whole scenes, one part in each step.
  function* shaders(view, ...scenes) {
    const tests = [];
    for (const scene of scenes) {
      const parts = [];
      scene.traverse((part) => part.material && parts.push(part));
      for (const part of parts) {
        tests.push(compiled(part, view, scene));
        yield;
      }
    }
    yield () => tests.every((done) => done());
  }
  // Nothing more is built until the GPU has done everything it was given so far.
  function finished() {
    const gl = renderer.getContext(),
      mark = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!mark) return;
    gl.flush();
    pause = () => gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.UNSIGNALED;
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
      if (!programs.has(currentProgram)) finished();
      programs.add(currentProgram);
      yield;
    }
  }
  function step(chapter) {
    chapter.begun = true;
    const next = chapter.job.next();
    chapter.done = next.done;
    chapter.wait = next.value;
  }
  const needs = (chapter, s) => s >= chapter.from && s <= chapter.to;
  // Spend a few milliseconds on the chapter which is needed next. While that one waits for
  // its shaders, another one goes on.
  function work(milliseconds, s) {
    const end = performance.now() + milliseconds;
    if (pause && !pause()) return;
    pause = null;
    for (const chapter of chapters) if (chapter.wait?.()) chapter.wait = null;
    const able = (c) => !c.done && !c.wait;
    while (!pause && performance.now() < end) {
      // Nothing comes before the desk, except while the GPU prepares its shaders.
      const free = desk || chapters[0].wait;
      const next = chapters.find((c) => able(c) && needs(c, s)) || (free && chapters.find(able));
      if (!next) return;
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

  let goal = 0,
    covered = false,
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

  // On the way out the desk is drawn first, with the exhibition behind the glass. The
  // display closes over it with the same blocks which flew apart at the start.
  function drawReturn(s, time, x, y, state) {
    const gl = renderer.getContext(),
      { stencil } = renderer.state.buffers;
    renderer.clearDepth();
    // Only the display lets the exhibition through. Its materials know nothing of it.
    stencil.setTest(true);
    stencil.setFunc(gl.EQUAL, 1, 0xff);
    stencil.setOp(gl.KEEP, gl.KEEP, gl.KEEP);
    stencil.setLocked(true);
    drawExhibits(s, time, x, y, state, false);
    stencil.setLocked(false);
    stencil.setTest(false);
    desk.shatter(renderer, camera, s);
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
      // Until the first picture nothing moves which longer steps could disturb.
      work(desk ? 20 : 40, s);
      return chapters.every((c) => c.done || (!needs(c, s) && !needs(c, scroll)));
    },
    // What the visitor can do on the desk, and what a pointer finds there. It is there as
    // soon as the first frame can be drawn.
    get desk() {
      return desk;
    },
    hitMail(x, y) {
      return mail?.hit(x, y);
    },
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
      // Hamza OS covers the whole picture, so the last one stays behind it.
      const hidden = covered;
      covered = state.desktop === 1;
      if (covered && hidden) {
        quality.pause();
        desk.play.step(time, s, reduced);
        return;
      }
      renderer.clear();
      if (s < INSIDE || s > LEAVE) desk.draw(renderer, camera, s, time, reduced, x, y);
      if (s > LEAVE && s < DEPART) drawReturn(s, time, x, y, state);
      if (s > CONTACT - 0.7) mail.draw(renderer, camera.aspect, s, time, x, y, desk.glass());
      // The exhibition appears at the end of the shaft, which is drawn over it.
      if (s > GLIMPSE && s <= LEAVE) drawExhibits(s, time, x, y, state, preview);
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
        desk?.scene,
        desk?.overlay,
        lab?.scene,
        lab?.shaft.scene,
        exhibits?.scene,
        exhibits?.sky,
        mail?.scene,
      ])
        scene?.traverse(collect);
      resources.forEach((o) => o.dispose());
      desk?.dispose();
      front.dispose();
      renderer.dispose();
      // Phones allow only a few of these, and collect old ones late.
      if (!this.lost) renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
