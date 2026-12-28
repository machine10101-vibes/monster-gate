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

## Checks

- `tests/gear-everywhere.test.js`: 8 tests passed, 3 of them new.
- All 893 pieces worn on the head, body, arms, legs and feet build without the body.
- Full test suite: still running at this commit. Build, server smoke and a picture from the real game: not run yet.

## Release status

- Not released.
