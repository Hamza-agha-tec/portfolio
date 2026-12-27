import * as T from 'three';
import { bake } from './bake.js';
import { displays } from './displays.js';
import * as P from './props.js';
import { wetGlass } from './rain.js';
import { solid } from './solid.js';
import { DISPLAY, HOME } from './timeline.js';

const { KIND, LOOKS: L } = P;
// Width, height and depth in metres. The front glass is at z = 0 and the desk
// faces a second window at the back.
const ROOM = [8.6, 3.55, 6.65];
const [W, H, D] = ROOM;
const DESK = { x: 1.35, z: -5.72, width: 3.6, depth: 1, top: 0.75 };
const PANEL = { x: 3.3, front: -0.9, back: -5.4, y: 3.32 }; // Floating ceiling.
const STAR = { x: -4.16, y: 1.98, z: -4.45, radius: 0.62 };

// The builders pause after each large part, so the page stays responsive.
function* shell(s) {
  const plaster = { color: 0x5a5670, gloss: 0.04 },
    dark = { color: 0x35323f, gloss: 0.05 };
  s.sheet({ color: 0x5b4a45, gloss: 0.62, kind: KIND.plank }, 0, 0.02, -D / 2, W, D, 0.088, 0, -Math.PI / 2);
  yield;
  s.sheet({ color: 0x4a4759, kind: KIND.cove }, 0, H - 0.03, -D / 2, W, D, 0.17, 0, Math.PI / 2);
  s.sheet(dark, -W / 2, H / 2, -D / 2, D, H, 0.12, Math.PI / 2);
  s.sheet(plaster, W / 2, H / 2, -D / 2, D, H, 0.12, -Math.PI / 2);
  s.box(
    dark,
    0,
    PANEL.y + 0.03,
    (PANEL.front + PANEL.back) / 2,
    PANEL.x * 2,
    0.06,
    PANEL.front - PANEL.back,
    { cell: 0.2, shade: true }
  );
  yield;
  for (const x of [-2.55, -0.85, 0.85, 2.55])
    for (const z of [-1.6, -3.15, -4.7])
      s.add(
        new T.CylinderGeometry(0.036, 0.036, 0.004, 20),
        { color: 0xffd2a4, glow: 1.6 },
        x,
        PANEL.y - 0.001,
        z
      );
  // Window frames at the back. The glass between them is a separate mesh.
  for (let i = -2; i <= 3; i++)
    s.box(L.ink, Math.min(4.27, Math.max(-4.27, i * 1.72 - 0.86)), H / 2, -D + 0.05, 0.045, H, 0.1, {
      cell: 0.25,
    });
  for (const y of [0.05, H - 0.05]) s.box(L.ink, 0, y, -D + 0.05, W, 0.09, 0.1, { cell: 0.2 });
  yield;
  // A slatted wall behind the sofa.
  const wood = { ...L.walnut, color: 0x6e4c38 };
  for (let z = -6.42; z < -2.55; z += 0.083)
    s.box(wood, -W / 2 + 0.045, H / 2, z, 0.05, H, 0.04, { cell: 0.42 });
  s.box(L.led, -W / 2 + 0.05, H / 2, -2.5, 0.02, H, 0.018);
  s.box(L.ink, -W / 2 + 0.05, H / 2, -2.47, 0.06, H, 0.03);
  s.at(STAR.x, STAR.y, STAR.z, () => P.star(s, STAR.radius), Math.PI / 2);
  yield;
  // Framed tilework.
  for (const [x, z, turn] of [
    [-W / 2, -1.45, 1],
    [W / 2, -1.25, -1],
  ]) {
    s.box(L.ink, x + turn * 0.025, 1.72, z, 0.05, 1.56, 1.16, { cell: 0.2 });
    s.sheet(
      { color: 0xb98f63, gloss: 0.45, kind: KIND.tile },
      x + turn * 0.0515,
      1.72,
      z,
      1.1,
      1.5,
      0.12,
      (turn * Math.PI) / 2
    );
  }
  // Curtains gathered at either end of the window.
  for (const side of [-1, 1]) {
    yield;
    s.box({ color: 0x8d87a0, kind: KIND.cloth }, side * 3.92, H / 2, -D + 0.27, 0.68, H - 0.04, 0.02, {
      cell: [0.021, 0.2, 0.1],
      bend(p, n) {
        const fold = p.x * 62 + Math.sin(p.x * 13) * 1.4;
        p.z += 0.042 * Math.sin(fold);
        n.x -= 2.2 * Math.cos(fold) * n.z;
        n.normalize();
      },
    });
  }
}

