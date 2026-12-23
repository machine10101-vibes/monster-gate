# 2026-12-23 — The look of the land and water on both continents

- Request: "a full inspection and visual improvement of both continents terrain and environmental visuals making sure that everything is blended perfectly looks natural and highly detailed".
- Inspected: all 52 lands of Noreldin and 43 views across Casindora from above, close views of each kind of country, all 23 dens at their entrance, dawn, dusk and night in four countries, Low, Medium and High, and the world map. Every wide view was compared with the same view before the change.

## What changed

- Ground: 27 painted sheets (`src/engine/groundSheet.js`) laid by one shader (`src/engine/ground.js`) in place of the flat tile pattern. Kinds of ground meet along broken natural edges, the grid and the repeat are gone, and shores are damp. Dens, the colosseum and the map use the same material.
- Shape: ledges, banks and shorelines are drawn off the grid (`src/world/relax.js`), gentle beaches slope to the water and wander, river banks run into the bed with no wall. Collision, heights, zones and the server's plan are untouched: only the mesh moves.
- Water: shore foam and depth follow the curved bank (`src/world/shoreField.js`). Casindora's rivers were wound face down and never drawn, so players saw the far sea through a hole: they run now, and thin away into the lake or sea they reach. The Emberflow glows as lava. On Low the water follows the shore as well.
- Mirrormere's falls: the river stopped short of the lip (a blank strip), and the falls were narrower than their gap.
- Cover: grass blades, leaves and stones around the camera (`src/world/groundCover.js`), 24 cells on Medium, 34 on High, none on Low. Placed by world position, so every hunter sees the same.
- Planting: snow and ash heaps are wind drifts (`src/world/driftModel.js`); desert cacti and scrub stand in groups with open sand between; what grows on the snowfields of Casindora's peaks is snow-laden. Whole fields, no lone ploughed cells.
- Sky: the horizon and the fog are one colour at every hour.

## One change to gathering

- 20 trees on snow-covered rock in Casindora's peaks (13 oaks, 3 maples, 3 redwoods, 1 emberwood) are snowy pines now and give pine logs. The other 6,032 on those tiles keep their kind, and none of the 6,052 moved.

## Checks

- On the final code with main merged in (8e4551b): `npm test` in four parts 669 + 753 + 662 + 684 = 2768 pass, 0 fail; `npm run build` ok; `node server/scripts/smoke.mjs` ok; browser smoke of move, attack, evade, faint and return, village talk and quest step ok, no page errors. `npm run test:persistence` not run: nothing it covers changed.
- No holes: all 52 lands of Noreldin were scanned at six samples a cell. 2 stray samples left of about 39 million, both on the rounding of an edge.
- Speed, software rendering at 960×540, frames a second before and after: Oakhollow 0.82 / 0.90, desert 0.93 / 1.22, jungle 0.86 / 1.03, Casindora forest 0.70 / 0.77, Falenstine 1.70 / 1.67. Draw calls within 5%, triangles at most 2% more. Ten jumps across Casindora and back leave textures and geometries level.
- Every shader program of the page links on Low, Medium and High.
- Not checked: a real phone or graphics card, two real players side by side, the insides of the dens past their entrance.

## Failures and retries

- 2026-12-23, iteration 1, wrong pictures of the dens. Approach: compare dark dens before and after. Error: the new build looked far darker. Root cause: its clock had been left at 23:00 by the check before. Retry: both at 13:00 and both at 23:00. Outcome: equally dark, nothing changed.
- 2026-12-23, iteration 2, lava colour. Exact error: `ERROR: 0:520: 'col' : undeclared identifier`; the whole ground vanished. Root cause: a line copied into the wall function, which has no `col`. The page's log showed nothing, so an empty log does not prove the shaders are sound. Retry: fixed, and `LINK_STATUS` of every program read from then on. Outcome: 0 bad.
- 2026-12-23, iteration 3, water on Low. Approach: two-cell water with narrow cells along the shore. Error: dark slivers in the pond, then in a new test `994 !== 286` open edges. Root cause: a wide cell beside a moved corner, then midpoints on sides that face another wide cell. Outcome: fixed, the test compares Low with High.
- 2026-12-23, `git push`: rejected, non-fast-forward. Root cause: the remote branch still held the head of merged #835. Outcome: replaced with a lease on that commit.

## Release

- PR #860, squash `848fa280`; GitHub checks `test-and-build` and `verify` passed. Pages run 51372690156 and World 1 production verification 51372690006: success.
- monstergate.online `version.json` read `848fa28` at 15:49 UTC, about two minutes after the Pages run, and its files held the new ground, cover and river code. Build `86fb497` (#863), which holds this change, is live since.
- No World 1 deploy: of the 162 files the server loads, none changed here. `/healthz` ok on build `651b66054fad`. No database, edge function or player data change.
