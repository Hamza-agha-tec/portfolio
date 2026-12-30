'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CONTACT,
  DESK,
  DEPART,
  DIVE,
  EXIT,
  LEAVE,
  LENGTH,
  PLACES,
  STOPS,
  nextStop,
  pose,
  chapter,
  range,
  still,
} from '@/lib/intro/timeline';
import { PROJECTS } from '@/content/projects';
import { JOURNEY } from '@/content/journey';
import { REACH } from '@/lib/intro/play';
import { noise } from './noise';

// The scene is the largest part of the page, so its code is requested first.
const engine = () => import('@/lib/intro/renderer');
if (typeof window !== 'undefined') engine().catch(() => {});

// Every second frame is left out after this many seconds without a visitor. It saves power.
const REST = 12;
// How far beside a small part of the desk a mouse and a finger may be, in pixels.
const MOUSE = 5,
  FINGER = 22;
// On a tall screen the text covers the desk from here. A touch screen always shows the
// names of the disks, and they leave when the text comes.
const COVERED = 4.3;

// The scroll offset is the source of truth. Only the chapter and selected
// tool need React updates. The camera and text fades run together per frame.
// `open` shows the dialog with the given name, for a disk which has been read.
export default function useJourney(section, open) {
  const root = useRef(null),
    host = useRef(null),
    tag = useRef(null),
    things = useRef(null);
  const controls = useRef(null);
  const [status, setStatus] = useState('loading');
  const [view, setView] = useState({ name: '', area: -1, next: 1, section: 0 });
  const [preview, setPreview] = useState(false);
  const [active, setActive] = useState(-1);
  const [selected, setSelected] = useState(-1);
  const [running, setRunning] = useState(true); // The computer on the desk

  useEffect(() => {
    const el = root.current,
      stage = host.current;
    const media = matchMedia('(prefers-reduced-motion: reduce)'),
      touch = matchMedia('(pointer: coarse)');
    const abort = new AbortController(),
      { signal } = abort;
    const listen = (target, key, fn) => target.addEventListener(key, fn, { signal });
    let mount,
      scene,
      request,
      patience,
      pump,
      losses = [],
      clock = 0,
      last = 0,
      progress = -1,
      ready = false,
      dirty = true,
      shuttingAt = null,
      travel;
    let mouseX = 0,
      mouseY = 0,
      x = 0,
      y = 0,
      area = -1,
      hover = -1,
      lock = -1,
      current = -1;
    let lastView = '',
      point = null;
    // On the desk: what the mouse is over, a finger is on, and the keyboard focus is on.
    let below = null,
      grip = null,
      aimed = null,
      finger = false,
      on = true,
      covered = false;
    const span = () => Math.max(1, el.offsetHeight - stage.clientHeight);
    const position = () => Math.max(0, Math.min(LENGTH, (window.scrollY / span()) * LENGTH));
    // A direct link starts at its chapter. After a reload the browser restores
    // the scroll position, and that takes priority.
    if (section && !window.scrollY && performance.getEntriesByType('navigation')[0]?.type === 'navigate')
      window.scrollTo(0, (span() * PLACES[section]) / LENGTH);
    // The title is on the page before the scene. It only belongs to the first chapter.
    el.style.setProperty('--title', pose(position()).title);
    let length = 0,
      seen = 0,
      stirred = 0,
      resting = false,
      skip = false;
    const dialogOpen = () => el.querySelector('dialog[open]');
    const invalidate = () => {
      dirty = true;
    };
    const cancel = () => {
      travel = null;
    };
    function fail(error) {
      if (signal.aborted) return;
      console.error('3D preview unavailable', error);
      stop();
      setStatus('failed');
    }
    function stop() {
      abort.abort();
      cancelAnimationFrame(request);
      clearTimeout(patience);
      clearTimeout(pump);
      scene?.dispose();
      scene = null;
      controls.current = null;
    }
    function start() {
      scene = mount(stage, invalidate);
      listen(scene.canvas, 'webglcontextlost', lose);
      if (!length) {
        length = span();
        seen = position();
      }
      ready = false;
      dirty = true;
      last = 0;
      request = requestAnimationFrame(tick);
      clearTimeout(pump);
      pump = setTimeout(hurry);
    }
    // Until the first picture, the scene is also built between the frames.
    function hurry() {
      if (ready || !scene || scene.lost) return;
      try {
        if (!document.hidden) scene.ready(position());
        pump = setTimeout(hurry);
      } catch (error) {
        if (!scene.lost) fail(error);
      }
    }
    // Phones take the graphics memory back, mostly while the page is in the
    // background. The scene is then built again, at the same place.
    function lose(event) {
      if (signal.aborted || event.target !== scene?.canvas) return;
      event.preventDefault();
      cancelAnimationFrame(request);
      const now = performance.now();
      losses = [...losses.filter((time) => now - time < 120000), now];
      if (losses.length > 3) {
        fail(new Error('The graphics context was lost several times'));
        return;
      }
      ready = false;
      el.toggleAttribute('data-waiting', true);
      listen(scene.canvas, 'webglcontextrestored', revive);
      patience = setTimeout(revive, 4000);
    }
    function revive(event) {
      if (signal.aborted || (event && event.target !== scene?.canvas)) return;
      clearTimeout(patience);
      // A page in the background has to wait for its turn.
      if (document.hidden) {
        patience = setTimeout(revive, 2000);
        return;
      }
      scene.dispose();
      scene = null;
      try {
        start();
      } catch (error) {
        fail(error);
      }
    }
    function highlight(tool) {
      hover = tool;
      const next = tool < 0 ? lock : tool;
      if (next === current) return;
      current = next;
      setActive(next);
      invalidate();
    }
    function select(tool) {
      lock = lock === tool ? -1 : tool;
      setSelected(lock);
      highlight(-1);
      noise(lock < 0 ? 'up' : 'pick', tool);
    }
    // A part of the desk is a disk, 'power', the number of a key or null.
    const limit = () => (touch.matches || stage.clientWidth < stage.clientHeight ? COVERED : REACH);
    const usable = () => ready && area < 0 && seen < limit();
    const find = (at, wide) => scene.desk.pick(...at, (2 * (wide ? FINGER : MOUSE)) / stage.clientHeight);
    // A disk comes back out when its dialog closes. This also runs before new input, which
    // can arrive ahead of the next frame, so it never takes out the disk chosen there.
    function uncover() {
      if (!covered || dialogOpen()) return;
      covered = false;
      scene.desk?.play.eject();
      dirty = true;
    }
    function act(part) {
      if (!ready) return;
      uncover();
      const { play } = scene.desk;
      if (typeof part === 'number') play.strike(part);
      else play.act(part);
      invalidate();
    }
    function aim(part) {
      aimed = part;
      invalidate();
    }
    function release(by) {
      grip = null;
      scene?.desk?.play.release(by);
      invalidate();
    }
    function clear() {
      point = null;
      lock = -1;
      setSelected(-1);
      highlight(-1);
      el.style.cursor = '';
    }
    function shutdown() {
      if (!ready || shuttingAt !== null) return;
      clear();
      cancel();
      shuttingAt = performance.now();
      // At the end of the journey the visitor sees the computer, so they see it go off.
      if (!media.matches && progress > DEPART) scene.desk.play.leave();
      else noise('bye');
      el.setAttribute('data-shutdown', '');
      invalidate();
    }
    function seek(to) {
      if (shuttingAt !== null) return;
      clear();
      const from = position();
      const target = Math.max(0, Math.min(LENGTH, to));
      if (media.matches || Math.abs(from - target) < 0.06) {
        cancel();
        window.scrollTo(0, (span() * target) / LENGTH);
      } else {
        // The two long flights, through the processor and back out of the display,
        // need more time than a normal step.
        const distance = Math.abs(from - target),
          shared = (a, b) =>
            Math.max(0, Math.min(b, Math.max(from, target)) - Math.max(a, Math.min(from, target))),
          flight = shared(DIVE, EXIT) + shared(LEAVE, CONTACT);
        travel = {
          from,
          target,
          start: performance.now(),
          duration: Math.min(2200, 520 + distance * 315) + (distance < 6 ? flight * 640 : 0),
        };
      }
    }
    function step(direction) {
      const s = position();
      seek(nextStop(media.matches ? still(s) : s, direction));
    }
    let model = -1,
      exhibit = -1,
      atContact = false;
    function togglePreview(index) {
      model = model === index ? -1 : index;
      setPreview(model >= 0);
      invalidate();
    }
    controls.current = { seek, step, select, highlight, act, aim, shutdown, togglePreview };

    // A wheel, swipe or normal browser navigation always takes control back.
    listen(window, 'wheel', cancel);
    listen(window, 'touchstart', cancel);
    listen(window, 'pointerdown', cancel);
    listen(window, 'keydown', (event) => {
      if (
        event.target.closest?.('input, textarea, select') ||
        dialogOpen() ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey
      )
        return;
      // Enter and the space bar belong to a button which has the focus.
      const taken = ['Enter', 'Space'].includes(event.code) && event.target.closest?.('button,a');
      if (usable() && !taken) {
        const { play } = scene.desk;
        if (!event.repeat) play.press(play.find(event.key, event.code), event.code);
        uncover();
        play.type(event.key);
        invalidate();
      }
      if (['ArrowUp', 'ArrowDown', 'Space', 'Home', 'End'].includes(event.code)) cancel();
      if (event.code === 'Escape') {
        clear();
        return;
      }
      if (['PageDown', 'PageUp', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
        event.preventDefault();
        if (!event.repeat) step(['PageUp', 'ArrowLeft'].includes(event.code) ? -1 : 1);
      }
    });
    function ndc(event) {
      const rect = stage.getBoundingClientRect();
      return [
        (2 * (event.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (event.clientY - rect.top)) / rect.height,
      ];
    }
    function leave() {
      mouseX = mouseY = 0;
      point = null;
      el.style.cursor = '';
      highlight(-1);
    }
    listen(el, 'pointermove', (event) => {
      if (event.pointerType === 'touch' || dialogOpen()) return;
      const coords = ndc(event);
      mouseX = coords[0];
      mouseY = -coords[1];
      if (event.target.closest('button,a,dialog')) {
        if (point) {
          point = null;
          el.style.cursor = '';
          if (!event.target.closest('[data-tool]')) highlight(-1);
        }
        return;
      }
      point = coords;
      invalidate();
    });
    listen(el, 'pointerleave', leave);
    listen(el, 'pointerdown', (event) => {
      // Not every browser says with the click what made it.
      finger = event.pointerType === 'touch';
      if (!usable() || event.button || event.target.closest('button,a,dialog')) return;
      grip = find(ndc(event), finger);
      const key = typeof grip === 'number';
      if (key || grip === 'power') scene.desk.play.press(key ? grip : -1, key ? event.pointerId : grip);
      invalidate();
    });
    for (const end of ['pointerup', 'pointercancel'])
      listen(window, end, (event) => {
        release(event.pointerId);
        release('power');
      });
    listen(window, 'keyup', (event) => release(event.code));
    listen(window, 'blur', () => release());
    listen(el, 'click', (event) => {
      if (!ready || event.target.closest('button,a,dialog')) return;
      if (atContact && scene.hitMail(...ndc(event))) {
        noise('paper');
        open('contact');
        return;
      }
      if (exhibit >= 0 && scene.hitExhibit(exhibit, ...ndc(event))) {
        noise(exhibit < PROJECTS.length ? 'lift' : 'paper');
        open(exhibit < PROJECTS.length ? exhibit : JOURNEY[exhibit - PROJECTS.length].target);
        return;
      }
      if (area < 0) {
        const part = usable() ? find(ndc(event), finger) : null;
        if (part !== null) act(part);
        return;
      }
      const hit = scene.pick(area, ...ndc(event));
      if (hit >= 0) select(hit);
      else clear();
    });
    listen(media, 'change', () => {
      cancel();
      invalidate();
    });
    // The address bar of a phone also changes the window, but not the stage.
    listen(window, 'resize', () => {
      if (span() !== length) cancel();
      invalidate();
    });

    function draw(now) {
      // Behind an open dialog the scene stands still, but it finishes loading.
      const behind = ready && dialogOpen();
      if (document.hidden || behind) {
        cancel();
        last = 0;
        covered ||= !!behind;
        return;
      }
      uncover();
      // The same place stays in view after a rotation or in a new window size.
      if (span() !== length) {
        length = span();
        window.scrollTo(0, (length * seen) / LENGTH);
      }
      const idle = !dirty && !travel && position() === seen;
      if (resting && idle && (skip = !skip)) return;
      const reduced = media.matches;
      // Cut straight back to the start behind the shutdown screen. The power
      // switch is usable once the desk has drawn its first frame.
      const watching = shuttingAt !== null && !reduced && progress > DEPART;
      const poweringOff = shuttingAt !== null && (reduced || now - shuttingAt >= (watching ? 1250 : 620));
      if (shuttingAt !== null && !poweringOff && !watching) return;
      if (poweringOff) {
        window.scrollTo(0, 0);
        progress = 0;
        dirty = true;
      }
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (travel) {
        const { from, target, start, duration } = travel;
        const t = Math.min(1, Math.max(0, (now - start) / duration));
        window.scrollTo(0, (span() * (from + (target - from) * t * t * (3 - 2 * t))) / LENGTH);
        if (t === 1) cancel();
      }
      const target = position();
      seen = target;
      if (!ready) {
        if (!scene.ready(target)) return;
        progress = target;
      }
      const delta = target - progress;
      if (!idle || Math.abs(delta) > 0.0001 || scene.busy) stirred = now;
      resting = scene.calm = now - stirred > REST * 1000;
      if (!dirty && reduced && Math.abs(delta) < 0.0001 && !scene.busy) return;
      let next = reduced || Math.abs(delta) < 0.0001 ? target : progress + delta * (1 - Math.exp(-dt * 10));
      // Someone who jumps ahead right after loading can be faster than the
      // chapters are built. The camera waits where it is, so nothing freezes,
      // and then goes straight to the destination.
      const heading = travel ? travel.target : target;
      scene.heading = heading;
      const waiting = !scene.open(next, reduced);
      if (waiting) {
        scene.ready(heading);
        if (!scene.open(next, reduced)) next = progress;
        if (next === progress && !travel && scene.open(target, reduced)) {
          next = target;
          scene.canvas.animate({ opacity: [0, 1] }, { duration: 800, easing: 'ease-out' });
        }
      }
      if (waiting !== el.hasAttribute('data-waiting')) el.toggleAttribute('data-waiting', waiting);
      progress = next;
      if (!reduced) clock += dt;
      const ease = 1 - Math.exp(-dt * 4);
      x = reduced ? 0 : x + (mouseX - x) * ease;
      y = reduced ? 0 : y + (mouseY - y) * ease;
      const state = pose(progress, reduced),
        name = chapter(state);
      const s = reduced ? still(progress) : progress;
      const inStory = name === 'project' || name === 'path';
      if (model >= 0 && (!inStory || model !== state.index || s > LEAVE)) {
        model = -1;
        setPreview(false);
      }
      atContact = name === 'contact';
      exhibit = inStory && model < 0 ? state.index : -1;
      const station = name === 'station' ? state.area : -1;
      if (area !== station) {
        clear();
        area = station;
      }
      if (dirty || delta !== 0 || !ready) {
        const next = STOPS.indexOf(nextStop(s, 1));
        const index = state.index;
        const section =
          s < 3.9
            ? 0
            : s < 6.31
              ? 1
              : s < 7.08
                ? 2
                : s < 14.16
                  ? 3
                  : s >= DEPART
                    ? 7
                    : index >= 7
                      ? 6
                      : index >= 5
                        ? 5
                        : 4;
        const key = [name, area, index, next, section].join('/');
        if (key !== lastView) {
          lastView = key;
          setView({ name, area, index, next, section });
        }
        el.toggleAttribute('data-desk', s < DESK || s >= DEPART);
        el.toggleAttribute('data-evening', s >= DEPART);
        el.toggleAttribute('data-board', s >= DESK && s < EXIT);
        el.toggleAttribute('data-gallery', s >= EXIT && s < DEPART);
        const style = el.style;
        style.setProperty('--desktop', state.desktop);
        style.setProperty('--travel', progress / LENGTH);
        style.setProperty('--title', state.title);
        style.setProperty(
          '--caption',
          Math.max(state.about, state.lab, state.caption, state.finale, state.exhibit, state.contact)
        );
        el.dataset.position = progress.toFixed(3);
      }
      dirty = false;
      if (area >= 0 && point) {
        const hit = scene.pick(area, ...point);
        if (hit !== hover) highlight(hit);
        el.style.cursor = hit >= 0 ? 'pointer' : '';
      }
      const { desk } = scene,
        near = s < limit();
      below = near && point ? find(point) : null;
      if (area < 0 && point) {
        const onExhibit = exhibit >= 0 && scene.hitExhibit(exhibit, ...point);
        const onMail = atContact && scene.hitMail(...point);
        el.style.cursor = below !== null || onExhibit || onMail ? 'pointer' : '';
      }
      const pointed = [grip, below, aimed].find((part) => typeof part === 'string');
      desk.play.point(near ? pointed : null);
      const mark = area >= 0 && current >= 0 ? { area, tool: current } : null;
      scene.draw(progress, reduced ? 0 : clock, x, y, reduced, mark, model >= 0);
      for (const { name, note, pan } of desk.play.noises()) noise(name, note, pan);
      if (things.current) things.current.hidden = !near;
      if (near) {
        things.current?.style.setProperty('--near', 1 - range(s, limit() - 0.3, limit()));
        for (const label of things.current?.children || []) {
          const { part } = label.dataset,
            at = desk.anchor(part);
          label.hidden = Math.abs(at.x) > 1 || Math.abs(at.y) > 1;
          label.toggleAttribute('data-near', part === pointed);
          label.style.setProperty('--anchor-x', 50 + 50 * at.x + 'vw');
          label.style.top = 50 - 50 * at.y + 'vh';
        }
        const name = desk.play.take();
        if (name) open(name);
      }
      if (poweringOff) {
        shuttingAt = null;
        el.removeAttribute('data-shutdown');
        if (desk.play.on) act('power');
      }
      if (desk.play.on !== on) setRunning((on = desk.play.on));
      if (mark && tag.current) {
        const pt = scene.anchor(area, current);
        if (pt) {
          tag.current.style.setProperty('--anchor-x', 50 + 50 * pt.x + 'vw');
          tag.current.style.top = 50 - 50 * pt.y + 'vh';
        }
      }
      if (!ready) {
        ready = true;
        setStatus('ready');
      }
    }
    function tick(now) {
      try {
        draw(now);
        request = requestAnimationFrame(tick);
      } catch (error) {
        // Calls to a lost context can fail before its event arrives.
        if (!scene?.lost) fail(error);
      }
    }
    engine()
      .then(({ mountIntro }) => {
        if (signal.aborted) return;
        mount = mountIntro;
        start();
      })
      .catch(fail);
    return stop;
  }, [section, open]);
  return {
    root,
    host,
    tag,
    things,
    status,
    view,
    active,
    selected,
    running,
    preview,
    togglePreview: (index) => controls.current?.togglePreview(index),
    act: (part) => controls.current?.act(part),
    aim: (part) => controls.current?.aim(part),
    select: (i) => controls.current?.select(i),
    hover: (i) => controls.current?.highlight(i),
    seek: (s) => controls.current?.seek(s),
    step: (d) => controls.current?.step(d),
    shutdown: () => controls.current?.shutdown(),
  };
}
