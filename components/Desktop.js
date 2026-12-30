'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { byId, CONTACT_EMAIL } from '@/content/sections';
import { PLACES, clamp } from '@/lib/intro/timeline';
import { noise } from './noise';
import Wallpaper from './Wallpaper';
import Panel from './Panel';
import css from './Desktop.module.css';

// The names under the icons. The other sections keep their own.
const names = { about: 'About Me', freelance: 'Experience' };
const apps = [
  ...['about', 'projects', 'skills', 'education', 'freelance', 'contact'].map((id) => ({
    id,
    label: names[id] ?? byId(id).label,
  })),
  { id: 'terminal', label: 'Terminal' },
];
// What a visitor types to open an app: the first word of its name.
const word = (app) => app.label.toLowerCase().split(' ')[0];
const title = (id) => apps.find((a) => a.id === id).label;
function Icon({ id }) {
  const shapes = {
    about: (
      <>
        <path fill="#f5cc78" d="M6 2h12v13H6z" />
        <path fill="#395049" d="M6 2h12v5H9v3H6zM10 9h2v2h-2zm5 0h2v2h-2z" />
        <path fill="#81d2a0" d="M7 15h10v2h4v5H3v-5h4z" />
      </>
    ),
    projects: (
      <>
        <path fill="#cc925e" d="M2 3h8v3h12v14H2z" />
        <path fill="#fff5c8" d="M5 7h15v6H5z" />
        <path fill="#ffce76" d="M2 10h20v10H2z" />
      </>
    ),
    skills: (
      <>
        <path fill="#b8e896" d="M5 4h14v16H5zM2 6h20v2H2zm0 5h20v2H2zm0 5h20v2H2z" />
        <path fill="#1e524b" d="M7 6h10v12H7z" />
        <path fill="#f6ebac" d="M9 8h2v3h2V8h2v8h-2v-3h-2v3H9z" />
      </>
    ),
    education: (
      <>
        <path fill="#a1a1ed" d="M2 3h19v18H2z" />
        <path fill="#fff6ce" d="M5 5h14v9H5zm0 12h16v2H5z" />
        <path fill="#374563" d="M7 7h10v2H7zm0 4h6v1H7z" />
      </>
    ),
    freelance: (
      <>
        <path fill="#ffd09d" d="M8 3h8v5h-2V5h-4v3H8z" />
        <path fill="#ea986b" d="M1 7h22v14H1z" />
        <path fill="#753e37" d="M1 12h22v2H1z" />
        <path fill="#ffe591" d="M10 11h4v5h-4z" />
      </>
    ),
    contact: (
      <>
        <path fill="#fff2cc" d="M1 5h22v15H1z" />
        <path fill="#9ac6cd" d="M1 6l11 8L23 6v3l-11 8L1 9z" />
      </>
    ),
    terminal: (
      <>
        <path fill="#b9c9ab" d="M1 3h22v18H1z" />
        <path fill="#0d3029" d="M3 5h18v14H3z" />
        <path fill="#bbff78" d="M5 7l6 5-6 5v-3l3-2-3-2zm7 8h6v2h-6z" />
      </>
    ),
    sound: <path fill="currentColor" d="M2 9h4V7h2V5h3v14H8v-2H6v-2H2zM14 9h2v6h-2zM18 6h2v12h-2z" />,
    silent: (
      <path
        fill="currentColor"
        d="M2 9h4V7h2V5h3v14H8v-2H6v-2H2zM14 8h2v2h-2zM20 8h2v2h-2zM16 10h4v4h-4zM14 14h2v2h-2zM20 14h2v2h-2z"
      />
    ),
    power: (
      <path
        fill="currentColor"
        d="M11 2h2v10h-2zM6 5h3v2H7v2H5v8h2v2h10v-2h2V9h-2V7h-2V5h3v2h2v2h2v8h-2v2h-2v2H7v-2H5v-2H3V9h2V7h1z"
      />
    ),
  };
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="40" height="40" shapeRendering="crispEdges">
      {shapes[id]}
    </svg>
  );
}

