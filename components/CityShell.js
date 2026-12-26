'use client';

import { useEffect, useRef, useState } from 'react';
import CityCanvas from './CityCanvas';
import DistrictNav, { CityMap, Icon } from './DistrictNav';
import Panel from './Panel';
import { byId } from '@/content/districts';

function Overlay({ children, close, wide }) {
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={wide ? 'wide' : ''}
      aria-labelledby="dialog-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="sheet">
        <button className="btn square close" aria-label="Close" onClick={close}>
          <Icon name="close" />
        </button>
        {children}
      </div>
    </dialog>
  );
}

function Stick({ api }) {
  function move(e) {
    const el = e.currentTarget;
    if (!el.hasPointerCapture(e.pointerId)) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2,
      y = e.clientY - rect.top - rect.height / 2;
    const scale = Math.max(32, Math.hypot(x, y));
    el.firstChild.style.transform = 'translate(' + (x / scale) * 32 + 'px,' + (y / scale) * 32 + 'px)';
    api.current?.stick(x / scale, y / scale);
  }
  return (
    <div
      className="stick"
      aria-label="Drag to move"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onLostPointerCapture={(e) => {
        e.currentTarget.firstChild.style.transform = '';
        api.current?.stick(0, 0);
      }}
    >
      <span />
    </div>
  );
}

