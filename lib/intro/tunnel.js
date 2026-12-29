import * as T from 'three';
import { rng } from './random.js';
import { machine } from './machine.js';
import { CORE, curve, DIVE, EXIT, GLIMPSE, MOUTH, range, SHAFT } from './timeline.js';

// The data tunnel between the processor and the exhibition: an eight-sided
// shaft, like the opening between the covers of the processor. The H flies
// ahead as a wave of energy and leaves through the far end.

const LIP = 0.36; // The opening stands just in front of the chip, facing the camera.
const GAP = 5.5; // Between two frames
const SIDES = 8;

// Position of the H along the shaft. It always stays ahead of the camera.
const lead = curve([
  [DIVE + 0.46, 0.3],
  [MOUTH, -7.5],
  [MOUTH + 0.2, -24],
  [GLIMPSE, -48],
  [GLIMPSE + 0.24, -SHAFT - 6],
  [EXIT, -SHAFT - 40],
]);
// The shaft curves away in front of the camera, and is straight at both ends.
const bend = [
  curve([
    [MOUTH - 0.05, 0],
    [MOUTH + 0.18, 0.0042],
    [GLIMPSE - 0.08, -0.0034],
    [EXIT - 0.16, 0],
  ]),
  curve([
    [MOUTH - 0.05, 0],
    [MOUTH + 0.24, 0.0026],
    [GLIMPSE + 0.02, 0.0012],
    [EXIT - 0.16, 0],
  ]),
];

const SHAPE = `
  uniform vec2 bend;
  uniform float start;
  // Distance from the axis to the middle of a side.
  float wide(float z){
    float d=${LIP.toFixed(2)}-z;
    return 1.9+1.45*smoothstep(0.,6.,d)+.22*sin(d*.19)*smoothstep(4.,12.,d)*(1.-smoothstep(${(SHAFT - 12).toFixed(1)},${SHAFT.toFixed(1)},d));
  }
  vec3 bow(vec3 p){
    float d=max(0.,start-p.z);
    p.xy+=bend*d*d;
    return p;
  }`;
const HAZE = `
  uniform float light,dawn;
  uniform vec3 exit;
  // Far parts sink into a green haze, and into the warm light of the exhibition.
  vec3 haze(vec3 c,float d,float z){
    float k=1.-exp(-d*d*.00095);
    c=mix(c,vec3(.007,.03,.017)+vec3(.012,.036,.016)*light,k);
    return c+exit*dawn*exp((-${SHAFT.toFixed(1)}-z)*.24)*.75;
  }`;
const HASH = `float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}`;

