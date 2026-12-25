# 2026-12-25 — The Giant Budge Dragon, sculpted and animated anew

- Asked for: "Now do the same thing for the Giant Budge Dragon", after the Darksycle Dragon and Volcanum (`2026-12-25-volcanum.md`).
- Client drawing only. Her health, level, attacks, their timing and their reach are as they were.

## How she looks now

- `src/entities/giantBudgeForm.js`: a body of her own, carved at the warband's voxel density. She was the Green Budge Dragon's body drawn 2.7 times as big. Now: a broad blunt head under a stag's antlers and a ram's horns, a frill of red skin behind each cheek, long fangs and two tusks, a beard and a mane of moss; lapped scales with green sap showing in lines between them; leaves of bone down her back, some long since broken; ferns and toadstools with glowing spots rooted in the moss on her shoulders, not the same on both sides.
- Wings of autumn red with a moth's eye on each panel, a gold hem and holes the years have made, on the same jointed skin as the other two great dragons.

## How she moves now

- `src/entities/giantBudge.js` is a list of her ways over the shared skeleton, wings and movement (`dragonBody.js`, `dragonSail.js`, `dragonMoves.js`): heavy, short steps on planted feet with the most roll of the three.
- Her attacks are read by the names World 1 gives them, and each has its own movement, timed to land when World 1 says it lands. Sweep: she winds her tail round and goes all the way about with it. Gust: up on her haunches, then beat after beat of her wings thrown forward. Slam: up high, and down with both forefeet. Belly Flop: she wiggles down on her haunches, leaps with all four feet flung out, and lands flat with her wings spread on the floor.
- She roars at her first sight of a hunter on World 1 too; only solo play had it.
- Her sap brightens as she winds up a blow, when she is roused, and goes out when she dies.

## What else changed

- `src/entities/budgeModel.js`: the old giant body is gone. The Green and Lava Budge Dragons are the same to the last byte (hash of every buffer, before and after).
- `dragonMoves.js` can now read attacks by name, beat the wings on the spot, fling the feet out in a leap, and lift a low tail when struck. The Darksycle Dragon and Volcanum have none of these set.
- Codex card, admin Content card and the landing tour draw the same model. Her health plate sits higher, over the taller head.
- Left as it is: `GIANT_BUDGE` in `src/data/budge.js`, her old palette, is no longer used. It lies in the data World 1 shares, and taking it out would call for a World 1 deploy for no gain.

