// Single source of truth for both the 3D city and the classic page.
// Edit copy here only. `html` is trusted, authored markup.

export const DISTRICTS = [
  {
    id:'about', place:'The Riad', label:'About', kicker:'District 01 — The Riad',
    title:'Hamza, developer in Rabat',
    angle:0, tone:0xd9b48a,
    html:`
      <p>I build web and mobile products end to end, usually alone: Go on the backend, Next.js on the web, Flutter on the phone, Supabase holding it together.</p>
      <p>Right now I split my time between a master's in software and decision engineering and freelance client work. Those two feed each other more than I expected — coursework pushes me into unfamiliar territory, clients teach me to ship.</p>
      <ul>
        <li><strong>Based in</strong> Morocco, working with clients remotely</li>
        <li><strong>Comfortable owning</strong> architecture, API, UI and deployment</li>
        <li><strong>Interested in</strong> data-heavy products and tooling</li>
      </ul>`
  },
  {
    id:'projects', place:'The Workshop', label:'Projects', kicker:'District 02 — The Workshop',
    title:'Things I have built',
    angle:1, tone:0xb9775a,
    html:`
      <p>A mix of product work and coursework I took further than required.</p>
      <ul>
        <li><strong>Lifium</strong> — cross-platform productivity app. Flutter client, Supabase backend, Next.js web companion. Offline-first with sync on reconnect.</li>
        <li><strong>Quant Lab</strong> — trading strategy lab built in a pair for the Trading Intelligent course. Backtesting and signal analysis over historical series.</li>
        <li><strong>IoT dashboard</strong> — collection pipeline and live dashboard for the Internet of Things module, with simulated device streams instead of physical sensors.</li>
        <li><strong>Campus delivery robot</strong> — Dijkstra, A*, Bellman-Ford and Floyd-Warshall compared on a real campus graph in networkx.</li>
        <li><strong>ArtiShop</strong> — Git workflow and Makefile build pipeline for a three-person DevOps team.</li>
      </ul>
      <p>Each of these deserves a real case study: the constraint, the first wrong approach, the numbers. That is the next thing to write.</p>`
  },
  {
    id:'skills', place:'The Observatory', label:'Skills', kicker:'District 03 — The Observatory',
    title:'What I work with',
    angle:2, tone:0x6f93a3,
    html:`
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
      </ul>`
  },
  {
    id:'freelance', place:'The Souk', label:'Freelance', kicker:'District 04 — The Souk',
    title:'Client work',
    angle:3, tone:0xc98f4a,
    html:`
      <p>I take freelance work on Fiverr, mostly web and mobile builds for small teams and founders who need one developer to carry a whole feature.</p>
      <ul>
        <li><strong>Typical job</strong> — a working app or a well-defined slice of one, not a mockup</li>
        <li><strong>How I work</strong> — scope in writing, short feedback loops, you own the code</li>
        <li><strong>Good fit</strong> — MVPs, dashboards, internal tools, Supabase-backed products</li>
      </ul>
      <p>Replace this with two or three client outcomes once you can describe them: what they needed, what shipped, what it changed.</p>`
  },
  {
    id:'education', place:'The Academy', label:'Education', kicker:'District 05 — The Academy',
    title:'Study',
    angle:4, tone:0x8e9a86,
    html:`
      <ul>
        <li><strong>Master 1, IDLD</strong> — Ingénierie de Développement Logiciel et Décisionnel, Université Mohammed V, Faculté des Sciences de Rabat</li>
        <li><strong>Coursework</strong> — DevOps, business intelligence and big data, graph theory, IoT, intelligent trading</li>
      </ul>
      <p>The decision-engineering half of the program is the part I lean on most: it pushes me toward products where the data is the hard problem, not the interface.</p>`
  },
  {
    id:'contact', place:'The Lighthouse', label:'Contact', kicker:'District 06 — The Lighthouse',
    title:'Get in touch',
    angle:5, tone:0xe0cdb0,
    html:`
      <p>Open to freelance projects and to internships or junior roles, including remote work with teams outside Morocco.</p>
      <ul>
        <li><strong>Email</strong> — add your address here</li>
        <li><strong>Fiverr</strong> — add your profile link</li>
        <li><strong>GitHub</strong> — add your profile link</li>
        <li><strong>LinkedIn</strong> — add your profile link</li>
      </ul>
      <p>Links are left blank on purpose. Fill them in before you share this anywhere.</p>`
  }
];

export const DISTRICT_IDS = DISTRICTS.map((d) => d.id);
export const byId = (id) => DISTRICTS.find((d) => d.id === id) || null;
