/**
 * Orchestrator. Owns the renderer, the exterior scene, the camera and the
 * three movement modes:
 *
 *   orbit   - looking at the city from outside (default)
 *   walk    - first person on the plaza
 *   inside  - first person in a building's own scene
 *
 * Deliberately NOT react-three-fiber: this is build-once geometry, not UI
 * that re-renders. createCity is called exactly once by CityCanvas.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MODEL_SLOTS } from './models.js';
import { buildEnvironment } from './env.js';
import { buildMaterials, disposeMaterials } from './materials.js';
import { buildWorld, PLAZA_R, RING_R } from './world.js';
import { BUILDERS } from './buildings.js';
import { buildInterior } from './interiors.js';
import { Walker } from './controls.js';
import { collider, tagPickable } from './util.js';
import { disposeTextures } from './textures.js';

const RING = 16;
const DOOR_RANGE = 3.4;

export function createCity(container, districts, handlers = {}) {
  const { onPick = () => {}, onMode = () => {}, onPrompt = () => {}, onReady = () => {} } = handlers;
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- renderer ---------------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 900);
  camera.position.set(0, 26, 46);

  buildEnvironment(scene, renderer);
  const M = buildMaterials();

  /* ---------------- world ---------------- */
  const world = buildWorld(M);
  scene.add(world.group);
  const outsideColliders = world.colliders.slice();

  /* ---------------- districts ---------------- */
  const groups = {};
  const labels = {};
  districts.forEach((d, i) => {
    const theta = -Math.PI / 2 + i * ((Math.PI * 2) / 6);
    const x = Math.cos(theta) * RING;
    const z = Math.sin(theta) * RING;
    const ry = -theta - Math.PI / 2;

    const holder = new THREE.Group();
    holder.position.set(x, 0, z);
    holder.rotation.y = ry;

    const built = BUILDERS[d.id](M);
    holder.add(built.group);
    tagPickable(holder, d.id);
    scene.add(holder);

    const door = built.door.clone();
    holder.updateMatrixWorld(true);
    const doorWorld = holder.localToWorld(door.clone());

    const fw = built.footprint.w, fd = built.footprint.d;
    const aw = Math.abs(fw * Math.cos(ry)) + Math.abs(fd * Math.sin(ry));
    const ad = Math.abs(fw * Math.sin(ry)) + Math.abs(fd * Math.cos(ry));
    collider(outsideColliders, x, z, aw * 0.92, ad * 0.92);

    groups[d.id] = {
      holder,
      pos: new THREE.Vector3(x, 0, z),
      doorWorld,
      facing: ry,
      height: built.height,
    };

    const slot = MODEL_SLOTS[d.id];
    if (slot && slot.url) {
      new GLTFLoader().load(slot.url, (gltf) => {
        holder.remove(built.group);
        const m = gltf.scene;
        m.scale.setScalar(slot.fit.scale || 1);
        m.position.y = slot.fit.y || 0;
        m.rotation.y = slot.fit.rotY || 0;
        m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        holder.add(m);
        tagPickable(holder, d.id);
      }, undefined, () => {});
    }

    const el = document.createElement('div');
    el.className = 'label';
    el.textContent = d.place;
    container.appendChild(el);
    labels[d.id] = el;
  });

  /* ---------------- controls ---------------- */
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enablePan = false;
  controls.minDistance = 10;
  controls.maxDistance = 110;
  controls.minPolarAngle = 0.2;
  controls.maxPolarAngle = 1.45;
  controls.target.set(0, 3, 0);
  controls.autoRotateSpeed = 0.28;

  const walker = new Walker(camera, renderer.domElement);
  walker.controls.addEventListener('unlock', () => {
    if (mode === 'walk') setMode('orbit');
    if (mode === 'inside') onPrompt('Click to look around, or press E at the door to leave');
  });

  /* ---------------- camera moves ---------------- */
  const OVERVIEW = { pos: new THREE.Vector3(0, 26, 46), target: new THREE.Vector3(0, 3, 0) };
  function viewFor(id) {
    const g = groups[id];
    const dir = g.pos.clone().normalize();
    const out = g.pos.clone().add(dir.multiplyScalar(17));
    return { pos: new THREE.Vector3(out.x, 11, out.z), target: g.pos.clone().setY(4) };
  }
  function doorView(id) {
    const g = groups[id];
    const dir = g.pos.clone().normalize();
    const out = g.doorWorld.clone().add(dir.multiplyScalar(5.5));
    return { pos: new THREE.Vector3(out.x, 3.2, out.z), target: g.doorWorld.clone().setY(1.8) };
  }

  function applyOffset(on) {
    const w = window.innerWidth, h = window.innerHeight;
    if (on && w > 620) camera.setViewOffset(w, h, Math.min(470, w) / 2, 0, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  let anim = null;
  function moveTo(view, dur = 1.15, after = null) {
    if (REDUCED) {
      camera.position.copy(view.pos);
      controls.target.copy(view.target);
      anim = null;
      if (after) after();
      return;
    }
    // wall-clock timing: frame-rate independent, so a slow GPU or a
    // throttled tab cannot stretch the move into a crawl
    anim = {
      fromP: camera.position.clone(), fromT: controls.target.clone(),
      toP: view.pos.clone(), toT: view.target.clone(),
      start: performance.now(), dur: dur * 1000, after,
    };
  }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /* ---------------- modes ---------------- */
  let mode = 'orbit';
  let selected = null;
  let active = true;
  let disposed = false;
  let inside = null;          // { id, interior }
  const interiors = {};
  let activeScene = scene;

  function setMode(next) {
    if (mode === next) return;
    mode = next;
    controls.enabled = next === 'orbit';
    if (next === 'orbit') {
      walker.disable();
      activeScene = scene;
      onPrompt(null);
    }
    Object.values(labels).forEach((l) => { l.style.display = next === 'orbit' ? '' : 'none'; });
    onMode(next);
  }

  function startWalk() {
    if (mode === 'inside') return;
    setMode('walk');
    const spawn = new THREE.Vector3(0, 0, PLAZA_R - 6);
    walker.enable(outsideColliders, { kind: 'circle', x: 0, z: 0, r: RING_R - 2 }, spawn, Math.PI);
    walker.lock();
    applyOffset(false);
  }

  function enter(id) {
    if (!groups[id] || mode === 'inside') return;
    const go = () => {
      if (!interiors[id]) interiors[id] = buildInterior(M, id);
      const it = interiors[id];
      if (!it) return;
      inside = { id, interior: it };
      activeScene = it.scene;
      setMode('inside');
      const half = it.size;
      walker.enable(
        it.colliders,
        { kind: 'rect', minX: -half.w / 2 + 0.6, maxX: half.w / 2 - 0.6, minZ: -half.d / 2 + 0.6, maxZ: half.d / 2 - 0.6 },
        it.spawn,
        Math.PI
      );
      walker.lock();
      onPrompt('WASD to move, mouse to look. Press E at the door to leave.');
    };
    if (mode === 'walk') go();
    else {
      setMode('orbit');
      moveTo(doorView(id), 0.9, go);
    }
  }

  function exit() {
    if (mode !== 'inside' || !inside) return;
    const id = inside.id;
    inside = null;
    activeScene = scene;
    setMode('orbit');
    selected = id;
    applyOffset(true);
    const g = groups[id];
    const dir = g.pos.clone().normalize();
    camera.position.copy(g.doorWorld.clone().add(dir.multiplyScalar(4)).setY(3));
    controls.target.copy(g.pos.clone().setY(4));
    moveTo(viewFor(id), 0.9);
  }

  /* ---------------- picking ---------------- */
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  const centre = new THREE.Vector2(0, 0);
  let hovered = null;
  let hasPointer = false;

  function pick(coords, target) {
    ray.setFromCamera(coords, camera);
    const hits = ray.intersectObjects(target.children, true);
    for (const h of hits) {
      if (h.object.userData.did && h.distance < 60) return h.object.userData;
    }
    return null;
  }

  renderer.domElement.addEventListener('pointermove', (e) => {
    ptr.x = (e.clientX / window.innerWidth) * 2 - 1;
    ptr.y = -(e.clientY / window.innerHeight) * 2 + 1;
    hasPointer = true;
  });
  renderer.domElement.addEventListener('pointerleave', () => { hasPointer = false; hovered = null; });

  renderer.domElement.addEventListener('click', (e) => {
    if (mode === 'orbit') {
      ptr.x = (e.clientX / window.innerWidth) * 2 - 1;
      ptr.y = -(e.clientY / window.innerHeight) * 2 + 1;
      const hit = pick(ptr, scene);
      if (hit) onPick(hit.did);
    } else if (mode === 'inside') {
      if (!walker.locked) { walker.lock(); return; }
      const hit = pick(centre, activeScene);
      if (hit && hit.exhibit) {
        onPick(hit.did);
        walker.controls.unlock(); // let them read the panel
      }
    } else if (mode === 'walk' && !walker.locked) {
      walker.lock();
    }
  });

  const onKey = (e) => {
    if (e.code === 'KeyE') {
      if (mode === 'inside') {
        const o = walker.object.position;
        if (o.z > inside.interior.exitZ - 2.6) exit();
      } else if (mode === 'walk' && nearDoor) {
        enter(nearDoor);
      }
    }
    if (e.code === 'Escape' && mode === 'walk') setMode('orbit');
  };
  window.addEventListener('keydown', onKey);

  let nearDoor = null;
  let idle = 0;
  controls.addEventListener('start', () => { idle = 0; controls.autoRotate = false; });

  /* ---------------- loop ---------------- */
  const v = new THREE.Vector3();
  let last = performance.now();
  function frame(now) {
    if (disposed) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    requestAnimationFrame(frame);
    if (!active) return;

    if (mode === 'orbit') {
      if (anim) {
        const t = Math.min((now - anim.start) / anim.dur, 1);
        const k = ease(t);
        camera.position.lerpVectors(anim.fromP, anim.toP, k);
        controls.target.lerpVectors(anim.fromT, anim.toT, k);
        if (t >= 1) { const a = anim.after; anim = null; if (a) a(); }
      } else if (!selected && !REDUCED) {
        idle += dt;
        if (idle > 5) controls.autoRotate = true;
      }

      if (hasPointer && !anim) {
        const hit = pick(ptr, scene);
        const id = hit ? hit.did : null;
        if (id !== hovered) {
          hovered = id;
          renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
        }
      }

      // project labels, then hide whichever of an overlapping pair is further away
      const placed = [];
      const order = districts
        .map((d) => ({ d, dist: camera.position.distanceTo(groups[d.id].pos) }))
        .sort((a, b) => a.dist - b.dist);
      for (const { d } of order) {
        const g = groups[d.id];
        const want = hovered === d.id || selected === d.id ? 0.45 : 0;
        g.holder.position.y += (want - g.holder.position.y) * Math.min(dt * 9, 1);
        const el = labels[d.id];
        v.copy(g.pos).setY(g.height + 1.4).project(camera);
        if (v.z > 1) { el.style.opacity = '0'; continue; }
        const sx = (v.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (-v.y * 0.5 + 0.5) * window.innerHeight;
        const clash = placed.some((p2) => Math.abs(p2.x - sx) < 130 && Math.abs(p2.y - sy) < 26);
        if (clash && hovered !== d.id && selected !== d.id) { el.style.opacity = '0'; continue; }
        placed.push({ x: sx, y: sy });
        el.style.left = sx + 'px';
        el.style.top = sy + 'px';
        el.style.opacity = selected && selected !== d.id ? '0.25' : '1';
        el.classList.toggle('hot', hovered === d.id || selected === d.id);
      }
      controls.update();
    } else {
      walker.update(dt);
      const p = walker.object.position;

      if (mode === 'walk') {
        let best = null, bestD = DOOR_RANGE;
        for (const d of districts) {
          const dist = Math.hypot(p.x - groups[d.id].doorWorld.x, p.z - groups[d.id].doorWorld.z);
          if (dist < bestD) { bestD = dist; best = d.id; }
        }
        if (best !== nearDoor) {
          nearDoor = best;
          const d = districts.find((x) => x.id === best);
          onPrompt(best ? 'Press E to enter ' + d.place : null);
        }
      } else if (mode === 'inside') {
        const atDoor = p.z > inside.interior.exitZ - 2.6;
        const hit = walker.locked ? pick(centre, activeScene) : null;
        if (atDoor) onPrompt('Press E to step outside');
        else if (hit && hit.exhibit) onPrompt('Click to read');
        else onPrompt(null);
      }
    }

    renderer.render(activeScene, camera);
  }

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    applyOffset(!!selected && mode === 'orbit');
  }
  window.addEventListener('resize', onResize);

  renderer.compile(scene, camera);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
  onReady();

  /* ---------------- api ---------------- */
  const api = {
    flyTo(id) {
      if (!groups[id] || mode !== 'orbit') return;
      selected = id;
      controls.autoRotate = false;
      applyOffset(true);
      moveTo(viewFor(id));
    },
    reset() {
      if (mode !== 'orbit') { setMode('orbit'); }
      selected = null;
      applyOffset(false);
      moveTo(OVERVIEW);
    },
    enter,
    exit,
    startWalk,
    stopWalk() { if (mode === 'walk') setMode('orbit'); },
    getMode: () => mode,
    setActive(v2) {
      active = v2;
      Object.values(labels).forEach((l) => { l.style.display = v2 && mode === 'orbit' ? '' : 'none'; });
      if (!v2 && mode !== 'orbit') setMode('orbit');
    },
    dispose() {
      disposed = true;
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKey);
      walker.dispose();
      controls.dispose();
      Object.values(labels).forEach((l) => l.remove());
      const killScene = (s) => s.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((mt) => mt && mt.dispose());
        }
      });
      killScene(scene);
      Object.values(interiors).forEach((it) => it && killScene(it.scene));
      disposeMaterials(M);
      disposeTextures();
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    },
  };
  return api;
}
