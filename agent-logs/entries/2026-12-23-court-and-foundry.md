# Sunless Court and Blackrock Delve environments

PR #757, codex/blackrock-dwarf-art, following d2c2e7f. The owner requested both environments and authorized merging and publishing the combined visuals. Scope is client art only.

## Design and changes

The sea-blue Drowned Gallery leads to a floating jewel orbit over the well. The violet guard hall leads to a stepped eclipse behind the Prince. Star and aisle inlays stay below the caustics. Blackrock has five lit furnace bays, wall reliefs, chain hoists, a foundry skyline and moving spillways in the two lava pools. Batch stone and light by room. Only the orbit pivot and two ten-instance highlight buffers move.

## Verification and release

- Local verification copy with the two instance sources from d2c2e7f and updated ground renderer from 848fa28. Production build, two-client server smoke and 44 focused tests passed. This is a partial checkout. Full npm test, persistence checks and integration with concurrent main changes run in GitHub Actions.
- Reviewed 12 views with both real den builders and Chromium WebGL, a fixed inspection camera and local lights. Compared the old and new collision arrays. All 59 Court and 123 Delve circles matched exactly. No changes to paths, monsters, combat, drops, inventory, saves or accounts.
- Release pending at commit time. Track the tested revision on PR #757 and the resulting merge's Pages and World 1 workflows. Verify the published client build identifier after publishing.

## Iterations (UTC, 2026-12-23)

- 15:46, 1, dependencies. Checking a cached flame import against d2c2e7f returned “GitHub API error 404” for fixtureFlame.js. The cached working copy included an unrelated flame branch. Restored the Court and prop code from the exact PR before editing. No dependency on the other branch.
- 15:47, 1, hearth placement. Built the unmodified den. Zero of the four proposed hearth lights appeared because the 7 by 7 floor clearance failed at all candidate walls. Replaced this unused path with recessed wall bays. First render showed a grate partly behind a stone step and a vertical seam behind the Prince.
- 15:51, 2, framing. Moved the eastern bays onto flat wall sections and fitted the grates to their width. Backed the eclipse with night glass. Aligned the orbit and lowered floor warmth. Repeated the render using the new main terrain renderer. Placement review showed the backs of the original spillways could cross the lava edge.
- 15:53, 3, clearance. Shortened both spillways and moved them toward the pool centers. Rechecked the 12 views, tested every spillway box against the actual wet cells and compared both collision arrays. Passed.

Reviewed the latest twelve archived failure headings. Proposed improvement for future visual changes: compare generated prop counts with planned counts in addition to route tests. The missing hearths passed the old route checks. The new test asserts all five lit bays are present.
