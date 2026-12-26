import * as T from 'three';
import { mesh, boxGeo, collider, plane, rng } from './util.js';
import { block, column, batch, paint } from './geometry.js';
import { graphite, steel, enamel, strip, ice, slab, oak, accent } from './architecture.js';
import { landscaping, lamp, bench, neighborhood } from './streets.js';
import { STREETS, PLAN, rect } from './plan.js';
import { character, shadow } from './character.js';

function car(color) {
  const car = new T.Group();
  const paintwork = paint(color),
    glass = paint(0x183847),
    rubber = paint(0x222435),
    rim = paint(0xd6dfdd);
  car.add(mesh(boxGeo(1.74, 0.66, 3.98, 0.21), paintwork, 0, 0.67, 0));
  car.add(mesh(boxGeo(1.53, 0.67, 2.29, 0.26), glass, 0, 1.116, -0.16));
  car.add(mesh(boxGeo(1.44, 0.111, 1.84, 0.055), paintwork, 0, 1.443, -0.16));
  for (const s of [-1, 1]) {
    block(car, paintwork, s * 0.759, 1.16, -0.22, 0.062, 0.47, 0.104);
    block(car, rim, s * 0.867, 0.503, 0, 0.05, 0.076, 1.7);
    block(car, paint(0xffefb4), s * 0.554, 0.757, 1.963, 0.421, 0.189, 0.08);
    block(car, paint(0xeb4139), s * 0.554, 0.757, -1.963, 0.421, 0.189, 0.08);
    block(car, paintwork, s * 0.9, 1.175, 0.67, 0.23, 0.159, 0.18);
    for (const dz of [-1.25, 1.25]) {
      column(car, rubber, s * 0.819, 0.34, dz, 0.339, 0.339, 0.216, 16).rotation.z = Math.PI / 2;
      column(car, rim, s * 0.93, 0.34, dz, 0.209, 0.209, 0.026, 12).rotation.z = Math.PI / 2;
    }
  }
  block(car, rubber, 0, 0.65, 1.99, 0.59, 0.29, 0.025);
  block(car, rim, 0, 0.58, -1.993, 0.53, 0.177, 0.023);
  batch(car);
  car.add(shadow(1.11, 2.16));
  return car;
}

// Closed lanes with rounded corners let the traffic slow at crossings and turn along the coast.
function addTraffic(group, actors) {
  for (const dir of [-1, 1]) {
    const radius = 29 + dir * 1.32;
    const lane = new T.CurvePath();
    for (let i = 0; i < 4; i++) {
      const point = (x, z) => new T.Vector2(x, z).rotateAround(new T.Vector2(), (i * Math.PI) / 2);
      lane.add(new T.QuadraticBezierCurve(point(radius, 24), point(radius, radius), point(24, radius)));
      lane.add(new T.LineCurve(point(24, radius), point(-24, radius)));
    }
    const length = lane.getLength();
    const cars = [0, 1, 2].map((i) => {
      const model = car([0x20609a, 0xe3a132, 0xb63432][i]);
      model.name = 'street-car';
      model.traverse((obj) => {
        obj.castShadow = false;
      });
      group.add(model);
      return { model, offset: ((i + 0.22) * length) / 3 };
    });
    actors.push((_, dt, player) => {
      for (const c of cars) {
        const point = lane.getPoint(c.offset / length);
        const tangent = lane.getTangent(c.offset / length).multiplyScalar(dir);
        let yieldToPlayer = false;
        if (player) {
          const dx = player.x - point.x,
            dz = player.z - point.y;
          const ahead = dx * tangent.x + dz * tangent.y;
          yieldToPlayer = ahead > 0 && ahead < 4.6 && Math.abs(dx * tangent.y - dz * tangent.x) < 1.38;
        }
        const queued = cars.some(
          (other) => other !== c && ((other.offset - c.offset) * dir + length) % length < 6.5
        );
        if (!yieldToPlayer && !queued) c.offset = (c.offset + dt * 4.8 * dir + length) % length;
        c.model.position.set(point.x, 0, point.y);
        c.model.rotation.y = Math.atan2(tangent.x, tangent.y);
      }
    });
  }
}

