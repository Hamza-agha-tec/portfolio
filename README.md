# Hamza · Interactive portfolio

## Scroll introduction

Open `/` and scroll or swipe in either direction. The camera flies through a chrome H and the night skyline into an apartment. **More about me** opens Hamza's profile. Continue through the desk monitor to a processor surrounded by six skill stations. Scroll beyond **Selected work** to explore five animated miniatures. **Open demo** runs the matching mockup. The **Journey** chapter connects university study, team projects and freelance work. The three milestones are thematic and do not imply employment dates. After them the camera climbs above the city and through the clouds to the night side of the Earth, and stops over Rabat. There, visitors can copy the email address or open the contact form.

- Use the footer arrows, Page Up and Page Down, or the left and right arrow keys to move between stops. The header and **Menu** offer direct jumps.
- At a station, hover over a model or focus a tool name to read its description. Click or tap to pin it. Escape clears the selection. The six bars above the heading jump between stations.
- With reduced motion enabled, scrolling switches between still views. The HTML portfolio at `/classic` is also available when WebGL or JavaScript is unavailable. **Menu** links to the original walking experience at `/city`.

`components/Introduction.js` renders the controls, captions and portfolio dialogs. `components/useJourney.js` connects native scroll and pointer input to the camera in `lib/intro/timeline.js`. The Three.js renderer in `lib/intro/renderer.js` builds the apartment, processor and miniatures as the intro plays. `lib/intro/gallery.js` holds the camera moves around the miniatures, and `lib/intro/miniatures.js` holds the models. `lib/intro/ascent.js` holds the climb. `lib/intro/earth.js` draws the planet from maps which `lib/intro/chart.js` paints in the browser. Their coastlines and cities in `lib/intro/atlas.js` are simplified from [Natural Earth](https://www.naturalearthdata.com), which is in the public domain. The tool descriptions in `content/skills.js` follow the model order in `lib/intro/stations.js`.

## Walkable city

Hamza's portfolio is a walkable modern waterfront inspired by Rabat. The museum showcases five projects. The Studio, Tech Lab, Workspace, City Campus and Lookout cover background, skills, freelance work, education and contact.

## Local development

Use Node 22.12 or newer for the test runner. Install the locked dependencies with `npm ci`, then run `npm run dev` and open http://localhost:3000. Run `npm test` for movement and scene checks. Use `npm run build` followed by `npm start` to preview the production site.

## City controls

Walk straight ahead from the plaza to reach the museum. Press **E** at a door or display, or select its label. Click **Map** to visit any building immediately or switch to the bird’s-eye view.

| Action | Desktop |
| --- | --- |
| Move | WASD |
| Run | Hold Shift while moving |
| Jump | Space |
| Look | Drag across the scene or turn with the left and right arrow keys |
| Interact | E or click |
| Camera | V switches between first and third person. Scroll to zoom in third person |
| Map | M |
| Pause, resume or dismiss a panel | Escape |

On phones, open **Walk the city** from the menu to use the touch joystick. Push the stick to the edge to run, drag to look around and tap a building, label or exhibit to interact. A browser without WebGL 2 can read the portfolio in Classic view.

## Content

- `content/districts.js` holds the six sections and the public email address. The Lookout form opens a draft in the visitor's mail app. It has no server-side delivery.
- `content/projects.js` supplies the five exhibit descriptions and illustrative data for both the rendered displays and the HTML panels. The previews use mock data.
- Direct links use `/about`, `/projects`, `/skills`, `/freelance`, `/education` and `/contact`.

## World

Three.js generates the architecture, plaza artwork, skyline, vehicles and surface textures. The player and pedestrians use three locally bundled [CC0 Quaternius rigs](public/models/CREDITS.md). The 3D mode loads them on demand. No external asset service is needed. `lib/city/plan.js` shares lot positions between the map and the scene. The optional GLB exterior slots are in `lib/city/models.js`. Keep the door anchor in the building builder and collisions in `world.js` aligned with any model you add.

The app uses Next.js 14, React 18 and Three.js 0.160.
