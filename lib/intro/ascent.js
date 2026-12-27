import * as T from 'three';
import { rng } from './random.js';
import { backdrop } from './space.js';
import { CLEAR, climbCamera, cover, ORBIT, range } from './timeline.js';

// The way up: a city which reaches the horizon, and the clouds above it.
const GROUND = -25;
const BLOCK = 5.4; // From the middle of one street to the next

const HASH = `
  float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}`;
// The color of the air in a direction. Buildings and streets fade into it, so
// the city has no visible end.
const AIR = `
  vec3 air(vec3 ray){
    float up=ray.y;
    vec3 c=mix(vec3(.125,.09,.29),vec3(.038,.034,.11),smoothstep(-.02,.45,up));
    return c+vec3(.23,.1,.29)*exp(-abs(up+.03)*9.);
  }
  vec3 distant(vec3 color,vec3 ray){
    float far=length(ray);
    return mix(color,air(ray/far),1.-exp(-far*far*.000055));
  }`;

// Blocks which surround the detailed district of the opening flight.
function* outskirts() {
  const rand = rng(1207),
    boxes = [];
  const add = (x, z, w, d, from, to, seed, style) =>
    boxes.push([x, GROUND + (from + to) / 2, z, w, to - from, d, seed, style]);
  for (let row = -44; row <= 8; row++) {
    if (row % 9 === 0) yield;
    for (let column = -36; column <= 36; column++) {
      const x = column * BLOCK,
        z = row * BLOCK;
      if (z > -72 && z < -15 && Math.abs(x) < 10) continue;
      if (z >= -15 && Math.abs(x) < 8) continue;
      // Taller quarters stand between low ones, and the tallest far away.
      const quarter = (0.5 + 0.5 * Math.sin(x * 0.061 + 1.3) * Math.cos(z * 0.053 + 0.4)) ** 2,
        far = range(-z, 60, 190),
        reach = (z > -15 ? 5 : 9) + 15 * far,
        style = rand(),
        seed = rand();
      const h = 2 + rand() * 2.4 + reach * quarter * (0.35 + 0.65 * rand());
      if (rand() < 0.055) continue; // An open square
      if (h > 7) {
        // A tower on a base, with a narrower crown.
        const w = 2.3 + rand() * 1.1,
          d = 2.3 + rand() * 1.1,
          split = h * (0.6 + rand() * 0.25);
        add(x, z, 4.1, 4, 0, 1.1, seed, 0.9);
        add(x, z, w, d, 1.1, split, seed, style);
        add(x, z, w * 0.76, d * 0.76, split, h, seed, style);
        if (rand() < 0.5) add(x, z, 0.07, 0.07, h, h + 1.2 + rand() * 1.6, seed, 2);
      } else if (rand() < 0.5) {
        for (const s of [-1, 1]) add(x + s * 1.1, z, 1.7, 3.9, 0, h * (0.6 + 0.5 * rand()), rand(), style);
      } else {
        for (const s of [-1, 1])
          for (const t of [-1, 1])
            add(x + s * 1.1, z + t * 1.05, 1.75, 1.7, 0, h * (0.35 + 0.6 * rand()), rand(), rand());
      }
    }
  }
  yield;
  // The closest blocks hide most of those behind them.
  boxes.sort((a, b) => b[2] - a[2]);
  const geometry = new T.BoxGeometry();
  // Nobody sees them from below. The fourth of the six faces points down.
  geometry.setIndex([...geometry.index.array].filter((_, i) => i < 18 || i >= 24));
  geometry.setAttribute(
    'look',
    new T.InstancedBufferAttribute(new Float32Array(boxes.flatMap((b) => [b[6], b[7]])), 2)
  );
  const material = new T.ShaderMaterial({
    vertexShader: `
      attribute vec2 look;
      varying vec3 at,face;varying vec2 wall,size;varying vec2 kind;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        vec3 s=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
        at=p.xyz;face=normal;kind=look;
        size=abs(normal.y)>.5?s.xz:vec2(abs(normal.x)>.5?s.z:s.x,s.y);
        wall=uv*size;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 at,face;varying vec2 wall,size;varying vec2 kind;
      ${HASH}${AIR}
      // A line of light which never gets thinner than a pixel, only fainter.
      float line(float x,float wide,float pixel){float w=max(wide,pixel);return exp(-x*x/(w*w))*wide/w;}
      void main(){
        vec2 m=wall,w=fwidth(m);
        float seed=kind.x,style=kind.y,pixel=max(w.x,w.y);
        vec3 accent=style<.4?vec3(.5,.36,1.):style<.68?vec3(.2,.66,1.):vec3(1.,.3,.52);
        vec3 color;
        if(style>1.5){
          color=mix(vec3(.12,.12,.2),vec3(1.,.25,.4)*1.4,step(size.y-.16,m.y));
        }else if(face.y>.5){
          vec2 rim=min(m,size-m);
          float edge=min(rim.x,rim.y);
          color=vec3(.043,.046,.1)*(1.+.5*step(edge,.13));
          vec2 g=fract(m*1.7+seed*7.);
          color+=vec3(.03,.032,.066)*step(.25,g.x)*step(.4,g.y)*step(.32,edge)*step(.4,hash(floor(m*1.7+seed*7.)+seed));
          color+=accent*(line(edge-.05,.026,pixel)*step(.55,fract(style*13.))+.05);
        }else{
          vec2 pitch=vec2(.3,.47),cell=m/pitch,id=floor(cell),f=fract(cell),d=w/pitch;
          float section=hash(vec2(floor(id.x/3.),id.y)+seed*97.),row=hash(vec2(seed*41.,id.y)),lamp=hash(id+seed*53.);
          float on=step(.7,section*.64+row*.36)*(.4+.6*lamp)+.45*step(.93,lamp);
          float pane=step(.1,f.x)*step(f.x,.92)*step(.24,f.y)*step(f.y,.84);
          // Windows smaller than a pixel become an even glow.
          float soft=smoothstep(.35,1.,max(d.x,d.y));
          float light=mix(on*pane,.12+.1*step(.6,row)*(1.-smoothstep(.3,.9,d.y)),soft);
          vec3 tint=mix(vec3(.45,.62,1.),vec3(1.,.7,.42),step(.5,mix(section,seed,soft)));
          color=vec3(.026,.033,.08)+vec3(.045,.04,.1)*abs(face.x)+vec3(.02,.025,.06)*mix(pane,.5,soft);
          color+=tint*light*.8;
          float head=size.y-m.y,side=min(m.x,size.x-m.x);
          color+=accent*(line(head-.06,.03,w.y)*.9+.13*exp(-2.6*head));
          if(fract(style*7.)<.4)color+=accent*(line(side-.05,.02,w.x)*.8+.08*exp(-9.*side));
          if(fract(style*5.)<.35)color+=accent*.5*line(mod(m.y,2.86)-.1,.022,w.y);
        }
        // Light from the streets climbs up the walls.
        color+=mix(vec3(.72,.33,.3),vec3(.4,.22,.72),seed)*exp(-(at.y+${(-GROUND).toFixed(1)})*.55)*.42;
        gl_FragColor=vec4(distant(color,at-cameraPosition),1.);
      }`,
  });
  const mesh = new T.InstancedMesh(geometry, material, boxes.length);
  const matrix = new T.Matrix4();
  boxes.forEach(([x, y, z, w, h, d], i) =>
    mesh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z))
  );
  mesh.frustumCulled = false;
  return mesh;
}

