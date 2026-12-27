import * as T from 'three';
import { rng } from './random.js';
import { DISPLAY } from './timeline.js';

// The editor on the main display. Its canvas is painted once. Typing, the
// terminal and the chart are animated in the shader, so nothing is uploaded
// while the page scrolls.
export const EDITOR = { width: 1440, height: 612, top: 60, line: 31, text: 326, tree: 246, terminal: 1022 };
const E = EDITOR;
const CODE = [
  "import { createApp } from './studio';",
  "import { sync } from './workspace';",
  '',
  'const profile = {',
  "  name: 'Hamza',",
  "  location: 'Rabat, Morocco',",
  "  stack: ['Go', 'Next.js', 'Flutter'],",
  '};',
  '',
  'async function start() {',
  '  const app = createApp(profile);',
  '  await sync(app.projects);',
  "  app.mount('#root');",
  '}',
  '',
  'start();',
];
const TYPED = 9; // Everything from this line on is typed over and over.
const OUTPUT = [
  'Loading workspace',
  'Bundling interface',
  'Connecting services',
  'Syncing projects',
  'Ready',
];
const MONO = 'Consolas, Menlo, "DejaVu Sans Mono", monospace';

const canvas = (width, height) => {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c.getContext('2d');
};
const picture = ({ canvas: c }) => {
  const texture = new T.CanvasTexture(c);
  // Shaders here write colors for the screen, so the canvas is used as it is.
  texture.colorSpace = T.NoColorSpace;
  texture.anisotropy = 8;
  return texture;
};

// Painted in steps, because a large canvas full of text takes a while.
function* editor(ctx, width) {
  ctx.scale(width / E.width, width / E.width);
  const fill = (c, x, y, w, h) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const text = (str, x, y, c = '#acb4e0', size = 17) => {
    ctx.font = size + 'px ' + MONO;
    ctx.fillStyle = c;
    ctx.fillText(str, x, y);
  };
  fill('#101127', 0, 0, E.width, E.height);
  fill('#1c1c38', 0, 0, E.width, 44);
  fill('#14152c', 0, 44, E.tree, E.height);
  fill('#282a4b', 0, 0, E.tree, 44);
  ['#ff7588', '#f2b371', '#6be3c6'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(26 + i * 24, 23, 6, 0, 7);
    ctx.fill();
  });
  text('workspace', 112, 28);
  text('index.js', 274, 28, '#f5efff');
  text('studio.js', 431, 28);
  text('projects.js', 610, 28);
  fill('#b893ff', E.tree, 41, 142, 3);
  yield;
  text('EXPLORER', 22, 83, '#918fb9', 15);
  [
    '⌄  PORTFOLIO',
    '  ›  public',
    '  ⌄  src',
    '      ›  assets',
    '      ›  components',
    '      ›  routes',
    '      JS  index.js',
    '      JS  studio.js',
    '      JS  sync.js',
    '      JS  projects.js',
    '  {}  package.json',
    '  #   README.md',
  ].forEach((file, i) => {
    if (i === 6) fill('#292a48', 0, 95 + i * 29, E.tree, 30);
    text(file, 18, 116 + i * 29, i === 6 ? '#cddaff' : i > 5 ? '#8fb4de' : '#949fc0', 16);
  });
  yield;
  CODE.forEach((str, i) => {
    const y = E.top + 23 + i * E.line;
    text(String(i + 1).padStart(2), 273, y, '#686b99', 18);
    let x = E.text;
    for (const token of str.split(/('[^']*'|\b(?:const|await|import|from|async|function)\b|\b\w+(?=\())/g)) {
      const color = token.startsWith("'")
        ? '#8ce5c4'
        : /^(const|await|import|from|async|function)$/.test(token)
          ? '#ed8cff'
          : /^\w+$/.test(token)
            ? '#83baff'
            : '#e8e8ff';
      text(token, x, y, color, 22);
      x += ctx.measureText(token).width;
    }
  });
  yield;
  fill('#242542', E.terminal, 45, 2, E.height);
  text('TERMINAL', 1050, 85, '#b798ff');
  text('> npm run dev', 1050, 128, '#ecebff', 19);
  OUTPUT.forEach((str, i) => text('✓  ' + str, 1050, 174 + i * 34, '#78edc1', 18));
  text('ACTIVITY', 1050, 555, '#757cb5', 15);
  fill('#624ab6', 0, E.height - 31, E.width, 31);
  text('  main     ✓  0 errors', 17, E.height - 10, '#fff', 15);
  text('UTF-8      JavaScript', 1213, E.height - 10, '#fff', 15);
}

