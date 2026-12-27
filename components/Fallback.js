import { SECTIONS } from '@/content/sections';

/**
 * Server component. The portfolio as plain HTML, shown only if a browser cannot
 * run the 3D introduction. It is always in the page source for search engines.
 */
export default function Fallback() {
  return (
    <main id="plain">
      <div className="wrap">
        <div className="c-hero">
          <h1>Hamza — developer, Rabat</h1>
          <p className="lede">
            Web and mobile products built end to end with Go, Next.js, Flutter and Supabase. Master&rsquo;s
            student in software and decision engineering, freelancing alongside it.
          </p>
          <ul className="meta">
            <li>Go / Echo</li>
            <li>Next.js</li>
            <li>Flutter</li>
            <li>Supabase</li>
            <li>Morocco</li>
          </ul>
        </div>

        <nav aria-label="Sections">
          {SECTIONS.map((d) => (
            <a href={'#c-' + d.id} key={d.id}>
              {d.label}
            </a>
          ))}
        </nav>
        {SECTIONS.map((d) => (
          <section key={d.id} id={'c-' + d.id}>
            <h2>{d.title}</h2>
            <div dangerouslySetInnerHTML={{ __html: d.html }} />
          </section>
        ))}
      </div>
    </main>
  );
}
