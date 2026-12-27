'use client';

import { useLayoutEffect, useRef } from 'react';
import { CONTACT_EMAIL } from '@/content/sections';
import styles from './Menu.module.css';

const LETTER = 'M6 0H15L12.6 10.6H21.7L24 0H33L27 28H18L20.2 17.4H11.1L8.9 28H0Z';

export function Mark() {
  return (
    <svg width="35" height="28" viewBox="0 0 35 28" fill="currentColor" aria-hidden="true">
      <path d={LETTER} />
    </svg>
  );
}

// The computer of the opening as a line drawing: its monitor, glass, case, drive
// and keyboard. A light runs along the lines.
const MONITOR = [
  'M78 0H531Q553 0 553 24L544 340Q543 361 522 361H88Q67 361 66 340L57 24Q56 0 78 0Z',
  'M150 43Q306 35 462 43Q500 46 500 84V254Q500 292 462 295Q306 302 150 295Q112 292 112 254V84Q112 46 150 43Z',
].join('');
// Upright screens see it from further away, where the keyboard looks smaller.
const VIEWS = [
  'M88 361L64 380L62 448M522 361L545 380L547 448M364 448V402H522V448M376 418H510' +
    'M34 460H577L610 537V552Q610 563 599 563H11Q0 563 0 552V537ZM0 537H610',
  'M88 361L64 380L62 425M522 361L545 380L547 425M364 425V402H522V425M376 418H510' +
    'M51 435H564L582 493V511Q582 522 571 522H41Q30 522 30 511V493ZM30 493H582',
];

export function Outline() {
  return (
    <svg viewBox="0 0 610 563" aria-hidden="true">
      {VIEWS.map((base) => (
        <g key={base}>
          <path d={MONITOR + base} />
          <path d={MONITOR + base} pathLength="100" />
        </g>
      ))}
    </svg>
  );
}

// The full-screen menu. Every line flies to a chapter of the introduction.
export default function Menu({ chapters, current, jump, close, audible, toggleSound, children }) {
  const ref = useRef(null);
  // Closes before the element is removed, so focus returns to the Menu button.
  useLayoutEffect(() => {
    const el = ref.current;
    el.showModal();
    el.querySelector('[aria-current]')?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  // The journey stands still behind an open dialog, so the menu fades first.
  async function leave(then) {
    const el = ref.current;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.inert = true;
      await el.animate({ opacity: [1, 0] }, { duration: 240, easing: 'ease-in', fill: 'forwards' }).finished;
    }
    then();
  }
  return (
    <dialog
      ref={ref}
      className={styles.menu}
      aria-label="Menu"
      onClose={(e) => {
        if (!e.currentTarget.open) close();
      }}
    >
      <header className={styles.top}>
        <button
          className={styles.brand}
          onClick={() => leave(() => jump(0))}
          aria-label="Hamza, return to intro"
        >
          <Mark />
          Hamza
        </button>
        <button className={styles.close} onClick={() => leave(close)} aria-label="Close">
          <svg viewBox="0 0 40 40" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M4 4L36 36M36 4L4 36" />
          </svg>
        </button>
      </header>
      <nav className={styles.list} aria-label="Chapters">
        <ol>
          {chapters.map(([title, position], i) => (
            <li key={title} style={{ '--i': i }}>
              <button
                aria-current={current === i ? 'step' : undefined}
                onClick={() => leave(() => jump(position))}
              >
                <small aria-hidden="true">{String(i + 1).padStart(2, '0')}</small>
                {title}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <footer className={styles.bottom}>
        <a href={'mailto:' + CONTACT_EMAIL}>{CONTACT_EMAIL}</a>
        {children}
        <button onClick={toggleSound} aria-pressed={audible} aria-label="Sound">
          Sound <span>{audible ? 'on' : 'off'}</span>
        </button>
      </footer>
    </dialog>
  );
}
