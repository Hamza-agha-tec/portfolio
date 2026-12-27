import * as T from 'three';
import { rng } from './random.js';
import { HOME } from './timeline.js';

// Drops which fall past the camera. They stay in a box around it, so a few
// hundred lines fill the whole view. None fall through the open floor.
export function rain(count) {
  const rand = rng(823),
    seed = [],
    tip = [];
  for (let i = 0; i < count; i++) {
    const at = [rand(), rand(), rand(), rand()];
    seed.push(...at, ...at);
    tip.push(0, 1);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(count * 6), 3));
  geometry.setAttribute('seed', new T.Float32BufferAttribute(seed, 4));
  geometry.setAttribute('tip', new T.Float32BufferAttribute(tip, 1));
  const { floor, z, scale } = HOME;
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      clock: { value: 0 },
      amount: { value: 0 },
      low: { value: new T.Vector3(-4.6 * scale, floor - 0.15, z - 6.75 * scale) },
      high: { value: new T.Vector3(4.6 * scale, floor + 3.9 * scale, z + 0.1) },
    },
    vertexShader: `
      attribute vec4 seed;
      attribute float tip;
      uniform float clock,amount;
      uniform vec3 low,high;
      varying float strength;
      void main(){
        const vec3 box=vec3(9.,7.,11.);
        vec3 p=seed.xyz*box;
        p.y-=clock*(6.4+3.*seed.w);
        p.x+=clock*.5;
        p=mod(p-cameraPosition+box*.5,box)-box*.5+cameraPosition;
        p+=vec3(-.03,.4,0.)*(.35+.65*seed.w)*tip;
        vec3 inside=step(low,p)*step(p,high);
        vec4 view=viewMatrix*vec4(p,1.);
        float far=-view.z;
        strength=amount*(.05+.17*seed.w)*smoothstep(.35,1.4,far)*(1.-smoothstep(3.2,5.4,far));
        strength*=1.-inside.x*inside.y*inside.z;
        strength*=1.-.8*tip;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      varying float strength;
      void main(){gl_FragColor=vec4(vec3(.72,.78,1.),strength);}`,
  });
  const drops = new T.LineSegments(geometry, material);
  drops.frustumCulled = false;
  return drops;
}
