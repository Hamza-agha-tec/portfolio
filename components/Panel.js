import { useState } from 'react';
import { byId, CONTACT_EMAIL } from '@/content/sections';
import { PROJECTS } from '@/content/projects';

export function ContactDraft({ draft }) {
  function remember(event) {
    const { name, value } = event.target;
    draft.current[name] = value;
  }

  function compose(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const subject = encodeURIComponent(data.get('subject'));
    const body = encodeURIComponent(data.get('message'));
    window.location.href = 'mailto:' + CONTACT_EMAIL + '?subject=' + subject + '&body=' + body;
  }
  return (
    <form onSubmit={compose} className="draft" onChange={remember}>
      <label>
        Subject
        <input name="subject" defaultValue={draft.current.subject} maxLength={100} required />
      </label>
      <label>
        Message
        <textarea name="message" defaultValue={draft.current.message} rows={4} maxLength={900} required />
      </label>
      <small>Review and send your message in your email app.</small>
      <button type="submit" className="btn primary">
        Open email draft
      </button>
    </form>
  );
}

function Demo({ project }) {
  const p = PROJECTS[project];
  const [step, advance] = useState(0);
  const graph = typeof p.samples[0] === 'number';
  const values = graph ? p.samples.map((v, i) => p.samples[(i + step) % p.samples.length]) : p.samples;
  const done = step === values.length;
  const action = [
    'Complete task',
    'Next backtest window',
    'Refresh readings',
    'Move robot',
    'Run next stage',
  ][project];
  return (
    <div className="sample" style={{ backgroundColor: p.color }}>
      <strong>{p.preview}</strong>
      {graph ? (
        <svg viewBox="0 0 300 115" aria-label="Illustrative readings">
          {values.map((v, i) => (
            <rect
              key={i}
              x={i * 24 + 11}
              y={106 - v}
              width={14}
              height={v}
              fill={i === values.length - 1 ? 'white' : '#a5e9dd'}
            />
          ))}
        </svg>
      ) : (
        <ol>
          {values.map((v, i) => (
            <li key={v}>
              {i < step ? '✓ ' : ''}
              {v}
            </li>
          ))}
        </ol>
      )}
      <div aria-live="polite">
        {graph
          ? (project === 1 ? 'Closing value' : 'Latest reading') + ' · ' + values.at(-1)
          : done
            ? ['Ready to sync', '', '', 'Delivery complete', 'Build complete'][project]
            : step + ' / ' + values.length}
      </div>
      <button
        className="btn"
        onClick={() => advance(graph ? (step + 1) % values.length : done ? 0 : step + 1)}
      >
        {!graph && done ? 'Reset demo' : action}
      </button>
      <small>Illustrative mockup</small>
    </div>
  );
}

function Exhibit({ titleId, project, select }) {
  const p = PROJECTS[project];
  return (
    <>
      <h2 id={titleId}>{p.name}</h2>
      <Demo key={project} project={project} />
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

export default function Panel({ titleId = 'dialog-title', section, project, select, draft }) {
  const d = byId(section);
  if (section === 'projects' && project != null)
    return <Exhibit titleId={titleId} project={project} select={select} />;
  return (
    <>
      <h2 id={titleId}>{d.title}</h2>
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
      {section === 'contact' && <ContactDraft draft={draft} />}
    </>
  );
}
