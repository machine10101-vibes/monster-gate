# Only the continent the hunter is on is loaded

## Request

- Owner: "Now only load the continent the character is on" (before it: "maybe we only load the continent the character is currently on? And then load the other continent when they go there").

## Before

- Every page load made all 68 lands: Noreldin's 52 and Falenstine's 16, with their towns, woods, water, people and maps, whichever one the hunter stood on. Only the wilds of Casindora round Falenstine came in as a hunter walked.

## Change

- `World.raise(id)` (`src/world/world.js`): one pipeline per continent. A continent is made from its own data alone, in steps, and joins the world when it is whole, so it comes out the same whichever is made first. `World.build` makes one; `{ both: true }` makes both (the guild master's map).
- Which one first: the one this device's hunter was last on (`mg-continent` in the browser's storage), else Noreldin. The landing page's tour is of Noreldin.
- `src/world/crossing.js`: makes the other when the hunter goes there. By ship it is made while she is at sea, and she docks once it is ready. Any other way across (a portal, a tome, the way out of an instance, waking up) shows a page with the continent's name and how far it has come, and the hunt does not step meanwhile. Nothing of the hunter's saved place changes while they are held.
- `src/world/farMap.js`, `src/assets/far-*.webp` (300 KB together): the world map still shows both continents, the one that is not made from a picture. `src/data/farPlaces.js` and its data file hold where that one's people and landmarks stand, for the map's names and marks and for quest markers.
- `scripts/far-map.mjs` takes the pictures and the list again. Run it after changing how a continent looks from above or moving somebody.
- What stood on both continents' build and now belongs to one: Casindora's fishing spots, the open sea, portals and placed ore on ground that is not there yet, people, butterflies.

## Not included

- A continent stays loaded until the page is reloaded. After sailing there and back both are in memory, as they always were before.
- Close-up photos on the world map are only made of the continent that is loaded; the other shows its flat picture.
- The code and the shared models of both continents are still downloaded and made at load.
- `server/` and what it reads of `src/data` are unchanged.

## Checks

- `npm run build`: ok. `node server/scripts/smoke.mjs`: ok.
- Whole test suite in four parts on the first commit of this pull request: seven tests failed (below); each passes after its fix. The pull request's own run covers the merged commit.
- New: `tests/continent-loading.test.js` (10), one more in `tests/placed-portals.test.js`.
- In a browser, main against this branch with Noreldin first and with Casindora first: the same colliders, trees, ore, fishing spots, lights, gates, portals, people, props, meshes and ground on both continents, and the finished world map the same to the pixel. The one exception: when Casindora was made first, Noreldin's part of the map stays its saved picture (lightly compressed) until the page is reloaded.
- Building the world in the software test browser, not under identical load: 53 s both (main), 36 s Noreldin alone, 20 s Casindora alone. No real phone or graphics card measured.
- Two hunters on a local World 1 (`agent-logs/pvp-coliseums/match.mjs`, frozen copy): login on Noreldin and on Casindora with only that continent made; Falenstine by ship and by portal; login on Noreldin when the device last saw Casindora (held behind the page, then on the ground). Both met on the same quay and saw each other.
- Not checked: a real phone, a real graphics card, the live site in a browser.
- One hunter in a browser: out of The Antlered Barrow (Casindora) with only Noreldin made. Held inside until Casindora was made, then on its ground.

## Failures

- 2026-12-27, iteration 1, `npm test`: "the client builds the spots with their server ids", "full map and minimap both use the world terrain raster", "the game loop steps only while WorldHold allows it", "one faulty monster ...", "the Northern Jungle keeps out ...". Root cause: they read the source for lines that moved or were reworded. Outcome: they read the new ones, with the same rule kept (one gated step, faults caught); passed.
- 2026-12-27, iteration 1, `npm test`: "added rocks, trees and fishing spots ...", "Cannot read properties of undefined (reading 'has')". Root cause: `World.hasGround` needed the list of made continents. Outcome: a world without one has all its ground; passed.
- 2026-12-27, iteration 1, `npm test`: "placed portals go up ...". Root cause: the test's world had made no continent, so its portal waited for ground. Outcome: the test's world has Noreldin; a waiting portal has its own test; passed.

## Release: #982

- Merged as `a615aa29` on 2026-12-27 at 06:48 UTC, every check of the pull request green on `d4b0b43b`, `verify-xp-persistence` included.
- Pages run 52071079400: success (06:50 UTC). https://monstergate.online/version.json says `a615aa2`, and the live page's code has the crossing page and both map pictures.
- World 1 production verification run 52071079421: still running when this was written.
- No Render deploy: `server/` and what it reads of `src/data` did not change.
- Not checked live: signing in, sailing or a portal on the live site.
