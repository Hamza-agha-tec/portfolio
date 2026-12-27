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

// The same letter as a line, with a light running along it.
export function Outline() {
  return (
    <svg viewBox="0 0 33 28" aria-hidden="true">
      <path d={LETTER} />
      <path d={LETTER} pathLength="100" />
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
