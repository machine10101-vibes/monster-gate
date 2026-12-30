# Gilantre movement handoff

- Task and branch — perf/gilantre-crowds, based on the tested #1036 tree. Iteration 1.
- Design — prepare the actual full-detail NPCs and equipped tavern hunters in the background. Preserve current visuals, talk prompts, shadows and simulation. Avoid repeated passes over inactive scenery and distant joints. No game rule or network changes.
- Acceptance — measure a crossing of the west gate, test the same figures and fallback, exercise gear, approach and retreat, check gameplay and the production build. Human release decision pending.

- Iteration 5 — local 0c1258f, GitHub 2a2d77d045e17e7af055caa40d9a01d94c8f1562. Added the bounded worker, town rig transfer, direct tavern outfit, visibility skips, timings and regression tests. Linked to the existing streaming PR for joint review.
- Tester and critic — see [the measurements, retries and proposal](2026-12-30-gilantre.md). Recheck all PR jobs before release.
- Risk — client rendering, medium. Cold close-range fallback still runs inline. No server, auth, player data, payments or infrastructure edits. Awaiting human release decision.
