# portfolio-city

A developer portfolio built as a small 3D city, with a full plain-HTML version
of the same content.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Click a building, or use "Classic view" to see the
ordinary page. Phones and browsers without WebGL get the plain version by
default.

- All copy lives in `content/districts.js`.
- 3D model slots live in `lib/city/models.js`.
- Architecture notes and decisions: `CLAUDE.md`.

Next.js 14, React 18, three.js 0.160.
