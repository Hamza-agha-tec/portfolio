import * as T from 'three';
import { rng } from '../city/util.js';
import { cities, coasts, lakes } from './atlas.js';

// Maps of the Earth, painted once from coastlines and city positions, then
// finished on the GPU with relief, vegetation and weather.
//
// The whole globe has one map. A second one covers Morocco and its neighbors in
// more detail, because the camera comes to rest there. Its edges, in degrees:
export const NEAR = { west: -26, south: 14, width: 52, height: 38 };

// Mountain ranges, as a width in degrees and the points of a ridge.
const RANGES = [
  [1.5, -9.4, 30.3, -7.6, 31.2, -5, 32.4, -3.5, 33.6],
  [0.8, -5.4, 35, -4, 34.9],
  [1.2, -1, 34, 3, 35.6, 8, 36.2],
  [0.9, -1.4, 43, 2.2, 42.5],
  [0.9, -4, 37, -2.4, 37.3],
  [1.6, 6.4, 44.4, 7.6, 46, 11, 46.8, 15, 47.2],
  [1.1, 9, 44.4, 13.4, 42.4, 16, 40],
  [1.4, 15, 45, 20, 42, 22, 39.5],
  [1.3, 19, 49.3, 24.5, 47.6, 25.5, 45.4],
  [1.6, 38, 44, 43, 43, 48, 41],
  [2.6, 30, 37.5, 38, 38.6, 44, 38],
  [2.6, 45, 36, 50, 32, 56, 28.5],
  [2.4, 7, 61, 12, 64, 19, 68.5],
  [2, 60, 54, 59, 60, 65, 67],
  [3.6, 67, 34.5, 72, 36.5, 78, 33.6, 85, 29.4, 95, 29.5, 99, 27],
  [6, 80, 34, 90, 33.5, 98, 33],
  [2.8, 70, 40, 78, 42, 87, 43.5],
  [3, 86, 49, 95, 50, 104, 51.5, 115, 55],
  [4, 125, 64, 136, 66, 147, 65, 160, 66],
  [2, 138, 36.4, 140.5, 39],
  [3.8, 35.4, 5, 38.4, 9, 39, 13],
  [2.6, 29.4, -3, 34, -9, 36, -2],
  [1.8, 28, -30, 30.6, -26],
  [4.6, -152, 62.6, -140, 61, -130, 57, -122, 51, -114, 46, -110, 41, -106, 36],
  [2.6, -121, 45, -119, 37.5, -116, 33],
  [3, -107, 28, -103, 22, -98, 18],
  [2.2, -83, 35.6, -78, 39.5, -72, 44],
  [2.6, -74, 8, -76, 2, -79, -4, -75, -11, -70, -16.5],
  [4, -70, -16, -67, -21, -69, -29],
  [2, -70, -31, -71, -39, -73, -48],
  [2.2, 145, -17, 151, -28, 147, -37],
  [2, 137, -4, 146, -6.4],
  [1.4, 168, -45, 172, -42],
];
// Deserts and ice, as ellipses: longitude, latitude, radii and strength.
const DRY = [
  [-8, 24, 13, 9, 1],
  [8, 25, 17, 9, 1],
  [24, 24, 15, 9, 1],
  [44, 24, 13, 9, 0.95],
  [58, 30, 13, 7, 0.8],
  [71, 27, 6, 5, 0.7],
  [84, 39.5, 11, 5, 1],
  [104, 42, 13, 5, 0.85],
  [62, 44, 14, 5, 0.65],
  [46, 7, 6, 8, 0.65],
  [19, -24, 7, 8, 0.8],
  [131, -24, 17, 9, 0.9],
  [-69, -24, 4, 9, 0.9],
  [-69, -44, 5, 9, 0.6],
  [-110, 32, 10, 9, 0.8],
];
const ICE = [
  [-41, 73, 17, 12, 1],
  [-19, 65, 4, 2, 0.5],
  [20, 79, 14, 4, 0.9],
  [-80, 78, 26, 7, 0.9],
];
// Regions which are brighter or darker at night than their population suggests.
const POWER = [
  [-98, 39, 34, 15, 1.35],
  [8, 48, 22, 13, 1.25],
  [50, 26, 9, 7, 1.4],
  [137, 36, 8, 7, 1.25],
  [18, -2, 34, 17, 0.62],
  [127, 40, 3, 2, 0.25],
];

