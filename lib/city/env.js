/**
 * Sky, image-based lighting and the sun.
 *
 * The sky is drawn into an equirectangular canvas and run through
 * PMREMGenerator, so it lights the whole city and shows up in reflections.
 * This is what stops materials reading as flat-shaded toys.
 */
import * as THREE from 'three';

const SUN_DIR = new THREE.Vector3(0.55, 0.42, 0.72).normalize();

function skyCanvas() {
  const w = 1024, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, '#0b1218');
  g.addColorStop(0.35, '#1d3340');
  g.addColorStop(0.58, '#4d6671');
  g.addColorStop(0.72, '#9c8468');
  g.addColorStop(0.82, '#d79a5c');
  g.addColorStop(0.9, '#5d5a52');
  g.addColorStop(1.0, '#241f1b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // sun, placed to match SUN_DIR
  const az = Math.atan2(SUN_DIR.x, SUN_DIR.z);
  const sx = ((az / (Math.PI * 2) + 0.5) % 1) * w;
  const sy = (1 - (Math.asin(SUN_DIR.y) / (Math.PI / 2)) * 0.5 - 0.5) * h;
  const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, w * 0.26);
  sg.addColorStop(0, 'rgba(255,236,200,1)');
  sg.addColorStop(0.08, 'rgba(255,204,140,.85)');
  sg.addColorStop(0.4, 'rgba(216,150,92,.25)');
  sg.addColorStop(1, 'rgba(216,150,92,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, w, h);

  // thin cloud banding near the horizon
  ctx.globalAlpha = 0.14;
  for (let i = 0; i < 26; i++) {
    const y = h * (0.45 + Math.random() * 0.3);
    ctx.fillStyle = Math.random() > 0.5 ? '#ffd9b0' : '#2a3540';
    ctx.beginPath();
    ctx.ellipse(Math.random() * w, y, 60 + Math.random() * 260, 4 + Math.random() * 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return c;
}

export function buildEnvironment(scene, renderer) {
  const tex = new THREE.CanvasTexture(skyCanvas());
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envMap = pmrem.fromEquirectangular(tex).texture;
  scene.environment = envMap;
  scene.background = tex;
  scene.backgroundIntensity = 1;
  scene.environmentIntensity = 1.0;
  pmrem.dispose();

  scene.fog = new THREE.FogExp2(0x6b7278, 0.0036);

  const sun = new THREE.DirectionalLight(0xffd3a0, 2.6);
  sun.position.copy(SUN_DIR).multiplyScalar(70);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 2.5;
  const c = sun.shadow.camera;
  c.left = -60; c.right = 60; c.top = 60; c.bottom = -60; c.near = 1; c.far = 200;
  c.updateProjectionMatrix();
  scene.add(sun);

  const bounce = new THREE.HemisphereLight(0x9fc0d0, 0x6b5338, 0.35);
  scene.add(bounce);

  return { sun, envMap, skyTexture: tex, SUN_DIR };
}
