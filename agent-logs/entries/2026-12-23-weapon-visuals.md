# 2026-12-23 — Metal, rare and monster weapons resculpted

- Request: "go over and improve on the resolution, design and visual render of all of the metal weapons rare weapons and monster weapons", skipping the ones already reworked, with before and after images.
- Looks only. Damage, reach, recipes, drops, names, grips, sizes in the hand and everything World 1 runs are unchanged.
- Resolution: 187 weapons are now carved from 1.8 to 3 voxels where there was one, sized the same in the hand.
- Design: every one is a new sculpt from what it is made of. Nine metal swords and nine spears with a shape each; for the twelve great monsters a sword, pair, spear, scythe, wand, longbow, shortbow, crossbow and one-handed hammer; the tiger, raptor, pirate, cursed, orc and rex weapons; 23 daggers; and eight boss drops (Pinionbolt, Jawspear, the scythes of Morrowgaunt, Velthra and Grimthresh, Brakk's crook, Ashara's wand and Hellrend).
- Render: the fine sculpts are lit by the shape round each corner instead of by cube faces, hollows are darkened and edges brightened, seams, brushed steel and wood grain are painted in, and metal carries a glint that moves.
- Files: `src/entities/forgeKit.js` (the sculpting tools), `gearMesh.js` (the mesher and the metal material), `forgedMetals.js`, `forgedBeasts.js`, `forgedWilds.js`, `forgedHammers.js`, `forgedDaggers.js`, `forgedRares.js`. All are drawn through `buildHeld`, so the hand, the belt, the forge, the bag, the vault, the character window and other hunters show the same model.
- Left as they were, because they had been reworked already: two-handed swords, hammers and staffs, great axes, the metal daggers, one-handed hammers and two-handed gear, Sobekar's set, the cyclops and cinderkin sets, the Sunless Court and Blackrock drops, and the instance relics.
- About 5,000 lines of the old sculpts that nothing draws any more were removed. All 406 held models were hashed before and after the removal: identical.
- The blade trails of Velthra's and Grimthresh's scythes were moved to the new blade tips. No other motion changed.
- `agent-logs/weapon-art/render.mjs` draws any weapon of any checkout on one stage; the before and after pictures beside it were made with it.

## Failures and retries

- 2026-12-23, forged hammers, iteration 1. 75,000 to 98,000 triangles each. Cause: heavy heads at 2.5 voxels to one. Retry: 2.1 (1.8 for Fortressbreaker). 51,000 to 73,000, inside the range of the weapons already in the game (23,000 to 90,000).
- 2026-12-23, `tests/daggers.test.js`, `monster-weapons.test.js`, `pickaxe-hold.test.js`, iteration 1. "sobekarfang reaches 0.82m, a sword 3.25m"; "budgeblade reaches 3.55m". Cause: the tests multiplied voxels by one fixed size, and the new models have a finer grain. Retry: each model's own `size`. The limits themselves are unchanged. Passed.
- 2026-12-23, daggers, iteration 1. Specks not joined to the hand on the Skyrend, Grimthresh and raptor daggers and the end of the cursed one. Cause: thin barbs and wicker finer than a voxel. Retry: `done({ whole: true })` drops what touches nothing. Passed.
- 2026-12-23, `tests/weapon-rig.test.js`, iteration 1. "velthrascythe: the blade clears the ground (0.02)". Cause: the new blade hung 15 cm lower when carried. Retry: the three great scythes' blades shortened to 0.7 m. Passed.
- 2026-12-23, `tests/glow-nan-guard.test.js`, iteration 1. "wrap the base in max(..., 0.0) or clamp(..., 0.0, 1.0): src/entities/gearMesh.js:236". Cause: two powers in the new metal glint. Retry: both clamped. Passed.
- 2026-12-23, build time of a weapon, iteration 1. Meshing one took about four times as long as before. Cause: six passes over the whole box of the model. Retry: look only where there are faces, on a padded grid. Twice as fast; the geometry of 11 weapons compared number by number is the same.
