# Frame performance handoff

- Task and branch perf/hud-stream-poses
- Iteration 3 of 6
- Designer goal is unchanged graphics and online timing with fewer HUD writes, distant checks and invisible character transforms.
- Implementation d8ae346c8ad45fda53b1405fbf827746ac3e8757 with final render dispatch 8af83652a45c1b210627763741ca59c9943b9246 and seven regression tests. Only the performance changes are on this branch. #1034 remains separate.
- Tester ran node --test tests/frame-work.test.js, the focused suite, npm run build, npm run test:persistence, node server/scripts/smoke.mjs and paired High-quality browser measurements. See the task entry for measurements, failures and retries and the PR for final checks.
- Critic proposes alternating implementations on a shared scene, with a rendered pixel comparison.
- Risk is limited to client-side caches and render visibility. Verify on representative hardware for device FPS.
- Human merge decision outstanding. Unpublished.