function walls(uniforms) {
  const place = [],
    turn = [],
    index = [];
  const rings = [];
  for (let d = 0; d < 6; d += 0.5) rings.push(d);
  for (let d = 6; d <= SHAFT; d += 1) rings.push(d);
  for (let k = 0; k < SIDES; k++) {
    const angle = (k * Math.PI) / 4;
    rings.forEach((d, i) => {
      for (const side of [-1, 1]) {
        place.push(side, k, LIP - d);
        turn.push(Math.cos(angle), Math.sin(angle));
      }
      if (!i) return;
      const a = place.length / 3 - 4;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    });
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(place, 3));
  geometry.setAttribute('turn', new T.Float32BufferAttribute(turn, 2));
  geometry.setIndex(index);
  return new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms,
      vertexShader: `
        attribute vec2 turn;
        varying vec3 P,q;
        varying vec2 face;
        ${SHAPE}
        void main(){
          float z=position.z,a=wide(z),half_=a*.41421;
          vec3 p=vec3(turn*a+vec2(-turn.y,turn.x)*position.x*half_,z);
          p.y+=${CORE.toFixed(2)};
          q=vec3(position.x*half_,-z,half_);
          face=vec2(position.y,0.);
          p=bow(p);P=p;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        uniform float clock,front;
        varying vec3 P,q;
        varying vec2 face;
        ${HASH}
        ${HAZE}
        float line(float x,float w,float p){return (1.-smoothstep(w-p,w+p,abs(x)))*min(1.,w/p);}
        void main(){
          float side=floor(face.x+.5),z=q.y,d=cameraPosition.z-P.z;
          float px=max(fwidth(q.x),.0008),pz=max(fwidth(z),.0008);
          float edge=q.z-abs(q.x);
          // Panels: two to a side between frames, in slightly different greens, like a circuit board.
          vec2 cell=vec2(floor(z/2.75),side);
          float tone=hash(cell+3.);
          vec3 c=mix(vec3(.012,.048,.028),vec3(.022,.088,.047),tone);
          float along=mod(z,2.75);
          float seam=line(min(along,2.75-along),.022,pz)+line(edge-.24,.012,px);
          c*=1.-.75*min(1.,seam);
          // Light of the frames falls on the metal between them.
          float ring=abs(mod(z+${(GAP / 2).toFixed(2)},${GAP.toFixed(1)})-${(GAP / 2).toFixed(2)});
          vec3 tint=mix(vec3(1.,.5,.15),vec3(.36,.92,.36),step(.5,fract(floor(z/${GAP.toFixed(1)}+.5)*.5)));
          c+=tint*(exp(-ring*2.6)*.3+exp(-ring*.7)*.07)*(.7+.5*tone)*(.55+.45*light);
          // Copper lanes of data. They change course together, at 45 degrees.
          float block=floor(z/5.5),part=z-block*5.5;
          float now=floor(hash(vec2(block,side+9.))*5.)*.13,then=floor(hash(vec2(block+1.,side+9.))*5.)*.13;
          float shift=now+(then-now)*clamp((part-5.5+abs(then-now))/max(.001,abs(then-now)),0.,1.);
          float lane=(q.x+shift)/.13,id=floor(lane);
          float plot=line(fract(lane)-.5,.1,px/.13);
          float seed=hash(vec2(id,side*7.+1.));
          float reach=fract(z*.045+seed*9.);
          float on=step(.42,hash(vec2(id+floor(z*.045+seed*9.)*5.,side+2.)))*step(.03,reach)*step(reach,.97);
          on*=step(.3,edge);
          plot=mix(plot,.2,smoothstep(.3,1.1,px/.13))*on;
          vec3 ink=mix(vec3(1.,.53,.2),vec3(.42,1.,.44),step(.6,fract(seed*13.)));
          float run=fract(z*(.035+.03*seed)-clock*(.35+.5*fract(seed*7.))+seed*5.);
          c+=ink*plot*(.16+1.7*pow(run,14.)+.35*pow(run,3.))*(.5+.6*light);
          // Rails along the corners, with fast pulses.
          float rail=line(edge-.1,.022,px);
          float beat=pow(fract(z*.028-clock*.9+side*.37),10.);
          c+=mix(vec3(.8,.42,.13),vec3(1.,.86,.52),beat)*rail*(.5+1.5*beat);
          // The wave of energy which travels with the H.
          float past=P.z-front,wave=exp(-(past>0.?past*.2:-past*.7));
          c+=(vec3(.2,.13,.03)*(1.+tone)+ink*plot*2.2+tint*min(1.,seam)*.9)*wave*light;
          c*=mix(.35,1.,smoothstep(0.,.35,edge));
          gl_FragColor=vec4(haze(c,d,P.z),1.);
        }`,
    })
  );
}

