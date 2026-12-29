# Monster visuals, the fifteenth ten (141 to 150 of the owner's checklist)

Started 2026-12-29. Branch `claude/monster-visuals-15-179855341725886`, on top of the fourteenth ten (`2026-12-29-monster-visuals-14.md`).
The same treatment for each: a new carved body, its own way of moving, a pose for each blow, for being hurt and for dying, and before
and after pictures sent to the owner. They go live once all ten are done.

## 141. Rosaline Thorne, the Red Huntress (`src/entities/grand/rosalineForm.js`, `grand/rosaline.js`)

- Body: 115,000 triangles in 50 meshes, in place of 416,000 in 48, on the fighting men's rig (`man.js`). Narrow and pale, with black lace over her eyes; a red hood with a crown of thorns on it; a cape in two tiers and a coat cut like the petals of a rose, longest behind; boots turned down at the knee; and one long white plait over her shoulder that has started to go red from the end. Black briar stands out of her back higher than her head, five roses to a side, and one of the ten is white. Her bow is a living cane, longer than she is.
- What grows out of her goes with her temper: it is thrown wide as she shoots, shuts as she is hurt, and its roses open and close. It is never quite still.
- Attacks; damage, timing and reach are as they were. She picks what she shoots off her own shoulder. For the bouquet she takes four at once, smells them, and lets all five go off a bow laid flat. For the briar along the ground she is down on one knee, and what grows out of her leans in to look along the arrow. A handful goes straight up; she puts out a hand for the first of it, and shuts it as they land. For the thicket she folds up like a bud, arms and briars and all, and it all opens at once. Two fingers to her lips, and her arm goes out after the pack.
- What comes with them has been made again too: arrows that are roses on their stems, roses that open where they land, canes, hedge, and hounds of plaited briar with a rose on the shoulder.
- Alone, a hand on her hip, she draws the white rose down and kisses it, and it is red, and by and by it has come up white again; reads over her notes; goes down on a knee with her hand to the ground until something comes up to it; and scratches the head of one of the pack.
- Death: on her knees; the bow falls; her briars shut over her and the ground sends up more of them; then there is nobody in it, only the hood on the top, and nine white roses open one after another.
- `grand/longbow.js` is new: how a bow taller than its archer is held, drawn and strung, taken out of the Star Archer's code (`grand/seretha.js`, `serethaForm.js`), who now uses it as well. Nothing about her has changed: her own 11 tests pass as they were, and her baked face is still as she is built.
- Codex: the hood, the lace, the plait, the briars and the white rose. New face for the Group Finder.
- Tests: new `redhuntress-model` (11); she is in `den-monsters`, `monster-steps`, `monster-same-view` and `weapon-grips`.

## Failures

(Times are UTC.)

- 2026-12-29 13:50 to 13:56, 141, iteration 1. Approach: her body carved for the first time, and seen from four sides. Exact failures, seen: the lace over her face made a skull of it; her reds were coral; the hood was a hat from the side. Root cause: holes in the mask where a skull has them; the game's light bleaches a bright red; the hood's back was one step too square. Retry: a band of lace with a scalloped edge, reds a step deeper, a rounder back. Outcome: a hooded face.
- 2026-12-29 13:56 to 13:57, 141, iteration 2. Approach: her attacks looked at frame by frame. Exact failure: `callthepack` stopped with an error in `stage`, `Array.forEach` of what was not there. Root cause: `put` makes a copy of the group, and a copy does not have the references kept in `userData`. Retry: the joints have names and are looked up by them, once for each copy. Outcome: four hounds that run.
- 2026-12-29 13:58 to 14:00, 141, iteration 3. Approach: her habits looked at frame by frame. Exact failures, seen: two white plaits read as a beard; the tops of her boots gaped as she knelt. Root cause: they hung on either side of her chin; the turned down part stood off from the knee. Retry: one plait, over one shoulder; the boot ends under the knee, with black under it. Outcome: read as what they are.
- 2026-12-29 14:01 to 14:03, 141, iteration 4. Approach: her own tests for the first time. Exact failures (6 of 11): `briarshot at -0.47: her coat -0.142`, `bouquet: and it is home once it is let go`, `they lean -0.27 m on`, `her head: 2.81 to 2.89`, `straight on` (her arm after the pack), `her hand is down: 0.52`. Root cause: a coat longer than there is room for on one knee; the briars leaned the way her back faces, and she is turned side on to draw; her arm was still coming away from the string; the place on the ground was further than she reaches; two looked at the wrong moment. Retry: a shorter coat; the briars lean the way the arrow looks; a place of its own for the arm; nearer ground and a deeper knee. Outcome: 11 of 11.
- 2026-12-29 14:04 to 14:06, 141, iteration 5. Approach: the shared tests with her in them. Exact failures: `attack: -0.195 m`, then `roserain: -1.164 m`, then `thicket: -0.295 m` (`monster-steps`). Root cause: none of it is her: her arrows stand in the floor by their points, those from above went in to half their length, and the hedge has roots. Retry: what comes down stops with its point in the floor and stands there for a moment; the limit is set for points and roots, and her own test holds her, her bow and her coat to less. Outcome: both pass.
- 2026-12-29 14:10 to 14:12, 141, iteration 6. Approach: the plait seen from near. Exact failure, seen: it went in under the cape and came out lower down. Root cause: it began inside the collar, further back than one link can bring it out. Retry: it begins before her shoulder, and lies on the cape. Outcome: over it, standing, walking and as she is built.
- 2026-12-29 14:13 to 14:14, 141, the same. Approach: her first pictures in the game's own light. Exact failure, seen: cape and roses were still coral; one step deeper had been judged by the camera without a browser, which does not bleach. Retry: every red about a third darker, looked at in the studio. Outcome: red.

## Checks

- 141, 2026-12-29 14:18 to 14:35 UTC, on the tree that is committed (but for this entry): the same four groups of tests that touch the monsters as for the fourteenth ten, 1,106 + 87 + 174 + 1,253 = 2,620 passed, 0 failed, 0 skipped, the Red Huntress's own 11 among them; `npm run build` exit 0. All 122 baked faces are as their bodies are built, Seretha's too. Seen in Castle Sangrave itself, beside an orc, in the codex and in her portrait. The whole suite and `node server/scripts/smoke.mjs` are run before the release.

## Release

Not released yet.