function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  // Each channel holds its own map, so shapes only ever add to one of them.
  ctx.globalCompositeOperation = 'lighter';
  return ctx;
}
function spot(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d'),
    fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 8; i++)
    fade.addColorStop(i / 8, `rgba(${color},${Math.exp(-0.075 * i * i) * (1 - i / 8)})`);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  return c;
}
function texture(ctx, wrap = T.ClampToEdgeWrapping) {
  const map = new T.CanvasTexture(ctx.canvas);
  map.colorSpace = T.NoColorSpace;
  map.wrapS = wrap;
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  return map;
}

function climate() {
  const ctx = canvas(720, 360);
  const at = (x, y) => [(x + 180) * 2, (90 - y) * 2];
  const blobs = (list, color) => {
    const soft = spot(color);
    for (const [x, y, rx, ry, strength] of list) {
      const [px, py] = at(x, y);
      ctx.globalAlpha = strength;
      for (const wrap of [-720, 0, 720]) ctx.drawImage(soft, px - rx * 3 + wrap, py - ry * 3, rx * 6, ry * 6);
    }
  };
  blobs(DRY, '255,0,0');
  blobs(ICE, '0,0,255');
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0f0';
  for (const [width, ...line] of RANGES)
    for (let k = 0; k < 5; k++) {
      ctx.globalAlpha = 0.2;
      ctx.lineWidth = width * 2 * (0.35 + k * 0.42);
      ctx.beginPath();
      for (let i = 0; i < line.length; i += 2) ctx.lineTo(...at(line[i], line[i + 1]));
      ctx.stroke();
    }
  return texture(ctx, T.RepeatWrapping);
}

// Red holds the land and green the lights. `scale` is in pixels per degree.
function* chart(width, height, west, north, scale, towns) {
  const ctx = canvas(width, height);
  const at = (x, y) => [(x - west) * scale, (north - y) * scale];
  const fill = (list) => {
    ctx.beginPath();
    for (const points of list) {
      for (let i = 0; i < points.length; i += 2)
        ctx[i ? 'lineTo' : 'moveTo'](...at(points[i], points[i + 1]));
      ctx.closePath();
    }
    ctx.fill();
  };
  ctx.fillStyle = '#f00';
  fill(coasts());
  yield;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000';
  fill(lakes());
  ctx.globalCompositeOperation = 'lighter';

  const rand = rng(977),
    // Most suburbs are smaller than a pixel on the map of the whole globe.
    busy = scale < 10 ? 0.55 : 1.15,
    soft = spot('0,255,0');
  const dot = (x, y, radius, alpha) => {
    const [px, py] = at(x, y),
      // Lights are at least a pixel wide, and dimmer when they should be smaller.
      r = Math.max(1.15, radius * scale * 2.2);
    if (px < -r || py < -r || px > width + r || py > height + r) return;
    drawn++;
    ctx.globalAlpha = Math.min(1, alpha * Math.min(1, ((radius * scale * 2.2) / r) ** 1.2));
    ctx.drawImage(soft, px - r, py - r, 2 * r, 2 * r);
  };
  ctx.strokeStyle = '#0f0';
  let drawn = 0;
  for (let i = 0; i < towns.length; i++) {
    const { x, y, size, power, roads } = towns[i],
      narrow = 1 / Math.max(0.3, Math.cos((y * Math.PI) / 180));
    // A bright center, a glow around it and suburbs which thin out.
    dot(x, y, 0.05 + 0.3 * size ** 2.4, (0.35 + 0.9 * size) * power);
    dot(x, y, 0.16 + 0.95 * size ** 2, 0.42 * size * power);
    const count = Math.round((6 + 50 * size ** 1.5) * Math.min(1.3, power) * busy);
    for (let k = 0; k < count; k++) {
      const far =
          (0.13 + 1.45 * size ** 1.3) * Math.sqrt(-Math.log(1 - rand() * 0.97)) * (0.4 + 0.8 * rand()),
        angle = rand() * 6.2832;
      dot(
        x + Math.cos(angle) * far * narrow,
        y + Math.sin(angle) * far,
        0.025 + 0.06 * rand() ** 3,
        (0.2 + 0.6 * rand()) * power * Math.exp(-far * 0.5)
      );
    }
    // Roads to the closest towns, with small places along them.
    for (const other of roads) {
      const { x: u, y: v } = other,
        reach = Math.hypot(u - x, v - y),
        bend = (rand() - 0.5) * 0.3,
        steps = Math.max(2, Math.ceil(reach / 0.16)),
        faint = (scale < 10 ? 0.05 : 0.13) * power * Math.exp(-reach * 0.75);
      ctx.globalAlpha = faint;
      ctx.lineWidth = Math.max(0.55, scale * 0.028);
      ctx.beginPath();
      ctx.moveTo(...at(x, y));
      for (let k = 1; k <= steps; k++) {
        const t = k / steps,
          side = bend * Math.sin(t * Math.PI) + 0.012 * Math.sin(k * 2.3 + x);
        const px = x + (u - x) * t - (v - y) * side,
          py = y + (v - y) * t + (u - x) * side;
        ctx.lineTo(...at(px, py));
        if (rand() < 0.34)
          dot(px + rand() * 0.1, py + rand() * 0.1, 0.02 + 0.03 * rand(), (0.5 + 2 * rand()) * faint);
        ctx.globalAlpha = faint;
      }
      ctx.stroke();
    }
    if (drawn > 420) {
      drawn = 0;
      yield;
    }
  }
  return texture(ctx, T.ClampToEdgeWrapping);
}

