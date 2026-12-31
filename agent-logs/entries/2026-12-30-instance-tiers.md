# Instance progression by effective level

Branch fix/instance-tier-progression. Implementation 1d431bbb4fc0678fa98b853468df707bd2626e10. Balance changes only. Pending review and CI. No production writes, merge or deployment.

## Observations and changes

- Read-only review of balance v157 found a level 133 wraith above a level 40 sewer boss. A sewer sword dealt 77 damage and a level 250 Darksycle sword 33. Dividing unrelated base stats by an editable boss level kept inversions in both ladders.
- A loaded balance now tiers all 29 instances at their effective levels, including the eight without an explicit instance setting in v157. A guard has 35–55% of boss level if shared. Unique lieutenants can reach 85%. Health and ordinary damage follow common curves. Specials scale relative to the original attack. Instance HP and damage replace inherited defaults. Explicit Balance edits to monsters retain their relative scaling and can deliberately vary the curve.
- Weapons scale by family, defense by slot and material. A reference level of 250 puts a one-handed sword at 76. Points and shares start from medians by slot or set material with existing share caps. Like-for-like gear can tie. Retain item edits, requirements, crafting, drop chances and the combat mitigation cap. Shared spawns outside instances stay independent.
- Preview, Balance, Content, bestiary and World 1 use the encounter values. No saved levels or item records changed. Existing items also follow these numbers when balance loads.

## Verification

- Independent test replay of v157 locally matched all 808 cave spawns across 131 instance/type pairs on level, HP and ordinary hit and 1,291 item and set rows on power and bonus values. No boss HP or ordinary hit inversions. The wraith is now 22 and the swords deal 28 and 76.
- New tests sweep all instances at 1, 40, 150, 250, 330 and 999. 26 local checks passed independently, then two additional World tests passed after dependency recovery. Local total 28 (15 runnable instance-level cases, 2 progression, 11 stat override). Two-client World 1 smoke passed for health, snapshots, movement and chat. Syntax and diff checks passed. Use the PR checks for full suite including the renderer-dependent Balance test and production build. No manual browser playthrough.
- Reviewed ten Dec 29–30 entries. Several failures came from assumptions about the integration path. Proposal for review only — keep a saved-default fixture in each balance regression and compare against the spawned server monster. The sewer case would fail under the old relative formula.

## Failures and recovery, UTC

| Time | Task and iteration | Attempt and error | Cause and retry | Outcome |
| --- | --- | --- | --- | --- |
| 23:14 | checkout 1 | git clone, SSL certificate problem: self-signed certificate in certificate chain. Mirror retry could not read Username. | Scratch environment lacks an authenticated checkout. Used GitHub API at 04d9ed5 and verified file hashes. | Focused checkout available. Commit metadata had no tree field (Unable to store "tree"). Used base commit as tree reference. |
| 23:16 | imports 1 | ERR_MODULE_NOT_FOUND for grandGearKit.js, attackCombos.js, gate.js | Dependency retrieval incomplete. Fetched static imports before rerunning. | Dashboard and spawn audits run. |
| 23:20 | tests 1 | SyntaxError: unterminated string literal (detected at line 18) | Local test edit script misquoted an apostrophe. Corrected quoting. | Test edits applied. |
| 23:21 | verification 1 | npm run build reported sh: 1: vite: not found. npm test and smoke returned ERR_MODULE_NOT_FOUND: Cannot find package 'ws'. Stat tests lacked progress.js and ENOENT for main.js and mmo.js. | Partial checkout without installed packages. Retrieved missing files, pinned ws 8.23.0 source, then rogue.js and social/constants.js after missing-module diagnostics. | Stat tests, World tests and smoke pass. Full build and suite delegated to PR CI. |
| 23:22 | audit 1 | Local scratch output showed a hit of 1237 for Darksycle. | Read overworld STATS.dmg instead of spawned dmg before applying blowMul. Replayed using the same attack input as World 1. | 281 before mitigation, verified with regression test. |
| 23:24 | local browser 1 | /usr/lib/chromium/chromium: not found | The system launcher had no browser binary. Used cached Chromium with Playwright. | Instances logic passed at 1366 and 390 px with a mock admin endpoint and thumbnails off. Tested preview, invalid input, Undo, save and reload. No production write. |
| 23:30 | PR check 2 | admin-current-content.test.js, Cannot read properties of undefined (reading 'level') | An older XP test passed the old type and numeric boss-level arguments to previewRow. Switched it to Blacktide Cove and its actual boss, adding a direct check of drafted level. | Isolated XP/gold test passed for both drafts and four rates. Rerun full CI for the updated test. |

Additional local sweep with v157 settings checked 2,375,622 numeric values from 1 through 999 across encounter, gear and set stats. No decreases or nonfinite values. This checks progression, not encounter play difficulty.

## Iteration 3

2026-12-30 23:42 UTC, World 1 integration. Loading a Balance-only document tiered every instance, producing `7 !== 20` on the manual damage field in server/tests/stat-overrides.test.js. Reproduced locally. Activate the shared ladder only with a recognized instance level and restore Balance-only mode on a complete reset. The first edit now previews that transition and explains its scope. Version 157 already has 21 instance levels and uses the shared ladder. Rechecked the previously failing integration test, existing and first-save browser flows with mock responses, and two-client smoke. Added a regression covering activation, preview and full removal. Full verification reruns on the PR.
