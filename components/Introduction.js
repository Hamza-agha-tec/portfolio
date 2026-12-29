'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Desktop from './Desktop';
import { CONTACT_EMAIL } from '@/content/sections';
import { JOURNEY } from '@/content/journey';
import { PROJECTS } from '@/content/projects';
import { CONTACT, DEPART, DESK, LENGTH, PLACES, STOPS, WORK, SHOWS } from '@/lib/intro/timeline';
import { SKILLS } from '@/content/skills';
import useJourney from './useJourney';
import useSound from './useSound';
import Menu, { Mark, Outline, Title } from './Menu';
import Panel, { ContactDraft } from './Panel';
import styles from './Introduction.module.css';

function Arrow() {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.45"
    >
      <path d="M3.5 16.5L16 4M4 4h12v12" />
    </svg>
  );
}

function RabatTime() {
  const [value, setValue] = useState('');
  useEffect(() => {
    const clock = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Casablanca',
      hour: '2-digit',
      minute: '2-digit',
    });
    const tick = () => setValue(clock.format(new Date()));
    tick();
    const id = setInterval(tick, 10000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className={styles.city}>
      <i />
      Rabat, Morocco <time>{value}</time>
    </div>
  );
}

function MailIcon() {
  return (
    <svg
      aria-hidden="true"
      width="21"
      height="18"
      viewBox="0 0 21 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    >
      <path d="M1 2h19v14H1zM1 3l9.5 7L20 3M1 16l7-7M20 16l-7-7" />
    </svg>
  );
}

function Details({ page, close, draft }) {
  const mail = page === 'contact';
  const ref = useRef(null);
  const [project, setProject] = useState(typeof page === 'number' ? page : null);
  // Closes before the element is removed, so focus returns to where it was.
  useLayoutEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    ref.current.scrollTop = 0;
    const title = ref.current.querySelector('h2');
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }, [project]);
  return (
    <dialog
      ref={ref}
      className={mail ? styles.mail : styles.dialog}
      aria-labelledby="dialog-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className={mail ? styles.message : 'sheet ' + styles.sheet}>
        <button className={styles.close} onClick={close} aria-label="Close">
          <svg width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
            <path d="M4 4L20 20M20 4L4 20" />
          </svg>
        </button>
        {mail ? (
          <>
            <h2 id="dialog-title">
              <MailIcon /> Hamza Mail
            </h2>
            <div className={styles.compose}>
              <div>
                To <a href={'mailto:' + CONTACT_EMAIL}>{CONTACT_EMAIL}</a>
              </div>
              <ContactDraft draft={draft} />
            </div>
          </>
        ) : (
          <Panel
            section={typeof page === 'number' ? 'projects' : page}
            project={project}
            select={setProject}
          />
        )}
      </div>
    </dialog>
  );
}

// The order matches `section` in useJourney.
const chapters = [
  ['Home', 0],
  ['About', STOPS[1]],
  ['Hamza OS', STOPS[2]],
  ['Skills', PLACES.skills],
  ['Projects', WORK],
  ['Journey', SHOWS[5]],
  ['Freelance', SHOWS[7]],
  ['Contact', CONTACT],
];