function plaza(g, M, colliders, actors, moving) {
  // Powder-coated steel pavilion and a line of sequenced water jets.
  const x = -6.66,
    z = -4;
  column(g, graphite, x, 0.29, z, 2.16, 2.17, 0.57, 64);
  column(g, strip, x, 0.58, z, 2.16, 2.16, 0.052, 64);
  column(g, steel, x, 0.67, z, 2.14, 2.14, 0.145, 64);
  const orange = new T.MeshPhongMaterial({ color: 0xff4a10, shininess: 29, specular: 0xf1a15a });
  const sculpture = mesh(new T.TorusKnotGeometry(1.39, 0.265, 184, 14, 2, 3), orange, x, 2.64, z);
  sculpture.rotation.set(0.52, 0.46, -0.68);
  g.add(sculpture);
  collider(colliders, x, z, 4.43, 4.43);
  slab(g, graphite, 7, 0.18, z, 5.38, 0.38, 7.42, 0.79);
  slab(g, ice, 7, 0.37, z, 5.4, 0.063, 7.43, 0.8);
  slab(g, enamel, 7, 0.461, z, 5.45, 0.135, 7.47, 0.82);
  slab(g, M.water, 7, 0.52, z, 5.02, 0.07, 7.03, 0.68);
  collider(colliders, 7, z, 5.45, 7.47, true);
  for (let j = -3; j <= 3; j++) {
    const px = 7 + j * 0.57,
      pz = z + Math.sin(j * 0.93) * 1.8;
    column(g, ice, px, 0.56, pz, 0.17, 0.22, 0.038, 16);
    const jet = column(moving, ice, px, 1.24, pz, 0.019, 0.048, 1, 7);
    actors.push((t) => {
      jet.scale.y = 1.25 + 0.67 * Math.sin(t * 2.3 + j * 0.78);
      jet.position.y = 0.56 + jet.scale.y * 0.5;
    });
  }
  for (const side of [-1, 1]) {
    for (const axis of [0, 1]) {
      const path = new T.Group();
      path.rotation.y = (axis * Math.PI) / 2;
      block(path, steel, 2.9 * side, 0.009, 1, 0.136, 0.016, 28);
      block(path, graphite, 3.24 * side, 0.009, 1, 0.038, 0.015, 28);
      for (let j = -6; j <= 7; j++) block(path, strip, 2.9 * side, 0.022, j * 2, 0.074, 0.013, 1.26);
      g.add(path);
    }
    for (const pz of [-9, -1, 6, 13]) {
      const px = 3.74 * side;
      column(g, graphite, px, 0.376, pz, 0.085, 0.095, 0.752);
      column(g, strip, px, 0.754, pz, 0.083, 0.083, 0.084);
      column(g, steel, px, 0.804, pz, 0.086, 0.086, 0.02);
      collider(colliders, px, pz, 0.17, 0.17, true);
    }
    for (const pz of [-15.7, -5, 5, 15.7, 25, -25]) {
      lamp(g, side * 12.55, pz);
      collider(colliders, side * 12.55, pz, 0.24, 0.24);
    }
    for (const pz of [-8.83, 4.15, 12.98]) {
      bench(g, side * 7.24, pz);
      collider(colliders, side * 7.24, pz, 2.87, 0.83, true);
    }
  }
}