function* shelves(s) {
  const x = W / 2 - 0.17,
    from = -4.75,
    to = -2.35,
    mid = (from + to) / 2,
    levels = [0.42, 0.88, 1.34, 1.8, 2.26];
  for (const z of [from, mid, to])
    for (const dx of [-0.14, 0.14]) s.box(L.ink, x + dx, 1.2, z, 0.022, 2.4, 0.022, { cell: 0.3 });
  levels.forEach((y) => {
    s.box(L.walnut, x, y, mid, 0.32, 0.03, to - from + 0.06, { cell: [0.16, 0.1, 0.12], shade: true });
    s.box({ ...L.warm, glow: 1.2 }, x + 0.13, y - 0.018, mid, 0.01, 0.006, to - from - 0.06);
  });
  // Rows of books turn their spines to the room.
  const row = (y, z, width, seed) =>
    s.at(x + 0.02, y + 0.015, z, () => P.books(s, width, seed), -Math.PI / 2);
  row(levels[0], from + 0.1, 0.95, 5);
  row(levels[0], mid + 0.35, 0.72, 9);
  row(levels[1], from + 0.42, 0.62, 13);
  yield;
  row(levels[2], mid + 0.12, 0.86, 17);
  row(levels[3], from + 0.12, 0.5, 23);
  const on = (level, z, build, turn = -Math.PI / 2, scale = 1) =>
    s.at(x, levels[level] + 0.015, z, build, turn, 0, 0, scale);
  yield;
  on(1, from + 0.24, () => P.plant(s, { height: 0.24, leaves: 10, size: 0.17, seed: 3, pot: 0.06 }));
  on(1, mid + 0.4, () => vase(s, 0x8d6fe0, 0.24));
  on(1, mid + 0.68, () => vase(s, 0xc9c0c4, 0.16));
  on(2, from + 0.3, () => vase(s, 0xb9714f, 0.3));
  on(2, from + 0.75, () => P.monogram(s, 0.21));
  yield;
  on(3, mid + 0.4, () => globe(s));
  on(3, mid + 0.86, () => P.plant(s, { height: 0.2, leaves: 13, size: 0.2, seed: 8, pot: 0.065 }));
  on(4, from + 0.55, () => P.plant(s, { height: 0.26, leaves: 14, size: 0.24, seed: 12, pot: 0.075 }));
  on(4, mid + 0.5, () => vase(s, 0x5c586f, 0.32));
}

function vase(s, color, height) {
  const profile = [
    [0.001, 0],
    [0.2, 0],
    [0.3, 0.12],
    [0.36, 0.34],
    [0.29, 0.6],
    [0.13, 0.78],
    [0.12, 0.92],
    [0.17, 1],
    [0.13, 0.97],
    [0.08, 0.8],
  ];
  s.add(
    new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r * height, y * height)),
      26
    ),
    { color, gloss: 0.28 }
  );
  s.shadow(0, height * 0.4, 0, height * 0.5, height * 0.8, height * 0.5);
}

function globe(s) {
  s.add(new T.CylinderGeometry(0.05, 0.06, 0.012, 24), L.ink, 0, 0.006, 0);
  s.rod(L.steel, [0, 0.01, 0], [0, 0.05, 0], 0.006);
  s.add(new T.SphereGeometry(0.095, 28, 18), { color: 0x4d5f9e, gloss: 0.35 }, 0, 0.15, 0);
  s.add(new T.TorusGeometry(0.108, 0.004, 6, 40, Math.PI * 1.25), L.steel, 0, 0.15, 0, 0, 0, Math.PI * 0.9);
}