function* settle() {
  const towns = cities().map(([x, y, size]) => {
    let power = 1;
    for (const [u, v, rx, ry, strength] of POWER)
      power *= 1 + (strength - 1) * Math.exp(-(((x - u) / rx) ** 2) - ((y - v) / ry) ** 2);
    return { x, y, size, power, roads: [] };
  });
  // Every town is joined to the nearest larger ones.
  for (let i = 1; i < towns.length; i++) {
    const { x, y, roads } = towns[i],
      narrow = Math.cos((y * Math.PI) / 180);
    let first = 25,
      second = 12;
    for (let j = 0; j < i; j++) {
      const d = ((towns[j].x - x) * narrow) ** 2 + (towns[j].y - y) ** 2;
      if (d < first) {
        second = first;
        roads[1] = roads[0];
        first = d;
        roads[0] = towns[j];
      } else if (d < second) {
        second = d;
        roads[1] = towns[j];
      }
    }
    towns[i].roads = roads.filter(Boolean);
    if (i % 180 === 179) yield;
  }
  return towns;
}

const NOISE = `
  float hash(vec3 p){
    p=fract(p*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yxz+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float noise(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*f*(f*(f*6.-15.)+10.);
    return mix(
      mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
  }
  // Each octave is turned, so the grid of the noise never lines up.
  const mat3 TURN=mat3(0.,1.62,1.218,-1.62,.731,-.974,-1.218,-.974,1.299);
  float fbm(vec3 p,int octaves){
    float total=0.,size=.5;
    for(int i=0;i<octaves;i++){total+=size*noise(p);p=TURN*p+vec3(19.1,7.7,31.3);size*=.5;}
    return total;
  }
  vec3 ball(vec2 degrees){
    vec2 a=radians(degrees);
    return vec3(cos(a.y)*sin(a.x),sin(a.y),cos(a.y)*cos(a.x));
  }`;

