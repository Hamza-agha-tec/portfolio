import * as T from 'three';
import { rng } from './util.js';

function panorama(reflection = false) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1024;
  const ctx = c.getContext('2d'),
    rand = rng(107);
  const sky = ctx.createLinearGradient(0, 0, 0, c.height);
  for (const [stop, color] of [
    [0, '#102141'],
    [0.225, '#285392'],
    [0.34, '#5385c1'],
    [0.423, '#9db7dc'],
    [0.475, '#ffd1bf'],
    [0.51, '#f89e70'],
    [0.61, '#4a5b73'],
    [1, '#313b51'],
  ])
    sky.addColorStop(stop, color);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 105; i++) {
    const x = rand() * 2048,
      y = 336 + rand() * 155;
    const grad = ctx.createRadialGradient(x, y, 1, x, y, 156);
    grad.addColorStop(0, 'rgba(255,212,205,.2)');
    grad.addColorStop(1, 'rgba(254,202,185,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, rand() * 90 + 80, 1.8 + rand() * 6, -0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  if (reflection) {
    for (let x = 0; x < 2048; ) {
      const w = 21 + rand() * 101,
        y = 324 + rand() * 172;
      ctx.fillStyle = rand() > 0.5 ? '#344762' : '#162b45';
      ctx.fillRect(x, y, w, 710 - y);
      for (let j = 0; j < w - 5; j += 6)
        for (let k = y + 4; k < 605; k += 9) {
          ctx.fillStyle = rand() > 0.895 ? '#ffdbb1' : '#637998';
          ctx.fillRect(x + j + 1, k, 4, 4);
          if (rand() < 0.41) {
            ctx.fillStyle = '#12243b';
            ctx.fillRect(x + j + 1, k, 4, 4);
          }
        }
      x += w;
    }
  }
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.mapping = T.EquirectangularReflectionMapping;
  return texture;
}

export function buildEnvironment(scene, quality) {
  scene.background = panorama();
  scene.environment = panorama(true);
  scene.fog = new T.FogExp2(0xbcc9df, 0.0085);
  const sun = new T.DirectionalLight(0xffcf9f, 2.02);
  sun.position.set(-46, 37, 24);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(quality ? 2048 : 1024);
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.024;
  Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 155 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, new T.HemisphereLight(0xc4dcff, 0xafaec5, 1.9));
}
