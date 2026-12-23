# 2026-12-23 — Waist-deep wading on the new shores (#825)

- Request: bring #825 up to date with main and check it against the shores reshaped in #860, before it is merged.
- The first half of this work (belt limit, local water levels, deeper pond, Silverrun and Southford) is logged in `progress.md` and `failures.md` under "Waist-deep wading".

## What changed here

- Main merged in at `9d645d24`, then at `73e09fe1` and `303b5afd` with no conflict. Conflicts: one import line in `src/world/world.js` (both sides kept) and the two log archives (both entries kept).
- Feet follow the shore as it is drawn. #860 slopes the sand and the bed into each other, while the plan has a flat bed and a step: hunters stood up to their knees in the bed, or in the air over the water's edge (the second is live since #860). `World.footAt` reads the drawn beach and bed (`shoreAt` in `src/world/terrain.js`). Only where hunters stand uses it, their own and other players'; what can be walked still goes by `heightAt`.
- A drawn beach is a way into the water, though the plan has a step of over 1.01 there.
- Gilantre's moat is 1.23 deep instead of 0.28. The belt limit had opened it to hunters.

## Checks

- With main at `73e09fe1`, before the change to the dens (the final run is under Release): `npm test` in four parts, 760 + 676 + 710 + 668 = 2814 pass, 0 fail; `npm run build` ok; `node server/scripts/smoke.mjs` ok; browser smoke of move, attack, evade, faint and return, village talk and a quest step ok. `npm run test:persistence` not run: nothing it covers changed.
- All 52 lands of Noreldin, 923,000 samples where a hunter can wade: feet over 0.15 below the drawn bed in 0.3% (37% in Oakhollow's water with main merged in and nothing else done), against rock banks; on the beaches 1% off (30% in Oakhollow before).
- Eight tiles round Casindora's rivers and lakes, feet against the mesh in the running game: within 0.15 but for 39 of 1,773 samples, 28 of them in the Coldbrook, up to 0.35 over its bed.
- Nobody is stranded: every spot in the water that can be reached from Oakhollow has a way back, and so on the eight tiles of Casindora. One-way spots on dry land went from 165 cells to 31.
- Newly reached dry land: 1,558 cells. The six largest patches (1,267 of them) were looked at: beach strips cut off by rock or a wall, and two small palm islands. None passes a gate or a den.
- Seen in a browser: wading in Oakhollow's pond and lake, Southford's ford, the Silverrun, Mirrormere, Glasmere and the Emerald Pool; the water's edge and the moat beside the same views of the live build.
- Not checked: a real phone or graphics card, two real players side by side.

## Dens

- The branch also slowed hunters in the water of four dens, where nothing did before: on average 11% in Quagmaw's fen, 12% in Sobekar's den, 13% in the Pirate Cove and 23% in Bellwarden's church (49% in its deepest part), and the monsters there were not slowed. The owner: "turn it off inside" the dens. Den water now ripples and splashes and does nothing else: full pace, running still trains Agility, and bones can still be buried there (the branch had stopped those two as well). Only `Player.inOpenWater` and `World.isWater` decide it.

## Failures and retries

- 2026-12-23, iteration 1. Approach: main merged in, nothing else changed. Error: `not ok 321 - Gilantre has a walkable square, a moat, and both drawbridges`, `true !== false` at `tests/mg-gilantre.test.js:143`. Root cause: the moat's bed lay 0.28 under the surface, within the belt limit; the branch had never had a full test run. Outcome: moat deepened, passed.
- 2026-12-23, iteration 2. Approach: feet on the drawn shore. Error: at some island edges feet stood 1.79 under the plan's ground. Root cause: the bank is drawn up to 0.42 back from a steep drop, so the plan's edge lies over the deep. Outcome: feet never go lower than the belt limit; pinned in `tests/wading.test.js`.

## Release

- The owner: "turn it off inside [the dens] then merge and publish". Done.
- Final code (`cb6441c9`, main at `303b5afd`): `npm test` in four parts, 760 + 677 + 711 + 668 = 2816 pass, 0 fail; build, server smoke and browser smoke ok. In the running game a hunter in the deepest water of each of the four dens keeps full pace, and one in Oakhollow's lake at 0.52 deep keeps 70%.
- PR #825, squash `2f59d4a4`; GitHub checks `test-and-build`, `verify` and `verify-xp-persistence` passed. Pages run 51388595667 and World 1 production verification 51388601170: success.
- monstergate.online `version.json` read `2f59d4a` at 17:02 UTC, and its files held the new wading code. Build `76b8095` (#871), which holds this change, is live since.
- No World 1 deploy: the server loads none of the changed files. No database, edge function or player data change.
