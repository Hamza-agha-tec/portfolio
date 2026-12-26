import * as T from 'three';
import { rng } from '../city/util.js';
import { range } from './timeline.js';

// A virtual strip-light studio. Reflected bands stay in world space as the
// normal changes across the machined bevels and the viewer moves.
function alloy(tone) {
  return new T.ShaderMaterial({
    uniforms: { tone: { value: tone } },
    vertexShader: `
    varying vec3 N,P;
    void main(){
      mat4 model=modelMatrix;
      #ifdef USE_INSTANCING
        model=model*instanceMatrix;
      #endif
      N=normalize(mat3(model)*normal);
      vec4 world=model*vec4(position,1.);
      P=world.xyz;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
    fragmentShader: `
    uniform float tone;
    varying vec3 N,P;
    float band(float x,float w){return exp(-abs(x)/w);}
    void main(){
      vec3 v=normalize(cameraPosition-P);
      vec3 n=normalize(N);
      vec3 r=reflect(-v,n);
      float x=r.x, y=r.y;
      float t=y-.48*x+.24*sin(4.1*x+.72*y);
      float l=.082+.63*smoothstep(-.24,.29,t);
      l+=.33*band(t-.14,.054)+.74*band(t+.21,.026);
      l+=.49*(1.-smoothstep(-.58,-.27,t));
      l*=1.-.86*smoothstep(.33,.46,t)*(1.-smoothstep(.47,.56,t));
      vec3 c=vec3(.79,.84,.97)*l;
      c+=vec3(.14,.15,.18)*smoothstep(-.33,.52,y);
      c+=vec3(.89,.91,1.)*(band(x+.64,.038)+band(y-.82,.09));
      c+=vec3(.25,.32,.97)*band(t+.14,.097);
      c+=vec3(.54,.29,1.)*(band(x-.54,.09)+band(y+.67,.09));
      // The dark flag and its bright lip define the silver face.
      float flag=P.y-.55*P.x-1.65*(y+.34*x)-.7;
      float shadow=smoothstep(-.73,.12,flag)*(1.-smoothstep(.13,.26,flag));
      c*=1.-.81*shadow;
      c+=vec3(.7,.74,1.)*band(flag-.27,.064);
      c*=mix(.23,1.,tone);
      c+=vec3(.48,.54,.96)*pow(1.-abs(dot(v,n)),3.);
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      gl_FragColor=vec4(c+grain*.025,1.);
    }`,
  });
}

export function createEmblem() {
  const group = new T.Group();
  const silver = alloy(1),
    black = alloy(0.015),
    edge = alloy(0.39);
  const violet = new T.MeshBasicMaterial({ color: 0x9e8aff });
  const white = new T.MeshBasicMaterial({ color: 0xe3e5ff });
  const rand = rng(174),
    parts = [];
  const add = (geometry, material, x, y, z, dx, dy, dz, delay = rand() * 0.14) => {
    const obj = new T.Mesh(geometry, material);
    const origin = new T.Vector3(x, y, z),
      travel = new T.Vector3(dx, dy, dz);
    const spin = new T.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(2.7);
    obj.position.copy(origin);
    group.add(obj);
    parts.push({ obj, origin, travel, spin, delay });
    return obj;
  };
  function plate(points, z, depth, b, mat, dx, dy, dz, delay) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x + 0.2 * y, y)));
    const geo = new T.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSegments: 4,
      bevelSize: b,
      bevelThickness: b,
      curveSegments: 1,
    });
    geo.computeBoundingBox();
    const center = geo.boundingBox.getCenter(new T.Vector3());
    geo.center();
    add(geo, mat, center.x, center.y, center.z + z, dx, dy, dz, delay);
  }
  // Two rotationally symmetric rails. The staggered internal laminations
  // become visible before the independent face plates leave the frame.
  for (const side of [-1, 1]) {
    const rail = [
      [-1.34, -1.36],
      [-0.78, -1.36],
      [-0.55, -1.15],
      [-0.55, 1.36],
      [-1.11, 1.36],
      [-1.34, 1.15],
    ];
    const rotate = (points) => points.map(([x, y]) => [x * side, y * side]);
    const body = rotate(rail);
    for (let j = 0; j < 4; j++)
      plate(
        body,
        -0.46 + j * 0.136,
        0.092,
        0.019,
        j % 2 ? edge : black,
        -side * (2.4 + j * 0.69),
        side * (j - 1.75) * 1.26,
        -j * 0.62,
        0.16 - j * 0.033
      );
    plate(body, 0.073, 0.036, 0.028, violet, -side * 3.05, side * 1.27, -1, 0.11);
    plate(body, 0.144, 0.15, 0.038, black, -side * 3.38, -side * 1.35, 0.45, 0.085);
    const cap = [
      [-1.31, 0.83],
      [-0.58, 0.53],
      [-0.58, 1.333],
      [-1.095, 1.333],
      [-1.31, 1.133],
    ];
    const leg = [
      [-1.31, -1.333],
      [-0.785, -1.333],
      [-0.58, -1.135],
      [-0.58, 0.443],
      [-1.31, 0.743],
    ];
    plate(rotate(cap), 0.329, 0.074, 0.036, silver, -side * 2.9, side * 3.24, 0.74, 0.03);
    plate(rotate(leg), 0.329, 0.074, 0.036, silver, -side * 4.2, -side * 1.36, 0.89, 0.08);
    for (let i = 0; i < 3; i++) {
      const y = (i - 1) * 0.088 - 0.87;
      const stripe = [
        [-1.235, y],
        [-1.025, y - 0.084],
        [-1.025, y - 0.065],
        [-1.235, y + 0.019],
      ];
      plate(
        rotate(stripe),
        0.438,
        0.002,
        0.001,
        i === 2 ? violet : black,
        -side * 4.2,
        -side * 1.36,
        0.89,
        0.08
      );
    }
    // Recessed heat sinks and thin luminous contacts on each exposed side.
    for (let k = 0; k < 18; k++) {
      const y = (k - 8.5) * 0.128;
      for (const x of [-1.38, -0.518]) {
        const geo = new T.BoxGeometry(0.038, 0.07, 0.47);
        add(
          geo,
          k % 7 === 0 ? violet : edge,
          (x + y * 0.2) * side,
          y * side,
          -0.12,
          -side * (1.95 + rand() * 3.6),
          y * 3.62 * side,
          rand() * 4 - 2
        );
      }
    }
  }
  const bridge = [
    [-0.502, -0.304],
    [0.502, -0.304],
    [0.502, 0.304],
    [-0.502, 0.304],
  ];
  for (let i = 0; i < 6; i++) {
    plate(
      bridge,
      -0.448 + i * 0.117,
      0.088,
      0.013,
      i === 3 ? violet : black,
      (i % 2 ? 1 : -1) * 2.12,
      (i % 2 ? 1 : -1) * (1.53 + i * 0.56),
      -i * 0.73,
      0.04 + i * 0.019
    );
  }
  for (const s of [-1, 1]) {
    const face = [
      [-0.487, -0.275],
      [-0.13, -0.275],
      [0.08, 0.275],
      [-0.487, 0.275],
    ];
    plate(
      face.map(([x, y]) => [s * x, s * y]),
      0.262,
      0.081,
      0.026,
      silver,
      -s * 1.45,
      s * 3.55,
      0.2,
      0
    );
  }
  // Small parts are instanced. Each has its own radial path and release time.
  const screws = new T.InstancedMesh(new T.BoxGeometry(), silver, 144);
  const nodes = [];
  const m = new T.Object3D();
  for (let i = 0; i < screws.count; i++) {
    const y = rand() * 2.45 - 1.225,
      x = (i % 2 ? 1 : -1) * (0.67 + rand() * 0.52) + y * 0.2;
    nodes.push({
      x,
      y,
      a: rand() * 6.28,
      r: 2.48 + rand() * 4.38,
      z: rand() * 6.8 - 5,
      size: 0.014 + rand() * 0.048,
    });
  }
  screws.frustumCulled = false;
  group.add(screws);
  const core = add(new T.BoxGeometry(0.071, 0.57, 0.03), white, 0, 0, 0.24, 2, 3, -1, 0.08);
  core.rotation.z = -0.51;
  let last = -1;
  function separate(t) {
    if (last === t) return;
    last = t;
    for (const { obj, origin, travel, spin, delay } of parts) {
      const f = range(t, delay, 1);
      obj.position.copy(origin).addScaledVector(travel, f);
      obj.rotation.set(spin.x * f, spin.y * f, spin.z * f + (obj === core ? -0.51 : 0));
    }
    screws.visible = t > 0.01;
    if (!screws.visible) return;
    nodes.forEach(({ x, y, a, r, z, size }, i) => {
      const u = range(t, (i % 9) * 0.019, 1);
      m.position.set(x + u * r * Math.cos(a), y + u * r * Math.sin(a), z * u);
      m.rotation.set(a + u * 6, r + u * 3, z - u * 2);
      m.scale.set(size, size * 0.73, size * ((i % 3) + 1.6));
      m.updateMatrix();
      screws.setMatrixAt(i, m.matrix);
    });
    screws.instanceMatrix.needsUpdate = true;
  }
  separate(0);
  return { group, separate };
}
