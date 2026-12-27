'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CONTACT,
  DESK,
  DIVE,
  EXIT,
  LEAVE,
  LENGTH,
  ORBIT,
  PLACES,
  STOPS,
  nextStop,
  pose,
  chapter,
  still,
} from '@/lib/intro/timeline';

// The scene is the largest part of the page, so its code is requested first.
const engine = () => import('@/lib/intro/renderer');
if (typeof window !== 'undefined') engine().catch(() => {});

// A phone which lies still draws every second frame after this many seconds.
const REST = 12;

// The scroll offset is the source of truth. Only the chapter and selected
// tool need React updates. The camera and text fades run together per frame.
export default function useJourney(section) {
  const root = useRef(null),
    host = useRef(null),
    tag = useRef(null),
    place = useRef(null);
  const controls = useRef(null);
  const [status, setStatus] = useState('loading');
  const [view, setView] = useState({ name: '', area: -1, next: 1, section: 0 });
  const [active, setActive] = useState(-1);
  const [selected, setSelected] = useState(-1);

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
    }
    function clear() {
      point = null;
      lock = -1;
      setSelected(-1);
      highlight(-1);
      el.style.cursor = '';
    }
    function seek(to) {
      clear();
      const from = position();
      const target = Math.max(0, Math.min(LENGTH, to));
      if (media.matches || Math.abs(from - target) < 0.06) {
        cancel();
        window.scrollTo(0, (span() * target) / LENGTH);
      } else {
        // The two long flights, through the processor and up to the planet,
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
    controls.current = { seek, step, select, highlight };

    // A wheel, swipe or normal browser navigation always takes control back.
    listen(window, 'wheel', cancel);
    listen(window, 'touchstart', cancel);
    listen(window, 'pointerdown', cancel);
    listen(window, 'keydown', (event) => {
      if (dialogOpen() || event.altKey || event.metaKey || event.ctrlKey) return;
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
    listen(el, 'click', (event) => {
      if (area < 0 || !ready || event.target.closest('button,a,dialog')) return;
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
      if (document.hidden || (ready && dialogOpen())) {
        cancel();
        last = 0;
        return;
      }
      // The same place stays in view after a rotation or in a new window size.
      if (span() !== length) {
        length = span();
        window.scrollTo(0, (length * seen) / LENGTH);
      }
      const idle = !dirty && !travel && position() === seen;
      if (resting && idle && (skip = !skip)) return;
      const reduced = media.matches;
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
      resting = scene.calm = touch.matches && now - stirred > REST * 1000;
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
      const station = name === 'station' ? state.area : -1;
      if (area !== station) {
        clear();
        area = station;
      }
      if (dirty || delta !== 0 || !ready) {
        const next = STOPS.indexOf(nextStop(s, 1));
        const index = state.index;
        const section =
          s < 3.9 ? 0 : s < 6.55 ? 1 : s < 14.16 ? 2 : s >= ORBIT ? 6 : index >= 7 ? 5 : index >= 5 ? 4 : 3;
        const key = [name, area, index, next, section].join('/');
        if (key !== lastView) {
          lastView = key;
          setView({ name, area, index, next, section });
        }
        el.toggleAttribute('data-desk', s < DESK);
        const style = el.style;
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
      const mark = area >= 0 && current >= 0 ? { area, tool: current } : null;
      scene.draw(progress, reduced ? 0 : clock, x, y, reduced, mark);
      if (mark && tag.current) {
        const pt = scene.anchor(area, current);
        if (pt) {
          tag.current.style.setProperty('--anchor-x', 50 + 50 * pt.x + 'vw');
          tag.current.style.top = 50 - 50 * pt.y + 'vh';
        }
      }
      if (name === 'contact' && place.current) {
        const { x: left, y: top } = scene.rabat;
        place.current.style.left = 50 + 50 * left + 'vw';
        place.current.style.top = 50 - 50 * top + 'vh';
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
  }, [section]);
  return {
    root,
    host,
    tag,
    place,
    status,
    view,
    active,
    selected,
    select: (i) => controls.current?.select(i),
    hover: (i) => controls.current?.highlight(i),
    seek: (s) => controls.current?.seek(s),
    step: (d) => controls.current?.step(d),
  };
}
