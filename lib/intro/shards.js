import * as T from 'three';
import { GLASS } from './computer.js';
import { COLUMNS, letter, ROWS, TITLE } from './letters.js';
import { rng } from './random.js';
import { INSIDE } from './timeline.js';

// The way through the display: its picture breaks into blocks of pixels, which fly past
// the visitor and leave the technology core behind them. All of it follows the scroll.

const BREAK = 5.98,
  APART = 0.56;
// 0 when the first block leaves, and 1 when the last one does. The blocks still fly then.
export const breaking = (s) => Math.max(0, (s - BREAK) / APART);
const END = breaking(INSIDE);

// A block has this many dots.
const CELL = { wide: 6, high: 4 };
// How thick the dark edge around the picture is, and how much the glass bulges.
export const EDGE = 0.045;
export const BULGE = 0.085;

// When a block leaves. The ones in the middle go first. The display and the flying
// blocks both ask this, so each block takes off from the hole which it leaves.
export const LEAVING = `
  float leaving(vec2 dots){
    vec2 cell=floor(dots/vec2(${CELL.wide}.,${CELL.high}.));
    float chance=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
    vec2 off=(cell+.5)*vec2(${CELL.wide}.,${CELL.high}.)/vec2(${COLUMNS}.,${ROWS}.)*2.-1.;
    return .02+.96*min(1.,.45*chance+.55*length(off)*.78);
  }`;

// The place of a dot on the glass, the other way round than in the shader of the display.
function onGlass(column, row) {
  const { width, height, swell, y, z } = GLASS,
    u = (2 * column) / COLUMNS - 1,
    v = 1 - (2 * row) / ROWS;
  const px = u * (width / 2 - EDGE) * (1 + swell * (1 - v * v)),
    py = v * (height / 2 - EDGE) * (1 + swell * 1.3 * (1 - u * u));
  const a = px / ((width * (1 + swell)) / 2 + 0.02),
    b = py / ((height * (1 + swell * 1.3)) / 2 + 0.02);
  return [px, py + y, z - 0.012 + BULGE * (1 - a * a) * (1 - b * b)];
}

export function shards() {
  const rand = rng(311),
    home = [],
    from = [],
    seed = [],
    kind = [];
  const add = (column, row, wide, high, what) => {
    home.push(...onGlass(column + wide / 2, row + high / 2));
    from.push(column + wide / 2, row + high / 2);
    seed.push(rand(), rand(), rand(), rand());
    kind.push(wide, high, what);
  };
  // The dark blocks first, and the dots of the title over them.
  for (let row = 0; row < ROWS; row += CELL.high)
    for (let column = 0; column < COLUMNS; column += CELL.wide) add(column, row, CELL.wide, CELL.high, 0);
  TITLE.forEach((word, line) =>
    [...word].forEach((_, place) => letter(line, place, (x, y) => add(x, y, 1, 1, line ? 1 : 2)))
  );
  const geometry = new T.InstancedBufferGeometry(),
    list = (values, size) => new T.InstancedBufferAttribute(new Float32Array(values), size);
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)
  );
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  geometry.setAttribute('home', list(home, 3));
  geometry.setAttribute('dots', list(from, 2));
  geometry.setAttribute('seed', list(seed, 4));
  geometry.setAttribute('kind', list(kind, 3));
  geometry.instanceCount = kind.length / 3;
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { loose: { value: 0 } },
      vertexShader: `
        attribute vec3 home,kind;
        attribute vec2 dots;
        attribute vec4 seed;
        uniform float loose;
        varying vec2 at;
        varying vec4 color;
        ${LEAVING}
        // They lift off slowly, spread out and get faster.
        vec3 path(float t){
          vec2 out_=home.xy-vec2(0.,${GLASS.y});
          vec2 turn=vec2(cos(seed.x*6.283),sin(seed.x*6.283));
          float rush=t*(.35+.9*seed.y)+t*t*(1.6+4.2*seed.z);
          vec2 aside=out_*(.55*t+1.5*t*t)+turn*(.05*t+(.12+.5*seed.w)*t*t);
          return home+vec3(aside,rush);
        }
        void main(){
          at=position.xy;
          float t=loose-leaving(dots);
          vec4 a=viewMatrix*vec4(path(max(t,0.)),1.),b=viewMatrix*vec4(path(max(t-.035,0.)),1.);
          bool big=kind.z<.5;
          float flip=big?cos(t*(2.+9.*seed.w)):1.;
          vec2 size=kind.xy*vec2(${((GLASS.width - 2 * EDGE) / COLUMNS / 2).toFixed(6)},${((GLASS.height - 2 * EDGE) / ROWS / 2).toFixed(6)});
          size*=big?mix(1.,.62,smoothstep(0.,.25,t)):1.;
          vec2 corner=position.xy*size*vec2(flip,1.)/max(.05,-a.z);
          // The side which is behind trails, so fast ones draw a line.
          vec2 way=a.xy/max(.05,-a.z)-b.xy/max(.05,-b.z);
          if(dot(corner,way)<0.)corner-=way;
          float glow=smoothstep(.12,.7,-a.z)*(1.-smoothstep(${(END - 0.3).toFixed(3)},${(END - 0.02).toFixed(3)},loose));
          vec3 light=big?vec3(.05,.34,.15)*(.35+1.1*seed.y*abs(flip)):kind.z>1.5?vec3(1.08,.97,.74):vec3(.5,1.1,.32);
          color=vec4(light*(big?1.:1.35),t<0.||a.z>-.1?0.:glow);
          gl_Position=color.a>0.?vec4((a.xy/-a.z+corner)*vec2(projectionMatrix[0][0],projectionMatrix[1][1]),0.,1.):vec4(2.,2.,2.,1.);
        }`,
      fragmentShader: `
        varying vec2 at;
        varying vec4 color;
        void main(){
          vec2 edge=1.-smoothstep(1.-fwidth(at)*1.5,vec2(1.),abs(at));
          gl_FragColor=vec4(color.rgb,color.a*edge.x*edge.y);
        }`,
    })
  );
  mesh.frustumCulled = false;
  return mesh;
}