function* workplace(s) {
  const { x, z, width, depth, top } = DESK;
  s.box(L.walnut, x, top - 0.022, z, width, 0.044, depth, { round: 0.006, cell: 0.3, shade: true });
  // Only the top needs small cells, for the shadows of the things on it.
  s.sheet(L.walnut, x, top + 0.0006, z, width - 0.012, depth - 0.012, 0.038, 0, -Math.PI / 2);
  yield;
  // Two angular steel frames carry the desk.
  for (const side of [-1, 1]) {
    const at = x + side * (width / 2 - 0.32);
    s.rod(L.ink, [at, 0.02, z - 0.4], [at, top - 0.04, z - 0.3], 0.02, 0.02, 4);
    s.rod(L.ink, [at, 0.02, z + 0.4], [at, top - 0.04, z + 0.3], 0.02, 0.02, 4);
    s.box(L.ink, at, 0.03, z, 0.05, 0.02, 0.86);
  }
  s.box(L.led, x, top - 0.05, z - depth / 2 + 0.05, width - 0.3, 0.008, 0.012);
  s.box({ ...L.led, glow: 1.6 }, x, top - 0.047, z + depth / 2 - 0.004, width - 0.06, 0.005, 0.006);
  // Drawers under the right end.
  s.box(L.ink, 2.62, 0.35, z, 0.44, 0.58, 0.72, { round: 0.008, cell: 0.14, shade: true });
  for (let i = 0; i < 3; i++) s.box(L.steel, 2.62, 0.2 + i * 0.185, z + 0.363, 0.16, 0.009, 0.008);
  yield;

  s.at(DISPLAY.x, top, DISPLAY.z, () =>
    P.monitor(s, { width: DISPLAY.width, height: DISPLAY.height, y: DISPLAY.y - top, bow: 0.12 })
  );
  yield;
  const { side } = DISPLAY;
  s.at(
    side.x,
    top,
    side.z,
    () => P.monitor(s, { ...side, y: side.y - top, bar: false, foot: 0.24 }),
    side.turn
  );
  yield;
  const mat = [1.16, z + 0.3];
  s.box({ ...L.violet, glow: 0.12 }, mat[0], top + 0.0015, mat[1], 1.262, 0.003, 0.452, {
    round: 0.0014,
    cell: 0.2,
  });
  s.sheet(
    { color: 0x2f2d3b, gloss: 0.03, kind: KIND.cloth },
    mat[0],
    top + 0.0045,
    mat[1],
    1.25,
    0.44,
    0.036,
    0,
    -Math.PI / 2
  );
  const put = (dx, dz, build, turn = 0, lift = 0) => s.at(dx, top + lift, z + dz, build, turn);
  yield;
  put(DISPLAY.x, 0.31, () => P.keyboard(s), 0, 0.0045);
  yield;
  put(1.44, 0.33, () => P.mouse(s), 0.12, 0.0045);
  put(DISPLAY.x, 0.05, () => P.soundbar(s));
  put(0.32, 0.33, () => P.mug(s), 0.5);
  put(1.95, 0.27, () => P.notebook(s), -0.24);
  yield;
  put(0.03, 0.17, () => P.headphones(s), 0.42);
  put(-0.29, 0.28, () => P.monogram(s, 0.15), 0.38);
  let head;
  put(-0.25, -0.24, () => (head = P.lamp(s)));
  yield;
  put(2.96, 0.04, () => P.computer(s), 0.1);
  yield;
  put(2.72, 0.36, () => P.plant(s, { height: 0.17, leaves: 14, size: 0.15, seed: 31, pot: 0.05 }));
  yield;
  s.at(1.63, 0.02, -4.72, () => P.chair(s), Math.PI + 0.2);
  yield;
  return [head[0] - 0.25, head[1] + top, head[2] + z - 0.24];
}

