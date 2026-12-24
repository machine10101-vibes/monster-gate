# 2026-12-24 — Dragon wings that bend in the middle

- Request: "add another pivot point to all of the dragon wings in the game right now they just look like single pivot points from the shoulder however the wings should be bending at the middle also to make them look more realistic give me before and after pictures".
- Looks only. Nothing on World 1 or in `src/data` was touched, and the wings move on the shared clock as before, so every screen shows the same.
- What each wing had: the Green, Lava and Giant Budge Dragons and Grandiose, a shoulder only. Volcanum and the Darksycle Dragon, a wrist as well, which hardly moved.
- Models: the Budge Dragons' wings are cut into arm, forearm and hand, with an elbow and a wrist (`budgeModel.js`). Volcanum's and the Darksycle Dragon's outer sails are cut again at the knuckle of the long fingers (`volcanum.js`, `darksycle.js`). Each of Grandiose's eight wings has a joint partway out (`grandioseModel.js`). Each wing is still drawn whole and then cut, its pieces a little overlapped, so that a fold shows no step or gap. The far dragons over the Budge Nest bend at the elbow in their shader (`nestAir.js`).
- Motion: `src/entities/dragonWing.js` bends every one of them. The wing is stretched flat on the way down; on the way up it gives at the elbow, then at the wrist, and the tip hangs. Standing, it is folded. Every state and every death sets it (`monsters.js`, `volcanumAI.js`, `grandioseAI.js`).
- Volcanum's held wing poses (roar, drawing breath, landing) hardly showed, because the shared rig set the wings afresh each frame. They are now eased in over it, so he throws his wings wide to roar.
- The codex, portraits and landing page draw the same models, so they show the new joints. Their standing pose holds the wings higher, so that the bend can be seen.
- Tests: `tests/dragon-wings.test.js` is new: every dragon's wings have joints beyond the shoulder, with wing on each, and they bend through a beat, both sides alike. Changed on purpose: the lists of parts and the wing geometry in `budge-model`, `budge-nest-art` and `mg-volcanum-rig`; Grandiose may be drawn in 76 pieces, from 60 (he has 74: eight more pieces of wing, some with a lit part).

## Failures and retries

- 2026-12-24, Volcanum's model, iteration 1. 214,594 triangles, over his limit of 213,593. Cause: knuckles drawn twice in the overlaps. Retry: smaller overlaps, each knuckle only where it belongs. Now 213,322.
- 2026-12-24, timing, iteration 1. The wings were still shut at the top of the beat. Cause: the outer joints ran too far behind the shoulder. Retry: a shorter lag. Fixed.
- 2026-12-24, codex, iteration 1. The Budge Dragons' folded wings disappeared behind their backs. Cause: the arm was held too low. Retry: arm raised, fold eased. Fixed.
- 2026-12-24, targeted tests, iteration 1. Three failed: "Cannot read properties of undefined" on the wing geometry (now three pieces), "geo.wing.glow && geo.wing.solid", and "grandiose is drawn in too many pieces". Cause: pinned to one-piece wings. Updated as listed above. Passed.
- 2026-12-24, Volcano Den pictures, iteration 1. Volcanum was out of the frame. Cause: the flying pose was taken first and he stayed in the air. Retry: that pose last. Done.

## Checks

- `npm test` in two halves: 1,534 and 1,405 tests, none failed. After it, one line in Grandiose's death was tidied and a test of dying dragons added; the wing, den monster and tide tests were run again (38, none failed).
- `npm run build`: passed. `node server/scripts/smoke.mjs`: passed. `npm run test:persistence` not run: nothing saved is affected.
- Shaders of all eight rebuilt dens compile clean. The far dragons were photographed on their own: they bend.
- In a browser: walked, swung and dodged in the Volcano Den and the Budge Nest, and watched the bosses walk, charge, roar and fly there: no console errors. The codex's builder drew all six.
- Triangles, before and after: Green 57.4k and 58.8k, Lava much the same, Giant 153.8k and 156.3k, Darksycle 47.7k and 48.4k, Volcanum 214.7k and 216.1k, Grandiose 145.1k and 147.2k.
- Pictures: `agent-logs/den-monsters/wings-budge.jpg`, `wings-great-dragons.jpg`, taken with `agent-logs/den-monsters/wings.mjs`. "Before" is this branch as it stood, with the dens rebuilt.
- Not checked: phones, a real graphics card, the Darksycle Dragon and Grandiose in their own dens (photographed on their own, running the game's animation).

## Reflection

- A joint that exists is not a joint that shows: Volcanum's wrist had its own test and hardly moved. The new test measures how far it bends.

## Release

- PR #886 squash-merged on 2026-12-24 as `8a38b899`, once `test-and-build` and `verify` passed.
- Site: `Build and publish GitHub Pages` passed; `version.json` on monstergate.online reads `8a38b89`, and the live `/play/` files hold the wing joints.
- World 1: no deploy. The server loads 172 files and none of them changed.
- No database or edge function change.
