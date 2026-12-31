# Party draws and hunt improvements

Branch `codex/party-draws-and-hunt-improvements`, PR #1056. Owner requested all ten, starting with loot, followed by merge and publication.

## Handoff
- Design: equal chances per shared drop for every eligible hunter unless passing. A timeout enters the draw. If all pass, save the item by drawing once from the whole party. Keep legacy clients, nonparty ownership, arrow recovery and separate gold shares. Show simultaneous timers.
- Implementation: 862af0c for draws. Follow-up adds a short PvE skill buffer, adaptive distant scenery reveal, confirmation times on account writes, readiness and ranged escape setup, recipe tracking, relic shortcuts, a recap of recent World 1 monster hits and two device-local hotbar presets. No database migrations or changes to drop rates.
- Verification: 50/50 focused Node tests in combat-loot, arrow-recovery, hunt-prep, instance-progression and mg-item-hotbar. Two WebSocket clients passed server/scripts/smoke.mjs on one local World 1, including movement, chat and health. Syntax and whitespace checked. Full build and tests delegated to PR workflows on the complete repository. Physical handset, signed-in production multiplayer and browser playthrough remain unverified.
- Risks: retest with real network latency and check handheld tray/recap size and movement into Gilantre on High. User approved merge and publish. At handoff the release is pending checks.

## Environment recovery (UTC, iteration 1)
- 2026-12-31 12:55. Source access failed with “SSL certificate problem: self-signed certificate in certificate chain” then “could not read Username” on the Git proxy. Used the connected GitHub app and checked blob hashes.
- 12:56–13:02. Partial local dependency copy lacked lowDens.js, statBounds.js, keybinds.js, finderFx.js, huntFeel.js and skin.css (ERR_MODULE_NOT_FOUND or ENOENT). Missing Vite gave “vite: not found”. Restored the server and focused dependencies from c86d68d. Full browser imports and build require CI.
- 13:02–13:05. Stale local den definitions caused “Cannot read properties of undefined (reading 'name')” then “reading 'dmg'”. Refreshing Casindora and grand boss data required bossShapes.js. The rimeraider preview compared [1,153,3] to [1,81,2] until the matching grand and low bestiaries were restored. Rerunning passed without changing expected stats.
- Critic proposal: verify a partial workspace against the base commit before diagnosing level regressions. Add a fixture that opens two concurrent party drops and answers the latter first (included). No workflow or policy changes.
