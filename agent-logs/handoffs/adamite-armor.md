# Adamite armor
- Branch `codex/adamite-armor` on 3392aea2afbcba7ecb5f794c9c68224c95c006f7. Design iteration 1.
- Give the deep desert metal its own armor model. A dark green shell, gold borders and a scarab holding an amber sun tie the six pieces together. Review matched front, back, close-up and shield views.
- Preserve the original torso clearance, metal leg coverage, defense, forging and animation logic. Check isolated and rounded geometry, the orientation of the shield at both mounts, other tier hashes and mixed outfits. Verify the build, targeted tests, two-client smoke and PR checks.
- Visual risk. No release until human review.

## Implementation

- Iteration 2. Local df468f7 matches 735774b4c1f2657c2fb5c8954b96b9a3d7b589b4. Added armorAdamite.js and the Adamite-only paths in the painter cache, shield selection and back mount. No catalog or gameplay edits.
- The draft had four loose cells when the HD chest was narrowed and rounded. Inset the plate by one cell. The new regression reproduces the old issue and passes on the current model. All 32 targeted checks passed.

### Adamite armor verification · 2026-12-15 11:18 UTC

- Independently tested the recovered 735774b4 game changes on the local copy of main 28fa11b. Production build, two-client World 1 health, movement and chat smoke, and 68 focused tests all passed. These cover armor, rigging, locomotion, remote animation, metal tiers, forging, shields, equipped bag items and quest rewards.
- Compared SHA-256 hashes of six voxel grids per set for 60 registered painters. All six Adamite grids changed. The other 354 and their shield mount dimensions were unchanged. All 16 mixed greave and boot combinations of Adamite with the other eight metals preserved the two pieces without overlap.
- All 24 standard and HD models across four kits and three outfits had finite geometry and transforms. The full HD set had connected helmet, chest, gauntlets, leg sections, boots and shields. The two open-hand casting variants retained the same diagonal thumb joints as the baseline. The HD warrior with the shield has 15 visible meshes, unchanged, and 120,252 triangles, down from 124,040. The standard model fell from 62,452 to 59,752.
- Tested 1,072 local and 1,072 remote frames on Paladin and Warrior models with the Adamite one-handed hammer and sword. Walk, run, guard, attack combos, roll, recovery, stowing and drawing passed. All transforms were finite and exactly one shield mount was visible on every frame. The amber sun remained above the wings when blocking and stowed.
- Verified the six catalog item previews plus the full set and hunter fit inside the square default camera view. The portrait and all eight other previews differed from the baseline. Tests used the game model builders, without a physical device, account, save or production deployment.

- Integration 9068e14e contains the same five original blobs, based on 28fa11b. The complete local suite passed 2,012/2,012 with zero skips. Matched studio images include the front, rear, close-up, raised shield, stowed shield and standalone shield. No merge to main or deployment.
- Browser smoke passed on High with a local test character eligible for Adamite. Movement, evade, hammer attack, wrist shield, village dialogue and quest advancement passed. No external player data was used.