function* lounge(s) {
  s.at(-2.52, 0.02, -5.5, () => P.sofa(s), 0.1);
  yield;
  s.box({ color: 0xa9a2ae, kind: KIND.rug }, -2.25, 0.03, -4.0, 3.4, 0.02, 2.5, { cell: [0.09, 0.1, 0.09] });
  s.at(-2.35, 0.04, -4.05, () => P.table(s), 0.2);
  yield;
  s.at(-0.88, 0.02, -6.13, () => P.plant(s, { height: 1.78, leaves: 30, size: 0.36, seed: 4 }));
  // A tall tube of light in the corner.
  s.add(new T.CylinderGeometry(0.11, 0.11, 0.02, 32), L.ink, -3.98, 0.03, -5.95);
  s.rod(
    { ...L.led, color: 0xff4f9e, glow: 2.2 },
    [-3.98, 0.05, -5.95],
    [-3.98, 1.62, -5.95],
    0.017,
    0.017,
    12
  );
}

const lampsAround = (bulb) => {
  const { side } = DISPLAY,
    cos = Math.cos(side.turn),
    sin = Math.sin(side.turn);
  return [
    // The city through both windows.
    { at: [0, H / 2, -D + 0.02], u: [W / 2, 0, 0], v: [0, H / 2, 0], color: [0.13, 0.12, 0.34] },
    { at: [0, H / 2, -0.02], u: [-W / 2, 0, 0], v: [0, H / 2, 0], color: [0.055, 0.045, 0.13] },
    // The ceiling lights up between the floating panel and the walls.
    { at: [-3.95, H - 0.04, -D / 2], u: [0.3, 0, 0], v: [0, 0, D / 2 - 0.2], color: [1.05, 0.42, 2.7] },
    { at: [3.95, H - 0.04, -D / 2], u: [0.3, 0, 0], v: [0, 0, D / 2 - 0.2], color: [0.95, 0.42, 2.7] },
    { at: [0, H - 0.04, -6.3], u: [W / 2 - 0.4, 0, 0], v: [0, 0, 0.28], color: [0.85, 0.4, 2.4] },
    {
      at: [DISPLAY.x, DISPLAY.y, DISPLAY.z + 0.105],
      u: [0.87, 0, 0],
      v: [0, 0.36, 0],
      color: [1.25, 1.2, 3.1],
    },
    {
      at: [side.x + sin * 0.02, side.y, side.z + cos * 0.02],
      u: [(cos * side.width) / 2, 0, (-sin * side.width) / 2],
      v: [0, side.height / 2, 0],
      color: [1.5, 0.75, 1.5],
    },
    { at: bulb, u: [0.045, 0, 0], v: [0, 0, 0.045], color: [150, 74, 28] },
    { at: [DISPLAY.x, 1.6, DISPLAY.z + 0.05], u: [0.235, 0, 0], v: [0, -0.006, 0.012], color: [46, 52, 80] },
    // Under the desk, the shelves, and the lights on the left wall.
    { at: [DESK.x, 0.69, -6.17], u: [1.6, 0, 0], v: [0, 0, 0.02], color: [7.5, 3, 17] },
    { at: [4.22, 1.3, -3.55], u: [0, 0, 1.15], v: [0, 1.15, 0], color: [0.5, 0.26, 0.13] },
    { at: [STAR.x, STAR.y, STAR.z], u: [0, 0, -0.45], v: [0, 0.45, 0], color: [2, 0.85, 4], both: true },
    { at: [-4.2, H / 2, -2.5], u: [0, 0, -0.02], v: [0, H / 2, 0], color: [5, 2.2, 11], both: true },
    { at: [-3.98, 0.85, -5.95], u: [0.014, 0, -0.014], v: [0, 0.78, 0], color: [16, 5, 10], both: true },
    { at: [2.93, 0.99, -5.4], u: [0.09, 0, 0], v: [0, 0.2, 0], color: [1.1, 1.4, 3] },
  ];
};

const PATTERNS = `
  float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  // A line of the given half width, softened to about one pixel.
  float line(float d,float half_,float pixel){return 1.-smoothstep(half_-pixel,half_+pixel,abs(d));}`;

