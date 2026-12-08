# portfolio-city

Personal portfolio for Hamza, built as a small 3D city you can orbit, walk
through, and step inside. There is also a plain scrolling version of exactly
the same content, and that version is what most recruiters and all phones see.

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

## The three modes

| Mode | What it is | How you get there |
| --- | --- | --- |
| `orbit` | Looking at the city from outside. Default. | Start state, Escape, "Back to overview" |
| `walk` | First person on the plaza. | "Walk the city" |
| `inside` | First person in one building's own scene. | "Step inside", or **E** at a door while walking |

Walking uses pointer lock. **E** opens and leaves doors, **WASD** moves,
**Shift** sprints, **Escape** releases the cursor. Clicking an exhibit inside
opens the content panel and releases the cursor so it can be read.

## File map

| Path | Role |
| --- | --- |
| `content/districts.js` | **All copy.** Single source for both views. Edit here, nowhere else. |
| `lib/city/scene.js` | Orchestrator: renderer, exterior scene, camera, the three modes, picking. |
| `lib/city/env.js` | Sky canvas, PMREM environment map, sun, fog. |
| `lib/city/textures.js` | Procedural canvas textures + height-to-normal-map conversion. No image assets in the repo. |
| `lib/city/materials.js` | The shared PBR material library. |
| `lib/city/world.js` | Plaza, ring road, street furniture, instanced skyline. |
| `lib/city/buildings.js` | The six district exteriors. Each returns a door anchor. |
| `lib/city/interiors.js` | One scene per building, built lazily on first entry. |
| `lib/city/controls.js` | `Walker`: pointer-lock look + WASD + AABB collision. |
| `lib/city/models.js` | `.glb` slots for replacing placeholder exteriors. |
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
- **Camera moves are timed against `performance.now()`**, not accumulated frame
  deltas. Accumulating clamped deltas makes the animation crawl on a slow GPU.
- **All textures are generated at runtime** into canvases. Surface detail comes
  from `normalFromHeight`, not from image files.
- **Classic view is server-rendered and always present**, hidden by CSS.
- **Mobile and no-WebGL default to classic.** Remembered in `localStorage`
  under `pc.view`.
- **Single theme.** The scene commits to one dusk palette, by choice.

## Swapping in real models

Exteriors are procedural placeholders. To replace one:

1. Put the file in `public/models/`.
2. Set its slot in `lib/city/models.js`:
   ```js
   about: { url: '/models/riad.glb', fit: { scale: 1.4, y: 0, rotY: 0 } }
   ```

The loader strips the placeholder, applies shadows and re-tags meshes for
picking. Districts convert one at a time. **Door anchors come from
`buildings.js`, not from the model** — if a replacement model's entrance is
somewhere else, update the `door` vector in that builder too.

Run real models through Draco compression and add `DRACOLoader` to `scene.js`
before shipping them, or load time will be dominated by geometry.

## Known gaps

- Copy in `content/districts.js` is **draft**. Contact links are deliberately
  blank and must be filled before the site is shared.
- Project entries need real case studies: the constraint, the approach that
  failed, the numbers. This matters more than anything in the scene.
- **Performance is untested on real hardware.** Shadow map is 1536, several
  point lights are live, and the skyline is one `InstancedMesh`. If frame rate
  is poor, cut shadow-casting point lights in `interiors.js` first.
- **Walk mode has no vertical movement.** The lighthouse spiral stair is
  decoration; you cannot climb it. Floors are flat planes.
- Interior collision is axis-aligned boxes only. Round props are approximated.
- No analytics. No tests; the useful check is `npm run build` plus looking.

## Conventions

- JavaScript, not TypeScript. Keep it that way unless converting the whole tree.
- `@/` is the project root (see `jsconfig.json`).
- Keep `lib/city/*` free of React and of DOM ids — the scene receives its
  container and reports back through handlers.
