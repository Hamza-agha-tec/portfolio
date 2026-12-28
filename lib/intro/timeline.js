// Every position along the scroll is measured in screens, so a chapter can be
// added at the end without moving the ones before it.
export const CHAPTERS = { core: 7.3, skills: 8, finale: 13.7 };
export const WORK = 15.1;
// The processor turns to the visitor at DIVE and opens a shaft. The camera is
// inside it from MOUTH, sees the exhibition at the far end from GLIMPSE, and
// flies out at EXIT.
export const DIVE = 15.2;
export const MOUTH = 15.93;
export const GLIMPSE = 16.38;
export const EXIT = 16.92;
export const SHAFT = 66; // Its length, in units of the technology core
export const STEP = 1.4;
const FIRST = WORK + 2.4;
export const SHOWS = Array.from({ length: 8 }, (_, i) => FIRST + STEP * i);
// The last stretch leaves the city, passes the clouds and comes to rest over
// Rabat. The planet takes the place of the city while the clouds fill the frame.
// The city shows from LEAVE, behind the last model until DEPART.
export const LEAVE = 27.66;
export const DEPART = 28.3;
export const ORBIT = 29.4;
// The last clouds have gone.
export const CLEAR = 30.05;
export const CONTACT = 32;
export const LENGTH = CONTACT;
export const AREAS = 6;
const SPAN = (CHAPTERS.finale - CHAPTERS.skills) / AREAS;

// A floor of the city which is open on both sides, in the units of its streets.
export const HOME = { z: -40, floor: -11.15, scale: 0.42 };
// Where the glass of the computer opens into the technology core.
export const GATE = { at: 6.85, y: 4.5, z: 46 };
const ENTRY = -24.6; // Forward speed through the glass, in units per screen
// The glass covers the whole frame from here, so the desk can be skipped.
export const INSIDE = 6.74;
// Until here the page has the warm colors of the desk.
export const DESK = 6.4;
export const DESKTOP = 6.74;

export const range = (x, from, to) => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
export const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
const mix = (a, b, t) => a + (b - a) * t;

// Smooth interpolation through keyed values which never overshoots a key.
// Speed is continuous, and optional end slopes join one path to another.
export function curve(keys, start = 0, end = 0) {
  const n = keys.length - 1;
  const span = (i) => keys[i + 1][0] - keys[i][0];
  const slope = (i) => (keys[i + 1][1] - keys[i][1]) / span(i);
  const speed = keys.map((_, i) => {
    if (i === 0) return start;
    if (i === n) return end;
    const a = slope(i - 1),
      b = slope(i);
    if (a * b <= 0) return 0;
    const u = 2 * span(i) + span(i - 1),
      v = span(i) + 2 * span(i - 1);
    return (u + v) / (u / a + v / b);
  });
  return (at) => {
    if (at <= keys[0][0]) return keys[0][1];
    if (at >= keys[n][0]) return keys[n][1];
    let i = 0;
    while (at > keys[i + 1][0]) i++;
    const d = span(i),
      t = (at - keys[i][0]) / d,
      a = keys[i][1],
      b = keys[i + 1][1];
    return a + (b - a) * t * t * (3 - 2 * t) + d * t * (1 - t) * ((1 - t) * speed[i] - t * speed[i + 1]);
  };
}

// Where each area holds still. The caption is readable around these points.
export const hold = (i) => CHAPTERS.skills + SPAN * (i + 0.4);

// Places where the arrow in the footer stops on its way down.
export const STOPS = [
  0,
  5.1,
  DESKTOP,
  7.5,
  ...Array.from({ length: AREAS }, (_, i) => hold(i)),
  WORK,
  ...SHOWS,
  CONTACT,
];

// Where the direct links, such as /projects, open the introduction.
export const PLACES = {
  about: STOPS[1],
  skills: STOPS[3],
  projects: WORK,
  education: SHOWS[5],
  freelance: SHOWS[7],
  contact: CONTACT,
};

// Leave a small tolerance around each stop for fractional pixels on phones.
export function nextStop(scroll, direction) {
  const epsilon = 0.075;
  if (direction < 0) return STOPS.findLast((s) => s < scroll - epsilon) ?? 0;
  return STOPS.find((s) => s > scroll + epsilon) ?? LENGTH;
}

export function chapter(state) {
  if (state.desktop > 0) return 'desktop';
  if (state.contact > 0) return 'contact';
  if (state.exhibit > 0) return state.index < 5 ? 'project' : 'path';
  if (state.finale > 0) return 'work';
  if (state.caption > 0) return 'station';
  if (state.lab > 0) return 'core';
  if (state.about > 0) return 'about';
  return '';
}

