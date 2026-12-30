import * as T from 'three';
import { PROJECTS } from '../../content/projects.js';
import { solid } from './solid.js';
import { range } from './timeline.js';

// The front of a 3½-inch disk faces +Z. One indexed shell is shared by the
// archive. The shutter, paper and moulded rim have different finishes.
const WIDTH = 4.32,
  HEIGHT = 4.5;
const paper = 0xffedc1;
function* shell() {
  const parts = solid(8);
  const plastic = { color: 0x282724 },
    edge = { color: 0x41403b },
    slot = { color: 0x0c0b09 };
  const steel = { color: 0xb6b2a9, kind: 1 };
  function plate(points, holes, depth, z, look) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    for (const [x, y, w, h] of holes) {
      const path = new T.Path();
      path
        .moveTo(x, y)
        .lineTo(x + w, y)
        .lineTo(x + w, y + h)
        .lineTo(x, y + h)
        .closePath();
      shape.holes.push(path);
    }
    parts.add(
      new T.ExtrudeGeometry(shape, { depth, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 3 }),
      look,
      0,
      0,
      z
    );
  }
  const w = WIDTH / 2,
    h = HEIGHT / 2;
  plate(
    [
      [-w, -h],
      [-w, h],
      [w - 0.29, h],
      [w, h - 0.29],
      [w, -h],
    ],
    [
      [-1.99, -2.05, 0.23, 0.25],
      [1.76, -2.05, 0.23, 0.25],
    ],
    0.122,
    -0.061,
    plastic
  );
  yield;
  parts.box(edge, -1.875, -1.94, 0.035, 0.22, 0.19, 0.06);
  // Sunken track and folded stainless shutter with a cutout.
  parts.box(slot, -0.12, 1.56, 0.081, 2.86, 1.4, 0.012);
  parts.box(edge, -0.12, 1.57, 0.094, 2.78, 1.34, 0.018);
  parts.box(slot, 0.63, 1.59, 0.105, 0.54, 1.13, 0.012);
  plate(
    [
      [-1.09, 0.92],
      [-1.09, 2.24],
      [1.14, 2.24],
      [1.14, 0.92],
    ],
    [[0.39, 1.065, 0.48, 1.045]],
    0.025,
    0.119,
    steel
  );
  parts.box(steel, 0.025, 2.25, 0.024, 2.25, 0.04, 0.24, { round: 0.012 });
  parts.box(slot, -0.47, 1.15, 0.163, 0.77, 0.019, 0.005);
  for (let i = 0; i < 9; i++) parts.box(slot, -0.79 + i * 0.081, 1.27, 0.163, 0.04, 0.08, 0.006);
  yield;
  // Recess and paper label.
  parts.box(slot, 0, -0.775, 0.08, 3.24, 2.865, 0.028, { round: 0.014 });
  parts.box(edge, 0, -0.775, 0.095, 3.17, 2.8, 0.023);
  parts.box({ color: paper, kind: 2 }, 0, -0.78, 0.114, 3.09, 2.72, 0.021, { round: 0.01 });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++)
      parts.box(edge, 1.902 * side, -0.56 + i * 0.11, 0.087, 0.27, 0.045, 0.028, { round: 0.012 });
    parts.box(edge, 2.101 * side, -0.11, 0.082, 0.028, 3.94, 0.014);
    parts.box(slot, 1.89 * side, -1.47, 0.082, 0.26, 0.035, 0.012);
  }
  yield;
  // Embossed insertion arrow.
  plate(
    [
      [-1.96, 1.84],
      [-1.82, 2.04],
      [-1.68, 1.84],
    ],
    [],
    0.006,
    0.091,
    edge
  );
  yield;
  return parts.geometry();
}

