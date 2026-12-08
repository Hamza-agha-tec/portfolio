/**
 * Imperative three.js scene. Mounted once by components/CityCanvas.js.
 *
 * Deliberately NOT react-three-fiber: this is geometry construction that runs
 * once, not UI that re-renders. JSX would add churn and no benefit here.
 *
 * createCity(container, districts, onPick) -> { flyTo, reset, setActive, dispose }
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MODEL_SLOTS } from './models.js';

export function createCity(container, districts, onPick){


  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = container;
  const RADIUS = 17.5;

  /* ---------- renderer, scene, camera ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x2b3d46, 48, 165);

  const camera = new THREE.PerspectiveCamera(46, window.innerWidth/window.innerHeight, 0.5, 600);
  camera.position.set(0, 25, 41);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enablePan = false;
  controls.minDistance = 9;
  controls.maxDistance = 80;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = 1.42;
  controls.target.set(0, 2, 0);
  controls.autoRotateSpeed = 0.32;

  /* ---------- sky ---------- */
  (function sky(){
    const c = document.createElement('canvas'); c.width = 4; c.height = 512;
    const g = c.getContext('2d').createLinearGradient(0,0,0,512);
    g.addColorStop(0.00,'#0c151b');
    g.addColorStop(0.45,'#22343d');
    g.addColorStop(0.78,'#5c6f70');
    g.addColorStop(1.00,'#a9825a');
    const ctx = c.getContext('2d'); ctx.fillStyle = g; ctx.fillRect(0,0,4,512);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(360, 32, 24),
      new THREE.MeshBasicMaterial({ map:tex, side:THREE.BackSide, fog:false })
    );
    scene.add(dome);
  })();

  /* ---------- light ---------- */
  scene.add(new THREE.HemisphereLight(0x9ec3d4, 0x4b3b2d, 0.6));
  const sun = new THREE.DirectionalLight(0xffd7a3, 1.35);
  sun.position.set(20, 24, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.bias = -0.0009;
  const sc = sun.shadow.camera;
  sc.left = -38; sc.right = 38; sc.top = 38; sc.bottom = -38; sc.near = 1; sc.far = 90;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x4e90a0, 0.4);
  fill.position.set(-16, 10, -14);
  scene.add(fill);

  /* ---------- materials ---------- */
  const M = {
    sand:   new THREE.MeshStandardMaterial({ color:0xd6c3a2, roughness:0.92 }),
    sand2:  new THREE.MeshStandardMaterial({ color:0xc2ad8c, roughness:0.95 }),
    water:  new THREE.MeshStandardMaterial({ color:0x18333d, roughness:0.22, metalness:0.1 }),
    teal:   new THREE.MeshStandardMaterial({ color:0x3e9b90, roughness:0.35 }),
    dark:   new THREE.MeshStandardMaterial({ color:0x3b3630, roughness:0.8 }),
    glow:   new THREE.MeshStandardMaterial({ color:0xffcf88, emissive:0xe9a33c, emissiveIntensity:1.1, roughness:0.5 }),
    leaf:   new THREE.MeshStandardMaterial({ color:0x4f7a53, roughness:0.85 }),
    trunk:  new THREE.MeshStandardMaterial({ color:0x6b5540, roughness:0.9 })
  };
  const box = (w,h,d,r=0.22) => new RoundedBoxGeometry(w,h,d,3,r);
  function mesh(geo, mat, x=0, y=0, z=0){
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x,y,z); m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  const shade = (hex, f) => new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex).multiplyScalar(f), roughness:0.88
  });

  function windows(group, pts, w=0.5, h=0.7){
    pts.forEach(p => group.add(mesh(box(w,h,0.14,0.06), M.glow, p[0], p[1], p[2])));
  }
  function palm(x, z, s=1){
    const g = new THREE.Group();
    const t = mesh(new THREE.CylinderGeometry(0.13*s, 0.2*s, 3.3*s, 8), M.trunk, 0, 1.65*s, 0);
    g.add(t);
    for (let i=0;i<6;i++){
      const f = mesh(new THREE.ConeGeometry(0.34*s, 2.1*s, 6), M.leaf, 0, 3.5*s, 0);
      f.rotation.set(Math.PI*0.42, 0, 0);
      f.rotation.y = (i/6)*Math.PI*2;
      const pivot = new THREE.Group(); pivot.rotation.y = (i/6)*Math.PI*2;
      const frond = mesh(new THREE.ConeGeometry(0.3*s, 2.2*s, 6), M.leaf, 0.85*s, 3.35*s, 0);
      frond.rotation.z = Math.PI*0.62;
      pivot.add(frond); g.add(pivot);
    }
    g.position.set(x, 0, z);
    return g;
  }

  /* ---------- district builders ---------- */
  function riad(tone){
    const g = new THREE.Group();
    g.add(mesh(box(6.4,4.2,6.4,0.3), shade(tone,1.0), 0, 2.1, 0));
    g.add(mesh(box(6.9,0.4,6.9,0.14), shade(tone,0.82), 0, 4.35, 0));
    g.add(mesh(box(4.2,2.4,4.2,0.26), shade(tone,1.08), 0, 5.7, 0));
    g.add(mesh(box(4.6,0.34,4.6,0.12), shade(tone,0.8), 0, 7.05, 0));
    g.add(mesh(box(1.3,2.2,0.4,0.1), M.dark, 0, 1.1, 3.25));
    g.add(mesh(new THREE.CylinderGeometry(0.66,0.66,0.4,20,1,false,0,Math.PI), M.dark, 0, 2.2, 3.25));
    windows(g, [[-2.1,2.6,3.25],[2.1,2.6,3.25],[-1.3,5.8,2.2],[1.3,5.8,2.2],[3.25,2.6,-1.6]]);
    g.add(mesh(new THREE.CylinderGeometry(1.1,1.1,0.18,24), M.teal, 0, 0.1, 4.6));
    g.add(palm(3.4,4.2,0.8));
    return g;
  }
  function workshop(tone){
    const g = new THREE.Group();
    g.add(mesh(box(5.2,6.6,4.4,0.26), shade(tone,1.0), -1.4, 3.3, 0));
    g.add(mesh(box(3.6,4.4,3.8,0.24), shade(tone,0.88), 2.6, 2.2, 0.4));
    g.add(mesh(box(2.4,2.6,2.4,0.2), shade(tone,1.12), 1.1, 1.3, -2.9));
    for (let i=0;i<3;i++){
      const saw = mesh(box(1.5,1.5,4.4,0.1), shade(tone,0.72), -3.1 + i*1.6, 7.0, 0);
      saw.rotation.z = Math.PI/4; g.add(saw);
    }
    g.add(mesh(new THREE.CylinderGeometry(0.34,0.42,3.2,12), shade(tone,0.6), -3.3, 8.0, 1.5));
    windows(g, [[-1.4,2.4,2.3],[-1.4,4.4,2.3],[0.4,2.4,2.3],[2.6,2.0,2.35],[4.45,2.4,0.4]], 0.6, 0.85);
    return g;
  }
  function observatory(tone){
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(2.6,3.0,1.2,28), shade(tone,0.8), 0, 0.6, 0));
    g.add(mesh(new THREE.CylinderGeometry(1.85,2.15,7.4,28), shade(tone,1.0), 0, 4.9, 0));
    g.add(mesh(new THREE.CylinderGeometry(2.3,2.3,0.4,28), shade(tone,0.78), 0, 8.7, 0));
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.15, 28, 14, 0, Math.PI*2, 0, Math.PI/2), shade(tone,1.18));
    dome.position.y = 8.9; dome.castShadow = true; g.add(dome);
    const ring = mesh(new THREE.TorusGeometry(2.9, 0.1, 10, 48), M.teal, 0, 8.9, 0);
    ring.rotation.set(Math.PI*0.42, 0, Math.PI*0.1); g.add(ring);
    g.add(mesh(new THREE.SphereGeometry(0.34, 16, 12), M.glow, 0, 11.25, 0));
    for (let i=0;i<7;i++){
      const a = i*0.9, y = 1.9 + i*0.85;
      windows(g, [[Math.sin(a)*1.95, y, Math.cos(a)*1.95]], 0.42, 0.62);
    }
    return g;
  }
  function souk(tone){
    const g = new THREE.Group();
    g.add(mesh(box(9.0,3.2,5.0,0.24), shade(tone,1.0), 0, 1.6, 0));
    g.add(mesh(box(9.5,0.36,5.5,0.12), shade(tone,0.8), 0, 3.4, 0));
    for (let i=0;i<4;i++){
      const x = -3.3 + i*2.2;
      g.add(mesh(new THREE.CylinderGeometry(0.22,0.22,2.4,12), shade(tone,0.86), x, 1.2, 2.6));
      const arch = mesh(new THREE.TorusGeometry(0.85,0.2,10,24,Math.PI), shade(tone,0.86), x+1.1, 2.4, 2.6);
      g.add(arch);
    }
    for (let i=0;i<3;i++){
      const x = -2.6 + i*2.6;
      const cloth = mesh(box(2.2,0.14,2.0,0.06), new THREE.MeshStandardMaterial({color:0xcf5b46, roughness:0.85}), x, 2.0, 4.6);
      cloth.rotation.x = -0.22; g.add(cloth);
      g.add(mesh(box(1.7,0.9,1.4,0.12), shade(tone,1.14), x, 0.45, 4.7));
    }
    windows(g, [[-3.6,2.2,-2.6],[-1.2,2.2,-2.6],[1.2,2.2,-2.6],[3.6,2.2,-2.6]], 0.6, 0.8);
    g.add(palm(-5.6,2.4,0.75));
    return g;
  }
  function academy(tone){
    const g = new THREE.Group();
    g.add(mesh(box(8.4,0.8,5.6,0.14), shade(tone,0.78), 0, 0.4, 0));
    g.add(mesh(box(7.4,4.2,4.6,0.22), shade(tone,1.0), 0, 2.9, 0));
    for (let i=0;i<6;i++){
      g.add(mesh(new THREE.CylinderGeometry(0.28,0.3,3.9,14), shade(tone,1.14), -3.0 + i*1.2, 2.75, 2.6));
    }
    g.add(mesh(box(8.0,0.5,5.6,0.14), shade(tone,0.8), 0, 5.2, 0.4));
    const ridge = mesh(new THREE.CylinderGeometry(1.5,1.5,8.2,3), shade(tone,0.9), 0, 6.0, 0.4);
    ridge.rotation.z = Math.PI/2; ridge.rotation.y = Math.PI/6;
    ridge.scale.set(1,1,0.62); g.add(ridge);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.5,24,14,0,Math.PI*2,0,Math.PI/2), shade(tone,1.2));
    dome.position.set(0,5.45,-0.8); dome.castShadow = true; g.add(dome);
    g.add(mesh(new THREE.SphereGeometry(0.22,14,10), M.glow, 0, 7.05, -0.8));
    windows(g, [[-2.2,3.0,2.35],[0,3.0,2.35],[2.2,3.0,2.35],[-2.2,3.0,-2.35],[2.2,3.0,-2.35]], 0.55, 1.1);
    return g;
  }
  function lighthouse(tone){
    const g = new THREE.Group();
    g.add(mesh(box(5.2,1.6,5.2,0.22), shade(tone,0.76), 0, 0.8, 0));
    g.add(mesh(box(3.4,2.2,3.4,0.2), shade(tone,0.92), 0.2, 2.5, 0.2));
    g.add(mesh(new THREE.CylinderGeometry(0.95,1.55,8.6,24), shade(tone,1.04), -0.6, 5.9, -0.4));
    g.add(mesh(new THREE.CylinderGeometry(1.25,1.25,0.3,24), shade(tone,0.76), -0.6, 10.3, -0.4));
    g.add(mesh(new THREE.CylinderGeometry(0.85,0.85,1.2,20), M.glow, -0.6, 11.0, -0.4));
    const cap = mesh(new THREE.ConeGeometry(1.15,1.3,20), shade(tone,0.7), -0.6, 12.2, -0.4);
    g.add(cap);
    g.add(mesh(new THREE.SphereGeometry(0.2,12,10), M.glow, -0.6, 13.0, -0.4));
    const lamp = new THREE.PointLight(0xffc77a, 24, 26, 2);
    lamp.position.set(-0.6, 11.0, -0.4); g.add(lamp);
    windows(g, [[-0.6,3.6,1.1],[-0.6,6.2,1.1],[1.4,2.6,1.9]], 0.46, 0.7);
    return g;
  }
  const BUILDERS = { about:riad, projects:workshop, skills:observatory, freelance:souk, education:academy, contact:lighthouse };
  const LABEL_Y   = { about:8.3, projects:9.4, skills:12.4, freelance:5.2, education:8.2, contact:14.0 };

  /* ---------- plaza ---------- */
  const city = new THREE.Group();
  scene.add(city);

  const waterPlane = mesh(new THREE.CircleGeometry(300, 64), M.water, 0, -0.75, 0);
  waterPlane.rotation.x = -Math.PI/2; waterPlane.castShadow = false;
  scene.add(waterPlane);

  const plaza = mesh(new THREE.CylinderGeometry(30, 29.2, 1.4, 64), M.sand, 0, -0.7, 0);
  city.add(plaza);
  const inlay = mesh(new THREE.CylinderGeometry(23.5, 23.5, 0.08, 64), M.sand2, 0, 0.04, 0);
  city.add(inlay);

  const basin = mesh(new THREE.CylinderGeometry(3.0, 3.2, 1.0, 36), M.sand2, 0, 0.5, 0);
  city.add(basin);
  city.add(mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.12, 36), M.teal, 0, 1.0, 0));
  city.add(mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.5, 12), M.sand, 0, 1.6, 0));

  const groups = {};
  const labels = {};
  districts.forEach((d, i) => {
    const theta = -Math.PI/2 + i * (Math.PI*2/6);
    const x = Math.cos(theta) * RADIUS, z = Math.sin(theta) * RADIUS;

    const path = mesh(box(3.0, 0.1, RADIUS - 5.6, 0.05), M.sand2,
      Math.cos(theta)*(RADIUS/2 - 0.2), 0.03, Math.sin(theta)*(RADIUS/2 - 0.2));
    path.rotation.y = -theta + Math.PI/2;
    path.castShadow = false;
    city.add(path);

    const holder = new THREE.Group();
    holder.position.set(x, 0, z);
    holder.rotation.y = -theta - Math.PI/2;
    holder.scale.setScalar(0.92);
    const built = BUILDERS[d.id](d.tone);
    holder.add(built);
    holder.traverse(o => { if (o.isMesh) o.userData.did = d.id; });
    city.add(holder);
    groups[d.id] = { holder, pos: new THREE.Vector3(x, 0, z), baseY: 0 };

    const slot = MODEL_SLOTS[d.id];
    if (slot && slot.url){
      new GLTFLoader().load(slot.url, gltf => {
        holder.remove(built);
        const m = gltf.scene;
        m.scale.setScalar(slot.fit.scale || 1);
        m.position.y = slot.fit.y || 0;
        m.rotation.y = slot.fit.rotY || 0;
        m.traverse(o => { if (o.isMesh){ o.castShadow = true; o.receiveShadow = true; o.userData.did = d.id; } });
        holder.add(m);
      }, undefined, () => {});
    }

    const el = document.createElement('div');
    el.className = 'label';
    el.textContent = d.place;
    stage.appendChild(el);
    labels[d.id] = el;
  });

  [[25,7],[27,-11],[-24,17],[-27,-7],[7,26],[-9,27],[17,-23],[-19,-22]].forEach(([px,pz],i) => {
    city.add(palm(px, pz, 0.85 + (i%3)*0.12));
  });

  /* ---------- camera moves ---------- */
  function applyOffset(on){
    const w = window.innerWidth, h = window.innerHeight;
    if (on && w > 620) camera.setViewOffset(w, h, Math.min(470, w) / 2, 0, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  const OVERVIEW = { pos:new THREE.Vector3(0,25,41), target:new THREE.Vector3(0,2,0) };
  function viewFor(id){
    const g = groups[id];
    const dir = g.pos.clone().normalize();
    const out = g.pos.clone().add(dir.multiplyScalar(16));
    return { pos:new THREE.Vector3(out.x, 10.5, out.z), target:g.pos.clone().setY(3.0) };
  }
  let anim = null;
  function moveTo(view){
    if (REDUCED){
      camera.position.copy(view.pos); controls.target.copy(view.target); anim = null; return;
    }
    anim = { fromP:camera.position.clone(), fromT:controls.target.clone(),
             toP:view.pos.clone(), toT:view.target.clone(), t:0 };
  }
  const ease = t => t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2;

  let active = true, selected = null, disposed = false;
  const api = {
    flyTo(id){ if (!groups[id]) return; selected = id; controls.autoRotate = false; applyOffset(true); moveTo(viewFor(id)); },
    reset(){ selected = null; applyOffset(false); moveTo(OVERVIEW); },
    setActive(v){
      active = v;
      Object.values(labels).forEach(l => { l.style.display = v ? '' : 'none'; });
    }
  };

  /* ---------- hover and click ---------- */
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  let hovered = null, hasPointer = false;

  function pick(){
    ray.setFromCamera(ptr, camera);
    const hits = ray.intersectObjects(city.children, true);
    for (const h of hits){ if (h.object.userData.did) return h.object.userData.did; }
    return null;
  }
  renderer.domElement.addEventListener('pointermove', e => {
    ptr.x = (e.clientX/window.innerWidth)*2 - 1;
    ptr.y = -(e.clientY/window.innerHeight)*2 + 1;
    hasPointer = true;
  });
  renderer.domElement.addEventListener('pointerleave', () => { hasPointer = false; hovered = null; });
  renderer.domElement.addEventListener('click', e => {
    ptr.x = (e.clientX/window.innerWidth)*2 - 1;
    ptr.y = -(e.clientY/window.innerHeight)*2 + 1;
    const id = pick();
    if (id) onPick(id);
  });
  let idle = 0;
  controls.addEventListener('start', () => { idle = 0; controls.autoRotate = false; });

  /* ---------- loop ---------- */
  const v = new THREE.Vector3();
  let last = performance.now();
  function frame(now){
    if (disposed) return;
    const dt = Math.min((now - last)/1000, 0.05); last = now;
    requestAnimationFrame(frame);
    if (!active) return;

    if (anim){
      anim.t = Math.min(anim.t + dt/1.15, 1);
      const k = ease(anim.t);
      camera.position.lerpVectors(anim.fromP, anim.toP, k);
      controls.target.lerpVectors(anim.fromT, anim.toT, k);
      if (anim.t >= 1) anim = null;
    } else if (!selected && !REDUCED){
      idle += dt;
      if (idle > 4) controls.autoRotate = true;
    }

    if (hasPointer && !anim){
      const id = pick();
      if (id !== hovered){
        hovered = id;
        renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
      }
    }

    for (const d of districts){
      const g = groups[d.id];
      const want = (hovered === d.id || selected === d.id) ? 0.5 : 0;
      g.holder.position.y += (want - g.holder.position.y) * Math.min(dt*9, 1);
      const el = labels[d.id];
      v.set(g.pos.x, LABEL_Y[d.id] * 0.92 + 0.6, g.pos.z).project(camera);
      if (v.z > 1){ el.style.opacity = '0'; continue; }
      el.style.left = ((v.x*0.5 + 0.5)*window.innerWidth) + 'px';
      el.style.top  = ((-v.y*0.5 + 0.5)*window.innerHeight) + 'px';
      el.style.opacity = selected && selected !== d.id ? '0.25' : '1';
      el.classList.toggle('hot', hovered === d.id || selected === d.id);
    }

    controls.update();
    renderer.render(scene, camera);
  }

  function onResize(){
    camera.aspect = window.innerWidth/window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    applyOffset(!!selected);
  }
  window.addEventListener('resize', onResize);

  renderer.compile(scene, camera);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);

  api.dispose = function(){
    disposed = true;
    window.removeEventListener('resize', onResize);
    Object.values(labels).forEach((l) => l.remove());
    scene.traverse((o) => {
      if (o.isMesh){
        o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((mt) => mt.dispose());
      }
    });
    controls.dispose();
    renderer.dispose();
    if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
  };

  return api;
}