// Frames and electronics fixed to the walls. All of them bend with the shaft.
function fittings(uniforms) {
  const box = new T.BoxGeometry();
  const rand = rng(58),
    turn = [],
    place = [],
    size = [],
    look = [];
  const put = (k, across, z, high, w, h, d, glow, amber) => {
    turn.push(Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4));
    // `across` and widths above 9 are measured in half sides.
    place.push(across, high, z);
    size.push(w, h, d);
    look.push(glow, amber ? 1 : 0);
  };
  for (let i = 1; i * GAP < SHAFT; i++)
    for (let k = 0; k < SIDES; k++) {
      const z = LIP - i * GAP;
      put(k, 0, z, 0.13, 10, 0.26, 0.36, 0, 0);
      put(k, 0, z + 0.05, 0.285, 10, 0.05, 0.1, 1, i % 2);
      if (i % 2) for (const at of [-0.55, 0.55]) put(k, at, z, 0.2, 0.34, 0.42, 0.62, 0, 0);
    }
  for (let i = 0; i < 230; i++) {
    const z = LIP - 5 - rand() * (SHAFT - 6),
      k = Math.floor(rand() * SIDES);
    if (Math.abs(((z - LIP) % GAP) + GAP / 2) > GAP / 2 - 0.6) continue;
    const across = (rand() - 0.5) * 1.25,
      w = 0.16 + 0.4 * rand() * rand(),
      h = 0.08 + 0.24 * rand() * rand(),
      d = 0.25 + 1.1 * rand();
    put(k, across, z, h / 2, w, h, d, 0, 0);
    if (rand() < 0.55) put(k, across, z + d * 0.2, h + 0.012, w * 0.4, 0.02, d * 0.12, 0.9, rand() < 0.6);
  }
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute('position', box.attributes.position);
  geometry.setAttribute('normal', box.attributes.normal);
  geometry.setIndex(box.index);
  const part = (name, array, n) =>
    geometry.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(array), n));
  part('turn', turn, 2);
  part('place', place, 3);
  part('size', size, 3);
  part('look', look, 2);
  geometry.instanceCount = look.length / 2;
  return new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `
        attribute vec2 turn,look;
        attribute vec3 place,size;
        varying vec3 P,N;
        varying vec2 kind;
        varying float bevel;
        ${SHAPE}
        void main(){
          float z=place.z+position.z*size.z,a=wide(place.z);
          float w=size.x>9.?(a-place.y-position.y*size.y)*.82842:size.x;
          vec2 inward=-turn,side=vec2(-turn.y,turn.x);
          float across=place.x*a*.41421*step(size.x,9.)+position.x*w;
          vec3 p=vec3(turn*a+inward*(place.y+position.y*size.y)+side*across,z);
          p.y+=${CORE.toFixed(2)};
          N=vec3(side*normal.x+inward*normal.y,normal.z);
          kind=look;bevel=position.y+.5;
          p=bow(p);P=p;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        uniform float clock,front;
        varying vec3 P,N;
        varying vec2 kind;
        varying float bevel;
        ${HAZE}
        void main(){
          vec3 v=normalize(cameraPosition-P),n=normalize(N),r=reflect(-v,n);
          float d=cameraPosition.z-P.z;
          vec3 tint=mix(vec3(.45,1.,.42),vec3(1.,.58,.2),kind.y);
          float t=r.y*.8+r.x*.5,strip=smoothstep(.1,.16,t)*(1.-smoothstep(.34,.44,t));
          vec3 c=vec3(.07,.062,.042)*(.6+.6*n.z)+vec3(.95,.78,.5)*strip*.42;
          c+=vec3(.8,.44,.14)*pow(1.-max(0.,dot(n,v)),3.)*.3;
          c*=.45+.55*bevel;
          float past=P.z-front,wave=exp(-(past>0.?past*.2:-past*.6))*light;
          c+=vec3(.62,.36,.1)*wave*.45;
          c=mix(c,tint*(.72+.2*sin(clock*2.+P.z))+wave*.6,kind.x);
          gl_FragColor=vec4(haze(c,d,P.z),1.);
        }`,
    })
  );
}

