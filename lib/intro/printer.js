import * as T from 'three';
import { solid } from './solid.js';
import { FEED, range } from './timeline.js';

// Travel is in sheets. The roller and the continuous form use the same travel,
// including when the visitor backs up or jumps directly to another stop.
const PAGE = 3.32;
const RADIUS = 0.29;
export function feed(slide) {
  return range(slide, ...FEED) + range(slide - 1, ...FEED);
}

// Three spot-colour illustrations printed on one roll. The HTML beside the
// printer carries the full story and the accessible links.
function stationery() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 3 * 624;
  const c = canvas.getContext('2d');
  const ink = '#163f3c',
    rust = '#ad4127',
    cream = '#fff1d2';
  function rect(x, y, w, h, color = ink) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function text(word, x, y, size, color = ink) {
    c.fillStyle = color;
    c.font = 'bold ' + size + 'px monospace';
    c.fillText(word, x, y, 585);
  }
  const block = (x, y, w, h, color) => rect(384 + x * 8, 307 + y * 8, w * 8, h * 8, color);
  function university() {
    // Stepped pediment, columns, and a flag.
    block(-1, -21, 1, 7);
    block(0, -21, 9, 4, rust);
    for (let i = 0; i < 9; i++) block(-3 * (i + 1), i - 15, 6 * (i + 1), 1);
    block(-26, -5, 52, 2);
    for (let i = -20; i <= 20; i += 8) {
      block(i - 3, -2, 6, 2);
      block(i - 2, 0, 4, 11);
      block(i, 0, 1, 11, cream);
      block(i - 3, 11, 6, 2);
    }
    block(-26, 14, 52, 2);
    block(-29, 17, 58, 2);
    block(-2, -11, 4, 3, cream);
  }
  function branches() {
    // Two collaborators branching from and merging into the same trunk.
    block(-26, -1, 52, 2);
    for (const side of [-1, 1]) {
      const y = side * 13;
      block(-7, y - 1, 14, 2, rust);
      for (let i = 0; i < 13; i++) {
        block(-20 + i, side * i - 1, 2, 2, rust);
        block(19 - i, side * i - 1, 2, 2, rust);
      }
      block(-4, y - 4, 8, 8, rust);
      block(-2, y - 2, 4, 4, cream);
    }
    for (const x of [-23, 0, 23]) {
      block(x - 4, -4, 8, 8);
      block(x - 2, -2, 4, 4, cream);
    }
  }
  function delivery() {
    // A desktop and a phone sharing a build.
    block(-27, -16, 44, 30);
    block(-25, -14, 40, 24, cream);
    block(-10, 14, 10, 4);
    block(-16, 18, 22, 2);
    block(7, -8, 20, 28, cream);
    block(9, -6, 18, 26);
    block(11, -4, 14, 20, cream);
    block(16, 17, 4, 1, cream);
    for (const [x, y] of [
      [-6, -2],
      [18, 6],
    ]) {
      for (let i = 0; i < 4; i++) block(x - 5 + i, y + i, 2, 2, rust);
      for (let i = 0; i < 8; i++) block(x - 2 + i, y + 3 - i, 2, 2, rust);
    }
  }
  const pages = [
    ['EDUCATION', 'MOHAMMED V UNIVERSITY', university],
    ['TEAM PROJECTS', 'ARTISHOP  /  GIT + MAKE', branches],
    ['FREELANCE', 'WEB + MOBILE', delivery],
  ];
  pages.forEach(([title, legend, illustrate], i) => {
    c.save();
    c.translate(0, i * 624);
    rect(0, 0, 768, 624, cream);
    for (const x of [62, 705]) rect(x, 0, 2, 624, '#bb9979');
    for (let x = 4; x < 768; x += 20) rect(x, 0, 12, 2, '#9a7e65');
    for (let y = 128; y < 490; y += 48) rect(83, y, 602, 22, '#eef0ce');
    text(title, 93, 86, 48);
    text('0' + (i + 1), 595, 88, 62, rust);
    rect(92, 106, 584, 5);
    illustrate();
    rect(92, 495, 584, 4);
    text(legend, 94, 552, 32);
    for (let j = 0; j < 3; j++) rect(92 + j * 198, 578, 188, 8, i === j ? rust : '#bda985');
    c.restore();
  });
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  return map;
}

