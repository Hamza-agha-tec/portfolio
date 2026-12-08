'use client';

import { useCallback, useEffect, useState } from 'react';
import CityCanvas from './CityCanvas';
import DistrictNav from './DistrictNav';
import Panel from './Panel';
import { DISTRICT_IDS } from '@/content/districts';

/**
 * Owns view mode and the selected district.
 *
 * Section changes use history.pushState, not the Next router: routing would
 * remount CityCanvas and rebuild the whole three.js scene on every click.
 * The real routes in app/[section] exist for direct entry, sharing and SEO.
 */
export default function CityShell({ section: initialSection, children }) {
  const [section, setSection] = useState(initialSection || null);
  const [mode, setMode] = useState('city');
  const [ready, setReady] = useState(false);
  const [supported, setSupported] = useState(true);

  // Decide the opening view once, on the client.
  useEffect(() => {
    let webgl = true;
    try {
      const c = document.createElement('canvas');
      webgl = !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) {
      webgl = false;
    }
    const small = window.matchMedia('(max-width: 820px)').matches;
    let stored = null;
    try {
      stored = localStorage.getItem('pc.view');
    } catch (e) {}
    setSupported(webgl);
    setMode(!webgl ? 'classic' : stored || (small ? 'classic' : 'city'));
    if (!webgl) setReady(true);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('mode-classic', mode === 'classic');
    document.body.classList.toggle('mode-city', mode === 'city');
  }, [mode]);

  // Back/forward buttons.
  useEffect(() => {
    const onPop = () => {
      const id = window.location.pathname.replace(/^\//, '');
      setSection(DISTRICT_IDS.includes(id) ? id : null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const go = useCallback(
    (id) => {
      const next = DISTRICT_IDS.includes(id) ? id : null;
      setSection(next);
      window.history.pushState(null, '', next ? '/' + next : '/');
      if (mode === 'classic' && next) {
        const el = document.getElementById('c-' + next);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [mode]
  );

  const toggleMode = useCallback(() => {
    setMode((m) => {
      const next = m === 'city' ? 'classic' : 'city';
      try {
        localStorage.setItem('pc.view', next);
      } catch (e) {}
      return next;
    });
  }, []);

  const city = mode === 'city';

  return (
    <>
      {!ready && (
        <div id="loader">
          <div className="ring" />
          <p>Raising the city</p>
        </div>
      )}

      <header id="topbar">
        <div className="brand">
          Hamza<span>.</span>
        </div>
        <div className="chip" title="Replace this copy with your own wording">
          Draft copy
        </div>
        <div className="spacer" />
        {supported && (
          <button className="btn" type="button" onClick={toggleMode}>
            {city ? 'Classic view' : 'Explore in 3D'}
          </button>
        )}
      </header>

      {supported && (
        <CityCanvas
          selected={city ? section : null}
          active={city}
          onPick={go}
          onReady={() => setReady(true)}
        />
      )}

      <div className="hero" style={{ opacity: city && !section ? 1 : 0 }}>
        <p className="kicker">Six districts, one developer</p>
        <h1>A portfolio you walk through.</h1>
        <p>Click a building, or pick a district below. Everything here also exists as a plain page.</p>
      </div>

      <DistrictNav section={section} onSelect={go} />
      <Panel section={city ? section : null} onClose={() => go(null)} />

      {children}
    </>
  );
}