// The color of the ground in sunlight, with the lights of its cities in alpha.
const GROUND = `
  uniform sampler2D chart,climate;
  uniform vec4 window;
  uniform vec2 texel;
  uniform int fine;
  varying vec2 spot;
  ${NOISE}
  float ridge(vec3 p){
    float total=0.,size=.5;
    for(int i=0;i<fine;i++){float n=1.-abs(2.*noise(p)-1.);total+=size*n*n;p=TURN*p+vec3(11.3,5.1,23.7);size*=.52;}
    return total;
  }
  void main(){
    vec2 place=window.xy+spot*window.zw;
    vec3 p=ball(place);
    float wander=fbm(p*9.,5)-.5;
    vec2 at=place+vec2(wander,fbm(p*9.+40.,5)-.5)*9.;
    vec3 weather=texture2D(climate,vec2(at.x/360.+.5,at.y/180.+.5)).rgb;
    float range=texture2D(climate,vec2((place.x+wander*2.)/360.+.5,(place.y+wander*2.)/180.+.5)).g;
    vec2 here=texture2D(chart,spot).rg;
    float shore=smoothstep(.3,.7,here.r);
    float broad=(texture2D(chart,spot+texel*3.).r+texture2D(chart,spot-texel*3.).r
      +texture2D(chart,spot+texel*vec2(3.,-3.)).r+texture2D(chart,spot+texel*vec2(-3.,3.)).r)*.25;
    float north=abs(place.y);

    // Relief, lit from the north west.
    float tall=.16+.84*range;
    vec3 r=TURN*p*13.;
    float h=ridge(r),hx=ridge(TURN*ball(place+vec2(-.16,.16)*(fine>5?.5:1.))*13.);
    float slope=clamp((h-hx)*(1.6+7.*range),-1.,1.);

    float dry=clamp(weather.r*1.15+wander*.35,0.,1.);
    float grain=fbm(p*60.,5);
    vec3 forest=mix(vec3(.055,.105,.045),vec3(.115,.15,.07),smoothstep(12.,42.,north));
    forest=mix(forest,vec3(.13,.13,.095),smoothstep(50.,68.,north));
    vec3 sand=mix(vec3(.5,.37,.22),vec3(.4,.26,.15),smoothstep(.35,.65,fbm(p*14.+9.,4)));
    vec3 steppe=vec3(.27,.23,.125);
    vec3 ground=mix(forest,steppe,smoothstep(.12,.45,dry));
    ground=mix(ground,sand,smoothstep(.45,.85,dry));
    ground*=.72+.56*grain;
    ground=mix(ground,vec3(.24,.21,.18),range*.55*smoothstep(.3,.6,h));
    ground*=1.+.8*slope*tall;
    float snow=smoothstep(.55,.95,weather.b+wander*.3);
    snow=max(snow,smoothstep(67.,75.,north+wander*12.));
    snow=max(snow,.5*smoothstep(.45,.9,range)*smoothstep(.36,.82,h)*smoothstep(26.,50.,north+range*10.));
    ground=mix(ground,vec3(.74,.8,.88)*(1.+.35*slope),snow);

    vec3 water=mix(vec3(.007,.026,.07),vec3(.012,.05,.105),smoothstep(0.,.8,broad));
    water=mix(water,vec3(.6,.7,.8),smoothstep(77.,83.,place.y+wander*14.));
    water=mix(water,vec3(.6,.7,.8),smoothstep(-64.,-70.,place.y+wander*12.));

    // Streets and dark blocks break up the largest cities.
    float light=here.g*shore*(.72+.56*noise(p*(fine>5?900.:420.)));
    gl_FragColor=vec4(sqrt(mix(water,ground,shore)),light);
  }`;

// Weather: bands of cloud around the globe, wound up by a few cyclones.
const STORMS = 9;
const WEATHER = `
  uniform vec4 storms[${STORMS}];
  uniform vec3 clear;
  varying vec2 spot;
  ${NOISE}
  void main(){
    vec2 place=vec2(spot.x*360.-180.,spot.y*180.-90.);
    vec3 p=ball(place),q=p;
    float eye=0.;
    for(int i=0;i<${STORMS};i++){
      vec3 c=storms[i].xyz;
      float d=distance(p,c),r=abs(storms[i].w);
      float wind=exp(-d*d/(r*r));
      float a=wind*3.1*sign(storms[i].w)*(1.-.4*d/r);
      q=q*cos(a)+cross(c,q)*sin(a)+c*dot(c,q)*(1.-cos(a));
      eye=max(eye,wind*wind);
    }
    float y=place.y;
    // Clouds are drawn out along the wind.
    vec3 s=q*vec3(1.,1.75,1.);
    vec3 bend=vec3(fbm(s*2.6,4),fbm(s*2.6+17.,4),fbm(s*2.6+31.,4))-.47;
    float body=fbm(s*4.2+bend*2.9,7);
    float wisps=fbm(s*12.+bend*7.,6);
    float puffs=fbm(q*44.+bend*5.,5);
    float belt=.66*exp(-pow((y-5.)/9.,2.))+.95*exp(-pow((abs(y)-52.)/15.,2.))+.55*smoothstep(58.,72.,abs(y));
    belt-=.42*exp(-pow((abs(y)-24.)/9.,2.));
    float cover=body+.12*(wisps-.45)+.17*belt+.07*eye;
    float cloud=smoothstep(.52,.79,cover);
    cloud=max(cloud,.5*smoothstep(.5,.66,wisps)*smoothstep(.4,.6,cover));
    cloud*=.62+.75*puffs;
    cloud=max(cloud,.62*smoothstep(.56,.72,puffs)*smoothstep(.41,.55,cover));
    // Keep the sky open where the camera comes to rest.
    float d=distance(p,clear);
    cloud*=1.-.93*exp(-pow(d/.13,3.));
    gl_FragColor=vec4(vec3(clamp(cloud,0.,1.)),1.);
  }`;