function paper() {
  // Arc length along a curved guide keeps the printed lines evenly spaced.
  const path = new T.CatmullRomCurve3([
    new T.Vector3(0, -0.79, 0.03),
    new T.Vector3(0, -0.28, 0.015),
    new T.Vector3(0, 1.18, -0.47),
    new T.Vector3(0, 2.42, -0.86),
    new T.Vector3(0, 2.68, -1.05),
    new T.Vector3(0, 2.61, -1.53),
    new T.Vector3(0, 2.32, -1.83),
  ]);
  const steps = 72;
  const geometry = new T.PlaneGeometry(4.08, 1, 1, steps);
  const { position, uv } = geometry.attributes;
  const length = path.getLength();
  for (let i = 0; i <= steps; i++) {
    const t = 1 - i / steps,
      p = path.getPointAt(t);
    for (let j = 0; j < 2; j++) {
      position.setXYZ(2 * i + j, position.getX(2 * i + j), p.y, p.z);
      uv.setY(2 * i + j, (t * length - 0.28) / PAGE);
    }
  }
  geometry.computeVertexNormals();
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { map: { value: stationery() }, travel: { value: 0 } },
    vertexShader: `
      varying vec2 v;varying vec3 n;
      void main(){
        v=uv;n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D map;uniform float travel;
      varying vec2 v;varying vec3 n;
      void main(){
        float page=1.-v.y+travel;
        vec2 hole=vec2(abs(v.x-.5)-.46,(fract(page*12.)-.5)*.068);
        if(length(hole)<.016)discard;
        vec2 st=vec2(v.x,1.-page/3.);
        vec3 color=texture2D(map,st).rgb;
        if(page<0.||page>3.)color=vec3(1.,.94,.82);
        float dots=length(fract(st*vec2(192.,468.))-.5);
        float screen=1.-smoothstep(.002,.005,fwidth(st.x));
        color=mix(color,vec3(1.,.94,.82),screen*.21*smoothstep(.4,.54,dots));
        float light=.35+.73*max(dot(normalize(n),normalize(vec3(-.45,.51,1.))),0.);
        light*=.61+.39*smoothstep(.02,.2,v.y);
        light*=1.07-.13*v.x;
        gl_FragColor=vec4(color*light*vec3(1.,.98,.91),1.);
      }`,
  });
  return new T.Mesh(geometry, material);
}

const ivory = { color: 0xdec799 },
  trim = { color: 0x9a825f },
  dark = { color: 0x30281e },
  black = { color: 0x110e0a };
const chrome = { color: 0xbfb6a5, gloss: 1 },
  gold = { color: 0xc8862f },
  green = { color: 0x92da47, glow: 1 };
function casing() {
  const s = solid(8);
  // Two injection-moulded halves with a seam, a roller well and a front lip.
  s.box(trim, 0, -1.95, 0, 5.95, 0.38, 2.52, { round: 0.12 });
  s.box(dark, 0, -1.76, 0, 5.99, 0.12, 2.58, { round: 0.05 });
  s.box(ivory, 0, -1.46, 0, 6.16, 0.56, 2.78, { round: 0.12 });
  s.box(black, 0, -1.1, 0, 5.81, 0.27, 2.35, { round: 0.06 });
  s.box(ivory, 0, -0.91, -1.06, 6.15, 0.77, 0.63, { round: 0.085 });
  s.box(ivory, 0, -0.97, 0.95, 6.15, 0.69, 0.88, { round: 0.085 });
  for (const side of [-1, 1]) {
    s.box(ivory, side * 2.79, -0.88, 0, 0.56, 0.86, 2.67, { round: 0.09 });
    s.box(trim, side * 2.39, -0.89, -0.08, 0.18, 0.26, 1.49, { round: 0.03 });
    s.box(dark, side * 2.27, -0.72, -0.16, 0.22, 0.39, 0.67, { round: 0.045 });
    s.box(black, side * 2.27, -0.514, -0.16, 0.13, 0.028, 0.52);
    for (let i = 0; i < 6; i++) s.box(dark, side * 2.78, -0.445, -0.75 + i * 0.15, 0.29, 0.012, 0.066);
    for (let i = 0; i < 10; i++) s.box(dark, side * 3.077, -1.39, -0.93 + i * 0.126, 0.016, 0.24, 0.054);
  }
  s.rod(black, [-2.49, -0.54, -0.3], [2.49, -0.54, -0.3], RADIUS, RADIUS, 48);
  s.rod(chrome, [-2.51, -0.62, 0.36], [2.51, -0.62, 0.36], 0.056, 0.056, 18);
  // Embossed H and cooling slots.
  s.box(trim, -2.61, -1.12, 1.392, 0.55, 0.55, 0.057, { round: 0.028 });
  s.box(dark, -2.61, -1.12, 1.426, 0.476, 0.476, 0.02);
  for (const sign of [-1, 1]) s.box(ivory, -2.61 + sign * 0.11, -1.12, 1.44, 0.072, 0.34, 0.018);
  s.box(ivory, -2.61, -1.12, 1.44, 0.21, 0.065, 0.018);
  for (let i = 0; i < 18; i++)
    s.box(dark, -1.91 + i * 0.125, -1.18, 1.391, 0.059, 0.39, 0.021, { round: 0.01 });
  for (const [i, look] of [dark, dark, gold].entries()) {
    const x = 1.16 + i * 0.49;
    s.box(trim, x, -0.624, 0.946, 0.484, 0.035, 0.52, { round: 0.017 });
    s.box(look, x, -0.561, 0.942, 0.396, 0.123, 0.421, { round: 0.045 });
    for (let j = -1; j <= 1; j++) s.box(black, x, -0.499, 0.942 + j * 0.051, 0.22, 0.006, 0.014);
  }
  s.box(dark, 2.36, -1.14, 1.396, 0.68, 0.22, 0.042, { round: 0.02 });
  s.box(green, 2.36, -1.14, 1.421, 0.49, 0.094, 0.025, { round: 0.01 });
  for (let i = 0; i < 3; i++)
    s.box(
      [{ color: 0xba4e25 }, gold, { color: 0x4c866c }][i],
      0.87,
      -1.25 + i * 0.106,
      1.398,
      0.68,
      0.09,
      0.02
    );
  return s.geometry();
}

