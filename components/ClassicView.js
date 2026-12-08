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
            Web and mobile products built end to end with Go, Next.js, Flutter and Supabase.
            Master&rsquo;s student in software and decision engineering, freelancing alongside it.
          </p>
          <ul className="meta">
            <li>Go / Echo</li>
            <li>Next.js</li>
            <li>Flutter</li>
            <li>Supabase</li>
            <li>Morocco</li>
          </ul>
        </div>

        {DISTRICTS.map((d) => (
          <section key={d.id} id={'c-' + d.id}>
            <p className="kicker">{d.place}</p>
            <h2>{d.title}</h2>
            <div dangerouslySetInnerHTML={{ __html: d.html }} />
          </section>
        ))}

        <footer className="c">
          Draft copy throughout. Replace the wording and fill in the links before sharing.
        </footer>
      </div>
    </main>
  );
}
