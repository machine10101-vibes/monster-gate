## Instance loot · 2026-12-23

Added a fixed mixed draw of 105 class pieces across the 21 registered encounters. All rare equipment stays transferable. The World 1 reward allowlist migration is staged for release. No production changes.

### Verification

The production client build passed. All 176 targeted checks passed in the local working copy, including actual World 1 spawn selection, corpse grants, motion, combat, quest rewards, gear models, transfer after wear and Exchange eligibility. Generated 105 renders from the item models. No live player session or production transaction was used. The working copy combines pinned repository sources and an older local snapshot, so the complete CI suite still needs to run.

### Retries (UTC)

- 10:56 · First build and tests reported UNRESOLVED_IMPORT for limbJoints.js, missing mountGearId and missing armor painters. Synced omitted model, data and UI dependencies from the same revision and reran. Subsequent MISSING_EXPORT errors for skillPointsEarned, BLADE_GUARD and SKILL_POINT_PER_KILLS resolved after refreshing the relevant consumers and dependencies.
- 10:58 · A redundant identity replacement aborted the ornament edit before writing. Removed that replacement and reran. All models have distinct shape signatures.
- 10:59 · Tests reported “darkprince: one weapon for each class” and “relicdarksyclewarrior can be granted”. Separated the previous weapon family assertions from the new encounter pool and checked the latest SQL allowlist. Fetched missing historical migrations and quiver renderer after ENOENT and a null model. All 115 focused tests passed.
- 11:02 · Extended server checks exposed missing groundPrivate, a stale combat-loot bag check and “b.updateWading is not a function” in the mixed snapshot. Synced the matching modules. Four forced-roll checks still expected only the prior drops. Updated them to check the exact union and confirm delivery. All 176 checks passed.

- 11:05 · Integrated main at 304dbf1 into the feature branch after changes overlapped the progress log. The first local run reported ERR_MODULE_NOT_FOUND for textileModels.js and MISSING_EXPORT for shearStand, SNIP_AT and itemMenuOpen. Restored the matching gathering and menu modules in the local verification copy. The build and 176 tests passed.

For future checks, start with a complete revision-matched working copy to avoid stale module failures. Feature commit 7d5a8c2 is in PR #830, pending review.

- 11:18 · Full GitHub gameplay checks found 21 stale forged-gear assertions counting the new found drops. Scoped those assertions to forged gear and reran the release workflows.
