# Hamza · Interactive portfolio

## Scroll introduction

Open `/` and scroll or swipe in either direction. It starts at a wooden desk with a beige computer from around 1990, in warm light through the blinds. The computer starts, checks its memory and types "Creative Developer" on its green display. The desk can be used: a click on a floppy disk puts it into the drive and opens **Projects** or **Skills**, the power button switches the computer off and on, and the keys go down under the mouse and with the real keyboard. The camera moves in, **More about me** opens Hamza's profile, and the way on leads through **Hamza OS** to a processor above a green motherboard. The processor opens to expose its six cores. Copper traces lead to six plug-in cards, one per skill area. The lit LED on each card matches its slot number. Beyond **Selected work**, the camera travels through the processor to five labelled floppy disks. Scroll to lift a disk from the stack, or select its number. Click the disk or **Open demo** to run its illustrative mockup. **3D preview** shows the animated miniature, and **Back to disk** returns to the label. Moving to another project closes the preview. After the last disk, scrolling feeds three illustrated pages through a dot-matrix printer. **Journey** connects university study, team projects and freelance work. Click the printer or use the text action to open the matching details. **3D preview** opens each miniature and **Back to printer** returns to the sheet. The three milestones are thematic and do not imply employment dates. After them the visitor bursts out of the display again, back at the same desk at dusk. The display announces one new message, and an airmail envelope flies out of it and unfolds. Click the letter or **Write email** to open **Hamza Mail**. It shares the subject and message with the desktop contact window until the page is reloaded. Visitors can also copy the address. **Shut down** returns to the desk and switches the monitor off. Use the power button to restart, or choose **Back to start** at Contact to replay the trip with the computer on.

- Use the footer arrows, Page Up and Page Down, or the left and right arrow keys to move between stops. The header and the full-screen **Menu** offer direct jumps. The menu marks the current chapter.
- In Hamza OS, open an icon or use Start. Drag a title bar to move a window, minimize it to the taskbar or press Escape inside it to close it. The simulated terminal accepts `help`, `ls`, `whoami`, `email`, `clear` and app names such as `projects`. The taskbar also has the sound switch and a power button, which returns to the desk and switches the computer off. Leaving the desktop resets its windows.
- At the desk, point at a disk to see where it leads, or type `projects` or `skills` and press Enter. With the Tab key the same parts are normal buttons. On a touch screen their names are always shown. Someone who scrolls on in front of a computer which is off starts it again.
- At a station, hover over a model or focus a tool name to read its description. Click or tap to pin it. Escape clears the selection. The six bars above the heading jump between stations.
- **Sound** in the header switches on sound effects which follow the scroll. There is no music, so the page is silent while nothing moves. Sound is off on every visit, and nothing is downloaded or played before the click. It pauses while the tab is hidden.
- With reduced motion enabled, scrolling switches between still views. A browser without WebGL or JavaScript shows the same portfolio as a plain HTML page instead.

`components/Introduction.js` renders the controls, captions and portfolio dialogs, and `components/Menu.js` the full-screen menu. `components/useJourney.js` connects native scroll and pointer input to the camera in `lib/intro/timeline.js`. The Three.js renderer in `lib/intro/renderer.js` builds the desk, processor and miniatures as the intro plays. `lib/intro/retro.js` holds the desk scene with its camera, `lib/intro/surfaces.js` its light and material, `lib/intro/computer.js` the computer and keyboard, `lib/intro/screen.js` the display, `lib/intro/boot.js` what it shows, `lib/intro/shards.js` how it breaks into pixels, `lib/intro/desk.js` the room and everything on the desk, `lib/intro/foliage.js` the plant, and `lib/intro/haze.js` the dust and steam. `lib/intro/play.js` decides what the disks, the keys and the power button do, and `lib/intro/touch.js` finds what the visitor points at. `lib/intro/tunnel.js` holds the shaft. `lib/intro/archive.js` draws the disks and the shared desk, `lib/intro/printer.js` draws the printer and its continuous stationery, `lib/intro/gallery.js` holds the camera moves around the miniatures, `lib/intro/miniatures.js` the models, `lib/intro/swarm.js` the points of light between them and `lib/intro/hall.js` the hall and its grid. `lib/intro/mail.js` draws the letter at the end. `lib/intro/lens.js` adds the glow, soft focus and grain to the finished frame, with the strength for each scene set in `lib/intro/mood.js`.

`components/useSound.js` owns the sound switch. `lib/intro/score.js` decides which effects are heard at each scroll position, and `lib/intro/sound.js` synthesizes it with Web Audio, so there are no recordings to license. The tool descriptions in `content/skills.js` follow the model order in `lib/intro/stations.js`.

## Performance and phones

- The page shows its header and title at once, with a line drawing of the computer and the title in its display until the scene is ready. The first chapter opens before the others, which are built in small steps in the background.
- `lib/intro/quality.js` measures the time between frames. Slow devices lose the soft focus first, then some resolution, then the glow. If a display simply shows fewer frames, the full quality comes back.
- Phones sometimes take the graphics memory away from a page in the background. The scene is then built again at the same place. At the fourth loss within two minutes the plain HTML page takes over.
- Turning a phone or resizing the window keeps the current chapter in view. The text stays clear of a notch and of the home bar.
- On a touch screen the scene draws every second frame after 12 seconds without input, to save the battery.

## Local development

Use Node 22.12 or newer for the test runner. Install the locked dependencies with `npm ci`, then run `npm run dev` and open http://localhost:3000. Run `npm test` for camera, scene and quality checks. Use `npm run build` followed by `npm start` to preview the production site.

`npm run test:browser` checks the running site in Chrome: all stops in both directions, the disks and the power button of the computer, a phone size, turning the phone, the menu and panels, direct links, reduced motion, a lost graphics context, and the plain page without WebGL or JavaScript. It takes about two minutes, needs a graphics card, and has no dependencies to install. Set `SITE` to test an address other than http://localhost:3000, and `CHROME` to use another Chromium browser.

## Content

- `content/sections.js` holds the six sections and the public email address. The contact form opens a draft in the visitor's mail app. It has no server-side delivery.
- `content/projects.js` supplies the five exhibit descriptions and illustrative data for the HTML panels. The previews use mock data.
- `/about`, `/projects`, `/skills`, `/freelance`, `/education` and `/contact` open the introduction at the matching chapter. `PLACES` in `lib/intro/timeline.js` sets the positions. The former `/city` and `/classic` pages redirect to `/`.
- `components/Fallback.js` is the plain HTML page. It is in the source of every page and only shown when 3D cannot run.

## Fonts

Headings use Fraunces Bold with its softest corners, an open alternative to Recoleta. The header, the menu and the footer use [Departure Mono](https://departuremono.com), and the display shows its characters too. All other text uses Geist Bold. The files and their licenses are in `app/fonts`. To use another heading font, such as a licensed copy of Recoleta, change the `src` of `display` in `app/layout.js`.

The app uses Next.js 14, React 18 and Three.js 0.160.
