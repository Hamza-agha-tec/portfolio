import { byId, CONTACT_EMAIL } from '@/content/districts';
import { PROJECTS } from '@/content/projects';

function ContactDraft() {
  function compose(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const subject = encodeURIComponent(data.get('subject'));
    const body = encodeURIComponent(data.get('message'));
    window.location.href = 'mailto:' + CONTACT_EMAIL + '?subject=' + subject + '&body=' + body;
  }
  return (
    <form onSubmit={compose} className="draft">
      <label>
        Subject
        <input name="subject" maxLength={100} required />
      </label>
      <label>
        Message
        <textarea name="message" rows={4} maxLength={900} required />
      </label>
      <small>Review and send your message in your email app.</small>
      <button type="submit" className="btn primary">
        Open email draft
      </button>
    </form>
  );
}

function Exhibit({ project, select }) {
  const p = PROJECTS[project];
  return (
    <>
      <h2 id="dialog-title">{p.name}</h2>
      <div className="sample" style={{ backgroundColor: p.color }}>
        <strong>{p.preview}</strong>
        {typeof p.samples[0] === 'number' ? (
          <svg viewBox="0 0 300 115" aria-label="Illustrative readings">
            {p.samples.map((value, i) => (
              <rect key={i} x={i * 24 + 11} y={106 - value} width="12" height={value} fill="#a5e9dd" />
            ))}
          </svg>
        ) : (
          <ol>
            {p.samples.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        )}
        <small>Illustrative mockup</small>
      </div>
      <p>{p.description}</p>
      <ul className="tags">
        {p.tools.map((tool) => (
          <li key={tool}>{tool}</li>
        ))}
      </ul>
      <button className="btn primary" onClick={() => select((project + 1) % PROJECTS.length)}>
        Next exhibit
      </button>
      <button className="btn" onClick={() => select(null)}>
        All projects
      </button>
    </>
  );
}

export default function Panel({ section, project, select, enter, inside }) {
  const d = byId(section);
  if (section === 'projects' && project != null) return <Exhibit project={project} select={select} />;
  return (
    <>
      <h2 id="dialog-title">{d.title}</h2>
      {section === 'projects' ? (
        <nav className="projects">
          {PROJECTS.map((p, i) => (
            <button key={p.name} onClick={() => select(i)}>
              <span>
                {p.name}
                <small>{p.category}</small>
              </span>
            </button>
          ))}
        </nav>
      ) : (
        <div dangerouslySetInnerHTML={{ __html: d.html }} />
      )}
      {section === 'contact' && <ContactDraft />}
      {!inside && (
        <button className="btn primary" onClick={() => enter(section)}>
          Enter {d.place}
        </button>
      )}
    </>
  );
}