function wheel() {
  const s = solid(8);
  s.rod(dark, [2.96, 0, 0], [3.48, 0, 0], 0.34, 0.34, 36);
  for (let i = 0; i < 30; i++) {
    const angle = (i * Math.PI) / 15;
    s.box(trim, 3.29, 0.346 * Math.cos(angle), 0.346 * Math.sin(angle), 0.35, 0.034, 0.04, { rx: angle });
  }
  s.rod(ivory, [3.48, 0, 0], [3.51, 0, 0], 0.27, 0.27, 32);
  s.box(dark, 3.52, 0.12, 0, 0.025, 0.16, 0.046);
  return s.geometry();
}

function plastic() {
  return new T.ShaderMaterial({
    vertexShader: `
      attribute vec3 tint,finish;
      varying vec3 n,color;varying vec2 surface;
      void main(){
        color=sqrt(tint);n=normalMatrix*normal;surface=finish.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 n,color;varying vec2 surface;
      void main(){
        vec3 N=normalize(n);
        vec3 lamp=normalize(vec3(-.58,.85,.6));
        float light=.38+.82*max(0.,dot(N,lamp));
        float shine=pow(max(0.,dot(N,normalize(lamp+vec3(0.,0.,1.)))),24.);
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
        vec3 c=color*(light+surface.y)+(.18+.66*surface.x)*shine+grain*.043;
        gl_FragColor=vec4(c*vec3(1.,.945,.833),1.);
      }`,
  });
}

function shadow() {
  const cast = new T.Mesh(
    new T.PlaneGeometry(10, 6),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 p;void main(){
      vec2 d=max(abs(p)-vec2(2.93,1.22),0.);
      gl_FragColor=vec4(.035,.017,.008,.87*exp(-dot(d,d)*2.5));
    }`,
    })
  );
  cast.rotation.x = -Math.PI / 2;
  cast.position.set(0.16, -2.15, 0.18);
  return cast;
}

export function printer() {
  const group = new T.Group(),
    material = plastic();
  const body = new T.Mesh(casing(), material),
    knob = new T.Mesh(wheel(), material);
  const carrier = solid(8);
  carrier.box(dark, 0, 0, 0, 0.54, 0.31, 0.32, { round: 0.035 });
  carrier.box(black, 0, 0.15, 0, 0.4, 0.06, 0.24, { round: 0.018 });
  carrier.box(gold, 0, 0.18, 0, 0.21, 0.014, 0.064);
  const sheet = paper(),
    head = new T.Mesh(carrier.geometry(), material);
  knob.position.set(0, -0.54, -0.3);
  group.add(body, knob, sheet, head, shadow());
  const ray = new T.Raycaster(),
    pointer = new T.Vector2();
  return {
    group,
    hit(camera, x, y) {
      if (!group.visible) return false;
      ray.setFromCamera(pointer.set(x, y), camera);
      return ray.intersectObjects([body, sheet, knob, head], false).length > 0;
    },
    update(aspect, slide, time, x, y, exit) {
      const travel = feed(slide);
      sheet.material.uniforms.travel.value = travel;
      knob.rotation.x = (-travel * PAGE) / RADIUS;
      head.position.set(-1.71 * Math.cos(travel * Math.PI * 12), -0.526, 0.245);
      const enter = range(slide, -0.5, -0.12);
      group.position.y = (1 - enter) * 16 - 17 * exit * exit;
      group.rotation.set(0.325 + y * 0.094, -0.255 + x * 0.17 + 0.045 * Math.sin(time * 0.52), -0.022);
      return aspect <= 1 ? Math.max(25.4, 12.8 / aspect) : Math.max(13.1, 19.1 / aspect);
    },
  };
}
