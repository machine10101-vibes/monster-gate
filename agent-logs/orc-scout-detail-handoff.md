### Orc Scout visual update · 2026-12-19 UTC

- Branch `codex/orc-scout-detail`, iteration 2. Implementation 149f85311fb5f782c92b73958b5b038156f49c4d.
- Target — distinguish a lightly equipped melee scout from the front and rear. Keep combat, joints, drops and stats intact.
- Added a swept crest, paint, amber eyes, curved tusks, ear hoop, scarf, shoulder guard, bracers and a strapped field pack. Matched full, portrait and back comparisons rendered from both meshes. The model grew from 38,956 to 41,964 triangles with the same 12 meshes.
- npm run build passed. npm test passed 67/67 tests available in this partial workspace. node server/scripts/smoke.mjs passed two-client movement, chat and health. Local Chromium WebGL drew 41,964 triangles using the game material in windup, mid-swing and idle pose checks. No live gameplay session.
- Initial blade attachment test selected the forearm. See failures log for the corrected selector. After reviewing the latest 12 entries, propose using named attachment pivots in pose checks. Verify by reordering sibling meshes and checking the same blade still moves. No workflow rules changed.
- Risk low, visual only. Awaiting human review. No merge or deployment.

