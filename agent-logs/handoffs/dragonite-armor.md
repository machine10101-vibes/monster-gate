# Cinderfall Dragonite

Task branch codex/dragonite-plate based on d0386ac. Iteration 2, local implementation f6880fa.

- Design a matched Dragonite Helm, Platebody, Gauntlets, Platelegs, Boots and Shield using the volcanic metal palette. Keep the swept horns, eyes, overlapping wing plates, glowing sternum and carved shield legible in the catalog and on the hunter. Preserve item data, torso bounds, leg seam and both shield mounts.
- Added a dedicated painter and shield relief, registered both and reused the upright back mount and wrist pivot. The first rounded chest and spurs had detached cells. The fitted version restores their support and retains a solid ivory fang finish.
- Tester should verify the production build, server smoke, armor tests, unchanged gear, mixed kits, both detail levels, catalog, avatar and shield movement. The implementer runs the full suite, matched renders and local Chromium village smoke.
- Low risk, visual change. Hold for human review. No deployment.

## Review evidence

Source commit 3988c39ea6ac3a81ac6a51a633821702cb17785a matches the tested implementation. The tester ran both production builds, 76 focused tests and a two-client smoke check successfully. All six models and both horns fit the relevant catalog views. The shield stayed upright in guard and on the back. The nearest tested gauntlet vertex stayed more than 0.024 world units behind the shield plane. The HD warrior with a stowed shield uses 3.2% more triangles. Mobile frame time remains unmeasured.
