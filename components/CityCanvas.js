'use client';

import { useEffect, useRef } from 'react';
import { DISTRICTS } from '@/content/districts';

/**
 * Mounts the three.js scene exactly once and keeps it alive across section
 * changes. Section navigation must never remount this component — see
 * CityShell, which pushes history entries instead of routing.
 */
export default function CityCanvas({ selected, active, onPick, onReady }) {
  const hostRef = useRef(null);
  const apiRef = useRef(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  // The scene loads async, so the effects below may run before it exists.
  // These refs let the loader apply the current state the moment it is ready.
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    let cancelled = false;
    let api = null;

    import('@/lib/city/scene').then(({ createCity }) => {
      if (cancelled || !hostRef.current || apiRef.current) return;
      api = createCity(hostRef.current, DISTRICTS, (id) => onPickRef.current(id));
      apiRef.current = api;
      api.setActive(activeRef.current);
      if (selectedRef.current) api.flyTo(selectedRef.current);
      onReady && onReady();
    });

    return () => {
      cancelled = true;
      if (apiRef.current) {
        apiRef.current.dispose();
        apiRef.current = null;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    if (selected) api.flyTo(selected);
    else api.reset();
  }, [selected]);

  useEffect(() => {
    if (apiRef.current) apiRef.current.setActive(active);
  }, [active]);

  return <div id="stage" ref={hostRef} aria-hidden={!active} />;
}