// Visitors who prefer reduced motion see one still view at a time.
const edges = [2.6, 6.34, 7.09, CHAPTERS.skills];
for (let i = 1; i <= AREAS; i++) edges.push(CHAPTERS.skills + i * SPAN);
edges.push(...SHOWS.map((s) => s - STEP / 2), ORBIT);
export const still = (s) => STOPS[edges.filter((edge) => s >= edge).length];

// Everything that depends on the scroll position alone.
export function pose(scroll, reduced = false) {
  const at = clamp(scroll, 0, LENGTH);
  const s = reduced ? still(at) : at;
  const slide = (s - FIRST) / STEP;
  const index = Math.min(SHOWS.length - 1, Math.round(slide));
  const u = (s - CHAPTERS.skills) / SPAN;
  const area = u < 0 || u >= AREAS ? -1 : Math.floor(u);
  return {
    title: 1 - range(s, 0.07, 0.47),
    about: range(s, 4.34, 4.78) * (1 - range(s, 5.62, 5.96)),
    desktop: range(s, 6.31, 6.51) * (1 - range(s, 6.95, 7.08)),
    portal: range(s, 5.98, 6.52),
    lab: range(s, 7.08, 7.36) * (1 - range(s, 7.72, 7.94)),
    // The layers of the processor move apart, then lock for the closing pulse.
    open: range(s, 7.3, 7.95) * (1 - range(s, 13.72, 14.2)),
    area,
    caption: area < 0 ? 0 : range(u % 1, 0.06, 0.2) * (1 - range(u % 1, 0.62, 0.76)),
    // Each area wakes as the camera arrives, then keeps powering the processor.
    focus: Array.from(
      { length: AREAS },
      (_, i) => range(u, i - 0.3, i + 0.18) * (1 - range(u, i + 0.7, i + 1.1))
    ),
    power: Array.from({ length: AREAS }, (_, i) => range(u, i + 0.02, i + 0.34)),
    // One wave of energy closes the processor, and a second one opens the shaft.
    pulse: s < DIVE ? clamp((s - CHAPTERS.finale - 0.12) / 1.1, 0, 1) : clamp((s - DIVE - 0.14) / 0.6, 0, 1),
    // It turns to the visitor, parts its covers and sends the H ahead.
    face: range(s, DIVE - 0.04, DIVE + 0.44),
    part: range(s, DIVE + 0.16, DIVE + 0.56),
    launch: clamp((s - DIVE - 0.46) / (EXIT - DIVE - 0.46), 0, 1),
    finale: range(s, 14.2, 14.72) * (1 - range(s, DIVE + 0.02, DIVE + 0.34)),
    slide,
    index,
    exhibit: index < 0 ? 0 : 1 - range(Math.abs(slide - index), 0.26, 0.48),
    contact: range(s, CONTACT - 0.5, CONTACT - 0.14),
  };
}

export const narrow = (aspect) => 1 - range(aspect, 0.62, 1.36);

// The six areas stand in a ring around the processor.
export const RING = 11;
export const bearing = (i) => ((30 + 60 * i) * Math.PI) / 180;

const lap = [[7.5, -0.5]];
for (let i = 0; i < AREAS; i++)
  lap.push(
    [CHAPTERS.skills + SPAN * (i + 0.14), i - 0.025],
    [CHAPTERS.skills + SPAN * (i + 0.66), i + 0.025]
  );
lap.push([14.55, AREAS - 0.5], [WORK, AREAS - 0.5]);
const arrive = CHAPTERS.skills + SPAN * 0.2,
  leave = CHAPTERS.finale - SPAN * 0.25;
