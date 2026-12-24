# 2026-12-24 — Cooking on a rotisserie

- Request: "I want to improve on the cooking skill animations whatever the player is cooking over the log fire that they make should be displayed on a rotisserie and spin until cooked once cooked the player should pull it off stick it into the air and then place it into their bag kind of like how fishing does it now".
- Look (`src/systems/cookSpit.js`, new): two forked stakes and an iron spit with a crank over the hunter's fire, up while they cook there and gone when they leave. The hunter takes the raw catch out of the bag at their side, puts it on the spit and turns the crank. The very catch being cooked goes round (all 17 that cook, each with its own model), browning in patches until it is the cooked one, with steam, dripping fat and a sizzle.
- Then the `serve` stroke (`src/systems/catchHaul.js`): pulled off by hand, held up over the head, and put in the bag, with the fishing catch's own hand, bag and lid. A burnt one comes off burnt and smoking. With a full bag it is dropped, as a fish is.
- What it does for the hunter is as before: the raw catch is used, the cooked one, the experience and the quest credit given, at the moment it is done. Walking off before that keeps the raw one; after that the cooked one is already theirs.
- Pace, changed: each fish now takes 2.2 seconds more, for the pulling off (`SERVE_TIME`). At Cooking 1 that is 4.8 s, from 2.6; at the quickest 3.6 s, from 1.4. So a fire cooks fewer: a birch fire (48 s) about 10 at Cooking 1, from 18.
- Same on every screen: the stroke, the catch on the spit and the fire's place ride in the act World 1 passes on (`src/net/hunterAct.js`: `serve`, `fi` for `cook` and `serve`, `fl` for the fire). Turn, colour, steam and hands are worked out from them. World 1 runs that file to check acts, so it needs a deploy.
- Where the cook stands (`Gathering.standByFire`): one block from the fire, from 1.35, so the hands reach; not with their back between the camera and the spit; and across the fire from another cook, so two spits do not cross.
- Fixed on the way: at the very end of a stroke that plays once, a watcher's screen went back to its start for a moment (`blendAct` read 1 as 0). It did so for a landed fish as well.
- Tests: `tests/cooking-spit.test.js` (16).

## Failures and retries

- 2026-12-24, pictures, iteration 1 and 2. The contact sheet from the whole game was cut off at two minutes with nothing written. Cause: software drawing; the game alone takes 76 s to load here. Retry: a bare stage with the same figure, models, light and tone (`agent-logs/cooking-spit/stage.*`). Six seconds a sheet.
- 2026-12-24, stage, iteration 1. "Cannot read properties of undefined (reading 'motes')". Cause: the particle system wants a quality setting. Given one. Fixed.
- 2026-12-24, own tests, iteration 1. "it starts where it lay on the spit" failed. Cause: the test measured the fish before its place in the world had been worked out, which drawing does in the game. The test now does so. Passed.
- 2026-12-24, two hunters, iteration 1. Two checks failed: the watcher's last reading of the stroke was 0.89, not over 0.9, and "Ann saw Bea's salmon burn". Cause: taking a picture stopped the screen for 10 to 20 s; the birch fire burnt out before the second hunter was done. Retry: longer-burning wood, one drawing before the clock starts.
- 2026-12-24, two hunters, iteration 2. The watcher saw each stroke start again for some 70 ms at its end. Cause: a real fault, `blendAct` took the wrap of a looping stroke on one that plays once, so 1 became 0. Fixed, with a test. The salmon check failed again as the maple fire burnt out too. Retry: worldheart logs.
- 2026-12-24, two hunters, iteration 3. All checks passed, but the pictures and the distance (3.76 blocks) showed a spit turning with nobody at it: a market stall had stopped the second hunter on the way. Fixed: the cook picks a side they can walk straight to, and is told if there is none. The check now has an upper limit on the distance.
- 2026-12-24, two hunters, iteration 4. All 15 checks passed.

## Checks

- `npm test`, whole suite in parts: 2,956 passed, 0 failed.
- `npm run build` and `node server/scripts/smoke.mjs`: passed.
- Two hunters in a local World 1, each watching the other (`agent-logs/cooking-spit/two-hunters.mjs`): 15 of 15. Same strokes, turns, height and place of the spit on both screens; two cooks on one fire; a burnt salmon; walking off keeps the raw fish and clears the spit on both; evade and attack work after.
- Pictures looked at: `agent-logs/cooking-spit/steps.jpg`, `kinds.jpg`, `two-screens.jpg`.
- Not run: `npm run test:persistence` (nothing saved has changed). Not seen: a phone, or a real graphics card (drawn in software here).

## Reflection

- The checks passed while a cook stood 3.8 blocks from the spit; only the picture showed it. A distance check needs an upper limit as well as a lower one. No rule change proposed.

## Release

- PR #888 squash-merged on 2026-12-24 as `8ffa2e9a`, once `test-and-build` and `verify` passed.
- Site: `verify` and `Build and publish GitHub Pages` passed for `8ffa2e9a` (run 51526889948), and its `version.json` read `8ffa2e9`. #889 (monster attacks) was merged after it, from another session, and changed none of this work's files; monstergate.online now reads `7eae505`, which holds both, and the live game files hold the cooking code.
- World 1: deployed on Render at `7eae5059`, which holds #888 (`dep-dcmc6alckfvc73ekukag`, live 07:03 UTC). `/healthz` ok, build `7eae50590f2a`. A second deploy of the same version (`dep-dcmc6fe6927c738g15t0`) was queued behind it: both releases needed one.
- No database or edge function change.
- Not checked on the live site: cooking a fish while signed in. That was checked in a local World 1 only.
