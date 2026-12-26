'use client';

import { useEffect, useRef } from 'react';
import { DISTRICTS } from '@/content/districts';

export default function CityCanvas({ events }) {
  const host = useRef(null);
  const callbacks = useRef(events);
  callbacks.current = events;
  useEffect(() => {
    let city;
    let cancelled = false;
    const notify = Object.fromEntries(
      Object.keys(callbacks.current).map((name) => [
        name,
        (...args) => {
          if (!cancelled) callbacks.current[name](...args);
        },
      ])
    );
    import('@/lib/city/scene')
      .then(async ({ createCity, loadActors }) => {
        if (cancelled) return;
        const actors = await loadActors();
        if (cancelled) return;
        city = createCity(host.current, DISTRICTS, notify, actors);
        notify.ready(city);
      })
      .catch((err) => {
        console.error('City unavailable', err);
        notify.error();
      });
    return () => {
      cancelled = true;
      city?.dispose();
    };
  }, []);
  return <div id="stage" ref={host} aria-label="Interactive city" />;
}
