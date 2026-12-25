# 2026-12-25 — Three crafts for monster armor, and a slim rogue set for every monster

- Request: "We currently have three sets of armor that can be made for each monster from their parts a metal armor a leather armor and a cloth armor… make sure they are displayed in the correct menus where they are crafted metal armor will be crafted at the forge leather armor at the leather table and cloth armor at the weave. We also need to make a branch off of the current armor made by monster parts that is for rogues this should look slimmer… make a set for rogues for each monster with monster parts it should resemble the other classes armor sets by that monster but… be slimmer and lighter it will also be a leather set and craft it at the leather table".
- Built on the Leatherworking branch (PR #919, not merged when this was written), so that PR now carries both.

## What changed

- One rule for where a monster piece is made, by its set's kind (`craftSkillOf` in `src/data/bowyer.js`, the catalog's three-crafts loop):
  - Metal: the forge, Smithing, the monster's parts and bars. 144 pieces. Unchanged.
  - Leather: the Leatherworking menu, Leatherworking, parts with leather and plates. 125 older pieces and the 190 new ones below.
  - Cloth: the Weaving menu's Tailor tab, under a new "Monster robes" filter. Weaving, parts with cloth and no bars. 132 pieces, the spell books of those sets with them.
- **Change for mages:** a monster robe used to be forged with Smithing and bars. It now needs the same level number in Weaving, and one to three bolts of cloth in place of the bars (the cloth of a sheep about five levels under the set). It gives Weaving experience. No pattern is needed.
- The forge no longer lists leather or cloth armor. The item pages say where each piece is made ("Sew at the Weaving menu", "Craft at the Leatherworking menu").
- Rex had no set records, so Rexhide Leathers were still forged with bars after #919 and Fangweave Robes had no kind. Three records added (`rexset`, `rexleather`, `rexcloth`), **with a full-set bonus each, which Rex gear did not have before**: +75 health and +15 stamina; +56 stamina and +11% critical chance; +84 mana and +20% spell damage.
- 38 Stalker sets, five pieces each (`src/data/rogueSets.js`): one for every monster whose parts make armor. Mask, Vest, Wraps, Breeches, Softsoles. Leather sets marked "Rogue", made at the leather table under their own filter, "Monster armor, rogue (Stalker)".
  - Cut from the monster's leather set where it has one, else from its plate or its robes.
  - Made at the level of the piece it is cut from; the same wearing requirements; three quarters of that piece's monster parts (rounded up), with leather and plates.
  - Defense: the leather set's with one point off the chest and legs. Cut from plate: three quarters of it, rounded down. Cut from robes: the robes' plus up to three. Always under the monster's plate.
  - Full-set bonus: the leather set's stamina and health, and critical chance in place of ranged damage (the leather's critical chance + 2 points, or its ranged damage − 1 point). The highest is +27%.
- The existing leather sets still say "Ranger, Rogue". Nothing was taken from rogues; the role label is not enforced.
- How a Stalker set is drawn (`src/entities/armorStalker.js`): the monster's own set, drawn by that set's own code, then cut close.
  - Painted armor: whatever stands more than two voxels off the body is removed.
  - Sculpted armor and trophies (horns, pauldrons, wings, shells): what lies near the joint stays, what stands out keeps 28% of its height. Colours go a shade darker; lights keep theirs.
  - Over it, a rogue's kit in the set's own tones: cowl and half mask, two crossed hip belts with pouches, crossed chest straps with a throwing knife, a forearm knife, a thigh sheath, wrapped soft soles.
  - Because it is keyed by set id like every other set, it shows in the menus, the bag, the character sheet and on other hunters.
- Guild master's Balance page: a crafted piece's level now reads "Smithing", "Leatherworking" or "Weaving" by its craft, and the field is labelled "Crafting level" (`src/admin/balance.js`, `supabase/functions/_shared/statBounds.js`).
- No database change. World 1 does not judge crafting, but it shares `src/data`, so it needs a deploy with this, as #919 already did.

## Left as it was

- Six hide capes (wolf, budge, dusk, yeti, volcanum, tide) and all shields are still forged.
- The levels of every older piece. The Stalker pieces are added after the ranking that sets them.

## Failures and retries

