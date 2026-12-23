# Blackrock character and equipment art · PR 757

Branch `codex/blackrock-dwarf-art`. This follow-up to 2bc4eed carries the original hall art forward and reconciles the seven character sculpts with the current main branch. The shared progress and failure archives stay at their main versions.

## Design and implementation

- Match the orc warband's scale of detail. Distinguish the hunter, cannoneer and warrior through their headgear, shoulder plates and weapon construction. Keep the newer bolt and hammer poses.
- Supply the four Delve ranks' fitted body and skirt parts through the shared rig's painter hooks. Keep their bracers on the forearm and cache geometry by rank.
- Give Gorrim's five weapons working metal fittings, vents and blade stamps. Carry the King's swept crown and diamond heartcoal into his five weapons and five pieces of plate. Use the existing grips and item ids. No stat, combat, navigation, drop or save changes.

## Checks

The verification copy used cached project dependencies and a partial checkout refreshed from 00664e1 for the model, rig and instance files. The subsequent changes on main through 651b660 are logs only. The production build and two-client movement, chat and health smoke passed. 42 focused tests passed across the two instances, rare drops, dark elves and dwarves. Full-suite results are tracked separately by PR CI.

Compared software renders of the original and proposed geometry with identical camera angles, lights and scale within each pair. Checked the seven enemies beside the orc reference, arm poses, the loose pieces, the weapons on the hunter and the assembled armor from front, side and rear. Checked all ten weapon grids against the 20,000 occupied voxel limit. The largest had 17,553. These previews do not exercise motion over a full live encounter.

## Retries and review (UTC, 2026-12-23)

- 15:26 · iteration 1 · Source lookup returned “Action failed” on armorBlackrock.js and “GitHub API error 404” on hunter.js. The former was transient. The hero builder is in humanoid.js. Retried using the file list from PR 782 and the catalog imports. Both sources resolved.
- 15:29 · iteration 2 · Front view showed green trim crossing the hunter's goggles. Moved the hood back and rechecked both lenses. Wrist detail protruded at the edge of the rounded gauntlet. Moved the trim onto the cuff face and checked the rounded mesh.
- 15:33 · iteration 3 · The garrison tests reported “The input did not match the regular expression” for the blackrockking and darkprince KITS entries. The local copy of scripts/gen-roam-spots.mjs predated both. Restored that file from the baseline commit without changing the tests. Both passed. Increased contrast beneath the Delve helmets and repeated the focused checks.
- Reviewed the last 12 project failure headings and recent merge conflicts. Keep visual handoffs isolated per task and compare the local dependency revisions with the base before treating a failed content assertion as an art regression. Verify by running both instance suites against the same checkout.

Risk is client rendering. Await human review of the PR head before merging or publishing.
