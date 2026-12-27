// The six areas of the scroll introduction, in the order the camera visits them.
// The Skills panel and the HTML fallback list the same text. Each tool matches a
// model in lib/intro/stations.js, so keep their order the same in both files.
export const SKILLS = [
  {
    id: 'frontend',
    name: 'Frontend',
    summary: 'Next.js app router, server components, design implementation',
    tools: [
      { name: 'Next.js', note: 'App router and server components.' },
      { name: 'React', note: 'The component layer of my web interfaces.' },
      { name: 'Design implementation', note: 'Designs turned into working pages.' },
    ],
  },
  {
    id: 'backend',
    name: 'Backend',
    summary: 'REST services in Go, auth, storage, row-level security',
    tools: [
      { name: 'Go / Echo', note: 'REST services behind web and mobile apps.' },
      { name: 'Supabase', note: 'Auth, storage and row-level security.' },
    ],
  },
  {
    id: 'mobile',
    name: 'Mobile',
    summary: 'Flutter, offline state and sync',
    tools: [
      { name: 'Flutter / Dart', note: 'The client of Lifium, a cross-platform productivity app.' },
      { name: 'Offline sync', note: 'Work continues offline and syncs when the connection returns.' },
    ],
  },
  {
    id: 'database',
    name: 'Database',
    summary: 'PostgreSQL, with access decided row by row',
    tools: [
      { name: 'PostgreSQL', note: 'Row-level security decides who can read each row.' },
      { name: 'Supabase', note: 'Auth and storage around the database.' },
    ],
  },
  {
    id: 'devops',
    name: 'DevOps',
    summary: 'Containers, a shared Git workflow and repeatable builds',
    tools: [
      { name: 'Makefile', note: 'The build pipeline of ArtiShop, repeatable on every run.' },
      { name: 'Docker', note: 'An app packed together with everything it needs to run.' },
      { name: 'Git', note: 'The branch workflow of a three-person team on ArtiShop.' },
    ],
  },
  {
    id: 'data',
    name: 'Data',
    summary: 'Graph analysis, BI and big data coursework',
    tools: [
      { name: 'NetworkX', note: 'Dijkstra, A*, Bellman-Ford and Floyd-Warshall on a real campus graph.' },
      { name: 'Python / pandas', note: 'Scripts and tables for data analysis.' },
      { name: 'Hadoop / Cloudera', note: 'BI and big data coursework.' },
    ],
  },
];
