# Character selection page: a round of visual detail

**Task (2026-12-23):** the owner asked for "a round of visual detail improvements to the character selection page", with improvements to everything on it.

## What was wrong (from pictures of the page before)
- Fireflies were drawn metres wide, so green fog washed over the gate and, on phones, the whole camp.
- The fire's flames covered a waiting hunter. Braziers and lanterns were stacks of plain boxes, and the ground was large flat tiles.
- The choice was marked by a flat yellow ring. Rangers and Rogues both carried the letter R.
- The turn arrows were black on brown. "Create Character" was two squashed lines. The world and delete boxes were bare.
- On phones the creation sheet covered the hunter being made.

## What changed
- **Camp** (`src/world/camp.js`, `campScenery.js`, `woodFire.js`, new `campMark.js`): every hunter stands on a ring in their class colour. The chosen one's opens into a turning rune circle with a low shaft of light and rising motes, and the key light follows them. Modelled iron lanterns on a rope, real flames in the braziers, soft lamp halos, a fine voxel grain on the ground, shorter fire flames, and nothing growing in or right behind the lineup. Sparks, petals and fireflies keep a true size on every screen.
- **List** (`src/ui/charselect.js`, `charselect.css`, new `classCrest.js`): each hunter's face in the gear they wear, with a pixel crest for their class; a rank seal in iron, bronze, silver, gold or crimson; monsters slain.
- **Name plates, banner, buttons:** class crest and colour; turn buttons that can be seen; red for Delete; a search glass, back arrow and tick.
- **Creation:** crests on the class cards, a tick on every choice, the class's facts as a table, and the gear it starts with. On phones the sheet docks right (sideways) or low (upright), and the camera stands the hunter in the space left.
- **World and delete boxes:** who it is about. World 1 shows its gate and a lamp for whether it answers.

No change to saves, sign-in, character slots or what any button does. The rank moved from the row's small line to its seal, which also carries it as a label.

## Failures and retries
- 15:16 UTC, iteration 1: the first edit script stopped with `ValueError: substring not found`. Cause: two scene calls follow each other where the script expected a closing brace. Matched the right line; applied.
- 15:17 to 15:27 UTC, iteration 2 (found in pictures): with sparks at true size, near petals became large squares. Capped their size. Pictures of the tablet showed the restore button pushed out of the list by a one-line Create button; the label may wrap again, with proper line spacing.
- 15:24 UTC, iteration 3: docking the phone sheet did not move the hunter. Cause: `measureFrame` skipped nodes with no `offsetParent`, which a `position: fixed` sheet never has, so the camera had never seen the sheet. It now reads the node's box.
- About 15:31 UTC, iteration 4: `walk.mjs` failed with `locator.click: Timeout 30000ms exceeded` on `#cs-create`. Cause: the script. An empty roster opens the creation sheet and an unnamed refresh keeps the draft, as intended. It now names the new hunter.
- About 15:33 to 15:50 UTC, iterations 5 to 7: the computer-size walk ran out of time (110 s, 115 s, then 100 s, passing each step it reached). Cause: software rendering at 1440x810, first with three browsers at once. Rerun alone at 1000x600, which has the same layout.
- About 15:58 UTC, iteration 8 (found in the final pictures): on phones the character list covered part of the delete box. Cause: the list has `z-index: 5` and the box had none, an older fault also on main. The box now stands over it, with a test.

## Checks (on the tree with main `9d645d24` merged in, unless said)
- Client tests 1190 + 1261 (run in two halves) and server tests 345 passed, 0 failed; `npm run build` and `node server/scripts/smoke.mjs` ok.
- `agent-logs/charselect-visuals/walk.mjs` in Chromium: create, choose, favourite, delete, restore, world box, enter the hunt; no page or shader errors, no button cut off. Phone sideways ALL OK on this tree; the computer layout (920x570) ALL OK on the tree with main `651b6605`, not rerun after the last merge, which touched none of this page's own files.
- `shots.mjs` pictures at computer, tablet, Pixel 7 both ways and iPhone SE sizes, looked at one by one; the computer lineup taken again on this tree.
- Cost against main (measured before main was merged in), same view with five hunters, side by side on this machine's software renderer: computer 1097 ms a frame against 1092, phone 316 against 306; scene objects 473 against 483, and 376 against 396.
- Not checked by hand: moving, fighting and village play beyond entering the hunt, which this change does not touch.
- Not run: `npm run test:shaders` skips itself here (no `puppeteer-core`); `test:persistence` (nothing persistent changed); real phones.

## Release
- The owner said "Merge and publish and add release note". PR #866's checks (`test-and-build`, `verify`) passed on `f68b04e8`.
- Main had gained #865 (weapons) since. The two together were tested first: client tests 1306 + 1150, server tests 345, build and smoke ok. The merged tree is the same one.
- Squash-merged as `73e09fee`. Pages run 51381239605 and World 1 production verification 51381239560 passed. monstergate.online `version.json` showed `{"build":"73e09fe"}`, and its page and stylesheet hold the new parts.
- No World 1 deploy, migration or edge function: client files only. World 1 stays on `651b6605`, and nothing under `server/` or `src/data` had changed on main since that build.
- Not checked: signing in on the live site, and real phones.