// The center of the processor. After it the camera steps back, dives through the
// open covers and follows the shaft, which leads straight away from the visitor.
export const CORE = 0.45;
const plunge = (back) => [
  [DIVE + 0.2, back],
  [DIVE + 0.48, 8.6],
  [MOUTH, 0.6],
  [MOUTH + 0.2, -11],
  [EXIT, -SHAFT],
  [EXIT + 0.06, -SHAFT - 5],
];
const twist = curve([
  [MOUTH - 0.1, 0],
  [MOUTH + 0.35, 0.62],
  [EXIT - 0.1, 0],
]);
const orbit = {
  lap: curve(lap),
  // Areas sit to the right of the caption on a wide screen.
  aside: curve([
    [7.55, 0],
    [arrive, 1],
    [leave, 1],
    [14.4, 0],
  ]),
  radius: curve(
    [
      [GATE.at, GATE.z],
      [7.28, 23.5],
      [7.6, 18.8],
      [arrive, 19.45],
      [leave, 19.45],
      [14.45, 16.4],
      [WORK, 15.6],
      ...plunge(16.6),
    ],
    ENTRY
  ),
  height: curve([
    [GATE.at, GATE.y],
    [7.4, 7.7],
    [7.65, 7.3],
    [arrive, 1.5],
    [leave, 1.5],
    [14.45, 3.3],
    [WORK, 3.5],
    [DIVE + 0.52, CORE],
  ]),
  target: curve([
    [GATE.at, GATE.y],
    [7.35, -0.5],
    [7.65, -0.4],
    [arrive, 0.08],
    [leave, 0.08],
    [14.45, 0.7],
    [WORK, 0.7],
    [DIVE + 0.52, CORE],
  ]),
  fov: curve([
    [GATE.at, 53],
    [7.5, 42],
    [DIVE + 0.3, 42],
    [MOUTH + 0.12, 72],
  ]),
};
const upright = {
  radius: curve(
    [
      [GATE.at, GATE.z],
      [7.28, 27],
      [7.6, 23],
      [arrive, 20.4],
      [leave, 20.4],
      [14.45, 25],
      [WORK, 24],
      ...plunge(24.6),
    ],
    ENTRY
  ),
  height: curve([
    [GATE.at, GATE.y],
    [7.4, 7.6],
    [7.65, 7.5],
    [arrive, 2.2],
    [leave, 2.2],
    [14.45, 5.4],
    [WORK, 5.6],
    [DIVE + 0.52, CORE],
  ]),
  target: curve([
    [GATE.at, GATE.y],
    [7.35, -1.6],
    [7.65, -1.6],
    [arrive, -2.1],
    [leave, -2.1],
    [14.45, -1],
    [WORK, -1],
    [DIVE + 0.52, CORE],
  ]),
  fov: curve([
    [GATE.at, 65],
    [7.5, 57],
    [DIVE + 0.3, 57],
    [MOUTH + 0.12, 84],
  ]),
};

// Behind the glass, while the camera still moves towards it from the desk.
const approach = curve(
  [
    [5.75, GATE.z + 17.6],
    [6.35, GATE.z + 10.1],
    [GATE.at, GATE.z],
  ],
  0,
  ENTRY
);

// Camera in the technology core. It comes straight through the glass, and then
// circles the processor.
export function coreCamera(scroll, aspect, x = 0, y = 0) {
  const s = clamp(scroll, 0, EXIT + 0.06),
    tall = narrow(aspect);
  if (s < GATE.at)
    return { x: 0, y: GATE.y, z: approach(s), yaw: 0, pitch: 0, roll: 0, fov: mix(53, 65, tall) };
  const sway = range(s, GATE.at + 0.1, 7.5);
  const path = (key) => mix(orbit[key](s), (upright[key] || orbit[key])(s), tall);
  // Allow room for the widest model and pointer movement on narrower displays.
  const aside = clamp(aspect * 0.2 - 0.105, 0.012, 0.27);
  // The camera faces the processor squarely before it dives.
  const level = range(s, DIVE, DIVE + 0.5);
  const angle =
    bearing(0) + (Math.PI / 3) * path('lap') - path('aside') * aside + 0.035 * sway * (1 - level) * x;
  // Frame the closing processor opposite the copy, or above it in portrait.
  const overview = range(s, GATE.at, 7.4) * (1 - range(s, 7.62, arrive));
  const close = range(s, 13.8, 14.98) * (1 - level);
  // Leave the lower part of portrait screens clear for the station controls.
  const lift = tall * mix(0.084 * sway, 0.163, close) * (1 - level);
  const radius = path('radius'),
    height = path('height') - 0.42 * sway * (1 - 0.6 * level) * y;
  return {
    x: radius * Math.sin(angle) + 0.25 * level * x,
    y: height,
    z: radius * Math.cos(angle),
    yaw: angle + (close * 0.231 + overview * 0.194) * (1 - tall),
    pitch: Math.atan2(path('target') - height, Math.max(radius, 6)) * (1 - level) - lift,
    roll: twist(s),
    fov: path('fov'),
  };
}

// The planet has a radius of one and turns on its vertical axis.
const space = {
  // Distance from the center. The camera starts just above the clouds.
  distance: curve([
    [ORBIT - 0.2, 1.075],
    [29.75, 1.12],
    [30.15, 1.7],
    [30.65, 4.2],
    [31, 4.6],
    [CONTACT - 0.12, 1.77],
    [CONTACT, 1.75],
  ]),
  // Degrees above the equator, and above the center of the planet.
  height: curve([
    [ORBIT - 0.2, 25],
    [29.8, 26],
    [30.8, 24],
    [CONTACT, 17],
  ]),
  tilt: curve([
    [ORBIT - 0.2, 80],
    [29.6, 75],
    [30.15, 36],
    [30.65, 0],
    [31.1, 0],
    [CONTACT, 22.6],
  ]),
  roll: curve([
    [ORBIT - 0.2, 0],
    [30, 0.16],
    [30.7, 0.05],
    [CONTACT, 0],
  ]),
  // The longitude under the camera: from China past India and the Nile.
  over: curve([
    [ORBIT - 0.2, 119],
    [29.8, 114],
    [30.7, 70],
    [CONTACT - 0.12, -8.6],
    [CONTACT, -9],
  ]),
  // Height of the sun behind the planet. It rises on the horizon at both ends.
  sun: curve([
    [ORBIT - 0.2, 43],
    [29.8, 38],
    [30.7, 14],
    [CONTACT, 14.5],
  ]),
  fov: curve([
    [ORBIT - 0.2, 58],
    [29.8, 54],
    [30.7, 34],
    [CONTACT, 32],
  ]),
  aside: curve([
    [29.9, 0],
    [CONTACT - 0.3, 1],
  ]),
};

