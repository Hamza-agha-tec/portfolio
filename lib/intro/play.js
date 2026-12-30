import {
  boot,
  DARK,
  inbox,
  load,
  LOAD,
  loading,
  LONGEST,
  noises,
  prompt,
  shut,
  STARTED,
  struck,
  TUBE,
  TYPING,
} from './boot.js';
import { clamp, LEAVE } from './timeline.js';

// What the visitor does with the computer: the power button, the disks and the keys.
// Time comes from outside, so this file has no clock, no DOM and no 3D. It also tells what
// can be heard, which matters to nobody until the sound is on.

// Until here along the scroll, the things on the desk can be used.
export const REACH = 5.7;
// From here the computer is always on, because the way leads through its display.
const AWAKE = 5.9;
const INSERT = 1.08, // Seconds for a disk to reach the drive, and to come back
  RETURN = 0.95;
const DRIVE = 0.35, // Where the drive and the button are heard, from the left at -1
  SLIDE = 0.87, // From here on a disk slides into the drive
  WIDE = 0.25; // Wider keys sound deeper
const IDLE = 14; // Seconds until a line which nobody finishes is cleared
export const UNKNOWN = 'BAD COMMAND OR FILE NAME';

// Someone who scrolls on in front of a dark computer switches it on. It starts with
// the scroll, so it goes dark again on the way back.
export function waking(from, s) {
  const end = Math.min(from + 2.4, AWAKE),
    start = from + Math.min(0.12, (end - from) * 0.2);
  return clamp((s - start) / (end - start), 0, 1);
}

