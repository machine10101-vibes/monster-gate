# 2026-12-25 — All eight mounts sculpted again

- Request: "I want you to do visual improvements on all of the mounts give me before and after images".
- Looks only. Prices, paces, seats, stirrups, gaits, names and where each mount comes from are unchanged. Nothing on World 1, in `src/data` or in the database was touched.
- Horses (`src/world/horseForm.js`, new; `src/world/horseModels.js`): the Bay, the Alpha and the four token warhorses are carved as muscle over bone in place of the old stacked shapes: a shaped head with lids and nostrils, a neck that runs into the shoulder, tapered legs with knees, hocks and hooves, and a mane and tail of separate locks, centred on the crest. New tack: a tooled saddle with cantle, pommel and stitched flaps, a hemmed cloth, girth, irons, and a full bridle. The barded ones wear lapped plate with gold edges and pleated cloth under it. Each token warhorse keeps its colours, logo and plate pattern.
- Battle Raptor (`src/entities/battleRaptorForm.js`, new): laid feathers, a crest and tail of quills, a scaled snout with uneven teeth and a slit eye, a jointed breastplate, gorget, face plate, tail guards and greaves, and a proper saddle.
- Battle Beetle (`src/entities/battleBeetleForm.js`, new): a clean lacquered shell with thin gold edges in place of the red and gold speckle, ringed ivory horns, ruby eyes, a midnight-blue cloth with gold suns, and a tufted saddle.
- The wild Sickleclaw and Tusk Beetle are unchanged. The two ridden ones move on the same joints as before.
- One model everywhere: under the rider, under other hunters, the stable's two display horses, the stable panel, the menus and the admin pictures.
- `src/entities/giantForm.js` gained helpers (`loft`, `pair`, `carveEven`, `joinForms`, `joinSteps`); what it already had is unchanged.
- Horses are now carved a piece at a time between frames (`warmHorse`), by the game, by other hunters' figures, by the stable and by its panel. The longest single piece takes about 0.3 s where a whole horse took 0.6 to 0.8 s at once. The raptor and the beetle are still built in one go, about 0.5 s (0.4 s before).
- The Battle Raptor's snout was cut off in its menu picture, before this change too. It fits now (`src/ui/catalog.js`).
- Tests: two added (every triangle of every mount joins points of its own part; a horse built in pieces is the same horse, and comes within two seconds or so of its first piece on a device that is never idle). Changed on purpose: the ridden beetle's triangle limit, from 70,000 to 100,000 (a riding horse is about 126,000); the match for the medallions' order now reads `horseForm.js`, where that code went.

## Failures and retries

- 2026-12-25 07:20, mounts, iteration 1. `tests/token-mounts.test.js` failed on the medallions' order. Cause: it matched text in `horseModels.js` that moved. Match updated. Passed.
- 2026-12-25 07:33, raptor, iteration 1. New pictures showed the old model. Cause: `TypeError: q.shape.along is not a function` (the new shoulder shape is an ellipsoid, which has no length to measure along), hidden because the picture run was in the background. Measured along the arm instead. Fixed.
- 2026-12-25 07:36, build time, iteration 1. A horse took 1.5 to 2.5 s to build. Retry 1: leaving far shapes out of the sums in larger blocks; no gain, undone. Retry 2: only the left half of each symmetrical part is carved and then mirrored, and each lock of hair works out its own light; now 1.1 to 1.5 s. Retry 3: spread over idle moments, as above.
- 2026-12-25 07:44, in-game check, iteration 1. The Battle Beetle had no saddle and streaks across its shell. Cause: joining the saddle to the body kept the body's 16-bit index, and together they pass 65,535 points. The index is now 32-bit. Fixed, with a test that fails without it.
- 2026-12-25 07:43, in-game check, iteration 1. The photo run reached its time limit after one mount. Cause: it drew frames for seconds to take one picture. Retry: the picture is taken off the canvas the moment the world is drawn; 10 s a mount instead of 34 s.
- 2026-12-25 07:57, stable panel, iteration 2. `page.waitForFunction: Timeout 60000ms exceeded` waiting for the eight portraits. Cause: every piece of a horse waited for an idle moment, up to 1.2 s each (4 s for the hunter's own mount), so a busy device could wait most of a minute. Now only the first piece waits that long and the rest at most 0.1 s each. A test with a device that is never idle covers it.
- 2026-12-25 07:51, stable pictures, iteration 1. `RangeError` (endless recursion) in `agent-logs/mounts/ingame.mjs`. Cause: the photo script wrapped the camera twice. Wrapped once. Nothing in the game was at fault.

## Checks

- `npm test` in four parts: 926, 981, 821 and 852 tests, 3,580 in all, none failed. The waiting-time fix above came while they ran, so the five mount test files were run again on the final code: 47, none failed.
- `npm run build`: passed on the final code. `node server/scripts/smoke.mjs`: passed. `npm run test:persistence` not run: nothing saved is affected.
- In a browser, all eight, before and after, on the road by the riding stable: ridden at a stand and at a gallop, with another hunter beside on the same mount (told by acts, as World 1 tells them). Riders sit on the seats with their feet in the irons and the reins in hand. Menu pictures, the stable panel and the two horses that live at the stable show the new models. The panel's eight portraits took about 28 s with this machine's software drawing; they timed out at 60 s before the fix.
- Triangles, before and after: Bay 117,552 and 125,648; Alpha 127,674 and 146,134; token warhorses 147,000 to 150,000 and 166,000 to 170,000; Battle Raptor 73,488 and 121,954; Battle Beetle 61,376 and 90,756. Meshes: one to five fewer on the token warhorses, twelve fewer on the beetle, three more on the raptor, the same on the Bay and the Alpha.
- Pictures: `agent-logs/mounts/before-after.jpg`. Taken by `agent-logs/mounts/studio.mjs` and `ingame.mjs`.
- Not checked: phones, a real graphics card, two signed-in hunters on World 1.

## Reflection

- Photograph a model again after the last change to how it is built, in the game and not only in the studio: the beetle's fault came with a speed-up made after its studio pictures.

## Release

- PR #911 squash-merged on 2026-12-25 as `ad7f5c80`, once `test-and-build`, `verify` and `verify-xp-persistence` passed.
- Site: `Build and publish GitHub Pages` (run 51755746629) passed. `version.json` on monstergate.online read `56055b4`, the next commit on `main` (#912, another release note), which holds `ad7f5c80`. The live catalog script has the raptor's new menu fit.
- World 1: no deploy. The server loads none of the changed files. `World 1 production verification` on `ad7f5c80` (run 51755746686) passed.
- No database or edge function change.