// A phone keeps the planet in the upper half of the frame, above the text.
const portrait = {
  distance: curve([
    [ORBIT - 0.2, 1.075],
    [29.75, 1.12],
    [30.15, 1.9],
    [30.65, 6.9],
    [31, 7.4],
    [CONTACT - 0.12, 1.77],
    [CONTACT, 1.75],
  ]),
  tilt: curve([
    [ORBIT - 0.2, 80],
    [29.6, 75],
    [30.15, 34],
    [30.65, 0],
    [31.1, 0],
    [CONTACT, 14],
  ]),
  fov: curve([
    [ORBIT - 0.2, 66],
    [29.8, 64],
    [30.7, 48],
    [CONTACT, 56],
  ]),
};
const above = curve([
  [29.9, 0],
  [30.7, 0.24],
  [31.2, 0.22],
  [CONTACT, 0],
]);

// Camera in space. `shift` moves the picture without bending the round edge of
// the planet, to the right of the text or above it on a phone.
export function spaceCamera(scroll, aspect, x = 0, y = 0) {
  const s = clamp(scroll, ORBIT - 0.2, CONTACT),
    tall = narrow(aspect),
    near = range(s, 30.3, CONTACT);
  const path = (key) => mix(space[key](s), (portrait[key] || space[key])(s), tall);
  return {
    distance: path('distance'),
    height: ((path('height') + 1.6 * y * near) * Math.PI) / 180,
    yaw: (2.6 * x * near * Math.PI) / 180,
    tilt: (path('tilt') * Math.PI) / 180,
    roll: path('roll'),
    spin: (-path('over') * Math.PI) / 180,
    sun: (path('sun') * Math.PI) / 180,
    fov: path('fov'),
    shift: [mix(clamp(aspect * 0.24, 0, 0.44), 0, tall) * space.aside(s), above(s) * tall],
    focus: range(s, CONTACT - 0.75, CONTACT - 0.2),
    rise: range(s, ORBIT - 0.1, 30.1),
  };
}

// The climb out of the city, in world units. It hands over to the camera in
// space inside the clouds, with the same angle, field of view and turning speed.
const near = (path, at) => (path(at + 0.01) - path(at - 0.01)) / 0.02;
const climb = {
  x: curve([
    [LEAVE, 0.4],
    [28.1, -1.1],
    [28.8, 0.6],
    [ORBIT, 0],
  ]),
  y: curve([
    [LEAVE, -12.6],
    [27.95, -9.2],
    [28.35, 0.5],
    [28.75, 7],
    [29.1, 13.5],
    [ORBIT, 23],
    [29.7, 36],
    [30, 74],
    [30.3, 170],
  ]),
  z: curve([
    [LEAVE, -8],
    [28, -4.5],
    [28.6, 3],
    [ORBIT, 4],
  ]),
  tilt: curve(
    [
      [LEAVE, 92],
      [27.95, 78],
      [28.35, 60],
      [28.75, 63],
      [29.15, 78],
      [ORBIT, space.tilt(ORBIT)],
    ],
    0,
    near(space.tilt, ORBIT)
  ),
  roll: curve([
    [LEAVE, 0],
    [28.05, 0.07],
    [28.8, -0.05],
    [ORBIT, space.roll(ORBIT)],
  ]),
};
export function climbCamera(scroll, aspect, x = 0, y = 0) {
  const s = clamp(scroll, LEAVE, 30.3),
    path = spaceCamera(s, aspect),
    low = s < ORBIT;
  return {
    x: climb.x(s) + 0.3 * x,
    y: climb.y(s) - 0.2 * y,
    z: climb.z(s),
    yaw: 0.03 * x,
    pitch: low ? ((climb.tilt(s) - 90) * Math.PI) / 180 + 0.02 * y : path.tilt - Math.PI / 2,
    roll: low ? climb.roll(s) : path.roll,
    fov: path.fov,
  };
}
// How much of the frame the clouds cover while the camera passes through them.
export const cover = (s) => range(s, 29, ORBIT - 0.04) * (1 - range(s, ORBIT + 0.03, 29.74));
