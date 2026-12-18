# Copper and iron armor

- Branch `codex/copper-iron-armor`, starting from 3392aea2afbcba7ecb5f794c9c68224c95c006f7. Design iteration 1.
- The two Greyrock tiers share their original geometry. Give copper a curved, open helm and hammered plates with touches of patina. Give iron a closed, vented helm, overlapping shoulder plates and a dark split tabard. Carry each motif through the matching shield.
- Show the wearable pieces and shields with matched camera, pose and lighting. Retain stats, animations, slot boundaries and the other tiers. Check both isolated slots and assembled bodies.
- Risk is visual. Require build, focused tests, smoke and full PR verification before handoff for approval. No deployment during review.

## Implementation and verification handoff
- Iteration 2. GitHub source b7cb1ace9e09166545a8eb0a48a5731466d2f2c3 matches the local verification commit cf9b363 on the task branch. The three renderer files and tests/greyrock-armor.test.js are the only source changes. Standard and HD torso bounds match the original again after a draw clearance issue.
- Independently run the focused metal, monster, shield and rig tests plus the build and server smoke. Check both sides of assembled HD characters and mixed boots and legs, and compare unrelated tiers. The full suite runs in CI. Append evidence here and in progress.md. Hold for human review.
- Iteration 3 supersedes iteration 2. Recheck local 42b2ea7, equivalent to c5bdfd2b4b8fa8c9cd0d2673a3a3431806187ad7. The new iron back mount rotation makes its point face down. Only humanoid.js and the new test changed in this iteration.
- Iteration 4 supersedes iteration 3. Verify 6cd80cf (76f47c5390f95f16c8f0a655c9b6b9bb222e4a93) including the original metal slot boundary at row 10. Only the assignment of rows 10 and 11 between boots and legs and the related test changed.

## Independent tester, iteration 4
- Local 6cd80cf passed `npm run build` with Vite import and chunk size warnings. `node server/scripts/smoke.mjs` passed two-client movement, chat and health. `node --test tests/greyrock-armor.test.js tests/monster-armor.test.js tests/monster-trophies.test.js tests/mg-metals.test.js tests/shield-two-hand.test.js tests/weapon-rig.test.js` passed 32/32.
- All 12 target grids changed. SHA-256 hashes for the other 348 grids matched 3392aea2. All 32 metal leg and boot combinations involving copper or iron matched their expected rows after the seam fix. After HD rounding each upper arm, forearm and closed fist was connected on both sides. The assembled iron shield tapered down at both the wrist and back in standard and HD models.
- Two complete outfits and four mixed outfits passed geometry and joint checks on standard and HD rigs. Verified shield visibility on stow and draw, movement, guard, attack, roll and idle across 1,032 HD pose frames. Two remote outfits passed 62 frames. No tester device playthrough or deployment. Full suite assigned to GitHub Actions. Hold for human review.