- 2026-12-25 09:55, Stalker look, iteration 1. Twenty of the sets came out as a plain coloured body. Attempt: run the base set's painter and keep what is within one voxel of the body. Root cause: those sets (the Hellmaw, the Tomb, the Orrery, Sangrave and the deep dens) are not painted; they are sculpted pieces hung on the joints, looked up by set id. Retry: route `buildTrophies` to the base set's pieces and draw them in (`slimSculpt`). Outcome: all 38 draw, no page errors.
- 2026-12-25 10:05, Stalker look, iteration 2. Black belts and four boot wraps striped the pale sets like a prison suit. Straps are now the set's own colour tanned darker, two wraps on the boot, one on the forearm. Outcome: fixed.
- 2026-12-25 10:20, `npm test`, iteration 1. 12 files failed of 490. Causes: (a) eight boss gear tests and four others expected bars in cloth recipes; they now expect cloth. (b) The same tests counted a monster's gear and found the five new pieces; they leave the Stalker set to its own test. (c) `tests/pit-sphinx-gear.test.js`: "sphinxleatherlegs (13) against cindercruststalkerbreeches (13)", a Stalker cut from plate at four fifths tied the next den's leather. It is now three quarters, rounded down, never under 1. (d) `tests/smithing-levels.test.js` read the Balance page's old "Smithing" text. Outcome: each of the 12 passes on its own; full run below.
- 2026-12-25 10:25 to 10:55, two-hunter check, iterations 1 to 4. All script faults. (1) Hunters given 400,000 experience were not level 26; the script now asks the skill's own table. (2) `press()` read the button as disabled after its own click, because the work queue disables it. (3) It asked World 1 for the list of crafted gear; World 1 keeps what is worn, the list is in the hunter's own save (`server/persistence/schema.js`). The line now checks the worn set. Outcome: see Checks.

## Checks

- `npm test`'s 491 files, each run on its own: 3,643 tests, none failed. Six are new (`tests/three-crafts.test.js`): the craft and the recipe of every monster piece by its set's kind, a robe sewn with Weaving and refused to Smithing, a five-piece Stalker set for each of the 38 monsters, its defense and parts against the sets it is cut from, and that its sculpted pieces are drawn in.
- After merging `main` (#921, the PvP Gauntlet; no conflicts): all 494 files again, 3,668 tests, none failed; build, smoke and the 62 persistence tests passed again.
- Before the merge: `npm run build`: passed. `node server/scripts/smoke.mjs`: passed. `npm run test:persistence`: 62 tests, none failed.
- Two hunters on a local World 1 (`agent-logs/three-crafts/check.mjs`): ALL PASS. Ann crafts the Budgehide Stalker Vest at the leather table with a click, on Leatherworking 30 and Smithing 1 (3 leather, 3 plates and 5 hide leave her bag, no bars); the forge shows her the Budge plate and cape and no leather, Stalker or cloth piece; Bea sews the Emberweave Robe at the loom with Weaving 30 and Smithing 1; each sees the other wearing it; the full Stalker set gives its bonus; World 1 saved the set Ann wears; no page errors.
- The three menus on a computer and on a phone held sideways (`agent-logs/three-crafts/menus.mjs`): the forge lists the Budge plate and cape only, the leather table the leathers and the Stalker set, the loom the robes and the grimoire; no page errors.
- All 38 Stalker sets beside the sets they are cut from, same camera and light (`agent-logs/armor-fit/sheets.mjs`): 76 sets drawn, no errors.
- Pictures: `agent-logs/three-crafts/` (`rogue-sets-1.jpg` to `-4.jpg`, `menus-computer.jpg`, `menus-phone.jpg`, `two-hunters.jpg`).
- Not checked: a real phone, a real graphics card, signed-in hunters on the live World 1, the Balance page in a browser.

## Reflection

- Three of this task's failures were tests that pin recipes and counts, as AGENTS.md already warns. The rule worked: the grep found them. No new rule proposed.
- Proposal, for the owner to decide: say in AGENTS.md that armor is drawn in two ways (painters in `armorSets.js`, sculpted pieces through `buildTrophies`), so the next set-wide change looks at both first.

## Release

- Published 2026-12-25 on the owner's "Yes merge and publish", with the Leatherworking work: PR #919, squash-merged to `main` as `709e5c2f` at 12:42 UTC.
- Before the merge, `main` (#923, the Darksycle Dragon and Volcanum) was merged into the branch with no conflicts: 495 test files, 3,692 tests, none failed; the build, the smoke check and the 62 persistence tests passed; GitHub's pull request check passed. `main` then gained #924 (a release note and two test files), which the squash merge took in without conflict.
- Site: the Pages run for `709e5c2f` passed (run 51786873877), and `version.json` read `709e5c2`. The published game files hold the Stalker sets, the loom's monster robes and the Leatherman.
- World 1: `healthz` reports build `9abd797e`, which is this merge plus #925 (another session's release, merged just after). Deploy `dep-dcn6j2t9fdbs73d1433g` is live. The "World 1 production verification" run for `709e5c2f` passed (run 51786873838).
- `admin` edge function: version 50, updated at 12:43 UTC, a minute after the merge (not by a call of this session). All ten of its files match `main` byte for byte, `statBounds.js` included, so no redeploy was made.
- No database change.
- Not checked after publishing: a signed-in hunter playing the live game.