function Terminal({ open }) {
  const [lines, setLines] = useState([
    'Hamza OS 1.0',
    'Welcome to my computer',
    'Type help or open a desktop icon.',
  ]);
  const log = useRef(null);
  useEffect(() => {
    log.current.scrollTop = log.current.scrollHeight;
  }, [lines]);
  function run(e) {
    e.preventDefault();
    const input = e.currentTarget.elements.command;
    const cmd = input.value.trim().toLowerCase();
    input.value = '';
    if (!cmd) return;
    if (cmd === 'clear') {
      setLines([]);
      return;
    }
    const app = apps.find((a) => [a.id, word(a), a.label.toLowerCase()].includes(cmd));
    const reply =
      cmd === 'help'
        ? 'Commands: help, ls, whoami, email, clear. Type an app name to open it.'
        : cmd === 'ls'
          ? apps.map(word).join('  ')
          : cmd === 'whoami'
            ? 'Hamza • Web & mobile developer, Rabat'
            : cmd === 'email'
              ? CONTACT_EMAIL
              : app
                ? 'Opening ' + app.label + '…'
                : 'Unknown command. Type help.';
    if (reply.startsWith('Unknown')) noise('error');
    setLines((prev) => [...prev.slice(-58), '> ' + cmd, reply]);
    if (app) open(app.id);
  }
  return (
    <div className={css.shell}>
      <div ref={log} role="log">
        {lines.map((line, i) => (
          <div key={i}>{line}</div>
        ))}
      </div>
      <form onSubmit={run}>
        <span>&gt;</span>
        <input
          name="command"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck="false"
          aria-label="Terminal command"
          maxLength={96}
        />
        <button>Run ↵</button>
      </form>
    </div>
  );
}

