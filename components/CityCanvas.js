'use client';

import { useEffect, useRef } from 'react';
import { DISTRICTS } from '@/content/districts';

/**
 * Mounts the three.js scene exactly once and keeps it alive across section
 * changes. Section navigation must never remount this component — see
 * CityShell, which pushes history entries instead of routing.
 */
export default function CityCanvas({ selected, active, onPick, onReady, onMode, onPrompt, onApi }) {
  const hostRef = useRef(null);
  const apiRef = useRef(null);

  // The scene loads async, so the effects below may run before it exists.
  // These refs let the loader apply the current state the moment it is ready.
  const cb = useRef({});
  cb.current = { onPick, onMode, onPrompt, onReady, onApi };
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    let cancelled = false;

    import('@/lib/city/scene').then(({ createCity }) => {
      if (cancelled || !hostRef.current || apiRef.current) return;
      const api = createCity(hostRef.current, DISTRICTS, {
        onPick: (id) => cb.current.onPick(id),
        onMode: (m) => cb.current.onMode && cb.current.onMode(m),
        onPrompt: (t) => cb.current.onPrompt && cb.current.onPrompt(t),
        onReady: () => cb.current.onReady && cb.current.onReady(),
      });
      apiRef.current = api;
      api.setActive(activeRef.current);
      if (selectedRef.current) api.flyTo(selectedRef.current);
      if (cb.current.onApi) cb.current.onApi(api);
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
    if (!api || api.getMode() !== 'orbit') return;
    if (selected) api.flyTo(selected);
    else api.reset();
  }, [selected]);

  useEffect(() => {
    if (apiRef.current) apiRef.current.setActive(active);
  }, [active]);

  return <div id="stage" ref={hostRef} aria-hidden={!active} />;
}