function ocean(background, moving, M, actors) {
  const sea = plane(350, 450, M.water, -0.47);
  sea.position.x = 208;
  background.add(sea);
  const rand = rng(54);
  const glints = new T.Group(),
    foam = paint(0x87cede);
  for (let i = 0; i < 370; i++)
    block(glints, foam, 35 + rand() * 52, -0.435, (rand() - 0.5) * 152, 0.055, 0.015, 0.12 + rand() * 1.6);
  moving.add(batch(glints));
  actors.push((t) => {
    glints.position.x = 0.65 * Math.sin(t * 0.64);
    glints.position.z = Math.sin(t * 0.31);
  });
  // Moor the boats independently, each with a shallow roll around its waterline.
  for (let i = -3; i <= 3; i++) {
    const boat = new T.Group();
    const rig = paint(0x354050);
    const hull = mesh(new T.SphereGeometry(1, 24, 10), enamel);
    hull.scale.set(1.17, 0.78, 3.71);
    boat.add(hull);
    slab(boat, graphite, 0, 0.47, 0, 1.84, 0.16, 5.48, 0.84);
    slab(boat, oak, 0, 0.56, 0, 1.75, 0.085, 5.45, 0.81);
    slab(boat, enamel, 0, 0.75, 0.41, 1.4, 0.36, 2.27, 0.29);
    slab(boat, M.azure, 0, 0.99, 0.36, 1.25, 0.26, 2.02, 0.27);
    slab(boat, enamel, 0, 1.14, 0.36, 1.34, 0.11, 2.04, 0.27);
    column(boat, rig, 0, 4.37, 0, 0.034, 0.067, 7.1);
    for (const side of [-1, 1]) {
      const sail = new T.BufferGeometry();
      const high = side < 0 ? 7.81 : 6.79;
      sail.setAttribute(
        'position',
        new T.Float32BufferAttribute(
          [0, 1.45, side * 0.14, 0, high, side * 0.14, 0, 1.45, side * 2.78, 0.35, 2.96, side * 1.06],
          3
        )
      );
      sail.setIndex([0, 1, 3, 1, 2, 3, 2, 0, 3]);
      sail.computeVertexNormals();
      boat.add(mesh(sail, paint(side === 1 && i % 2 === 0 ? 0xf36935 : 0xfff9ed)));
      column(boat, rig, 0, 1.44, side * 1.37, 0.025, 0.025, 2.78).rotation.x = Math.PI / 2;
    }
    const yaw = rand() * 1.38 - 0.6;
    boat.position.set(43 + rand() * 20, -0.42, i * 16 + rand() * 7);
    moving.add(batch(boat));
    actors.push((t) => {
      boat.position.y = -0.42 + 0.061 * Math.sin(t * 1.37 + i);
      boat.rotation.set(
        0.034 * Math.cos(t * 1.09 + i),
        yaw + 0.08 * Math.cos(t * 0.39 + i),
        0.064 * Math.sin(t * 1.19 + i)
      );
    });
  }
}

