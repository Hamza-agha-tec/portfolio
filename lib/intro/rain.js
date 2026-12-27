import * as T from 'three';
import { rng } from './random.js';
import { HOME, range } from './timeline.js';

// Drops which fall past the camera. They stay in a box around it, so a few
// hundred lines fill the whole view. None fall inside the apartment.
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

// Drops at rest, as a tile of 16 by 16 cells. Red and green hold the slope of
// the water, and blue how much of the glass it covers.
function beads() {
  const size = 512,
    cell = size / 16,
    data = new Uint8Array(size * size * 4),
    rand = rng(61);
  for (let i = 0; i < size * size; i++) data.set([128, 128, 0, 255], i * 4);
  for (let j = 0; j < 16; j++)
    for (let i = 0; i < 16; i++) {
      const h = rand(),
        x = (i + 0.5 + (rand() - 0.5) * 0.56) * cell,
        y = (j + 0.5 + (rand() - 0.5) * 0.56) * cell;
      if (h < 0.42) continue;
      const r = (0.07 + 0.17 * h * h) * cell,
        reach = Math.ceil(r / 0.86) + 1;
      for (let v = Math.floor(y) - reach; v <= y + reach; v++)
        for (let u = Math.floor(x) - reach; u <= x + reach; u++) {
          const dx = (u + 0.5 - x) / r,
            dy = ((v + 0.5 - y) / r) * 0.86,
            cover = 1 - range(Math.hypot(dx, dy), 0.72, 1);
          if (!cover) continue;
          const at = (((v + size) % size) * size + ((u + size) % size)) * 4;
          data[at] = 127.5 + 127 * dx * cover;
          data[at + 1] = 127.5 + 127 * dy * cover;
          data[at + 2] = 255 * cover;
        }
    }
  const texture = new T.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
let resting;

// A wet pane, in metres. Every drop is a small lens: it shows the scene behind
// it upside down, so the lit streets end up along its upper edge.
export function wetGlass(width, height) {
  resting ||= beads();
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      clock: { value: 0 },
      size: { value: new T.Vector2(width, height) },
      beads: { value: resting },
    },
    vertexShader: `
      varying vec2 surface;
      varying float far;
      void main(){
        surface=uv;
        vec4 view=modelViewMatrix*vec4(position,1.);
        far=-view.z;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      uniform float clock;
      uniform vec2 size;
      uniform sampler2D beads;
      varying vec2 surface;
      varying float far;
      float hash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1130,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      // xy is the slope of the water, z how much of the pane it covers.
      vec3 bead(vec2 d,float r){
        float l=length(d)/r;
        return vec3(d/r,1.)*(1.-smoothstep(.72,1.,l));
      }
      // Drops which gather, let go and run down, each in its own column.
      vec3 running(vec2 p,float columns,float speed){
        p.x*=columns;
        float column=floor(p.x),h=hash(vec2(column,columns));
        float t=clock*speed*(.6+.8*h)+h*31.;
        // The fall alternates between a rest and a slide.
        float fall=t+.42*sin(t*2.7+h*9.)+.16*sin(t*6.1);
        vec2 q=vec2(fract(p.x)-.5,p.y+fall);
        float cell=floor(q.y/1.35),k=hash(vec2(column,cell+7.));
        q.y=fract(q.y/1.35)*1.35;
        if(k<.38)return vec3(0.);
        float path=(k-.5)*.42+.09*sin(q.y*9.+k*40.)+.035*sin(q.y*23.);
        vec2 d=vec2((q.x-path)/columns,q.y-.16);
        float r=.009+.007*k;
        vec3 water=bead(d*vec2(1.,.72),r);
        // A narrowing trail, broken into beads towards its end.
        float up=(q.y-.16)/1.;
        float wide=r*.62*(1.-up);
        float trail=step(0.,up)*step(up,1.)*(1.-smoothstep(wide*.55,wide,abs(d.x)));
        trail*=mix(1.,smoothstep(.25,.6,.5+.5*sin(q.y*95.+k*30.)),smoothstep(.12,.5,up));
        return water+vec3(d.x/max(wide,1e-4),.15,1.)*trail*(1.-water.z)*.75;
      }
      vec3 still(vec2 p,float density){
        vec3 water=texture2D(beads,p*density/16.).xyz;
        return vec3(water.xy*2.-1.,water.z);
      }
      void main(){
        vec2 p=surface*size;
        // Fine drops are smaller than a pixel from far away.
        float close=1.-smoothstep(1.1,2.9,far);
        vec3 water=running(p,7.,.21);
        water+=running(p+vec2(3.17,.6),12.,.15)*(1.-water.z);
        water+=still(p,25.)*(1.-water.z)*mix(.55,1.,close);
        if(close>.01)water+=still(p+.37,58.)*(1.-water.z)*close*.8;
        float cover=clamp(water.z,0.,1.);
        // Upside down: the horizon glow sits high in each drop.
        float up=water.y*.5+.5;
        vec3 lens=mix(vec3(.05,.045,.13),vec3(.62,.55,.98),smoothstep(.35,.95,up));
        lens+=vec3(.95,.62,.42)*(1.-smoothstep(.0,.45,length(water.xy-vec2(.32,.5))))*.55;
        lens+=vec3(.85,.93,1.)*(1.-smoothstep(.0,.3,length(water.xy-vec2(-.42,.46))));
        lens*=.4+.6*(1.-smoothstep(.5,1.05,length(water.xy)));
        // A thin film reflects the room and thickens towards the sill.
        float sheen=.035+.07*pow(.5+.5*cos(1.7*p.x-.74*p.y),14.);
        sheen+=.07*exp(-p.y*3.4);
        gl_FragColor=vec4(mix(vec3(.34,.33,.78),lens,cover),mix(sheen,.82,cover*.86));
      }`,
  });
  return new T.Mesh(new T.PlaneGeometry(width, height), material);
}
