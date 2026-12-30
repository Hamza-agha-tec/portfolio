import * as T from 'three';
import { curve, LEAVE, range, SHOWS, STEP } from './timeline.js';
import { finish, halos, LEVELS } from './finish.js';
import { hall } from './hall.js';
import { ACCENTS, miniature } from './miniatures.js';
import { printer } from './printer.js';
import { archive } from './archive.js';
import { swarm } from './swarm.js';

const tau = 2 * Math.PI;
const RADIUS = 2.9;

// How each model stands: its size and height, the height of the turntable, and
// how far the camera steps back and down to keep both in the frame.
const STAND = [
  { size: 0.94, y: 0.14, floor: -2.12, near: 1.16, lift: 0.42 },
  { size: 1, y: 0, floor: -1.55, near: 1.06, lift: 0.22 },
  { size: 0.97, y: -0.5, floor: -1.61, near: 1.13, lift: 0.2 },
  { size: 0.95, y: 0, floor: -1.08, near: 1.05, lift: 0.12 },
  { size: 1, y: 0.1, floor: -1.2, near: 1.03, lift: 0.08 },
  { size: 1, y: 0.05, floor: -1.14, near: 1.02, lift: 0.05 },
  { size: 1, y: 0.1, floor: -1.86, near: 1.12, lift: 0.36 },
  { size: 1, y: 0.05, floor: -1.11, near: 1.02, lift: 0.1 },
];
const YAW = [-0.32, 0.23, -0.47, 0.31, -0.32, 0.28, -0.23, -0.29];

// The camera holds in front of each model, then takes a different line to the
// next one: low and close, over the top, or along the edge of the turntable.
function route(holds, between) {
  const keys = [[-0.96, between[0]]];
  holds.forEach((value, i) => {
    keys.push([i - 0.12, value], [i + 0.12, value]);
    if (i < holds.length - 1) keys.push([i + 0.5, between[i + 1]]);
  });
  return curve(keys);
}
const shot = {
  pitch: route(
    [0.13, 0.19, 0.42, 0.5, 0.29, 0.3, 0.16, 0.24],
    [0.62, 0.03, 0.78, 0.07, 0.66, 0.05, 0.6, 0.06]
  ),
  near: route(
    STAND.map((s) => s.near),
    [1.5, 0.82, 1.1, 0.8, 1.04, 0.82, 1.1, 0.82]
  ),
  lift: route(
    STAND.map((s) => s.lift),
    [0.3, 0.5, 0.1, 0.4, 0, 0.35, 0.1, 0.35]
  ),
  roll: route([0, 0, 0, 0, 0, 0, 0, 0], [0.1, -0.07, 0.05, 0.08, -0.05, -0.07, 0.05, 0.06]),
  floor: route(
    STAND.map((s) => s.floor),
    [-1.9, -1.7, -1.5, -1.3, -1.1, -1.2, -1.5, -1.4]
  ),
};

function backdrop() {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      transparent: true,
      uniforms: {
        alpha: { value: 1 },
        tint: { value: new T.Color() },
        center: { value: new T.Vector2() },
        aspect: { value: 1 },
      },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `
      varying vec2 v; uniform vec2 center; uniform float alpha,aspect;uniform vec3 tint;
      void main(){
        vec2 p=(v-center)*vec2(aspect,1.);
        float d=length(p);
        // A dark wall in the evening. The sun still reaches it through the blinds.
        vec3 c=vec3(.036,.02,.011)+sqrt(tint)*(.15*exp(-4.2*d)+.06*exp(-42.*abs(p.y+.21))*exp(-1.6*abs(p.x)));
        float slat=smoothstep(-.15,.55,sin((p.y+p.x*.34)*34.)),post=smoothstep(.0,.03,abs(p.x-.36+p.y*.1));
        vec2 far=(p-vec2(.3,.26))*vec2(.62,1.15);
        c+=vec3(.42,.17,.05)*slat*post*exp(-5.5*dot(far,far))*smoothstep(.12,.62,d);
        c+=vec3(.12,.05,.018)*exp(-3.*length(p*vec2(.6,1.)-vec2(-.35,.3)));
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        gl_FragColor=vec4(c+(grain-.5)*.012,alpha);
      }`,
    })
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

