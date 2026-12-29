# 2026-12-28: Armor on the ground has nobody in it

- Request: "Remove the body from the armor on the ground". Since #1005 a dropped piece is its real model, and that model came with the bit of body it is worn on: a face in a helm, legs in boots, hands in gloves.
- Looks only, and only on the ground. Hunters, bag pictures and menus are as they were. No item, stat, drop, save or World 1 rule is changed.

## What changed

- `hollow` in `src/entities/armorFit.js`: makes the armor alone from a fitted part. Skin, hair and the clothes under the armor go. The part it is made from is left whole, so hunters are not affected.
  - Helms are open where the face was.
  - Chest pieces are open at the neck, and at the arms where they are cut for it.
  - Boots and leg pieces are open at the top.
  - Gloves keep their own fingers. The bare hand is gone.
  - Plates that only the body held together keep a dark lining between them, so no part floats: a shoulder over a bracer, a cuff over a boot, the lower jaw of a helm.
- `src/entities/humanoid.js` and `src/ui/catalog.js`: an `empty` option asks for that. `src/world/groundItemModel.js` is the only place that uses it.
- `src/entities/relicModels.js`: the relic helms had a small hole in the crown that the head used to fill. It is closed. This one also closes it on a hunter's head and in the pictures.

## Failures and retries

- 2026-12-28 11:50, first look from above, iteration 1. Boots, leg pieces and many chest pieces were closed at the top like a stuffed shape. Cause: the painting also covers the round end of the limb. Retry: the end is taken off and the inside cut out. Open.
- 2026-12-28 12:00, all sets looked at, iteration 2. The cuff of `deadmanstalkersoftsoles` floated over the boot. Cause: only the body was between the two. Retry: every piece was counted for loose parts. 14 had one of some size. Arms and boots got a dark sleeve between, helms a strap on each side. What is left loose is specks of up to 28 voxels, and two glove cuffs that lie round their sleeve.
- 2026-12-28 12:08, new test, iteration 1. "The expression evaluated to a falsy value" for `holyhelm`. Cause: my test aimed at the nose guard, not the open face. Retry: an open-faced hood is used. Passed. Not a fault in the game.
- 2026-12-28 12:24, picture from the real game, iteration 1. My script said "STILL GEMS" after 45 seconds. Cause: this machine draws without a graphics card, so frames are slow, and one piece is built at a time. Two seconds of game later all six were there. No retry was needed.

## Checks

- Full test suite, run in parts: 525 game test files with 4,599 tests and 94 server test files with 689 tests. All passed, 0 failed. Only two code comments were changed after it started.
- `tests/gear-everywhere.test.js`: 8 tests, 3 of them new.
- `npm run build`: passed.
- `node server/scripts/smoke.mjs`: "smoke ok: two clients, move + chat in sync, /healthz ok".
- All 893 pieces worn on the head, body, arms, legs and feet build without the body. Every helm and chest piece was looked at, and about a third of the gloves and boots and a dozen leg pieces. Capes and necklaces never had any body in them.
- Browser, the real game as a dev guest (1280 x 720): six pieces on the ground beside two hunters in full armor. Every gem became its piece, no page errors.
- Fighting, quests and the village were not played by hand: nothing in them is changed. Saves are not touched, so `test:persistence` was not run. Not tried on a phone.
- Pictures: `agent-logs/ground-armor-empty/`.

## Checklists

- No card is claimed: no card stands for gear on the ground. The closed crown of the relic helms is a small repair under pieces whose cards are done. The Drive copies did not need a refresh.

## Reflection

- One improvement to propose, for the owner to decide: count the loose parts of a new armor model in a test, as was done by hand here. It finds floating pieces that are easy to miss in pictures.

## Release status

- Released. #1015 was merged as `29beaef8` on 29 December 2026 (UTC) with all its checks passed.
- One newer commit had reached main after those checks: #1016, monster models. It shares no files with this change. The build and the 50 test files that name the files changed here were run on the two together before the merge: 422 passed, 0 failed.
- "Build and publish GitHub Pages" and "World 1 production verification" passed on main. The site serves build `29beaef`, and the game page's own files ask for the empty armor on the ground.
- World 1 did not need a deploy: nothing under `server/` or `src/data` changed here, and it already ran build `a2c2b66a`, the commit just before. No edge function changed.
- Not looked at on the live site with a signed-in hunter, or on a real phone.
