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
