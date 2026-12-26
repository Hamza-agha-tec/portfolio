// Exhibit colors and sample graphs are illustrative. Portfolio facts come from the original project list.
export const PROJECTS = [
  {
    name: 'Lifium',
    category: 'Productivity',
    color: '#13615c',
    tools: ['Flutter', 'Supabase', 'Next.js'],
    description:
      'A cross-platform productivity app with a Flutter client and a web companion. Work continues offline and changes sync when the connection returns.',
    preview: 'Offline workspace',
    samples: ['Sketch the flow', 'Build the mobile view', 'Sync changes'],
  },
  {
    name: 'Quant Lab',
    category: 'Financial data',
    color: '#354677',
    tools: ['Backtesting', 'Signal analysis'],
    description:
      'A trading strategy lab I built with a partner for the Trading Intelligent course. We used historical time series to test strategies and study trading signals.',
    preview: 'Strategy backtest',
    samples: [25, 36, 34, 60, 45, 50, 68, 51, 65, 78, 64, 89],
  },
  {
    name: 'IoT dashboard',
    category: 'Live monitoring',
    color: '#ac482b',
    tools: ['Data collection', 'Visualization'],
    description:
      'A collection pipeline and live dashboard for the Internet of Things module. Simulated devices send readings through the pipeline so the dashboard can run without physical sensors.',
    preview: 'Device streams',
    samples: [33, 52, 79, 45, 66, 38, 86, 72, 63, 48],
  },
  {
    name: 'Campus delivery robot',
    category: 'Pathfinding',
    color: '#5a4185',
    tools: ['Python', 'NetworkX'],
    description:
      'A route planning experiment on a real campus graph. I compared Dijkstra, A*, Bellman-Ford and Floyd-Warshall to explore how each algorithm finds a path through campus.',
    preview: 'Campus route',
    samples: ['Library', 'Lab', 'Main gate'],
  },
  {
    name: 'ArtiShop',
    category: 'DevOps',
    color: '#20587b',
    tools: ['Git', 'Makefile'],
    description:
      'A Git workflow and Makefile build pipeline for a three-person DevOps team. The focus was on coordinating contributions and making builds repeatable.',
    preview: 'Build pipeline',
    samples: ['Checkout', 'Build', 'Package'],
  },
];
