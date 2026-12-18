# Varkarn's Unbreakable Greatsword

- Branch `codex/unbreakable-greatsword` from a29e0b5. Iteration 1.
- Design target. Keep maroon chitin, old gold, ringed ivory and the living amber vein. Make the silhouette readable in a small slot, and put a ruby crest on both faces. Preserve the two hand positions, model scale, trail endpoint and HD detail pass. Change only the model for varkgreatsword.
- Evidence required. Render the original and final buildHeld meshes under matched lighting, compare sibling model hashes, run equipment and rig tests, the production build, tests and smoke.
- Implemented the visual change in src/entities/weaponsVark.js and added a surface visibility check in tests/greatswords.test.js. The original and new models are exported. All other Varkarn weapon hashes match. Local setup retries recorded in failures.md.
- Low risk. No persistence or networking changes. Owner review pending. No deployment from this branch.
- Independent tester. Code d51891a passed npm run build, node server/scripts/smoke.mjs, 19 equipment and rig tests, and a 256-frame pose check. No source changes during verification. The triangle count increased by 36%, with two mesh parts and the HD pass retained.
- Full npm test passed 1,921/1,921 with zero skipped. No deployment from the test session.
- Integration with e3783f1. Repeated build, server smoke and 23 equipment tests successfully. Confirmed the model matches the studio renders. No production writes.
