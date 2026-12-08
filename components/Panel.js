'use client';

import { byId } from '@/content/districts';

export default function Panel({ section, onClose }) {
  const d = section ? byId(section) : null;
  return (
    <aside id="panel" className={d ? 'open' : ''} aria-live="polite" aria-label="District detail">
      <div className="inner">
        <button className="btn" id="panelClose" type="button" onClick={onClose}>
          Close
        </button>
        {d && (
          <div>
            <p className="p-kicker">{d.kicker}</p>
            <h2>{d.title}</h2>
            <div dangerouslySetInnerHTML={{ __html: d.html }} />
          </div>
        )}
      </div>
    </aside>
  );
}