// Streaks of data. They overtake the camera, a few pixels wide at any distance.
function streaks(uniforms, count) {
  const rand = rng(19),
    seed = [];
  for (let i = 0; i < count; i++)
    seed.push(rand() * Math.PI * 2, 0.35 + 0.6 * Math.sqrt(rand()), rand(), rand());
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(seed), 4));
  geometry.instanceCount = count;
  return new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `
        attribute vec4 seed;
        uniform vec2 frame;
        uniform float clock,light;
        varying vec2 q;
        varying vec3 paint;
        ${SHAPE}
        void main(){
          float span=${(SHAFT - 3).toFixed(1)};
          float z=-1.5-mod(seed.z*span+clock*(5.+13.*seed.w),span);
          float reach=.5+2.6*fract(seed.w*7.);
          float r=seed.y*(wide(z)-.35);
          vec3 a=vec3(vec2(cos(seed.x),sin(seed.x))*r,z),b=a-vec3(0.,0.,reach);
          a.y+=${CORE.toFixed(2)};b.y+=${CORE.toFixed(2)};
          float near=cameraPosition.z-.5;
          a.z=min(a.z,near);b.z=min(b.z,near-.01);
          vec4 p=projectionMatrix*viewMatrix*vec4(bow(a),1.),t=projectionMatrix*viewMatrix*vec4(bow(b),1.);
          vec2 dir=(t.xy/t.w-p.xy/p.w)*frame;
          dir/=max(length(dir),1e-3);
          vec4 at=mix(p,t,position.x);
          float w=max(.9,(.008+.016*fract(seed.z*11.))*projectionMatrix[1][1]*frame.y*.5/at.w);
          at.xy+=vec2(-dir.y,dir.x)*position.y*(w+.7)*2./frame*at.w;
          gl_Position=at;
          q=vec2(position.x,position.y);
          float d=cameraPosition.z-z;
          float show=smoothstep(.5,5.,d)*exp(-d*d*.0011)*smoothstep(0.,4.,span+1.5+z)*step(b.z,a.z-.05);
          paint=mix(vec3(1.,.56,.2),vec3(.5,1.,.44),step(.55,fract(seed.z*5.)))*show*(.4+.8*light);
        }`,
      fragmentShader: `
        varying vec2 q;varying vec3 paint;
        void main(){
          float a=(1.-q.y*q.y)*pow(q.x,1.6)*(1.-smoothstep(.96,1.,q.x));
          gl_FragColor=vec4(paint*a+a*a*.35*dot(paint,vec3(.33)),1.);
        }`,
    })
  );
}

