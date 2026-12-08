'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import CityCanvas from './CityCanvas';
import DistrictNav from './DistrictNav';
import Panel from './Panel';
import { DISTRICT_IDS, byId } from '@/content/districts';

/**
 * Owns view mode and the selected district.
 *
 * Section changes use history.pushState, not the Next router: routing would
 * remount CityCanvas and rebuild the whole three.js scene on every click.
 * The real routes in app/[section] exist for direct entry, sharing and SEO.
 */
export default function CityShell({ section: initialSection, children }) {
  const [section, setSection] = useState(initialSection || null);
  const [view, setView] = useState('city');      // city | classic
  const [mode, setMode] = useState('orbit');     // orbit | walk | inside
  const [prompt, setPrompt] = useState(null);
  const [ready, setReady] = useState(false);
  const [supported, setSupported] = useState(true);
  const api = useRef(null);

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
    setView(!webgl ? 'classic' : stored || (small ? 'classic' : 'city'));
    if (!webgl) setReady(true);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('mode-classic', view === 'classic');
    document.body.classList.toggle('mode-city', view === 'city');
    document.body.classList.toggle('first-person', view === 'city' && mode !== 'orbit');
  }, [view, mode]);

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
      if (view === 'classic' && next) {
        const el = document.getElementById('c-' + next);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [view]
  );

  const toggleView = useCallback(() => {
    setView((v) => {
      const next = v === 'city' ? 'classic' : 'city';
      try {
        localStorage.setItem('pc.view', next);
      } catch (e) {}
      return next;
    });
  }, []);

  const city = view === 'city';
  const firstPerson = mode !== 'orbit';
  const current = section ? byId(section) : null;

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
        {city && supported && mode === 'orbit' && (
          <button className="btn" type="button" onClick={() => api.current && api.current.startWalk()}>
            Walk the city
          </button>
        )}
        {city && supported && current && mode === 'orbit' && (
          <button className="btn primary" type="button" onClick={() => api.current && api.current.enter(current.id)}>
            Step inside
          </button>
        )}
        {city && firstPerson && (
          <button
            className="btn"
            type="button"
            onClick={() => {
              if (!api.current) return;
              if (mode === 'inside') api.current.exit();
              else api.current.stopWalk();
            }}
          >
            {mode === 'inside' ? 'Leave building' : 'Back to overview'}
          </button>
        )}
        {supported && (
          <button className="btn" type="button" onClick={toggleView}>
            {city ? 'Classic view' : 'Explore in 3D'}
          </button>
        )}
      </header>

      {supported && (
        <CityCanvas
          selected={city ? section : null}
          active={city}
          onPick={go}
          onMode={setMode}
          onPrompt={setPrompt}
          onReady={() => setReady(true)}
          onApi={(a) => { api.current = a; }}
        />
      )}

      {city && firstPerson && <div className="crosshair" aria-hidden="true" />}
      {city && prompt && <div className="prompt">{prompt}</div>}
      {city && firstPerson && (
        <div className="keys" aria-hidden="true">
          <span><b>W A S D</b> move</span>
          <span><b>Mouse</b> look</span>
          <span><b>E</b> doors</span>
          <span><b>Esc</b> release cursor</span>
        </div>
      )}

      <div className="hero" style={{ opacity: city && !section && !firstPerson ? 1 : 0 }}>
        <p className="kicker">Six districts, one developer</p>
        <h1>A portfolio you walk through.</h1>
        <p>Click a building to read it, or walk the streets and step inside.</p>
      </div>

      {!firstPerson && <DistrictNav section={section} onSelect={go} />}
      <Panel section={city ? section : null} onClose={() => go(null)} />

      {children}
    </>
  );
}
