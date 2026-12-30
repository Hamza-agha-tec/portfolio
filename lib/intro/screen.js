import * as T from 'three';
import { place } from './boot.js';
import { GLASS } from './computer.js';
import { BLINDS } from './desk.js';
import { COLUMNS, LEFT, letter, ROWS, TITLE } from './letters.js';
import { BULGE, EDGE, LEAVING } from './shards.js';
import { print } from './terminal.js';

// The display of the computer: a green tube with 96 lines. A small picture memory
// holds its dots, and the shader draws them as a beam behind curved glass.

// The dots: red holds the warm ones and green the green ones.
function memory() {
  const data = new Uint8Array(COLUMNS * ROWS * 2);
  const texture = new T.DataTexture(data, COLUMNS, ROWS, T.RGFormat);
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  // The small copies are the light which spreads around the letters.
  texture.generateMipmaps = true;
  let shown;
  function light(x, y, level, warm) {
    if (x >= 0 && x < COLUMNS && y >= 0 && y < ROWS) data[(y * COLUMNS + x) * 2 + (warm ? 0 : 1)] = level;
  }
  return {
    texture,
    show({ lines, fade, title, bright, block }) {
      const level = Math.round(fade * 24) * 10,
        big = Math.round(bright * 24) * 10,
        glow = Math.round(block.light * 24) * 10;
      const key = [level, big, glow, title, block.x, block.y, ...lines.map((one) => one.text)].join();
      if (key === shown) return;
      shown = key;
      data.fill(0);
      for (const { line, text, warm } of lines)
        print(text, (x, y) => light(LEFT + x, place(line) + y, level, warm));
      for (let i = 0; i < title; i++) {
        const line = i < TITLE[0].length ? 0 : 1;
        letter(line, i - line * TITLE[0].length, (x, y) => light(x, y, big, !line));
      }
      const { x, y, w, h } = block;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) light(x + i, y + j, glow, title && title < 8);
      texture.needsUpdate = true;
    },
  };
}

const float = (v) => `(${Number.isInteger(v) ? v + '.' : +v.toFixed(5)})`;
const { width, height, corner, swell } = GLASS;

