# Portfolio City

Hamza's portfolio is a walkable modern waterfront inspired by Rabat. The museum showcases five projects. The Studio, Tech Lab, Workspace, City Campus and Lookout cover background, skills, freelance work, education and contact.

## Local development

Use Node 22.12 or newer for the test runner. Install the locked dependencies with `npm ci`, then run `npm run dev` and open http://localhost:3000. Run `npm test` for movement and scene checks. Use `npm run build` followed by `npm start` to preview the production site.

## Explore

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

Phones start in Classic view. Choose **Explore in 3D** for the touch joystick. Push the stick to the edge to run, drag to look around and tap a building, label or exhibit to interact. A browser without WebGL 2 can read the portfolio in Classic view.

## Content

- `content/districts.js` holds the six sections and the public email address. The Lookout form opens a draft in the visitor's mail app. It has no server-side delivery.
- `content/projects.js` supplies the five exhibit descriptions and illustrative data for both the rendered displays and the HTML panels. The previews use mock data.
- Direct links use `/about`, `/projects`, `/skills`, `/freelance`, `/education` and `/contact`.

## World

Three.js generates the architecture, plaza artwork, skyline, vehicles and surface textures. The player and pedestrians use three locally bundled [CC0 Quaternius rigs](public/models/CREDITS.md). The 3D mode loads them on demand. No external asset service is needed. `lib/city/plan.js` shares lot positions between the map and the scene. The optional GLB exterior slots are in `lib/city/models.js`. Keep the door anchor in the building builder and collisions in `world.js` aligned with any model you add.

The app uses Next.js 14, React 18 and Three.js 0.160.