export const direction = (longitude, latitude) => {
  const a = (longitude * Math.PI) / 180,
    b = (latitude * Math.PI) / 180;
  return new T.Vector3(Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a));
};

// Paint every map. Each step is short enough to fit between two frames.
export function* charts(renderer, clear, compiled, finished) {
  const rand = rng(41),
    storms = Array.from({ length: STORMS }, (_, i) => {
      const south = i % 2,
        at = direction(i * 97 + rand() * 30, (south ? -1 : 1) * (36 + rand() * 22));
      return new T.Vector4(at.x, at.y, at.z, (south ? -1 : 1) * (0.1 + rand() * 0.13));
    });
  const pass = (width, height, format, fragmentShader, uniforms) => {
    const target = new T.WebGLRenderTarget(width, height, {
      format,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      anisotropy: 4,
    });
    const quad = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms,
        vertexShader: 'varying vec2 spot;void main(){spot=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader,
      })
    );
    quad.frustumCulled = false;
    return { target, scene: new T.Scene().add(quad), quad };
  };
  const ground = (width, height, window, fine) =>
    pass(width, height, T.RGBAFormat, GROUND, {
      chart: { value: null },
      climate: { value: null },
      window: { value: new T.Vector4(...window) },
      texel: { value: new T.Vector2(1 / width, 1 / height) },
      fine: { value: fine },
    });
  const passes = [
    ground(2048, 1024, [-180, -90, 360, 180], 5),
    ground(1280, 936, [NEAR.west, NEAR.south, NEAR.width, NEAR.height], 7),
    pass(2048, 1024, T.RedFormat, WEATHER, {
      storms: { value: storms },
      clear: { value: clear },
    }),
  ];
  passes[0].target.texture.wrapS = passes[2].target.texture.wrapS = T.RepeatWrapping;
  // The shaders are prepared in the background while the maps are painted.
  const view = new T.Camera(),
    waits = passes.map(({ target, scene }) => {
      // The target must be in use, because its color space identifies the program.
      renderer.setRenderTarget(target);
      const wait = compiled(scene, view);
      renderer.setRenderTarget(null);
      return wait;
    });
  yield;

  const towns = yield* settle();
  yield;
  const world = yield* chart(2048, 1024, -180, 90, 2048 / 360, towns);
  yield;
  const near = yield* chart(1280, 936, NEAR.west, NEAR.south + NEAR.height, 1280 / NEAR.width, towns);
  yield;
  const zones = climate(),
    drawn = [world, near, zones];
  for (const map of drawn) {
    renderer.initTexture(map);
    yield finished();
  }
  passes.slice(0, 2).forEach(({ quad }, i) => {
    quad.material.uniforms.chart.value = drawn[i];
    quad.material.uniforms.climate.value = zones;
  });
  for (const [k, { target, scene, quad }] of passes.entries()) {
    yield waits[k];
    // Finish each map in bands. The last band also builds the smaller copies.
    // Bands are easy to ask for and slow to paint, so each one waits for the last.
    const bands = 8,
      tall = Math.ceil(target.height / bands);
    for (let i = 0; i < bands; i++) {
      target.scissorTest = true;
      target.scissor.set(0, i * tall, target.width, tall);
      target.texture.generateMipmaps = i === bands - 1;
      renderer.setRenderTarget(target);
      renderer.render(scene, view);
      renderer.setRenderTarget(null);
      yield finished();
    }
    quad.geometry.dispose();
    quad.material.dispose();
  }
  for (const map of drawn) map.dispose();
  return { world: passes[0].target, near: passes[1].target, clouds: passes[2].target };
}
