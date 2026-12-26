import { PROJECTS } from './projects.js';

// Single source of truth for both the 3D city and the classic page.
// The museum catalog lives in projects.js. `html` is trusted, authored markup.

export const CONTACT_EMAIL = 'hamza@exampl.com';

export const DISTRICTS = [
  {
    id: 'about',
    place: 'The Studio',
    label: 'About',
    title: 'Hamza, developer in Rabat',
    html: `
      <p>I build web and mobile products end to end, usually alone: Go on the backend, Next.js on the web, Flutter on the phone, Supabase holding it together.</p>
      <p>Right now I split my time between a master's in software and decision engineering and freelance client work. Those two feed each other more than I expected — coursework pushes me into unfamiliar territory, clients teach me to ship.</p>
      <ul>
        <li><strong>Based in</strong> Morocco, working with clients remotely</li>
        <li><strong>Comfortable owning</strong> architecture, API, UI and deployment</li>
        <li><strong>Interested in</strong> data-heavy products and tooling</li>
      </ul>`,
  },
  {
    id: 'projects',
    place: 'Project Museum',
    label: 'Projects',
    title: 'Projects',
    html:
      '<ul>' +
      PROJECTS.map((p) => '<li><strong>' + p.name + '</strong> &mdash; ' + p.description + '</li>').join('') +
      '</ul>',
  },
  {
    id: 'skills',
    place: 'Tech Lab',
    label: 'Skills',
    title: 'What I work with',
    html: `
      <p>Depth first in a small stack, rather than a logo wall.</p>
      <ul class="tags">
        <li>Go / Echo</li><li>Next.js</li><li>React</li><li>Flutter / Dart</li>
        <li>Supabase</li><li>PostgreSQL</li><li>Docker</li><li>Git</li>
        <li>Python</li><li>pandas</li><li>networkx</li><li>Hadoop / Cloudera</li>
      </ul>
      <ul>
        <li><strong>Backend</strong> — REST services in Go, auth, storage, row-level security</li>
        <li><strong>Frontend</strong> — Next.js app router, server components, design implementation</li>
        <li><strong>Mobile</strong> — Flutter, offline state and sync</li>
        <li><strong>Data</strong> — BI and big data coursework on the Cloudera stack</li>
      </ul>`,
  },
  {
    id: 'freelance',
    place: 'Workspace',
    label: 'Freelance',
    title: 'Client work',
    html: `
      <p>I take freelance work on Fiverr, mostly web and mobile builds for small teams and founders who need one developer to carry a whole feature.</p>
      <ul>
        <li><strong>Typical job</strong> — a working app or a well-defined slice of one, not a mockup</li>
        <li><strong>How I work</strong> — scope in writing, short feedback loops, you own the code</li>
        <li><strong>Good fit</strong> — MVPs, dashboards, internal tools, Supabase-backed products</li>
      </ul>`,
  },
  {
    id: 'education',
    place: 'City Campus',
    label: 'Education',
    title: 'Study',
    html: `
      <ul>
        <li><strong>Master 1, IDLD</strong> — Ingénierie de Développement Logiciel et Décisionnel, Université Mohammed V, Faculté des Sciences de Rabat</li>
        <li><strong>Coursework</strong> — DevOps, business intelligence and big data, graph theory, IoT, intelligent trading</li>
      </ul>
      <p>The decision-engineering half of the program is the part I lean on most: it pushes me toward products where the data is the hard problem, not the interface.</p>`,
  },
  {
    id: 'contact',
    place: 'The Lookout',
    label: 'Contact',
    title: 'Get in touch',
    html: `
      <p>Open to freelance projects and to internships or junior roles, including remote work with teams outside Morocco.</p>
      <p><a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></p>`,
  },
];

export const DISTRICT_IDS = DISTRICTS.map((d) => d.id);
export const byId = (id) => DISTRICTS.find((d) => d.id === id) || null;