// Baked light, surface patterns, and soft reflections of the lit parts of the
// room. Colors are linear until the last lines, which match a photograph's
// response and encode the result for the screen.
function surface(light) {
  return new T.ShaderMaterial({
    defines: light ? { BAKED: 1 } : {},
    uniforms: {
      light: { value: light || null },
      passes: { value: new T.Vector2() },
      origin: { value: new T.Vector3(0, HOME.floor, HOME.z) },
      scale: { value: HOME.scale },
    },
    vertexShader: `
      attribute vec3 tint,finish;
      uniform highp sampler2D light;
      uniform vec2 passes;
      varying vec3 at,facing,paint,trait;
      varying vec4 shine;
      void main(){
        #ifdef BAKED
          ivec2 texel=ivec2(gl_VertexID%256,gl_VertexID/256);
          float count=passes.x+(float(texel.y)<passes.y?1.:0.);
          shine=count>0.?texelFetch(light,texel,0)/count:vec4(.1,.08,.2,.7);
        #else
          shine=vec4(.09,.07,.19,.8);
        #endif
        at=position;
        facing=normal;
        paint=tint;
        trait=finish;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform vec3 origin;
      uniform float scale;
      varying vec3 at,facing,paint,trait;
      varying vec4 shine;
      ${PATTERNS}
      const vec3 room=vec3(${ROOM.map((v) => v.toFixed(3)).join(',')});

      vec3 surround(vec3 p,vec3 r,float blur){
        vec3 d=r+vec3(1e-4);
        vec3 e=max((vec3(-room.x*.5,0.,-room.z)-p)/d,(vec3(room.x*.5,room.y,0.)-p)/d);
        float t=min(min(e.x,e.y),e.z);
        vec3 q=p+d*t,c;
        if(t==e.y){
          float rim=min(room.x*.5-abs(q.x),min(-q.z,room.z+q.z)),w=.05+.5*blur;
          c=r.y>0.?vec3(.03,.024,.05)+vec3(1.,.5,2.2)*(1.-smoothstep(.69-w,.69+w,rim)):vec3(.03,.022,.045);
        }else if(t==e.z){
          float w=.02+.3*blur;
          // Lit streets, as wide columns of color which soften with the surface.
          float column=.5+.5*sin(q.x*3.3+1.9*sin(q.x*1.27+.6));
          c=mix(vec3(.17,.09,.38),vec3(.028,.024,.085),smoothstep(.1,2.7,q.y));
          c+=mix(vec3(.13,.42,1.),vec3(1.05,.26,.72),.5+.5*sin(q.x*1.85+.7))*pow(column,mix(7.,2.5,blur))*(1.-smoothstep(.5,2.5,q.y))*mix(.75,.3,blur);
          float bar=(.5-abs(fract((q.x+.86)/1.72)-.5))*1.72;
          c*=mix(1.-blur*.4,1.,smoothstep(.0,.03+w,bar))*step(.0,q.y);
        }else{
          c=mix(vec3(.045,.03,.09),vec3(.13,.06,.28),q.y/room.y);
          if(q.x<0.)c+=vec3(1.3,.6,2.4)*exp(-abs(length(q.zy-vec2(${STAR.z.toFixed(2)},${STAR.y.toFixed(2)}))-.52)*(9.-6.*blur))*.8;
          else c+=vec3(.5,.27,.13)*exp(-2.*max(0.,abs(q.z+3.55)-1.1))*(.5+.5*sin(q.y*13.7+1.2))*(1.-smoothstep(2.2,2.6,q.y));
        }
        if(r.z<0.&&p.z>${(DISPLAY.z + 0.04).toFixed(2)}){
          vec2 m=abs((p+r*((${DISPLAY.z.toFixed(2)}-p.z)/r.z)).xy-vec2(${DISPLAY.x.toFixed(2)},${DISPLAY.y.toFixed(2)}))-vec2(${(DISPLAY.width / 2).toFixed(3)},${(DISPLAY.height / 2).toFixed(3)});
          float w=.015+.3*blur;
          c=mix(c,vec3(.3,.26,.8),1.-smoothstep(-w,w,max(m.x,m.y)));
        }
        return c;
      }

      // Strip lights around polished metal, as in the introduction.
      vec3 studio(vec3 r){
        float t=r.y*.86+r.x*.4+.1*sin(r.x*5.);
        float strip=smoothstep(.02,.07,t)*(1.-smoothstep(.27,.33,t))*1.15+smoothstep(.56,.6,t)*.75+exp(-abs(t+.33)*17.)*.6;
        return vec3(.6,.66,1.)*strip+vec3(.24,.07,.75)*(1.-smoothstep(-.9,.0,t))+.012;
      }

      void main(){
        vec3 eye=(cameraPosition-origin)/scale;
        vec3 v=eye-at;
        float away=length(v);
        v/=away;
        vec3 n=normalize(facing);
        float gloss=trait.x,kind=floor(trait.z+.5);
        float pixel=max(length(fwidth(at)),1e-5);
        vec3 tint=paint;
        float relief=0.;
        if(kind==1.){
          vec2 q=at.xz/vec2(.185,1.9);
          q.y+=hash(vec2(floor(q.x),4.));
          vec2 id=floor(q),f=fract(q);
          float tone=hash(id);
          float wave=noise(vec2(at.x*26.+tone*20.,at.z*1.4+tone*7.));
          float fine=noise(vec2(at.x*120.+tone*40.,at.z*6.))-.5;
          tint*=.62+.4*tone+.38*wave+.3*fine*(1.-smoothstep(.004,.014,pixel));
          float seam=min(min(f.x,1.-f.x)*.185,min(f.y,1.-f.y)*1.9);
          tint*=mix(1.,.25,line(seam,.0022,pixel*.75));
          gloss*=.72+.4*wave;
          n.xz+=(vec2(tone,hash(id+7.))-.5)*.012;
          n=normalize(n);
        }else if(kind==2.){
          vec2 q=abs(facing.y)>.5?at.xz:abs(facing.x)>.5?at.yz:at.xy;
          float ring=noise(vec2(q.x*2.1+noise(q*3.)*1.2,q.y*27.));
          float fine=noise(vec2(q.x*11.,q.y*230.))-.5;
          tint*=.58+.62*ring+.32*fine*(1.-smoothstep(.002,.009,pixel));
        }else if(kind==3.){
          vec2 q=(abs(facing.y)>.5?at.xz:abs(facing.x)>.5?at.zy:at.xy)*330.;
          float weave=sin(q.x)*sin(q.y);
          tint*=.92+.3*weave*(1.-smoothstep(.0015,.005,pixel))+.16*(noise(q*.06)-.5);
        }else if(kind==4.){
          // Loose diamonds on a wool rug.
          vec2 q=at.xz+vec2(noise(at.zx*3.),noise(at.xz*3.+9.))*.07;
          vec2 g=abs(fract(vec2(q.x*1.25+q.y*1.8,q.x*1.25-q.y*1.8))-.5);
          float mark=min(g.x,g.y)*.42;
          tint*=.8+.32*noise(at.xz*70.)*(1.-smoothstep(.004,.02,pixel))+.12*noise(at.xz*9.);
          tint=mix(tint,vec3(.045,.03,.09),line(mark,.013,pixel)*.9);
        }else if(kind==6.){
          gloss*=.9+.1*noise(vec2(at.y*900.,at.x*20.));
        }else if(kind==7.){
          // Brass lines between eight-pointed tiles.
          vec2 q=at.zy*3.2,f=abs(fract(q)-.5);
          float star=min(max(f.x,f.y),(f.x+f.y)*.7071)-.34;
          float inner=min(max(f.x,f.y),(f.x+f.y)*.7071)-.19;
          float brass=max(line(star,.016,pixel*3.2),line(inner,.011,pixel*3.2));
          vec3 tile=mix(vec3(.05,.045,.16),vec3(.16,.12,.34),step(inner,0.));
          tile=mix(tile,vec3(.03,.028,.07),step(0.,star));
          tint=mix(tile,tint*1.5,brass);
          gloss=mix(.5,.8,brass);
        }
        float facingUs=max(dot(n,v),0.);
        float metal=smoothstep(.7,.85,gloss);
        float fresnel=mix(mix(.035,.62,metal),1.,pow(1.-facingUs,5.));
        vec3 color=tint*shine.rgb*(1.-.6*metal);
        if(gloss>.1){
          vec3 seen=gloss>.95?studio(reflect(-v,n)):surround(at,reflect(-v,n),1.-gloss);
          float clear=mix(.45,1.,clamp(shine.a*1.3,0.,1.));
          color+=seen*fresnel*gloss*clear*mix(vec3(1.),paint*1.6+.3,metal*step(gloss,.95));
        }
        if(kind==5.){
          // Light spills from the hidden edge of the floating ceiling.
          vec2 past=abs(at.xz-vec2(0.,${((PANEL.front + PANEL.back) / 2).toFixed(3)}))-vec2(${PANEL.x.toFixed(2)},${((PANEL.front - PANEL.back) / 2).toFixed(3)});
          float d=length(max(past,0.));
          color+=vec3(.66,.2,1.95)*(exp(-d*2.7)*.95+.05);
        }
        color+=paint*trait.y;
        // Highlights lose their tint as they brighten, as they do on film.
        float peak=max(color.r,max(color.g,color.b));
        color=mix(color,vec3(peak),smoothstep(1.,5.,peak)*.34);
        color=1.-exp(-color*1.75);
        color=pow(color,vec3(1./2.2));
        float mist=smoothstep(6.,36.,away*scale)*.68;
        gl_FragColor=vec4(mix(color,vec3(.215,.145,.42),mist),1.);
      }`,
  });
}

