# Silverleaf Rune plate

Branch codex/rune-plate based on 328ffa9. Iteration 2, local implementation ecd1d14.

- Redesign Rune Helm, Platebody, Gauntlets, Platelegs, Boots and Shield together. The violet facets, silver edges and luminous diamond should stay legible in the catalog and on the hero. Keep the original torso bounds, boot seam, shield frame and gear data.
- The new Rune painter owns the six models. Only Rune uses its fist-centred shield pivot. The first fitting extended the central belt below the original hem and allowed the hand through the shield. Corrected the hem and pivot and verified six regressions.
- Verify a production build, two-client smoke, equipment tests, both detail levels, mixed gear, inventory framing, and local and remote movement against the original game. Check the village in local Chromium on High and compare matching studio views. Low risk, changes are cosmetic.
- Hold for visual review. No production deployment.

## Verification

- Independent build, smoke and 84 focused tests passed on ecd1d14 and again on bbd5334. The only follow-up to the fitted model enabled the existing greedy mesher for the Rune Shield. It reduced the cost of the inscription while retaining the original voxel grid.
- The earlier model and 354 non-Rune grids remain the comparison baseline. Local renders use matched camera positions and game models. The full verification results accompany the pull request.