export default function CityShell({ section: initialSection, children, startInCity = false }) {
  const [view, setView] = useState(null);
  const [section, setSection] = useState(initialSection);
  const [project, setProject] = useState(null);
  const [menu, setMenu] = useState(null);
  const [prompt, setPrompt] = useState(null);
  const [{ id, overview }, setLocation] = useState({ id: null, overview: false });
  const [first, setFirst] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const api = useRef(null);
  const city = view === 'city';
  const overlay = menu || (section ? 'details' : null);

  useEffect(() => {
    let saved;
    try {
      saved = localStorage.getItem('pc.view');
    } catch {}
    setView(
      startInCity
        ? 'city'
        : saved === 'classic' || (!saved && matchMedia('(max-width:820px)').matches)
          ? 'classic'
          : 'city'
    );
    const pop = () => {
      const hash = location.hash.startsWith('#c-') && byId(location.hash.slice(3));
      setSection(hash?.id || byId(location.pathname.slice(1))?.id || null);
      setProject(null);
      setMenu(null);
    };
    if (location.hash) pop();
    window.addEventListener('popstate', pop);
    window.addEventListener('hashchange', pop);
    return () => {
      window.removeEventListener('popstate', pop);
      window.removeEventListener('hashchange', pop);
    };
  }, [startInCity]);

  useEffect(() => {
    if (view === 'classic') {
      if (section) document.getElementById('c-' + section)?.scrollIntoView();
      else window.scrollTo(0, 0);
    }
  }, [view, section]);

  useEffect(() => {
    if (!city || !ready) return;
    api.current?.pause(!!overlay);
    const key = (e) => {
      if (e.repeat || e.altKey || e.metaKey || e.ctrlKey || e.target.closest?.('input,textarea')) return;
      if (e.code === 'KeyM' && (!overlay || overlay === 'map')) setMenu(overlay ? null : 'map');
      if (overlay) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        setMenu('pause');
      }
      if (e.code === 'KeyV') api.current?.changeView();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [city, ready, overlay]);

  function open(next, index = null) {
    if (section !== next) window.history.pushState(null, '', next ? '/' + next : '/city');
    setMenu(null);
    setSection(next);
    setProject(index);
  }
  function close() {
    if (menu) setMenu(null);
    else open(null);
  }
  function visit(next) {
    open(null);
    api.current.enter(next);
  }
  function toggle() {
    const next = city ? 'classic' : 'city';
    try {
      localStorage.setItem('pc.view', next);
    } catch {}
    if (!section && city && id) open(id);
    setMenu(null);
    setView(next);
    setReady(false);
    setFailed(false);
    setFirst(false);
    setPrompt(null);
    api.current = null;
  }
  const events = {
    open,
    location: setLocation,
    prompt: setPrompt,
    view: setFirst,
    ready(instance) {
      api.current = instance;
      instance.pause(!!overlay);
      setReady(true);
    },
    error() {
      api.current = null;
      setFailed(true);
      setView('classic');
      setReady(false);
    },
  };

  return (
    <div className={city ? 'city' : 'classic-mode'}>
      {city && <CityCanvas events={events} />}
      {city && ready && <div key={id || 'plaza'} className="arrival" aria-hidden="true" />}
      <header id="topbar">
        <div className="brand">
          <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
            <path fill="#ff6537" d="M6 3h8L9 29H1zM23 3h8l-5 26h-8zM14 12h6l-1.4 7h-6z" />
          </svg>
          Hamza
        </div>
        {city && ready && (
          <div className="location">
            <Icon name="pin" />
            {id ? byId(id).place : overview ? 'City overview' : 'Rabat Marina'}
          </div>
        )}
        <div className="actions">
          {city && ready && (id || overview) && (
            <button className="btn back" onClick={() => (id ? api.current.exit() : api.current.overview())}>
              <Icon name="exit" />
              {id ? 'Exit' : 'Walk'}
            </button>
          )}
          {view && (
            <button className="btn switch" onClick={toggle}>
              <Icon name={city ? 'book' : 'orbit'} />
              {city ? 'Classic view' : 'Explore in 3D'}
            </button>
          )}
          {city && ready && (
            <button className="btn square" aria-label="Pause and controls" onClick={() => setMenu('pause')}>
              <Icon name="pause" />
            </button>
          )}
        </div>
      </header>
      {city && !ready && (
        <div id="loader" role="status">
          <span />
          Loading Rabat Marina…
        </div>
      )}
      {city && (
        <>
          <button
            className={'mapBtn' + (id ? ' compact' : '')}
            aria-label="City map"
            onClick={() => setMenu('map')}
          >
            <span className="mini">
              <CityMap small />
              <b>N</b>
            </span>
            <span className="mapLabel">
              <Icon name="map" />
              Map <kbd>M</kbd>
            </span>
          </button>
          {ready && (
            <>
              <footer className="hud">
                {!overview && <Stick api={api} />}
                <div className="keys">
                  {!overview && (
                    <>
                      <span>
                        <kbd>W</kbd>
                        <kbd>A</kbd>
                        <kbd>S</kbd>
                        <kbd>D</kbd> Move
                      </span>
                      <span>
                        <kbd>Shift</kbd> Run
                      </span>
                      <span>
                        <kbd>Space</kbd> Jump
                      </span>
                    </>
                  )}
                  <span>
                    <Icon name="mouse" />
                    Drag to {overview ? 'orbit' : 'look'}
                  </span>
                </div>
                <div className="tools">
                  {id && (
                    <button className="btn primary" onClick={() => open(id)}>
                      {byId(id).label}
                    </button>
                  )}
                  {!overview && (
                    <button className="btn square jump" aria-label="Jump" onClick={() => api.current.jump()}>
                      <Icon name="jump" />
                    </button>
                  )}
                  {!overview && (
                    <button
                      className="btn camera"
                      title="Change camera (V)"
                      aria-label="Change camera"
                      onClick={() => api.current.changeView()}
                    >
                      <Icon name="camera" />
                      <kbd>V</kbd>
                    </button>
                  )}
                </div>
              </footer>
              {first && !overview && <div className="crosshair" />}
              {prompt && (
                <button className="btn primary prompt" onClick={() => api.current.interact()}>
                  <kbd>E</kbd>
                  {prompt}
                </button>
              )}
              {overlay && (
                <Overlay key={overlay + (project ?? '')} wide={menu === 'map'} close={close}>
                  {menu === 'map' ? (
                    <DistrictNav
                      visit={visit}
                      overview={overview}
                      toggle={() => {
                        close();
                        api.current.overview();
                      }}
                    />
                  ) : menu === 'pause' ? (
                    <>
                      <h2 id="dialog-title">Paused</h2>
                      <p>
                        Walk to a door or exhibit and press E. You can also click it or visit any building
                        from the map.
                      </p>
                      <dl>
                        {[
                          ['W A S D', 'Move'],
                          ['Drag or ← →', 'Look around'],
                          ['Shift / Space', 'Run / Jump'],
                          ['Mouse wheel', 'Zoom'],
                          ['V', 'Change camera'],
                          ['M', 'City map'],
                          ['Esc', 'Pause or resume'],
                        ].map(([key, label]) => (
                          <div key={key}>
                            <dt>{key}</dt>
                            <dd>{label}</dd>
                          </div>
                        ))}
                      </dl>
                      <button className="btn primary" onClick={close}>
                        Resume
                      </button>
                      <button
                        className="btn"
                        onClick={() => {
                          api.current.restart();
                          close();
                        }}
                      >
                        Return to plaza
                      </button>
                      <a className="btn" href="/">
                        Back to intro
                      </a>
                    </>
                  ) : (
                    <Panel
                      section={section}
                      project={project}
                      select={setProject}
                      enter={visit}
                      inside={id === section}
                    />
                  )}
                </Overlay>
              )}
            </>
          )}
        </>
      )}
      {failed && (
        <p className="warning" role="status">
          3D couldn’t load. You can still read the full portfolio below.
        </p>
      )}
      {children}
    </div>
  );
}