function Window({ id, active, show, layer, slot, front, close, hide, open, seek, draft }) {
  const ref = useRef(null),
    drag = useRef(null);
  const [project, select] = useState(null);
  const terminal = id === 'terminal';
  function place(x, y) {
    const el = ref.current,
      area = el.parentElement;
    el.style.left = clamp(x, 0, area.clientWidth - el.offsetWidth) + 'px';
    el.style.top = clamp(y, 0, area.clientHeight - el.offsetHeight) + 'px';
  }
  // A layout effect stops watching before the window leaves the page.
  useLayoutEffect(() => {
    const el = ref.current;
    const observer = new ResizeObserver((entries) => {
      if (el.hidden) return;
      if (entries.some((entry) => entry.target === el.parentElement)) {
        el.style.left = '';
        el.style.top = '';
      }
      place(el.offsetLeft, el.offsetTop);
    });
    observer.observe(el.parentElement);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  function start(e) {
    if (e.button || e.target.closest('button')) return;
    const el = ref.current;
    drag.current = [e.clientX - el.offsetLeft, e.clientY - el.offsetTop];
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  return (
    <article
      data-window={id}
      ref={ref}
      className={css.window}
      aria-label={title(id)}
      hidden={!show}
      data-top={active}
      style={{ '--slot': slot, zIndex: layer }}
      // A click on the text gives the window the focus, so Escape can close it.
      tabIndex={-1}
      onFocus={front}
      onPointerDown={front}
    >
      <div
        className={css.bar}
        onPointerDown={start}
        onPointerMove={(e) => {
          if (drag.current && e.currentTarget.hasPointerCapture(e.pointerId))
            place(e.clientX - drag.current[0], e.clientY - drag.current[1]);
        }}
        onLostPointerCapture={() => (drag.current = null)}
      >
        <Icon id={id} />
        {title(id)}
        <button onClick={hide} aria-label={'Minimize ' + title(id)}>
          _
        </button>
        <button onClick={close} aria-label={'Close ' + title(id)}>
          ×
        </button>
      </div>
      {terminal ? (
        <Terminal open={open} />
      ) : (
        <div className={'sheet ' + css.content} key={project}>
          <Panel draft={draft} titleId={'os-' + id} section={id} project={project} select={select} />
          <button className="btn" onClick={() => seek(PLACES[id])}>
            Visit 3D chapter →
          </button>
        </div>
      )}
    </article>
  );
}

export default function Desktop({ seek, menu, audible, toggleSound, shutdown, draft }) {
  // The windows stay in the order in which they were opened. Only `layer` changes when one
  // comes to the front, because an element which moves in the page loses clicks and drags.
  const [windows, set] = useState([{ id: 'terminal', layer: 1, slot: 0, hidden: false }]),
    [start, toggle] = useState(false);
  const root = useRef(null),
    wish = useRef(null); // The app which gets the focus next
  const top = (list) => list.filter((w) => !w.hidden).sort((a, b) => b.layer - a.layer)[0]?.id;
  const active = top(windows);
  const [clock, time] = useState('');
  useEffect(() => {
    const format = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Africa/Casablanca',
    });
    const tick = () => time(format.format(new Date()));
    tick();
    const interval = setInterval(tick, 10000);
    return () => clearInterval(interval);
  }, []);
  // The focus follows the windows, so the keyboard always has a place to go on from.
  useEffect(() => {
    const id = wish.current;
    wish.current = null;
    if (!id) return;
    const el = root.current.querySelector(`[data-window="${active}"]`);
    const typing = active === 'terminal' && matchMedia('(pointer: fine)').matches;
    const target = el
      ? (typing && el.querySelector('input')) || el
      : root.current.querySelector(`[data-app="${id}"]`);
    if (!el?.contains(document.activeElement)) target.focus({ preventScroll: true });
  }, [windows, active]);
  function raise(list, id) {
    const layer = Math.max(0, ...list.map((w) => w.layer)) + 1;
    return list.map((w) => (w.id === id ? { ...w, layer, hidden: false } : w));
  }
  function front(id) {
    if (id !== active) set((list) => raise(list, id));
  }
  function open(id) {
    wish.current = id;
    noise('open');
    set((list) =>
      raise(
        list.some((w) => w.id === id)
          ? list
          : [
              ...list,
              { id, layer: 0, slot: [0, 1, 2, 3, 4, 5, 6].find((n) => !list.some((w) => w.slot === n)) },
            ],
        id
      )
    );
    toggle(false);
  }
  function close(id) {
    wish.current = id;
    noise('close');
    set((list) => list.filter((w) => w.id !== id));
  }
  function hide(id) {
    wish.current = id;
    noise('hide');
    set((list) => list.map((w) => (w.id === id ? { ...w, hidden: true } : w)));
  }
  return (
    <div
      className={css.desktop}
      data-os=""
      ref={root}
      onPointerDown={(e) => {
        if (!e.target.closest('[data-start]')) toggle(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          if (start) toggle(false);
          else if (active) close(active);
        }
      }}
    >
      <Wallpaper />
      <div className={css.top}>
        <strong>H / Hamza OS</strong>
        <button onClick={menu} aria-haspopup="dialog">
          Menu
        </button>
        <time>{clock}</time>
      </div>
      <div className={css.area}>
        <div className={css.icons}>
          {apps.map((app) => (
            <button key={app.id} data-app={app.id} onClick={() => open(app.id)}>
              <Icon id={app.id} />
              {app.label}
            </button>
          ))}
        </div>
        {windows.map(({ id, layer, slot, hidden }) => (
          <Window
            draft={draft}
            key={id}
            id={id}
            slot={slot}
            layer={layer}
            active={id === active}
            show={!hidden}
            front={() => front(id)}
            open={open}
            close={() => close(id)}
            hide={() => hide(id)}
            seek={seek}
          />
        ))}
      </div>
      <div className={css.taskbar}>
        <button data-start="" aria-expanded={start} onClick={() => toggle(!start)}>
          ▦ Start
        </button>
        {start && (
          <div className={css.start} data-start="">
            {apps.map((a) => (
              <button key={a.id} onClick={() => open(a.id)}>
                <Icon id={a.id} />
                {a.label}
              </button>
            ))}
            <button onClick={() => seek(0)}>↖ Return to desk</button>
          </div>
        )}
        <div className={css.tasks}>
          {windows.map(({ id }) => (
            <button
              key={id}
              aria-pressed={active === id}
              onClick={() => open(id)}
              aria-label={'Show ' + title(id)}
            >
              <Icon id={id} />
              <span>{title(id)}</span>
            </button>
          ))}
        </div>
        <button onClick={() => seek(PLACES.skills)} aria-label="Go on to Skills">
          <span>Skills </span>↓
        </button>
        <button onClick={toggleSound} aria-pressed={audible} aria-label="Sound" title="Sound">
          <Icon id={audible ? 'sound' : 'silent'} />
        </button>
        <button onClick={shutdown} aria-label="Shut down" title="Shut down">
          <Icon id="power" />
        </button>
      </div>
    </div>
  );
}
