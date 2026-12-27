import * as T from 'three';
import { computer, GLASS, KEYBOARD, keyboard } from './computer.js';
import { BLINDS, DISKS, MUG, POT, surroundings } from './desk.js';
import { rng } from './random.js';
import { solid } from './solid.js';
import { curve, INSIDE, narrow } from './timeline.js';

// The opening: a computer from around 1990 on a wooden desk, in the last light
// of the day. Its display is the way into the rest of the journey.

// Where the sun comes from. It reaches the desk through the blinds.
const SUN = new T.Vector3(-1, 0.57, 0.46);
const SHADOWS = 1536;

// Noise as a tile, so distant surfaces stay calm. Red holds the grain of wood,
// green large stains, blue fine dust and alpha the specks in a glaze.
function grain() {
  const size = 512,
    data = new Uint8Array(size * size * 4),
    rand = rng(77);
  const field = (across, down) => {
    const values = Float32Array.from({ length: across * down }, rand);
    return (u, v) => {
      const x = u * across,
        y = v * down,
        i = Math.floor(x),
        j = Math.floor(y);
      let a = x - i,
        b = y - j;
      a *= a * (3 - 2 * a);
      b *= b * (3 - 2 * b);
      const l = i % across,
        r = (i + 1) % across,
        t = (j % down) * across,
        n = ((j + 1) % down) * across;
      return (
        (values[t + l] * (1 - a) + values[t + r] * a) * (1 - b) +
        (values[n + l] * (1 - a) + values[n + r] * a) * b
      );
    };
  };
  const bend = field(3, 5),
    lines = field(5, 90),
    fibre = field(18, 256),
    wide = field(5, 7),
    small = field(19, 23);
  for (let j = 0, at = 0; j < size; j++)
    for (let i = 0; i < size; i++, at += 4) {
      const u = i / size,
        v = j / size;
      const ring = 0.5 + 0.5 * Math.sin(2 * Math.PI * (v * 7 + 2.4 * bend(u, v)));
      data[at] = 255 * (0.3 * ring ** 2 + 0.38 * lines(u, v) + 0.32 * fibre(u, v));
      data[at + 1] = 255 * (0.62 * wide(u, v) + 0.38 * small(u, v));
      data[at + 2] = 255 * rand();
    }
  for (let k = 0; k < 900; k++) {
    const x = rand() * size,
      y = rand() * size,
      r = 0.8 + 2.6 * rand() ** 3;
    for (let v = Math.floor(y - r); v <= y + r; v++)
      for (let u = Math.floor(x - r); u <= x + r; u++)
        if (Math.hypot(u - x, v - y) < r)
          data[(((v + size) % size) * size + ((u + size) % size)) * 4 + 3] = 150 + 105 * rand();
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

function lettering(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'));
  return new T.CanvasTexture(c);
}

// How much sun passes the blinds on its way to a point. The stripes are sharp
// near the window and blur with distance.
const float = (v) => `(${Number.isInteger(v) ? v + '.' : +v.toFixed(5)})`;
const WINDOW = `
  float blinds(vec3 p){
    float way=max(0.,p.x-${float(BLINDS.x)});
    vec2 hole=p.yz+vec2(${float(-SUN.y / SUN.x)},${float(-SUN.z / SUN.x)})*way;
    float blur=.1+.085*way;
    float slat=abs(fract((hole.x-${float(BLINDS.low + 0.1)})*${float(1 / BLINDS.pitch)})-.5)*2.;
    float open=smoothstep(.34-blur,.34+blur,slat);
    open*=1.-smoothstep(3.2-.12*way,3.5+.12*way,hole.x);
    // One window beside the computer, and another one closer to the visitor.
    open*=smoothstep(${float(BLINDS.back)},${float(BLINDS.back + 0.3)},hole.y);
    open*=1.-smoothstep(1.7,3.1,hole.y)*(1.-smoothstep(4.2,5.6,hole.y));
    open*=1.-.55*smoothstep(-1.,2.4,p.x);
    return open*(1.-.8*(1.-smoothstep(.05,.1+.06*way,abs(hole.y-.62))));
  }`;

function surfaces(depth, matrix) {
  return new T.ShaderMaterial({
    uniforms: { depth: { value: depth }, sun: { value: matrix }, grain: { value: grain() } },
    vertexShader: `
      attribute vec3 tint,finish;
      uniform mat4 sun;
      varying vec3 p,n,color,style,shade;
      void main(){
        p=position;n=normal;color=tint;style=finish;
        shade=(sun*vec4(position+normal*.007,1.)).xyz*.5+.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 p,n,color,style,shade;
      uniform highp sampler2DShadow depth;
      uniform sampler2D grain;
      const vec3 L=vec3(${SUN.clone().normalize().toArray().map(float)});
      ${WINDOW}
      float near(vec2 center,vec2 half_,float soft){
        return exp(-soft*length(max(abs(p.xz-center)-half_,0.)));
      }
      void main(){
        vec3 N=normalize(n),V=normalize(cameraPosition-p);
        float kind=style.z,facing=dot(N,L),gloss=style.x;
        vec3 surface=color;
        vec2 uv=abs(N.y)>.6?p.xz:abs(N.x)>.6?p.zy:p.xy;
        float ao=1.,through=0.;
        if(kind==1.||kind==5.||kind==6.){
          if(kind==5.)uv=uv.yx;
          vec4 g=texture2D(grain,uv*vec2(.21,.43)+color.r*.7);
          surface*=.32+1.25*g.r*g.r+.42*g.g;
          gloss*=.55+.6*g.r;
        }else if(kind==2.){
          vec4 g=texture2D(grain,uv*.9+p.z*.13);
          surface*=.8+.3*g.b*g.g+.18*g.g;
          surface*=1.-.72*g.a;
        }else if(kind==3.){
          // A leaf: a pale rib, side veins and cream stains.
          float x=style.x,y=style.y,side=abs(x);
          vec4 g=texture2D(grain,vec2(x*.34,y*.3+side*.16)+color.g*9.);
          float rib=exp(-side*side*900.),vein=abs(fract((y-side*.36)*6.)-.5)*2.;
          surface*=.66+.7*g.g;
          surface=mix(surface,vec3(.42,.42,.11),smoothstep(.6,.78,g.g)*.45);
          surface*=1.-.26*smoothstep(.72,1.,vein)*(1.-side*.5);
          surface=mix(surface,vec3(.36,.42,.13),rib*.6);
          gloss=.75;
          through=max(0.,-facing);
        }else{
          vec4 g=texture2D(grain,uv*.83+p.z*.21);
          surface*=.8+.27*g.b+.14*g.g;
          if(kind==4.){
            // The gaps between the keys are deep and dark.
            float up=p.y-${float(KEYBOARD.y + 0.074)}+(p.z-${float(KEYBOARD.z)})*${float(KEYBOARD.tilt)};
            ao=.16+.84*smoothstep(-.005,.1,up);
          }
          if(gloss==0.)gloss=.22;
        }
        float light=0.;
        if(facing>0.||through>0.){
          light=kind==6.?.6:blinds(p);
          if(light>.004&&kind!=6.){
            float open=0.;
            for(int i=0;i<4;i++){
              vec2 o=vec2(i&1,i>>1)*2.-1.;
              open+=texture(depth,shade+vec3(vec2(o.x+o.y*.4,o.y-o.x*.4)*.00075,-.0011));
            }
            light*=open*.25;
          }
        }
        if(abs(p.y)<.002){
          ao*=1.-.9*near(vec2(0.,-.68),vec2(1.24,.84),9.);
          ao*=1.-.85*near(vec2(0.,${float(KEYBOARD.z)}),vec2(1.35,.42),13.);
          ao*=1.-.85*near(vec2(${float(DISKS.x)},${float(DISKS.z)}),vec2(.36,.37),12.);
          ao*=1.-.8*exp(-12.*max(0.,length(p.xz-vec2(${float(MUG.x)},${float(MUG.z)}))-.37));
          ao*=1.-.8*exp(-9.*max(0.,length(p.xz-vec2(${float(POT.x)},${float(POT.z)}))-.47));
        }
        // The window as a wide, soft source, and the light which the room returns.
        vec3 W=vec3(-3.,1.7,.6)-p;
        float far=dot(W,W),glow=max(0.,dot(N,W)*inversesqrt(far)*.72+.28)/(1.+.2*far);
        float depthOf=.22+.78*smoothstep(-3.1,-.9,p.z);
        vec3 room=vec3(.10,.070,.044)*(.72+.38*N.y)+vec3(.30,.196,.112)*max(0.,N.z);
        room+=vec3(.12,.05,.018)*max(0.,-N.y)*exp(-1.6*p.y);
        vec3 c=surface*(room*depthOf+glow*vec3(1.25,.66,.27))*ao;
        c+=surface*light*vec3(7.4,3.35,.95)*(max(0.,facing)+through*vec3(.42,.5,.14))*(.35+.65*ao);
        // The tube lights the inside of its frame and the first keys.
        vec3 S=vec3(0.,${float(GLASS.y)},.5)-p;
        c+=surface*vec3(.16,.42,.13)*ao*max(0.,dot(N,normalize(S)))/(1.+3.6*dot(S,S));
        // Highlights of the sun, and the bright window in polished wood.
        float shine=pow(max(0.,dot(normalize(V+L),N)),36.)*light;
        vec3 R=reflect(-V,N);
        if(R.x<-.05&&gloss>.3){
          vec3 hit=p+R*((${float(BLINDS.x)}-p.x)/R.x);
          float pane=smoothstep(-3.2,-2.2,hit.z)*(1.-smoothstep(2.6,4.4,hit.z))*(1.-smoothstep(2.8,3.8,hit.y));
          shine+=pane*.16*pow(1.-max(0.,dot(N,V)),3.);
        }
        c+=vec3(1.,.6,.27)*shine*gloss*1.1*ao;
        if(kind!=3.)c+=color*style.y*(kind==7.?.35+.75*smoothstep(-.2,3.,p.y):1.);
        // Dust in the air scatters some of the light close to the window.
        c+=vec3(.075,.031,.008)*exp(-1.25*max(0.,p.x+3.1));
        c=c*(1.+c*.16)/(1.+c*.82);
        c=pow(c,vec3(.4545));
        gl_FragColor=vec4(c+(texture2D(grain,gl_FragCoord.xy/512.).b-.5)*.018,1.);
      }`,
  });
}

// The glass of the tube bulges towards the visitor. It marks the pixels through
// which the technology core shows later.
function glass() {
  const title = lettering(222, 144, (c) => {
    c.fillStyle = '#041209';
    c.fillRect(0, 0, 222, 144);
    c.font = 'bold 34px monospace';
    // The width of the letters depends on the fonts of the device.
    const wide = c.measureText?.('Developer')?.width || 168,
      size = Math.min(34, (34 * 166) / wide);
    c.font = `bold ${size}px monospace`;
    c.shadowBlur = 5;
    c.shadowColor = '#d8ff9a90';
    c.fillStyle = '#fff4c6';
    c.fillText('Creative', 21, 66);
    c.shadowColor = '#6dff3a';
    c.fillStyle = '#8dff55';
    c.fillText('Developer', 21, 100);
    c.fillRect(21 + (wide * size) / 34 + 6, 80, 9, 20);
  });
  title.magFilter = T.NearestFilter;
  const material = new T.ShaderMaterial({
    uniforms: { title: { value: title }, opacity: { value: 1 } },
    stencilWrite: true,
    stencilRef: 1,
    stencilZPass: T.ReplaceStencilOp,
    vertexShader: `
      varying vec2 v;
      varying vec3 p;
      void main(){
        v=uv;p=position;
        vec2 q=uv*2.-1.;
        p.z+=.085*(1.-dot(q,q)*.5);
        p.y+=${float(GLASS.y)};p.z+=${float(GLASS.z - 0.012)};
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      varying vec3 p;
      uniform sampler2D title;
      uniform float opacity;
      void main(){
        vec2 q=v*2.-1.,a=abs(q);
        vec3 c=texture2D(title,(v-.5)*1.04+.5).rgb;
        float near=dot(q,q);
        c+=vec3(.014,.10,.042)*(1.-.6*near);
        c*=.93+.07*sin(v.y*904.);
        // The bright window in the curved glass, crossed by its slats.
        vec2 w=vec2(q.x+.8-.16*q.y*q.y,q.y-.42);
        float pane=(1.-smoothstep(.05,.1,abs(w.x)))*(1.-smoothstep(.2,.36,abs(w.y)));
        c+=vec3(.30,.27,.17)*pane*(.3+.7*smoothstep(.2,.6,abs(fract(w.y*7.)-.5)*2.))*.34;
        c+=vec3(.05,.07,.045)*smoothstep(.55,1.,a.y)*step(0.,q.y)*(1.-a.x);
        float rim=max(a.x+.06*a.y*a.y,a.y+.04*a.x*a.x);
        c*=1.-.82*smoothstep(.74,1.03,rim);
        gl_FragColor=vec4(c,opacity);
      }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(GLASS.width + 0.04, GLASS.height + 0.04, 36, 24), material);
  mesh.frustumCulled = false;
  return mesh;
}

// Specks of dust. They drift slowly and only show where the sun meets them.
function motes(rand) {
  const seeds = Float32Array.from({ length: 1800 }, rand);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(seeds, 3));
  const points = new T.Points(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { clock: { value: 0 }, height: { value: 1 } },
      vertexShader: `
        uniform float clock,height;
        varying float strength;
        ${WINDOW}
        void main(){
          vec3 q=position;
          float turn=q.x*61.+q.z*17.;
          vec3 p=fract(q+clock*vec3(.0021,-.0032,.0014)*(.5+q.yzx))*vec3(5.4,3.2,5.2)+vec3(-3.,.05,-2.);
          p+=.05*vec3(sin(clock*.31+turn),cos(clock*.23+turn*1.3),sin(clock*.19+turn*2.));
          vec4 view=viewMatrix*vec4(p,1.);
          float size=(.0035+.0065*q.y*q.y*q.y)*height*projectionMatrix[1][1]/-view.z;
          strength=blinds(p)*(.3+.7*q.z)*(.6+.4*sin(clock*.7+turn))*min(1.,size*.5);
          strength*=smoothstep(.4,1.4,-view.z);
          gl_PointSize=max(2.,size);
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader: `
        varying float strength;
        void main(){
          float far=length(gl_PointCoord-.5);
          gl_FragColor=vec4(vec3(1.,.74,.4),strength*(1.-smoothstep(.12,.5,far)));
        }`,
    })
  );
  points.frustumCulled = false;
  return points;
}

// The camera starts in front of the computer and glides low past the plant. Then
// it swings to the other side, where the dark shelves leave room for the text,
// and moves through the glass. A phone keeps to the middle and stays further away.
const ABOUT = 5.1;
const path = {
  x: curve([
    [0.15, 0],
    [2.1, -0.95],
    [ABOUT - 0.3, 1.5],
    [5.75, 1.5],
    [INSIDE, 0],
  ]),
  y: curve([
    [0.15, 2.3],
    [2.1, 1.2],
    [ABOUT - 0.3, 1.9],
    [5.75, 1.9],
    [INSIDE, GLASS.y],
  ]),
  z: curve([
    [0.15, 1],
    [2.1, 0.72],
    [ABOUT - 0.3, 0.96],
    [5.75, 0.94],
    [INSIDE, 0],
  ]),
  aimX: curve([
    [0.15, 0],
    [2.1, -0.5],
    [ABOUT - 0.3, 1.3],
    [5.75, 1.3],
    [INSIDE, 0],
  ]),
  aimY: curve([
    [0.15, 1.02],
    [2.1, 0.86],
    [ABOUT - 0.3, 1.3],
    [5.75, 1.3],
    [INSIDE, GLASS.y],
  ]),
};
const tall = {
  y: curve([
    [0.15, 2.9],
    [2.3, 1.7],
    [ABOUT - 0.3, 2.2],
    [5.75, 2.2],
    [INSIDE, GLASS.y],
  ]),
  z: curve([
    [0.15, 1],
    [2.3, 0.8],
    [ABOUT - 0.3, 0.94],
    [5.75, 0.92],
    [INSIDE, 0],
  ]),
  aimY: curve([
    [0.15, 1.02],
    [2.3, 0.75],
    [ABOUT - 0.3, 0.1],
    [5.75, 0.1],
    [INSIDE, GLASS.y],
  ]),
};
const CLOSE = 0.42; // Where the camera ends, just in front of the glass
const FOV = 29;

export function deskCamera(s, aspect) {
  const phone = narrow(aspect),
    // The text stands beside the computer on a wide screen, and below it on others.
    side = aspect > 1 ? 1 : 0,
    mix = (key) => T.MathUtils.lerp(path[key](s), (tall[key] || path[key])(s), phone);
  // Far enough to see the whole keyboard, which is closer than the monitor.
  const slope = Math.tan((FOV * Math.PI) / 360),
    front = KEYBOARD.z + 0.44;
  const far = Math.max(6.95, front + (KEYBOARD.width / 2 + 0.07) / (slope * aspect));
  return {
    x: path.x(s) * side,
    y: mix('y'),
    z: T.MathUtils.lerp(CLOSE, far, mix('z')),
    targetX: path.aimX(s) * side,
    targetY: mix('aimY'),
    fov: FOV,
  };
}

export function retro() {
  const rand = rng(206),
    scene = new T.Scene(),
    overlay = new T.Scene(),
    s = solid(30);
  // From front to back, so hidden surfaces cost little.
  const keys = keyboard(s);
  computer(s);
  surroundings(s, rand);
  // The light is stationary, so its depth map is rendered only once.
  const light = new T.OrthographicCamera(-4.1, 4.1, 3, -3, 0.1, 20);
  light.position
    .copy(SUN)
    .multiplyScalar(8)
    .add(new T.Vector3(-0.4, 1, 0));
  light.lookAt(-0.4, 1, 0);
  light.updateMatrixWorld();
  const depth = new T.DepthTexture(SHADOWS, SHADOWS);
  depth.compareFunction = T.LessEqualCompare;
  depth.minFilter = depth.magFilter = T.LinearFilter;
  const target = new T.WebGLRenderTarget(SHADOWS, SHADOWS, { depthTexture: depth });
  const matrix = new T.Matrix4().multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse);
  const body = new T.Mesh(s.geometry(), surfaces(depth, matrix));
  const labels = lettering(1536, 420, (c) => {
    c.font = 'bold 27px monospace';
    c.textAlign = 'center';
    c.fillStyle = '#2f1c0b';
    for (const [x, z, label] of keys) c.fillText(label, 768 + (x * 1536) / 2.6, 218 + (z * 420) / 0.711);
  });
  labels.anisotropy = 4;
  const letters = new T.Mesh(
    new T.PlaneGeometry(2.6, 0.711),
    new T.MeshBasicMaterial({ map: labels, transparent: true, opacity: 0.8, depthWrite: false })
  );
  letters.rotation.x = KEYBOARD.tilt - Math.PI / 2;
  letters.position.set(0, KEYBOARD.y + 0.1865, KEYBOARD.z + 0.0175);
  const screen = glass(),
    face = screen.clone(),
    dust = motes(rand);
  // The same picture, which fades out while the core appears behind the glass.
  face.material = screen.material.clone();
  face.material.uniforms.title.value = screen.material.uniforms.title.value;
  Object.assign(face.material, {
    transparent: true,
    depthTest: false,
    stencilFunc: T.EqualStencilFunc,
    stencilZPass: T.KeepStencilOp,
  });
  scene.add(body, letters, screen, dust);
  overlay.add(face);
  return {
    scene,
    overlay,
    face,
    bake(renderer) {
      const cast = new T.Scene(),
        solidOnly = new T.ShaderMaterial({
          side: T.DoubleSide,
          // The window and its slats are part of the light itself.
          vertexShader:
            'varying float x;void main(){x=position.x;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
          fragmentShader: 'varying float x;void main(){if(x<-2.94)discard;gl_FragColor=vec4(1.);}',
        });
      cast.add(new T.Mesh(body.geometry, solidOnly));
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(cast, light);
      renderer.setRenderTarget(null);
      solidOnly.dispose();
    },
    draw(renderer, camera, s, time) {
      const view = deskCamera(s, camera.aspect);
      camera.fov = view.fov;
      camera.position.set(view.x, view.y, view.z);
      camera.lookAt(view.targetX, view.targetY, 0);
      camera.updateProjectionMatrix();
      const { uniforms } = dust.material;
      uniforms.clock.value = time;
      uniforms.height.value = renderer.domElement.height / 2;
      renderer.render(scene, camera);
    },
    dispose: () => target.dispose(),
  };
}
