# Draw only what shows: trees, shadows and set bonuses

## Request
Make the game run smoother without giving up graphics: "Build the tree, shadow and gear bonus fixes". The owner wants to see before and after pictures before anything goes live.

## Before
Measured on High in Oakhollow. One frame drew about 9 to 10 million triangles. Trees and other repeated props are one mesh per model and tile, so one tree in the picture drew every tree of its tile, most of them behind the camera; the same again for the shadow map. Every person and monster in the box round the hunter was drawn into the shadow map, on screen or not. `Progress.activeSets` looked through every one of the 165 sets and all 1,701 pieces of gear several times a frame.

## Change
- `src/world/copyCull.js`: each big instanced mesh stays the list of its copies (felling, the leaf ring and streaming still write it) and draws nothing itself. Two meshes under it hold the copies in view, and those whose shadow can fall in the picture. Filled before each picture, for the camera that takes it (map photos too).
- `src/engine/shadowReach.js`: the sun's shadow frustum also asks whether a caster's shadow, run along the sun's rays down to the lowest ground, can pass through the camera's view. In the open world that ground is taken as -16 (the lowest there is, is -11.6); elsewhere the whole reach of the shadow map is allowed for.
- `src/systems/progress.js`: only sets with a piece on the hunter are looked through. Nothing is cached, so there is nothing to go stale.

Simpler models for far trees were planned and are not needed: with trees out of view left out, few triangles are left, and every tree keeps its full detail.

## Not included
Preparing shaders during loading, and a faster match of World 1's trees and rocks.

## Checks
Old and new way drawn at one frozen moment in a real browser (software drawing, High, 640 x 360) and compared pixel by pixel. Flames change with every picture; there the old way differs from itself too, and nothing else differed.

| Place | Draw steps | Triangles (millions) | Pixels different |
|---|---|---|---|
| Oakhollow | 934 to 367 | 9.36 to 0.90 | none but the flames |
| Oakhollow, night | 850 to 344 | 9.36 to 0.89 | 74 (the old way differs from itself by 77) |
| Oakhollow, eye level, low sun | 1,082 to 566 | 8.58 to 1.35 | 0 |
| Noreldin woods | 462 to 228 | 4.61 to 0.68 | 0 |
| Casindora woods | 258 to 165 | 3.96 to 0.98 | 0 |
| Casindora, eye level | 555 to 386 | 6.12 to 2.04 | 0 |
| The Antlered Barrow | 242 to 167 | 0.54 to 0.45 | 0 |

- Low quality in the woods and a map photo: 0 pixels different. A felled tree goes, and grown back it looks as before.
- Finding complete sets took 6.7 ms a time in that browser; the whole gear bonus now takes 0.26 ms.
- The check before each picture costs about 1 ms in that browser.
- New tests: `tests/draw-what-shows.test.js`, `tests/set-bonus.test.js` (all 165 sets, whole and with a piece missing, and mixed gear, against the plain meaning), and the lowest ground in `tests/land-character.test.js`.
- Not measured: frames a second on a real phone or graphics card.

## Release: #988

- Merged as `eea18f09` on 2026-12-27 at 08:12 UTC, every check of the pull request green on `4e4491f1`, `verify-xp-persistence` included.
- Pages run 52079691519: success (08:12 UTC). https://monstergate.online/version.json says `eea18f0`; the live game was opened in a browser and loads to its title without an error of its own.
- World 1 production verification run 52079691508: still running when this was written.
- No Render deploy: `server/` and what it reads of `src/data` did not change.
- Not checked live: signing in and hunting on the live site, a real phone, a real graphics card.
