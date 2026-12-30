'use client';

import { useEffect, useRef, useState } from 'react';
import { still } from '@/lib/intro/timeline';
import { hear } from './noise';

// Follows the drawn position of the journey, and what the parts of the page report, while the
// sound is on.
function player(root) {
  const context = new AudioContext(),
    abort = new AbortController(),
    media = matchMedia('(prefers-reduced-motion: reduce)');
  let voice,
    request,
    rest,
    wanted = true,
    live = false,
    seen = null;

  // Silent in a hidden tab.
  function tune() {
    const next = Boolean(voice && wanted && root.current && !document.hidden);
    if (next === live) return;
    live = next;
    voice.volume(live ? 1 : 0, live ? 0.02 : 0.2);
    clearTimeout(rest);
    if (live) context.resume();
    // Let the last sound fade before the audio hardware is released.
    else rest = setTimeout(() => context.suspend(), 1200);
  }
  // The journey is silent while nothing moves, so a beep confirms the switch.
  function confirm() {
    if (live) voice.play('beep');
  }
  function frame(now) {
    cancelAnimationFrame(request);
    tune();
    if (!live) {
      seen = null;
      return;
    }
    request = requestAnimationFrame(frame);
    const position = Number(root.current.dataset.position);
    if (!Number.isFinite(position)) return;
    const s = media.matches ? still(position) : position,
      time = seen ? (now - seen.now) / 1000 : 0,
      speed = time > 0 && time < 0.25 && !media.matches ? (s - seen.s) / time : 0;
    // Smooth over a few frames, because scroll positions arrive unevenly.
    const smooth = seen ? seen.speed + (speed - seen.speed) * Math.min(1, time * 14) : 0;
    voice.update(s, smooth);
    seen = { now, s, speed: smooth };
  }
  const wake = () => frame(performance.now());
  document.addEventListener('visibilitychange', wake, { signal: abort.signal });
  const quiet = hear((...sound) => live && voice.play(...sound));
  // The parts on the desk make their own sounds.
  document.addEventListener(
    'click',
    ({ target }) => {
      const part = root.current?.contains(target) && target.closest('button, a');
      if (live && part && !part.dataset.part) voice.play('tick');
    },
    { signal: abort.signal }
  );
  // Writing in a field sounds like the keyboard on the desk.
  for (const [type, name] of [
    ['keydown', 'key'],
    ['keyup', 'up'],
  ])
    document.addEventListener(
      type,
      ({ target, repeat, key }) => {
        if (live && !repeat && root.current?.contains(target) && target.matches('input, textarea'))
          voice.play(name, key.length > 1 || key === ' ' ? 1 : 0);
      },
      { signal: abort.signal }
    );
  return {
    async load() {
      const { sound } = await import('@/lib/intro/sound');
      if (abort.signal.aborted) return;
      voice = sound(context);
      wake();
      confirm();
    },
    set(value) {
      wanted = value;
      if (value) context.resume();
      wake();
      confirm();
    },
    dispose() {
      abort.abort();
      quiet();
      cancelAnimationFrame(request);
      clearTimeout(rest);
      voice?.dispose();
      context.close();
    },
  };
}

// The journey is silent until a visitor turns the sound on. Nothing is loaded
// or created before that.
export default function useSound(root) {
  const [on, setOn] = useState(false);
  const current = useRef(null);
  function stop() {
    current.current?.dispose();
    current.current = null;
  }
  useEffect(() => stop, []);
  function toggle() {
    const next = !on;
    setOn(next);
    if (current.current) {
      current.current.set(next);
      return;
    }
    // Browsers only allow sound which starts directly from a click.
    try {
      current.current = player(root);
      current.current.load().catch(fail);
    } catch (error) {
      fail(error);
    }
  }
  function fail(error) {
    console.error('Sound unavailable', error);
    stop();
    setOn(false);
  }
  return [on, toggle];
}