export function buildWorld(M, models = []) {
  const g = new T.Group(),
    fixed = new T.Group(),
    background = new T.Group();
  const colliders = [],
    actors = [];
  const ground = plane(92, 108, M.pavement);
  ground.position.x = -13;
  fixed.add(ground);
  block(background, steel, -34, -0.15, 0, 134, 0.18, 173);
  block(fixed, graphite, 32.8, 0.12, 0, 0.45, 0.26, 108);
  for (let i = -17; i <= 17; i++) block(fixed, steel, 32.77, 0.58, i * 3, 0.09, 1.16, 0.09);
  for (const y of [0.51, 0.82, 1.16]) block(fixed, y === 1.16 ? strip : steel, 32.77, y, 0, 0.09, 0.064, 108);
  ocean(background, g, M, actors);
  neighborhood(background, M, colliders);
  for (const s of [-1, 1]) {
    for (const x of [-23, -14.6, 14.6, 23]) collider(colliders, x, s * 22, 8.12, 7.5);
  }
  collider(colliders, -21, 0, 7.5, 7.33);

  for (const lot of Object.values(PLAN)) {
    const { x, z, width, depth } = rect(lot);
    collider(colliders, x, z, width, depth);
  }
  collider(colliders, 0, PLAN.projects.z + 6.32, 5.8, 2.72);
  collider(colliders, -6.7, PLAN.projects.z + 7.78, 4.57, 0.62);
  collider(colliders, -16.12, -6.02, 1.19, 2.22);

  for (const edge of STREETS) {
    for (const vertical of [true, false]) {
      const road = new T.Group();
      road.position.set(vertical ? edge : 0, 0, vertical ? 0 : edge);
      if (vertical) road.rotation.y = Math.PI / 2;
      block(road, M.road, 0, 0.002, 0, vertical ? 52.6 : 63.5, 0.009, 5.45);
      for (let j = -7; j <= 7; j++) block(road, enamel, j * 3.5, 0.012, 0, 1.78, 0.01, 0.09);
      for (const crossing of [-16, 16]) {
        for (let j = -3; j <= 3; j++) block(road, enamel, crossing + j * 0.61, 0.021, 0, 0.32, 0.01, 4.66);
      }
      for (const side of [-1, 1]) {
        block(road, enamel, 0, 0.014, side * 2.44, 52, 0.012, 0.055);
        for (const crossing of [-16, 16]) {
          const x = crossing + side * 2.58;
          block(road, graphite, x, 1.09, side * 2.97, 0.088, 2.18, 0.088);
          block(road, graphite, x, 2.16, side * 2.97, 0.27, 0.58, 0.17);
          block(road, ice, x, 2.24, side * 2.97, 0.17, 0.18, 0.18);
          block(road, accent, x, 2.03, side * 2.97, 0.17, 0.058, 0.18);
          const local = road.localToWorld(new T.Vector3(x, 0, side * 2.97));
          collider(colliders, local.x, local.z, 0.12, 0.12);
        }
      }
      fixed.add(road);
    }
  }
  addTraffic(g, actors);
  plaza(fixed, M, colliders, actors, g);
  landscaping(fixed, colliders);
  g.add(batch(fixed), batch(background));
  background.traverse((o) => {
    o.castShadow = false;
  });

  const paths = [
    [-11.1, 8, -11.1, -8],
    [-10, -12, 10, -12],
    [-10, 8, 10, 8],
    [11.24, 9, 11.24, -9],
    [-2.1, 11, -2.1, -11],
    [9, -14.65, 4, -14.65],
    [25.85, -5, 25.85, 4],
    [-24, 35, -4, 35],
    [-35, 18, -35, -18],
    [17, -37, -18, -37],
  ];
  for (const [i, [x, z, u, v]] of paths.entries()) {
    const npc = character(
      models[(i + 1) % 3],
      [0xf6c26a, 0x324460, 0x8c395f, 0x238d85, 0xf6ecdc, 0x31578a, 0xce7149][i % 7]
    );
    npc.root.scale.setScalar(0.96 + (i % 3) * 0.037);
    let heading = 0;
    g.add(npc.root);
    actors.push((t, dt) => {
      const p = ((t * 1.1) / Math.hypot(u - x, v - z) + i * 0.33) % 2;
      npc.root.position.set(x + (u - x) * (1 - Math.abs(1 - p)), 0, z + (v - z) * (1 - Math.abs(1 - p)));
      const target = Math.atan2(x - u, z - v) + (p > 1 ? Math.PI : 0);
      const delta = target - heading;
      heading =
        dt === 0 ? target : heading + Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 9));
      npc.root.rotation.y = heading;
      npc.animate(dt, 1.1, t);
    });
  }

  const flock = new T.Group();
  for (let i = 0; i < 7; i++) {
    for (const s of [-1, 1]) {
      const wing = block(
        flock,
        paint(0x435268),
        s * 0.25 + i * 1.4,
        Math.sin(i) * 1.4,
        i * 0.93,
        0.58,
        0.063,
        0.16
      );
      wing.rotation.z = -s * 0.33;
    }
  }
  g.add(batch(flock));
  return {
    group: g,
    colliders,
    update(t, dt, player) {
      for (const move of actors) move(t, dt, player);
      flock.position.set(
        23 * Math.cos(t * 0.16) - 5,
        14.2 + Math.sin(t * 0.81),
        -24 + Math.sin(t * 0.16) * 6
      );
    },
  };
}