// Streets, with traffic along them.
function streets() {
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader:
      'varying vec3 at;void main(){vec4 p=modelMatrix*vec4(position,1.);at=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `
      varying vec3 at;uniform float time;
      ${HASH}${AIR}
      vec3 lane(float across,float along,float id){
        float way=across>0.?1.:-1.,wide=fwidth(across);
        float cell=along*.9-way*time*(1.1+hash(vec2(id,way)));
        float car=step(.58,hash(vec2(floor(cell),id+way*.5)))*exp(-pow((fract(cell)-.5)*5.,2.));
        car=mix(car,.14,smoothstep(.3,1.2,fwidth(cell)));
        float line=exp(-pow((abs(across)-.16)/(.045+wide),2.))*min(1.,.09/(.045+wide)+.2);
        return mix(vec3(1.,.3,.32),vec3(.86,.9,1.),step(0.,way))*car*line*1.9;
      }
      void main(){
        vec2 p=at.xz/${BLOCK.toFixed(1)}+.5;
        vec2 q=(fract(p)-.5)*${BLOCK.toFixed(1)};
        // The middle of a street is the edge of a block.
        vec2 off=(.5-abs(fract(p)-.5))*${BLOCK.toFixed(1)}*sign(q);
        float major=max(step(.72,hash(vec2(floor(p.x+.5),3.)))*exp(-abs(off.x)*1.4),step(.72,hash(vec2(floor(p.y+.5),9.)))*exp(-abs(off.y)*1.4));
        vec3 color=vec3(.03,.025,.07);
        color+=vec3(1.,.52,.3)*.36*(exp(-abs(off.x)*2.4)+exp(-abs(off.y)*2.4));
        color+=vec3(.5,.36,1.)*major*.6;
        color+=lane(off.x,at.z,floor(p.x+.5))+lane(off.y,at.x,floor(p.y+.5)+40.);
        gl_FragColor=vec4(distant(color,at-cameraPosition),1.);
      }`,
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), material);
  mesh.position.set(0, GROUND, -160);
  mesh.frustumCulled = false;
  // Drawn after the buildings, which hide most of it.
  mesh.renderOrder = 8;
  return mesh;
}

// Noise which repeats without a seam. Every cloud is cut from this one tile:
// round billows inside a smooth, uneven shape, with finer ones beside it.
function* tile() {
  const size = 256,
    data = new Uint8Array(size * size * 4),
    rand = rng(88),
    turn = Float32Array.from({ length: 4096 }, () => rand() * Math.PI * 2),
    gx = turn.map(Math.cos),
    gy = turn.map(Math.sin),
    px = turn.map(rand),
    py = turn.map(rand);
  const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const wave = (x, y, period, seed) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j,
      a = ease(u);
    const at = (m, n) => {
      const k = (((i + m) % period) + ((j + n) % period) * period + seed) & 4095;
      return gx[k] * (u - m) + gy[k] * (v - n);
    };
    const low = at(0, 0) * (1 - a) + at(1, 0) * a,
      high = at(0, 1) * (1 - a) + at(1, 1) * a;
    return low + (high - low) * ease(v);
  };
  // One minus the distance to the closest of many scattered points.
  const billow = (x, y, period, seed) => {
    const i = Math.floor(x),
      j = Math.floor(y);
    let best = 1;
    for (let n = -1; n <= 1; n++)
      for (let m = -1; m <= 1; m++) {
        const k = (((i + m + period) % period) + ((j + n + period) % period) * period + seed) & 4095,
          dx = i + m + px[k] - x,
          dy = j + n + py[k] - y;
        best = Math.min(best, dx * dx + dy * dy);
      }
    return 1 - Math.sqrt(best);
  };
  for (let j = 0; j < size; j++) {
    const y = j / size;
    for (let i = 0; i < size; i++) {
      const x = i / size;
      let shape = 0.5,
        weight = 0.62;
      for (let period = 4; period <= 64; period *= 2) {
        shape += weight * wave(x * period, y * period, period, period * 31);
        weight *= 0.5;
      }
      const round =
          0.62 * billow(x * 6, y * 6, 6, 7) +
          0.26 * billow(x * 13, y * 13, 13, 501) +
          0.12 * billow(x * 27, y * 27, 27, 1203),
        fine =
          0.6 * billow(x * 15, y * 15, 15, 2100) +
          0.27 * billow(x * 31, y * 31, 31, 90) +
          0.13 * billow(x * 63, y * 63, 63, 777);
      const k = (i + j * size) * 4;
      data[k] = 255 * Math.min(1, Math.max(0, (round + shape * (1 - round) - 0.42) / 0.52));
      data[k + 1] = 255 * Math.min(1, Math.max(0, (fine - 0.25) / 0.65));
    }
    if (j % 6 === 5) yield;
  }
  yield;
  // How much the shape rises towards the light, so a cloud needs no second look.
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const lit = ((i + 4) & 255) + ((j + 8) & 255) * size,
        k = (i + j * size) * 4;
      data[k + 2] = Math.min(255, Math.max(0, 128 + 1.5 * (data[k] - data[lit * 4])));
    }
  const map = new T.DataTexture(data, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

const LIGHT = `
  uniform float dawn;
  // City light from below, moonlight from above, then the first sun.
  vec3 paint(float light,float high){
    vec3 under=mix(vec3(.3,.17,.52),vec3(.075,.055,.19),light);
    vec3 over=mix(vec3(.05,.065,.18),vec3(.5,.6,.96),light*light);
    vec3 c=mix(under,over,high);
    return c+dawn*vec3(1.,.55,.42)*light*light*light*.42;
  }`;

function clouds(map, shared) {
  const rand = rng(612),
    at = [],
    look = [];
  // Distant clouds come first, so closer ones are drawn over them.
  for (let row = 0; row < 10; row++)
    for (let i = 0; i < 12; i++) {
      const z = -104 + row * 11.5 + rand() * 5.5,
        x = (i - 5.5 + (rand() - 0.5) * 0.9) * (10.6 - row * 0.3),
        low = rand();
      at.push(x, 13 + 14 * low, z);
      look.push(11 + rand() * 12, 0.46 + 0.2 * rand(), rand(), 0.55 + 0.45 * rand());
    }
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute(
    'position',
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(at), 3));
  geometry.setAttribute('look', new T.InstancedBufferAttribute(new Float32Array(look), 4));
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { map: { value: map }, ...shared },
      vertexShader: `
        attribute vec3 at;attribute vec4 look;
        uniform float bend,amount,time;
        varying vec2 p;varying vec2 seed;varying float fade,high;
        void main(){
          vec3 c=at;
          c.x+=sin(time*.05+look.z*40.)*.8;
          float away=distance(c.xz,cameraPosition.xz);
          // The layer follows the curve of the planet once it is seen from above.
          c.y-=away*away*bend;
          vec4 view=viewMatrix*vec4(c,1.);
          float far=-view.z;
          fade=amount*look.w*smoothstep(4.,14.,far)*(1.-smoothstep(70.,104.,away));
          view.xy+=position.xy*vec2(1.,look.y)*look.x;
          p=position.xy;seed=look.zw*vec2(7.,5.);
          high=smoothstep(13.,25.,at.y+position.y*4.);
          gl_Position=fade>.015?projectionMatrix*view:vec4(2.,2.,2.,1.);
        }`,
      fragmentShader: `
        uniform sampler2D map;
        varying vec2 p;varying vec2 seed;varying float fade,high;
        ${LIGHT}
        void main(){
          float edge=dot(p,p);
          if(edge>1.)discard;
          vec4 t=texture2D(map,p*.2+seed);
          float body=t.r*.8-.1-.8*edge;
          // Most of a sprite is empty. Leave before the second, finer layer.
          if(body<-.18)discard;
          float a=smoothstep(.02,.5,body+texture2D(map,p*.41+seed.yx).g*.2);
          if(a<.01)discard;
          float light=clamp(.46+(t.b-.5)*1.15+.16*p.x+.62*p.y,0.,1.);
          gl_FragColor=vec4(paint(light,high),a*fade);
        }`,
    })
  );
  mesh.frustumCulled = false;
  return mesh;
}

// The inside of a cloud. It closes over the frame from its densest parts.
function veil(map, shared) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        map: { value: map },
        close: { value: 0 },
        rush: { value: 0 },
        aspect: { value: 1 },
        high: { value: 0 },
        ...shared,
      },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `
        uniform sampler2D map;uniform float close,rush,aspect,high;varying vec2 v;
        ${LIGHT}
        void main(){
          vec2 p=(v-.5)*vec2(aspect,1.);
          // A slow layer bends the two in front of it. Close mist moves fastest.
          float far=texture2D(map,p*.16+vec2(.3,rush*.5)).r;
          vec2 q=p+(far-.5)*.16;
          float a=texture2D(map,q*.27+vec2(.1,rush)).r,b=texture2D(map,q*.34+vec2(.6,rush*1.9)).g;
          float n=a*.55+far*.27+b*.18;
          float alpha=smoothstep(.95-close*1.05,1.25-close*1.05,n+.16);
          float light=clamp(n*1.15+p.y*.45-.2,0.,1.);
          // Its thickest parts catch the moon first.
          vec3 c=paint(light,smoothstep(0.,.45,high*1.45-1.+light));
          float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
          gl_FragColor=vec4(c+(grain-.5)*.012,max(alpha,smoothstep(.8,1.,close)));
        }`,
    })
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

export function* ascent() {
  const map = yield* tile();
  const city = new T.Group(),
    // Clouds overhead hold the light of the city.
    dome = backdrop(
      { rise: { value: new T.Vector3() }, lens: { value: new T.Vector2() } },
      `varying vec2 spot;uniform vec3 rise;uniform vec2 lens;
      ${AIR}
      void main(){
        vec3 ray=normalize(vec3((spot*2.-1.)*lens,-1.));
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        gl_FragColor=vec4(air(vec3(0.,dot(ray,rise),0.))+(grain-.5)*.012,1.);
      }`
    ),
    roads = streets();
  yield;
  city.add(dome, yield* outskirts(), roads);
  yield;
  const shared = {
    time: { value: 0 },
    amount: { value: 0 },
    bend: { value: 0 },
    dawn: { value: 0 },
  };
  const sky = new T.Scene(),
    puffs = clouds(map, shared),
    fill = veil(map, shared);
  sky.add(puffs, fill);
  const camera = new T.PerspectiveCamera(50, 1, 0.3, 520);
  camera.rotation.order = 'YXZ';
  return {
    city,
    sky,
    camera,
    // Everything the clouds need at this position. Call it before drawing the city.
    aim(s, aspect, time, x, y) {
      const path = climbCamera(s, aspect, x, y),
        above = s >= ORBIT;
      camera.position.set(path.x, path.y, path.z);
      camera.rotation.set(path.pitch, path.yaw, path.roll);
      camera.fov = path.fov;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const m = camera.matrixWorld.elements,
        tall = Math.tan((path.fov * Math.PI) / 360);
      dome.material.uniforms.rise.value.set(m[1], m[5], m[9]);
      dome.material.uniforms.lens.value.set(tall * aspect, tall);
      roads.material.uniforms.time.value = time;
      shared.time.value = time;
      const hidden = cover(s);
      shared.amount.value =
        range(path.y, -4, 7) * (1 - range(s, CLEAR - 0.4, CLEAR)) * (1 - range(hidden, 0.12, 0.6));
      shared.bend.value = above ? 0.0052 : 0;
      shared.dawn.value = above ? range(s, ORBIT, ORBIT + 0.3) : 0;
      const inside = fill.material.uniforms;
      inside.close.value = hidden;
      inside.rush.value = path.y * 0.024;
      inside.aspect.value = aspect;
      inside.high.value = range(s, ORBIT - 0.2, ORBIT + 0.12);
      puffs.visible = shared.amount.value > 0;
      fill.visible = hidden > 0;
    },
  };
}
