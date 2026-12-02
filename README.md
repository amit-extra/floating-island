# Adventure Island — Enhanced edition

This is an updated copy of the supplied Floating Islands / Adventure-Island game. The original four islands, story, inventory, crafting, gathering, farming, skills, NPCs and audio remain in the project. The game still uses Babylon.js and its materials library from the original CDN, so internet access is required on startup.

## Play

1. Extract the ZIP, retaining the `Adventure-Island` folder and its `src` subfolder.
2. Open `index.html` in a recent Chrome, Edge or Firefox browser. If the browser restricts opening local files, open a terminal inside the extracted folder, run `python -m http.server 8000` (or `py -m http.server 8000` on Windows), and open `http://localhost:8000`.
3. Click **Fullscreen [F2]** or press F2; press Escape or click the same button to exit. Browser F11 is a fallback when the Fullscreen API is restricted.
4. Click **Graphics: Balanced** to cycle High, Performance, and Balanced. Performance lowers the render resolution and disables FXAA; High increases resolution on higher-DPI displays.

| Controls | Action |
| --- | --- |
| WASD / arrow keys | Camera-relative movement |
| Mouse drag / wheel | Orbit camera / zoom |
| Space | Jump; second jump after Explorer upgrade |
| Shift | Sprint, while stamina permits |
| G | Deploy / fold crafted glider while airborne |
| S while gliding | Slow down |
| E | Interact / advance dialogue |
| F | Eat selected food |
| J / K | Journal / skills |
| 1–0 | Inventory slots |
| F2 | Fullscreen |

Touch controls are automatically enabled on coarse-pointer devices, and can be toggled in the HUD. Use the on-screen joystick and action buttons.

## What's changed

- Fixed 60 Hz kinematic controller, acceleration, braking, air control, normalized diagonal movement, slope-aware ground detection, jump buffering and coyote time. Sprint exhaustion has a recovery threshold. Movement freezes while menus are open and input clears on focus loss.
- Continuous sagging bridge collision surface aligned to the plank visuals, wider decks, railing guards, and terrain-aligned endpoints.
- Circular terrain topology with improved normals, removal of square outside-island surfaces, and collision on main-island tree trunks and rocks. Safe checkpoint respawn after falling.
- Glider steering, slowing, momentum and a northwest updraft. The original Crystal Isle is 45 units above the main island's origin; the original glider could only lose altitude, making the intended route impractical. Craft the glider, look toward the glowing northwest rings, jump and press G. Follow the rings, slow with S or fold the glider with G to land. The wind provides lift only when traveling toward the Crystal Isle, not on the return flight.
- Adventurer model with animated limbs, clothing, backpack and glider; softer cel shading, terrain color detail, rim light, distance haze, day/night-dependent lighting and a projected player contact shadow. Material reuse, optional FXAA and resolution presets.
- Restored the missing mobile.js and weather.js references with touch input and cloud/wind visuals. Fixed malformed touch button markup, loading bar ID, dialogue selectors, and HUD styling.

## Checks performed

- All source JS files checked with `node --check`.
- HTML IDs are unique; all local script references exist.
- `node tests/physics.test.js` passed. It checks movement math at 30 and 144 FPS, wind direction and altitude, and terrain index winding. The simplified wind simulation arrived over the Crystal Isle center at about Y=50.18 (not a full engine playthrough).
- Live 3D gameplay and actual fullscreen transitions were not verified: the build environment could not resolve the Babylon.js CDN. The browser also blocked local file navigation. This edition should be treated as a code-tested update pending a real browser playthrough, not a fully QA-certified release.

## Manual playtest checklist

- Load the game, check the console for errors, switch quality levels and toggle fullscreen with HUD visible. Resize the window.
- Walk and run on flat ground and slopes; test jumping, walking off edges and falling/respawning. Check that movement stops when a menu opens or the tab loses focus.
- Cross both bridges in both directions; jump at the bridge entrances, check the plank alignment and railing collisions.
- Gather resources, craft an item, farm, talk to NPCs and open journal and skills. Check that the original objectives still advance.
- Craft a glider; test the northwest wind route, slow and fold near Crystal Isle, collect crystals and glide back. Test double jump after unlocking it.
- Test touch controls on a phone or tablet and test the different quality modes on your machine.