// The glass bulges towards the visitor. It marks the pixels through which the
// technology core shows later. `face` is the same picture, which breaks into blocks
// while the core appears behind it.
export function screen() {
  const dots = memory();
  const uniforms = {
    map: { value: dots.texture },
    clock: { value: 0 },
    open: { value: new T.Vector2(1, 1) },
    light: { value: new T.Vector3(1, 0, 0) },
    late: { value: 0 },
  };
  const geometry = new T.PlaneGeometry(width * (1 + swell) + 0.04, height * (1 + swell * 1.3) + 0.04, 36, 24);
  const vertexShader = `
    varying vec3 p;
    void main(){
      p=position;
      vec2 q=uv*2.-1.;
      p.z+=${float(BULGE)}*(1.-q.x*q.x)*(1.-q.y*q.y);
      p.y+=${float(GLASS.y)};p.z+=${float(GLASS.z - 0.012)};
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`;
  const fragmentShader = `
    varying vec3 p;
    uniform sampler2D map;
    uniform float loose,clock,late;
    ${LEAVING}
    uniform vec2 open;
    uniform vec3 light;
    const vec2 HALF=vec2(${float(width / 2)},${float(height / 2)}),SIZE=vec2(${float(COLUMNS)},${float(ROWS)});
    // The window with its blinds, and another window behind the visitor.
    vec3 room(vec3 N,vec3 V){
      vec3 R=reflect(-V,N),c=vec3(0.);
      if(R.x<-.03){
        vec3 h=p+R*((${float(BLINDS.x)}-p.x)/R.x);
        float soft=fwidth(h.y)*3.+.02;
        float pane=smoothstep(${float(BLINDS.back)},${float(BLINDS.back + 0.2)},h.z)*(1.-smoothstep(3.1,3.5,h.z));
        pane*=smoothstep(.1,.3,h.y)*(1.-smoothstep(3.3,3.7,h.y));
        pane*=smoothstep(.05,.12+soft,abs(h.z-.62));
        float slat=smoothstep(.5-min(.45,soft*2.5),.5+min(.45,soft*2.5),abs(fract(h.y*2.5)-.5)*2.);
        c+=mix(vec3(.95,.72,.42),vec3(.62,.86,.72),smoothstep(-.5,3.,h.z))*pane*(.25+.75*slat);
      }
      if(R.z>.05){
        vec3 h=p+R*((7.5-p.z)/R.z);
        vec2 a=(h.xy-vec2(5.2,4.7))/vec2(1.25,1.);
        a.y+=a.x*.12;
        float pane=(1.-smoothstep(.93,1.,abs(a.x)))*(1.-smoothstep(.9,1.,abs(a.y)));
        pane*=smoothstep(.03,.07,abs(a.x+.1));
        float slat=smoothstep(.2,.8,abs(fract(a.y*3.2)-.5)*2.);
        c+=mix(vec3(.34,.62,.46),vec3(.86,.78,.42),slat*slat)*pane*(.25+.75*slat);
      }
      return c;
    }
    void main(){
      vec2 q=vec2(p.x,p.y-${float(GLASS.y)}),n=min(abs(q)/HALF,1.);
      vec3 N=normalize(vec3(q*vec2(.34,.44),1.)),V=normalize(cameraPosition-p);
      // The picture follows the swollen edge of the glass.
      q/=1.+vec2(${float(swell)},${float(swell * 1.3)})*(1.-n.yx*n.yx);
      vec2 d=abs(q)-HALF+${float(corner)};
      float edge=length(max(d,0.))+min(max(d.x,d.y),0.)-${float(corner)};
      vec2 at=q/(HALF-${float(EDGE)});
      float far=dot(at,at),stay=1.;
      #ifdef BREAKS
        stay=leaving((.5+vec2(.5,-.5)*at)*SIZE)-loose;
        if(stay<0.)discard;
      #endif
      at.x+=light.z*sin(at.y*9.+clock*31.)*(1.-at.y*at.y);
      at/=open;
      vec2 inside=1.-smoothstep(vec2(1.),1.+fwidth(at)*1.5,abs(at));
      vec2 dot_=vec2(.5+.5*at.x,.5-.5*at.y)*SIZE,step_=fwidth(dot_);
      // Every dot keeps its shape up close, and has soft edges from far away.
      vec2 near=floor(dot_+.5);
      vec2 sharp=near+clamp((dot_-near)/clamp(step_,vec2(.7,.25),vec2(1.)),-.5,.5);
      vec2 ink=textureLod(map,sharp/SIZE,log2(max(1.,max(step_.x,step_.y)))).rg;
      vec2 halo=textureLod(map,dot_/SIZE,2.6).rg*.55+textureLod(map,dot_/SIZE,4.).rg*.6;
      // The lines of the beam. They fade before they are finer than a pixel.
      float beam=abs(fract(dot_.y)-.5)*2.;
      float line=1.-(.62-.62*smoothstep(.29,.58,step_.y))*smoothstep(.3,1.,beam);
      float grid=1.-.3*(1.-smoothstep(.12,.4,step_.x))*smoothstep(.45,1.,abs(fract(dot_.x)-.5)*2.);
      // A faint band rolls down the picture, and the whole of it trembles a little.
      float roll=fract(.5+.5*at.y+clock*.085),pulse=1.+.012*sin(clock*47.)+.05*exp(-22.*(1.-roll));
      vec3 haze=vec3(.014,.098,.044)*(1.1-.27*far+.2*at.y);
      vec3 c=haze*line;
      c+=(ink.r*vec3(1.08,.97,.74)+ink.g*vec3(.50,1.1,.32))*mix(1.,line,.8)*grid;
      c+=halo.r*vec3(.20,.24,.10)+halo.g*vec3(.05,.27,.07);
      c*=light.x*pulse;
      c+=vec3(.62,1.2,.66)*light.y*(1.15-.4*far)*(.55+.45*line);
      c*=inside.x*inside.y*(1.-smoothstep(-.075,-.035,edge));
      // Glass which is switched off is not quite black.
      c+=vec3(.010,.017,.012)*(1.-.25*far);
      c*=1.-.8*smoothstep(-.05,.0,edge);
      float shine=.13+1.1*pow(1.-max(0.,dot(N,V)),3.);
      c+=room(N,V)*(1.-.82*late)*shine*(1.-smoothstep(-.05,-.02,edge));
      // A block lights up before it leaves.
      float ready=1.-smoothstep(0.,.1,stay);
      gl_FragColor=vec4(c+vec3(.10,.46,.20)*ready*ready,1.);
    }`;
  const material = (options) =>
    new T.ShaderMaterial({
      uniforms: { ...uniforms, loose: { value: 0 } },
      vertexShader,
      fragmentShader,
      stencilWrite: true,
      stencilRef: 1,
      ...options,
    });
  const mesh = new T.Mesh(geometry, material({ stencilZPass: T.ReplaceStencilOp })),
    face = new T.Mesh(
      geometry,
      material({
        defines: { BREAKS: 1 },
        depthTest: false,
        depthWrite: false,
        stencilFunc: T.EqualStencilFunc,
      })
    );
  mesh.frustumCulled = face.frustumCulled = false;
  // The frame of the case hides the corners of the glass, so it has to be drawn first.
  // Otherwise they would let through what is behind the display.
  mesh.renderOrder = 1;
  return {
    mesh,
    face,
    // How dark it is outside, from 0 to 1. It dims the window in the glass.
    set late(value) {
      uniforms.late.value = value;
    },
    // `state` is a picture as `boot.js` describes it.
    draw(state, clock) {
      dots.show(state);
      uniforms.clock.value = clock;
      uniforms.open.value.set(Math.max(0.001, state.wide), state.high);
      uniforms.light.value.set(state.on, state.flash, state.sway);
    },
  };
}