// The parts of the desk which do something. The scene moves each name to its model.
function Things({ journey }) {
  const { things, running, act, aim } = journey;
  const power = running ? 'Switch off' : 'Switch on';
  return (
    <div className={styles.things} role="group" aria-label="On the desk" ref={things} hidden>
      {[
        ['projects', 'Open projects'],
        ['skills', 'Open skills'],
        ['power', power, power + ' the computer'],
      ].map(([part, text, name]) => (
        <button
          key={part}
          data-part={part}
          aria-label={name}
          onFocus={(e) => {
            if (e.target.matches(':focus-visible')) aim(part);
          }}
          onBlur={() => aim(null)}
          onClick={() => act(part)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function Station({ journey }) {
  const { view, active, selected, hover, select, seek } = journey;
  const skill = SKILLS[view.area];
  return (
    <>
      <div className={styles.stations} role="group" aria-label="Skill stations">
        {SKILLS.map(({ name, id }, i) => (
          <button
            key={id}
            aria-label={name}
            title={name}
            aria-current={view.area === i ? 'step' : undefined}
            onClick={() => seek(STOPS[i + 4])}
          />
        ))}
        <span>
          Slot {String(view.area + 1).padStart(2, '0')} / {String(SKILLS.length).padStart(2, '0')}
        </span>
      </div>
      <h2 aria-live="polite">{skill.name}</h2>
      <div className={styles.tools} role="group" aria-label={skill.name + ' tools'}>
        {skill.tools.map(({ name }, i) => (
          <button
            key={name}
            data-tool={i}
            data-active={active === i}
            aria-pressed={selected === i}
            onPointerEnter={(e) => {
              if (e.pointerType !== 'touch') hover(i);
            }}
            onPointerLeave={() => hover(-1)}
            onFocus={(e) => {
              if (e.target.matches(':focus-visible')) hover(i);
            }}
            onBlur={() => hover(-1)}
            onClick={() => select(i)}
          >
            {name}
          </button>
        ))}
      </div>
      <p aria-live="polite">{skill.tools[active]?.note || skill.summary}</p>
    </>
  );
}

function Story({ journey, go }) {
  const { view, seek } = journey;
  const project = view.name === 'project',
    list = project ? PROJECTS : JOURNEY,
    start = project ? 0 : PROJECTS.length,
    i = view.index - start,
    item = list[i];
  return (
    <div className={styles.story}>
      <div className={styles.kicker}>
        {project ? 'Disk' : 'Journey'} {i + 1} / {list.length}　·　{item.category || item.label}
      </div>
      <h2 aria-live="polite">{item.name}</h2>
      <p>{item.text || item.description}</p>
      {project && <div className={styles.stack}>{item.tools.join('   /   ')}</div>}
      <button className={styles.more} onClick={() => go(project ? i : item.target)}>
        {project ? 'Open demo' : item.action}
        <Arrow />
      </button>
      <button className={styles.preview} onClick={() => journey.togglePreview(view.index)}>
        {journey.preview ? (project ? 'Back to disk' : 'Back to printer') : '3D preview'}
      </button>
      <div
        className={styles.sequence}
        role="group"
        aria-label={project ? 'Projects' : 'Education and experience'}
      >
        {list.map((entry, j) => (
          <button
            key={entry.name}
            aria-current={j === i ? 'step' : undefined}
            title={entry.name}
            aria-label={entry.name}
            onClick={() => seek(SHOWS[start + j])}
          >
            {project ? String(j + 1).padStart(2, '0') : entry.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// Copying needs permission in some browsers. If it is refused, the address is
// selected instead, so it can still be copied by hand.
function Contact({ go, shutdown }) {
  const address = useRef(null);
  const [copied, setCopied] = useState('');
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(''), 2600);
    return () => clearTimeout(id);
  }, [copied]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied('Copied');
    } catch {
      getSelection().selectAllChildren(address.current);
      setCopied('Press Ctrl or ⌘ + C');
    }
  }
  return (
    <div className={styles.contact}>
      <h2>
        Let’s build something <em>together.</em>
      </h2>
      <div className={styles.email}>
        <a href={'mailto:' + CONTACT_EMAIL} ref={address}>
          {CONTACT_EMAIL}
        </a>
        <button onClick={copy} aria-label="Copy email address">
          {copied || 'Copy'}
        </button>
        <span className={styles.spoken} role="status">
          {copied && (copied === 'Copied' ? 'Email address copied' : 'Email address selected. ' + copied)}
        </span>
      </div>
      <div className={styles.mailActions}>
        <button onClick={() => go('contact')} aria-haspopup="dialog">
          <MailIcon /> Write email
        </button>
        <button onClick={shutdown}>
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 20 20"
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
          >
            <path d="M10 0v10M5.5 3.5a8 8 0 1 0 9 0" />
          </svg>
          Shut down
        </button>
      </div>
    </div>
  );
}

function Caption({ journey, go }) {
  switch (journey.view.name) {
    case 'about':
      return (
        <>
          <h2>
            I’m <em>Hamza.</em>
          </h2>
          <p>
            I build web and mobile apps in Rabat, Morocco. I split my time between freelance work and a
            master’s in software and decision engineering.
          </p>
          <button className={styles.more} onClick={() => go('about')}>
            More about me <Arrow />
          </button>
        </>
      );
    case 'core':
      return (
        <>
          <h2>
            My <em>stack.</em>
          </h2>
          <p>Follow the copper traces to six skill cards. Select a tool to see how I use it.</p>
          <button className={styles.more} onClick={() => go('skills')}>
            All skills <Arrow />
          </button>
        </>
      );
    case 'station':
      return <Station journey={journey} />;
    case 'project':
    case 'path':
      return <Story journey={journey} go={go} />;
    case 'work':
      return (
        <>
          <h2>
            Selected <em>work.</em>
          </h2>
          <p>Scroll through five project disks. Select a disk to open its demo or explore the 3D preview.</p>
          <button className={styles.projects} onClick={() => go('projects')}>
            View projects <Arrow />
          </button>
        </>
      );
    case 'contact':
      return <Contact go={go} shutdown={journey.shutdown} />;
    default:
      return null;
  }
}

export default function Introduction({ section, children }) {
  const [page, setPage] = useState(null);
  // The two mail windows share an unsent draft until this page is unloaded.
  const draft = useRef({ subject: '', message: '' });
  const journey = useJourney(section, setPage);
  const { root, host, tag, things, status, view, active, seek, step } = journey;
  const [audible, toggleSound] = useSound(root);
  const arrived = view.name === 'contact';
  const begin = PLACES[section] ?? 0;
  const nextTitle = [
    '',
    'Scroll to explore',
    'Hamza OS',
    'Skills',
    ...SKILLS.map((s) => s.name),
    'Selected work',
    ...PROJECTS.map((p) => p.name),
    ...JOURNEY.map((p) => p.name),
    'Contact',
  ][view.next];
  function jump(to) {
    setPage(null);
    requestAnimationFrame(() => seek(to));
  }
  useEffect(() => {
    if (status === 'failed' && section) document.getElementById('c-' + section)?.scrollIntoView();
  }, [status, section]);
  if (status === 'failed') return children;
  return (
    <>
      <div
        className={styles.track}
        ref={root}
        data-intro={status}
        style={{ '--screens': LENGTH, '--title': section ? 0 : 1 }}
        data-chapter={view.name}
        data-desk={begin < DESK || begin >= DEPART ? '' : undefined}
        data-evening={begin >= DEPART ? '' : undefined}
      >
        <div className={styles.screen}>
          <div className={styles.canvas} aria-hidden="true" ref={host} />
          <div className={styles.vignette} />
          <header className={styles.header}>
            <button className={styles.brand} onClick={() => seek(0)} aria-label="Hamza, return to intro">
              <Mark />
              Hamza
            </button>
            <nav className={styles.chapters} aria-label="Chapters">
              {chapters.map(([title, position], i) => (
                <button
                  key={title}
                  aria-current={view.section === i ? 'step' : undefined}
                  onClick={() => seek(position)}
                >
                  {title}
                </button>
              ))}
            </nav>
            <div className={styles.actions}>
              <button className={styles.sound} onClick={toggleSound} aria-pressed={audible}>
                <span>Sound</span>
                <i aria-hidden="true">
                  <b />
                  <b />
                  <b />
                  <b />
                </i>
              </button>
              <button className={styles.menu} onClick={() => setPage('menu')} aria-haspopup="dialog">
                Menu{' '}
                <svg
                  width="29"
                  height="14"
                  viewBox="0 0 29 14"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
                  <path d="M0 3H29M0 11H29" />
                </svg>
              </button>
            </div>
          </header>
          <div className={styles.loader} role="status">
            <Outline />
            <span>Loading</span>
          </div>
          <div className={styles.opening}>
            <h1 className={styles.spoken}>Creative Developer</h1>
            <Title />
          </div>
          {view.name === 'desktop' && (
            <Desktop
              draft={draft}
              seek={seek}
              menu={() => setPage('menu')}
              audible={audible}
              toggleSound={toggleSound}
              shutdown={journey.shutdown}
            />
          )}
          <div className={styles.shade} aria-hidden="true" />
          <Things journey={journey} />
          <section className={styles.copy} aria-label="Current chapter">
            <Caption journey={journey} go={setPage} />
          </section>
          <span ref={tag} className={styles.tag} aria-hidden="true">
            {SKILLS[view.area]?.tools[active]?.name}
          </span>
          <footer className={styles.footer}>
            <RabatTime />
            <div className={styles.navigation} data-row={view.next > 1 || undefined}>
              {view.next > 1 && (
                <button className={styles.previous} aria-label="Previous stop" onClick={() => step(-1)}>
                  <svg
                    width="17"
                    height="19"
                    viewBox="0 0 18 20"
                    stroke="currentColor"
                    fill="none"
                    strokeWidth="1.3"
                    aria-hidden="true"
                  >
                    <path d="M9 19V2M2 9l7-7 7 7" />
                  </svg>
                </button>
              )}
              <button className={styles.scroll} onClick={() => (arrived ? seek(0) : step(1))}>
                {arrived ? 'Back to start' : nextTitle}
                <svg
                  className={arrived ? styles.up : ''}
                  width="18"
                  height="25"
                  viewBox="0 0 18 25"
                  stroke="currentColor"
                  fill="none"
                  strokeWidth="1.3"
                  aria-hidden="true"
                >
                  <path d="M9 1v21M2 15l7 7 7-7" />
                </svg>
              </button>
            </div>
          </footer>
          <div className={styles.progress} />
          <div className={styles.shutdown} role="status">
            Shutting down…
          </div>
        </div>
        {page === 'menu' && (
          <Menu
            chapters={chapters}
            current={view.section}
            jump={jump}
            close={() => setPage(null)}
            audible={audible}
            toggleSound={toggleSound}
          >
            <RabatTime />
          </Menu>
        )}
        {page != null && page !== 'menu' && <Details draft={draft} page={page} close={() => setPage(null)} />}
      </div>
      <noscript>
        <style>{'[data-intro]{display:none}'}</style>
        {children}
      </noscript>
    </>
  );
}
