import * as T from 'three';
import { rng } from './random.js';
import { range } from './timeline.js';

// A seeded, layered dust cloud, painted once by the GPU. The foreground stars and
// architecture remain in 3D so they move at different speeds during the camera
// flight. Call `paint` before the first frame.
export function sky(renderer) {
  const rand = rng(7123);
  const field = new T.DataTexture(
    Uint8Array.from({ length: 65536 }, () => rand() * 256),
    256,
    256,
    T.RedFormat
  );
  field.needsUpdate = true;
  const target = new T.WebGLRenderTarget(1440, 900, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    wrapS: T.MirroredRepeatWrapping,
    wrapT: T.MirroredRepeatWrapping,
  });
  const brush = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { field: { value: field } },
      vertexShader: 'varying vec2 spot;void main(){spot=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `
        uniform highp sampler2D field;
        varying vec2 spot;
        float pick(ivec2 at){
          int k=at.x+at.y*256;
          return texelFetch(field,ivec2(k,k>>8)&255,0).r;
        }
        float n(vec2 p){
          ivec2 i=ivec2(floor(p));
          vec2 f=smoothstep(0.,1.,fract(p));
          return mix(mix(pick(i),pick(i+ivec2(1,0)),f.x),mix(pick(i+ivec2(0,1)),pick(i+1),f.x),f.y);
        }
        void main(){
          float x=spot.x-.5,y=.58-spot.y;
          float plume=y+.27*x-.28*x*x,far=x*x*2.+y*y;
          float f=n(vec2(6.*x,7.*y));
          vec2 d=vec2(7.*x+f,10.*plume+f*1.78);
          float cloud=.46*n(d)+.28*n(d*2.)+.15*n(d*vec2(5.,4.))+.08*n(d*vec2(11.,9.))+.03*n(d*vec2(34.,31.));
          float mist=pow(cloud,2.5)*exp(-abs(plume+f*.14-.075)*12.)*exp(-far*2.);
          float halo=exp(-far*12.),core=exp(-far*42.);
          float horizon=exp(-abs(y-.403-.073*cos(9.*x))*17.);
          // Fine grain hides the steps between dark colors.
          ivec2 at=ivec2(gl_FragCoord.xy);
          float grain=(fract(pick(at)+pick(at+(at.yx>>8)*ivec2(57,91)+19))-.5)*4.;
          vec3 c=vec3(5.,5.,13.)+grain+halo*vec3(33.,22.,85.)+mist*vec3(113.,74.,213.)
            +core*vec3(52.,45.,60.)+horizon*vec3(35.,24.,79.);
          gl_FragColor=vec4(c/255.,1.);
        }`,
    })
  );
  const scene = new T.Scene(),
    camera = new T.Camera();
  brush.frustumCulled = false;
  scene.add(brush);
  const mesh = backdrop(
    { map: { value: target.texture }, shift: { value: new T.Vector2() } },
    `uniform sampler2D map;
    uniform vec2 shift;
    varying vec2 spot;
    void main(){gl_FragColor=vec4(texture2D(map,spot+shift).rgb,1.);}`
  );
  const use = (work) => {
    renderer.setRenderTarget(target);
    const result = work();
    renderer.setRenderTarget(null);
    return result;
  };
  return Object.assign(mesh, {
    // Start on the shader. The target must be in use, because its color space
    // identifies the program.
    prepare: (compiled) => use(() => compiled(scene, camera, scene)),
    paint() {
      use(() => renderer.render(scene, camera));
      for (const o of [brush.geometry, brush.material, field]) o.dispose();
    },
    dispose: () => target.dispose(),
  });
}

// Fills the frame behind everything else. It is drawn after the solid parts of
// a scene, so the pixels they cover cost nothing.
export function backdrop(uniforms, fragmentShader) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      uniforms,
      vertexShader: 'varying vec2 spot;void main(){spot=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader,
    })
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return mesh;
}

export function dust(count) {
  const rand = rng(19);
  const geometry = new T.BufferGeometry(),
    pos = [],
    seed = [];
  for (let i = 0; i < count; i++) {
    const z = rand() * 32 - 24;
    const a = rand() * 6.283,
      rad = 0.82 + Math.pow(rand(), 1.2) * 14;
    const x = rad * Math.cos(a);
    const y = i % 2 ? rad * Math.sin(a) : rand() * 17 - 8.5;
    pos.push(x, y - 0.21 * x + 0.61, z);
    seed.push(rand(), rand(), rand());
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('seed', new T.Float32BufferAttribute(seed, 3));
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { clock: { value: 0 }, ratio: { value: 1 } },
    vertexShader: `
      uniform float clock,ratio;
      attribute vec3 seed;
      varying float intensity;
      varying float hue;
      void main(){
        vec3 p=position;
        float phase=clock*(.09+seed.x*.23)+seed.y*58.;
        p.xy+=vec2(cos(phase),sin(phase))*.16;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float z=-mv.z;
        intensity=(.36+.27*sin(phase*3.)+.51*seed.z)*smoothstep(.9,3.,z);
        hue=seed.x;
        gl_PointSize=ratio*clamp((19.+seed.y*seed.y*42.)/z,1.5,16.);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying float intensity,hue;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        float f=length(uv);
        float opacity=exp(-35.*f*f)+.18*exp(-12.*f*f);
        gl_FragColor=vec4(mix(vec3(.55,.4,1.),vec3(.87,.93,1.),hue),intensity*opacity);
      }`,
  });
  return new T.Points(geometry, material);
}

// The distant skyline frames a clear corridor into the district. Buildings and
// illuminated antennae share a single draw call, including individual windows.
export function skyline() {
  const rand = rng(46),
    blocks = [];
  for (let row = 0; row < 6; row++) {
    const z = -19 - row * 6;
    for (let x = -36; x < 36; ) {
      const w = 0.51 + rand() * 1.86,
        d = 1 + rand() * 1.05;
      const center = x + w / 2;
      const span = Math.min(1, Math.abs(center) / (9 + row * 2));
      const roof = -8.9 - row * 0.9 + span * (2.2 + rand() * 6.4) + rand() * 2.2;
      const base = -25;
      const h = roof - base,
        az = z - rand() * 3;
      const kind = rand();
      if (Math.abs(center) < 10.5) {
        x += w + 0.11 + rand() * 0.72;
        continue;
      }
      blocks.push([center, base + h / 2, az, w, h, d, kind]);
      if (kind > 0.41) {
        blocks.push([center, roof + 0.27, az, w * 0.74, 0.54, d * 0.78, kind]);
        if (kind > 0.64) {
          const a = 0.41 + rand() * 1.5;
          blocks.push([center, roof + 0.54 + a / 2, az, 0.038, a, 0.041, kind]);
          blocks.push([center, roof + 0.54 + a, az, 0.079, 0.096, 0.08, 2]);
        }
      }
      x += w + 0.11 + rand() * 0.72;
    }
  }
  const geo = new T.BoxGeometry();
  geo.setAttribute('kind', new T.InstancedBufferAttribute(new Float32Array(blocks.map((b) => b[6])), 1));
  const material = new T.ShaderMaterial({
    uniforms: { reveal: { value: 0 } },
    vertexShader: `
      attribute float kind;
      varying vec3 point,face;
      varying float tag;
      varying vec2 panel;
      varying vec2 dimensions;
      void main(){
        vec4 P=instanceMatrix*vec4(position,1.);
        point=P.xyz;
        face=normal;tag=kind;
        panel=uv;
        dimensions=vec2(abs(normal.x)>.1?instanceMatrix[2][2]:instanceMatrix[0][0],instanceMatrix[1][1]);
        gl_Position=projectionMatrix*modelViewMatrix*P;
      }`,
    fragmentShader: `
      varying vec3 point,face;
      varying vec2 panel;
      varying vec2 dimensions;
      varying float tag;
      uniform float reveal;
      float hash(vec2 p){return fract(sin(dot(p,vec2(91.23,113.32)))*4312.456);}
      void main(){
        vec2 local=panel*dimensions;
        vec2 pixel=local*vec2(13.,10.);
        float pick=hash(floor(pixel)+tag);
        float floorLight=hash(vec2(floor(pixel.y),tag));
        vec2 sub=fract(pixel);
        float mask=step(.24,sub.x)*step(.49,sub.y)*step(.66,pick);
        mask*=.32+.8*floorLight;
        float depth=smoothstep(18.,49.,-point.z);
        vec3 fog=vec3(.21,.13,.42)*depth;
        vec3 lights=mix(vec3(.41,.53,.98),vec3(1.,.71,.44),step(.957,pick));
        vec3 base=vec3(.018,.02,.057)+vec3(.041,.032,.112)*(tag+abs(face.x));
        vec3 lit=lights*mask*(.48+reveal*.38);
        float edge=min(panel.x,1.-panel.x)*dimensions.x;
        float top=dimensions.y-local.y;
        vec3 neon=mix(vec3(.71,.18,.91),vec3(.25,.56,1.),step(.58,tag));
        float ridge=exp(-95.*abs(top-.065));
        float stripe=exp(-120.*abs(edge-.06));
        if(tag>.22)lit+=neon*ridge;
        if(tag>.58)lit+=neon*stripe*.72;
        if(tag>.79)lit+=vec3(.28,.24,.55)*step(.939,fract(local.y*1.32));
        if(face.y>.5){
          base+=vec3(.062,.05,.14);
          lit=vec3(0.);
        }
        vec3 color=base+fog+lit;
        color+=vec3(.056,.032,.115)*smoothstep(-14.,-3.,point.y);
        color+=vec3(.12,.059,.19)*smoothstep(18.,45.,-point.z)*exp(-abs(point.y+9.)*.3);
        if(tag>1.)color=vec3(1.,.35,.72);
        gl_FragColor=vec4(color*(.56+.44*reveal),1.);
      }`,
  });
  const towers = new T.InstancedMesh(geo, material, blocks.length);
  const matrix = new T.Matrix4();
  blocks.forEach(([x, y, z, w, h, d], i) =>
    towers.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z))
  );
  return towers;
}

// Thin rings of light around the emblem.
export function orbits() {
  const group = new T.Group();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d'),
    light = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [distance, color] of [
    [0, '#fff'],
    [0.036, '#e9e4ff'],
    [0.095, '#b8a6ffb0'],
    [0.28, '#9177ff55'],
    [1, '#6c47ff00'],
  ])
    light.addColorStop(distance, color);
  c.fillStyle = light;
  c.fillRect(0, 0, 128, 128);
  const map = new T.CanvasTexture(canvas);
  const items = [];
  for (let j = 0; j < 3; j++) {
    const path = new T.Group();
    path.rotation.z = 0.29 + j * 0.045;
    path.position.z = -0.63;
    group.add(path);
    const radius = 3.56 + j * 0.28;
    const point = (a) =>
      new T.Vector3(radius * Math.cos(a), (0.77 + j * 0.06) * Math.sin(a), 2.55 * Math.sin(a));
    const pos = [],
      colors = [];
    for (let i = 0; i <= 320; i++) {
      const a = (i / 320) * 2 * Math.PI;
      const f = Math.pow(0.5 + 0.5 * Math.cos(2 * a + 0.9 + j * 0.62), 3);
      pos.push(...point(a).toArray());
      colors.push(0.32 * f, 0.25 * f, 0.86 * f);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const line = new T.Line(
      geo,
      new T.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      })
    );
    const flare = new T.Sprite(
      new T.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending })
    );
    const size = j === 0 ? 0.94 : 0.46;
    flare.scale.set(size, size, 1);
    path.add(line, flare);
    items.push({ line, flare, point });
  }
  return {
    group,
    update(time, p) {
      items.forEach(({ line, flare, point }, i) => {
        const alpha = 1 - range(p, 0.05, 0.35);
        line.material.opacity = alpha * (i === 0 ? 0.72 : 0.36);
        flare.material.opacity = alpha;
        flare.position.copy(point(time * 0.11 + i * 2.6 + 0.42 + p * 2.2));
      });
    },
  };
}
