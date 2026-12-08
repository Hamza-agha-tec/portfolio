# portfolio-city

Personal portfolio for Hamza, built as a small 3D city. Each district is one
section of the portfolio. There is also a plain scrolling version of exactly the
same content, and that version is what most recruiters and all phones will see.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
```

## The one idea to preserve

**The 3D is navigation. The content is HTML.** Nothing that matters is rendered
as 3D text. If WebGL fails, if someone is on a phone, if a crawler visits, the
portfolio still reads correctly. Any change that puts real content inside the
scene breaks this and should be rejected.

## File map

| Path | Role |
| --- | --- |
| `content/districts.js` | **All copy.** Single source for both views. Edit here, nowhere else. |
| `lib/city/scene.js` | The three.js scene: plaza, six districts, camera, picking. Imperative, mounted once. |
| `lib/city/models.js` | `.glb` slots. Set a `url` to swap a placeholder for a real model. |
| `components/CityShell.js` | Owns view mode + selected district. Client. |
| `components/CityCanvas.js` | Mounts/disposes the scene. Must not remount on navigation. |
| `components/ClassicView.js` | Server component. The plain portfolio. Always in the HTML. |
| `components/Panel.js`, `DistrictNav.js` | Overlay UI for the city view. |
| `app/[section]/page.js` | Real routes `/about`, `/projects`, … for direct entry and SEO. |
| `app/globals.css` | All styling. Mode is a class on `<body>`. |

## Decisions already made — do not undo without a reason

- **Not react-three-fiber.** The scene is build-once geometry, not re-rendering
  UI. JSX would add churn and no benefit. Keep `scene.js` imperative.
- **Navigation uses `history.pushState`, not the Next router.** Routing through
  the router remounts `CityCanvas` and rebuilds the entire scene on every click.
  The routes in `app/[section]` exist so a shared link or a crawler lands
  correctly; in-page clicks must not go through them.
- **Classic view is server-rendered and always present**, hidden by CSS. Do not
  make it conditional on JavaScript.
- **Mobile and no-WebGL default to classic**, with an opt-in to 3D. Choice is
  remembered in `localStorage` under `pc.view`.
- **Single theme.** The scene commits to one dusk palette; there is no light
  mode, by choice.

## Swapping in real models

Placeholders are built from rounded primitives in `lib/city/scene.js`. To
replace one:

1. Put the file in `public/models/`.
2. Set its slot in `lib/city/models.js`:
   ```js
   about: { url: '/models/riad.glb', fit: { scale: 1.4, y: 0, rotY: 0 } }
   ```
3. Tune `fit` until it sits on the plaza correctly.

The loader strips the placeholder, applies shadows and re-tags meshes for
click-picking. Districts can be converted one at a time.

Before shipping real models, run them through Draco compression and add
`DRACOLoader` to `scene.js` — uncompressed `.glb` files will dominate load time.

## Known gaps

- Copy in `content/districts.js` is **draft**. Contact links are deliberately
  blank and must be filled before the site is shared.
- Project entries need real case studies: the constraint, the approach that
  failed, the numbers. This matters more than anything in the scene.
- No analytics yet. Supabase is the intended home for visit counts if wanted.
- No tests. The scene is visual; the useful check is `npm run build` plus
  looking at it.

## Conventions

- JavaScript, not TypeScript. Keep it that way unless converting the whole tree.
- `@/` is the project root (see `jsconfig.json`).
- Keep `scene.js` free of React and of DOM ids — it receives its container.
