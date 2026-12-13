# Budge Dragon armor | codex/budge-dragon-armor

Design, iteration 1. Give Budgescale a ridged snout and gold scutes, Budgehide a leaf-frilled cowl and leather harness, and Emberweave a flame motif and wing-shaped hem. Preserve all trophy mounts, equipment data and animations. Verify each slot, compare the original renders against matching views, and run build, tests and two-client smoke. Visual risk only. Human review before merge.

Implementation 2ffaac4. The three new painters in armor.js own the full slot shapes. The existing plate signature provides the crest and back scales. Retained mounted horns and wing frills. Added a test for slot separation, model bounds and loose details. Verify locally with npm run build, two-client smoke and focused tests. Full npm test runs in GitHub verification.

Final source 20b639d36299c8080e36cb73bad008db4b3e047b (local 68801fa), iteration 4. Inset the raised cuff and shoulder borders to prevent detached pixels on rounded HD arms, then extended the outer plate across more of the shoulder. Inlaid the front trim to keep the HD arm continuous. Kept the arm silhouette test intact. No merge or publication before human approval.

Independent tester, iteration 4, local 68801fa. `npm run build` succeeded with Vite chunk size and import warnings. `node server/scripts/smoke.mjs` passed health, movement and chat for two clients. `node --test tests/monster-armor.test.js tests/monster-trophies.test.js` passed 9/9. All 15 Budge slot grids changed and the 285 others kept their original SHA-256 hashes. All nine leg and boot combinations matched their separate rows. Both HD shoulders, forearms and closed fists stayed connected after rounding. The closest Budge arm silhouettes differ by 54 voxels against the required 40.

Three complete sets and three mixed looks passed on standard and HD rigs. Joint matrices stayed finite through 912 HD movement, attack, roll and idle frames plus 31 remote frames. Earlier silhouette and trim issues are recorded in failures.md. Full suite assigned to GitHub Actions. No device performance test or deployment by the tester.
