import { DISTRICTS } from '@/content/districts';

/**
 * Server component. Always in the HTML, hidden by CSS when the city is active,
 * so the portfolio is readable without JavaScript and indexable by search.
 */
export default function ClassicView() {
  return (
    <main id="classic">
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
          {DISTRICTS.map((d) => (
            <a href={'#c-' + d.id} key={d.id}>
              {d.label}
            </a>
          ))}
        </nav>
        {DISTRICTS.map((d) => (
          <section key={d.id} id={'c-' + d.id}>
            <h2>{d.title}</h2>
            <div dangerouslySetInnerHTML={{ __html: d.html }} />
          </section>
        ))}
      </div>
    </main>
  );
}