// Soft light around lamps and tubes, and steam above the cup. Each quad
// carries its color and shape, so they are added in one draw.
function glows(list) {
  const position = [],
    local = [],
    tint = [],
    index = [];
  for (const { at, size, color, shape, turn = 0 } of list) {
    const base = position.length / 3,
      c = new T.Color(color);
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const w = (x * size[0]) / 2;
      position.push(at[0] + w * Math.cos(turn), at[1] + (y * size[1]) / 2, at[2] - w * Math.sin(turn));
      local.push(x, y, shape, size[0] / size[1]);
      tint.push(c.r, c.g, c.b);
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute('local', new T.Float32BufferAttribute(local, 4));
  geometry.setAttribute('tint', new T.Float32BufferAttribute(tint, 3));
  geometry.setIndex(index);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { clock: { value: 0 }, alpha: { value: 1 } },
    vertexShader: `
      attribute vec4 local;
      attribute vec3 tint;
      varying vec4 area;
      varying vec3 paint;
      void main(){area=local;paint=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      uniform float clock,alpha;
      varying vec4 area;
      varying vec3 paint;
      ${PATTERNS}
      void main(){
        vec2 p=area.xy;
        float fade=max(0.,1.-length(p)),light;
        if(area.z<.5)light=fade*fade*(.35+.65*exp(-length(p)*5.));
        else if(area.z<1.5){
          // Distance to the two crossed squares of the star.
          vec2 q=abs(p)*2.,k=abs(vec2(p.x+p.y,p.x-p.y))*1.4142;
          float a=abs(q.x+q.y-1.)*.7071,b=abs(max(q.x,q.y)-.7071);
          light=(exp(-min(a,b)*7.)*.55+exp(-min(a,b)*22.)*.5)*smoothstep(0.,.35,fade);
        }else if(area.z<2.5){
          // A tube along y.
          light=exp(-abs(p.x)*5.)*(1.-smoothstep(.75,1.,abs(p.y)))*(1.-abs(p.x))*.6;
        }else{
          float h=p.y*.5+.5;
          vec2 q=vec2(p.x*1.3+.35*sin(h*5.-clock*.7)*h,h*2.4-clock*.32);
          float wisp=noise(q*vec2(2.1,1.5))*.65+noise(q*vec2(4.3,2.4)+4.)*.35;
          light=smoothstep(.38,.85,wisp)*(1.-smoothstep(.0,.75,abs(p.x)))*smoothstep(0.,.3,h)*(1.-smoothstep(.3,1.,h))*.2;
        }
        gl_FragColor=vec4(pow(paint,vec3(1./2.2)),light*alpha);
      }`,
  });
  return new T.Mesh(geometry, material);
}