// A polished disc. The base marks where reflections may appear, and the polish
// is added over them: turned grooves, a graduated edge and light from the model.
function turntable(shared) {
  const base = new T.Mesh(
    new T.CircleGeometry(RADIUS, 96).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0x0b0603,
      depthWrite: false,
      stencilWrite: true,
      stencilRef: 2,
      stencilZPass: T.ReplaceStencilOp,
    })
  );
  const polish = new T.Mesh(
    base.geometry,
    new T.ShaderMaterial({
      uniforms: shared,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader:
        'varying vec3 q;void main(){q=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
      uniform vec3 accent;uniform float turn;varying vec3 q;
      float line(float x,float w){float a=max(fwidth(x),.0001);return (1.-smoothstep(w,w+a*1.4,abs(x)))*min(1.,w/a+.35);}
      void main(){
        float r=length(q.xz);
        vec2 e=q.xz/max(r,.001);
        vec3 glow=sqrt(accent);
        // Light spreads across the direction in which the metal was turned.
        float sheen=.21*pow(abs(dot(e,vec2(.83,.557))),26.)+.12*pow(abs(dot(e,vec2(-.47,.883))),15.);
        vec3 c=vec3(1.,.8,.55)*sheen*smoothstep(.12,1.5,r)*(.86+.14*sin(r*92.));
        c+=glow*(.23*exp(-.85*r*r)+.4*exp(-9.*(2.9-r)));
        float at=(atan(q.z,q.x)+turn)/6.28319;
        float ticks=fract(at*120.)-.5,major=fract(at*12.)-.5;
        float band=smoothstep(2.6,2.62,r)*(1.-smoothstep(2.7,2.72,r));
        float wide=smoothstep(2.46,2.48,r)*(1.-smoothstep(2.7,2.72,r));
        c+=glow*(.4*band*line(ticks,.05)+.75*wide*line(major,.007));
        c+=glow*(.2*line(r-2.38,.004)+.1*line(r-1.5,.003));
        gl_FragColor=vec4(c,1.);
      }`,
    })
  );
  polish.renderOrder = -2;
  return { base, polish };
}

// Fine dust drifts upwards through the light of the turntable.
function motes(shared, count) {
  const geometry = new T.BufferGeometry(),
    seeds = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996,
      radius = RADIUS * 1.16 * Math.sqrt((i + 0.5) / count);
    seeds.set([Math.cos(angle) * radius, (i * 0.618) % 1, Math.sin(angle) * radius], i * 3);
  }
  geometry.setAttribute('position', new T.BufferAttribute(seeds, 3));
  const points = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms: shared,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      uniform float time,ratio;varying float a;
      void main(){
        float h=fract(position.y+time*(.018+.022*fract(position.y*17.)));
        vec4 p=modelViewMatrix*vec4(position.x+.12*sin(time*.4+position.y*40.),h*4.3,position.z,1.);
        a=smoothstep(0.,.12,h)*(1.-smoothstep(.45,1.,h))*(.3+.7*fract(position.y*31.));
        gl_Position=projectionMatrix*p;
        gl_PointSize=(.022+.034*fract(position.y*53.))*ratio*projectionMatrix[1][1]/gl_Position.w;
      }`,
      fragmentShader: `
      uniform vec3 accent;varying float a;
      void main(){
        float d=2.*length(gl_PointCoord-.5);
        gl_FragColor=vec4(mix(sqrt(accent),vec3(1.),.35)*a*.75*(1.-smoothstep(.2,1.,d)),1.);
      }`,
    })
  );
  points.frustumCulled = false;
  return points;
}

