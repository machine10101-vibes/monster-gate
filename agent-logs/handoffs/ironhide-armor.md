# Ironhide armor

- Branch `codex/ironhide-armor` from 28fa11b. Design iteration 1.
- Build a recognizable Varkarn silhouette with a trunk mask, lapped oxblood shell, gold brows, paired tusks and a faceted vein crystal. Give the Ironhide Bulwark a related mammoth face. Reuse the existing trophy attachments.
- Match the camera, pose and lighting across the studio comparisons and local High graphics captures. Verify mixed outfits, isolated and finished geometry, hand and back mounts, thumbnails and local and remote animation. Preserve the other two Varkarn sets, gameplay, forging and item data.
- Cosmetic client change for visual review. No production deployment.

## Implementation and test handoff
Iteration 2 replaces the generic cover on Ironhide only, seats the belt and lining inside the plates and restores the original Bulwark envelope. The Varkarn shield faces up on both mounts. All 16 local Ironhide, monster armor, trophy and Varkarn gear checks passed. Run the build, independent rig and catalog checks, and server smoke. Full suite and browser coverage run separately. Report failures with exact evidence.

## Independent tester
Production build, 16 focused tests and two-client server smoke passed. Vite reported large chunks and mixed imports. Only the six Ironhide grids changed across 60 sets. Checked 24 standard and High rigs, mixed leg seams, catalog framing and 2,144 simulated player and remote animation frames. One shield stayed visible per frame, with the crown upright both guarding and stowed. The High warrior with shield used 182,554 visible triangles, down from 198,564. No blocking issues found. Human visual review remains pending.

## Final checks
Source 2a86a9c51eda56fee0d2332374dd059644b9031e. The first High render exposed belt and shoulder lining, fixed in the second iteration. Confirmed the original shield dimensions and anchor. The local full run passed 2,013 tests. High graphics guest checks covered movement, evasion, attacks and advancing the village quest through Mira. See the progress and failure logs for evidence and the proposed shoulder connectivity check. Low cosmetic risk, human decision pending, no deployment.
