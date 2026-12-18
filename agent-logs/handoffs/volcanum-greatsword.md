# Volcanum’s Greatsword

- Task branch `codex/volcanum-greatsword` from d4e0e8f, iteration 1.
- Design target. Make Volcanum’s molten heart and wing silhouette readable on both flats. Keep cinder scale, horn, obsidian and lava. Preserve grip, reach, item ID, stats, trail, animations and HD detail. Keep all other Volcanum weapons unchanged.
- Verify the catalog, mesh connectivity, hero fit, drawn and carried appearance, production build, tests and server smoke. Export the original and revised meshes at the same scale for matched studio views.
- Risk is visual only. No persistence or production infrastructure changes. Owner review before merging.
- Implemented in src/entities/weaponsVolc.js and src/entities/humanoid.js. Reuses greedyMesh only for this sword. New tests in tests/mg-volcanum.test.js cover geometry cost, connectivity and two-sided lava.
- Eleven focused checks passed. Baseline and revised buildHeld exports show 68,278 and 59,762 triangles respectively, both with two children. All ten sibling grids have unchanged hashes.
- Independent verification of the source in 2ab699f. The build, two-client smoke, 25 equipment and rig checks and a 256-frame armored pose probe passed. The optimized mesh preserved all 38,414 exposed unit faces and corner colors versus the reference. A stale model reference in the initial probe was corrected and logged. No game code changes or deployment by the tester.
- Full npm test passed 1,926/1,926, with no skipped tests.
- Matched studio views reviewed. Ready for owner review, no deployment.
