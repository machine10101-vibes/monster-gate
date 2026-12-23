# 2026-12-23 · Wood fires in camps and hearths

Goal: carry the hunter's tinderbox artwork to permanent wood fires. Preserve each setting's equipment, lights and blockers, and keep scenery out of the cooking and fuel systems.

Implementation: share the oak geometry and shader, animate only when drawn, keep tile fires on their owning group, scale billboards with the stack. Replaced the character stage's old flame and box particles. Covered all five Oakhollow trainers, Deepwell, orc and Arctic rings, pirate cook fires, jungle tripods, Casindora spits, Falenstine fireplaces and Titan's Fold. Existing torches, braziers, forges and magical fires stay distinct.

Verification on the task branch based on 1d7ce221, before review:
- Production client build passed. Server smoke passed (two clients, movement, chat and health).
- node --test tests/wood-fire.test.js tests/hunter-campfire.test.js tests/camp-carry.test.js tests/camp-scenery.test.js tests/gather-same-view.test.js tests/den-looks.test.js tests/casindora-settlements.test.js tests/falenstine.test.js tests/smithy-hall.test.js tests/north-jungle.test.js tests/deepwell-camp.test.js — 66 passed. Includes ground heights, shared geometry, stage re-entry, tile ownership, vault/forge, hunter fire lifetime, remote fires, walking and wards.
- Local Chromium WebGL render with the character stage and a trainer camp in isolation: inspected both fires, shader time advanced, all five camps built. No live player session or physical phone check.
- GitHub to run the full suite on the complete checkout. No merge, deployment or persistence change.

Local verification retries (UTC, Dec 23):
- 12:34–12:36, iteration 1. Partial local snapshot: "Could not resolve './denStone.js' in src/world/foldProps.js", then "mountToast" missing from src/ui/lootFeed.js and an older character-carry assertion "'bow' !== null". Restored revision-matched dependencies and tests from main. Build and carry checks passed.
- 12:37, iteration 2. Older tests reported "vinecrest cracks 97/5250" and "Expected values to be strictly deep-equal" for the trainer list. Restored the corresponding current tests and terrain modules without changing those assertions in this PR. Rerun passed.
- 12:38, local preview. "/usr/lib/chromium/chromium: not found", then "ERR_CONNECTION_REFUSED" across sandbox processes. Ran the installed headless Chromium and a watcher-free Vite server together. Both renders passed.
- Review: recent failed checks include conflicts in shared log files. Keep the per-task entry and verify every importer of a removed model against the remote tree before testing, especially with partial local copies. This caught Deepwell here.
