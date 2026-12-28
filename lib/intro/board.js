import * as T from 'three';
import { rng } from './random.js';
import { backdrop } from './space.js';
import { AREAS, RING } from './timeline.js';

// The technology core lies between two circuit boards.
export const FLOOR = -3;
export const CEILING = 10;
const SIZE = 1024; // Pixels along one tile
const TILE = 16; // World units along one tile
const LANE = 9; // Pixels between two traces of a bus
const LONGEST = 1500;

// Routes of a circuit board on a tile which repeats in both directions.
// Red holds copper, green how far along its trace a point lies, blue pads and
// print, and alpha tells the traces apart.
function* circuit() {
  const rand = rng(4051),
    data = new Uint8Array(SIZE * SIZE * 4),
    near = new Uint8Array(SIZE * SIZE).fill(255),
    cells = SIZE / 4,
    taken = new Uint8Array(cells * cells);
  const wrap = (v) => ((v % SIZE) + SIZE) % SIZE;
  const cell = (x, y) => (wrap(y) >> 2) * cells + (wrap(x) >> 2);
  const spot = (x, y) => wrap(y) * SIZE + wrap(x);
  const light = (x, y, channel, amount) => {
    const i = spot(x, y) * 4 + channel;
    data[i] = Math.max(data[i], 255 * Math.min(1, amount));
  };
  const rect = (x, y, w, h, amount) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) light(x + i, y + j, 2, amount);
  };
  const ring = (x, y, radius, hole) => {
    const reach = radius + 1;
    for (let j = -reach; j <= reach; j++)
      for (let i = -reach; i <= reach; i++) {
        const d = Math.hypot(i, j);
        light(Math.round(x) + i, Math.round(y) + j, 2, Math.min(radius + 0.5 - d, d - hole + 0.5));
      }
  };

  // Footprints of parts come first, and the traces find their way around them.
  for (let k = 0; k < 15; k++) {
    const w = 40 + 8 * Math.floor(rand() * 11),
      h = 40 + 8 * Math.floor(rand() * 9),
      x = Math.floor(rand() * SIZE),
      y = Math.floor(rand() * SIZE);
    let free = true;
    for (let j = -16; j < h + 16 && free; j += 4)
      for (let i = -16; i < w + 16; i += 4) if (taken[cell(x + i, y + j)]) free = false;
    if (!free) continue;
    for (let j = -12; j < h + 12; j += 4) for (let i = -12; i < w + 12; i += 4) taken[cell(x + i, y + j)] = 1;
    rect(x, y, w, 2, 0.4);
    rect(x, y + h - 2, w, 2, 0.4);
    rect(x, y, 2, h, 0.4);
    rect(x + w - 2, y, 2, h, 0.4);
    if (k % 3 === 0) {
      for (let j = 12; j < h - 8; j += 10)
        for (let i = 12; i < w - 8; i += 10) rect(x + i, y + j, 4, 4, 0.75);
    } else {
      for (let i = 9; i < w - 9; i += 8) for (const at of [-9, h + 2]) rect(x + i, y + at, 4, 7, 0.8);
      for (let j = 9; j < h - 9; j += 8) for (const at of [-9, w + 2]) rect(x + at, y + j, 7, 4, 0.8);
      rect(x + 7, y + 7, 5, 5, 0.6);
    }
  }
  yield;

  function trace(points, tag) {
    let along = 0;
    for (let k = 0; k < points.length - 1; k++) {
      const [ax, ay] = points[k],
        [bx, by] = points[k + 1],
        length = Math.hypot(bx - ax, by - ay);
      if (length < 0.01) continue;
      const ux = (bx - ax) / length,
        uy = (by - ay) / length;
      for (let y = Math.floor(Math.min(ay, by)) - 5; y <= Math.max(ay, by) + 5; y++)
        for (let x = Math.floor(Math.min(ax, bx)) - 5; x <= Math.max(ax, bx) + 5; x++) {
          const run = Math.min(length, Math.max(0, (x - ax) * ux + (y - ay) * uy)),
            away = Math.hypot(x - ax - ux * run, y - ay - uy * run);
          if (away > 5) continue;
          const i = spot(x, y);
          if (away * 40 < near[i]) {
            near[i] = away * 40;
            data[i * 4 + 1] = (255 * (along + run)) / LONGEST;
            data[i * 4 + 3] = tag;
          }
          if (away < 2.4) light(x, y, 0, 2.2 - away);
        }
      along += length;
    }
  }

  const turn = Math.SQRT1_2;
  for (let k = 0; k < 330; k++) {
    if (k % 6 === 5) yield;
    const lanes = 1 + Math.floor(rand() * rand() * 9);
    let heading = Math.floor(rand() * 4) * 2,
      x = rand() * SIZE,
      y = rand() * SIZE,
      total = 0;
    const line = [[x, y]];
    while (total < LONGEST * 0.7) {
      const straight = heading % 2 === 0,
        length = straight ? 60 + rand() * 260 : 26 + rand() * 52,
        a = (heading * Math.PI) / 4;
      x += Math.cos(a) * length;
      y += Math.sin(a) * length;
      total += length;
      line.push([x, y]);
      if (rand() < 0.14 && total > 160) break;
      heading += rand() < 0.5 ? 1 : 7;
    }
    // Lanes run beside the first one, with mitred corners.
    const directions = line.slice(1).map(([bx, by], i) => {
      const [ax, ay] = line[i],
        l = Math.hypot(bx - ax, by - ay);
      return [(bx - ax) / l, (by - ay) / l];
    });
    for (let lane = 0; lane < lanes; lane++) {
      const offset = (lane - (lanes - 1) / 2) * LANE;
      const points = line.map(([px, py], i) => {
        const [ax, ay] = directions[Math.max(0, i - 1)],
          [bx, by] = directions[Math.min(directions.length - 1, i)],
          scale = offset / (1 + ax * bx + ay * by);
        return [px - (ay + by) * scale, py + (ax + bx) * scale];
      });
      // Stop in front of the first thing in the way.
      let length = 0,
        limit = Infinity;
      const cut = [points[0]];
      for (let i = 0; i < points.length - 1 && limit === Infinity; i++) {
        const [ax, ay] = points[i],
          [bx, by] = points[i + 1],
          l = Math.hypot(bx - ax, by - ay);
        for (let d = 0; d <= l; d += 3)
          if (taken[cell(ax + ((bx - ax) * d) / l, ay + ((by - ay) * d) / l)] === 1) {
            limit = length + d - 10;
            break;
          }
        if (limit === Infinity) cut.push(points[i + 1]);
        else if (limit > length)
          cut.push([ax + ((bx - ax) * (limit - length)) / l, ay + ((by - ay) * (limit - length)) / l]);
        length += l;
      }
      if (Math.min(limit, length) < 46) continue;
      trace(cut, Math.floor(rand() * 256));
      for (const [px, py] of [cut[0], cut[cut.length - 1]]) ring(px, py, 5, 2);
      line.used = line.used || [];
      line.used.push(cut);
    }
    // A bus only blocks the ones which come after it.
    for (const cut of line.used || [])
      for (let i = 0; i < cut.length - 1; i++) {
        const [ax, ay] = cut[i],
          [bx, by] = cut[i + 1],
          l = Math.hypot(bx - ax, by - ay);
        for (let d = -6; d <= l + 6; d += 3)
          for (const side of [-6, 0, 6])
            taken[
              cell(ax + ((bx - ax) * d - (by - ay) * side) / l, ay + ((by - ay) * d + (bx - ax) * side) / l)
            ] = 1;
      }
  }
  yield;
  const texture = new T.DataTexture(data, SIZE, SIZE);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// Both boards and the haze between them, for every pixel nothing else covers.
