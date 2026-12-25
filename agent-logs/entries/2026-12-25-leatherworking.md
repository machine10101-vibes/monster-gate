# 2026-12-25 — Leatherworking, cows and the Leatherman shop

- Requests: "We need to add another skill leather working we will need to add cows to the game…", "[leather] will be used along with metals to make lighter armor for rogues and hunters… metal plates can be made from metal bars", and "We already have the armor sets created from the monsters that are for rogues and rangers we just need to add leather to their recipes".
- The skill (`src/data/leather.js`, `src/ui/leatherworking.js`): Leatherworking, 1 to 99, with a tile in the Skill Tree. Tan two hides into one leather, then craft leather and plates into light armor. Seven leathers: cow 1, boar 10, wolf 22, croc 36, rex 50, giant 68, hell 85. Cowhide and boar hide (Thorn Boars) are new drops; the other five hides were already dropped by their monsters.
- Cows (`src/data/cows.js`, `src/entities/cowModel.js`, `src/entities/farmAI.js`): level 5, harmless, World 1's own, in three coats. Six herds, 32 head: Wend Farm, the Longacre, Eastleas and Hayfield pastures, and Hollin and Marrow farms by Falenstine. They graze and amble, bolt with their neighbours when struck, never leave their pasture, and always leave 1 or 2 cowhide. The old cows that only stood for show are gone.
- Metal plates (`src/data/plates.js`): one bar to the plate, at the forge's new Plates tab, at the metal's Smithing level. No XP, like arrowheads.
- The 120 ranger and rogue pieces made from monster parts now take their parts, leather and plates in place of bars. **They are made at the Leatherworking menu at the same level number, in Leatherworking and no longer in Smithing.** Pieces already made are not touched.
- Fourteen new sets: Strider (ranger) and Prowler (rogue) in each leather, five pieces each, from blueprints.
- The Leatherman shop stands on the west road of Oakhollow, beside the ranger camp. Haldor Tawney teaches the fourteen blueprints for gold (15 to 21,687) and gives the ten "Good Hide" quests.
- Blueprints are kept in the save's existing `patternsKnown`. No database change.
- Balance: no set in the game gives more than +10% ranged damage, and World 1 measures honest hits by that, so the better Strider sets give critical chance as well. The hellhide sets stay under Quagmaw's and Grimthresh's leather.

## Failures and retries

- 2026-12-25 07:40, shop site, iteration 1. A scan of the town through the admin map ran past 110 s, three times. Cause: it builds the whole world in software. Read the terrain data in Node instead; seconds.
- 2026-12-25 08:22, shop site, iteration 1. Half the shop was missing in the built town. Cause: a teleport portal stands on that plot and the town clears props around portals. Moved to the west road. Fixed.
- 2026-12-25 08:22, shop sign, iteration 1. The roof trim ran through the letters. Cause: the sign hung in the plane of the gable. It now hangs two voxels further out (`signOut`).
- 2026-12-25 08:31, `npm test`, iteration 1. Run in four parts, three parts hit my 580 s limit and 18 tests failed. Causes: (a) lists and recipes that expected bars in light armor; updated to plates and leather. (b) `World 1 takes every honest hit`: `hurlaxe … 207 (Hit is too strong.)`; my Strider sets gave up to +21% ranged damage. Lowered to 10%. (c) `Grimthresh weapons and armour outrank…` and the same for Quagmaw; my hellhide defense was too high. Lowered. (d) `leatherworking has at least ten quests (9)`; a tenth was added. Retry: every test file runs on its own, so a slow one cannot hide the rest.
- 2026-12-25 08:55, tenth quest, iteration 1. It asked for two crafted pieces, which a hunter who had already made them all could never finish. It asks for materials instead.
- 2026-12-25 09:00, icons, iteration 1. Folded leather and flat plates looked like stacks of planks. Remodelled as a strapped roll and as riveted, curved plates.
- 2026-12-25 09:03, menus in the browser. The large preview was blank. Cause: it waits until all small pictures are drawn, which takes long in software. Not a fault; shown on a light page.
- 2026-12-25 09:12 to 09:45, two-hunter check, iterations 1 to 5. `srv.world.monsters.get is not a function` and `reading 'x'`: wrong names in the script. Then 60 blows did not fell a cow (two frames a second); the script now leaves a struck cow one health. Then the body had no hide in two runs of three. Cause: at that speed the fall outlasts the cow's 25 s respawn; the script uses a longer one, and a server test shows the hide always drops and is paid. Iteration 6 passed.
- 2026-12-25 09:27, merge of `main` (#910 to #918). Conflicts in `src/main.js`, `src/systems/progress.js` and `src/ui/catalog.js`, where Glassfall Vale's quartermasters were added at the same lines. Both kept; no markers left.

## Checks

- `npm test`'s 490 files, each run on its own, on the code merged with `main`: 3,637 tests, none failed. Fifteen of them are new (`tests/leatherworking.test.js`, `server/tests/cows.test.js`, one in `server/tests/corpse-loot.test.js`).
- `npm run build`: passed on the merged code. `node server/scripts/smoke.mjs`: passed. `npm run test:persistence`: 62 tests, none failed.
- Two hunters on a local World 1 (`agent-logs/leatherworking/check.mjs`), before the merge: both see the same eight cows at level 5; Ann fells one with her own blows and it bolts first; the hide goes from the body into her bag; Bea sees the bolt, the fall, the tanning and the armor; the trainer sells a blueprint; no page errors.
- In the running game (`agent-logs/leatherworking/menus.mjs`): tanning and crafting a tiger piece from the menu's own buttons.
- After the merge, in the built world: all six pastures are dry and level, with nothing in the way but a stone or two and the fence rail itself.
- Pictures: `agent-logs/leatherworking/` (`cows.jpg`, `in-the-game.jpg`, `menus.jpg`, `armor.jpg`, `goods.jpg`).
- Not checked: a real phone, a real graphics card, signed-in hunters on the live World 1.

## Reflection

- Proposal, for the owner to decide: before placing a building, list what already stands on the plot from the built world, portals included. The first plot looked empty in the terrain data and was not.

## Release

- Published 2026-12-25 with PR #919, merged to `main` as `709e5c2f`. Site, World 1 and `admin` function results are in `2026-12-25-three-crafts-stalker-sets.md`, which went out in the same merge.