// The energy around the H: a glow, fine rays and a ring which keeps opening.
function halo(uniforms) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(9, 9),
    new T.ShaderMaterial({
      uniforms: { clock: uniforms.clock, strength: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
        varying vec2 q;uniform float clock,strength;
        void main(){
          float r=length(q),a=atan(q.y,q.x);
          float rays=.5+.5*sin(a*9.+clock*.8)*sin(a*5.-clock*1.3+1.)+.35*sin(a*23.-clock*2.1);
          float fade=(1.-smoothstep(1.6,4.4,r));
          vec3 c=vec3(1.,.5,.14)*exp(-r*.95)*1.5*(.75+.4*rays)+vec3(1.,.82,.46)*exp(-r*r*.9)*.9;
          for(int i=0;i<2;i++){
            float t=fract(clock*.55+float(i)*.5),d=r-1.1-2.7*t;
            c+=mix(vec3(1.,.86,.5),vec3(.9,.36,.08),t)*exp(-d*d*160.)*(1.-t)*.8;
          }
          gl_FragColor=vec4(c*fade*strength,1.);
        }`,
    })
  );
  return mesh;
}

// Light at the far end. It hides the exhibition until the camera is close.
function gleam(uniforms) {
  return new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { ...uniforms, veil: { value: 1 }, size: { value: 5 } },
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: `
        varying vec2 q;uniform float size;
        ${SHAPE}
        void main(){
          q=position.xy;
          vec3 p=bow(vec3(position.xy*size+vec2(0.,${CORE.toFixed(2)}),${(-SHAFT + 0.2).toFixed(1)}));
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        varying vec2 q;uniform float veil,light,dawn;uniform vec3 exit;
        void main(){
          float r=length(q);
          vec3 c=vec3(.007,.03,.017)+vec3(.012,.036,.016)*light;
          c+=(vec3(1.,.72,.36)*exp(-r*r*14.)+exit*.9*exp(-r*r*4.))*dawn;
          gl_FragColor=vec4(c*veil,veil);
        }`,
    })
  );
}

export function tunnel(shared, crest) {
  const scene = new T.Scene();
  const uniforms = {
    clock: shared.clock,
    frame: shared.frame,
    bend: { value: new T.Vector2() },
    start: { value: 0 },
    light: { value: 0 },
    dawn: { value: 0 },
    front: { value: 0 },
    exit: { value: new T.Color(0.5, 0.22, 0.07) },
  };
  const shell = walls(uniforms),
    parts = fittings(uniforms),
    rush = streaks(uniforms, 170),
    end = gleam(uniforms),
    aura = halo(uniforms);
  end.renderOrder = 1;
  aura.renderOrder = 2;
  rush.renderOrder = 3;
  const emblem = new T.Mesh(crest, machine(shared));
  emblem.rotation.order = 'ZYX';
  scene.add(shell, parts, emblem, end, aura, rush);
  for (const part of [shell, parts, end, rush]) part.frustumCulled = false;
  const materials = scene.children.map((o) => o.material);
  // Seen from the laboratory, the shaft only shows inside its opening.
  for (const material of materials)
    Object.assign(material, { stencilRef: 3, stencilFunc: T.EqualStencilFunc });

  const opening = new T.Vector3();
  return {
    scene,
    emblem,
    // The far end on the screen, from -1 to 1, and its distance.
    exit: { x: 0, y: 0, away: SHAFT },
    update(s, camera, outside) {
      for (const material of materials) material.stencilWrite = outside;
      const front = lead(s),
        flying = range(s, DIVE + 0.46, MOUTH + 0.1);
      uniforms.start.value = Math.min(camera.position.z, LIP);
      uniforms.bend.value.set(bend[0](s), bend[1](s));
      uniforms.light.value = range(s, DIVE + 0.36, DIVE + 0.6);
      uniforms.dawn.value = range(s, MOUTH + 0.2, GLIMPSE + 0.1);
      uniforms.front.value = front;
      emblem.visible = front > -SHAFT - 5.9;
      const ahead = uniforms.start.value - front;
      emblem.position.set(
        bend[0](s) * ahead * ahead,
        CORE + bend[1](s) * ahead * ahead - 0.12 * Math.sin(flying * Math.PI),
        front
      );
      emblem.rotation.set(
        Math.PI / 2,
        0.35 * Math.sin(flying * Math.PI),
        -2 * Math.PI * range(s, DIVE + 0.5, GLIMPSE)
      );
      emblem.scale.setScalar(1 - 0.25 * flying);
      aura.visible = emblem.visible;
      aura.position.copy(emblem.position);
      aura.position.z -= 0.5;
      aura.material.uniforms.strength.value =
        range(s, DIVE + 0.4, DIVE + 0.62) * (1 - range(s, GLIMPSE + 0.1, GLIMPSE + 0.24));
      end.material.uniforms.veil.value = 1 - range(s, GLIMPSE + 0.01, GLIMPSE + 0.2);
      const reach = uniforms.start.value + SHAFT;
      opening.set(bend[0](s) * reach * reach, CORE + bend[1](s) * reach * reach, -SHAFT).project(camera);
      Object.assign(this.exit, { x: opening.x, y: opening.y, away: Math.max(0, camera.position.z + SHAFT) });
    },
  };
}
