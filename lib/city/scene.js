export { loadActors } from './character.js';
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildEnvironment } from './env.js';
import { buildMaterials } from './materials.js';
import { buildWorld } from './world.js';
import { BUILDERS } from './buildings.js';
import { buildInterior } from './interiors.js';
import { Walker } from './controls.js';
import { batch } from './geometry.js';
import { PLAN, START } from './plan.js';
import { MODEL_SLOTS } from './models.js';
import { disposeTextures } from './textures.js';

function release(root) {
  const materials = new Set();
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.shadow) o.shadow.dispose();
    o.skeleton?.dispose();
    if (o.material) for (const m of [o.material].flat()) materials.add(m);
  });
  for (const m of materials) {
    for (const prop of Object.values(m)) if (prop?.isTexture) prop.dispose();
    m.dispose();
  }
  root.background?.dispose();
  root.environment?.dispose();
}

export function createCity(host, districts, notify, actors) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!context) throw Error('WebGL unavailable');
  const renderer = new T.WebGLRenderer({ canvas, context });
  host.appendChild(canvas);
  const camera = new T.PerspectiveCamera(62, 1, 0.06, 280);
  const scene = new T.Scene();
  const quality =
    innerWidth > 820 &&
    !/swiftshader|llvmpipe/i.test(
      context.getExtension('WEBGL_debug_renderer_info') ? context.getParameter(0x9246) : ''
    );
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = quality;
  renderer.shadowMap.needsUpdate = true;
  renderer.setPixelRatio(quality ? Math.min(1.5, devicePixelRatio) : Math.min(1, 1280 / innerWidth));
  const controller = new AbortController();
  const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: controller.signal });
  const orbit = new OrbitControls(camera, canvas);
  orbit.enabled = false;
  orbit.enablePan = false;
  orbit.minDistance = 25;
  orbit.maxDistance = 83;
  orbit.maxPolarAngle = 1.26;
  const walker = new Walker(camera, actors[0]);
  // A cached shadow map must not contain a frozen silhouette of the moving player.
  if (!quality)
    walker.actor.root.traverse((o) => {
      o.castShadow = false;
    });
  const rooms = {},
    landmarks = [],
    doors = {};
  let active = scene,
    district = null,
    overview = false,
    paused = false,
    disposed = false;
  let prompt = null,
    request = 0,
    time = 0,
    last = 0,
    drag = null,
    M,
    world;
  const ray = new T.Raycaster(),
    vector = new T.Vector3();
  const mapArrow = host.parentNode.querySelector('[data-player]');
  let arrowPose;
  const zoom = (amount) => {
    if (!overview && !paused) walker.zoom(amount);
  };
  const controls = {
    dispose,
    enter,
    exit,
    overview: toggleOverview,
    restart() {
      outside();
    },
    pause(value) {
      paused = value;
      walker.resetInput();
      drag = null;
      orbit.enabled = overview && !paused;
    },
    stick(x, y) {
      walker.stick = { x, y };
    },
    jump() {
      walker.leap();
    },
    interact() {
      if (!paused && prompt) activate(prompt);
    },
    changeView() {
      if (overview) {
        toggleOverview();
        return;
      }
      walker.firstPerson = !walker.firstPerson;
      walker.look(0, 0);
      walker.follow();
      canvas.style.cursor = walker.firstPerson ? 'crosshair' : 'grab';
      notify.view(walker.firstPerson);
    },
  };

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(request);
    controller.abort();
    orbit.dispose();
    release(scene);
    Object.values(rooms).forEach((r) => release(r.scene));
    disposeTextures();
    renderer.dispose();
    host.replaceChildren();
  }

  function marker(target, title) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'waypoint';
    button.textContent = title;
    if (target.project != null) {
      button.classList.add('exhibitPin');
      button.setAttribute('aria-label', 'View ' + title);
      button.dataset.number = String(target.project + 1).padStart(2, '0');
    }
    button.hidden = true;
    listen(button, 'click', () => activate(target));
    host.appendChild(button);
    return button;
  }

  function build(d) {
    const { x, z, turn } = PLAN[d.id];
    const built = BUILDERS[d.id](M);
    const group = batch(built.group);
    group.userData.did = d.id;
    group.position.set(x, 0, z);
    group.rotation.y = (turn * Math.PI) / 2;
    scene.add(group);
    const point = group.localToWorld(built.door.clone());
    const target = { id: d.id, point, title: d.place, action: 'Enter', group, height: built.height };
    target.marker = marker(target, d.place);
    doors[d.id] = target;
    landmarks.push(group);
    const slot = MODEL_SLOTS[d.id];
    if (slot?.url)
      import('three/examples/jsm/loaders/GLTFLoader.js').then(({ GLTFLoader }) => {
        if (disposed) return;
        new GLTFLoader().load(slot.url, ({ scene: model }) => {
          if (disposed) {
            release(model);
            return;
          }
          model.scale.setScalar(slot.fit.scale);
          model.position.y = slot.fit.y;
          model.rotation.y = slot.fit.rotY;
          model.traverse((o) => {
            if (o.isMesh) o.castShadow = o.receiveShadow = true;
          });
          group.children.forEach((o) => o.geometry.dispose());
          group.clear().add(model);
          renderer.shadowMap.needsUpdate = true;
        });
      });
  }

  function setPrompt(next) {
    if (next === prompt) return;
    prompt = next;
    notify.prompt(next ? next.action + ' ' + next.title : null);
  }

  function state() {
    orbit.enabled = overview && !paused;
    walker.resetInput();
    setPrompt(null);
    for (const b of host.querySelectorAll('button')) b.hidden = true;
    canvas.style.cursor = walker.firstPerson ? 'crosshair' : 'grab';
    notify.location({ id: district, overview });
  }

  function outside(id) {
    active = scene;
    district = null;
    overview = false;
    scene.fog.density = 0.0085;
    const door = doors[id];
    const yaw = door ? door.group.rotation.y + Math.PI : 0;
    const p = door?.point || START;
    // Leave enough space behind the player for the camera to clear the portico.
    const step = door ? 2.65 : 0;
    walker.spawn(scene, p.x - Math.sin(yaw) * step, p.z - Math.cos(yaw) * step, yaw, world.colliders);
    state();
  }

  function enter(id) {
    if (!doors[id]) return;
    if (!rooms[id]) {
      const room = buildInterior(M, id);
      room.targets = room.exhibits.map((obj) => {
        const target = {
          id,
          point: obj.position,
          action: 'View',
          title: obj.userData.title,
          project: obj.userData.project,
        };
        target.marker = marker(target, target.title);
        return target;
      });
      room.exit = {
        point: new T.Vector3(0, 0, room.exitZ),
        action: 'Leave',
        title: doors[id].title,
        exit: true,
      };
      room.exit.marker = marker(room.exit, 'Exit');
      rooms[id] = room;
    }
    const room = rooms[id];
    active = room.scene;
    district = id;
    overview = false;
    walker.spawn(active, room.spawn.x, room.spawn.z, 0, room.colliders, room.size);
    state();
  }
  function exit() {
    if (district) outside(district);
  }
  function toggleOverview() {
    if (district) outside(district);
    overview = !overview;
    scene.fog.density = overview ? 0.006 : 0.0085;
    if (overview) {
      camera.position.set(0, 61, 34);
      orbit.target.set(0, 0, 0);
      orbit.update();
    } else walker.follow();
    state();
  }

  function activate(target) {
    if (target.exit) exit();
    else if (district) notify.open(district, target.project);
    else enter(target.id);
  }

  function targets() {
    const room = rooms[district];
    const list = room ? [...room.targets, room.exit] : Object.values(doors);
    const placed = [];
    let near = null,
      best = Infinity;
    for (const target of list) {
      const { point, marker } = target;
      const distance = point.distanceTo(walker.position);
      const range = target.exit ? 1.6 : room ? 3.1 : 2.35;
      if (!overview && distance < range && distance < best) {
        near = target;
        best = distance;
      }
      if (overview) vector.copy(target.group.position).setY(target.height * 0.58);
      else
        vector
          .copy(point)
          .setY(
            target.exit
              ? 2.48
              : room
                ? target.project != null
                  ? target.project > 2
                    ? 3.23
                    : 3.74
                  : 2.28
                : target.id === 'projects'
                  ? 5.54
                  : 5.7
          );
      vector.project(camera);
      const x = ((vector.x + 1) * innerWidth) / 2,
        y = ((1 - vector.y) * innerHeight) / 2;
      const edge = target.project != null ? 28 : target.title.length > 16 ? 98 : 68;
      const hide =
        vector.z > 1 ||
        vector.z < 0 ||
        x < edge ||
        x > innerWidth - edge ||
        y < 114 ||
        y > innerHeight - 92 ||
        (!overview && (distance < range || (!room && distance > 27))) ||
        placed.some(
          (pt) => Math.abs(pt.x - x) < (target.project != null ? 50 : 145) && Math.abs(pt.y - y) < 41
        );
      if (marker.hidden !== hide) marker.hidden = hide;
      if (!hide) {
        placed.push({ x, y });
        const transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-100%)';
        if (target.transform !== transform) {
          marker.style.transform = transform;
          target.transform = transform;
        }
      }
    }
    setPrompt(near);
  }

  function frame(now) {
    if (disposed) return;
    request = requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.25));
    last = now;
    if (paused || document.hidden) return;
    time += dt;
    if (!overview) {
      // Bound the displacement per collision check even when a frame takes a long time.
      const count = Math.max(1, Math.ceil(dt * 30));
      for (let i = 0; i < count; i++) walker.update(dt / count, time);
    }
    if (!district && !reduced) world.update(time, dt, walker.position);
    if (district && !reduced) rooms[district].update?.(time);
    camera.updateMatrixWorld();
    targets();
    if (mapArrow && !district) {
      const pose =
        'translate(' +
        walker.position.x.toFixed(2) +
        ' ' +
        walker.position.z.toFixed(2) +
        ') rotate(' +
        Math.round((-walker.yaw * 180) / Math.PI) +
        ')';
      if (arrowPose !== pose) {
        mapArrow.setAttribute('transform', pose);
        arrowPose = pose;
      }
    }
    renderer.render(active, camera);
  }

  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.fov = innerWidth < 620 ? 74 : 62;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  }

  function pointerUp(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const click = drag.movement < 6;
    drag = null;
    if (paused || !click) return;
    ray.setFromCamera({ x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }, camera);
    const objects = district ? [...rooms[district].exhibits, rooms[district].door] : landmarks;
    const hit = ray.intersectObjects(objects, true)[0];
    if (!hit) return;
    if (hit.object.userData.exit) {
      exit();
      return;
    }
    let obj = hit.object;
    while (obj && !obj.userData.did) obj = obj.parent;
    if (!obj) return;
    if (district) notify.open(district, obj.userData.project);
    else enter(obj.userData.did);
  }

  try {
    resize();
    buildEnvironment(scene, quality);
    M = buildMaterials(scene.environment);
    world = buildWorld(M, actors);
    scene.add(world.group);
    districts.forEach(build);
    outside();
    world.update(0, 0);
    listen(window, 'resize', resize);
    listen(window, 'blur', () => {
      walker.resetInput();
      drag = null;
    });
    listen(canvas, 'webglcontextlost', notify.error);
    listen(canvas, 'wheel', (e) => zoom(Math.sign(e.deltaY) * 0.36));
    listen(canvas, 'pointerdown', (e) => {
      if (paused || e.button !== 0) return;
      if (document.activeElement?.matches('button')) document.activeElement.blur();
      canvas.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId, movement: 0 };
    });
    listen(canvas, 'pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId || paused) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      drag.movement += Math.abs(dx) + Math.abs(dy);
      if (!overview) walker.look(dx, dy);
      drag.x = e.clientX;
      drag.y = e.clientY;
    });
    listen(canvas, 'pointerup', pointerUp);
    listen(canvas, 'pointercancel', () => {
      drag = null;
    });
    listen(window, 'keydown', (e) => {
      if (paused || overview || e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.code === 'Space' && e.target.closest?.('button')) return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (!e.repeat && e.code === 'KeyE') controls.interact();
      if (!e.repeat && e.code === 'Space') walker.leap();
      walker.keys.add(e.code);
    });
    listen(window, 'keyup', (e) => walker.keys.delete(e.code));
    frame(performance.now());
    return controls;
  } catch (err) {
    dispose();
    throw err;
  }
}