// Sunset over the mouth of the Bou Regreg, with the Hassan Tower on its bank.
function rabat(ctx, w, h) {
  const rand = rng(77);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  [
    [0, '#0d0929'],
    [0.34, '#40217a'],
    [0.56, '#a8508f'],
    [0.68, '#f0a08e'],
    [0.69, '#5b3a86'],
    [1, '#150f35'],
  ].forEach(([at, c]) => sky.addColorStop(at, c));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 90; i++) {
    ctx.globalAlpha = rand() * 0.7;
    ctx.fillRect(rand() * w, rand() ** 1.6 * h * 0.45, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
  const sea = h * 0.685,
    sun = [w * 0.62, sea - h * 0.045, w * 0.19];
  const glow = ctx.createRadialGradient(sun[0], sun[1], sun[2] * 0.5, sun[0], sun[1], w * 0.75);
  glow.addColorStop(0, '#ffd0b8b0');
  glow.addColorStop(1, '#ff9f8f00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#ffe3cf';
  ctx.beginPath();
  ctx.arc(...sun, 0, 7);
  ctx.fill();
  // The far bank.
  ctx.fillStyle = '#5a3379';
  ctx.beginPath();
  ctx.moveTo(0, sea);
  for (let x = 0; x <= w; x += 6) ctx.lineTo(x, sea - 13 - 9 * Math.sin(x * 0.013) - 4 * Math.sin(x * 0.05));
  ctx.lineTo(w, sea);
  ctx.fill();
  const water = ctx.createLinearGradient(0, sea, 0, h);
  water.addColorStop(0, '#8d5298');
  water.addColorStop(0.35, '#43296f');
  water.addColorStop(1, '#130e30');
  ctx.fillStyle = water;
  ctx.fillRect(0, sea, w, h);
  for (let i = 0; i < 120; i++) {
    const t = rand(),
      y = sea + 3 + t * t * h * 0.24,
      wide = (18 + 60 * rand()) * (0.4 + t);
    ctx.globalAlpha = 0.65 * (1 - t) * (0.4 + 0.6 * rand());
    ctx.fillStyle = '#ffd2bd';
    ctx.fillRect(sun[0] - wide / 2 + (rand() - 0.5) * w * 0.32 * (0.3 + t), y, wide, 1.5 + t * 2.4);
  }
  ctx.globalAlpha = 1;
  // The tower stands among the columns of its unfinished mosque.
  const ground = h * 0.83,
    x = w * 0.27,
    wide = w * 0.2,
    top = h * 0.44;
  ctx.fillStyle = '#1a1140';
  ctx.beginPath();
  ctx.moveTo(0, ground - 6);
  ctx.quadraticCurveTo(w * 0.45, ground - 34, w, ground + 40);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fill();
  const face = ctx.createLinearGradient(x - wide / 2, 0, x + wide / 2, 0);
  face.addColorStop(0, '#291a52');
  face.addColorStop(0.72, '#5e3568');
  face.addColorStop(1, '#a35f73');
  ctx.fillStyle = face;
  ctx.fillRect(x - wide / 2, top, wide, ground - top);
  ctx.fillStyle = '#1d1346';
  for (let i = 0; i < 3; i++) {
    const y = top + 52 + i * 88;
    for (const k of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.arc(x + k * wide * 0.28, y, wide * 0.09, Math.PI, 0);
      ctx.lineTo(x + k * wide * 0.28 + wide * 0.09, y + 44);
      ctx.lineTo(x + k * wide * 0.28 - wide * 0.09, y + 44);
      ctx.fill();
    }
    ctx.fillRect(x - wide / 2, y + 56, wide, 2.5);
  }
  for (let i = 0; i < 9; i++) {
    const at = x + wide * 0.72 + i * w * 0.074;
    ctx.fillRect(at, ground - 34 - 26 * ((i * 7) % 4) * 0.35, 9, 70);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7e8ff';
  ctx.font = '300 74px Arial';
  ctx.fillText('Rabat', w / 2, h * 0.155);
  ctx.font = '19px Arial';
  ctx.fillStyle = '#d9c2f2';
  ctx.fillText('34.02° N   6.84° W', w / 2, h * 0.193);
}

const FADE = `
  // The same night haze as the city outside.
  vec3 haze(vec3 color,float away){return mix(color,vec3(.215,.145,.42),smoothstep(6.,36.,away)*.68);}`;

function panel(map, extra) {
  return new T.ShaderMaterial({
    uniforms: { map: { value: map }, ...extra?.uniforms },
    vertexShader: `
      varying vec2 spot;
      varying vec3 at;
      void main(){
        spot=uv;
        vec4 world=modelMatrix*vec4(position,1.);
        at=world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: `
      uniform sampler2D map;
      varying vec2 spot;
      varying vec3 at;
      ${extra?.head || ''}
      ${FADE}
      void main(){
        vec3 color=texture2D(map,spot).rgb;
        float opacity=1.;
        ${extra?.body || ''}
        // Light bleeds a little from bright areas, as it does on a real panel.
        color+=texture2D(map,spot,4.6).rgb*.3;
        vec2 rim=min(spot,1.-spot);
        color*=.82+.18*smoothstep(0.,.08,min(rim.x,rim.y));
        gl_FragColor=vec4(haze(color,distance(cameraPosition,at)),opacity);
      }`,
  });
}

export function* displays(parent) {
  const page = canvas(2048, Math.round((2048 * E.height) / E.width));
  yield* editor(page, 2048);
  page.font = '22px ' + MONO;
  const advance = page.measureText('0123456789').width / 10,
    code = picture(page);
  yield;
  const view = canvas(540, 950);
  rabat(view, 540, 950);
  const photo = picture(view);
  yield;
  const shared = {
    clock: { value: 0 },
    caret: { value: new T.Vector2(CODE.length - 1, 8) },
    lines: { value: OUTPUT.length },
    opacity: { value: 1 },
  };
  const animated = {
    uniforms: shared,
    head: `
      uniform float clock,lines,opacity;
      uniform vec2 caret;
      float hash(float x){return fract(sin(x*78.233)*4375.85);}`,
    body: `
      opacity=OPACITY;
      vec2 px=vec2(spot.x*${E.width}.,(1.-spot.y)*${E.height}.);
      vec3 paper=vec3(.063,.067,.153);
      float row=floor((px.y-${E.top}.)/${E.line}.);
      if(px.x>249.&&px.x<${E.terminal}.&&px.y>${E.top}.&&row<${CODE.length}.){
        float edge=${E.text}.+caret.y*${advance.toFixed(4)};
        float typed=row<caret.x?1.:row>caret.x?0.:step(px.x,edge);
        if(row>=${TYPED}.&&px.x>${E.text - 6}.)color=mix(paper,color,typed);
        if(row==caret.x){
          color+=vec3(.05,.047,.088);
          float within=fract((px.y-${E.top}.)/${E.line}.);
          if(abs(px.x-edge-2.)<2.&&within>.14&&within<.88)color=mix(color,vec3(.77,.7,1.),step(fract(clock*1.1),.56));
        }
      }else if(px.x>1040.){
        float line=floor((px.y-151.)/34.);
        if(line>=lines&&line<${OUTPUT.length}.)color=paper;
        // A small chart below the terminal.
        float bar=floor((px.x-1050.)/6.),x=px.x-1050.-bar*6.;
        if(bar>=0.&&bar<58.&&x<4.&&px.y<528.){
          float tall=12.+58.*hash(bar)+17.*sin(bar*.29+clock*.9)+13.*sin(bar*.13-clock*.6);
          if(px.y>528.-tall)color=mix(vec3(.4,.31,.86),vec3(.74,.66,1.),(528.-px.y)/92.);
        }
      }`,
  };
  const { x, y, z, width, height, side } = DISPLAY;
  const geometry = new T.PlaneGeometry(width, height, 48, 1);
  // Bow the panel gently towards the viewer at either edge.
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) points.setZ(i, 0.12 * points.getX(i) ** 2);
  const material = panel(code, { ...animated, body: animated.body.replace('OPACITY', '1.') });
  // Mark the pixels of the glass. The technology core is drawn through them.
  Object.assign(material, { stencilWrite: true, stencilRef: 1, stencilZPass: T.ReplaceStencilOp });
  const screen = new T.Mesh(geometry, material);
  screen.position.set(x, y, z);

  const second = new T.Mesh(new T.PlaneGeometry(side.width, side.height), panel(photo));
  second.position.set(side.x, side.y, side.z);
  second.rotation.y = side.turn;
  screen.renderOrder = second.renderOrder = -1;
  parent.add(screen, second);

  // A copy of the editor which fades out over the view behind the glass.
  const cover = panel(code, { ...animated, body: animated.body.replace('OPACITY', 'opacity') });
  Object.assign(cover, {
    transparent: true,
    depthTest: false,
    depthWrite: false,
    stencilWrite: true,
    stencilRef: 1,
    stencilFunc: T.EqualStencilFunc,
  });
  const front = new T.Mesh(geometry, cover);
  front.position.copy(screen.position);

  const typed = CODE.slice(TYPED).map((line) => line.length + 1);
  const total = typed.reduce((a, b) => a + b);
  return {
    map: code,
    advance,
    front,
    opacity: shared.opacity,
    update(time) {
      // Type for thirteen seconds, run the program, then start over.
      const t = (time + 18) % 27;
      let count =
        t < 13
          ? (t / 13) * total + 1.6 * Math.sin(t * 5.3) * Math.sin(t * 1.7)
          : t < 24.4
            ? total
            : total * (1 - (t - 24.4) / 1.6);
      count = Math.min(total - 1, Math.max(0, Math.floor(count)));
      let row = 0;
      while (count >= typed[row]) count -= typed[row++];
      shared.caret.value.set(TYPED + row, count);
      shared.lines.value =
        t < 13.6 || t > 24.4 ? 0 : Math.min(OUTPUT.length, 1 + Math.floor((t - 13.6) * 1.35));
      shared.clock.value = time;
    },
  };
}
