# Fishing catch models · December 22, 2026

Branch art/distinct-fishing-catches, based on a19fae5. Visual changes only. Review before merge. No deployment.

## Verification

Built the client in a local Monster Gate snapshot with the current catch renderer, player and fishing dependencies overlaid. Ran the World 1 move/chat health smoke test successfully. Rendered the 17 pairs of meshes offline with vertex colors and inspected their silhouettes. Added tests for mesh uniqueness, triangle budget and cooking variants. All 98 targeted checks passed including the 14 catch animation tests. No live browser gameplay check or full clean checkout run.

## Failures and retries (Pacific time)

- 23:45, iteration 1. Git transport failed with “could not read Username”. Used the GitHub connector for source and commits. Missing rockSculpt.js, BUILT_IN_XP and SKILL_RATES traced to snapshot age. Retrieved matching dependencies and passed the original 17 fishing checks.
- 23:49, iteration 2. The new tuna failed “shark.ink > tuna.ink * 2”. Lightened the indigo dorsal region. Shark test passed. Chromium launcher reported “/usr/lib/chromium/chromium: not found”. Used software projection of the actual voxel geometry. Revised shrimp eyes, grouper fin and squid tentacles after review.
- 23:50, iteration 3. Full local suite 2040/2048. Eight ENOENT failures for missing publish workflow, README and protocol files. Restored these snapshot files and reran all affected suites successfully.
- 23:52, iteration 4. Newer fishing-catch test reported “Cannot read properties of undefined (reading 'root')” for two remote poses. Local Player predated the haul animation. Loaded the current Player and its dependencies including skillXp, hunterFeet and applyPoison. Both poses passed.

Recommendation for future checks is a combined render of all raw, cooked and burnt catches with a fixed camera and a second view at inventory scale.
