import * as T from 'three';
import { rng } from './random.js';
import { monogram } from './monogram.js';
import { solid } from './solid.js';

// Between two exhibits the first one comes apart into points of light, which
// circle the turntable and become the next one. The H from the tunnel turns
// into the first exhibit, and the last one into the lights of a city.

// Spreads points evenly over the surfaces below `root`, which stands at `place`.
// It may be drawn and turned between two steps.
export function* scatter(root, place, count, seed) {
  const rand = rng(seed),
    points = [],
    into = new T.Matrix4(),
    own = new T.Matrix4(),
    from = new T.Matrix4(),
    [a, b, c, u, v] = Array.from({ length: 5 }, () => new T.Vector3());
  const settle = () => {
    root.updateMatrixWorld(true);
    from.copy(root.matrixWorld).invert().premultiply(place);
  };
  settle();
  const parts = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) parts.push([o, i]);
  });
  // The first pass measures the surface, the second one places the points.
  let area = 0,
    next = Infinity,
    step = Infinity;
  for (const placing of [false, true]) {
    if (placing) {
      step = area / count;
      next = step / 2;
      area = 0;
    }
    let work = 0;
    for (const [mesh, i] of parts) {
      const aim = () => {
        into.multiplyMatrices(from, mesh.matrixWorld);
        if (mesh.isInstancedMesh) {
          mesh.getMatrixAt(i, own);
          into.multiply(own);
        }
      };
      aim();
      const { index, attributes } = mesh.geometry,
        { position } = attributes,
        length = index ? index.count : position.count;
      for (let k = 0; k < length; k += 3) {
        [a, b, c].forEach((p, j) =>
          p.fromBufferAttribute(position, index ? index.getX(k + j) : k + j).applyMatrix4(into)
        );
        u.subVectors(b, a);
        v.subVectors(c, a);
        area += c.crossVectors(u, v).length() / 2;
        while (next < area && points.length < count) {
          let s = rand(),
            t = rand();
          if (s + t > 1) [s, t] = [1 - s, 1 - t];
          points.push([a.x + u.x * s + v.x * t, a.y + u.y * s + v.y * t, a.z + u.z * s + v.z * t]);
          next += step;
        }
        if (++work > 2500) {
          work = 0;
          yield;
          settle();
          aim();
        }
      }
    }
    yield;
    settle();
  }
  while (points.length < count) points.push([...points[Math.floor(rand() * points.length)]]);
  return points;
}

// The H, standing on the turntable.
function emblem() {
  const s = solid(99);
  monogram(s, 2.7);
  return new T.Mesh(s.geometry());
}

// Points on the windows of towers around the turntable.
function skyline(count) {
  const rand = rng(71),
    towers = [];
  while (towers.length < 70) {
    const angle = rand() * Math.PI * 2,
      radius = 3.9 + 7.5 * Math.sqrt(rand());
    const x = Math.round((Math.cos(angle) * radius) / 1.3) * 1.3,
      z = Math.round((Math.sin(angle) * radius) / 1.3) * 1.3;
    if (!towers.some(([u, v]) => u === x && v === z)) towers.push([x, z, 0.7 + 3.4 * rand() * rand()]);
  }
  return Array.from({ length: count }, () => {
    const [x, z, high] = towers[Math.floor(rand() * towers.length)],
      side = Math.floor(rand() * 4),
      along = Math.round((rand() - 0.5) * 6) * 0.13,
      [u, v] = side < 2 ? [along, side ? 0.42 : -0.42] : [side > 2 ? 0.42 : -0.42, along];
    return [x + u, -1.1 + Math.round((rand() * high) / 0.16) * 0.16, z + v];
  });
}