export function* apartment(renderer) {
  const group = new T.Group();
  group.position.set(0, HOME.floor, HOME.z);
  group.scale.setScalar(HOME.scale);
  // Near things first: they hide parts of the walls, which then cost nothing.
  const s = solid(),
    bulb = yield* workplace(s);
  yield* lounge(s);
  yield* shelves(s);
  yield* shell(s);
  yield;
  const geometry = s.geometry();
  yield;
  const light = bake(renderer, geometry, ROOM, lampsAround([bulb[0], bulb[1] - 0.045, bulb[2]]), s.boxes, 56);
  const room = new T.Mesh(geometry, surface(light.texture));
  yield;
  const screens = yield* displays(group);
  yield;

  const back = wetGlass(W, H - 0.1);
  back.position.set(0, H / 2, -D + 0.04);

  // Four panes face the street. The two in the middle slide apart.
  yield;
  const pane = wetGlass(2.15, H),
    frame = solid();
  for (const x of [-1.05, 1.05]) frame.box(L.ink, x, 0, 0, 0.05, H, 0.06);
  for (const y of [-H / 2 + 0.03, H / 2 - 0.03]) frame.box(L.ink, 0, y, 0, 2.15, 0.06, 0.06);
  frame.box(L.steel, -0.99, -0.55, 0.045, 0.018, 0.5, 0.018);
  frame.box(L.steel, 0.99, -0.55, 0.045, 0.018, 0.5, 0.018);
  const frames = frame.geometry(),
    metal = surface();
  const doors = [-1.5, -0.5, 0.5, 1.5].map((k, i) => {
    const door = new T.Group();
    door.add(new T.Mesh(frames, metal), i ? pane.clone() : pane);
    door.position.set(k * 2.15, H / 2, i === 1 || i === 2 ? 0.05 : -0.04);
    group.add(door);
    return door;
  });
  yield;

  const halo = glows([
    {
      at: [STAR.x + 0.03, STAR.y, STAR.z],
      size: [STAR.radius * 4, STAR.radius * 4],
      color: 0x9a5cff,
      shape: 1,
      turn: Math.PI / 2,
    },
    { at: [bulb[0], bulb[1] - 0.02, bulb[2] + 0.05], size: [1.15, 1.15], color: 0xff9a4a, shape: 0 },
    { at: [-3.98, 0.84, -5.94], size: [0.62, 1.9], color: 0xff62a8, shape: 2 },
    { at: [-4.2, H / 2, -2.5], size: [0.8, H * 1.2], color: 0x8b4dff, shape: 2, turn: Math.PI / 2 },
    { at: [DISPLAY.x, DISPLAY.y + 0.06, DISPLAY.z - 0.1], size: [3.1, 1.9], color: 0x5b35d8, shape: 0 },
    { at: [2.98, 1, -5.41], size: [0.6, 0.85], color: 0x4a9dff, shape: 0, turn: 0.1 },
    { at: [0.33, 0.95, -5.385], size: [0.14, 0.3], color: 0xbfc4ff, shape: 3 },
  ]);
  group.add(room, back, ...doors, halo);
  // The room hides most of the city, so it is drawn first. Glass and glow
  // follow the solid parts, from back to front.
  room.renderOrder = -2;
  back.renderOrder = 2;
  halo.renderOrder = 3;
  doors.forEach((door) => door.children.forEach((o) => (o.renderOrder = 4)));

  return {
    group,
    screens,
    light,
    update(time, { doors: open }) {
      room.material.uniforms.passes.value.set(light.count, light.front);
      doors[1].position.x = -1.075 - 2.02 * open;
      doors[2].position.x = 1.075 + 2.02 * open;
      back.material.uniforms.clock.value = pane.material.uniforms.clock.value = time;
      halo.material.uniforms.clock.value = time;
      screens.update(time);
    },
  };
}
