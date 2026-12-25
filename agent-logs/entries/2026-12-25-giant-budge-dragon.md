# 2026-12-25 — The Giant Budge Dragon, sculpted and animated anew

- Asked for: "Now do the same thing for the Giant Budge Dragon", after the Darksycle Dragon and Volcanum (`2026-12-25-volcanum.md`).
- Client drawing only. Her health, level, attacks, their timing and their reach are as they were.

## How she looks now

- `src/entities/giantBudgeForm.js`: a body of her own, carved at the warband's voxel density. She was the Green Budge Dragon's body drawn 2.7 times as big. Now: a broad blunt head under a stag's antlers and a ram's horns, a frill of red skin behind each cheek, long fangs and two tusks, a beard and a mane of moss; lapped scales with green sap showing in lines between them; leaves of bone down her back, some long since broken; ferns and toadstools with glowing spots rooted in the moss on her shoulders, not the same on both sides.
- Wings of autumn red with a moth's eye on each panel, a gold hem and holes the years have made, on the same jointed skin as the other two great dragons.

## How she moves now

- `src/entities/giantBudge.js` is a list of her ways over the shared skeleton, wings and movement (`dragonBody.js`, `dragonSail.js`, `dragonMoves.js`): heavy, short steps on planted feet with the most roll of the three.
- Her attacks are read by the names World 1 gives them, and each has its own movement, timed to land when World 1 says it lands. Sweep: she winds her tail round and goes all the way about with it, coiled, so that it reaches as far as World 1 strikes (5.5 m) and no further. Gust: up on her haunches, then beat after beat of her wings thrown forward. Slam: up high, and down with both forefeet. Belly Flop: she wiggles down on her haunches, leaps with all four feet flung out, and lands flat with her wings spread on the floor.
- She roars at her first sight of a hunter on World 1 too; only solo play had it.
- Her sap brightens as she winds up a blow, when she is roused, and goes out when she dies.

## What else changed

- `src/entities/budgeModel.js`: the old giant body is gone. The Green and Lava Budge Dragons are the same to the last byte (hash of every buffer, before and after).
- `dragonMoves.js` can now read attacks by name, beat the wings on the spot, fling the feet out in a leap, and lift a low tail when struck. The Darksycle Dragon and Volcanum have none of these set.
- Codex card, admin Content card and the landing tour draw the same model. Her health plate sits higher, over the taller head.
- Left as it is: `GIANT_BUDGE` in `src/data/budge.js`, her old palette, is no longer used. It lies in the data World 1 shares, and taking it out would call for a World 1 deploy for no gain.

- She is bigger to look at: 9.0 m to the tips of her antlers where she was 6.2, and 16.7 m from nose to tail where she was 10.9. Her radius in the game's rules (2.1 m) and the reach of her attacks are the same as before.
- 214,734 triangles in 51 pieces. Her pose costs about 1 ms a frame here.

## Failures and retries

All on 2026-12-25 (UTC), the Giant Budge Dragon.

- Iteration 1, first carving: 225,266 triangles; her teeth were hidden behind her lip, her folded wings looked like brown spikes, her legs were crowded together and her sap ran in blobs. Every one of these re-carved.
- Iteration 1, an edit command hung: a stray `cat > …/tmp/x` was waiting for input. Stopped it, removed the empty file it had made, and applied the edits by script.
- Iteration 2, movement probe: feet dragging up to 4 cm a frame at a run, ankles 0.1 m under the soles, and her tail 0.28 m through the floor when struck. Causes: her legs were too short for her stride, the ankle ends too wide, and no rule lifted a low tail. Longer legs, a shorter stride, narrower ankles and the `wince` way: 2 mm a frame walking, 15 mm running, nothing under the floor when struck.
- Iteration 3, tests: 3 failed. The wing joints swing 0.39 where the test asked 0.5 (she is heavier; the threshold is now 0.35 for her as for Volcanum), the lash test used Volcanum's state names, and `body -0.68` at rest was her beard sinking in the floor.
- Iteration 4, `tests/great-dragons.test.js` did not load: it imported `SPECIALS`, and the export is `BOSS_SPECIALS`.
- Iteration 5, `body -0.57` again after raising her skull three times (11.2, 12, 12.8) with no change to the number. Cause: raising it only turned the head further over; the beard itself was too long. Beard shortened by a fifth: she rests on her jaw.
- Iteration 5, `all four feet 0.31 m up` in the Belly Flop. Cause: the test gave no `serverSp`, so the leap had nowhere to go and she never left the ground. With it set as World 1 sends it, the test passes. The probe had the same gap; filled, it showed her tail 1.9 m through the floor as she sprang up. Her tail and hips now follow the leap instead of leading it.
- Iteration 5, first pictures from her nest: the camera stood too close to show all of her. Retaken from further back.
- Iteration 6, reach: her tail swept 9.7 m out as the sweep landed, and World 1 strikes within 5.5. A hunter outside the red ring would have seen it go through them unhurt. Cause: the new tail is much longer than the old one (which reached 4.7). She now coils it as she spins: 5.6 m as it lands. A new test holds the two together; it fails without the coil (`9.77 m`). Found while the full suite was running, which was stopped and run again from the start.

## Checks

- `npm test` in two halves: 1,836 and 1,849 passed, 0 failed (3,685).
- `npm run build`: passed. `node server/scripts/smoke.mjs`: passed (two clients, move and chat in sync, /healthz).
- Movement probe: 2 mm of slide a frame walking, 15 mm running; nothing under the floor when struck. Coming down from the Belly Flop her forepaws dip 0.35 m for a moment, and one wing's hand 0.48 m as she dies.
- In the game as a guest, stepped by hand: her nest (standing, chasing, gust, death), with no page errors; a hunter moved into her sight, was attacked, and struck her down.
- Codex card, and the landing tour's boss scene, where she stands fully in view.
- Beside an Orc under the same light, before and after.

Not checked: two hunters watching her together in browsers on World 1 (her poses are driven by World 1's states in the tests), and the admin Content card in a browser (it draws the codex picture).

## Reflection

- The sweep that reached further than it struck was found by hand, late, after the full suite had started. Proposal, for the owner to decide: when a monster's body changes size, measure how far it is seen to reach as each ringed attack lands and compare that with the attack's radius, in a test.

## Release status

- Live since 25 December 2026, 14:20 UTC: pull request 930, with the first ten of the visuals checklist (`2026-12-25-monster-visuals-01.md`), squash merged as `d7f88cb789a5f9622500ff1195668f1890b30ec2`. Client only: no World 1 deploy, edge function or migration was needed.
