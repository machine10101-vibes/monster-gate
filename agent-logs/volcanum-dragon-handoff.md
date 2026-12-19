### Volcanum dragon visual update · 2026-12-19 UTC

- Branch `codex/volcanum-dragon-detail`, iteration 2, implementation 0131fd17c6dfbcde53ea67d3bec0087aee3dac78, based on b660b64e.
- Goal — make the dragon's face, heat and wing shape readable at boss and portrait scale. Keep the same pivots, AI, hit detection, drops and wearable equipment.
- Changed the horn and cheek silhouettes, eye sockets, fangs, overlapping chest and shin plates, recessed lava and violet wing panels. Compared original and updated meshes in matched studio views. Added finite mesh bounds and a triangle budget check. The rig grew from 194,176 to 209,656 triangles (+8.0%).
- Verification — npm run build passed, npm test passed all 66 available tests in the partial workspace, and the 13 Volcanum tests passed again. The two-client World 1 smoke passed movement, chat and health. Checked 240 pose frames for finite transforms and glow across idle, roar, windup, breath, slash preparation, tail recovery, dive and landing. Rendered the updated mesh in local Chromium using the game's WebGL material. Verified the two edited files and their shared model helpers against the GitHub commit.
- Scope — visual change only. The local checkout is partial. Full CI and an interactive playthrough of unrelated quest and village systems were outside these checks. No production data or infrastructure changes.
- Review — keep the mesh cost check alongside the rig test and compare same-camera renders for future boss revisions. Awaiting human review. Unmerged and unpublished.
