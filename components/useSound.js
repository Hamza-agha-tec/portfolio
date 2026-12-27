'use client';

import { useEffect, useRef, useState } from 'react';
import { still } from '@/lib/intro/timeline';

// Follows the drawn position of the journey while the sound is on.
function player(root) {
  const context = new AudioContext(),
    abort = new AbortController(),
    media = matchMedia('(prefers-reduced-motion: reduce)');
  let voice,
    request,
    rest,
    wanted = true,
    level = 0,
    seen = null;

  // Quiet while a dialog is open. Silent in a hidden tab.
  function tune() {
    const el = root.current;
    let next = 0;
    if (voice && wanted && el && !document.hidden) next = el.querySelector('dialog[open]') ? 0.35 : 1;
    if (next === level) return;
    level = next;
    voice.volume(level);
    clearTimeout(rest);
    if (level) context.resume();
    // Let the last notes fade before the audio hardware is released.
    else rest = setTimeout(() => context.suspend(), 1200);
  }
  function frame(now) {
    cancelAnimationFrame(request);
    tune();
    if (!level) {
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
  document.addEventListener(
    'click',
    (event) => {
      if (level && root.current?.contains(event.target) && event.target.closest('button, a'))
        voice.play('tick');
    },
    { signal: abort.signal }
  );
  return {
    async load() {
      const { sound } = await import('@/lib/intro/sound');
      if (abort.signal.aborted) return;
      voice = sound(context);
      wake();
    },
    set(value) {
      wanted = value;
      if (value) context.resume();
      wake();
    },
    dispose() {
      abort.abort();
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