// Pulses run along the traces in the shader, so thousands of them cost no
// more than one.
export function* board(shared, air) {
  const map = yield* circuit();
  return backdrop(
    {
      ...shared,
      map: { value: map },
      // Turns a position on the screen into a direction in the world.
      lens: { value: new T.Matrix3() },
    },
    `uniform sampler2D map;
    uniform mat3 lens;
    uniform float clock,energy,wave;
    uniform vec4 stage;
    uniform vec3 stageColor;
    varying vec2 spot;
    ${air}
    void main(){
      vec3 ray=normalize(lens*vec3(spot*2.-1.,1.));
      float below=step(ray.y,0.);
      float away=min((mix(${CEILING.toFixed(1)},${FLOOR.toFixed(1)},below)-cameraPosition.y)/ray.y,900.);
      vec3 p=cameraPosition+ray*away;
      vec4 k=texture2D(map,(below>.5?p.xz:p.zx+5.3)/${TILE.toFixed(1)});
      float middle=length(p.xz);
      // Light of the processor on the boards.
      float pool=exp(-middle*middle*.0065);
      float power=.3+.7*energy;
      vec3 color=vec3(.032,.148,.098)+vec3(.084,.115,.034)*pool*power;
      float copper=k.r;
      vec3 metal=mix(vec3(.18,.31,.14),vec3(.55,.4,.14),pool*power);
      // Pulses fade into an even glow where they are smaller than a pixel.
      float run=fract(k.g*7.-clock*(.16+.3*k.a)+k.a*17.);
      float sharp=1.-smoothstep(16.,40.,away);
      float busy=step(.5-.32*energy,fract(k.a*7.31));
      float pulse=busy*mix(.12,pow(run,9.)*1.25,sharp);
      vec3 beam=mix(vec3(1.,.61,.21),vec3(.62,.98,.43),step(.52,fract(k.a*3.7)));
      color=mix(color,metal,copper*.9);
      color+=beam*copper*pulse*(.34+.51*energy);
      color+=vec3(.43,.43,.28)*k.b*(.6+.6*pool);
      // The closing pulse sweeps outwards as a ring.
      float ring=exp(-abs(middle-wave*62.)*.62)*step(.001,wave)*(1.-wave*.75);
      color+=(vec3(.32,.22,.07)+beam*copper*1.6)*ring;
      // A polished board mirrors the shaft of light and the lit station.
      vec3 r=vec3(ray.x,-ray.y,ray.z);
      float along=max(0.,-dot(p.xz,r.xz)/dot(r.xz,r.xz));
      vec3 q=p+r*along;
      float shaft=dot(q.xz,q.xz);
      color+=vec3(.62,.38,.11)*(exp(-shaft*.16)*.4+exp(-shaft*2.4)*.45)*power*below*exp(-abs(q.y-1.)*.12);
      vec2 s=p.xz-stage.xy;
      along=max(0.,-dot(s,r.xz)/dot(r.xz,r.xz));
      vec2 m=s+r.xz*along;
      color+=stageColor*stage.z*below*(exp(-dot(m,m)*.5)*.26+exp(-dot(s,s)*.22)*.24);
      // Occlusion beneath the socket and the six card headers.
      float socket=max(abs(p.x),abs(p.z));
      float stepAngle=6.2831853/${AREAS.toFixed(1)};
      float sector=mod(atan(p.x,p.z),stepAngle)-stepAngle*.5;
      float slot=length(vec2(sin(sector),cos(sector))*middle-vec2(0.,${RING.toFixed(1)}));
      color*=.32+.68*smoothstep(3.6,5.45,socket)*smoothstep(.9,2.55,slot);
      color*=mix(.36,1.,below);
      gl_FragColor=vec4(air(color,away,ray),1.);
    }`
  );
}
