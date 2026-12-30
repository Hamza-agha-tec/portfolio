# portfolio

Personal portfolio for Hamza: one scroll-controlled 3D introduction at `/`. The six section
routes, such as `/projects`, open it at the matching chapter. A plain HTML version of the
same content replaces it when 3D cannot run. An earlier walkable city (`/city`) and Classic
page (`/classic`) were removed on request. Both URLs redirect to `/`.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # scene, camera and quality checks
npm run test:browser   # the running site in Chrome, about two minutes
```

## The one idea to preserve

**The 3D is navigation. The content is HTML.** Nothing that matters is rendered
as 3D text. If WebGL fails, if someone is on a phone, if a crawler visits, the
portfolio still reads correctly. Any change that puts real content inside the
scene breaks this and should be rejected. Models only lead to the HTML panels; they never
hold the content themselves.

## File map

| Path | Role |
| --- | --- |
| `content/sections.js` | The six sections: titles, copy, search descriptions and contact email. |
| `content/projects.js` | Project catalog and mock exhibit data. |
| `content/journey.js` | The three sheets of the printer: university, team projects and freelance work. |
| `components/Introduction.js` | Chapter controls, tool captions, contact details and HTML portfolio dialogs. |
| `components/Desktop.js` | Hamza OS, the desktop inside the display: icons, windows, taskbar and terminal in HTML. `Wallpaper.js` paints its background. The windows show `Panel.js`. |
| `components/Menu.js` | The full-screen numbered menu. Its lines are `chapters` in `Introduction.js`, in the order of `section` in `useJourney.js`. |
| `components/useJourney.js` | Scroll position, keyboard and pointer input, render lifecycle, recovery from a lost graphics context. |
| `components/useSound.js` | The sound switch. Creates the audio in the click, follows the scroll position, pauses in hidden tabs. `noise.js` is how any part of the page asks for a sound effect: `noise(name)` does nothing while the sound is off. |
| `lib/intro/` | Scroll timeline, the opening desk, skill stations, and the project and journey miniatures (modeled in `miniatures.js`, lit by `finish.js`, staged and filmed by `gallery.js`). The desk is `retro.js` (camera, shadows, what moves) with the models from `computer.js`, `desk.js` and `foliage.js`, all merged into few meshes by `solid.js` and drawn with the one material in `surfaces.js`. `haze.js` adds the dust and the steam. What a visitor does there is `play.js` (disks, keys, power button, without DOM or 3D), and `touch.js` finds what they point at. What the display shows is `boot.js`. `screen.js` draws it (glass, scan lines) with the characters in `terminal.js` and the large title in `letters.js`, and `shards.js` breaks it into pixels on the way through. `monogram.js` is the letter H used inside the processor and the hall. The shaft into the exhibition is `tunnel.js`. The projects are floppy disks (`archive.js`, which also draws the wooden desk below them) and the journey comes out of a dot-matrix printer (`printer.js`). Their 3D previews stand in the room of `gallery.js`, where `swarm.js` turns one exhibit into the next and `hall.js` holds the columns and the green grid. `lens.js` adds glow, soft focus and grain to the finished frame, by the values in `mood.js`, and `quality.js` lowers its cost and the resolution on slow devices. `score.js` maps the scroll to sound effects, `boot.js` and `play.js` tell what the computer does by itself, and `sound.js` plays all of it. The ending is the desk of the opening again, with the letter in `mail.js`. The intro has its own lazy renderer, which builds the place a visitor is heading for first. |
| `content/skills.js` | Tool names and notes in the order of the models in `lib/intro/stations.js`. |
| `components/Fallback.js` | Server component. The plain HTML portfolio. Always in the page source, visible only without WebGL or JavaScript. |
| `components/Panel.js` | The content of the section and project dialogs. |
| `app/[section]/page.js` | `/about`, `/projects`, … for shared links and SEO. Opens the introduction at `PLACES` in `lib/intro/timeline.js`. |
| `app/fonts/` | Fraunces Bold for headings (`--display`), Geist Bold for copy (`--text`) and Departure Mono for the header, menu and footer (`--retro`), with their licenses. Loaded in `app/layout.js`. |

## Decisions already made — do not undo without a reason

- **Not react-three-fiber.** Build-once geometry, not re-rendering UI. Keep the
  `lib/intro` modules imperative.
- **All textures are generated at runtime** into canvases. There are no
  image files in the repo apart from the icon.
- **The intro is a pure function of scroll.** Camera, light, transitions and sound levels
  are all read from the scroll position, so everything runs backwards when a visitor
  scrolls up. Do not start timed animations from a scroll event.
- **Every intro chapter is built in small steps,** the desk too. The builders are generators, and
  `shaders` and `warm` in `lib/intro/renderer.js` give them to the GPU part by part. Call `finished()`
  before the `yield` after heavy GPU work, or several steps land in one frame and the page stutters.
- **The shaders of the desk come first.** `early` in `renderer.js` starts the slowest ones before the
  models exist, and `opened()` keeps the other chapters away from the GPU until the desk is there.
  Without both the first picture comes about 0.3 seconds later.
- **Never rely on the order in which things are created.** Three.js draws solid parts in the order of
  their materials. Where it matters, set `renderOrder`, as for the display in `screen.js`.
- **Nothing is drawn behind Hamza OS** (`covered` in `renderer.js`), because it hides the whole picture.
- **Only a software renderer keeps its last picture** (`create` in `renderer.js`). Without a
  graphics card Chrome shows an empty canvas now and then while chapters are built. Keeping the
  picture prevents it, but costs a copy of every frame, so other devices do without.
- **`smoothstep` needs rising edges.** Write `1.-smoothstep(a,b,x)` for a falling one. The
  reversed form is undefined in GLSL. A test checks this.
- **The stage is `100lvh` high,** the screen is `100dvh`, so the canvas keeps its size while the
  address bar of a phone slides. Labels placed over models use `vw` and `vh` to match it.
- **The loader is part of the page source.** The title and header are readable before any
  JavaScript runs. Do not hide them until the scene is ready.
- **Sound is effects only, synthesized, and off on every visit.** The owner asked for no
  background music, so it is silent while nothing moves. No audio files, and nothing is
  loaded or created before the visitor clicks **Sound**.
- **The fallback is not linked anywhere.** It appears by itself when WebGL fails or JavaScript
  is off. Phones get the 3D introduction.
- **The opening is a warm desk at the end of the day,** after a picture the owner approved. The
  shadows of its fixed models are drawn once. Only a moving disk draws its own again. The motherboard
  behind the display is green, copper and amber (`data-board` on the track). `DESK` in `timeline.js`
  is where the page colors change (`data-desk` on the track, also set in the page source).
- **No night city, no neon.** The owner asked for the old city design to go. Every chapter, dialog and
  the plain page use the warm browns, creams, ambers and phosphor greens of the desk and the motherboard.
  Do not bring back violet, navy or cyan as a theme. The flight over the city and the Earth were removed too.
- **The ending leads back to the desk.** From `LEAVE` to `DEPART` the visitor comes out through the
  display, and `deskCamera` in `retro.js` runs the way in backwards. It is dusk there (`late` in
  `surfaces.js`, `data-evening` on the track). **Shut down** returns to the start with the computer off.
- **The camera goes straight into the display.** `GLASS` in `computer.js` must fill the frame
  before `INSIDE`, at every screen shape. A test checks this.
- **The desk leads to the HTML panels too.** A disk opens the panel with its name (`DISKS` in
  `retro.js`). Every part a visitor can use also has a real button in `Things`
  (`Introduction.js`), which the keyboard and screen readers use. It ends at `REACH` in `play.js`.
- **Each screen shape has its own place for the disks** (`rests` in `desk.js`), and `flight` takes
  them over the keyboard into the drive. Tests check that they stay in view and touch nothing.
- **A computer which is off never blocks the way.** Scrolling on starts it (`waking` in `play.js`).
- **Hamza OS is HTML over the scene,** at the stop `DESKTOP` in `timeline.js`. It exists only there, so its
  windows start again on every visit. They never change places in the page. Only `zIndex` brings
  one to the front, because an element which moves loses the click or drag that raised it. The header
  and footer are hidden there, so its bars need the menu, the sound switch and a way on.
- **What the display shows is a function of time.** `boot(t)` in `boot.js` returns the whole picture
  for any second after the arrival. Scrolling moves it ahead, and reduced motion shows the finished
  title with a steady block. The text there is decoration, so nothing may be readable only there.
- **The title in the loader and on the display is one drawing,** `letters.js`. The heading for screen
  readers and crawlers is the hidden `h1` in `Introduction.js`.
- **The loader draws the same computer at the same place** (`Outline` in `Menu.js`, `--outline`
  and `--middle` in the CSS), so the scene fades in over it. Move the opening camera and the
  drawing together.

## Verification and limitations

- Run `npm test` and `npm run build`, then `npm run test:browser` against the built site. It covers scrolling both ways, the dialogs, direct links, a phone size, reduced motion, a lost context and the fallback. Look at the pictures yourself, because it does not judge them.
- The gallery uses illustrative data. Keep the mockup labels until real material replaces it.
- The email form opens a local draft. It does not deliver messages through a server.
- Check performance on physical devices before publishing.

## Conventions

- JavaScript, not TypeScript. Keep it that way unless converting the whole tree.
- `@/` is the project root (see `jsconfig.json`).
- Keep `lib/intro/*` free of React and of DOM ids — the scene receives its container.
