'use client';

import { useEffect, useRef, useState } from 'react';
import { CONTACT_EMAIL, DISTRICTS } from '@/content/districts';
import { PROJECTS } from '@/content/projects';
import { CONTACT, LENGTH, STOPS, WORK, SHOWS } from '@/lib/intro/timeline';
import { SKILLS } from '@/content/skills';
import useJourney from './useJourney';
import useSound from './useSound';
import Panel from './Panel';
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

function Index({ page, go, close, jump }) {
  const ref = useRef(null);
  const [project, setProject] = useState(typeof page === 'number' ? page : null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    ref.current.scrollTop = 0;
    const title = ref.current.querySelector('h2');
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }, [page, project]);
  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby="dialog-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className={'sheet ' + styles.sheet}>
        <button className={styles.close} onClick={close} aria-label="Close">
          <svg width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
            <path d="M4 4L20 20M20 4L4 20" />
          </svg>
        </button>
        {page === 'menu' ? (
          <>
            <h2 id="dialog-title">Menu</h2>
            <nav aria-label="3D chapters" className={styles.menuChapters}>
              {chapters.map(([title, position]) => (
                <button key={title} onClick={() => jump(position)}>
                  {title}
                </button>
              ))}
            </nav>
            <nav aria-label="Portfolio">
              {DISTRICTS.map((d) => (
                <button key={d.id} onClick={() => go(d.id)}>
                  {d.label}
                  <Arrow />
                </button>
              ))}
            </nav>
            <div className={styles.links}>
              <a href="/classic">
                Classic view <Arrow />
              </a>
              <a href="/city">
                Walk the city <Arrow />
              </a>
            </div>
          </>
        ) : (
          <>
            <button
              className={styles.back}
              onClick={() => {
                setProject(null);
                go('menu');
              }}
            >
              ← Menu
            </button>
            <Panel
              section={typeof page === 'number' ? 'projects' : page}
              project={project}
              select={setProject}
              inside
            />
          </>
        )}
      </div>
    </dialog>
  );
}

const chapters = [
  ['Intro', 0],
  ['Apartment', STOPS[1]],
  ['Skills', STOPS[2]],
  ['Work', WORK],
  ['Journey', SHOWS[5]],
  ['Contact', CONTACT],
];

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
            onClick={() => seek(STOPS[i + 3])}
          />
        ))}
        <span>
          {String(view.area + 1).padStart(2, '0')} / {String(SKILLS.length).padStart(2, '0')}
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

const path = [
  {
    name: 'Master’s studies',
    label: 'Education',
    text: 'At Mohammed V University in Rabat, I study software and decision engineering. My coursework ranges from graph theory to business intelligence.',
    target: 'education',
    action: 'View coursework',
  },
  {
    name: 'Team projects',
    label: 'Collaboration',
    text: 'In a team of three, I worked on ArtiShop’s Git workflow and Makefile. We needed a build each teammate could reproduce.',
    target: 4,
    action: 'Explore ArtiShop',
  },
  {
    name: 'Freelance',
    label: 'Client work',
    text: 'Alongside my studies, I build web and mobile apps for founders and small teams on Fiverr. I agree on scope in writing and deliver the source code.',
    target: 'freelance',
    action: 'How I work',
  },
];
function Story({ journey, go }) {
  const { view, seek } = journey;
  const project = view.name === 'project',
    list = project ? PROJECTS : path,
    start = project ? 0 : PROJECTS.length,
    i = view.index - start,
    item = list[i];
  return (
    <div className={styles.story}>
      <div className={styles.kicker}>
        {project ? 'Project' : 'Journey'} {i + 1} / {list.length}　·　{item.category || item.label}
      </div>
      <h2 aria-live="polite">{item.name}</h2>
      <p>{item.text || item.description}</p>
      {project && <div className={styles.stack}>{item.tools.join('   /   ')}</div>}
      <button className={styles.more} onClick={() => go(project ? i : item.target)}>
        {project ? 'Open demo' : item.action}
        <Arrow />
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
function Contact({ go }) {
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
      <button className={styles.projects} onClick={() => go('contact')}>
        Get in touch <Arrow />
      </button>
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
          <p>Explore six areas of my work. Select a model or a tool name to see how I use it.</p>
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
          <p>
            Five projects, from an offline workspace to a delivery robot that finds its way across campus.
          </p>
          <button className={styles.projects} onClick={() => go('projects')}>
            View projects <Arrow />
          </button>
        </>
      );
    case 'contact':
      return <Contact go={go} />;
    default:
      return null;
  }
}

export default function Introduction({ children }) {
  const journey = useJourney();
  const { root, host, tag, place, status, view, active, seek, step } = journey;
  const [page, setPage] = useState(null);
  const [audible, toggleSound] = useSound(root);
  const arrived = view.name === 'contact';
  const nextTitle = [
    '',
    'Scroll to explore',
    'Inside the screen',
    ...SKILLS.map((s) => s.name),
    'Selected work',
    ...PROJECTS.map((p) => p.name),
    ...path.map((p) => p.name),
    'Contact',
  ][view.next];
  function jump(to) {
    setPage(null);
    requestAnimationFrame(() => seek(to));
  }
  if (status === 'failed')
    return (
      <div className="classic-mode">
        <header id="topbar">
          <span>Classic view</span>
          <a href="/city">Try the city</a>
        </header>
        {children}
      </div>
    );
  return (
    <>
      <div
        className={styles.track}
        ref={root}
        data-intro={status}
        style={{ '--screens': LENGTH }}
        data-chapter={view.name}
      >
        <div className={styles.screen}>
          <div className={styles.canvas} aria-hidden="true" ref={host} />
          <div className={styles.vignette} />
          <header className={styles.header}>
            <button className={styles.brand} onClick={() => seek(0)} aria-label="Hamza, return to intro">
              <svg width="35" height="28" viewBox="0 0 35 28" fill="currentColor" aria-hidden="true">
                <path d="M6 0H15L12.6 10.6H21.7L24 0H33L27 28H18L20.2 17.4H11.1L8.9 28H0Z" />
              </svg>
              Hamza
            </button>
            <nav className={styles.chapters} aria-label="3D chapters">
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
            Loading
          </div>
          <div className={styles.opening}>
            <h1>
              Creative <em>Developer</em>
            </h1>
          </div>
          <div className={styles.shade} aria-hidden="true" />
          <section className={styles.copy} aria-label="Current chapter">
            <Caption journey={journey} go={setPage} />
          </section>
          <span ref={tag} className={styles.tag} aria-hidden="true">
            {SKILLS[view.area]?.tools[active]?.name}
          </span>
          {arrived && (
            <span ref={place} className={styles.place} aria-hidden="true">
              Rabat, Morocco
            </span>
          )}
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
            <a className={styles.skip} href="/classic">
              Classic view <Arrow />
            </a>
          </footer>
          <div className={styles.progress} />
        </div>
        {page != null && <Index page={page} go={setPage} jump={jump} close={() => setPage(null)} />}
      </div>
      <noscript>
        <style>{'[data-intro]{display:none}'}</style>
        {children}
      </noscript>
    </>
  );
}