// `keys` lists what is written on every key, the code which a real keyboard has for it, and
// its place and width. `disks` lists the names of the disks.
export function play(keys, disks) {
  const down = new Float32Array(keys.length),
    until = new Float32Array(keys.length),
    hits = keys.map(() => false),
    held = new Map(), // The keys which are held down, by a finger or a real key
    go = disks.map(() => 0),
    lift = disks.map(() => 0);
  let time = 0,
    s = 0,
    calm = false,
    near = '', // What the visitor points at
    pushed = false,
    moving = false,
    button = 0.5;
  // The start of the computer: how far it was at `since`, at the place `from`.
  let start = { t: 0, since: 0, from: 0 },
    dark = null,
    view = boot(0);
  let disk = -1,
    begun = 0,
    origin = 0,
    opened = false,
    opens = null,
    ended = null;
  let text = '',
    note = false,
    edited = 0;
  // What happened since someone last listened, and how far the start of the computer was heard.
  let sounds = [],
    heard = 0,
    reading = false;
  const say = (name, note = 0, pan = 0) => sounds.push({ name, note, pan });
  function listen(t) {
    for (const [, name, note] of noises(heard, t)) say(name, note);
    heard = t;
  }

  const key = (character) =>
    keys.findIndex(({ label, code }) =>
      character === '\n' ? code === 'Enter' : label !== ' ' && label === character.toUpperCase()
    );
  const clear = () => {
    text = '';
    note = false;
  };
  const wake = (t) => {
    dark = null;
    start = { t, since: time, from: s };
    heard = t - 0.001;
  };
  // The disk leaves the drive, and the title is typed again if it had gone.
  function eject() {
    if (disk < 0) return;
    if (view.bright < 1 && !dark) {
      ended = { lines: view.lines, at: time };
      start = { t: TYPING - 0.02, since: time, from: s };
    }
    disk = -1;
  }
  function insert(i) {
    clear();
    if (calm) {
      say('insert', 0, DRIVE);
      opens = disks[i];
      return;
    }
    if (disk === i) {
      // A second click does not wait for the drive.
      if (!opened) opens = disks[i];
      opened = true;
      return;
    }
    if (disk >= 0) return;
    if (dark) wake(TUBE);
    ended = null;
    disk = i;
    opened = reading = false;
    origin = s;
    // Another disk may still be on its way back.
    begun = time + RETURN * Math.max(...go.map((far, k) => (k === i ? 0 : far)));
  }
  function power() {
    clear();
    say('switch', dark ? 1 : 0, DRIVE);
    if (dark) wake(0);
    else {
      eject();
      dark = { view, at: time, s };
      say('sleep');
    }
  }
  // The visitor switches it off at the end of the journey. It stays off at the start.
  function leave() {
    clear();
    eject();
    dark = { view, at: time, s: 0, end: true };
    say('switch', 0, DRIVE);
    say('sleep');
  }
  // Writes on the line below the title. The name of a disk opens it.
  function type(name) {
    if (dark || s > REACH) return;
    // Someone who types again is done with the disk which has been read.
    if (opened) eject();
    if (disk >= 0) return;
    if (note) clear();
    edited = time;
    if (name === 'Backspace') text = text.slice(0, -1);
    else if (name === 'Escape') clear();
    else if (name === 'Enter' && text) {
      const i = disks.indexOf(text);
      if (i >= 0) insert(i);
      else {
        text = UNKNOWN;
        note = true;
        say('error');
      }
    } else if (/^[a-z0-9.-]$/i.test(name)) text = (text + name.toLowerCase()).slice(0, LONGEST);
  }
  function screen() {
    if (dark) {
      if (s < LEAVE) dark.end = false;
      const far = dark.end ? 0 : waking(dark.s, s);
      if (far < 1) {
        const t = far * STARTED;
        listen(t);
        return far > 0 ? [boot(t), struck(t)] : [shut(dark.view, calm ? DARK : time - dark.at), []];
      }
      dark = null;
      start = { t: STARTED, since: time, from: s };
    }
    // A visitor who scrolls does not wait for the computer.
    let t = start.t + Math.max(time - start.since, (s - start.from) * 1.75);
    if (calm || s > AWAKE) t = calm ? STARTED : Math.max(t, STARTED);
    listen(t);
    const state = boot(t);
    if (s > LEAVE) return [inbox(state, s), []];
    if (disk >= 0) {
      const passed = time - begun;
      if (passed >= LOAD.read && !reading) {
        reading = true;
        say('read', 0, DRIVE);
      }
      if (passed >= LOAD.open && !opened) {
        opened = true;
        opens = disks[disk];
      }
      return [load(state, disks[disk], passed), loading(disks[disk], passed)];
    }
    if (ended && time - ended.at < 0.2)
      return [{ ...state, lines: ended.lines, fade: Math.exp((ended.at - time) / 0.05) }, struck(t)];
    ended = null;
    if (note && time - edited > 1.8) clear();
    if (time - edited > IDLE || s > REACH) clear();
    if (text && t >= STARTED) return [prompt(state, note ? text : 'A:\\>' + text), []];
    return [state, struck(t)];
  }

  return {
    down,
    go,
    lift,
    get button() {
      return button;
    },
    get on() {
      return !dark;
    },
    // Whether a disk moved in the last step, so its shadow has to be drawn again.
    get moving() {
      return moving;
    },
    point(part) {
      near = part ?? '';
    },
    // A click on a disk or on the power button.
    act(part) {
      if (s > REACH) return;
      if (part === 'power') power();
      else if (disks.includes(part)) insert(disks.indexOf(part));
    },
    // `by` is whoever holds the key, so two fingers do not disturb each other.
    press(place, by) {
      if (by === 'power') pushed = true;
      if (!(place >= 0)) return;
      held.set(by, place);
      until[place] = time + 0.09;
    },
    release(by) {
      if (by === undefined) held.clear();
      if (by === undefined || by === 'power') pushed = false;
      held.delete(by);
    },
    // A key of the visitor. What they see on it counts, whatever the layout.
    find(name, code) {
      const same = !code.startsWith('Numpad') && /^[a-z0-9-]$/i.test(name) ? key(name) : -1;
      return same >= 0 ? same : keys.findIndex((one) => one.code === code);
    },
    leave,
    type,
    // The same for a click on a key.
    strike(place) {
      const { label, code } = keys[place];
      type(label === ' ' ? code : label);
    },
    eject,
    // What can be heard since the last call.
    noises() {
      const list = sounds;
      sounds = [];
      return list;
    },
    // The name of the disk which has been read, once.
    take() {
      const name = opens;
      opens = null;
      return name;
    },
    step(now, scroll, reduced) {
      const dt = clamp(now - time, 0, 0.1);
      time = now;
      s = scroll;
      calm = reduced;
      // Someone who scrolls on does not want the disk any more.
      if (disk >= 0 && !opened && Math.abs(s - origin) > 0.4) eject();
      const [picture, characters] = screen();
      view = picture;
      const ease = (from, to, speed) => {
        const next = calm ? to : from + (to - from) * (1 - Math.exp(-dt * speed));
        return Math.abs(next - to) < 0.002 ? to : next;
      };
      const active = new Set([...held.values(), ...characters.map(key)]);
      keys.forEach(({ x = 0, w = 0 }, i) => {
        const hit = active.has(i) || until[i] > time;
        if (hit !== hits[i]) say(hit ? 'key' : 'up', w > WIDE ? 1 : 0, x / 2.4);
        hits[i] = hit;
        const to = active.has(i) || (hit && !calm) ? 1 : 0;
        down[i] = ease(down[i], to, to ? 48 : 20);
      });
      moving = false;
      disks.forEach((name, i) => {
        const to = i === disk && time >= begun ? 1 : 0,
          before = [go[i], lift[i]];
        go[i] = calm ? 0 : clamp(to, go[i] - dt / RETURN, go[i] + dt / INSERT);
        const [far] = before,
          pan = go[i] > 0.5 ? DRIVE : DRIVE / 2;
        if (go[i] > far) {
          if (!far) say('lift', i, pan);
          if (far < SLIDE && go[i] >= SLIDE) say('insert', i, pan);
        } else if (go[i] < far) {
          if (far === 1) say('eject', i, pan);
          if (!go[i]) say('lay', i, pan);
        }
        lift[i] = ease(lift[i], near === name && !go[i] ? 1 : 0, 11);
        moving ||= go[i] !== before[0] || lift[i] !== before[1];
      });
      button = ease(button, pushed ? 1 : dark ? 0 : 0.5, 30);
      return view;
    },
  };
}