export function swarm(shared, exhibits, count = 2600) {
  const sets = [];
  // The points of one exhibit rise in order of height and those of the next one
  // fall, so what leaves first also arrives first.
  function keep(i, points) {
    const up = Math.abs(i) % 2 ? -1 : 1;
    points.sort((a, b) => up * (a[1] - b[1]));
    sets[i + 1] = new T.Float32BufferAttribute(points.flat(), 3);
  }
  const seeds = new Float32Array(count),
    rand = rng(37);
  for (let i = 0; i < count; i++) seeds[i] = rand();
  const seed = new T.BufferAttribute(seeds, 1);
  const material = new T.ShaderMaterial({
    uniforms: {
      ...shared,
      slide: { value: 0 },
      first: { value: 0 },
      end: { value: 0 }, // -1 for the way in, 1 for the way out
      turns: { value: new T.Vector2() },
      colors: { value: [new T.Color(), new T.Color()] },
      alpha: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    stencilRef: 2,
    stencilFunc: T.EqualStencilFunc,
    vertexShader: `
      attribute vec3 to;
      attribute float seed;
      uniform float slide,first,end,level,time,ratio,mirror,alpha;
      uniform vec2 turns;
      uniform vec3 colors[2];
      varying vec3 paint;
      // An exhibit is cut along a rising line. This is when it passes a height.
      float due(float y){return .2+.28*(1.-clamp(abs(y-level)/5.,0.,1.));}
      vec3 spin(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);}
      void main(){
        vec3 r=fract(seed*vec3(17.3,71.7,233.1));
        float leave=first+due(position.y),arrive=first+1.-due(to.y);
        if(end<-.5)leave=arrive-.14;
        if(end>.5)arrive=leave+.24;
        float k=clamp((slide-leave-(r.x-.5)*.04)/(arrive-leave),0.,1.);
        float e=k*k*(3.-2.*k),arc=sin(3.14159*e);
        float whirl=1.5+1.7*r.y;
        vec3 p=spin(mix(spin(position,turns.x),spin(to,turns.y-whirl),e),whirl*e);
        p.xz+=p.xz/max(.35,length(p.xz))*arc*(.25+1.5*r.z*r.z);
        p.y+=arc*(r.x-.3)*1.5;
        p+=.1*arc*sin(vec3(time*1.1+seed*90.,time*.9+seed*70.,time*1.3+seed*50.)+p.yzx*2.);
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        float scale=ratio*projectionMatrix[1][1]/gl_Position.w;
        float size=(.02+.05*r.y*r.y*r.y)*scale;
        gl_PointSize=max(size,1.6);
        float show=mix(1.,smoothstep(0.,.05,k),step(-.5,end))*mix(1.,(1.-smoothstep(.9,1.,k)),step(end,.5));
        vec3 c=mix(colors[0],colors[1],e);
        float spark=exp(-k*9.)+exp(-(1.-k)*9.)+.35*r.z;
        paint=(sqrt(c)*(.62+.5*r.z)+vec3(.45)*spark)*show*alpha*min(1.,size/1.6+.25);
        paint*=mix(1.,.34*exp(-.5*abs(p.y-level)),mirror);
        if(show*alpha<.004)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      varying vec3 paint;
      void main(){
        float d=2.*length(gl_PointCoord-.5);
        gl_FragColor=vec4(paint*(1.-smoothstep(.25,1.,d)),1.);
      }`,
  });
  const flows = [];
  const group = new T.Group();
  const last = exhibits - 1;

  return {
    group,
    material,
    // Prepares the points for one exhibit, which is shown at `place`.
    *add(i, root, place) {
      if (sets[i + 1]) return;
      keep(i, yield* scatter(root, place, count, 100 + i));
      if (!i) keep(-1, yield* scatter(emblem(), new T.Matrix4().setPosition(0, -1.75, 0), count, 99));
      if (i === last) keep(exhibits, skyline(count));
      for (let k = 0; k <= exhibits; k++) {
        if (flows[k] || !sets[k] || !sets[k + 1]) continue;
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position', sets[k]);
        geometry.setAttribute('to', sets[k + 1]);
        geometry.setAttribute('seed', seed);
        flows[k] = new T.Points(geometry, material);
        flows[k].frustumCulled = flows[k].visible = false;
        group.add(flows[k]);
      }
    },
    // `turn` tells how far an exhibit is turned, and `tint` its color.
    update(slide, turn, tint, alpha) {
      const first = Math.floor(slide),
        k = first + 1,
        away = slide - first;
      for (const flow of flows) if (flow) flow.visible = false;
      group.visible = Boolean(
        flows[k] && alpha > 0 && (away > 0.19 || first < 0) && (away < 0.82 || first === last)
      );
      if (!group.visible) return false;
      flows[k].visible = true;
      const { uniforms } = material;
      uniforms.slide.value = slide;
      uniforms.first.value = first;
      uniforms.end.value = first < 0 ? -1 : first === last ? 1 : 0;
      uniforms.turns.value.set(first < 0 ? 0 : turn(first), first === last ? 0 : turn(first + 1));
      uniforms.colors.value[0].setHex(first < 0 ? 0xa98cff : tint(first));
      uniforms.colors.value[1].setHex(first === last ? 0xffd9a0 : tint(first + 1));
      uniforms.alpha.value = alpha;
      return true;
    },
  };
}
