# portfolio-city

Personal portfolio for Hamza, built as a small 3D city you can orbit, walk
through, and step inside. There is also a plain scrolling version of exactly
the same content. The root route runs a scroll-controlled introduction. The walkable app lives at /city and the HTML portfolio at /classic. Narrow screens visiting direct section links start in Classic view unless a visitor has saved a preference.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
```

## The one idea to preserve

**The 3D is navigation. The content is HTML.** Nothing that matters is rendered
as 3D text. If WebGL fails, if someone is on a phone, if a crawler visits, the
portfolio still reads correctly. Any change that puts real content inside the
scene breaks this and should be rejected. Interior exhibits are props that
*open* the HTML panel; they never hold the content themselves.

## Exploring the city

Visitors to /city start in third person on the plaza. The map can take them to a building or an orbit view. Interiors are separate scenes. All three modes share one renderer. See README.md for desktop and touch controls.

## File map

| Path | Role |
| --- | --- |
| `content/districts.js` | Shared district copy and contact email. |
| `content/projects.js` | Project catalog and mock exhibit data. |
| `lib/city/plan.js` | Lot positions, walking bounds and map coordinates. |
| `lib/city/scene.js` | Orchestrator: renderer, exterior scene, camera, the three modes, picking. |
| `lib/city/env.js` | Sky canvas, hemisphere light, sun and fog. |
| `lib/city/textures.js` | Procedural canvas textures + height-to-normal-map conversion. No image assets in the repo. |
| `lib/city/materials.js` | Glass reflections and shared surface materials. |
| `lib/city/world.js` | Plaza, traffic, pedestrians, ocean and collision footprint. |
| `lib/city/streets.js` | Neighborhood facades, planting, street lights and benches. |
| `lib/city/geometry.js` | Modeling helpers and static mesh batching. |
| `lib/city/character.js` | Local GLB rigs, blended gait and jumping for the player, and pedestrians. |
| `lib/city/architecture.js` | Rounded slabs, lobbies, signs and posters. |
| `lib/city/museum.js` | Museum exterior and gallery displays. |
| `lib/city/buildings.js` | Exterior registry and five other buildings. Each builder returns a door anchor. |
| `lib/city/interiors.js` | One scene per building, built lazily on first entry. |
| `lib/city/controls.js` | Camera-relative movement, jump, third-person camera collision and first-person view. |
| `lib/city/models.js` | `.glb` slots for replacing generated exteriors. |
| `components/Introduction.js` | Chapter controls, tool captions, contact details and HTML portfolio dialogs. |
| `components/useJourney.js` | Scroll position, keyboard and pointer input, render lifecycle. |
| `components/useSound.js` | The sound switch. Creates the audio in the click, follows the scroll position, pauses in hidden tabs. |
| `lib/intro/` | Scroll timeline, chrome H, skyline, apartment, skill stations, and the project and journey miniatures (modeled in `miniatures.js`, lit by `finish.js`, staged and filmed by `gallery.js`). The shaft into the exhibition is `tunnel.js`, `swarm.js` turns one exhibit into the next, and `hall.js` holds the hall and the holographic grid. `lens.js` adds glow, soft focus and grain to the finished frame, by the values in `mood.js`. `score.js` maps the scroll to sound levels and cues, and `sound.js` plays them. The ending is the climb (`ascent.js`) and the Earth (`earth.js`, with maps painted by `chart.js` from the packed coastlines in `atlas.js`). The intro has its own lazy renderer, which builds the place a visitor is heading for first. |
| `content/skills.js` | Tool names and notes in the order of the models in `lib/intro/stations.js`. |
| `components/CityShell.js` | Owns view mode, selected district, HUD. Client. |
| `components/CityCanvas.js` | Mounts/disposes the scene. Must not remount on navigation. |
| `components/ClassicView.js` | Server component. The plain portfolio. Always in the HTML. |
| `app/[section]/page.js` | Real routes `/about`, `/projects`, … for direct entry and SEO. |

## Decisions already made — do not undo without a reason

- **Not react-three-fiber.** Build-once geometry, not re-rendering UI. Keep the
  `lib/city` modules imperative.
- **Navigation uses `history.pushState`, not the Next router.** Routing remounts
  `CityCanvas` and rebuilds the entire city on every click. The routes in
  `app/[section]` exist so a shared link or a crawler lands correctly.
- **Interiors are separate scenes**, not rooms hidden inside the exterior. The
  city costs nothing while you are inside, and the interior costs nothing until
  you walk in. They are built on first entry and cached.
- **Time steps** are split into short intervals to keep walking and collisions consistent across frame rates.
- **All textures are generated at runtime** into canvases. Surface detail comes
  from `normalFromHeight`, not from image files.
- **Classic view is server-rendered and always present**, hidden by CSS.
- **The intro is a pure function of scroll.** Camera, light, transitions and sound levels
  are all read from the scroll position, so everything runs backwards when a visitor
  scrolls up. Do not start timed animations from a scroll event.
- **Later intro chapters are built in small steps** (`shaders` and `warm` in
  `lib/intro/renderer.js`). Yield `finished()` after heavy GPU work, or several steps
  land in one frame and the page stutters.
- **Sound is synthesized and off on every visit.** No audio files, and nothing is loaded
  or created before the visitor clicks **Sound**.
- **Mobile and no-WebGL default to classic.** Remembered in `localStorage`
  under `pc.view`.
- **Lighting.** The scroll intro uses a night palette and the walkable waterfront uses a sunset palette.

## Swapping in real models

The exteriors are procedural. To replace one with a custom GLB, follow these steps.

1. Put the file in `public/models/`.
2. Set its slot in `lib/city/models.js`:
   ```js
   about: { url: '/models/studio.glb', fit: { scale: 1.4, y: 0, rotY: 0 } }
   ```

The loader replaces the generated meshes inside the pickable landmark group and applies shadows. Districts convert one at a time. **Door anchors come from
`buildings.js`, not from the model** — if a replacement model's entrance is
somewhere else, update the `door` vector and the lot and collision dimensions. The project museum uses `museum.js`.

The three character rigs are bundled under `public/models`. See `CREDITS.md` there for their provenance.

## Verification and limitations

- Run `npm test` and `npm run build`. Test camera movement, entering and leaving buildings, touch controls, direct links and Classic view in a browser.
- The gallery uses illustrative data. Keep the mockup labels until real material replaces it.
- Movement uses flat-floor collision boxes. Jumping does not allow climbing buildings.
- The email form opens a local draft. It does not deliver messages through a server.
- Check performance on physical devices before publishing.

## Conventions

- JavaScript, not TypeScript. Keep it that way unless converting the whole tree.
- `@/` is the project root (see `jsconfig.json`).
- Keep `lib/city/*` free of React and of DOM ids — the scene receives its
  container and reports back through handlers.