export function* gallery() {
  const scene = new T.Scene(),
    sky = new T.Scene(),
    camera = new T.PerspectiveCamera(38, 1, 0.1, 100);
  const shared = LEVELS();
  const painted = backdrop();
  const { base, polish } = turntable(shared);
  yield;
  // The background and the disc are drawn first, so the models can be mirrored in it.
  const under = new T.Group();
  under.add(base);
  const room = hall(shared);
  yield;
  under.add(...room.parts);
  sky.add(painted, under);

  const stage = new T.Group(),
    mirror = new T.Group(),
    deck = new T.Group();
  const disks = yield* archive();
  yield;
  const journal = printer();
  yield;
  const firstPage = disks.stack.children.length;
  sky.add(disks.background);
  scene.add(stage, disks.stack, journal.group);
  stage.add(mirror, deck);
  // The rim is one turned profile, with a strip of light along its inner lip.
  const profile = [
    [2.9, -0.02],
    [2.9, 0.035],
    [2.925, 0.055],
    [3.03, 0.055],
    [3.075, 0.02],
    [3.085, -0.05],
    [3.06, -0.15],
    [2.98, -0.19],
  ]
    .reverse()
    .map(([x, y]) => new T.Vector2(x, y));
  const rim = new T.Mesh(
    new T.LatheGeometry(profile, 128),
    finish(shared, 0xc4b08a, { metal: 0.3, gloss: 0.75 })
  );
  const strip = new T.Mesh(
    new T.TorusGeometry(2.905, 0.014, 6, 128).rotateX(Math.PI / 2),
    finish(shared, 0xffffff, { lit: 1 })
  );
  strip.position.y = 0.04;
  deck.add(polish, rim, strip, motes(shared, 110));
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const ring = new T.Mesh(
      new T.TorusGeometry(3.24 + i * 0.2, 0.0075, 5, 128).rotateX(Math.PI / 2),
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.34 - i * 0.09 })
    );
    ring.position.y = -0.2 - i * 0.12;
    deck.add(ring);
    rings.push(ring);
  }
  // Five projects circle the turntable. The one on show is lit.
  const gem = new T.OctahedronGeometry(0.15);
  const satellites = ACCENTS.slice(0, 5).map((color) => {
    const part = new T.Mesh(gem, finish(shared, color, { metal: 0.6, gloss: 1 }));
    deck.add(part);
    return part;
  });
  const flare = halos(shared, 0xffffff, 1);
  flare.geometry.attributes.size.setX(0, 1.05);
  deck.add(flare);
  // These parts stay whole while a model is assembled.
  const whole = { value: 99 };
  for (const part of [rim, strip, flare, ...satellites]) part.material.uniforms.cut = whole;

  yield;
  const models = [];
  const flow = swarm(shared, ACCENTS.length);
  mirror.add(flow.group);
  function build(i) {
    if (models[i]) return;
    models[i] = miniature(i, shared);
    models[i].root.visible = false;
    // The cut shows the inside of a model. Changing `side` later would compile its shaders again.
    for (const material of models[i].materials)
      Object.assign(material, { side: T.DoubleSide, stencilRef: 2, stencilFunc: T.EqualStencilFunc });
    mirror.add(models[i].root);
  }
  // The points which form a model need some milliseconds, so they come in steps.
  function* prepare(i) {
    build(i);
    yield;
    const { size, y } = STAND[i];
    const place = new T.Matrix4().makeScale(size, size, size).setPosition(0, y, 0);
    yield* flow.add(i, models[i].root, place);
  }
  const tint = new T.Color();
  const frame = new T.Vector2();

  return {
    scene,
    sky,
    camera,
    build,
    prepare,
    hitExhibit: (index, x, y) =>
      index < firstPage ? disks.hit(camera, index, x, y) : journal.hit(camera, x, y),
    // `from` describes the way in: the end of the tunnel on the screen, and how
    // far away it still is.
    draw(renderer, aspect, slide, time, x, y, from, preview = false) {
      const exit = range(SHOWS[0] + STEP * slide, LEAVE - 0.1, LEAVE + 0.5);
      const printing = slide >= firstPage - 0.5;
      journal.group.visible = !preview && printing;
      disks.stack.visible = !preview && !printing;
      disks.background.visible = !preview;
      painted.visible = under.visible = stage.visible = preview;
      const tall = aspect <= 1;
      const settled = from ? from.settled : 1;
      const back = from ? from.away * 0.42 : 0;
      const right = tall ? 0 : 0.21;
      // Keep the top edge of the printout below the header on short phones.
      const up = tall ? (disks.stack.visible ? 0.236 : 0.214) : 0;
      const left = settled < 1 ? right * settled + (from.x / 2) * (1 - settled) : right;
      const high = settled < 1 ? up * settled + (from.y / 2) * (1 - settled) : up;
      camera.setViewOffset(aspect * 1000, 1000, -aspect * 1000 * left, 1000 * high, aspect * 1000, 1000);
      if (!preview) {
        // Both desk scenes share the wood.
        const wood = disks.background.material.uniforms;
        wood.aspect.value = aspect;
        wood.leave.value = exit;
        const distance = printing
          ? journal.update(aspect, slide - firstPage, time, x, y, exit)
          : disks.update(aspect, slide, time, x, y);
        camera.position.set(0, 0, distance + back);
        renderer.clearDepth();
        renderer.render(sky, camera);
        renderer.render(scene, camera);
        return;
      }
      const i = Math.max(0, Math.min(ACCENTS.length - 1, Math.round(slide))),
        delta = slide - i,
        away = Math.abs(delta);
      build(i);
      models.forEach(({ root }, j) => (root.visible = i === j && away < 0.49));
      const { root, update, materials } = models[i],
        stand = STAND[i],
        floor = shot.floor(slide);
      // Lights change color between two stops, not at the moment of the swap.
      const next = Math.max(0, Math.min(ACCENTS.length - 1, i + Math.sign(delta)));
      tint.setHex(ACCENTS[next]);
      shared.accent.value.setHex(ACCENTS[i]).lerp(tint, 0.5 * range(away, 0.24, 0.5));
      for (const ring of rings) ring.material.color.copy(shared.accent.value);
      strip.material.uniforms.color.value.copy(shared.accent.value).lerp(tint.setHex(0xffffff), 0.35);
      flare.material.uniforms.color.value.setHex(ACCENTS[i]);

      const uniforms = painted.material.uniforms;
      uniforms.alpha.value = 1 - exit;
      uniforms.aspect.value = aspect;
      uniforms.center.value.set(0.5 + left, 0.5 + high);
      uniforms.tint.value.copy(shared.accent.value);

      const distance = (tall ? Math.max(18.4, 9.5 / aspect) : Math.max(9.7, 16 / aspect)) * shot.near(slide);
      camera.position.set(0, 0, distance + back);
      const pitch = shot.pitch(slide) + y * 0.07;
      stage.rotation.set(pitch, 0, shot.roll(slide));
      stage.position.y = shot.lift(slide) - 9 * exit * exit;
      const turn = x * 0.26 + 0.07 * Math.sin(time * 0.55);
      const turned = (j, d = slide - j) => YAW[j] + turn + 0.5 * d + 5 * d * d * Math.abs(d);
      root.rotation.y = turned(i);
      root.scale.setScalar(stand.size);
      root.position.y = stand.y;
      deck.position.y = floor;
      under.position.copy(stage.position);
      under.rotation.copy(stage.rotation);
      base.position.y = floor;

      shared.turn.value = slide * 1.9 + turn + time * 0.05;
      satellites.forEach((part, j) => {
        const angle = (j * tau) / 5 + time * 0.2 + slide * 1.4,
          on = j === i;
        part.visible = slide < 4.6;
        part.position.set(3.3 * Math.cos(angle), 0.16 + 0.06 * Math.sin(time + j), 3.3 * Math.sin(angle));
        part.scale.setScalar((on ? 1.25 : 0.62) * range(4.6 - slide, 0, 0.2));
        part.material.uniforms.lit.value = on ? 0.55 : 0;
        part.rotation.y = angle * 2;
        if (on) flare.position.copy(part.position);
      });
      flare.visible = i < 5 && slide < 4.4;
      update(time);

      stage.updateMatrixWorld(true);
      renderer.getDrawingBufferSize?.(frame);
      shared.stand.value.copy(stage.matrixWorld).invert();
      shared.level.value = floor;
      shared.time.value = time;
      shared.ratio.value = frame.y * 0.5;
      // The scan passes the top of the tallest model well before the caption is readable.
      shared.cut.value = away < 0.2 ? 9 : 5 * (1 - range(away, 0.2, 0.48));

      const flowing = flow.update(slide, turned, (j) => ACCENTS[j], 1 - range(exit, 0.4, 1));
      room.update(slide, distance + back, exit, tall);
      if (slide < 0) flow.material.uniforms.alpha.value = range(slide, -0.74, -0.6);

      renderer.clearDepth();
      renderer.render(sky, camera);
      if (root.visible || flowing) {
        for (const material of [...materials, flow.material]) material.stencilWrite = true;
        shared.mirror.value = 1;
        mirror.scale.y = -1;
        mirror.position.y = 2 * floor;
        deck.visible = false;
        renderer.render(scene, camera);
        renderer.clearDepth();
        for (const material of [...materials, flow.material]) material.stencilWrite = false;
        shared.mirror.value = 0;
        mirror.scale.y = 1;
        mirror.position.y = 0;
        deck.visible = true;
      }
      renderer.render(scene, camera);
    },
  };
}
