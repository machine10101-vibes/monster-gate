# Volcanum Wing visual review

- Task codex/volcanum-wing, iteration 2. Preserve the silhouette of paired dragon wings, violet skin and molten blades. Improve the skull, fittings and icon. Preserve hand pivot, reach, damage, rarity and the Heart necklace.
- Implementer updated weaponsVolcanum.js and icons.js and added a geometry regression test. First pass had detached voxel tips on some diagonals. Retapered the claws and horns to join every part.
- Independent verification needed for production build, server smoke, focused tests, size, necklace and icon. Parent covers full suite and browser.
- Cosmetic risk from extra triangles and depth. Awaiting visual approval. No deployment.

## Tester evidence
- Independent local tester passed 671ba18. Production build succeeded with dynamic import warnings (`npm run build -- --outDir ../qa-build`). All 14 focused tests passed (`node --test tests/*volcanum*.test.js`). Local `node server/scripts/smoke.mjs` passed two-client movement, chat and health checks.
- Compared the held model with the previous one via `node ../qa-wing.mjs`. Width 1.5642, length 2.1879, center (0, 0, 0.83655) relative to the grip and scale 0.0099 stayed unchanged. Depth grew from 0.1584 to 0.2178. Two meshes in each. Triangle count rose from 69,268 to 91,702 (+32.39%). No mobile performance benchmark.
- Gear data matched, and both worn and laid-flat Heart of Volcanum voxel buffers and offsets matched exactly. The 16×16 axe icon rendered with valid palette colors in the canvas stub.
- Proposed future check: keep a per-item triangle comparison with the visual review for rare weapons, to flag added cost alongside changes in silhouette.
