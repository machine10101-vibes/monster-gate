# Volcanum armor

- Branch `codex/volcanum-plate` from 0e940441. Design iteration 1 of 6.
- Upgrade Cinderscale Plate, Ashhide Leathers and Magmaweave Robes. Retain the Volcanum trophies, palette and silhouettes specific to the three classes. All five body slots must work individually and together without changing the game rules.
- Review matching renders on the real HD rig, check the small rig and mixed gear, run armor regressions, build, full suite and server smoke. Keep simulation, progression and inventory definitions unchanged.
- Cosmetic client change. Human review before merge. No production deployment requested for this change.

- Implementer handed off source 0cae2c68cf57ef8f3bbedaa6d7efe3aa384f0c08 (local 328e6f1). Plate, leather and robe painters, signature layer and regression test only. Matched baseline captured. Reviewed all three front views. In the initial preview the bright brow obscured the eye slit. Darkened that ridge, then reduced hidden surfaces. Geometry probe showed in-bounds, single connected sculpts for all 15 body slots. Fifteen targeted tests passed.
- Independent tester on local 328e6f1. npm run build, node server/scripts/smoke.mjs and 30 focused checks passed. Checked six standard and six HD rigs, including mixed armor, over 912 HD frames plus 31 remote frames. All nine leggings and boots combinations were independent. All 285 slot grids from 57 unrelated sets matched the baseline. The first pose probe counted the nocked arrow as a second weapon. Its corrected rerun passed.

- Implementer review of the matched front images confirmed separate eye slits, ember lenses, flame crown and the three different chest treatments. The matched studio renders show mesh colors and emission under fixed lighting.
- PR #595 opened for owner review. Source commit 0cae2c68cf57ef8f3bbedaa6d7efe3aa384f0c08 passed GitHub test-and-build (49074783232). No changes to the class kits, gear values, character rig, or shared dragon trophies.
- Final verification for source 0cae2c6. GitHub Actions run 49074783232, job 150956165443, passed npm test -- --test-force-exit (1,949/1,949, zero skipped) and the production build. Local runs were stopped after output stalled under load. World 1 verification run 49074783261 also passed the full 1,949-test suite without forced exit.