// One printed label per project, drawn once. Its stripe also identifies
// that disk on the edge of the stack.
function label(project, index) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 676;
  const c = canvas.getContext('2d'),
    ink = '#231f19',
    cream = '#ffeecb',
    color = project.color;
  const box = (paint, x, y, w, h) => {
    c.fillStyle = paint;
    c.fillRect(x, y, w, h);
  };
  function print(text, x, y, size, paint = ink, width = 674, font = 'monospace') {
    c.fillStyle = paint;
    c.font = 'bold ' + size + 'px ' + font;
    c.fillText(text, x, y, width);
  }
  const number = String(index + 1).padStart(2, '0');
  box(cream, 0, 0, 768, 676);
  box(color, 0, 0, 768, 104);
  print('HAMZA  /  SOFTWARE', 36, 68, 40, cream);
  print('HD', 660, 68, 40, cream);
  for (let j = 0; j < 4; j++) box(['#c14325', '#e17929', '#f2b337', '#358070'][j], 0, 112 + j * 14, 768, 12);
  print(project.name, 32, 285, 98, ink, 695, 'Arial, sans-serif');
  box(ink, 36, 324, 696, 5);
  print(project.category.toUpperCase(), 38, 388, 37, color, 481);
  print(project.preview, 38, 446, 31, ink, 482);
  box(color, 546, 350, 186, 157);
  print(number, 563, 471, 113, cream, 152);
  box(ink, 36, 533, 696, 3);
  print('3.5"   2HD', 38, 606, 36);
  print('1.44 MB', 38, 645, 25);
  for (let i = 0; i < 76; i++) {
    const bar = (i * 17 + index * 23) % 11;
    if (bar > 2) box(ink, 353 + i * 5, 570, bar > 7 ? 5 : 2, 71);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

function finish(project, index) {
  return new T.ShaderMaterial({
    uniforms: {
      map: { value: label(project, index) },
      stripe: { value: new T.Color(project.color) },
      shade: { value: 1 },
    },
    vertexShader: `
      attribute vec3 tint,finish;
      varying vec3 p,n,base;
      varying float kind;
      void main(){
        p=position; n=normalMatrix*normal; base=sqrt(tint); kind=finish.z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform sampler2D map;
      uniform vec3 stripe;
      uniform float shade;
      varying vec3 p,n,base;
      varying float kind;
      float noise(vec2 v){return fract(52.982*fract(dot(v,vec2(.06711,.005837))));}
      void main(){
        vec3 N=normalize(n), color=base;
        float grain=noise(gl_FragCoord.xy)-.5;
        vec3 lamp=normalize(vec3(-.65,.85,.54));
        float shine=max(dot(N,normalize(lamp+vec3(0.,0.,1.))),0.);
        float f=.54+.58*max(0.,dot(N,lamp));
        if(kind>1.5){
          vec2 uv=(p.xy+vec2(0.,.78))/vec2(3.09,2.72)+.5;
          color=texture2D(map,uv).rgb*(f+.11)+grain*.052;
        }else if(kind>.5){
          float r=fract(p.x*.44-N.x*.84+N.y*.3+p.y*.08);
          float beam=exp(-25.*(r-.43)*(r-.43));
          color=base*(.55+beam*.92+grain*.06)+.085*noise(vec2(floor(p.y*380.),3.));
        }else{
          if(p.y>1.12&&p.y<1.66&&p.x>1.41&&p.x<2.01)color=sqrt(stripe);
          color=color*f+grain*.05+vec3(1.,.88,.68)*(.18*pow(shine,28.)+.068*pow(shine,5.));
        }
        float light=1.+.12*p.y-.073*p.x;
        gl_FragColor=vec4(color*vec3(1.,.947,.85)*shade*light,1.);
      }`,
  });
}

// Light through the same wooden blinds as the desk at the start.
function wood() {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      transparent: true,
      uniforms: { aspect: { value: 1 }, leave: { value: 0 } },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `
      varying vec2 v;uniform float aspect,leave;
      float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
      float noise(vec2 p){
        vec2 i=floor(p), t=fract(p);t=t*t*(3.-2.*t);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),t.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),t.x),t.y);
      }
      void main(){
        vec2 p=(v-vec2(.68,.62))*vec2(aspect,1.);
        vec2 uv=vec2(p.x,p.y+.025*noise(p*3.)+.013*sin(p.x*6.+p.y*3.));
        float grain=.36*noise(uv*vec2(6.,160.))+.23*noise(uv*vec2(22.,580.))+.33*noise(uv*vec2(3.,33.));
        float blinds=smoothstep(.22,.56,sin((p.y+.44*p.x)*32.));
        float sun=exp(-2.5*dot(p,p))*(.6+.82*blinds);
        vec3 wood=vec3(.39,.197,.09)*(.64+grain)*(.41+sun);
        wood+=(hash(gl_FragCoord.xy)-.5)*.042;
        // On the way out it sinks into the dark behind the glass.
        gl_FragColor=vec4(mix(wood,vec3(.012,.052,.027),leave),1.);
      }`,
    })
  );
  mesh.frustumCulled = false;
  return mesh;
}

function shadow() {
  return new T.Mesh(
    new T.PlaneGeometry(6.65, 6.85),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 p;void main(){
      vec2 d=max(abs(p)-vec2(2.04,2.12),0.);
      gl_FragColor=vec4(.039,.018,.007,.76*exp(-dot(d,d)*4.));
    }`,
    })
  );
}

export function* archive() {
  const stack = new T.Group(),
    background = wood(),
    geometry = yield* shell();
  const disks = [];
  for (const [i, project] of PROJECTS.entries()) {
    yield;
    const group = new T.Group();
    const disk = new T.Mesh(geometry, finish(project, i));
    const cast = shadow();
    cast.position.set(0.18, -0.18, -0.13);
    group.add(disk, cast);
    stack.add(group);
    disks.push({ group, disk });
  }
  const ray = new T.Raycaster();
  const pointer = new T.Vector2();
  return {
    stack,
    background,
    // Only the disk whose caption is showing can be opened. Intersect the
    // moulded shell itself, so the hole and clipped corner stay transparent.
    hit(camera, index, x, y) {
      const current = disks[index];
      if (!stack.visible || !current?.group.visible) return false;
      ray.setFromCamera(pointer.set(x, y), camera);
      return ray.intersectObject(current.disk, false).length > 0;
    },
    update(aspect, slide, time, x, y) {
      const tall = aspect <= 1;
      stack.rotation.set(-0.31 + y * 0.105, -0.21 + x * 0.16, 0.087 + 0.019 * Math.sin(time * 0.55));
      const step = Math.max(0, Math.floor(slide));
      const progress = range(slide - step, 0.12, 0.88);
      disks.forEach(({ group, disk }, i) => {
        const depth = Math.max(0, i - step - progress);
        const out = i === step ? range(slide - i, 0.23, i === disks.length - 1 ? 0.49 : 0.56) : 0;
        group.visible = i >= step && out < 1;
        const gap = 1 - Math.exp(-depth * 0.74);
        group.position.set(
          0.89 * gap - 0.23 - 1.9 * out,
          0.34 * depth - 0.24 - 8.5 * out * out,
          -0.36 * depth + 1.6 * out
        );
        group.rotation.z = -0.116 * depth + 0.37 * out;
        disk.material.uniforms.shade.value = 1 - 0.46 * gap;
      });
      return tall ? Math.max(22.7, 10.9 / aspect) : Math.max(12.2, 17.3 / aspect);
    },
  };
}
