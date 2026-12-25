# 2026-12-25 — Noreldin: the open items from the visual audit

- Request: "Fix the remaining open items from the audit" (listed at the end of the audit of 2026-12-24).
- Branch: `claude/noreldin-open-items-1798161089`, from main `3d0af56c`.

## The five items

| Item | Cause | Fix |
|---|---|---|
| Cinderfall's road ran into a lava pool | The pool was placed on the road's shoulder | Pool moved 8 cells into the crook of the road (`volcanic.js`) |
| Glassroad's stream ended at the sand | Southford's river thinned to a blunt tongue six cells over the border | It fills a pool there, with green, palms and no cactus round it (`desert.js` `RUNOUT`) |
| Darkbough's brook met the road with no ford | The road's earth stood across the water with a sheer drop each side | Every road that crosses a brook is a shingle ford with shallows beside it (`ring.js` `layFords`) |
| A thin earth wall in Silverrun West | The coast has rocky and sandy stretches, and the rule changed from one to the other in a single cell, all round the continent | The one eases into the other (`coast.js` `cliffness`) |
| Mangrove roots over a cliff corner in Mistneck | Same cause for the corner; and nothing checked the ground as far out as the roots reach | Corner gone; mangroves need low ground that reaches their roots all round (`world.js` `rootsHold`); roots carved deeper so that they reach a sloping beach (`jungleModels.js`) |

Pictures: `agent-logs/noreldin-look/shots/open-1` to `open-5` (before left, after right).

## Found and fixed on the way

- Where a brook cuts a rise, the bank ended in a square step two blocks high (`ring.js` `brookShoulder`, and Silverrun's river).
- Walls 4 to 12 cells long stood on the borders of Brookside, Hayfield, Silverrun West and Gilantre's north-east quarter (`ring.js` `easeSeams`).
- A hole in the bank where Southford meets Glassroad, there before this change: Southford's bank slopes down for its last rows (`desert.js`).
- Cracks in the bed of any river that crosses a border: beds hang a skirt along the border as dry ground does (`terrain.js`).

Sheer steps of 1.5 or more in open country, before to after: Darkbough 279 to 80, Dawnspire 177 to 64, Warfield 139 to 47, Silverrun West 125 to 8.

## Failures and retries

- 2026-12-25T01:1xZ, iteration 1, fords and height check: `ReferenceError: WATER_Y is not defined` (`ring.js` `layFords`). Root cause: a constant used without importing it. Imported it; passed. The same slip again in `desert.js` later in the task, same fix.
- Iteration 1, Silverrun wall test: `a step of 1.5 in open grass`. Root cause: the brook's bank, a separate step from the coast's. Fixed with `brookShoulder` and the river bank's own easing; passed.
- Iteration 2, Glacierbay: sheer steps rose from 16 to 64. Root cause: easing the river bank lowered the land to 2.5, just into the height where the coast rule turned rocky shore to beach. The rule now turns at 1.7 to 2.5; Glacierbay is at 4.
- Iteration 2, mangrove test: it passed with the fix switched off. Root cause: it assumed the depth it was to measure. It now reads the depth off the finished shape, and fails on the old model.
- Iteration 3, river bed test: `inside the land the bed is one piece`. Root cause: the test caught the dry land's own outer edge. Narrowed to the river.
- Iteration 3, full suite: `tests/pirate-cove.test.js` wants the sea rock raised straight after the coasts are shaped. Root cause: the border easing was called between the two. Moved it into `shapeCoasts`; the ground is the same to the byte and the test passes unchanged.

## Monsters

- 11 monster posts lie within 2.5 cells of changed ground. None is in water, and the ground beside each moved by a block at most.
- `server/roam-spots.js` is baked from the land, so it was regenerated (`scripts/gen-roam-spots.mjs`): all 380 posts keep spots. 18 entries differ because of this change. 10 were already out of date: the audit's release (#901) changed the ground and the table was not regenerated then.

## Checks

- `npm test` in parallel parts on the finished tree: 3,549 tests, 0 failed. `npm run build`: passes. `node server/scripts/smoke.mjs`: passes.
- New tests: seven in `tests/noreldin-shape.test.js` and `tests/mangrove-roots.test.js`, one in `tests/terrain-corners.test.js`. The ones for the five items, the roots' depth and the river bed were seen to fail with the fix off. Not tried with the fix off: the border walls, the sheer step on the desert's border, and `rootsHold`.
- In the game (dev guest, headless): each of the five places before and after, the borders of Brookside and Gilantre, and quarters of Mistneck, Silverrun West, Darkbough, Warfield and Dawnspire. No errors in the page's log.
- Walked with the keys: on and off the Darkbough ford both ways, over the line of the old Silverrun West wall, and in the village.
- Not checked: attack, evade and quests in the browser (no code of theirs changed; their tests pass), a phone, a real graphics card, frame rate, persistence (not touched).

## Reflection

- A table baked from the land (`server/roam-spots.js`) went stale at the audit's release because nothing ties it to the ground. Suggestion, not made: a line in AGENTS.md to run `scripts/gen-roam-spots.mjs` when terrain heights change.
- Two of the five items were one rule that switched in a single cell. Counting sheer steps over every land found the rest of its walls faster than pictures did.

## Release status

- PR #906 merged 2026-12-25T02:30Z as `be4ac0cf`; its checks (`test-and-build`, `verify`) passed.
- Site: Pages run on `be4ac0cf` passed, `https://monstergate.online/version.json` reads `be4ac0c`.
- World 1: `server/roam-spots.js` changed, so it was deployed (`dep-dcmtijcipgvc73ahnul0`, live 02:49Z, no players on it at the time). `/healthz` reads `be4ac0cf`.
- No database or edge function changed.
