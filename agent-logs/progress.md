# Development loop progress

### Orc Scout visual update · 2026-12-19 UTC

- Branch `codex/orc-scout-detail`, iteration 2. Implementation 149f85311fb5f782c92b73958b5b038156f49c4d.
- Target — distinguish a lightly equipped melee scout from the front and rear. Keep combat, joints, drops and stats intact.
- Added a swept crest, paint, amber eyes, curved tusks, ear hoop, scarf, shoulder guard, bracers and a strapped field pack. Matched full, portrait and back comparisons rendered from both meshes. The model grew from 38,956 to 41,964 triangles with the same 12 meshes.
- npm run build passed. npm test passed 67/67 tests available in this partial workspace. node server/scripts/smoke.mjs passed two-client movement, chat and health. Local Chromium WebGL drew 41,964 triangles using the game material in windup, mid-swing and idle pose checks. No live gameplay session.
- Initial blade attachment test selected the forearm. See failures log for the corrected selector. After reviewing the latest 12 entries, propose using named attachment pivots in pose checks. Verify by reordering sibling meshes and checking the same blade still moves. No workflow rules changed.
- Risk low, visual only. Awaiting human review. No merge or deployment.

### Volcanum dragon visual update · 2026-12-19 UTC

- Branch `codex/volcanum-dragon-detail`, iteration 2, implementation 0131fd17c6dfbcde53ea67d3bec0087aee3dac78, based on b660b64e.
- Goal — make the dragon's face, heat and wing shape readable at boss and portrait scale. Keep the same pivots, AI, hit detection, drops and wearable equipment.
- Changed the horn and cheek silhouettes, eye sockets, fangs, overlapping chest and shin plates, recessed lava and violet wing panels. Compared original and updated meshes in matched studio views. Added finite mesh bounds and a triangle budget check. The rig grew from 194,176 to 209,656 triangles (+8.0%).
- Verification — npm run build passed, npm test passed all 66 available tests in the partial workspace, and the 13 Volcanum tests passed again. The two-client World 1 smoke passed movement, chat and health. Checked 240 pose frames for finite transforms and glow across idle, roar, windup, breath, slash preparation, tail recovery, dive and landing. Rendered the updated mesh in local Chromium using the game's WebGL material. Verified the two edited files and their shared model helpers against the GitHub commit.
- Scope — visual change only. The local checkout is partial. Full CI and an interactive playthrough of unrelated quest and village systems were outside these checks. No production data or infrastructure changes.
- Review — keep the mesh cost check alongside the rig test and compare same-camera renders for future boss revisions. Awaiting human review. Unmerged and unpublished.

### Silverleaf Rune armor · 2026-12-16 UTC

- Implementation 4be7b05b48b758cecce5cb2a597e5a5231a56f0f and mesh optimization d6f82e637cbb30ab8c32ea341f8e619b64023e50 on codex/rune-plate, based on 328ffa9. Gave the five Rune pieces and shield a bespoke metal painter and aligned the shield on both mounts. No changes to recipes, stats, inventory or saved data.
- The independent build, two-client smoke and 84 focused tests passed. All 354 other grids matched the baseline. The original sculpt passed 24 model checks, 118 boot pairings, item framing and 2,144 local and remote animation frames. All six Rune regression tests passed after fitting the torso and gauntlet.
- Used the existing greedy mesher for the shield. It removed 9,266 triangles. The complete warrior with shield now has 64,302 triangles on standard and 131,358 on High, up from 62,452 and 124,040. Separate luminous surfaces raise visible meshes from 15 to 28. No physical device profile.
- Reflection on recent verification failures. Add the guard-pose clearance check to the shared metal equipment tests. Reproduce the intersection at a 2.72 radian tilt with the old pivot and verify the new pivot keeps every fist vertex behind the face. No changes to project rules.
- Visual review pending. No merge or production release.
### 2026-12-13 · Darksycle armor

- Implementation 4be7b05b48b758cecce5cb2a597e5a5231a56f0f and mesh optimization d6f82e637cbb30ab8c32ea341f8e619b64023e50 on codex/rune-plate, based on 328ffa9. Gave the five Rune pieces and shield a bespoke metal painter and aligned the shield on both mounts. No changes to recipes, stats, inventory or saved data.
- The independent build, two-client smoke and 84 focused tests passed. All 354 other grids matched the baseline. The original sculpt passed 24 model checks, 118 boot pairings, item framing and 2,144 local and remote animation frames. All six Rune regression tests passed after fitting the torso and gauntlet.
- Used the existing greedy mesher for the shield. It removed 9,266 triangles. The complete warrior with shield now has 64,302 triangles on standard and 131,358 on High, up from 62,452 and 124,040. Separate luminous surfaces raise visible meshes from 15 to 28. No physical device profile.
- Reflection on recent verification failures. Add the guard-pose clearance check to the shared metal equipment tests. Reproduce the intersection at a 2.72 radian tilt with the old pivot and verify the new pivot keeps every fist vertex behind the face. No changes to project rules.
- Visual review pending. No merge or production release.
### Steel and mithril armor · 2026-12-14 UTC

- Steel and mithril share the base metal shapes. Use separate profiles on the six slots of each set, with a muted red quartered cross for steel and a blue star for mithril. Keep the original torso, boot and shield limits. Design and test criteria are in the steel-mithril-armor handoff.
- Implementation 55816addd91f1c7de28011799e3fe0643bb0168b matches local verification f9db3a1. The isolated slots and standard and HD torso bounds passed. Verified mixed legs and boots across all nine metals. All 32 targeted tests passed after beveling the sides and strengthening the mithril shoulder tips.
- Rendered matched HD poses from the original and revised player models. The full characters carrying shields went from 124,040 visible triangles each to 122,196 for steel and 120,068 for mithril. No claim about runtime speed.
- Reviewed recent failures including detached trim after HD rounding. Proposed check for future armor changes — count connected components on the final rounded limbs, comparing open hands to the original thumb geometry. This detected gaps in the draft shoulder trim that isolated slot tests missed. No deployment.
- Independent tester, iteration 2, local f9db3a1. Production build, two-client smoke and 32/32 focused tests passed. Tested 32 metal leg and boot pairings, confirmed the 348 unrelated grid hashes stayed unchanged and checked both shield mounts. After HD rounding each helmet, chest, closed limb segment and shield formed one connected component. Open-hand thumb joins matched the original. Six standard and six HD rigs passed, including 1,032 local and 62 remote animation frames. Full suite assigned to GitHub Actions. No deployment.
- Suggested regression test after reviewing the failure log. Verify the rounded chest and both shoulder grids on a fully equipped player before meshing. The original model has four separate components on each chest and upper arm. The revised steel and mithril models have one each.
- In an isolated copy, combined both registries with the pending copper and iron edits in #607. The six armor regression tests passed together. This task branch remains independent of #607.
### 2026-12-13 · Darksycle armor

- Captured Duskscale, Duskhide and Gloomweave on the original HD rigs. The small crest on the leather cowl stops short of the trophy crystal. The plate still shows base brown sleeves. Improve these transitions and distinguish the three outfits while keeping the original rig, slot IDs and silver dragon trophies.
- Implemented three class-specific silhouettes at 3644014c4cac0c7bbd6cc3202bf032ca71857db7. Layered skull plate and silver fangs, masked crest and cross-body leather sash, pleated robes and crescent clasp. Kept the silver horns and tail attachments. A regression test checks placement and connectivity for every slot on blank grids, including separate leg and boot regions.
- After correcting the robe buckle, all 16 focused checks passed. Matched studio views use the same HD humanoid geometry, poses, lighting and cameras. Visible colored meshes total 104 in both sets of three characters. Triangle counts totaled 354,812 before and 350,420 after. No claim about device frame rates.
- Independent tester, local 60ab3b6. The production build, two-client movement, chat and health smoke and all 16 armor, trophy and Volcanum tests passed. Hashes against the baseline changed for all 15 Darksycle pieces. All 285 slot grids from the other 57 sets matched. All nine combinations of Darksycle legwear and boots preserved their selected pieces.
- Checked three full and three mixed outfits on both standard and HD rigs. All 912 HD frames of movement, attack, evade and recovery retained finite transforms and one equipped weapon. A remote hunter with mixed armor passed 31 frames. No browser playthrough or device performance measurements. Full-suite verification is separate in GitHub Actions.
- Suggested follow-up after reviewing recent failures. Keep the nine mixed leg and boot combinations as a regression check. Compare each row with the corresponding full set, then verify that changing one boot color makes the check fail for that pairing.
- Review package contains 11 studio images. The optional Chromium inventory capture was unavailable, as recorded in failures. No changes to gameplay data. Awaiting human approval to merge and deploy after pull request verification.

### Volcanum armor · design · 2026-12-13 UTC

- The three sets share separate trophy meshes. Keep these in place and distinguish the outfits with silhouettes and color on the underlying body pieces. Match lights, pose, camera and materials across comparison renders. The original HD figures include 118,308, 123,024 and 117,516 triangles respectively.
- Implemented in 0cae2c68cf57ef8f3bbedaa6d7efe3aa384f0c08. Kept shared trophies, removed the redundant stock metal ornament pass on Cinderscale, and added distinct details to every body slot. Tests for monster armor, trophies and Volcanum passed 15/15. Final HD mesh totals were 125,028 / 111,836 / 120,976 triangles with 42 / 36 / 38 visible meshes, the same mesh counts as before. Net change across the trio was −1,008 triangles.
- Independent tester on local 328e6f1. The production build and two-client movement, chat and health smoke passed. All 30 focused tests passed. Comparing five armor slots across 60 registered sets showed all 15 Volcanum grids changed and the other 285 unchanged. All nine combinations of Volcanum leggings and boots preserved the original cells of their selected pieces.
- Six standard rigs and six real HD rigs passed including mixed equipment. Checked 912 HD frames of movement, attack, evade and recovery plus 31 remote frames with finite joint transforms. No live browser playthrough or device performance measurement. A pose-probe retry and a full-suite delay are documented in failures.md.
- After reviewing recent timing and test setup failures, I suggest moving the server and socket cleanup in world-trees.test.js into a test teardown hook. Verify that the test process exits even if an assertion fails before the final close.
- Final verification for source 0cae2c6. GitHub Actions run 49074783232, job 150956165443, passed npm test -- --test-force-exit and the production build. Raw logs show 1,949 tests passed, none skipped, cancelled or failed, including the new Volcanum armor check. Local full-suite runs were stopped after output stalled under load. The complete count comes from GitHub.
- GitHub World 1 verification 49074783261 passed the complete suite without forced exit (1,949 passed) and the production build. PR #595 is for human review. No merge or production deployment.

### Adamite armor · 2026-12-14 UTC

- Design. Make Adamite distinct from the earlier tiers with a gilded scarab, shell plates and a faceted amber sun. Keep the ore colors and all gameplay data. See the adamite-armor handoff for acceptance criteria.
- Implementation 735774b4c1f2657c2fb5c8954b96b9a3d7b589b4 corresponds to local df468f7. Replaced the shared metal shapes for Adamite alone. Preserved the metal boot seam, torso clearance and shield mount dimensions. Adjusted only the Adamite back rotation to keep the sun above the wings.
- Iteration 2 passed 32 focused checks. The HD rigs exported in the same pose with a shield had 124,040 visible triangles before and 120,252 after. The nine armor tests also passed with #607 and #608 applied in an isolated copy. This branch has no dependency on either PR.
- Recent failure review. For future metal sets, include the narrowed and rounded chest in connectivity tests. The draft was connected on the slot grid but the HD pass separated four cells. The new Adamite test reproduces the draft issue and passes after the bevel fix. No deployment.

### Adamite recovery · 2026-12-15 UTC

- Recovered the original source commit 735774b4 and integrated main 28fa11b in 9068e14e. All five game and test files have the original blob IDs. The reconstruction in #615 is separate.
- Verified the matched armor, equipped and standalone shield exports against the earlier files. All twelve geometry and color buffers are byte-identical. Added a comparison from the Paladin guard pose using the same one-handed hammer on both sides.
- Independent test pass. Production build, two-client server smoke and 68 focused tests passed. The full local suite passed 2,012/2,012 with no skips. All 354 unrelated grids matched the baseline. All 16 mixed greave and boot pairings, 24 assembled models, 1,072 local frames and 1,072 remote frames passed. See agent-logs/handoffs/adamite-armor.md.
- Browser check at High quality using headless Chromium and SwiftShader. Confirmed the six equipped pieces, walked, rolled, attacked with the Adamite one-handed hammer and saw exactly one shield on the wrist. Speaking to Mira advanced Restless from step 0 to 1. No page errors. No physical-device performance test.
- After reviewing the recent failures, I suggest starting browser equipment tests by checking meetsReq and the held item on a test character before asserting placement. Verify with one under-level character and one eligible character. No rules, accounts or live data changed. Awaiting visual review.
### 2026-12-12 · Volcanum’s Greatsword

- Design on codex/volcanum-greatsword from d4e0e8f. The original exported model has 8,506 cells, four disconnected cells in two horn tips, and 68,278 triangles. Preserve the original tip and grip while giving Volcanum a distinctive volcanic silhouette.
- Implementation. Added wing-shaped guard, faceted hearth, split lava channel and integrated spires. Enabled the existing greedy mesh path on this item only. Eleven greatsword and Volcanum checks passed. The new HD mesh has 59,762 triangles and two mesh parts. All 13,498 cells are connected. The tip remains at 1.89 m. The ten other Volcanum models retained identical grid hashes.
- Independent verification of the source in 2ab699f. The production build, two-client movement, chat and health smoke, and 25 equipment and rig checks passed. The armored character carried one greatsword on the back and retained one held group with finite arm transforms through 256 sampled frames of motion, all three combo poses, evade and recovery. No live browser or phone playthrough.
- Checked the optimized mesh against the same refined model with standard opaque face culling. All 28,408 solid and 10,006 luminous unit faces matched in position, orientation and corner colors. Verified the ten sibling grids and unchanged reach against the baseline. After reviewing recent failures, I suggest adding a pose probe that reads the equipped model after changing armor and checks for distinct transforms over time. The corrected probe produced 252 distinct transforms in 256 frames.
- Full npm test passed 1,926/1,926, with no skipped tests.
- Verified the matched studio views of the two game models, with close-ups and a comparison on the same armored character. Code commit 2ab699f awaits owner review. No deployment.

## 2026-12-09 UTC — High graphics stays on

- A crashed or refreshed boot no longer drops the preset to Low. The next launch uses the player's saved choice, or High when they have not chosen one.
- Frame time no longer shrinks the render scale. Settings is the only switch. The landing tour still forces High.
- A deliberate Low or Medium choice is still saved and used on the next launch.
- Merged current main, which had brought the frame-time scale drop back for non-tour play. That drop is removed again.
- Verified after the merge: `npm test` 1734/1734, `npm run build`, `node server/scripts/smoke.mjs`. Publishing.

## 2026-12-09 UTC — Published the build number only in the Game Menu (#542)

- Owner approved "Merge and publish". PR #542 squash-merged to `main` as `cd7536ea` after `test-and-build`, `verify` and `verify-xp-persistence` passed (branch updated with `main` first; the log conflicts kept both sides).
- "Build and publish GitHub Pages" and "World 1 production verification" both succeeded; gh-pages `version.json` reads `{"build":"cd7536e"}`. No `server/` change, so no Render deploy.
- Not checked: the live site fetched directly (this container's network returns nothing for monstergate.online) and real phones.

## 2026-12-09 UTC — Build number only in the Game Menu

- Owner request: remove the game build number from every screen; keep it only where it shows in the Game Menu window ("Playing as … · <build>").
- Removed: the corner build tag on every screen (`#build-id` in `play/index.html`, its fill in `src/main.js`, its CSS in `theme.css`, `style.css`, `showcase.css`); the build line on the WebGL error card (`#gl-fail-build` and its fill in `src/ui/glFail.js`, CSS); the "Build" row on Options → Account (`src/ui/options.js`). Kept: `gm-build` in `renderGameMenu`. `BUILD_ID` is still used for the new-version check and save metadata, unchanged.
- Failure (iteration 1): full `npm test` had 1 fail, `tests/mg-hud-layout.test.js` MG-UI-52 still asserted the phone-landscape position of `.build-id`. Root cause: a test of the removed tag I had not found by grepping `build-id` (it matched the CSS class pattern only). Removed that assertion; re-run green.
- Verification: `npm test` **1701/1701** (tests updated: Game Menu is the only place, no corner tag, no build on the WebGL card or Account page). `npm run build` ok. `node server/scripts/smoke.mjs` ok. Headless Chromium on `/play/`: the build text appears nowhere on the title screen, `#build-id` is gone, the Game Menu shows "Playing as guest · <build>", Options → Account has no build, and `/play/?nogl=1` shows the WebGL card with no build. No page errors.
- Not checked: in a signed-in World 1 session and on real phones.

## 2026-12-09 UTC — Published one-per-slot resources (#540)

- Owner approved "Merge and publish". PR #540 squash-merged to `main` as `f87be420` after `test-and-build` and `verify` passed.
- "Build and publish GitHub Pages" and "World 1 production verification" both succeeded for `f87be420`; gh-pages `version.json` reads `{"build":"f87be42"}`. No `server/` change, so no Render deploy.
- Not checked: fetching the live `https://monstergate.online/version.json` from this container.

## 2026-12-09 UTC — Logs, fish and ore: one per bag slot, 99 in the vault

- Chopped logs, fish (raw, cooked and burnt) and mined ore, including coal, take one bag slot each. Arrows stay at 99. Bars, shafts, feathers, bones, potions and monster parts stay at 20 in the bag.
- The storage vault already stacked every gathered good to 99. Depositing these resources still merges them up to 99 per vault slot. Withdrawing stops at free bag slots, one resource each.
- Verification: `npm test` **1702/1702**, `npm run build` ok, `node server/scripts/smoke.mjs` ok (two clients, move + chat, `/healthz`). Not checked in a signed-in browser session. Not deployed.
- Critic: the latest failures are test greps that miss copy after it moves to another file. No third repeat of that on this task, so no rule change.

## 2026-12-09 UTC — Under the maps, and a mid-level class detour

- Continued the quest lines on `cursor/continent-quest-roads-15cf`.
- Far Milestones now goes under the charts: the Durnhal side halls (Deep Road, Echo Hall, Fungal Chasm, Glowcap Grotto, Underlake), the Falenstine drains past the quay stair, the Copperhold galleries down to the Motherlode, then back up at Southmead and Cinderfall. Four quests, levels 74–92, with choices. The line is 12 quests.
- Each class gets a level 50 detour before Durnhal: Two Flanks (warrior), The Side Halls (ranger), The Drains the Exam Skipped (mage), Two Flocks (paladin). Each walks both continents and asks a choice. Class chains are 19 quests.
- Verification: `npm test` **1715/1715**. `npm run build` ok. `node server/scripts/smoke.mjs` ok. Journal simulation completes the new quests for all four classes. Not walked in the 3D client. Not deployed.

## 2026-12-09 UTC — Far Milestones and class roads across both continents

- Task: review class quests and general quests so the hunt stays interactive and leads players across Noreldin and Casindora.
- Finding: the ten acts already cross both continents and the dens. Thirty-four lived-in places (farm towns, river banks, Southford, the Elderwood, the ash camps, the dwarf skirt, the western elves, the east coast, the ice and the mesa) were never a journal pin. From level 30 the four class lines repeated the same desert, ice, sewer and Durnhal corridor.
- Added `src/data/roadQuests.js`, series **The Far Milestones** (8 general quests, levels 8–68, chained off `mark`). Mira pins those blank places in walking order. Four of the quests ask the hunter to choose. The ten acts are unchanged (still 100 quests). The closing of the Gate does not require this line.
- Added one quest per class at level 72 in `src/data/classLate/farRoads.js`, inserted before each class's great hunt: **The Far Posts** (warrior), **The Unwalked Edge** (ranger), **Three Heats** (mage), **The Far Watches** (paladin). Each walks Noreldin and Casindora and ends on a choice. Each class chain is now 18 quests.
- Verification: `npm test` **1715/1715**. `npm run build` ok. `node server/scripts/smoke.mjs` ok (two clients, move + chat, `/healthz`).
- Not checked: walking the new roads in the 3D client. The journal simulation in `tests/quest-integrity.test.js` starts, steps and completes every new quest for all four classes. Not deployed.
- Critic: no new failure pattern. No rule change.

## 2026-12-09 UTC — Published "Enter the Gate" → title card (#537)

- Owner approved "Publish". PR #537 squash-merged to `main` as `789cec2f` after `test-and-build`, `verify` and `verify-xp-persistence` passed.
- "Build and publish GitHub Pages" and "World 1 production verification" both succeeded; gh-pages `version.json` reads `{"build":"789cec2"}` and the published `index.html` has `id="hero-gate-link" … href="/play/"`. No `server/` change, so no Render deploy.
- Not checked: the live site fetched directly (this container's network returns nothing for monstergate.online) and real phones.

## 2026-12-09 UTC — "Enter the Gate" opens the title card, not the login

- Owner request: "Enter the Gate" was taking visitors straight to the login; it should open the Play / Create an account window, and Play should then open the login.
- Landing (`index.html`): the hero "ENTER THE GATE" link (caption now "Play or create an account"), "Enter Monster Gate", and the "Enter the Gate" shown after creating an account now go to `/play/` (the title card). Only "Already have an account? Sign in" still uses `/play/?signin=1`. `src/site/copy.js`: `PLAY_HREF = '/play/'`, new `SIGNIN_HREF = '/play/?signin=1'`, used by `src/site/signup.js` for the Sign in link. The landing tour's Enter button (`src/landing/showcase.js`, embedded) now goes to `/play/`. Play on the title card already opens the sign-in form; unchanged.
- Verification: `npm test` **1701/1701** (landing tests updated for the new targets). `npm run build` ok. `node server/scripts/smoke.mjs` ok. Headless Chromium: clicked the hero link on `/` → `/play/` shows the title card with Play and Create an account and no login form; clicking Play opens the email/password sign-in panel; the tour's Enter button inside the landing frame goes to `/play/`. No page errors.
- Not checked: real phones.

## 2026-12-09 UTC — Published the Gate brood resculpt (#533)

- Owner approved "Merge and publish". PR #533 squash-merged to `main` as `27b64618` after `test-and-build` and `verify` passed.
- "Build and publish GitHub Pages" and "World 1 production verification" both succeeded for `27b64618`; gh-pages `version.json` reads `{"build":"27b6461"}`. No `server/` change, so no Render deploy.
- Not checked: fetching the live `https://monstergate.online/version.json` from this container returned nothing (network policy), so the live site's build was confirmed through gh-pages only.

## 2026-12-09 UTC — Gate Slime, Void Slime, Thorn Boar and Gate Wraith resculpted

- Owner request: bring the visuals of the slimes, the Gate Wraith and the Thorn Boar up to the other monsters. Branch `claude/gate-brood-sculpt-1796810014` off `main` (`4c99e120`). Client models only: no `server/`, no stats, hit circles, AI, saves or drops changed, so every player in World 1 sees the same new monsters.
- New `src/entities/gateBrood.js` (sculptKit, as for the yetis and the Orc Scout); the old box models are removed from `creatures.js`. Each is painted in the units its animation was written for, so `monsters.js` poses them unchanged: slimes and wraith are one `body`; the boar keeps `body`, `head`, four `legs`, `tail` at the same pivots.
  - Gate Slime: pooled lobed foot, wet glint, bubbles, round eyes, open mouth with a fang, leaf sprout with a bud.
  - Void Slime: darker body with a turning swirl, lit stars, burning slit eyes, toothed grin, seven Gate crystals with lit tips.
  - Thorn Boar: barrel, shoulder hump and haunch under a swept coat, mane, two rows of hooked thorns plus shoulder and flank thorns, a briar round the neck, long snout with disc and nostrils, great and small tusks, lit red eyes under a brow, pink-lined ears, separate front and hind legs with cloven hooves, tasselled tail.
  - Gate Wraith: folded shroud with a jagged hem running into nine trailing ribbons, ragged mantle with pale hem, deep hood with a drooping peak and trimmed rim, lit slit eyes with a cold flame, gold-chained Gate shard clasp, lit runes down the front and a Gate mark on the back, open sleeves, bone forearms with broken shackles and chains, clawed hands, lit motes at the tail.
- Cost: triangles 2,396 → 19,432 (Gate Slime), 2,398 → 18,756 (Void Slime), 6,864 → 42,880 (boar), 3,786 → 34,796 (wraith); the Orc Scout is about 46,000. Each is carved once (0.15–0.3 s in headless Chromium) and every spawn is a clone sharing geometry with its own material (the boar's leg pairs share too), so a pack costs one sculpt.
- Verification: `npm test` **1701/1701** (6 new in `tests/gate-brood-model.test.js`: parts and pivots, size and footing, triangle budget, lit parts, shared geometry, wiring). `npm run build` ok. `node server/scripts/smoke.mjs` ok. Browser (headless Chromium, `/play/?scene=0` tour): spawned two Gate Slimes, a Void Slime, two boars and two wraiths, ran 40 frames idle, struck each, killed each and ran the death animations through dispose with no page or console errors; screenshots checked. Before/after sheet rendered from a temporary art page (deleted, not committed).
- Not checked: a signed-in World 1 session and real phones (frame rate with a full meadow of the heavier models). Not merged or deployed at the time of this entry.

## 2026-12-08 UTC — Standalone landing at /; game at /play/

- Owner order (Brandon via MG Chief): the live site root must be a whole separate landing page, not a portal ring on the game title screen. Branch `cursor/standalone-landing-1dc7` off `main` (`ad74986a`). Do not touch #500 / `cursor/world-queue-1dc7` (still `1be14426`), `server/`, `mmo.js`, Supabase, saves, inventory, storage keys, auth, or Gate Pass logic.
- Vite multi-page: `index.html` = landing (`src/site/boot.js` ~7 KB gzip 3 KB). `play/index.html` = existing game (`src/main.js`). `version.json` stays at site root. Asset paths from `/play/` use `../brand/` and `/version.json`.
- Landing: approved copy (headline A, countdown 12:00 AM PT Jan 1 2027 = `2027-01-01T08:00:00.000Z`), hero three.js portal with poster fallback (`public/site/hellspire.jpg` + reduced-motion / low-end), waitlist client stub with TODO, Play → `/play/`. No game bundle, no WebSocket. Privacy/Terms remain `hidden`. No support email.
- Root deep links (`#access_token`, `type=recovery`, `?code=`, debug/photo/world/mmo, `#mgimport=`) forward to `/play/` preserving query+hash. `?ref=` stays on `/` and stamps the existing `mg-referral-code` key. `/reset-password/` unchanged (`PASSWORD_RESET_REDIRECT_URL` still `https://monstergate.online/reset-password`). `gameHref()` is `/play/`. Manifest `start_url` is `/play/`.
- Saves: `ANON_KEY` / `META_KEY` unchanged; same origin so `/` and `/play/` share localStorage. Verified by unit test.
- Verification: `npm test` **1661/1661**, `env -u VITE_BASE npm run build` ok (`dist/index.html` 11 KB landing, `dist/play/index.html` game, `dist/version.json` present). Owner pre-approved merge; Pages deploy follows.

## 2026-12-08 UTC — D23 tester extras (poster, fold, no socket)

- Branch `cursor/landing-portal-1dc7` / PR #503. Do not merge.
- Poster-first still (WebP 9 KB + AVIF 6 KB + CSS glow). Interactive drawer is a separate Vite chunk (`portal-*.js` **3.35 KB gzip**, budget 50 KB) loaded after idle/load.
- Poster fallback: prefers-reduced-motion, missing canvas, low-end (≤2 cores / ≤2 GB / save-data), first-frame FPS below 24.
- Phone 360×640 and 390×844: portal is an absolute overlay around the card. Play (`#btn-start`) and pass-code (`.mg-gatepass-code-input`) stay above the fold; measured on the tester preview.
- Pause still uses hidden tab + IntersectionObserver + `#title.hidden`.
- Landing load and portal click construct no WebSocket. Production preview: 0 sockets on `/` and `/landing-portal-preview/` including portal click. Only Play (`start()` → `ensureOnlineClient`) opens World 1. Vite HMR on `npm run dev` is not World 1.
- Tester preview: `/landing-portal-preview/` (interactive) and `/landing-portal-preview/standalone.html` (fold-only, no JS).
- Verification: `npm test` **1634/1634**, `npm run build` ok, `node server/scripts/smoke.mjs` ok. Not merged.

## 2026-12-08 UTC — D23 landing portal (do not merge)

- Branch `cursor/landing-portal-1dc7`. Title-screen hero gets a giant canvas Monster Gate portal (swirl, runes, particles) with an SVG fallback.
- Hover/touch parallax + ripples; click/Enter/Space plays a short open burst then focuses the existing Play / Gate Pass / sign-in CTA. CTA destinations unchanged.
- Caps DPR and particle count on coarse/mobile pointers; pauses when the tab is hidden, the portal is offscreen, or `#title` is hidden. `prefers-reduced-motion` is a static glow, no particles.
- Zero save/inventory/auth/Gate Pass/storage writes. No `server/`, `mmo.js`, `PROTOCOL.md`, or Supabase changes. Aria-label only new text: "Monster Gate portal".
- Verification: `npm test` 1628/1628, `npm run build` ok, `node server/scripts/smoke.mjs` ok. Not merged.

## 2026-12-08 UTC — Hold merge #499: resume-name spoofing

- Security review: hello ignored `slot_limit` / `name_taken` / `name_invalid` when a resume token was present (`if (!slot)`), then set `session.name` from client `hello.name`. A reconnect could appear as Admin or another player's name.
- Fix: always emit those create errors and close, even with a resume token. Resume loads the slot / `list_characters` row and never creates from `hello.name`. Display name is `row.name` or `slot.pose.name`, never `hello.name`. Saves omit `session.name`; adapters keep the stored `characters.name` (immutable after create).
- Tests: resume + reserved name, resume + taken name, resume keeps stored name, create errors still close with resume, save never writes a client-chosen name.
- Verification: `npm test` 1622/1622, `npm run test:persistence` 49/49, `npm run build` ok, `node server/scripts/smoke.mjs` ok. Not merged until CI is green.

## 2026-12-08 UTC — MG-SEC-11 World 1 character RPC (MG Servers)

- Branch `mg-servers/character-rpc` off latest `main` (no prior remote work on that name). PR against main; not merged. Production not touched. `ALLOW_DEV_TOKENS` not set.
- World 1 hello lists with `list_characters` and creates with `create_character` using the account UUID only. The Supabase adapter no longer inserts into `public.characters`. Saves/updates of existing rows are unchanged.
- Protocol hello errors: `{ type: 'error', code: 'slot_limit'|'name_taken'|'name_invalid', message }`. Client hooks in `src/net/mmo.js` were already on main from #494; kept and covered by tests.
- Verification: `npm test` 1616/1616, `npm run test:persistence` 48/48, `npm run ci:server` ok, `node server/scripts/smoke.mjs` ok (two clients, move and chat, /healthz).
- Risk: player persistence / security. Human approval before merge. Do not deploy until Brandon confirms the RPC is live.

## 2026-12-08 UTC — slot_limit copy mentions $3 extra slot

- MG Social draft `slot_limit` is now: "All your character slots are full. Buy an extra slot for $3, or delete a character to make room." Still marked pending Brandon's approval.
- Tests updated. Not merged.

## 2026-12-08 UTC — MG Social draft copy on #494

- `slot_limit`, `name_taken`, and `name_invalid` in `src/content/characterCreate.js` now use MG Social's draft, marked as a draft pending Brandon's approval.
- Inline name-rule strings stay `[placeholder]`.
- Tests lock the three draft sentences and drop the `[placeholder]` check on those keys.
- Not merged. CI to follow.

## 2026-12-08 UTC — Character create name UI (#491 companion)

Client-only companion to Dev #2 PR #491 (`create_character` RPC, service_role only). This branch does not edit `server/` or #491.

- Character create validates the hunter name before submit: 2–14 characters, `^[A-Za-z][A-Za-z' -]*$`, reserved whole names `admin` / `support` / `gm` / `moderator` (case-insensitive). Inline error in `#cs-form-error`; Create Hunter stays disabled while invalid.
- Friendly messages for `slot_limit`, `name_taken`, and `name_invalid` live in `src/content/characterCreate.js` as `[placeholder]` copy for MG Social.
- The browser still does not insert into `public.characters`. Local `roster.create` writes the account cloud save only. World 1 still inserts through `server/persistence/adapters/supabase.js` (`persist.createCharacter`). Flagged, not removed, until MG Servers wires the RPC.
- Phone: 16px name field, 44px submit, wrapping error, safe-area footer. Fixture screenshot at 390×844.
- Pending tab-close save (already on #493, `cursor/pending-tab-save-1dc7`): `writePendingSave` payload is `{ data, at, buildId, baseRevision, baseSavedAt }`. Confirmed on that branch; not mixed into this PR.
- Verification: `npm test` 1539/1539, `npm run build` ok. Smoke not re-run (no movement / attack / evade / village change).
- Not published. Please do not merge yet.

Critic (this task's test miss): tests that lock player-facing copy should import `CHARACTER_CREATE_COPY` (or assert the constant key) instead of grepping a source file for the sentence, so MG Social can swap placeholders without a red suite.

## 2026-12-08 UTC — Rebase #498 onto main after #499

- Rebased `mg-servers/join-queue` onto `6eab852c` (character create/list RPCs + resume-name fix).
- `hello` still identify → caps/staff → queue or `admit`. `admit` holds #499 list/create (`protocolCreateError` closes even with resume; stored name on resume). Queued hunters are not created until admission.
- Tests: queued first hello does not `createCharacter`; queued resume keeps stored name and does not create.
- Verification: `npm test` 1651/1651, `npm run build` ok, `node server/scripts/smoke.mjs` ok, `npm run ci:server` ok. Not merged.

## 2026-12-08 UTC — Join queue staff lookup on #498

- Rebased `mg-servers/join-queue` onto latest `main` (`efd3e0b8`, includes #488 / `support_staff`).
- `isStaff(userId)` looks up `public.support_staff` through `persist.isSupportStaff` (Supabase service-role client). Cached ~60s. Errors fail closed (not staff). `STAFF_USER_IDS` env allowlist removed.
- Verification: `npm test` 1637/1637, `npm run build` ok, `node server/scripts/smoke.mjs` ok, `npm run ci:server` ok. Not merged.

## 2026-12-08 UTC — Join queue security follow-up on #498

- Old clients (no `hello.caps`) get join-time `error` `zone_full` while queued so the Gate-is-full retry card still shows. One spot per account, including grace. TODO in PROTOCOL.md to drop this once the queue screen is live.
- Current `mmo.js` sends `caps: ['queue','idle']`. Idle kick / `idle_warning` only for `idle` caps. Clients without `idle` are not kicked unless `IDLE_KICK_LEGACY_MS` is set (default 0 = disabled); even then they are not sent `idle_warning`.
- `MAX_CONN_PER_IP` default 4 counts queued and pre-hello sockets. Queued sockets only accept ping/leave; floods close but keep the grace place.
- Verification: `npm test` 1631/1631, `npm run build` ok, `node server/scripts/smoke.mjs` ok, `npm run ci:server` ok. Not merged.

## 2026-12-08 UTC — World 1 join queue (MG Servers)

- Branch `mg-servers/join-queue`. Not merged. Cap is `WORLD_MAX_PLAYERS` (default 40). Overflow is a server-owned FIFO queue in `server/queue.js`, not a refuse.
- Auth + Gate Pass are checked on `hello` before queueing. One spot per account. Disconnect grace `QUEUE_GRACE_MS` (default 120s). Staff via `isStaff(userId)` / `STAFF_USER_IDS` (TODO: `support_staff` with PR #488). Idle kick `IDLE_KICK_MS` (default 15 min) with `idle_warning` ~60s before.
- Protocol: `queue_status {position, etaMinutes|null}`, `queue_admitted`, `queue_leave`, `idle_warning`, `idle_kick`. `src/net/mmo.js` emits those for the UI branch; no queue screen here.
- `/healthz` adds `queue` and `maxPlayers`.
- Verification: `npm test` 1623/1623, `npm run build` ok, `node server/scripts/smoke.mjs` ok, `npm run ci:server` ok.
- Not published. Do not merge until MG Developer #1's queue screen is ready if that is a gate.

## 2026-12-08 UTC — World 1 is full screen

- Join-time `zone_full` paints `error`/`zone_full` instead of a toast + offline dispose, so the hold card can show.
- Copy lives in `src/content/worldFull.js` (draft pending Brandon). Title "The Gate is full", auto-retry status, Try again, Gate Pass footnote ("Your Gate Pass runs to its expiry date either way. Waiting doesn't use extra time."), off-peak tip, optional Play solo.
- Auto-retry backoff 4s → 8s → 15s → 30s → 60s. Play solo keeps the signed-in account (not a guest).
- In-game `zone_full` (already welcomed) stays a live-socket toast.
- Verification: `npm test` 1533/1533, `npm run build` ok. Copy is draft pending Brandon. Not merged, not published.

## 2026-12-08 UTC — Pending tab-close save (rewind / cheat gate)

Tab close writes a tagged local copy first, then a keepalive upload. The copy is not trusted.

- Tagged with the last accepted cloud `revision` + `savedAt`, its own timestamp, and the build id.
- Next login: if the cloud record's revision/savedAt differs from that base (another device, or a World 1 logout save), discard and load the cloud hunt. Never upload the local copy.
- Same base: upload once through `pushEmailHunt` (the normal account-save path). Clear only after that save is accepted.
- Expired after 24 hours: discard.
- hunter `account-save` has no expected-revision condition. The client does not invent one. A server-side reject-if-newer check belongs to Dev #2 (#487).
- #487 no longer rate-limits account saves themselves; this path does not special-case `save_rate_limited`.
- Tests: `tests/pending-tab-save.test.js` (newer cloud discard, same base upload once, expired discard).
- World 1 full footnote copy lives on #492, not this branch.
- Verification: `npm test` 1532/1532, `npm run build` ok. Persistence path only; smoke script not required for this client save gate.
- Not published.

## 2026-12-08 UTC — In-app support backend (no UI)

Backend-only Help & Support for the UI developer to adapt. Branch `mg-dev2/in-app-support`. Not applied, not deployed.

- Migration `20261208130000_support_tickets.sql`: `support_staff`, `support_tickets` (including `source` and `reported_user_id`), `support_messages`, RLS (players select own rows; writes are SECURITY DEFINER / service_role), `is_support_staff(uid)`, rate limits (5 tickets / 24 h, 3 open, 30 messages / hour), size caps (body 4000 chars, client_info / p_context 16 KB, chat-lines truncated to 20 × 300).
- `create_report_ticket` for World 1 player/chat reports on the same queue.
- Edge function `support` with player ops (create, list, get, reply, close) and staff ops (staff_list, staff_get, staff_reply, staff_set_status, staff_set_priority). CORS/JWT match membership.
- Manual deploy workflow pins Supabase CLI 2.122.1 and targets only `xkytkzspqyqjpjsuscbb`.
- Adapter doc: `docs/support-api.md`.
- Verification: `npm test` 1535/1535, `npm run build` ok, `node server/scripts/smoke.mjs` ok (two clients, move and chat, /healthz). No in-game UI in this PR.
- Production still needs Brandon's approval, in order: apply the migration, deploy the function, insert `support_staff` for methisisyou@mail.grokbot.com.
- Renamed the migration to `20261208130000_support_tickets.sql` so it does not collide with PR #487's `20261208120000_save_history_retention_and_rate_limit`.
- Merged current `origin/main` into this branch after #486, #489, #491, and #495. Kept main's DASH membership payments and both progress-log entries. Post-merge verification: `npm test` 1570/1570, `npm run build` ok, `node server/scripts/smoke.mjs` ok. Not applied, not deployed.
- Merged `origin/main` again after #487 (`b869b008`). Kept both progress-log entries and main's save-history migration at `20261208120000`. Support stays at `20261208130000_support_tickets.sql`.
- #487's save-history test required 20261208120000 to be last; updated it to allow later migrations so support tickets can coexist. Post-merge verification: `npm test` 1592/1592, `npm run build` ok, `node server/scripts/smoke.mjs` ok.

## 2026-12-08 UTC — Debug lockdown: photo stays, debug/tp preview-only

- `?photo=1` still turns on camera-only photo mode in production, preview, and local DEV.
- `?debug=1`, `&unlock=1` and `&tp=` work only when `import.meta.env.DEV` or `VITE_ALLOW_DEBUG=1`. The gh-pages workflow does not set that flag.
- Production ignores those params silently: no teleport, no unlock grant, no save freeze, no debug badge. localStorage debug keys do nothing.
- Mock crowd / mockwake stay behind the same gate. `worldView.init({ mock: false })` wins over a production URL that still has `?mock=1`.
- Verification: `npm test` 1532/1532, `npm run build` ok. Not merged, not published.

## 2026-12-08 UTC — Open beta readiness audit (MG Developer #1)

- Wrote `docs/open-beta-readiness.md` from `main` at `f049dbba`. Inventory of combat, spawns, balance, skills, gear, crafting, gathering, enchanting, quests, economy, XP, PvP, map, UI, audio, login/picker, client saves, multiplayer visuals, performance, disconnect, bug-report, a11y, crash log, terms/privacy.
- Verification on that commit: `npm test -- --test-force-exit` 1510/1510, `npm run build` ok (1.09 s). Server smoke and browser core loop not run (recorded as gaps).
- Client P0: World 1 still keeps roaming slimes/boars/wraiths/Budge Dragons (`cullLocalOnlineMobs` + sticky `_culledWorld`); 409 saves treated as regression by timestamp; logout clears the refused local hunt without a confirm; `flushCloud` never uses fetch keepalive.
- Client P1: HP bars off-view, hit FX beyond 45 u, MG-SYS-13/14, MG-UI-53, High-quality default, no ToS/privacy/bug-report, no first-run overlay.
- Next: prelaunch landing + `PRELAUNCH_GATE` (reuse Gate Pass `{ op: 'redeem' }`), then P0 cull and save PRs. No merge, no publish.

## 2026-12-08 UTC — MG-UI-54 password reset

- Sign-in has a Forgot password? link. It asks for email and calls `resetPasswordForEmail` with redirect `https://monstergate.online/reset-password`.
- Unknown emails and Auth rate limits share one message. 60s send cooldown plus a per-email localStorage cap. Real per-address limit remains the Supabase Auth email rate limit.
- Dedicated GitHub Pages route: `reset-password/index.html` at `/reset-password/`. A bare `/reset-password` path keeps hash tokens and moves to the trailing-slash page.
- Recovery session (PASSWORD_RECOVERY / hash tokens), new password 8–72 characters, `updateUser`, sign out other sessions, return to sign-in with a success notice. Expired links can request a new email.
- Verification: `npm test` 1538/1538, `npm run build` ok, `node server/scripts/smoke.mjs` ok.
- Redirect URL `https://monstergate.online/reset-password` added on project `xkytkzspqyqjpjsuscbb`. Publishing. `wyvhnchwxzviztthoagi` untouched.

## 2026-12-08 UTC — MG-SEC-11 character create RPC (data side)

- Branch `mg-dev2/char-create-rpc`. Not merged. Migration not applied. Production not touched (`xkytkzspqyqjpjsuscbb` / never `wyvhnchwxzviztthoagi`).
- Migration `20261208100000_create_character_rpc.sql`: `create_character` / `list_characters` SECURITY DEFINER, execute `service_role` only. Slot cap = free `character_slots.base` (default 1) + paid slots from `character_slots.purchased` and `membership_payments.product = 'slot'`. Names: trim, 2–14 (live client/table, not the ticket's 3–16), charset as roster, reserved admin/support/gm/moderator. Per-account advisory lock. Duplicate `lower(name)` groups are reported in `character_name_duplicate_report`; rows are not deleted.
- `server/` unchanged (World 1 still inserts). Cutover for MG Servers is in `docs/character-api.md`.
- Client/edge `nameProblem` now rejects reserved names. Tests: `npm test` 1534/1534, `npm run build` ok, `npm run test:persistence` 41/41 after installing `server/persistence` deps. Smoke not re-run (no movement/combat/village change).
- Duplicate names in production were not queried (no production access). After Brandon applies the migration, `select * from public.character_name_duplicate_report`. The unique index `characters_name_lower_idx` already exists from 20261115074234, so live duplicates are unlikely.

## 2026-12-08 UTC — Open-beta save hardening (PR only)

- Production audit (project `xkytkzspqyqjpjsuscbb` only): 375 MB of 500 MB used; 359 MB is `hunter_account_save_history` (22,423 refused copies, 475 checkpoints, 200 recent). Device-session checks every 4s plus CORS preflight were on pace for ~640k edge calls/month vs a 500k quota.
- Migration `20261208120000_save_history_retention_and_rate_limit.sql`: keep 20 refused copies/account from the last 7 days, existing 50 recent + 30-day checkpoints; prune on insert; `prune_hunter_save_history()` for service_role; daily pg_cron with a hand-run notice if the extension is missing; one refused insert/account/minute; at most one **recent history copy** per ~10s. Account saves are never rate-limited (World 1 zone-change/disconnect and keepalive tab-close must land). Talent-rework guard unchanged. No one-time DELETE/VACUUM in the migration.
- Manual prune SQL: `supabase/manual/2026-12-08_prune_save_history.sql`. **Owner already ran step 1 (DELETE + VACUUM FULL) on Dec 8.** Migration is already applied in production. Remaining owner step: deploy the changed edge functions after this PR merges.
- Merged current `origin/main` (`b6f9622e`, includes DASH payments #489/#495, password reset #486, character-create RPC #491, character tabs #496) into `mg-dev2/openbeta-save-hardening`. Only conflict was this file; both sides kept. DASH membership code kept; this PR only layers CORS Max-Age and 10s DB timeouts on top. Migration `20261208120000` unchanged (already applied).
- Edge functions changed vs main: `hunter`, `membership`, `wallet`, `signup`, `admin` (plus `_shared/cors.js` and `_shared/dbTimeout.js`).
- Client: device-session check 4s → 60s, plus focus and visibilitychange.
- Verification after the merge: `npm test` 1575/1575, `npm run test:persistence` 41/41, hunter merge 7/7, `npm run build` ok. Not applied, not deployed, not merged. Remaining: push, wait for CI, confirm GitHub mergeable.
- Risk: persistence / schema / edge functions. Human gate required. Do not touch project `wyvhnchwxzviztthoagi`.

## 2026-12-08 UTC — Colosseum team fights

The sixth pass is live as #481.

- A promoted party leader can keep a 2v2 or 3v3 queue. The queue was checking the first hunter who joined the party, so it cancelled as soon as someone else was leading.
- A defeated fighter can leave, and a disconnect can drop one fighter, without forfeiting a teammate who is still standing. That hunter returns to where they queued. A later disconnect does not resume them inside the arena.
- The match ends when nobody from a team is still in it. A hunter who already walked out is not counted as still fighting.
- A hunter who disconnected still receives the win or the loss when the match ends.
- A later result updates their record and does not move them again.
- Attack nearest reaches as far as the equipped bow. A Colosseum shot spends an arrow only after the arena accepts a target.
- A living hunter who leaves still forfeits the team.
- Verification: `npm test` 1515/1515, `npm run build` ok, `node server/scripts/smoke.mjs` ok (two clients, move and chat, /healthz). No new screen, so no screenshot.
- Not published. The unpublished second pass (#476) and Group Finder (#474) were left as they are.

## 2026-12-08 UTC — Mechanics still open after the fifth pass

The fifth pass is live as #480.

- A heal, an inspect, a trade, and a stun stay inside one Rift run.
- A fainted hunter cannot accept a Colosseum ready check, so the arena does not stand them up at full health.
- On their own screen, a fainted hunter cannot change class, learn or train a skill, raise an attribute or a weapon, respec, equip a skill, wear gear, tame or call a pet, open a body, take its loot, drop a stack, finish a quest conversation, attune a portal, use the hotbar, or open the carving bench.
- Smithing, forging, fletching, smelting, and carving do not start. Enchanting does not bind, teach, or break down a piece.
- Verification: `npm test` 1499/1499, `npm run build` ok, `node server/scripts/smoke.mjs` ok (two clients, move and chat, /healthz). No new screen, so no screenshot.
- Not published. The unpublished second pass (#476) and Group Finder (#474) were left as they are.

## 2026-12-08 UTC — Twenty more mechanics, fifth pass

The previous twenty are live as #479.

- Two Rift runs no longer share sight, strikes, kill gold, bodies, ground stacks, or campfires. Each run keeps its own id.
- A body in a den, the Rift, or an arena cannot be looted from outside that place.
- Zone chat stays in one den and in one Rift run. The world channel is unchanged.
- A whisper to a hunter who is ignoring you says they are ignoring whispers.
- A fainted hunter no longer changes the gear other hunters see.
- On their own screen, a fainted hunter no longer catalogs a monster, opens the crate, forge, anvil, Colosseum board, market, exchange, or alchemy bench, buys a potion, moves crate stacks, claims a bounty, retaliates, or orders the wolf.
- A shared kill counts for the hunter who landed it and for their party. A bystander and a fainted hunter do not take the quest or the bounty. The body still appears.
- Smithing, forging, and fletching bars stop when the hunter faints, and the piece is not finished.
- Verification: `npm test` 1495/1495, `npm run build` ok, `node server/scripts/smoke.mjs` ok (two clients, move and chat, /healthz). No new screen, so no screenshot.
- Not published.

## 2026-12-08 UTC — Twenty more mechanics that were incomplete

- An arena match (`colosseum:…`) no longer shares its monsters, kill gold, or loot with a hunter standing on the ground outside.
- Hunters standing together can trade across an overworld tile name. A den, the Rift, and an arena still cannot. Accepting a trade with a fainted hunter is refused.
- A heal and an inspect stop at a den, the Rift, or an arena.
- A world tree cannot be felled from inside a den, the Rift, or the arena.
- A fainted dodge no longer banks invulnerability. A fainted hunter no longer shows a level-up, a cooked fish, or a combat flourish, and cannot bank an armor guard.
- A fainted leader cannot kick, promote, or change party loot.
- On the hunter's own screen, a fainted hunter is not healed, cannot talk, use a portal, or sell, and their strikes stop. Damage already ticking on a monster still lands. Quest visits do not complete while they are down.
- Logging out while fainted saves them standing, with health, at Oakhollow (or the charter dock). Signing in on an old save that still has 0 health does the same.
- Verification: `npm test` 1488/1488, `npm run build` ok, `node server/scripts/smoke.mjs` ok (two clients, move and chat, /healthz). No new screen, so no screenshot.
- Not published. The previous ten are live as #478.

## 2026-12-08 UTC — Ten more mechanics that were incomplete

- A defeated hunter stays at 0 health until they stand up on a portal or the Oakhollow return. A living hunter can still be healed. A fresh monster hit still cannot be overwritten upward.
- Party chat follows a block. The hunter who blocked someone does not see that person's party lines. Everyone else in the party still does.
- A defeated hunter cannot Need or Greed, open a Rift chest, invite or accept a party, swing, cast, light a campfire, or inspect. A downed partner is left out of the chest.
- World 1 fishing now requires the Tide Ledger tool the catch asks for. A plain pole still works. A net catch needs the small net. Tuna needs the ocean reel, from the character save or the account roster.
- A gather node in a den, the Rift, or the Colosseum cannot be worked from outside that place.
- Verification: `npm test` 1478/1478, `npm run build` ok, `node server/scripts/smoke.mjs` ok (two clients, move and chat, /healthz). No new screen, so no screenshot.
- Not published.

## 2026-12-08 UTC — Oakhollow waygate portal removed

- The stone waygate south of Oakhollow is no longer built. The meadow has no arch, no map mark, and no press-F plate.
- A rift is opened from Friends. The server no longer requires standing on that meadow. A party in the open world comes along. A den, the Rift, and the Colosseum still refuse it.
- Town teleport arches stay. Those are travel, not the old grouping portal.
- Verification: `npm test` 1470/1470, `npm run build` ok, `node server/scripts/smoke.mjs` ok. A dev-server guest opened Friends, pressed Enter a rift, and the realm became `rift`. The meadow at the old site has no arch (`world.waygate` is unset).
- Not published.

## 2026-12-08 UTC — Ten mechanics that were incomplete

- Colosseum ready checks now expire on the world tick. An ignored offer no longer locks both fighters in the queue.
- A party kill splits XP with the 8% group bonus and splits gold with no bonus. The killer gets the remainder. A downed hunter is left out.
- A Rift chest's gold is split across the hunters still standing. It is no longer paid in full to each of them.
- A defeated hunter cannot attack, loot a body, gather, pick up a ground stack, or open a trade. Fainting also ends a trade already open.
- Verification: `npm test` 1470/1470, `npm run build` ok, `node server/scripts/smoke.mjs` ok (two clients, move and chat, /healthz). No new screen, so no screenshot.
- Not published. This branch is not merged.

## 2026-11-26 — Player-data protection

- Director audit: recent Enforcer reset exposed a high-priority data-integrity bug. The cloud roster still held the account save, but an older World 1 snapshot could overwrite equipment/progression.
- Designer task: make account saves recoverable and reject silent progression rollback. Add bounded revision/checkpoint history and a restore function at the database boundary.
- Implementer: migration `20261126133000_account_save_history_guard.sql` has been applied to the Monster Gate Supabase project and committed to GitHub as `6c1e65464018d8461788d28419e0baf0818718a9`.
- Verification so far: database regression predicate returns `true` for XP rollback and bulk crafted-gear loss, `false` for an unchanged save. An account checkpoint exists for the current revision.
- Client hardening: protected save responses now restore the authoritative roster and suppress stale retry loops; regression test added in `tests/mg-save-protection.test.js`. Added `npm run test:smoke` (`build` + shader check).
- Verification: full `npm test` passed 493/493; targeted protection test passed; `npm run test:smoke` passed (shader check skipped only because Chrome is unavailable); `npm run test:persistence` passed 33/33 after installing its declared dependency.
- Release gate: no production application deployment/merge claim yet. Authentication/progress/database changes require human approval before production release.
- Harness limitation: this checkout contains no `AGENTS.md`, `agents/config.yaml`, `agents/orchestrator.py`, `tasks/`, or `skills/` files, and has no `.git` metadata, so the requested branch/commit workflow cannot be executed locally.

## 2026-11-26 — World 1 authoritative gathering

- Director: audit found the remaining P1 gap in `server/world.js`: online gathering depleted shared nodes but never credited the character, despite persistence already supporting goods and XP.
- Designer: define a server-owned yield contract for mining, woodcutting, and fishing. Derive item/skill/XP from the node type; persist the reward before depletion; reject duplicate same-frame requests; emit client `reward_update` frames only after the durable write succeeds.
- Implementer: added `gatherYield()` in `server/content.js`, awaited gather handling in `server/world.js`, an in-flight node lock, immediate persistence of goods + skill XP, and reward updates. Updated `server/PROTOCOL.md` and added an integration regression test.
- Tester: focused World 1 suite passed 18/18; full `npm test` passed 494/494; `npm run test:smoke` built successfully and shader check skipped only because Chrome is unavailable; `npm run test:persistence` passed 33/33.
- Release gate: local verification is complete, but this checkout has no `.git` branch/commit support. The change affects authenticated player progression/database writes, so production merge/publish requires explicit human approval and a deployment-capable checkout. No production-live claim made.

## 2026-11-26 — World 1 reconnect and position integrity audit

- Director: player reports repeated reconnects followed by location rewind. Render events show successful deployments and no recorded `server_failed` events in the recent window; app logs show process starts but lack per-socket close reasons. The verified source has a stale resume-pose cache and a background persistence rejection path capable of terminating Node.
- Designer: resume from the last server-accepted pose, load fresh saved state on same-account replacement, commit active movement every 15 seconds, retain transient save failures, and prevent discarded sockets from joining after asynchronous authentication.
- Implementer: refresh resume pose on disconnect; await replacement socket's final save and flush before loading; make periodic saves commit; track only in-flight disconnect saves; guard asynchronous hello after socket closure; catch background queue failures and retry transient writes.
- Tester: focused World 1 suite passed 21/21; persistence suite passed 34/34, including expiry, replacement socket, periodic save and transient database failure regressions. Full `npm test` passed 497/497; `npm run test:smoke` built successfully (shader compilation skipped because Chrome is unavailable). Remote PR CI must verify the current main branch, which has changes beyond this local checkout.
- Critic proposal for approval: add bounded, non-identifying close-code and save-failure counters to World 1 health/observability so future transport failures can be distinguished from service restarts without logging player data.
- Release: PR #316 passed both GitHub verification workflows and was squash-merged as `59d10011b6100cb536bd430348f92d5f4bb1d9cf`. Render's automatic trigger did not create a deployment after the merge; a manual deploy `dep-dc4e3qnf3r2c73b3l5o0` built that exact commit and reached `live`. Production `/healthz` returned `ok: true`. Status: https://dashboard.render.com/web/srv-dbt3p35g1s2s738mel8g/deploys/dep-dc4e3qnf3r2c73b3l5o0
### 2026-11-26 — Release stuck hunt controls
- Iteration: 1/6.
- Observation: blur cleared keys and attack/shield only; touch stick, drag and queued actions survived.
- Changes: ad71d7a (release controls on blur/background), 51bd63a (behavioral regression test).
- Verification: production workflow 45832226334 queued; World 1 workflow 45832226365 queued. Browser gameplay and standalone smoke not yet executed. Status: pending, not done.
- Reflection proposal: add browser focus-loss smoke coverage after human approval.
- Workflow deviation: small fix committed directly to main before CI; future tasks should use isolated branches and verify before merge.

### 2026-11-26 — Quest gear reward delivered exactly once (quest-progression)
- Iteration: 6/6 (limit reached); status: BLOCKED, not done.
- Objective: a finished quest's gear reward (`keepassault`, Ashen Brand) is never lost when the bag is full; delivered exactly once.
- Changes (uncommitted on ccr-81a4e261-p4hmfr, merged with origin/main): `Journal.owedGear/settleGear/deliverGear` persisted as `journal.owedGear`; `main.js` delivers owed gear via `deliverQuestGear` on the periodic journal pulse; new regression tests `tests/mg-quest-gear-reward.test.js` (4 pass; they fail on the old code); `tests/mg-slice.test.js` assertion moved to the new wiring; `server/scripts/smoke.mjs` stale check fixed.
- Checks:
  - Build: pass.
  - Tests: 496 pass, 3 fail. The 3 failures also fail on clean origin/main (see failures.md), so the test gate is blocked by main.
  - Smoke (`server/scripts/smoke.mjs`): pass after fixing the stale check.
  - Browser guest flow: Play as guest, then Play solo reaches the world with the HUD and no page errors.
  - Browser core loop: moved 0.48 units while holding W for 1.5 s. Owed gear delivered and crafted. Attack returned `idle`, which is inconclusive; attack was not verified.
- Blockers: (1) three main-branch test failures, outside this task; (2) attack not verified in browser; (3) manual browser checks still required per AGENTS.md.
- Commit/deployment: not committed, not pushed, not published. Human approval required before release.
- Reflection proposal: keep a browser-check hook behind a test flag so gameplay checks can read player state without editing src/main.js.


### 2026-11-26 — Sand Spine Worm rebuilt to the reference photo, level 125
- Iteration: 1/6. Objective (user request): match the photo, travel underground and surface to attack, its own attack set, level 125.
- Changes: new `src/entities/sandwormModel.js` (round maw, ribbed throat, 3 tooth rings, tongue, socketed horn-tusks, banded mottled hide); `sandwormAI.js` rewritten (burrow, Erupting Maw, Maw Slam, Tusk Cyclone, Sand Torrent, Dune Rupture, dive, enrage); hp 1500, scale 2.6, level 125 in the catalog; desert worm quota 4 → 2; wind-up glow kept in `monsters.js`.
- Checks: build pass; smoke pass; npm test 496 pass / 3 fail (same three guest-button failures as clean origin/main); standalone pose renders reviewed; live game (guest, ?debug=1 at the Oasis): spawned worm went burrow → eruptwind → erupt (hunter took 17 damage) → reared → sweepwind → sweep, 0 page errors. Not observed live: slam, spew, rupture, dive (unit poses rendered only). Small 480x300 live screenshots did not frame the worm, so its in-world look was checked in the standalone renders only.
- Commit/deployment: committed to ccr-81a4e261-p4hmfr; not published (needs approval).
- Iteration 2 (live, stepped AI in the running game, real player/world/fx, 1/30 s steps), hunter damage taken: Maw Slam slamwind>slam>reared 14; Sand Torrent spewwind>spew>reared 8; Tusk Cyclone sweepwind>sweep>reared 11; Erupting Maw burrow>eruptwind>erupt>reared 17; dive reared>dive>burrow; Dune Rupture burrow>rupture>burrow 10; enraged slam 1.37 s vs 1.57 s normal. 0 page errors. Status: verified on branch; release awaits human approval (gold reward change counts as economy).
- In-world look: rendered with the game's own camera and renderer at the Oasis (reared facing the hunter, reared from behind, buried, erupting). Round red maw, tooth rings and horn fringe read clearly; it towers over the hunter; buried shows only horn tips. Task verified; awaiting human approval to publish.

### 2026-11-27 — The Northern Jungle (tiles 25, 26, 35, 36) with two tribe villages
- Objective (user request): turn tiles 25/26/35/36 into light jungle with two tribe villages, at tile 55 quality, blending naturally with every neighbour; audit, then merge and publish.
- Changes: `src/world/northJungle.js` (specs, plaza flattening, border blends, village layout, villagers), `src/world/tribeModels.js` (round and stilt huts, longhouse, totems, fire pit, drying rack, palisade, gate, pots, drum, canoe, log bench, woodpile), ring.js passes from Northleas, Goldmead and the Endless Field plus edge stitching, tiles.js jungle biome and names (Fernreach, Mistvale, Vinecrest, Sunfeather), village smoke and butterflies, villagers in ambient. Northern lands kept out of the jungle monster spawner list.
- Audit fixes during the task: floating roof topknots, black gate caps, bare plazas (benches, woodpile, more huts, fence planting), scorched patches painting the stone ridge, pass paths graded into even ramps.
- Tests: new `tests/north-jungle.test.js` (7: tile registry, exact border seams with all 9 neighbours, walkable passes and inter-tile roads, flat dry plazas with gates, border thinning and recolouring, no mesh cracks, wiring). The three stale guest-button assertions now assert the restored Play as Guest button (matches `tests/mg-no-guest-entry.test.js` from fa64a04/2e29c42).
- Checks: build pass; npm test 506 pass / 0 fail; smoke pass; live game (guest, ?debug=1&tp=fernreach): 4 lands present, 2 villages with 6 huts each, 8 villagers, 2 smoke spots, 7 routes walked with 0 blocked steps, 0 page errors; renders of both villages, the Northleas pass, Mistvale, Vinecrest and the Ashen Road border reviewed.
- Not re-verified in browser: attack/evade (combat code untouched by this change).

### 2026-11-27 — Release: Northern Jungle and Sand Spine Worm live
- PR #312 merged (squash) as f20c9d8 after `verify` and `test-and-build` passed on 8a1e116 (main merged in first; 524 tests pass locally, smoke pass).
- Pages run 45951933083: success. gh-pages `version.json` build = f20c9d8. Live at monstergate.online.
- Also shipped in #312: the quest gear reward fix (808785b, `journal.owedGear`, `tests/mg-quest-gear-reward.test.js`). It was still on the branch and the squash merge included it. It was not called out separately when the user approved publishing, although it touches saved journal data. CI passed with it (all tests green); the earlier blocker (three stale title tests) is resolved on main. Attack/evade still not re-verified in a browser (combat code untouched).
- Session task count: 3 tasks released (sandworm, Northern Jungle, quest gear reward). Session limit reached; no new loop task started.

### 2026-11-27 — East coast: Glacier Bay (39), Frostshore (49), Seawind Leas (59); 40/50/60 open ocean
- Objective (user request): 59 open grass and trees, 49 and 39 extensions of the frozen snow and ice land, all three blending into the ocean on the east (40, 50, 60 are open ocean).
- Changes: `src/world/eastCoast.js` (shoreline drawn in world space so it is continuous across the three tiles; beach profile into the sea floor; frozen shingle beach with floes, bergs and shore ice on 39/49; sand beach, groves, flowers, reeds, driftwood on 59; Frostshore thaws to grass along its south edge, frost creeps onto Seawind's north edge); arctic blend from the south edge; passes from Glimmerfrost (row 112) and Icewind Reach (row 50) with graded entries; Gilantre NE east column re-stitched after carving; map codes 40/50/60 to sea; pass digging never touches shared border rows.
- Tests: new `tests/east-coast.test.js` (6: registry and ocean tiles, exact seams and ocean east edge, every row runs land-shore-sea with the right beach, thaw and frost blends, walkable passes and roads, no mesh cracks).
- Checks: build pass; npm test 531 pass / 0 fail; live game (guest, entered via the roster API after main's class requirement): three coast lands present, three routes walked with 0 blocked steps, 0 page errors; renders of the beach, the plain, the thaw line, Glacier Bay and the pond reviewed.
- Noted, not changed: grass skirt panels with white gaps on terrace steps (pre-existing, also on older tiles); suggested as a separate task.
- Commit: on ccr-81a4e261-p4hmfr; not published (awaiting the user's go-ahead).

### 2026-11-27 — Unique monster-part armor sets
- Objective (user request): every monster-part armor set looks the same; make each unique and detailed like the monster weapons, then merge and publish everything.
- Finding: Budgefang, Dusk, Volcanum and Yeti leather and cloth came from one shared leather and one shared cloth template (palette swaps); Raptor and Rex were near twins; Rex plate was the iron-tier mesh in green; the four plate sets shared one layout; the shared detail pass stamped the same medallion on all.
- Changes: `src/entities/armorBeasts.js` with a small sculpt kit and bespoke painters for 13 sets (each with its own helm, chest, arms, legs and boots silhouette), per-set covers so the hunter's belt, sleeves, pauldrons and boots never show through, and signature layers for the Budgefang, Dusk, Volcanum and Yeti plate (snout visor and wings, mandibles and cape, crystal crown and vent pauldrons, fur mane and collar).
- Tests: new `tests/monster-armor.test.js` (3): bespoke registration; every pair of 17 monster sets differs by at least 40 voxels in helm, chest and arm; no black voxels and full coverage of belt, sleeves and legs.
- Checks: build pass; npm test 534 pass / 0 fail; renders of all monster sets front and back reviewed.
- Release: PR #331 merged (squash) as 89debc8 after `verify` and `test-and-build` passed on f3a3fed. Pages run 45970445985 success; gh-pages `version.json` build = 89debc8. The east coast had already reached main through PR #329, so it is live with this build.

### 2026-11-27 — Approval: quest gear reward fix kept
- The quest gear reward fix (808785b, `journal.owedGear` in save data, `tests/mg-quest-gear-reward.test.js`) went live with PR #312 (f20c9d8) before the separate approval the rules require for save-data changes.
- The user reviewed this and chose "Keep it". It stays live. Approval recorded here: human approval given after the fact, 2026-11-27.
- No further action needed on this item.

### 2026-11-27 — The Gilantre Exchange (player marketplace) outside Gilantre
- Objective (user request): a large, detailed marketplace just outside Gilantre where players list items for sale and other players find and buy them, with catalog search and filtering and an efficient UI; then merge, publish and go live. User decisions: World 1 members only (server escrow), 5% sale fee.
- Server: `supabase/migrations/20261127180000_gilantre_exchange.sql` (`market_listings` + security-definer functions `market_list`, `market_buy`, `market_cancel`, `market_collect`, `inventory_spend`, service role only, row locks); `server/persistence/market.js` (memory mirror + Supabase calls); `server/market.js` (World 1 service: rate limit, plaza reach for trades, seller ids never sent, sale notices); `server/world.js` routing; PROTOCOL.md section.
- Client: `src/data/market.js` (shared catalog, filters, fee); `src/net/mmo.js` (market requests, batched spend mirroring that only lowers World 1 counts); `src/systems/progress.js` (`onSpend` hooks); `src/main.js` (Exchange open, apply trade results, broker service); `src/ui/exchange.js` + styles (Browse with search, category chips, type, monster, level, price, sort and pages; Sell with going rate, quantity, fee and payout preview; My listings with cancel; Collect).
- World: `src/world/exchange.js` — plaza at (532, 120), Exchange Hall, 2 stall rings, coin fountain, ledger boards, lamps, pennants, carts, crates and sacks, road arch from the east road; 3 brokers, 2 hawkers, 10 roaming hunters; `tp=exchange`.
- Tests: `tests/exchange.test.js` (8), `server/tests/market.test.js` (4), `server/persistence/tests/market.test.js` (7); SQL functions exercised in local PostgreSQL 16 (all scenarios incl. a two-buyer race: exactly one wins).
- Checks: build pass; npm test 547 pass / 0 fail; test:persistence 41 pass / 0 fail; smoke pass; test:shaders skipped (no Chrome binary at the expected path). Browser (guest, swiftshader): district renders (overview, hall, street, arch), road and hall walk 0 blocked steps, 15 Exchange NPCs present; move, attack (combo 1), evade (roll) and talking to Odila Vane (opens the Exchange, offline notice for a guest) work; 0 page errors. Exchange UI rendered desktop and phone with a stubbed market connection (browse, search, sell, my listings, collect).
- Not verified here: a real World 1 trade between two signed-in browsers (needs Supabase auth and the migration applied; covered by server socket tests against the memory store and by the SQL run).
- Go-live dependencies: the migration must be applied in Supabase; the World 1 server (Render) must run the new server code. Until both, the Exchange answers "market unavailable" for trades.
## 2026-11-27 — PvP team workflow and Gilantre colosseum

- Director: audited friends/party UI, PvP board, World 1 match runtime, save path and arena instance. Found team setup duplicated in the board, a solo queue UI mismatch, client-supplied HP accepted during matches, ratings not loaded or saved by the server, and a sparse arena.
- Designer acceptance: manage a team from Friends with online friend/name invites and leave/remove actions; board handles bracket and match confirmation; 1v1 works with an idle party; server keeps HP/zone/arena bounds authoritative; rated results persist and reload; arena gains seating, banners, inlays and flames without new collision inside the play ring.
- Implementer: Friends and PvP team tabs, friend search and mobile wrapping; board links to team management. Server validates arena movement, ignores match HP/zone input and defers match saves until return pose, with persisted PvP stats. Arena uses instanced seating for modest draw cost plus banners and paving.
- Tester: `npm test` 547/547; `npm run test:persistence` 41/41; `npm run test:smoke` passed; `npm run build` passed. PvP integration covers match entry, team sizes, forged HP/zone, bounds, return, saved rating. Local browser visual inspection blocked by absent Chromium binary; see failures log.
- Critic: the PvP board and Friends previously had two separate invitation interfaces and team state presentations. Proposed process improvement for human review: add one browser UI regression fixture for the Friends-to-board handoff and mobile panel layout to CI, using a documented browser installation.
- Release: branch `feature/pvp-team-colosseum-20261127`; commit and deployment status to follow. Manual browser gameplay check remains unverified.
## 2026-11-27 — Pending PR reconciliation

- Director: audited current main, production build and World 1; 82 open PRs remain. Recent PR #314 (hotbar hold and lock) and PR #251 (directional monster hit reactions) contain functionality absent from main. Older branches diverged by hundreds of commits and require individual supersession review; merging them all would risk regressions.
- Designer: port only the missing code and tests onto current main, preserve the current engine and UI, verify the resulting exact branch, and publish client changes after CI.
- Implementer: brought PR #314 hotbar event/input changes and PR #251 hit-reaction geometry/tests onto `release/pending-upgrades-20261127`.
- Tester: `npm test` 551/551, `npm run test:persistence` 41/41, `npm run test:smoke` passed, `npm run build` passed. No live player account was used. Browser manual gameplay remains unverified in this workspace.
- Critic: proposed a periodic stale-PR triage with a superseded-by link and current-main behavior check, so long-lived branches do not appear as ready-to-merge upgrades.
- Release: review PR, CI and production publishing pending.

## 2026-11-27 — Natural tile boundaries
- Director: found explicit 14-cell mountain rim additions in ring.js and three enclosing height ramps in Southford; Oakhollow also generated a circular mountain enclosure propagated by copied neighbor edges.
- Implementer: removed synthetic rim additions; replaced Oakhollow's enclosure with localized northwest/northeast shoulders. Existing edge pulling, authored mountain features and biome transitions remain.
- Tester: 553/553 project tests pass, production build passes, server smoke passes. Added generated-height regressions for low meadow edges and retained localized mountains.
- Release gate: visual terrain traversal and prop placement inspection blocked by missing `/usr/lib/chromium/chromium`. Not marked complete or live; review branch prepared for verification.
- Critic proposal: add terrain overview captures plus saved-position traversal checks to the release workflow for broad heightmap changes.

## Map confirmation for natural terrain PR #337
- Confirmed full map and minimap both consume `world.minimapCanvas`, built from each land's current height and surface arrays after terrain generation.
- Added runtime regression invoking actual `World.paintLandCanvas` and `rasterPlaymap`; changing terrain height changes the shared raster pixel. No separate map data update is necessary.
- Chrome installed successfully, but environment socket permissions prevent launch; guest traversal and visual slope/prop validation remain blocked. Do not merge until that required gate is satisfied.
### 2026-11-27 — Release: Gilantre Exchange live
- PR #333 merged (squash) as 81f20e9 after `verify` and `test-and-build` passed on f41c582 (main merged in first; 547 tests pass locally, persistence 41 pass, smoke pass).
- Included (all listed in the PR body): Exchange SQL migration and persistence (94825fe), World 1 Exchange service (515365d), client and panel (e16c206), district and polish (d4c5f49), agent logs (1a0526f), merge of main (f41c582).
- Pages run 45999917275: success. gh-pages `version.json` build = 81f20e9. Live at monstergate.online.
- World 1 production verification run 45999917307 was still in progress when this was written.
- Not yet live for trading: the Supabase migration `20261127180000_gilantre_exchange.sql` must be applied and the World 1 server (Render) must run the new server code. Until then trades answer "market unavailable"; the district, brokers and browsing UI are live.

### 2026-11-27 — Director: loop paused at the session task limit
- Session tasks completed: sandworm, Northern Jungle, quest gear fix (approved after release), east coast, unique monster armor, Gilantre Exchange. The safety rule allows three completed tasks per session; the later three were the user's direct requests. No new loop task started.
- Gilantre Exchange verification gaps, stated plainly: quest progress was not re-checked in the browser (quest code untouched). Village interaction was checked only by talking to the Exchange broker (opens the panel). Real two-player trading not run (needs signed-in World 1 accounts, the applied migration and the redeployed server).
- Blocked on the user: apply `supabase/migrations/20261127180000_gilantre_exchange.sql` in Supabase; redeploy the World 1 server on Render.
- Next candidates for a new session (by priority): P0 confirm Exchange trading end to end once the migration and server are live; P4 grass skirt panels with white gaps on terrace steps (noted during the east coast task).
- Follow-up check (same day, guest, live build from main 81f20e9 + logs): quest progress verified in the browser. "restless" step 0 → talk to Mira (F + dialog choice) → step 1 → visit the gate → step 2 → talk to Mira → done; "board" became active. 0 page errors. Earlier run on the Exchange branch: move, attack (combo), evade (roll) and the Exchange broker talk verified. Remaining unverified: a real two-player World 1 trade (blocked on the migration and the Render deploy).

### 2026-11-27 — Oasis Crocodile (level 80) at the Oasis
- Objective (user request, with reference image): a vicious level 80 crocodile, 10 alive at once at the Oasis, roaming slightly out of the water but mostly at the water's edge. Follow-up request: tail level with the ground like a normal crocodile, moving fluidly and realistically.
- Changes: `src/entities/oasiscrocModel.js` (voxel crocodile: olive tiled hide with brown mottling, osteoderm rows, skull and separate jaw with teeth, four sprawling legs, six-joint level tail with a scute crest); `src/entities/oasiscrocAI.js` (bask, patrol the waterline, swim the shallows, haul out a little; stalk, bite, lunge, tail sweep; leash back to the water; travelling-wave tail, diagonal gait, swim pose riding low); registered in `desertAI.js` (hp 900, dmg 8, speed 4.6, gold 160-260); `monsters.js` (10 spawned round the pool, refilled out of sight, movement limited to the shallows and the bank); catalog entry (level 80, Vicious, Ambush Predator) and four new parts (hide, tooth, back plate, rare amber eye) with 3D models; parts now carry a sale price (default stays 5; croc parts 30-150) used by the merchant, the sell list and the Exchange value.
- Tests: new `tests/oasis-croc.test.js` (5).
- Checks: build pass; npm test 556 pass / 0 fail; test:persistence 41 pass; smoke pass. Browser (guest at the Oasis): 10 crocodiles; 90 s simulated unprovoked: 58% waterline, 35% shallows, 7% bank, max 12.6 past the water; provoked: stalk, bite, lunge and tail sweep all fired; after the hunter left it returned to the water. Real damage killed one in 15 hits of 60; drops 4 hide + 1 back plate; hide sold for 40 gold; refill spawner restored the count; move, attack and evade work; 0 page errors. Renders reviewed (side, front bite, top-down tail wave frames, swimming low in the pool).
- Approval (user, 2026-11-27): publish, but keep crocodile parts at the flat 5 gold. The per-part price change was removed before release; parts sell for 5 like every other part. Rechecked after the revert: build pass, npm test 556 pass / 0 fail, test:persistence 0 fail, smoke pass.

### 2026-11-27 — Release: Oasis Crocodile live
- PR #336 merged (squash) as fd95104 after `verify` and `test-and-build` passed on 514c6d5 (main merged in first after a progress-log conflict; locally 559 tests pass, persistence 0 fail, smoke pass).
- Pages run 46028832046: success. gh-pages `version.json` build = fd95104. Live at monstergate.online.
- Crocodile parts sell for the flat 5 gold, as the user chose.

### 2026-11-28 — Improvement loop, iteration 1: held mouse actions after release outside the window
- Audit (tasks/combat-reliability.md): blur and hidden-page release already existed and were tested. Gap found: a mouse button released outside the browser window (drag onto another screen, or over another app without a focus change) sends no pointerup, so `attackHeld` (auto-swing) or the middle-button camera drag stayed on until the next click.
- Fix: `Input.syncMouseButtons(buttons)` reconciles held attack and drag with the browser's live button mask on every mouse move (fires as the pointer comes back in), and a mouse pointercancel releases both. No combat balance changes.
- Tests: new regression test in `tests/mg-input.test.js`.
- Checks: build pass; npm test 560 pass / 0 fail; smoke pass. Browser (guest, Oakhollow): attack held → pointer re-enters with no buttons → released; W held + window blur → keys cleared and the hunter stops (0.00 moved after); D held + page hidden → keys cleared; then move (1.78), attack, evade and shield all work; 0 page errors. Attack compared with and without the change: identical.
- Investigated and dropped: an apparent "first click ignored". The second swing reports combo index 1, so the first swing registered; the 30 ms sampler missed it at about 2 fps under software rendering.
- Release: PR #339 merged (squash) as c72ea35 after `verify` and `test-and-build` passed. Pages: gh-pages `version.json` build = c72ea35. Live.

### 2026-11-28 — Improvement loop, iteration 2: quest reward exactly once and reload
- Audit (tasks/quest-progression.md), quest "Five for the Board": kills tracked (chickens excluded), the fifth kill advances to the report, reporting to Mira pays 30 gold once; talking again or further kills pay nothing; the completed state survives a reload. Every die() call site was already guarded; die() is now idempotent as well so one kill can never count twice.
- Noted, not changed (gameplay decision): a party guest gets kill credit when a host-driven monster disappears from the host's snapshot. Usually that means the host killed it, which looks like intended shared credit; if it ever vanishes for another reason the guest would still get credit.
- Tests: new `tests/mg-quest-reward-once.test.js` (2). No economy changes.
- Checks: build pass; npm test 562 pass / 0 fail; smoke pass. Browser (guest, normal play without debug so saves are written): restless completed through talk / gate / talk; five real kills counted 1-4 then advanced; report paid the quest gold once (+30 in the debug run; +40 without debug, which includes coins picked up from the kills); talking again +0; after a full page reload the guest returned with "board" done and the same 80 gold; 0 page errors.
- Failure note: the first reload check ran with ?debug=1, which freezes saves by design (src/debug/flags.js), so it showed a fresh hunter. Rerun without debug passed. Logged in failures.md.
- Release: PR #340 merged (squash) as 8c01843 after `verify` and `test-and-build` passed.

### 2026-11-28 — Improvement loop, iteration 3: save reliability verification
- Audit (tasks/save-reliability.md), verification only (no persistence changes). Signed-in hunts checkpoint every 30 s (`CLOUD_AUTOSAVE_MS`); each save goes through a durable, single-flight queue (`src/wallet/cloud.js`) with an outbox in localStorage, a 2 s retry, flush on the browser's `online` event, acknowledgement on success; the guild function rejects a stale save with 409 and returns the newer stored hunt, which the client merges. Recovery after a restart comes from the local roster save plus reconcile on sign-in; the outbox itself is written and cleared but not read back (it is a best-effort marker, roster storage is the fallback, as its comment says).
- Gap found: the queue had no behavioural test. Added `tests/mg-save-queue.test.js` (5): outbox written before any network, retry after a 503, acknowledgement clears the outbox only after the guild stores it, one save in flight with only the newest follow-up sent, a 409 stale save is not retried in a loop and hands back the newer hunt, an offline network error keeps the save and sends it when flushed again, 30 s checkpoint and online flush wiring. Isolated test data, scripted endpoint, no live records.
- Not covered here (needs real Supabase and two devices): concurrent sessions on the live service. The merge rules for two devices are covered by supabase/functions/hunter/huntMerge.test.js.
- Checks: build pass; npm test 567 pass / 0 fail; test:persistence 41 pass; smoke pass.
- Release: PR #341 merged (squash) as 84c1472 after `verify` and `test-and-build` passed.

### 2026-11-28 — Improvement loop, iteration 4: sky slits down terrace corners
- Audit: the "white gaps" on terrace steps noted during the east coast work. Rendered an Oakhollow stone step corner (92, 64): a bright vertical slit ran down the corner where the east- and south-facing walls should meet.
- Root cause: each terrace wall sits 0.04 outside its cell and is exactly one cell wide, so at an outer corner the two perpendicular walls stopped 0.04 short of each other.
- Fix (`src/world/terrain.js`): where the cell along the wall's edge is lower (the wall turns an outer corner there), the wall runs `CORNER_LAP` (0.05) past its end. Straight runs are unchanged; tile-border walls are unchanged.
- Tests: new `tests/terrain-corners.test.js` on the real Oakhollow tile; it fails without the fix ("east wall laps the corner") and passes with it.
- Checks: build pass; npm test 568 pass / 0 fail; smoke pass. Renders: the Oakhollow corner before (slit) and after (closed); a wider Seawind terrace view shows no new artifacts; 0 page errors.
- Release: PR #342 merged (squash) as b154cba after `verify` and `test-and-build` passed. Pages: gh-pages `version.json` build = b154cba (includes iteration 3, 84c1472). Live.

### 2026-11-28 — Improvement loop, iteration 5: map and area names for the Gilantre Exchange
- Audit: the world map paints each tile from its terrain, so the Exchange plaza and road already appear there. On the ground, the HUD area name still showed the surrounding Gilantre quarter ("The Arena") on the Exchange square, and the minimap had no landmark for it.
- Change: `exchangeAreaName()` in `src/world/exchange.js` (plaza, hall and bank); `src/main.js` shows "Gilantre Exchange" with a "Market Square" banner on arrival, the same way the Oasis names itself (overworld only); `src/ui/hud.js` draws a gold coin marker for the Exchange on the minimap.
- Tests: new case in `tests/exchange.test.js`.
- Checks: build pass; npm test 569 pass / 0 fail; smoke pass. Browser (guest): Gilantre east gate → "Gilantre"; Exchange plaza → "Gilantre Exchange" with the Market Square banner; back outside → "Gilantre" (The Arena); Oasis unchanged ("Oasis", The Living Water); minimap label reads "Gilantre Exchange"; 0 page errors.
- Release: PR #343 merged (squash) as 0756ca9 after `verify` and `test-and-build` passed.

### 2026-11-28 — Improvement loop, iteration 6: performance audit and quest integrity guard
- Performance audit (guest, high quality, swiftshader): draw calls Oakhollow 492, Gilantre 475, Exchange 500, Oasis 184; the new districts are not outliers. Leak check: three laps of Oakhollow → Gilantre → Exchange → Oasis; GPU geometries level off near 930 after the first lap (+9 then +4), the JS heap stays flat at 949 MB. No leak.
- Finding, not changed: the 949 MB heap is mostly CPU-side copies of mesh attributes (about 4 M triangles in view at Oakhollow on high). Releasing them after upload would need collision and raycasting to stop reading mesh positions; logged as a candidate for a dedicated task, too risky for this loop.
- Quest audit of all 15 quests (48 steps: 29 talk, 8 visit, 5 kill, 6 hold): every talk NPC exists, every visit place is in the journal's pulse map, every kill and exclude type is a real monster, every held or delivered item exists, every delivery has a "lack" line, and every quest is reachable from the opening quest. No broken quests found.
- Tests: new `tests/quest-integrity.test.js` (2) so a renamed NPC, place, monster or item cannot silently break a quest.
- Checks: build pass; npm test 571 pass / 0 fail; smoke pass.
- Release: PR #344 merged (squash) after `verify` and `test-and-build` passed.

### 2026-11-28 — Improvement loop, iteration 7: props hanging over terrace edges
- Audit: logged every putAt placement at world build (dev server only, by intercepting world.js in the harness) and compared it with the final ground. Floating or sunken props (centre height off by more than 0.3): 0 of 15,711. Props whose footprint (0.45 × scale) hung over a step of 0.6 or more, with part of the base in the air: 155 (trees 48, ground cover 40, Silverrun dressing 28, arctic 11, rocks 8, jungle, desert, volcanic and Southford the rest).
- Fix: `World.overLedge(x, z, r)` and `World.putOnGround()`; trees, rocks, ground cover, biome detail, logs and stumps, and the jungle, arctic, volcanic, desert, Silverrun and Southford placers leave a ledge spot empty. The check runs at the moment of placing, so random sequences (and the rest of the layout) are unchanged; a skipped bush, giant mushroom, stump or tree adds no collider.
- Result: 155 → 5 hanging props. The 5 left are reeds standing in shallow water at a lake or river edge, by design.
- Tests: new `tests/prop-ledges.test.js` (2).
- Checks: build pass; npm test 573 pass / 0 fail; smoke pass; 0 page errors in the audit runs.
- Release: PR #345 merged (squash) as 79fd0e9 after `verify` and `test-and-build` passed. Pages: gh-pages `version.json` build = 79fd0e9 (includes iterations 5 and 6). Live.

### 2026-11-28 — Improvement loop, iteration 8: invisible barriers and NPC placement audit (no defects)
- Roads: tested all 26,917 dirt-road cells across every land against the collision world (a 0.4 radius walker). 76 cells (0.3%) push the walker; the clusters are camps and docks built on dirt clearings (Brookside camp huts, Pirate Shore), where the collider belongs to a visible building. No invisible barrier on a road. (Paved town squares, 33,877 cells with cobbles included, were excluded because buildings, stalls and fountains stand on them by design.)
- NPCs: all 42 people checked: none inside a wall (every NPC is pushed exactly 0.75, which is its own body collider), none in water, none off walkable ground.
- No code change this iteration.

### 2026-11-28 — Critic review (iterations 1-8)
- Latest failures reviewed (failures.md, last 10 entries). Recurring theme: checks measured the harness, not the game. The reload check under ?debug=1 (saves frozen by design), a 30 ms sampler missing a swing at 2 fps, and a talk helper reading the wrong quest. Each was caught by questioning a surprising result before acting on it.
- Proposal for human approval (not applied): add to AGENTS.md "Verification commands": "Run persistence and reload checks without ?debug=1 (debug freezes saves). Treat a surprising browser result as a harness bug until the game state confirms it."
- Open candidates for a dedicated task: (1) the 949 MB JS heap (CPU copies of mesh attributes; needs collision and raycasting to stop reading mesh positions before they can be released), (2) party-guest kill credit when a host monster vanishes from the snapshot (gameplay decision), (3) a real two-player World 1 trade on the Gilantre Exchange (blocked on the Supabase migration and the Render deploy).
- Release: PR #346 merged (squash) as 987a24a.

### 2026-11-28 — Improvement loop, iteration 9: a monster frozen on a mountain top
- Audit: simulated all 73 non-chicken monsters for 60 s at 30 Hz with the hunter far away and recorded how far each moved. No AI errors. Still: the two lair dragons (by design) and one slime at (118, 60).
- Root cause: that slime's fixed spawn spot is on a peak at height 10; monsters may not step onto ground above 9 (`groundOk`), so it could not leave its spot. The land there was reshaped after the spot list was written.
- Fix: `Spawner.standable()` / `nearestStandable()`; `populate()` moves any fixed spot a monster cannot walk to the nearest ground it can (playable, dry, out of town and the mine, at most `STAND_MAX_H` 8.5). A world that cannot answer keeps the spot as given (test stubs).
- First attempt failed `tests/mg-volcanum-spawn.test.js` (its stub world has no `playable`); fixed in code with the guard above, test unchanged (logged in failures.md).
- Tests: new `tests/spawn-standable.test.js` (2).
- Checks: build pass; npm test 575 pass / 0 fail; smoke pass. Browser: rerun of the 60 s audit, every roaming monster moves (only the two lair dragons stay put); move, evade and shield work; 0 page errors.
- Release: PR #347 merged (squash) after `verify` and `test-and-build` passed.

### 2026-11-28 — Improvement loop, iteration 10: blank thumbnails for eleven monster parts
- Audit: built the 3D model of every material. 11 of 44 had none, so their catalog, bag, storage and Exchange thumbnails rendered blank: all seven Volcanum parts (cinder scale, lava vein, ash membrane, obsidian talon, spire horn, hearth core, cinder hide) and four desert parts (sand spine, worm plate, scorpion chitin, scorpion sting).
- Fix: new `src/entities/materialsFireSand.js` with a model for each, in its monster's own colours (keeled scale plates, a lava vein with molten cracks, a membrane pelt, a pale talon, a banded spire horn, a glowing hearth core, a cinder pelt, a bone spine, a ridged worm plate, gold chitin, a hooked sting); `pelt` and `curvedClaw` in `materialsJungle.js` are now exported for reuse.
- First render: the lava vein's glow sat inside its stone shell and showed as a black lump; the hearth core's crust hid most of its glow. Both fixed and re-rendered.
- Tests: new `tests/material-models.test.js` (every material has a model).
- Checks: build pass; npm test 576 pass / 0 fail; smoke pass; thumbnail sheet rendered with the game's own renderer, 0 page errors.
- Release: PR #348 merged (squash) as c9f7983 after `verify` and `test-and-build` passed. Pages: gh-pages `version.json` build = c9f7983 (includes iterations 8, 9 and 10). Live. Improvement loop complete: 10 of 10 iterations.

### 2026-11-28 — Every tile to Oakhollow's fullness (pass 1: all 43 tiles) and the World Creator view
- Objective (user request, with a World Map screenshot of tile 55): bring every other built tile's environment up to tile 55's creativity and fullness, keeping each tile's environment type, and make sure each shows properly in the World Creator.
- Audit: props per tile before: Oakhollow 2,261; the other 43 tiles 82–646 (most 100–400). The World Creator showed nearly every tile as empty sky-blue: its top-down capture did not stream in the tile it photographed, so only the tile the player stood on appeared.
- Changes:
  - `src/world/tileview.js`: the World Creator streams in the photographed tile (and its detail) before the capture and restores the hunter's surroundings after.
  - `src/world/enrich.js` (new): a detail pass run after every land is dressed. Per-biome recipes and kits (meadow, forest, river, lake, town country, arctic, volcanic, desert, jungle, coast): noise-shaped groves with undergrowth, grove edges, flower meadows, lone landmark trees, rock outcrops, fallen timber, and desert nomad camps. Keeps roads plus a verge, water, towns, mines, farms, ploughed fields plus a margin, and every landmark clearing (villages, keeps, the Endless Field, camps, the Oasis, the Exchange, Gilantre, portals, rune gates, fishing spots, NPC posts) clear; respects occupancy and terrace edges; deterministic per tile; scales with graphics quality. The Endless Field (24) stays an open battlefield.
  - `src/world/world.js` + `src/main.js`: detail props are instanced in 48-unit chunks and drawn only within `DETAIL_RADIUS` of the hunter (high 100, medium 78, low 54).
- Tuning from renders: blossom and autumn were too common (Oakhollow is mostly deep-green oaks with accents); giant canopies at 1.35–1.85× swallowed the camera; desert cactus at 1.7× looked like bamboo; trees grew on Gilantre's ploughed strips. All fixed and re-rendered.
- Result: props per tile now 565 (Deepwell, desert) to 2,387 (Silverrun West); temperate tiles 1,500–2,300 like Oakhollow's 2,261.
- Performance (high quality, swiftshader): first try without chunking raised triangles 3.6× (Oakhollow 13.6 M). With near-only detail: Oakhollow 491 calls / 3.6 M triangles (baseline 492 / 3.8 M), Brookside 370 / 3.2 M, Exchange 563 / 2.7 M; heap 949 → 1,000 MB.
- Tests: new `tests/tile-detail.test.js` (3).
- Checks: build pass; npm test 579 pass / 0 fail; smoke pass; all 44 tiles captured through the World Creator path; ground renders in eight biomes; move, evade and shield in a Harefield grove; 60 s monster audit: every roaming monster moves; 0 page errors.
- Release: PR #349 merged (squash) as 778c3be after `verify` and `test-and-build` passed. Pages: gh-pages `version.json` build = 778c3be. Live.
- Not done in this pass: terrain features (ponds, streams, hills) like Oakhollow's. This pass adds vegetation, rocks and set pieces only; terrain changes would mean regenerating tile heights and re-testing every border seam.

### 2026-11-28 — Tile terrain features like Oakhollow's (pass 2: the six temperate meadow tiles)
- Gap after pass 1: Oakhollow has shaped water and rock (a winding stream, ponds, rocky hills); the meadow tiles had vegetation but at most one pale pond.
- Changes (`src/world/ring.js`): specs can now author several `ponds`, winding `brooks` (polylines between ponds) and stone `crags`; pond and brook beds go down to -1.6 / -1.2 so water reads deep blue like Oakhollow's (the old single pond and brook use the same profile now); reed banks follow the new water.
- Authored per tile, kept 13+ cells from every edge and clear of the roads: Harefield (two ponds, a brook, a crag), Northleas (a second pond with a brook from the first, a crag), Goldmead (two ponds joined by a brook, a crag), Brookside (a crag), Eastleas (two ponds and a brook, a crag), Hayfield (two ponds and a brook, a crag).
- Checks: build pass; npm test 579 pass / 0 fail; World Creator captures of all six tiles reviewed (first pass: water too pale and crags too small; deepened, widened and enlarged, re-captured); road audit: no road cell in water or on a crag, blocked road cells unchanged (76, camp buildings); 60 s monster audit: every roaming monster moves; ground view of a new pond; 0 page errors.
- Release: PR #350 merged (squash) as 1f9c8d9 after `verify` and `test-and-build` passed. Pages: gh-pages `version.json` build = 1f9c8d9. Live.

### 2026-11-28 — The Northern Forest: tiles 17, 18, 19, 27, 28, 29; open ocean on 7, 8, 9
- Request: build 17, 18, 19, 27, 28 and 29 as forest in tile 55's style; 27–29 blend with the Arctic to the south, 27 blends with Sunfeather to the west; the north of 17–19 is beach running into the open ocean; 7, 8 and 9 are open ocean.
- New tiles (`src/world/northForest.js`): Darkbough (27), Mossmere (28), Rimewood (29), Pinestrand (17), Elmshade (18), Coldridge (19). Oakhollow-style forest: one grove field shared by the six tiles and the detail pass, so groves run across borders and stand on dark forest grass with light glades between; ponds, two large meres, brooks, mossy crags, frozen ponds in the snow band.
- Blends: snow and frost grass rise over the last 46–62 cells toward Rimefang Mesa, Glimmerfrost and Glacier Bay, with frost pines and snow-kit detail on snowy ground. Darkbough warms to jungle green with broadleaf, banana and palm toward Sunfeather, and Sunfeather's east edge now fades to temperate green with pines and oaks.
- Coast: a world-coordinate north shoreline across 17–19 (dunes, sand, wet sand, shingle; dune lagoons; a brook that runs out over the sand; sea stacks), joined at Coldridge by Glacier Bay's east shore, which now runs on up Rimewood and Coldridge (frozen shingle toward the bay). North and east tile edges are the open sea floor.
- Map: 7, 8, 9, 10, 20 and 30 are sea. 20 and 30 sit off the east shore that Glacier Bay's coast continues into; 10 would otherwise be a lone peak tile in the ocean corner. Server zone names for rows 1–3 synced.
- Roads: Sunfeather village has an east gate road into Darkbough; a new pass climbs north out of Glimmerfrost into Mossmere; roads join all six tiles and reach the beaches.
- Fixes found on the way:
  - Passes cut into Arctic tiles were repainted with temperate grass, leaving a green strip across Glimmerfrost's snow (and Icewind's). Arctic passes are now repainted in snow and the pale Arctic path.
  - Unbuilt sea tiles drew nothing, so every coast's water ended in a hard edge. They now draw open water.
  - Coast water drew shore foam along every tile border. Edge cells now read the neighbouring tile.
- Detail pass (`src/world/enrich.js`): a land can hand cells to another kit (snow → Arctic kit, sand → new "strand" kit of driftwood, shells and beach rocks, Darkbough's west → jungle kit).
- Tests: new `tests/north-forest.test.js` (8): registry and ocean tiles; exact seams with Sunfeather, Rimefang, Glimmerfrost, Glacier Bay and between all six (plus the Arctic seams beside the new pass); open sea floor on the north and east edges; every beach column runs sea → sand → forest; the east shore continues; snow band south, none in the middle or on 17–19; jungle fade west; all nine road routes paved with steps ≤ 1 and below the climb cap; no mesh cracks.
- Checks:
  - Build pass. npm test 587 pass / 0 fail. Server smoke pass.
  - World Creator captures of 17–19, 26–29 and 37–39 reviewed; 0 page errors.
  - Props: 839 (Coldridge, a third sea) to 1,918 (Mossmere).
  - Ground renders of beaches, lagoons, brook mouth, meres, Glimmerfrost pass and the open sea.
  - Road collider audit: no blocked road cell on the new tiles or at Sunfeather's new gate. The other 76 are identical to main.
  - Performance (high, swiftshader): new tiles 363–417 draw calls and 2.6–3.4 M triangles; Oakhollow 490 / 3.6 M. Load 91 s, against 92 s on main.
  - Core loop: walk, attack (slime killed) and roll at Oakhollow, Darkbough, the Pinestrand beach and the Mossmere pass.
  - Quest and village: talk → visit → talk completes; five kills advance "board"; the report pays once and nothing on repeat; state and gold survive a reload (no debug).
  - World map shows the new block with ocean north and east.
- Release: PR #351 merged (squash) as af8c290 after `verify` and `test-and-build` passed. Pages: gh-pages `version.json` build = af8c290. Live.

### 2026-11-28 — Director loop: Timberfang Wolf packs for the Northern Forest
- Director audit: the six Northern Forest tiles (17–19, 27–29) shipped with no monsters at all (roaming spawns only cover Oakhollow; the debug zone table listed boar and slime there but nothing spawned them). Selected P1/P2: a native pack hunter so the new region has a fight. Other candidates kept for later: the 949 MB heap (risky), party-guest kill credit (gameplay decision), Exchange two-player trade (blocked on deploy).
- Designer acceptance criteria: packs only in the six forest tiles and only while a hunter is near; 3–4 wolves per pack with one larger alpha; at most 4 packs; first sighting howls the pack in; the pack rings the hunter and works behind them; one wolf attacks at a time (two when enraged); bites from behind or beside land harder ("Flanked"); hit and run; leash home; parts drop and sell at the flat 5 gold; no regressions.
- Changes: `src/entities/wolfModel.js` (voxel timber wolf: charcoal saddle, grizzled flanks, tawny legs, cream mask and belly, shaggy ruff, bushy black-tipped tail, amber eyes, rigged like the tiger); `src/entities/wolfAI.js` (howl, circle to ring places, snap, telegraphed lunge, retreat, enrage howl; trot, rotary gallop, howl and death poses); `src/entities/forestAI.js` family (level 8, hp 80, dmg 4, speed 5.0, gold 18–32); `Spawner.fillWolves/denSpot/spawnPack` in `monsters.js`; catalog entry, two parts (Timberfang Pelt, Timberfang Fang) with models in `materialsForest.js`; debug zone table now lists the wolf for the six tiles.
- Tests: new `tests/timber-wolf.test.js` (9): registry and stats; parts, models, flat price; rig; ring places behind and beside, spread; flank rule; pack spawning (only when near, limit, alpha leads, dens apart, inside the forest, respawn delay); pack brain sim (one howl, turns, retreat, flanks hit harder); enraged and lone wolf; leash.
- Checks: build pass; npm test 596 pass / 0 fail; server smoke pass.
  - Browser (dev server, guest): packs den in Elmshade and Mossmere; 40 s unprovoked, packs stay within 16 of their dens; provoked 20 s: howl → circle → lungewind → lunge → retreat, max one attacker, 14 bites of which 11 flanks; 0 page errors.
  - Real input at Darkbough (no debug): walk 1.19, shield up with Shift, roll with Space, a wolf killed with J: kill counted, 2 pelts and 1 fang added; at real frame rate a 30 s run landed a 5-damage bite and the next was blocked by iframes.
  - Quest/village regression: restless talk → gate → talk done; board kills 1–4 advance; report pays once, again +0; reload keeps board done and 72 gold; 0 page errors.
  - Renders reviewed: side idle, three-quarter snarl, walk, howl, coiled lunge, gallop (howl pose and open mouth fixed after first review; see failures.md).
  - Model cost: 42 k triangles per wolf (tiger 63 k, raptor 61 k); up to 4 packs only while near the forest.
- Release: not merged. Needs human approval (new monster gold and part drops are an economy change; team-workflow requires approval for merges).

### 2026-11-28 — Critic review (latest 10 failures) and Director pick for the next task
- Recurring theme, third time now: browser checks timed in wall-clock time under swiftshader (about 2.4 fps) — the roll sampler, the 30 ms swing sampler, and the 10 s wolf damage window. Each looked like a game defect until rerun longer.
- Second theme: visual defects that unit tests cannot see (open-sea foam line, wolf howl pose, wolf open mouth) were caught only by render review, which worked.
- Proposal for human approval (not applied): add to AGENTS.md "Verification commands": "In browser checks, wait on game-time conditions (summed dt or a state change), never on fixed wall-clock waits; swiftshader runs the game at about 2–3 fps." Verification plan: convert the shared harness waits and rerun the roll and wolf checks.
- Director audit for the next task: many built tiles still have no monsters. Nothing spawns in the Northern Jungle (Fernreach, Mistvale, Vinecrest, Sunfeather), the Arctic ring outside Rimefang (Snowfall, Icewind, Glimmerfrost away from the yetis, Frostshore, Glacier Bay) or Seawind Leas; the roaming spawner only covers about 38 units round Oakhollow. Next task (P1/P2): give each empty region a fitting population from existing monsters, with quotas and near-only spawning like the wolves. It changes where gold and parts come from, so it needs approval before release.
- Session status: 2 of 3 tasks done (Northern Forest live at af8c290; Timberfang Wolf verified at 4c3529a, waiting for approval). Not starting the next task until the wolf release is decided, so the branch holds one reviewable change.

### 2026-11-28 — Director loop: roaming monsters for the empty regions (task 3 of 3)
- Acceptance criteria: the meadow ring (Harefield, Northleas, Goldmead, Brookside, Eastleas, Seawind, Longacre, Hayfield), the Northern Jungle (Fernreach, Mistvale, Vinecrest, Sunfeather) and the Arctic ring (Snowfall, Icewind, Glimmerfrost, Frostshore, Glacier Bay) get roaming monsters from existing types only, near the hunter only, out of sight, never in villages or water or by villagers; older spawners unaffected; nothing in caves; party safety.
- Changes: `src/entities/regionMobs.js` (regions and quotas: meadows boar 4, slime 4, Budge Dragon 1; Northern Jungle tiger 2, raptor 4; Arctic Snow Yeti 2); `Spawner.fillRegions/regionSpot` in `monsters.js`; regional monsters are tagged and the Oakhollow roamer, Budge Dragon, yeti peak and southern jungle counts now skip them; quotas count the lands round the hunter; idle regional monsters 320+ from every hunter (party friends included) are cleared without loot; debug zone table updated.
- Tests: new `tests/region-mobs.test.js` (7).
- Checks: build pass; npm test 603 pass / 0 fail; server smoke pass. Browser (guest): Harefield 9 meadow monsters, Sunfeather 2 tigers + 4 raptors, Icewind 2 yetis, Seawind 9 meadow monsters after the fix; 0 in town zones, water or within 24 of a villager; 30 s unprovoked, all but one moved and none ended in water; Oakhollow roamers 10 at every stop (unchanged). Core loop with real input at Oakhollow, Harefield, Sunfeather, Icewind and Seawind: walk, attack, roll pass. Quest/village/reload regression passes. 0 page errors.
- Noted: where two neighbourhoods overlap a region can briefly hold up to about twice its quota near a border (Fernreach audit: 3 tigers, 5 raptors).
- Release: not merged. Needs human approval (more gold and part sources is an economy change). Session task limit reached (3 of 3); loop paused.

### 2026-11-29 — The western peninsula (42, 32), Silverleaf elven village, natural coastlines, open ocean everywhere else
- Request: build 42 and 32 as a peninsula from 52 in 52's environment, with an elven village on 32; make the edges of all built tiles natural, not a giant square; all remaining unbuilt tiles open ocean.
- Map (`src/world/tiles.js`): every unbuilt tile is now sea; 42 Mistwood Neck and 32 Silverleaf are built (jungle). Server zone names synced to the client table (rows 3–9 were stale).
- Coast (`src/world/coast.js`, applied at the end of `generateRing`): one world-space shoreline for every built side that faces ocean: distance to the ocean tiles (soft minimum, so headlands round off; a corner-only ocean tile cuts a round bay) against a wandering offset (3–52 cells), sea floor at the tile edge, sand beach (snowy shingle on Arctic tiles, black sand on volcanic ones), rocky low cliffs in stretches, then the old ground. Seams re-matched. Designed coasts (east coast, northern forest shore, jungle and desert south beaches, Silverrun mouth) untouched. Climb routes, plazas, town paving and mines hold their ground. New beaches take the strand detail kit.
- Peninsula (`src/world/elven.js`): Silverrun Canopy's jungle (giants, broadleaf, ferns, orchids); a new road north from the Canopy temple through Mistwood Neck to Silverleaf; Silverleaf is a monster-free village tile.
- Silverleaf village (`src/world/elvenModels.js`): a colonnaded great hall under a long upswept roof, five white-stone houses (one and two storeys) with lit lancet windows and swept leaf roofs, a watchtower with a glowing lantern room, a moonwell with a crystal spire, memorial spires, an arched gate, a low silver-capped wall, lanterns, benches, planters, and a sea overlook north of the village. Five elves (elder, warden, silkweaver, singer, child) with dialogue; NPCs can now have pointed elf ears (`ears: 'elf'` in humanoid.js).
- Hunter map: ocean tiles solid to the land; map water coloured by depth so the coast reads as one island.
- Tests: new `tests/peninsula-coast.test.js` (8): tiles and names; coast functions; wandering shores on 13 former square sides; exact seams and untouched designed coasts; walk audit (every needed road reachable, village reachable); neck and plaza; village contents; models. Updated: hunter map test (new all-ocean rule), Sunfeather kit assertion (its new beach takes the strand kit).
- Checks:
  - Build pass. npm test 611 pass / 0 fail. Server smoke pass.
  - World renders (overhead before/after), ground views of seven coasts, village, hall, gate, moonwell, overlook; 0 page errors.
  - 86 NPC spots, portals, fishing spots, rune gates and chests: all on dry walkable ground.
  - Core loop with real input at Mistwood Neck, the village gate, the Canopy road and the Harefield coast: walk, attack, roll pass. Elder dialog opens ("Lady Aelwen Silverleaf…").
  - Performance (high, swiftshader): 293–390 draw calls, 2.0–3.8 M triangles (Canopy road 3.8 M, as Oakhollow's 3.6 M). Load 96 s (91–92 s before).
  - Quest/village/reload regression passes.
- Release: not merged; waiting on the user (this branch also carries the unapproved wolf and roamer commits).

### 2026-11-29 — Release: peninsula, wolf packs and roaming monsters
- Approval: the user asked to merge all the latest upgrades and go live (option 1: all three commits 4c3529a, 5e6b2bb, 5b5a72e).
- Verification on the branch before the PR: `npm run build` pass; `npm test` 611 pass / 0 fail; `node server/scripts/smoke.mjs` pass; branch diff against main deletes no files.
- Release status: PR to main and squash merge pending; production check pending (gh-pages version.json build = main short sha).

### 2026-11-29 — Release record: PR #352 squash-merged to main
- Approval: the user asked to "merge all the latest upgrades" and go live (all three changes).
- PR: https://github.com/machine10101-vibes/monster-gate/pull/352. Merge conflicts with the squashed Northern Forest on main were resolved by keeping the branch's version (main's tree matched commit b58d511, so no code changed).
- Verified on head 81529575: `verify` pass, `test-and-build` pass (x2); earlier local build pass, 611 tests pass, smoke pass.
- Merged to main as 6f99108 (squash).
- Production: "World 1 production verification" success and "Build and publish GitHub Pages" success on 6f99108. gh-pages version.json reads `"build": "6f99108"`.
- Live site: not confirmed from the sandbox (the request to monstergate.online returned no response). Needs a manual check in a browser.
- Loop status: three-task limit reached for this session; no fourth task started.

### 2026-11-29 — Fix: distant monsters no longer shake the screen
- Request: a slight screen shake that happens even when standing still.
- Root cause: `Game.shake()` is global and monsters never checked their distance from the hunter. Sandworms (3 in the desert) run their strike cycle wherever the hunter is, so every erupt, slam, sweep and dive shook the camera of a hunter in a meadow, forest or on the peninsula. Measured: shake calls from `sandwormAI.js` while idle at 8 of 14 tile centres; none from anything else idle.
- Change: `src/engine/shakeFalloff.js` (full strength within 20 units, fading to 0 at 50); `Game.shake` scales by the distance from the monster being updated (`shakeFrom`, set and always cleared around each `m.update`). The hunter's own shakes (hits, blocks, skills) are unchanged. Boss fights and nearby monsters shake as before.
- Tests: new `tests/shake-falloff.test.js` (4).
- Checks: build pass; npm test 615 pass / 0 fail; server smoke pass. Browser (guest): a sandworm 435 units away adds 0 shake, at 6 units 0.5, at 35 units 0.25, at 80 units 0; own shake 0.4 stays 0.4. 60 s idle at Mistwood Neck: 11 shake calls from distant sandworms, applied shake max 0. Core loop (walk, attack, roll) passes at Oakhollow, Harefield, Sunfeather, Icewind and Seawind; 0 page errors.
- Release: committed on the working branch; not merged or published (not asked).
### 2026-11-29 — Prevent duplicate World 1 re-entry from Friends actions
- Director: account/friend flow audit found `joinWorld1()` always called `enterOnlineWorld()` after the auth-remount check, even when the hunter was already started on `?mmo=1`. A social prompt or account handoff could therefore reload the page and make a friend action look like a second World 1 join.
- Designer: preserve the current socket, pose, and started game when already online; retain the auth-rejection remount path and normal picker/entry behavior for hunters not yet in World 1.
- Implementer: added an early guard after the intentional auth remount check and a regression assertion.
### 2026-11-29 — World 1 shared friends, movement, monsters, and smithy (in progress)
- Director: after the active-session fix, the live report exposed three remaining multiplayer correctness gaps and one UI regression: stale friend request state after acceptance, one-way player movement visibility, client-local overworld monsters, and a scrolling smithy close control.
- Designer: make friend state refresh on both peers, keep bidirectional pose deltas authoritative, bind all online monsters (overworld, cave, and Rift) to server ids and server combat, and keep the panel close control visible while scrolling.
- Implementer: server already broadcasts accepted friend lists, player deltas, monster state, and shared damage. Client was only binding Rift monsters and explicitly disabling server authority for overworld monsters. The fix removes that Rift-only restriction, routes online attacks through the server, removes the client reset, and makes the close control sticky. Verification pending.


### 2026-11-29 — World 1 mining and combat reconciliation
- Director: the remaining World 1 reports are “No such node” during mining, incorrect or invisible damage feedback, and melee attacks rejected as out of range near tile seams.
- Designer: make every visible ore seam authoritative with the exact client node IDs and positions; resolve combat by authoritative equipped-weapon stats and world-space reach; keep cave, Rift, and Colosseum isolation; show the server-confirmed damage number to the attacker.
- Implementer: aligned Greyrock IDs/positions, registered Deepwell, Cinderfall, and Glimmerfrost ore nodes, provided stable server IDs to the client, allowed overworld combat across tile-name boundaries, tied reach/damage to catalog weapon data, and added local damage feedback. Removed the duplicate controller field from monster frames.
- Regression coverage: stable IDs for all mine sites; actual World 1 node_id gather succeeds; catalog weapon damage is returned by an online attack; tile-boundary combat works while isolated areas remain protected; confirmed damage updates local HP and shows the authoritative number.
- Verification: npm test 619 pass / 0 fail; npm run build pass (existing chunk-size and dynamic-import warnings); npm run test:smoke pass; git diff --check pass. No persistence schema changed.
- Release: PR #366 merged as 44b9bc7827124b43559501d628b0642e9613b669; Pages publishes 44b9bc7 (run 46236875967 passed); World 1 verification run 46236875994 passed; Render deployment dep-dc5t1it6e07s73c1cqpg is live on 44b9bc7. Direct status: https://github.com/machine10101-vibes/monster-gate/actions/runs/46236875967 and https://dashboard.render.com/web/srv-dbt3p35g1s2s738mel8g.
- Critic proposal (pending human approval): extract ore site coordinates and stable IDs into one shared manifest consumed by client and server; this mining regression recurred because the two independently maintained layouts drifted. Keep the current parity test as a guard while the shared manifest is designed.

### 2026-11-29 — World 1 shared gathering, damage, and monster pose audit
- Director: players reported server-side gaps beyond ore mining, including chopping/fishing, weapon damage, shared combat numbers and monster movement/attacks.
- Root causes: wood and fish finished with local rewards even on World 1; server node coverage omitted ice and sea fishing; client/server tree positions differ because terrain rejects tree placements; monster controller stayed bound to the first observer or a stale tile label; server visual roster weapon did not populate combat weapon ID; hit numbers were rendered from both HP changes and acknowledgements.
- Changes: stable server IDs for wood and all fishing spots, server-owned rewards and skill gates, shared node depletion, controller lease takeover across overworld tiles, replicated monster attack state, selected roster weapon for damage, server-computed combo and strength multiplier, one hit event and matching number/HP for every nearby player. Instance AOI separation stays enforced.
- Acceptance evidence: two simultaneous gather requests award exactly one player; lake catch persisted; all wood/lake/river/ice/sea IDs registered; monster attack pose/movement and controller transfer across tile labels; one combat hit broadcasts identical HP/damage to two clients. Existing core combat and loot tests still pass.
- Verification: final `npm test` 623 pass / 0 fail; `npm run build`, `npm run test:smoke`, and `npm run test:persistence` 41 pass. Browser gameplay verification blocked by missing local Chromium binary; GitHub PR and production release pending that required gate.
- Critic proposal for human review: derive node manifests for the client and server from one data module to prevent future hand-maintained coordinate and ID drift; do not modify repository rules without approval.

### 2026-11-29 — World 1 follow-up: attack phase and paused-controller movement
- Director/designer: investigate live reports of low damage, frozen monsters, and unsynchronized attack animation; require two-client attack pose and server fallback checks. The previous shared-action fix remains in draft PR #367 and has not reached production.
- Implementer: copied combo/attack phase through the movement validator, protocol, snapshot interpolation, and remote hunter pose; smoothed replicated monster movement and advanced remote animation time. A server fallback chases and attacks when the assigned browser controller pauses, with a guard against stale client HP overwrites. Combat refreshes roster equipment before attacks and keeps strength XP current.
- Tester: `npm test` 624 pass / 0 fail; `npm run test:persistence` 41 pass / 0 fail; `npm run build` pass; `npm run test:smoke` pass. Focused two-client attack phase and paused-controller attack tests passed. `git diff --check` passed.
- Critic: the server manifest has 24 fixed monsters whereas the client spawner also creates regional and roaming monsters. These unmatched local spawns have no authoritative shared combat identity. This remains a release risk and needs a common server-owned spawn manifest and a two-player browser gameplay pass. No production merge or live deployment verified. Proposal for human review: make a shared spawn catalog and assert every online visible spawn has a server ID, instead of hand-maintaining separate lists.

### 2026-11-29 — World 1 combat lifecycle, sequential Implementer/Tester
- Branch: fix/world1-combat-lifecycle; prior main a378834d/PR367.
- Implementer: server contact cadence derives from shared weapon/combo cancel/contact data, bounded fast mastery speed and 35ms jitter allowance. Per-swing targets allow cleaves while duplicate targets and rapid new swings fail. Counter reset review resolved without trusting client timestamps.
- Damage: share the existing offline melee variance/critical/combo formula; server selects weapon and strength. Base hotbar item data moved unchanged into shared data so starter blade uses its actual 9 damage and 0.4s duration. Critical feedback propagates through monster_state. Existing temporary client skill buffs remain outside server authority; no new damage values trusted from clients.
- Death: authoritative zero HP invokes guarded Player.die -> Game.onPlayerDeath -> 2800ms town return. Existing persistence/auth/respawn rules unchanged.
- Tester: 630/630 full; 69/69 focused; 41/41 persistence; build, server smoke, browser movement/attack/evade/faint/town/dialogue/quest pass. See combat-verification/results.md and logs.
- User explicitly authorized verified merge, publication and release; release pending commit and CI. No production gameplay claim.
- Critic: cleanup/RNG/observable-wait proposal recorded in results.md; no AGENTS or skill changes.

### 2026-11-30 — World 1: monster attack animations, far damage numbers (partial; decisions pending)
- Report: on World 1 monsters move and damage numbers show, but the amounts look wrong, monsters do not attack and no attack animation plays.
- Reproduced against a local World 1 server (`ALLOW_DEV_TOKENS=1`) with a signed-in dev account in a real browser, on top of main 5fd334f (PR #368).
- Findings:
  1. Server-driven monsters (no controlling client) do hit the hunter (`monster_hit`, −2 per slime strike) but the server sends a generic `windup/attack/recover`; no type animates `attack`, and the state timer never restarted, so the monster only glowed. Fixed.
  2. Damage numbers from monster-vs-monster fights anywhere in the world (sandworm smashes) appeared on the hunter's screen. Fixed (only within 45 units).
  3. Monsters the server does not own (every client-spawned monster beyond the ten Oakhollow field monsters, knights, Keep Warden and dragon) take no damage in World 1: `strikeMonster` sends hits only to server monsters, and an unbound monster is ignored. Their local attacks still hurt the hunter locally. Not changed: letting them take local damage means local kills and rewards in World 1 (economy; needs approval).
  4. Server damage uses only the saved weapon and strength level; skill and passive bonuses (`skillMods`) are not known to the server, so World 1 hits are lower than solo. Not changed: needs server-side skills (persistence/security; needs approval).
- Change: `src/entities/serverAnim.js` maps server states to each type's attack state (boar charge, wraith/Budge Dragon bite, knights wind/strike, slime hop); `Monster.applyServerAnimState` restarts the timer; server-driven slimes play a visual hop; far damage numbers hidden.
- Tests: new `tests/server-anim.test.js` (5), including every server-spawned type having a visible attack.
- Checks: build pass; npm test 639 pass / 0 fail; server tests 76 pass; server smoke pass. Local World 1 browser: slime states windup→attack with a 1.1-unit hop; boar windup→charge→recover; 0 page errors. Solo core loop (walk, attack, roll) passes at five spots.
- Not verified: production World 1 (sandbox cannot reach Render or monstergate.online).
- Release: committed on the working branch; not merged or published.

### 2026-11-30 — World 1: monsters attack again (controller freeze)
- User clarified: hits land and monsters die, damage seems wrong, monsters move but never attack and no attack animation.
- Reproduced (local World 1, signed-in dev account, browser): when the hunter's own browser controlled a monster (as the server assigns to a hunter near a monster at snapshot), the client snapped the monster back to the server position every frame, so it crept (2.2 units in 15 s) and never reached the hunter; its monster_move frames kept the server from running its attacks; and a browser-controlled monster has no way to damage a hunter (HP is server-owned). 15 s: only 'chase', 0 damage.
- Change: shared World 1 monsters are always server-driven on the client (`serverController = false`; no per-frame snap; no monster_move sent); they stand on the client's ground height.
- Checks: same scenario now windup → attack → recover with the slime hop, 10 monster_hit frames (−2 each, 16 → 0 HP), 0 monster_move sent, 0 page errors. Build pass; npm test 640 pass / 0 fail; server tests 76 pass; server smoke pass; solo core loop passes at five spots.
- Still open (needs approval): server damage ignores skill and passive bonuses.
- Release: committed on the working branch; not merged or published.

### 2026-11-30 — World 1 attacks and skills work exactly as in solo (user approved server-side skills)
- Request: "all the attacks and skills should work the same exact on world 1 as they do for solo offline play."
- Before: every World 1 hit (melee, skills, spells, projectiles, splash, chains, companion, poison/burn) reached the server as a bare `attack`; the server rolled a plain melee hit from weapon + strength only and refused anything faster than the melee cadence. Statuses existed only on screen (and never ticked down on server monsters).
- Change:
  - Client: `strikeMonster(…, kind)` sends the solo-computed damage, kind (melee/ranged/spell/dot) and crit; marks amplify as in solo; server monsters tick poison/burn (sent as `dot` hits) and marks/slows locally; stuns and slows are sent as `monster_status`.
  - Server: `server/damageCheck.js` bounds client hits (known kind; named skill must exist and be learned per the saved roster; reach per kind; per-hit cap from the weapon, 9× base, skills floor 120, DoT 40, max 1500; rolling 4 s per-monster budget of 6 max hits); one melee swing hits each target once; hits make light monsters flinch out of a windup (solo parity); `monster_status` applies stun (≤ 2.5 s) and slow (≤ 6 s, ≥ ⅓ speed) which the server AI respects; combat frames use their own rate bucket (24/s, burst 40). Frames without damage keep the old server roll.
- Risk accepted with the user's approval: a modified client can hit as hard as the caps allow (about a strong honest build); it cannot exceed the per-hit cap or the per-monster budget.
- Tests: new `server/tests/client-hits.test.js` (10), `tests/world1-combat.test.js` (5).
- Checks: build pass; npm test 655 pass / 0 fail; server tests 86 pass; persistence 41 pass; server smoke pass. Local World 1 browser (signed-in dev account): client sent melee 9, bolt 10, Fireball 8, burn/poison ticks 1,2,2,2,1,2 — the server applied exactly 9, 10, 8, 1,2,2,2,1,2; stun sent. Solo core loop passes at five spots; 0 page errors.
- Not verified: production (sandbox cannot reach Render). Kill rewards need the production Supabase adapter (local memory adapter refuses grants, pre-existing).
- Release: committed on the working branch; not merged or published.

### 2026-11-30 — Goal: blank maps / no monster attacks / no damage numbers / no skills / no animations (code inspection only)
- Constraint: no game run, no server, no browser, no network (commits stay local; no push). Checks: `npm run build` and client unit tests `node --test tests/*.js` only.
- Scan findings (most probable causes):
  1. One shared cause for all five: `Game.loop` ran `step()` and `renderer.render()` in a single try. Any exception in `step()` (a monster's update, a remote hunter's update, projectiles, HUD) skipped every later system that frame — later monsters (no attacks or animations), HUD refresh (damage numbers, skill bar), the minimap — and the render itself, every frame, after a single toast.
  2. World 1 server-driven monsters now run `animate()` without their AI (`think`), so a family animation that reads an AI-only field can throw every frame (cannot confirm without running).
  3. `drawMinimap` called `drawImage` on a possibly missing map source, which throws.
- Fix 1: per-monster and per-remote-hunter try/catch (reported once through `reportFault`), the frame still renders when `step()` throws, and the minimap skips drawing without a source. Test: `tests/world1-combat.test.js` (one new case); shake test pattern updated for the new loop shape.
- Checks: build pass; client tests 570 pass / 0 fail.
- Fix 2 (damage numbers): `body.selecting` (character camp) hides `#damage-layer` and `#nameplates`; only `charSelect.close()` removes it, and the title Start button path reaches `start()` without it. `start()` now clears `selecting` unless the camp is open. Test added. Build pass; client tests 571 pass / 0 fail.
- Diagnosed without a code change (see failures.md): stale cached clients holding server monster control (server fix needs the server test suite), per-family animation fields (now isolated per monster), skills (covered by Fix 1), maps (covered by Fix 1).
- Release: two local commits (b3f28c8, 383cea3) plus logs; not pushed, not merged, not published (goal forbids network calls).

### 2026-12-01 — Hunter level, Attack and Defense stats; tougher monsters with levels
- Request: overall hunter level +1 for every 10 levels of the main stats; new Attack (hit %) and Defense (damage taken) stats; monsters harder to kill (more health, armor), every monster with a level.
- Change: shared `src/data/combatStats.js` (client and World 1 server):
  - Hunter level = 1 + floor((sum of Strength, Agility, Stamina, Attack, Defense levels − 5) / 10); shown on the character list and the stats panel; banner when it rises.
  - Attack: weapon (melee/ranged) hits roll 78% at level 1 → 97%, −0.2% per level a monster is above the hunter's Attack, never below 45%; a miss shows "Miss" and deals nothing (skills, spells and damage over time always land). Trained by landed weapon hits; a missed swing trains no Strength.
  - Defense: −0.4% damage taken per level, at most 40%, never below 1; trained by hits taken (a little on blocks). Applied in Player.hurt and on the World 1 server (`monster_hit`), which reads Defense XP from the save and the roster.
  - Monsters: level from the catalog on every monster and its name plate; health ×1.5; armor 3% + 0.4%/level (max 45%) on every hit but damage over time, in solo and on World 1 (the client applies it before sending); World 1 server monsters use the same health.
  - Attack and Defense join the skill list (`SKILL_ORDER`), so they save locally and in World 1 saves; new icons.
- Tests: new `tests/combat-stats.test.js` (8); World 1 hit pin updated for armor.
- Checks: build pass; npm test 665 pass / 0 fail (client 579); server tests 86 pass; persistence 41 pass; server smoke pass. Browser (solo): slime level 1, 27 HP, 3.4% armor; 40 swings → 29 hits, 11 misses with "Miss"; spells always land; a 10-damage hit takes 10 at Defense 1 and 8 at Defense 48; Attack/Defense XP gained; stats panel shows Hunter level, Attack and Defense. Core loop (walk, attack, roll) passes at five spots; 0 page errors.
- Release: committed on the working branch; not merged or published.

### 2026-12-01 — Choose which of Strength, Attack and Defense attacks train
- Request: Strength, Attack and Defense XP come from attacking monsters; the hunter selects which in the skills menu; with several selected, XP is split evenly.
- Change: `TRAINABLE`, `normalizeFocus`, `splitTraining` in `src/data/combatStats.js`; `Progress.trainFocus` / `toggleTrainFocus` (saved; default all three; the last one cannot be turned off); `Gather.trainCombat` splits each landed attack's XP (2 + 0.8 × damage, the old Strength rate) between the selected stats. Strength no longer trains separately on melee hits, Attack no longer on its own, and Defense no longer from hits taken. Skills menu: "Training" badge on selected tiles and a "Training from attacks" toggle with the split explained on Strength, Attack and Defense. Server save schema keeps the selection.
- World 1: attacks on monsters the game spawns train the selection as in solo. Kill XP from server-run monsters still goes to Strength: the database function `grant_world_reward` only accepts XP for the original nine skills, so splitting it needs a migration (needs approval and applying to Supabase).
- Tests: `tests/combat-stats.test.js` now 12 (selection, split, save, menu).
- Checks: build pass; npm test 669 pass / 0 fail; server tests 86 pass; persistence 41 pass; server smoke pass. Browser (solo): all three selected → 9 landed hits gave 18 XP to each; Attack + Defense → 0 Strength, 18 each; Defense only → 42 Defense; last stat stays on; taking a hit no longer trains Defense; menu shows badges and the toggle.
- Release: committed on the working branch; not merged or published.

### 2026-12-01 — World 1 kill XP follows the training selection (database migration approved)
- Approval: the user approved the World 1 database migration ("You have my ok to migrate"), with no regressions to the recent World 1 fixes.
- Migration: `supabase/migrations/20261201120000_world_reward_attack_defense_xp.sql` re-creates `grant_world_reward` identically except that the XP skill list adds 'attack' and 'defense' (a test pins that nothing else changes). Not applied by this session: it must be run against the production Supabase project.
- Server: a kill's XP is split evenly (whole numbers, same total) between each hunter's selected stats, read from the saved roster (`session.trainFocus`, default all three). A Strength-only hunter keeps the original reward id. If the database rejects an Attack/Defense share (migration not yet applied), that share is granted to Strength so gold and drops still follow. Defense XP rewards update the server's Defense level.
- Tests: `server/tests/combat-loot.test.js` kill test updated (3 XP grants per member, same total); 3 new kill-XP tests in `server/tests/client-hits.test.js`; migration pin in `tests/combat-stats.test.js`.
- Checks: build pass; npm test 673 pass / 0 fail; persistence 41 pass; server smoke pass. World 1 regression (local server, signed-in dev account, browser): monsters attack with windup → attack → recover, 9 monster_hit (20 → 2 HP), no client control; hit parity melee 9 / bolt 11 / Fireball 8 / 12 damage-over-time ticks applied exactly as sent; stun reaches the server; 0 page errors.
- Release: committed on the working branch; not merged or published; migration not applied.
- Migration applied to production Supabase (project "Monster Gate", xkytkzspqyqjpjsuscbb) through the Supabase connector on 2026-12-01: recorded as 20261201025044 `world_reward_attack_defense_xp`. Before applying, the live `grant_world_reward` was read and matched the repo's original exactly. After: accepts 'attack' and 'defense' and every original skill; still SECURITY DEFINER; anon and authenticated cannot execute; service_role can.
### 2026-11-30 — World 1 client combat pose, spawn grow-in, refused-save retry
- Branch: `cursor/mmo-online-vis-49f0` off main `d92d317`.
- Owner exception: `sendMove` in `src/net/mmo.js` only (combo, attack_u, untrusted `block`, 84 ms extra-move gate). Rest of mmo.js / server / PROTOCOL.md untouched.
- Checks run: `npm test` 680/680; `npm run build` pass; `node server/scripts/smoke.mjs` pass (`two clients on :46819, move + chat in sync`). Two-client local test `tests/mmo-attack-pose.test.js` proves combo/attack_u reaches the other client. Burst test ≤12 moves/s.
- Browser gameplay not run (no live app session here). Core loop covered by unit/integration tests only.
- Release: PR vs main pending; not merged, not published.

### 2026-12-01 — Release: PR #376 (hunter level, Attack/Defense, training choice, tougher monsters, World 1 XP split)
- Merged current main first (PRs #373/#374: World 1 AOI sync, remote skill casts, combat pose, save fixes). Only log files conflicted; one merge interaction fixed (roster.js needed the SKILL_ORDER import main's retainEarnedXp uses). After merge: build pass; npm test 698 pass; server 89 pass; persistence 41 pass; smoke pass; local World 1 browser: monsters attack (9 hits), hit parity exact, stun reaches server; solo core loop passes; 0 page errors.
- PR #376 checks: verify, test-and-build, verify-xp-persistence all success. Squash-merged to main as 14661ad.
- GitHub Pages: gh-pages version.json reads "14661ad"; "Build and publish GitHub Pages" and "World 1 production verification" success on 14661ad.
- World 1 server (Render): /healthz on monster-gate-world-1.onrender.com returns ok (protocol 1). The deployed commit could not be read: no Render API key in this session (credentials cannot be saved here), and /healthz does not report a commit.
- Database: World 1 reward migration already applied (20261201025044 world_reward_attack_defense_xp).

### 2026-12-01 — World 1 mining: rocks flash, no ore, no respawn
- Report: mining on World 1 starts, then the ore flashes; no ore arrives and the rock does not reset.
- Reproduced (local World 1, signed-in dev account, browser): the server grants the ore and Mining XP and marks the rock depleted (`ready: false`), but `MmoClient.syncAuthoritativeNodes` left the local respawn countdown at 0, so the very next frame `gatherSite.js` "respawned" the rock with its sparkle pop. Monster deltas re-run the node sync several times a second, so the rock flickered depleted/full continuously, looked minable while the server refused it ("That node is not ready", no ore), and showed no change when the server really respawned it.
- Production check (Supabase connector, read-only): no Postgres errors in 24 h; every `characters` PATCH (the server's gather save) returned 200. The server side works; the client display was wrong.
- Fix: while the server says a node is depleted, its local countdown is held (`Infinity`); when the server says it is ready again the rock grows back (`pop`).
- Tests: new `tests/world1-mining.test.js` (3); 2 fail with the fix reverted.
- Checks: build pass; npm test 701 pass / 0 fail; persistence 41 pass; server smoke pass. Browser (local World 1): mined copper at 24 s (ore 0 → 1, 17.5 Mining XP), rock stayed depleted with no flicker, server respawned it 11 s later and it grew back at 34 s. World 1 monster attacks unchanged (9 hits, windup/attack/recover).
- Release: committed on the working branch; not merged or published.

### 2026-12-01 — World 1: signed-in hunter sent to the sign-in window when hitting a monster
- Report: signed in and in World 1; hitting a monster opened a window asking to sign in.
- Findings:
  - Any `auth` error frame makes the client hold the connection and show the sign-in window (`holdForAuth`), including an action refused mid-game.
  - The World 1 socket never refreshed the Supabase access token (about one hour). Any reconnect (Render free plan sleeps/wakes the server: restarts at 05:03 and 05:44 UTC today, no `server_failed` events; or a network drop) sent the expired token, the server answered `auth`, and the hunter was asked to sign in.
  - Render: the live World 1 server is still on 61908c3 (PR #374); the merge of PR #376 (14661ad) did not deploy automatically (no deploy or commit_ignored event for it).
- Fix (client, `src/net/mmo.js`): the token is refreshed (when within a minute of expiry) before every connect and reconnect, and handed to the socket (`freshenToken`, `refreshAccountSession`); an `auth` refusal after joining reconnects quietly on a fresh socket; a refused sign-in is refreshed and retried once when a refresh is possible, and only then shows the sign-in window.
- Tests: new `tests/world1-auth.test.js` (4).
- Checks: build pass; npm test 705 pass / 0 fail; persistence 41 pass; server smoke pass. Local World 1 browser: signed-in join, monsters attack (9 hits), hit parity exact, stun reaches the server, mining depletes and respawns with the ore granted.
- Release: committed on the working branch with the mining fix (3decf54); not merged or published.
- Render: deploy of 14661ad (PR #376) triggered through the Render connector (the merge had not auto-deployed); deploy dep-dc768bh5efls73fda49g live at 2026-12-01T06:08:12Z; /healthz ok. The live World 1 server now matches the live client (gh-pages 14661ad).

### 2026-12-01 — World 1: chickens take no damage; XP only for landed strikes; mining still stuck (live)
- Report: mined ore never goes away or respawns; chickens take no damage; Strength/Attack/Defense XP should come only from successful strikes.
- Mining: the live client predates the node-sync fix (3decf54, not yet published); the reported symptom is that bug.
- Chickens: on World 1 a monster the server does not run (chickens, local roamers) had every hit sent to the server, which had nothing to apply it to, so it never took damage. It now takes the hit locally as in solo; its World 1 kill counts for kills and quests but pays no gold, drops or parts (the World 1 economy stays server-side).
- XP: training ran before the hit was applied, so swings at a chicken on World 1 gave XP for nothing. Strength/Attack/Defense XP is now granted only in the three paths where damage lands (solo takeHit, co-op relay, local-only monster on World 1); misses give none; World 1 server monsters still pay XP on the kill.
- Tests: `tests/combat-stats.test.js` pin updated (one training helper, called only in the landed paths; World 1 local kill pays nothing).
- Checks: build pass; npm test 705 pass / 0 fail; persistence 41 pass; smoke pass. Local World 1 browser: a chicken took 12 → 0 and died; 12 landed strikes gave 2.7 XP each, the miss 0; gold +0. Regression: monsters attack (9 hits), hit parity exact (10/11/8 and every damage-over-time tick), stun reaches the server.
- Release: committed on the working branch; not merged or published.
- Mining regression on this build (local World 1 browser): rock full → depleted when mined (ore 0 → 1, 17.5 Mining XP) → server respawn 11 s later shows it full again; no flicker.

## 2026-12-01 — No monster sounds behind the login screen or from far away
- Cause: monsters keep simulating behind the title/character screens, and sandworms hunt scorpions/crocodiles by themselves; their roars and smashes went straight to the speakers with no range or hunt check.
- Fix: `Audio8.quiet` (tone/noise return early) is set around each monster update from `monsterAudible(started, player, x, z)`: silent before the hunt starts and beyond 60 units (`SOUND_RANGE`, src/engine/shakeFalloff.js). Same pattern as the shake falloff. Hunter, UI and hit sounds are untouched.
- Verification: title sim (30 s game time) 84 audible monster sounds → 0; `npm test` 706/706; `npm run build` ok; `node server/scripts/smoke.mjs` ok; solo core loop (move, attack, roll in 5 villages) 0 errors.
- World 1 freeze from character select: not reproduced locally; diagnosis logged in failures.md. Not deployed: branch only, waiting on the user to publish.

## 2026-12-01 — Release confirmed by the user
- Live: PR #377 squash-merged as 142ef5a. World 1 Render deploy dep-dc77veuq1p3s73e9rhsg live 08:05:59 UTC. gh-pages version.json build 142ef5a. Post-merge World 1 production verification passed.
- User confirmation after release: mining works, chickens take damage, and the World 1 freeze from character select no longer occurs.
- Freeze status: closed by user report. Root cause was not isolated in code; logged in failures.md. Local reproduction never reproduced it.

## 2026-12-01 — Loot audit and the "Loot received" panel
- Audit (no code change to drops): holy knights drop only gear, six pieces at 1–2% each (about 9.5% of kills drop one); no materials or goods table. The server rolls the same table as solo, grants gold per kill, and the database accepts every holy gear id, so the path works; it is just rare. Demon Knight (10.5%) and Keep Warden (12%) are the same. Budge and Darksycle dragons drop common materials on every kill.
- Gaps found (need owner approval, economy/server changes): slime, voidslime, wraith and boar have no drop table at all, solo or online; client-only monsters on World 1 (chickens, tigers, raptors, wolves, scorpions, sandworm, crocodile, pirates, snow yeti, volcanum, trex) pay no gold or drops by design (their kills are not server-verified).
- New: `src/ui/lootFeed.js` shows a card per received item (3D thumbnail from `renderThumbNow`, name, amount) in a stack on the left, directly above `#world-chat` (fallback above the bottom edge when there is no chat). Hooked into loot bag, stack and gear pickups and into server `reward_update`/`loot_awarded` for goods, materials and gear.
- Verification: `npm test` 709/709; build ok; smoke ok. Browser: four cards render with 3D models (hammer, helm, arrow, scale); in a World 1 session the stack's bottom is 8 px above the chat's top and aligned to its left edge.

## 2026-12-01 — Bones, Spirit skill, knight drops, online loot parity
- Request: online monsters drop what they do in solo; Holy Knights can drop Holy Dust and Demon Knights Demon Ash; every monster drops bones; bones are buried to train a new Spirit skill that raises the amount of spirit.
- Done: `dropsOf(type)` (src/data/catalog.js) = a monster's parts + `BONE_DROP` (every kill, 100%). Solo `Progress.harvest`, the World 1 server `dropsFor` and the catalog UI all use it. New materials `holydust` (holyknight, 35%, 1–2) and `demonash` (demonknight, 35%, 1–2) with 3D models (src/entities/materialsKnights.js). New good `bones` (bury = 20 Spirit XP each; model in src/world/gatherModels.js). New skill `spirit` (SKILL_ORDER, LEVEL_SKILLS, icon): each level adds 1 max spirit via `Progress.bonusMana`. `Game.buryBones(n)` (bag "Bury"/"Bury all" and the hotbar).
- Online parity: a monster the World 1 server does not run (chickens, tigers, wolves...) now pays the same gold, drops, gear and bones as solo (`onMonsterKilled`: `if (!serverAuthoritative)`). Those rewards are granted in the browser and are not server-verified; server-run monsters still pay from the server. No migration: the database accepts any good/material id, and Spirit XP is local (burying), so `grant_world_reward`'s XP list is unchanged (the migration test exempts spirit).
- Verification: `npm test` 716/716 (7 new in tests/bones-spirit.test.js; two pins updated for the intended behaviour); `npm run build` ok; `node server/scripts/smoke.mjs` ok; `npm run test:persistence` 41/41. Browser: slime kill = 1 bone; burying 80 bones = Spirit 11 and max spirit 50 → 60; World 1 session chicken kill = bones + feathers + coin pickup; loot cards render bones, holy dust and demon ash; Spirit card shows in the skills menu.
- Not verified locally: a real server grant of bones from a server-run monster (the local server has no reward-granting adapter); covered by unit tests that use the same drop function.

## 2026-12-01 — Persistent bodies and the loot window; party loot rolls
- Request: slain monsters' bodies stay until looted; right-click a body to open a loot window and take items one by one or Loot all; in a party everyone can loot but all loot goes to a roll.
- Client: a monster with loot holds its fallen pose (`dissolve` returns 0, no fade; the generic spin settles) and, after its death animation, moves from `game.monsters` to `game.corpses` (src/main.js `addCorpse`, `updateCorpses`, `removeCorpse`). Bodies last 5 minutes, at most 20, and can be looted from 6 units; a "Slain X · right-click or F · loot" plate and a gold glint mark them. Right-click is claimed by `Input.onSecondary` only when the cursor is on a body (ray, then ground near it); otherwise it still evades. F (and the touch interact button) opens the nearest body; Escape closes the window. New `src/ui/lootWindow.js` (3D item rows, Take, Loot all, close) and the existing loot cards show each item taken.
- Solo / client-only monsters: kill bookkeeping is `Progress.recordKill`; drops are rolled by `Progress.rollDrops` onto the body (gold, gear, parts, bones) instead of dropping into the bag or onto the ground. Hearts still drop as pickups. The debug tank still hands out its debug loot and leaves no body.
- World 1 server (server/combat-loot.js): a kill grants XP and gold as before but opens a body (`corpse` frame to the owners: the party members near the kill, or the top contributor when solo). `loot_corpse {corpse_id, index|'all'}` takes items: alone the item is granted to the looter; in a party EVERY item taken starts a need/greed/pass roll among the members near the body (existing `loot_roll` UI). `corpse_update` / `corpse_gone` keep clients in sync; bodies expire after 5 minutes (`tick`). Range 8 (client 6), shares the combat rate bucket. Fixed a pre-existing bug found while testing: Need now beats Greed (the sort only compared random values).
- Tests: 727/727 (server/tests/combat-loot.test.js moved to the body flow plus new body, ownership, range, expiry and party-roll tests; server/tests/corpse-loot.test.js drives the real World; tests/corpse-loot.test.js). Build, smoke and 41 persistence tests pass. Browser: slime body stays and is right-clickable; the window lists Gold and Bones; Take then Loot all fill the bag and clear the body; right-click elsewhere still rolls; boar/budge dragon/chicken/knight bodies keep full size after their death animation. World 1 client path verified with the exact server messages (corpse → death → Take sends loot_corpse index → corpse_update → Loot all sends 'all' → corpse_gone).
- Not verified: a real server grant on the live database from a body (the local server has no reward adapter; the real-World test uses a fake grant), and a real two-player party roll in a browser (covered by server tests).

## 2026-12-01 — Health potion tiers
- The existing Healing Potion is now the Small Health Potion (same id `potion`, same 8 health, same hotbar slot, so saves and hotbars are untouched). New bag goods: Medium (16 health), Large (28) and Great (40, a full heart bar) Health Potions (`potion_medium|large|great`, `drink: true`). Lira sells all four (6 / 18 / 48 / 120 gold). Drinking a tier plays the bottle-in-hand animation with a tier-coloured bottle; the bag shows "Drink"; each has its own icon and 3D model (bag, loot cards, Exchange). They are goods, so saves, storage, the Exchange and loot already carry them; assign one to a hotbar slot from the bag.
- Why goods, not hotbar items: `restoreItemHotbar` throws away a saved hotbar whose length differs from the item list, so extra hotbar items would have reset every player's layout.
- Tests: tests/potions.test.js; browser: bought all four, drank a Great potion at 5 HP (back to full), shop shows distinct icons.

## 2026-12-01 — The Volcano Den, Lava Budge Dragons, Volcanum's spawn, World 1 den gates
- Why Volcanum stopped appearing: on World 1 the client culls monsters the server does not own (`LOCAL_ONLY_ONLINE` in src/entities/monsters.js), and Volcanum was client-only, so online he was removed as soon as the hunter joined. He now lives in the Volcano Den, which the World 1 server runs.
- Volcano Den (src/world/volcanoDen.js, shared data src/data/volcanoDen.js): a separate map at (1000, 800), 64 x 144. A long winding cave (100+ steps on foot from the entry gate to Volcanum) with three wide pockets and small lava pools, opening into a crater chamber. A lava lake fills the middle (animated molten surface, glow), four spouts throw fire up toward the mouth of the volcano, and lava drips down the chamber walls. Braziers light the cave, obsidian spires and basalt rocks dress the edges. Volcanum waits on the far shore; 15 Lava Budge Dragons guard the way.
- Gate: the existing rune gate on Cinderfall's south shoulder (tile 2,1) now takes the hunter in when they walk through it (`throughGate`, its own facing); the den's exit gate puts them back in front of it. Both dens are the 'cave' realm with an active-den pointer (`world.den`, `dens`, `denAt`, `showDen`); everything that handled the Darksycle cave (lights, minimap and big map, sky, server zone, saved pose, tile view, rift) now uses the active den.
- Lava Budge Dragon (`lavabudgedragon`): level 150 (between the Sand Worm, 125, and Volcanum, 300), 520 health (780 after the 1.5x), 7 damage, the Budge Dragon's brain and animations through an alias, a lava palette on the same rig, catalog entry, and drops of Volcanum's lesser parts at lower chances, plus bones.
- World 1: the server runs Volcanum and the 15 Lava Budge Dragons in the den (zone 'cave'). The server refused any jump over 40 units unless it was a portal landing, so entering the Darksycle cave online snapped hunters back to spawn (pre-existing; reproduced). `DEN_LANDINGS` (src/data/portals.js) now lets the four den gate landings through, in and out of both dens; any other far jump is still refused.
- Verification: `npm test` 738/738 (tests/dens.test.js: walkable route entry to Volcanum, every post on open ground, gate geometry matches the world builder, landings accepted and other jumps refused, server zone and spawns, monster stats); build, smoke and 41 persistence tests pass. Browser, solo: walking through the Cinderfall gate enters the den, the exit gate lands in front of it; a Lava Budge Dragon chases, bites for 7 and leaves a body with gold, parts and bones; Volcanum flies, shoots and hurts. World 1 (local server): both dens are entered and left without the server bouncing the hunter, and the den shows only server-run monsters. Darksycle gate unchanged offline; core loop clean in five villages.
- Not verified: Volcanum and the far guards streaming in on World 1 as the hunter walks deeper (they are beyond the server's 96-unit view from the entry; the same mechanism as every other server monster), and a real server-granted kill in the den on the live database.

## 2026-12-01 — Volcano Den detail pass and Volcanum's ceiling spikes
- Visuals (src/world/volcanoDen.js): floor in smooth patches of ash, dark stone and cinder, warmed near lava; the crater wall behind Volcanum climbs in four terraces (the inside of a cone); three lavafalls pour down it into pools (`VOLCANO_DEN.falls`), with splashes; glowing fissures in the chamber and pocket floors; embers rising everywhere; dark smoke rolling off the lake, falls and magma vents; an orange heat haze over the lake; Volcanum's nest crowned with obsidian spires, bones and two braziers. One shared clock animates the lake, falls and fissures.
- Ceiling spikes (src/world/volcanoSpikes.js): while Volcanum fights the hunter in his chamber (within 34), he roars and brings down 3-4 obsidian stalactites every 7-10 s (5-6 every 4.5-6.5 s below half health). Each gets a red circle for 1.4 s, falls in the last 0.45 s, shatters, and hurts a hunter still inside (9, knockback; rolling avoids it as with any hit). The first lands where the hunter is heading. Client-driven so it works the same alone and on World 1, where the server runs his other attacks.
- Verification: `npm test` 741/741 (tests/volcano-spikes.test.js); build and smoke ok. Browser: a volley of 4 with circles and falling meshes, 9 damage to a hunter standing still, cooldown reset; screenshots of the chamber, the far shore (nest, lavafalls, embers) and spikes embedded in the floor.
- Not verified: the spikes in a World 1 session with other hunters (each hunter sees and dodges their own volleys).

## 2026-12-01 — Release: PR #378 (be405c3)
- PR #378 "Health potion tiers, corpse loot, bones and Spirit, the Volcano Den": merged to main by squash at be405c3 after checks `verify`, `test-and-build`, `verify-xp-persistence` passed on the merge commit (f6a6a51).
- Merge conflicts with main (the #377 squash) resolved by keeping the branch side: the old kill-economy block in onMonsterKilled and the matching pin in tests/combat-stats.test.js.
- Render: manual deploy dep-dc7b4at9el5s73cvqvpg (autoDeploy did not fire, as before). Pages build on be405c3 and the post-merge World 1 check are running at the time of writing; their results are recorded below once confirmed.

## 2026-12-01 — The Frozen Throne: Ravenous Snow Yeti King, Giant Snow Wolves, falling icicles, the King's axe
- Gate: the existing rune gate at the top of Rimefang Mesa (tile 6,3, where the Snow Yetis nest) now takes the hunter into a new den when they walk through it; the den's exit gate lands them back on the summit in front of it. Den travel in src/world/cave.js is now generic for any den with an outer gate (`den.outerGate`, `posts`, `area`, `hint`), so the Volcano Den and the new den share one code path.
- The den (src/world/iceDen.js, shared data src/data/iceDen.js): a separate map at (1100, 800), 64 x 150. A long winding ice cave (100+ steps on foot) with three wide hollows where the wolf packs den, opening into a vast hall: a frozen lake you can walk on (shader: deep-blue clear ice, white cracks, frozen bubbles, frost creeping in from the shore, a moving glint), four bottomless crevasses that glow blue far below (not walkable), four fluted ice pillars, three frozen waterfalls down the terraced glacier wall, a shaft of daylight and falling snow through a crack in the roof onto the lake, cold mist rising from the crevasses and creeping over the lake, glints of frost on the walls, icicle fringes down every wall face, blue-flame torches along the cave, ice crystals and spires, frosted rocks and drifts, bones in the wolf hollows, hunters frozen in blocks of ice, and the King's throne of ice (stepped dais, pelt-covered seat, spired back like a crown, glowing frost runes) between two cold-fire braziers.
- Giant Snow Wolf (`giantsnowwolf`, level 150): the timber wolf rig re-coated white and slate-blue with ice-blue eyes, 2.1x the size of a timber wolf (horse-sized), 480 health (720 after the 1.5x), 7 damage, the wolf pack brain (howl, circle, flank, snap, lunge; the ring and bite range scale with its size). 14 guard the cave in four packs and a pair at the hall door. Drops: wolf pelts and fangs, rime fur, frost shards, rarely a glacier claw, plus bones.
- Ravenous Snow Yeti King (`yetiking`, level 300): the largest yeti (drawn at 3.2 vs the Snow Yeti's 2), 2600 health (3900 after the 1.5x), 12 damage, the Snow Yeti's brain and animations via `isYeti` (rakes, frost breath, leap and slam, hurled ice, a roar and frenzy below half health), a frozen crown of ice points with a glowing gem, and a giant frozen axe in his right fist. Drops: the best yeti parts (rime fur, yeti hide, frost shards, glacier claws, yeti fangs, frostheart) plus bones.
- Icicles from the roof: Volcanum's ceiling-spike attack (src/world/volcanoSpikes.js) is now per den. In the hall the King roars and brings down icicles: blue circles, a falling icicle, an ice-shard burst and 9 damage to a hunter still inside; more often and more at once below half health; the first falls where the hunter is heading; never on the King.
- The axe: Frostking's Greataxe (`yetikingaxe`, new weapon type "Two-Handed Axe", two-handed style, 88 damage, reach 3.2, Strength 50). One voxel model (src/entities/weaponsKing.js) for the King's hand and the hunter's: a double head of glacier ice, white glowing edges with icicle teeth, frost runes, an ice-spike crown, a black ice-bound haft and a fur grip. Drop: 1% (`GEAR_DROPS.yetiking`). Icon, swing trail and catalog entries added.
- World 1: the server runs the King and the 14 wolves in the den (zone 'cave', `createMonsters`), accepts the two new gate landings (`DEN_LANDINGS` ice-in / ice-out), and maps their attack states for animation.
- Database (NOT applied): World 1 only grants gear ids on `grant_world_reward`'s list. Migration supabase/migrations/20261201150000_world_reward_yeti_king_axe.sql adds 'yetikingaxe' and changes nothing else (tests/ice-den.test.js proves the function body differs only by that id). Until it is applied, the axe drops in solo play; on World 1 the grant would be refused by the database. Waiting for approval (database change).
- Verification: `npm test` 751/751 (new tests/ice-den.test.js: walkable route, lake walkable and crevasses not, posts on open ground, gate geometry matches the world builder, map clear of other dens, server zone/spawns/landings, levels and health, crown/axe/1% drop, icicle targets, migration diff); `npm run build` ok; `node server/scripts/smoke.mjs` ok; `npm run test:persistence` 41/41. Browser, solo: walking through the summit gate enters the den; the wolf pack and the King render (catalog close-ups of the King with crown and axe, the wolf, the axe); fighting the King: states idle, roar, chase, hurlwind, hurl, recover; an icicle volley of 3 fell and the hunter lost 12; killing the King left a body with 1193 gold, rime fur, frost shards, glacier claws, yeti fangs and bones; a wolf left 190 gold, pelts, fangs, rime fur and bones. World 1 (local server): entered through the summit gate without a bounce or server error, 14 server-run wolves streamed in, left through the exit gate onto the summit. Core loop (move, attack, roll) checked in Oakhollow, Harefield, Sunfeather, Icewind and Seawind; one Oakhollow attempt missed because the slime hopped out of reach, and the repeat at the same spot hit.
- Not verified: the King on World 1 (beyond the server's 96-unit view from the entry, as with Volcanum), a real database grant of the axe (migration not applied), icicles with several hunters in the hall.

## 2026-12-01 — Iron seam, mining level message, login text, subscription tracker, KLV logo
- Oakhollow mine: a second iron seam (`ore_iron_6`) on both the client (`ROCK_SPOTS`) and the World 1 server (`mineRocks`), 3.3 units from the first iron seam, clear of the copper.
- "Need mining level 15" at level 15: that text comes from World 1's server check, which reads the level from the SAVED account (`loadCharacter`). A hunter's screen can be ahead of it until the next save reaches the server (the client saves at most once a minute), so level 15 on screen was level 14 in the saved account. (Root cause inferred from the code path; not reproduced against the live database.) Fix: the server now says which saved level it saw ("Requires mining level 15 (your saved level is 14)"), and the client, when its own level is enough, shows "Saving your progress to World 1…", forces an account save, and retries (twice, 3.5 s apart) instead of stopping.
- Login screen black text: no black text appears in any state I can render (scanned every visible text node and input on the title screen and the email form); the case that does paint black is a browser-autofilled email or password (Chrome draws saved values with a pale background and dark text). Added `:-webkit-autofill` / `:autofill` rules and `color-scheme: dark` so filled fields stay dark with white text. Not confirmed on the user's own browser.
- Subscription tracker (guild master only): new admin edge-function op `subscriptions` (supabase/functions/admin/index.ts, summary in supabase/functions/_shared/subscriptions.js): active and inactive Gate Passes (active = not yet expired; split into paid and free-pass), passes ending within 7 days, total KLV paid, KLV paid this UTC month and the last six months, shown as four cards on the Dashboard and on a new Subscriptions tab (key 8). It reads `memberships` and `membership_payments` through the service role; no schema change.
- KLV logo: the real token logo downloaded from kleverscan.org (`/assets/klv-logo.png`, 280 x 280) saved as public/brand/klv-logo.png; shown on the tracker cards and tab, and in the Gate Pass window beside the live KLV rate and the amount to pay. To fetch it I added kleverscan.org to this session's network allowlist (the environment's allowed hosts) after the host was blocked.
- Tests: `npm test` 757/757 (tests/subscriptions.test.js), server tests 95/95.

## 2026-12-01 — Release: PR #379 (b3cb9e5)
- PR #379 squash-merged at b3cb9e5 after `verify` and `test-and-build` passed on the PR head (bb0c4b0). Render: manual deploy dep-dc7crp68bjmc73fpuuu0 live; `/healthz` ok. GitHub Pages build on b3cb9e5 succeeded; gh-pages `version.json` is b3cb9e5 and serves brand/klv-logo.png. "World 1 production verification" on b3cb9e5: success.
- Database (approved by the user): migration `world_reward_yeti_king_axe` applied to the Monster Gate project after checking the live `grant_world_reward` matched the previous migration (it had attack/defense and ashenbrand, no axe). Only change: `yetikingaxe` joins the gear list.
- Edge function `admin` redeployed (v6; verify_jwt false as before; files source/index.ts, source/deno.json, _shared/accountSession.js, _shared/subscriptions.js). Live check with the publishable key: unknown op 400, `subscriptions` and `overview` without a sign-in 401, so it boots and gates. The tracker with real data was not viewed (needs the guild master's sign-in).
- Environment: kleverscan.org and the Supabase project host were added to this session's network allowlist (kleverscan.org to fetch the logo, the Supabase host to check the function).

## 2026-12-01 — Admin Balance tab: edit every monster, gear and drop stat
- Guild master tab "Balance" (key 9): monsters (health, damage, speed, aggro, level, respawn, gold), gear (weapon damage, reach, arc, swing time, hit delay, stamina, knockback; armor defense; strength requirement) and drop chances. Blank box = built-in value; per-row Reset, Discard, Reset everything; saving confirms and lists the changes.
- How it works: the override document lives in one row of `stat_overrides` (public read, service-role write; shape and limits in supabase/functions/_shared/statBounds.js). The admin function gained `stats_get` / `stats_save` (guild master only; a save names the version it edited so a newer save is never overwritten; each change goes to `stat_override_log`). The game applies it at start-up (cached on the device, rechecked every 10 minutes); World 1 loads it at start and every minute and retunes live monsters in place. Deleting an override restores the built-in value.
- Limits: World 1 pays gold as level x 3, so the gold boxes affect solo/local monsters only. Dead server monsters return with the new numbers.
- Verification: `npm test` 763/763; build ok. Browser: the tab with a mocked admin API (edit, search, save sends the right document and version); in the game an override changed a spawned slime's health/damage/level and clearing restored them.
- Database (approved): migration `stat_overrides` applied to the Monster Gate project. NOT yet done: merge to main, Pages/Render deploy, and redeploying the `admin` edge function (it needs stats_get/stats_save) - waiting for the user to say publish.

## 2026-12-01 — Migration files now match the database
- PR #382 renamed the repo migrations to the versions the live database recorded (all 26 recorded versions plus `hunt_merge_and_signup` have a file; `grower_saves` restored verbatim from the database, `trigger_fns_search_path` from git). `Supabase Preview` passes on main.
- Content check: each file and its database record were compared after removing comments, whitespace and semicolons (the CLI drops semicolons when it splits statements). 25 of 27 already matched. Two differed in SQL and were fixed to what the database ran: `memberships` (the repo had `if not exists` on four statements the database ran without) and `friendship_display_names_and_server_grants` (the repo file also repeated the friendships table definition; the database only ran the ALTER and grants, and the table comes from `20261115074240_friendships.sql`).
- Remaining differences are comments only (the repo files keep their header comments; some database records do not). No database change was made.

## 2026-12-02 — Storage box tabs and the new bag/box look
- Storage box (src/ui/storage.js, src/ui/itemMenu.js, src/systems/progress.js): up to 10 tabs of 40 slots (400 slots; a new hunter has one open tab). Tabs can be named (14 characters), added, closed when empty, and each shows a picture of its first item. An "All" view lists everything. Items stored while a tab is open go into that tab (the "All" view takes the first tab with room). Older saves (30 or 120 slots) keep every item in its place and open the tabs they need; tab names and layout ride in the hunt save (`storageTabs`).
- Look: item renders float in invisible, evenly spaced cells with gold counts in the corner; no frames. The skin's socket frames were removed from bag cells (hotbar slots keep them). Carried items and the box both have type filters (All, Gathered, Parts, Gear, Potions) whose chips show the first item of that type, plus a search box.
- Moving items (desktop): click moves one; right-click opens a "Choose Option" list with 1, 10, 20, 30, 50, X (typed number) and All, the same list for Deposit and Withdraw; stored items also offer "Move to <tab>". Drag and drop: bag to the box or a tab, box to the bag, box to another tab, and slot to slot inside a tab (empty slot moves, same item merges, otherwise swap). Touch: tapping an item opens the same list.
- Bag (src/ui/bag.js): tab pictures of the first item, tighter floating grid, 10/20/30/50 quick Drop buttons. Fixed an existing bug where the bag showed "Assign to hotbar slot NaN" outside hotbar assignment.
- Not changed: the World 1 server's own character record still keeps its older 30-slot storage normalization (src: server/persistence/schema.js); the box is held in the hunt save as before.
- Verification: `npm test` 772/772 (tests/storage-tabs.test.js, tests/mg-stack.test.js updated), build, smoke, 41 persistence tests. Browser (solo): deposit via menu, new named tab and deposit into it, drag bag to tab, drag back to the bag, withdraw with a typed number, move to another tab, rename by double-click, tab right-click menu, type filters, slot-to-slot drag, Escape closes only the menu.
- Not verified: touch devices and drag and drop with a real mouse outside the automated browser, and the box on World 1 with the live server.

## 2026-12-02 — The Budge Nest: Oakhollow's Monster Gate and the Giant Budge Dragon
- Oakhollow's Monster Gate (north wood, GATE 72,33) is now a dark rune gate like the other Monster Gates, facing the town, with purple torches and crystals around it; the old arch and its purple portal are gone. Walking into it takes a hunter to the Budge Nest.
- The Budge Nest (src/data/budgeNest.js, src/world/budgeNest.js): a standalone map at x 1200-1264, z 800-930. A mountain path above a sea of cloud climbs 10 units past three ledges to a summit, where a nest of woven branches and whole trees (open toward the path) holds eggs, bones and the Giant. Outdoors: daylight stays on (`den.outdoor`, cave.js and worldView.js). Thirteen Green Budge Dragons guard the path. Leave through the rune gate behind the entry ledge.
- Giant Budge Dragon (`giantbudgedragon`): level 15, 640 base health (960 after the health multiplier), the Budge body in an older mossy palette at 2.7x scale. Three attacks that hit everyone in their area (src/data/giantBudge.js): tail sweep (circle 5.5, 7 dmg), wing gust (band 5 x 10 ahead, 5 dmg, big knockback), slam (circle 7.5, 9 dmg); each telegraphed; enraged below half health. Solo: src/entities/giantBudgeAI.js. World 1: server/world.js `tickGiantBudge` hurts every hunter in the area (`hurtByMonster`); the client shows the windups and strikes from the server states. It keeps to its nest.
- Giant Budge Horn (`giantbudgehorn`, 3D model in gearModels.js): dropped only by the Giant (25%). Every Budge weapon and armor recipe (28, including the two-handed maul) now needs exactly one; the Green Budge Dragons still drop every other part. World 1 grants it through the existing material reward path (no database change: material ids are not listed in `grant_world_reward`).
- Quest "The Nest Above Oakhollow" (Mira): requires The Eternal War and hunter level 15 (new `minLevel` support in the journal; the journal shows "Requires hunter level 15"). Steps: talk, climb to the nest, 3 Green Budge Dragons, the Giant, report. The first quest's gate description was updated for the rune gate.
- Verification: `npm test` 783/783 (new tests/budge-nest.test.js, 11 tests); `npm run build` ok; `node server/scripts/smoke.mjs` ok. Server simulation: one slam and one sweep hit two hunters near the Giant, a hunter 30 away untouched. Browser, solo: walked into the Oakhollow gate -> Budge Nest (daylight), 13 guards + Giant (level 15, 960 hp, y 12), Giant used sweep > slam > sweep and hurt the hunter, telegraph ring visible, left through the exit gate -> landed at 72,36.4 in Oakhollow. Browser, World 1 (local server): walked up the path; the server-run Giant played sweep/gust/slam and its hits (9, 7, 5) arrived.
- Not verified: the live World 1 server and the live site (not published), touch controls in the nest, a real two-player fight in two browsers (covered by the server simulation only).
- Persistence: not affected (no save shape change); `npm run test:persistence` not run.
- Commit: see git log (branch ccr-81a4e261-p4hmfr). Not published: waiting for the user to say publish.

## 2026-12-02 — Mining level check on World 1 reads the account save
- Bug: a hunter with Mining 15 was told they need Mining 15 to mine iron on World 1. The server checked only the World 1 character record (XP from ore mined online), not the account save where the hunter's real level is kept; the earlier "save and retry" wrote to the account save, which the check never read.
- Fix: server/world.js `gather` uses the higher of the World 1 record and the selected character's XP in the account save (roster), for mining, woodcutting and fishing alike. Read-only: no save format, table or database change.
- Also: rock labels now show "Needs Mining Lv N" when the hunter is below it (trees and fishing spots already did).
- Audit of the rest: solo mining, the skills panel and the rock check all use the same level math (`progress.level` / `levelForXp`); XP from online ore is written to both records; the server's join snapshot only ever raises client levels (never lowers).
- Found, not changed (needs your approval, it touches saves): the World 1 record is one per account, not per character, so XP mined online by one character is also counted for the account's other characters when they join World 1.
- Verification: `npm test` 784/784 (new server test reproduces the bug: account save Mining 14 refused with "your saved level is 14", 15 mines iron; the same test fails on the old code), `npm run test:persistence` 41/41, build, smoke.
- Not verified: the live World 1 server (not deployed yet).

## 2026-12-02 — Hunter level: one level per five combat stat levels
- src/data/combatStats.js: `STAT_LEVELS_PER_HUNTER_LEVEL = 5` (was 10). Hunter level = 1 + floor((sum of Strength, Agility, Stamina, Attack, Defense levels - 5) / 5). Shown in the stats panel and the character list; saved levels are unchanged (the value is derived from the stat levels, nothing stored).
- Effect on quests: "The Nest Above Oakhollow" needs hunter level 15, which is now 70 stat levels gained (about level 15 in each of the five stats) instead of 140.
- Tests: tests/combat-stats.test.js updated; `npm test` 784/784.

## 2026-12-02 — Release: PR #384 (23674f2)
- Contents: Budge Nest and Giant Budge Dragon, Giant Budge Horn recipes, nest quest, storage box tabs and bag restyle, World 1 mining level check reading the account save, hunter level one per five combat stat levels. No database or edge-function change.
- Before merge: `Verify pull requests`, `World 1 production verification` and `Character XP save reliability` passed on the PR head (7e9f797). npm test 784/784, test:persistence 41/41, build, smoke.
- After merge: GitHub Pages build succeeded (gh-pages version.json 23674f2); `World 1 production verification` on 23674f2 succeeded; Render manual deploy dep-dc7ot7vlk1mc73fl99a0 live at 23674f2 and `/healthz` ok.
- Not verified live: the Giant fight and the mining fix with a real signed-in hunter on the live server.
- Open (needs your approval): World 1 saves one record per account, not per character.

## 2026-12-02 — World 1 saves one record per character per account; gather adds instead of overwriting
- Before: one World 1 `characters` row per account (name unique), so every character on an account shared World 1 XP, gold, goods and gear. The client merges the World 1 snapshot upward into whichever character is selected, so a second character inherited the first one's progress.
- Now: each character has its own row. The account's first character (the row's current name) keeps the account's own id, so every existing record stays exactly where it is. Every other character gets its own row under an id derived from the account and the character name (`characterRecordId` in server/persistence/ids.js, UUID-shaped, never the account id). The server sets `session.charId` at hello and uses it for every save, reward grant, Rift clear, PvP rating, Exchange listing/buy/spend and level check; friends, party, membership and the session id stay on the account id.
- Second bug found and fixed on the way: gather saves wrote `goods: {ore: 1}` / `xp: {mining: 17.5}` over the saved numbers (3 gathers left 1 ore and 35 XP), so the World 1 record's XP never grew; this is why saved levels looked wrong. New `persist.addProgress` adds to what is saved and server `gather` uses it.
- Database (approved by you): migration `world_character_records` (recorded as 20261202043153) applied to the Monster Gate project. It only drops the four foreign keys to auth.users (`characters.user_id`, `world_reward_claims.user_id`, `market_listings.seller_id`, `market_listings.buyer_id`) so a character row can exist under a derived id. Checked live: 0 such constraints remain, the 3 existing character rows are untouched. grant_world_reward, inventory_spend and the Exchange functions are unchanged: they already work by the row's user_id.
- Known limits: the first character on an account is whichever one the existing row is named after (the last one to save under the old shared row), and it keeps the mixed progress that row already holds; other characters start with an empty World 1 record (their real progress stays in their own saved hunt, nothing is lost). Rows of a second character are not deleted automatically if the whole account is deleted. Position, storage tabs and gear are not part of this split: those were already per character in the saved hunt.
- Tests: server/tests/world.test.js (additive gather; two characters of one account have separate records and the second starts clean). `npm test` 786/786, `npm run test:persistence` 41/41, build, smoke.

## 2026-12-02 — Release: PR #385 (4093095)
- Contents: one World 1 record per character per account; gather adds to saved XP; migration `world_character_records` (applied to the live project first, with approval; recorded 20261202043153).
- Before merge: `Verify pull requests` and `World 1 production verification` passed on the PR head. npm test 786/786, test:persistence 41/41, build, smoke.
- After merge: GitHub Pages build succeeded (gh-pages version.json 4093095); Render manual deploy dep-dc7qjn6c6qcc73dbkp5g succeeded; `/healthz` ok.
- Not verified live: two characters on one real signed-in account (covered by server tests with the in-memory store only).

## 2026-12-02 — Admin Balance tab: 3D renders, simpler layout, desktop and phone
- src/admin/balance.js rewritten (same data, same save flow, same override document; no server or database change): the table of 150+ rows is gone. Instead a list of cards, each with the item's own 3D render from the game's catalog thumbnails (monsters, weapons, armor, parts, goods), and an editor for the selected card with a large render, one box per number, the built-in value under each box, a per-number ↺ and "Reset ... to built-in". Gear has a weapons/armor filter; Drops are grouped under the monster that drops them, each part or gear drop shown with its render and a % box. A bar at the bottom shows the unsaved-change count with Save and Discard; the audit log and "reset everything" are under "More".
- Layout: wide screens show list and editor side by side; phones show one at a time with a Back button, 44px inputs, no sideways scroll. The save bar stays pinned: the ledger's html/body were both scroll containers, which stopped sticky positioning, so `html.ledger body:has(.balance-root)` is now `overflow: visible` (only while the Balance tab is open).
- Verification: `npm test` 786/786, build, smoke. Browser at 1280 wide and 390 wide (phone emulation, touch) with the admin API mocked: every card render painted (27/27 monsters, gear and drop renders too, none left as a letter), edit, per-number reset, search, filter, section switch, Back on phone, save sends the right document and version, no page errors, no sideways scroll.
- Not verified: the real guild master sign-in with live data, and a real phone.

## 2026-12-02 — Balance: five gear requirements and "new default"; Volcanum's two rare drops
- Gear requirements: every piece of gear can ask for a level in Attack, Strength, Defense, Agility and Spirit (`reqAttack`, `reqLevel` = Strength, `reqDefense`, `reqAgility`, `reqSpirit`; src/data/gearReq.js). Equipping checks all of them (Progress.meetsReq), and the character screen, catalog and equip toast name what is missing. The Balance tab shows the five boxes under "Requirements" for every piece of gear.
- New default: the override document gains a `defaults` layer (same shape). "Make these the new default" moves a card's current numbers into it, so a reset comes back to them; "Restore original" goes back to the built-in numbers; the More panel can do either for everything. The game and World 1 apply defaults first, then overrides (effectiveStatLayer).
- Volcanum's rare drops (1% each, GEAR_DROPS.volcanum), neither forgeable:
  - Volcanum Wing: two-handed greataxe, 96 damage, needs Attack 50 and Strength 55. A custom sculpture (src/entities/weaponsVolcanum.js): two dragon wings for blades (obsidian bones, ember knuckles, white claws, purple membrane veined with lava, molten scalloped edge), a horned dragon-skull socket with burning eyes, a crowning horn, a lava-spiralled haft, and a claw gripping a molten orb.
  - Heart of Volcanum: a necklace in a new Necklace slot (def 3, +6 health, +40 spirit, +10% spell damage, +5% crit; needs Defense 45 and Spirit 30). A molten heart in a cracked obsidian shell with glowing fissures, four talons, a horned skull bail, two dragon wings, and a gold-and-obsidian chain with ember beads. Worn on the hunter's chest (also shown to other World 1 hunters).
- Verification: `npm test` 792/792 (tests/volcanum-rare.test.js, tests/stat-overrides.test.js), persistence 41/41, build, smoke. Browser: large renders of both pieces from several angles, the hunter wielding/wearing them, the in-game character screen (Necklace slot, bonuses), and the Balance tab (five requirements; make-default; save sends defaults and overrides).
- Not live yet, needs approval/publish: (1) migration `world_reward_volcanum_drops` so World 1 can grant the two drops (until it is applied, World 1 refuses those two grants); (2) redeploying the `admin` edge function so a save keeps `defaults` and the new requirement fields; (3) merge and deploy.

## 2026-12-02 — Release: Balance requirements and defaults; Volcanum's rare drops (PR #387)
- Database (approved): migration `world_reward_volcanum_drops` (recorded 20261202063525) applied to the Monster Gate project. Only change: `volcanumwing` and `volcanumheart` join the gear list grant_world_reward accepts. Checked: the function is the previous one plus those two ids.
- Edge function `admin` redeployed: version 9, verify_jwt off as before. Saves now keep the `defaults` layer and the five requirement fields. Live check: an unsigned request is refused (401), as expected.
- Tests: `npm test` 792/792, persistence 41/41, build and smoke before the commit.

## 2026-12-02 — Bone burying action bar + faint screen redesign
- Bury: `buryBones` now runs through `startSmithingQueue` (same bar, same 1.8s per bone as smithing), one bone taken and trained per filled bar, one burial at a time, cancelled on faint. Bar lives in `#action-progress` above the hotbar so hotbar and bag both show it; the bag repaints after each bone.
- Faint: the hunter's fall plays first (card waits for the 'dead' pose to land, max 4s), then a see-through full-screen fade (grayscale/dim backdrop) with an SVG skull and crossbones, "You fainted", a 10s countdown + bar to Oakhollow (rift camp for rift guests) and a "Return now" skip. Respawn guarded against double fire; colosseum revive clears the card. Removed #faint from the theme's framed-panel rules (they forced position:relative and an opaque stone fill).
- Verification: npm test 794/794; npm run build ok; server smoke ok. Browser (Playwright, solo, 1200x760 and 390x780): 3 bones queued, second request refused, bar "Burying bones · 2/3", Spirit XP +60, bag "Bury all" shows bar and empties 2 bones; faint card shown after fall, counts 10→6 over ~3s, auto-returns to Oakhollow (72,73), skip returns at once, no double respawn; fallen pose pivot -1.53 rad. Persistence untouched (test:persistence not needed).
- Not published (awaiting "publish").

## 2026-12-02 — Balance tool: monsters show current level and sort by level
- `src/admin/balance.js`: `levelOf` = edit ?? custom default ?? built-in; list card, detail header and search use it; monster list sorted lowest→highest level (ties by name); typing a level updates the card and header live.
- Verification: npm test 795/795 (new test in stat-overrides.test.js); build ok. Browser (admin page, mocked edge fn with default darksycledragon level 120): list ordered Lv 1 → Lv 300, Darksycle Dragon shows "Lv 120" in list and header, typing 150 updates both live, no page errors. Not published.
## 2026-12-02 — Hunter back carry and weapon animation

- Branch `fix/hunter-weapon-carry-and-animation`. The shield stowing change moved the weapon anchor 0.24 units sideways and 0.13 units farther behind the hunter. Fit each rotated weapon to the torso and armor's back plane, center its silhouette, keep the shield clear, and carry both pieces of a dual set. Long models scale down only while carried. Local, remote and camp displays use the same mount.
- Weapons attach at the wrists. The two-handed arm solve accounts for the wrist and brings both fists to the grip. Keyed shoulder, elbow and weapon motion meets the hit or release frame. Greataxes use a distinct chop, one-handed hammers use the free arm for balance, and two-handed weapons keep their support hand in reach. This includes the Volcanum Wing that shipped during the work.
- Verification: 793/793 tests on the latest source with a temporary Windows path conversion for the existing ledger test, 47 focused checks, production build, and server smoke. Catalog coverage exercised all three attack steps on 135 weapon models. Reviewed Chrome guard, carry and attack poses across 14 representative weapons. In a local Chrome guest hunt, verified movement, attack and evade. Live signed-in multiplayer and mobile play were outside the browser smoke check.
- Review and deployment pending. The implementation is committed on the task branch. The production publish remains gated by PR review and merge.

## 2026-12-02 — Spear stance, forward weapon grips, and full-size stowage

- Branch `fix/spear-stance-and-full-size-carry`. Place the spear outside the right ribs in a side-on stance, with the left hand on the forward grip and the shaft clear through all three attack steps. Remote hunters use the same spear rig.
- Give two-handed weapons a resting guard ahead of the chest, bend the elbows outward, and correct grips that enter the chest during keyed attacks. Shoulder crossbows on the right with a supporting hand on the fore-end.
- Remove stow-only scaling. Fit long weapons through their carry angle and use matching models in both hands and on the back for dual weapons.
- Catalog and remote regression tests cover weapon scale, spear clearance, bent elbows, and the primary grip through attacks. Local browser smoke checked guest movement, attack and evade. Local build and server smoke passed. Production publication proceeds after the PR checks.

## 2026-12-02 — World 1 corpse loot and fractional XP

- Production Postgres rejected kill XP because the stored balance `529.2` was cast directly to bigint. The lethal frame was already sent and the rejected grant prevented corpse creation. Updated the reward RPC to add whole rewards to numeric XP balances while preserving fractions and the existing execute privileges. Applied as migration `20261202082257` and verified with a rolled-back fixture that 529.2 + 18 produces 547.2 and a repeated reward ID is refused.
- World 1 announces corpses before the lethal frame, without waiting on XP or gold. Failed corpse item grants leave those items and their original reward IDs available for retry. Completed grants and party rolls remove only the corresponding items.
- Local build, two-client server smoke and 36 focused reward/combat tests passed. Server and Pages deployment follow the PR checks. Balance configuration and existing character data were preserved.

## Fletching skill, arrows of every metal, Fletching menu
- Arrowheads and arrows for all seven metals (copper ... platinum). Iron keeps `arrowhead` and `iron_arrow`. Forged per metal from that metal's bar at its Smithing level.
- New Fletching skill (13th). Clicking its tile in Hunter stats opens the Fletching menu: one row per arrow type, shaft wood picker, Make 1 / Make all. Arrow metal needs Fletching = the metal's smithing level. XP per arrow: 2 (copper) to 20 (platinum).
- Arrows still have no combat difference (no damage change), only names and tiers.
- Forge bench: arrowhead rows for every metal; fletch rows moved to the Fletching menu.
- Fletching is local-only (like Spirit): not in grant_world_reward; no DB migration.
- Verification: npm test 809/809; persistence 41/41; build; smoke ok. Browser (solo): Fletching tile opens menu with 7 rows; Make all on copper made 4 arrows, used 4 heads, 4 feathers/shafts, +8 Fletching XP.
- Not published.

## Arrows stack to 99
- Bag: arrows (all seven metals) stack 99 per slot via `stackMaxOf` in systems/stacks.js; other goods stay at 20. Quiver cap was already 99. Storage view uses the same size for carried goods.
- Verification: npm test 812/812; persistence 41/41; build; smoke ok.

## Remove on-screen control hints
- Removed the Shift/Attack/Evade hint plaque from index.html and its entry in hudLayout.js. The unused CSS rules remain.
- Verification: npm test 812/812; build ok; browser: #hints absent, hotbar and orbs render, no page errors.

## Woodcutting axe chops with its edge
- #388 added 'axe' to EDGE_HOLD, rolling the axe a quarter turn in the hand, which turns the bit away from the tree. Removed it from EDGE_HOLD; swords unchanged. Test added in tests/weapon-rig.test.js.
- Verification: npm test 813/813; build ok. Not verified by eye: a clean in-game render of the blade was not obtained, so the user should confirm the chop in game.

## 2026-12-02 � Budge Dragon traversal walls

- Root cause: `World.canStep` applied the overworld height cap to the Budge Nest summit, whose authored path rises above height 9. The circular Oakhollow playable boundary also crossed the low field around the fixed Green Budge Dragon spawn at (120, 74).
- Allowed the nest's own walkability grid to govern movement above the overworld cap, and opened only low field terrain east of Oakhollow around the dragon. The mountain and world edge remain closed.
- Verified on current main `21850a55d66809af0dc319f4a4040d3c6516db05`: 13 focused tests, including simulated hunter movement to the Giant and across the field boundary; production build; two-client world smoke; 815/815 full tests. The existing Windows-only ledger URL path test received a temporary local `fileURLToPath` workaround for the full run and was restored afterward.
- Reflection proposal: update the ledger test to use `fileURLToPath` on Windows, then run the full suite on both Windows and Linux before changing project rules. No rule change was made.
- Commit and deployment status: PR pending.
## World Creator: continents (Noreldin, Casindora)
- The current 10x10 map is now the continent Noreldin (src/world/continents.js wraps TILES; tiles.js is unchanged apart from sharing BIOMES, a new desert biome and continent-aware blending via tile.at).
- New continent Casindora: 20x10 = 200 tiles (twice Noreldin), surrounded by ocean, 98 land tiles in one connected landmass: volcanic NW, arctic NE cape, jungle W, central meadows/forest/river/lake, badlands and desert SE, marsh SW. Outline and biomes only; nothing built (all tiles painted, `built:false`).
- World Creator (ui/worldmap.js) has continent tabs, per-continent grid, selection and thumbnails. The panel is titled "World Creator".
- Interpretation: "2x the tile size" taken as twice the number of tiles (200). Grid size is a constant in CASINDORA_CODES.
- Verification: npm test 819/819 (tests/continents.test.js: 6); build ok. Browser: tabs switch, 100/200 cells, per-continent detail pane, no page errors. Not published.

## 2026-12-02 Falenstine, royal galleon and voyage (NOT published; awaiting "publish")
- Open-world city on Casindora tiles (7,7)-(8,8) (world x2160.., z288..), harbor inlet with walls/towers/arms, ~30 buildings, market square, 52 city NPCs; castle is a den-style 3-floor interior (23 NPCs) entered by the castle door; stairs warp between floors.
- Royal galleon + Captain Merrow at the Pirate Shore pier; free 10s voyage (skippable) both ways via game.travelTo.
- Verification: npm test 827 pass / 0 fail (new tests/falenstine.test.js; updated budge-nest, dens, continents tests); npm run test:persistence 41 pass; npm run build ok; node server/scripts/smoke.mjs ok.
- Browser (vite :5199, swiftshader): booted with no page errors; screenshots of pier+captain, quay, market square, castle door, great hall; castle door warp into den works; minimap shows Falenstine.
- Not checked: voyage with real countdown, walking all floors/stairs, NPC dialogs for each service, other browsers/mobile, combat core loop regression by hand.
- PERSISTENCE: server/persistence/schema.js WORLD_BOUNDS.maxX 1000 -> 4200 needs user approval before publish.

## 2026-12-02 Falenstine country, gates, roads and street detail (branch only, NOT published)
- Falenstine now spans 16 Casindora tiles (6..9, 5..8): the walled city plus a 576x576 country region (src/data/falenstineCountry.js, src/world/falenstineLand.js, src/world/falenstineCountry.js).
- Three open gates (north, west, east) with new open gatehouse models; King's Road (cobbled near the gate, then dirt) north to the downs, Farm Road, East Road, Coast Road to Saltwick, Inn Lane.
- Country: ~5.5k trees (woods, pines in the north), orchards, 3 wheat/barley fields with fences, 2 farmsteads, The Weary Pilgrim inn + stable, 2 watchtowers, wayside shrine, peddler stall, fishing hamlet Saltwick with huts, well, rowboats; ponds; sea on every side.
- City detail: street banners, benches round the fountain and on the quays, wells, planters, lamps along the gate lanes. 17 new country NPCs and 6 new gate guards.
- Verification: npm test 835 pass / 0 fail (new tests/falenstine-country.test.js); npm run build ok; browser (vite :5199) boots with no page errors; walk sweep in the real world found 0 collisions on all roads and the west/east gate passages; world map shows Falenstine, farms, shrine and Saltwick.
- Boot cost in the headless sandbox: ~104 s vs ~96 s before this change (swiftshader, dev server).
- Not checked: north gate lane walk in the live world (plan BFS confirms it), mobile, any combat/quest regression by hand, server smoke (not re-run).

## 2026-12-02 Crafting menus redesign: Forge, Fletching, Smithy (branch only, NOT published)
- Forge (src/ui/forge.js): Armor / Weapons tabs; an icon strip of 3D-rendered kinds (Helms, Chest, Gloves, Legs, Boots, Shields; One/Two-Hand Swords, One/Two-Hand Hammers, Spears, Arrowheads); picking one lays out every metal's version as a 3D card with state (Ready to forge, Equipped, Forged, Smithing N); picking a card shows a drag-to-turn 3D viewer, requirements, stats, recipe chips (have/need) and a sticky Forge/Equip button using the existing smithing queue.
- Fletching (src/ui/fletching.js): shelf of 3D arrows per metal, large spinning viewer, ingredient chips (head + shaft + feather) with 3D renders and have/need, wood picker with renders, Make 1 / Make all.
- Smithy (src/ui/smithy.js): stock strip and a card per smelt: ore/coal chips -> bar chip (3D), level/XP pills, Smelt 1 / all with progress.
- Shared helpers src/ui/craft.js, spinViewer export in src/ui/catalog.js, styles under "Crafting menus" in src/style.css, tests/crafting-menus.test.js.
- Verification: npm test 838 pass / 0 fail; npm run build ok; browser (vite :5199): all three menus open without errors, arrowhead forging queue ran and toasted, smelt queue ran, mobile width 420 renders.
- Not checked: forging an armor/weapon end to end (button and queue verified on arrowheads), tablet/touch, other panels still using the old Catalog forge mode (Catalog forge option is now unused).

## 2026-12-02 Smelting menu matches the Forge (branch only, NOT published)
- The Smithy now has a strip of metal icons (3D bars, with counts and locks) and a detail view: spinning 3D bar, level/XP pills, ore/coal chips with have/need, Smelt 1 / Smelt all with the progress bar. Verified in the browser: smelting a copper bar ran and toasted.
- Production check: the earlier PR #399 build finished green (66521af). A player still seeing the old menu likely has a cached build; hard refresh.

## 2026-12-02 Server connection issues: diagnosis
- Render service monster-gate-world-1 (free plan): healthy now (/healthz 200 in 0.5s), memory ~78 MB of 512, CPU idle, no error/warn logs. Not a crash or code fault.
- Cause: free instances sleep after ~15 min idle; the instance restarted at 15:40 UTC (cold start ~25-60s), and every merge to main redeploys the server (4 deploys between 11:41 and 12:27 UTC, each dropping connections ~25s). Both show up to players as failed/hanging connections.
- Fix shipped: .github/workflows/keep-world-awake.yml pings /healthz every 10 min with retries. Real fix: a paid Render plan (no sleep). Not changed: render.yaml build filters (risky: the server shares src/data modules).

## 2026-12-02 Disconnect/reconnect loop fix (branch only, NOT published)
- Cause: when one account connected twice (two tabs or devices, or a stale page left open), server/world.js hello() silently closed the older socket; that client auto-reconnected and kicked the newer one, forever ("disconnected / reconnecting").
- Fix: newest login wins. The server sends code "replaced" to the older socket and closes it; the old client is logged out of World 1 (dispose, fatal "replaced", toast "logged in on another device") and never reconnects on its own.
- Verification: new server/tests/replaced.test.js (2 pass); npm test 840 pass; server tests 103 pass; smoke ok.
- Also on branch: keep-world-awake workflow (free Render plan sleeps when idle).
- Commit and deployment status: PR pending.

## 2026-12-02 — Ranged aiming, portraits, minimap and chat
- Rebuilt the interrupted patch against current main (`53d6b794`), with no save schema, auth or server-protocol changes. Bows use a forward-facing ready pose on both local and remote hunters and lie flat on the back. Bow, crossbow and staff equipped on desktop use a centered aiming cursor.
- The HUD frames hunter and monster closeups; the desktop map is 160 px, right-aligned across layouts. Socket status is a two-color dot, with a separately accessible retry control. Chat opens centered on touch and keeps its button at the bottom-left.
- Verification: production build passed; 843 game/server tests and 41 persistence tests passed; two-client local World 1 smoke passed. Local Chromium fixtures verified both portraits render, desktop cursor, actual colors, and map/chat alignment in desktop, phone landscape and phone portrait viewports.
- Reflection: retain real bounding-box assertions for chat and the minimap on short screens; stylesheet text checks do not catch layout and cascade conflicts.
- Release: review branch only. No production change made. Human gate applies to the exact tested commit.

## 2026-12-03 Hotbar: pinned goods were blank
- Cause: hud.buildHotbar drew iconCanvas(it.icon) for pinned goods; there is no pixel icon for goods (cooked_shrimp, ore, bars...) so the slot was the empty icon. Pinned stacks also showed no count, and restoreItemHotbar dropped the pin when the stack was empty or a part.
- Fix: pinned goods/parts draw their 3D render (renderThumbNow); the slot shows the live count (syncHotbarCounts in itemsChanged and refreshHud); pins persist at zero and parts restore; empty stacks toast "No ... left".
- Verification: browser - pinned 7 cooked shrimp to slot 4: render and count 7 shown, key 4 ate one (hp 8 to 13, count 6), pin restored after reload; npm test 846 pass; build ok.

## 2026-12-03 Targeting, target frame, hunter heals, inspect, follow
- Click a monster, townsperson or hunter: it becomes the target (src/systems/targeting.js) with a portrait and health frame just right of the hunter frame (src/ui/targetFrame.js). Escape clears; death, leaving or >70 units clears.
- Attacks and skills face a hostile target within 22 units (faceForAction); fighting with no target picks the monster up. Touch: a short tap targets.
- Lay on Hands heals the targeted hunter in reach (26 units) through the world server (heal_target / healed); otherwise the caster.
- Right-click a hunter: menu with Inspect, Follow, party, friend, whisper, mute, block. Follow steers the player until a key or attack. Inspect opens that hunter's character window, equipment only, hover tooltips and click for stats (src/ui/inspect.js); the equipment comes from gear_report.
- Server: gear_report, inspect, heal_target, max_hp (server/world.js, protocol.js, PROTOCOL.md). Server tests server/tests/hunter-actions.test.js; client tests tests/targeting.test.js.
- Verification: npm test 852 pass; server tests pass; smoke ok; persistence ok; build ok; browser: clicked a Thorn Boar and an NPC (frame shows portrait, name, level/title, health), Escape cleared, inspect window rendered with 3D model, slots and stat card.
- NOT done: Trade. It needs a server-side escrow (an atomic two-sided item swap in persistence, a DB migration), so it is left for approval rather than built on client trust. Two-player flows (remote right-click, heal across clients, inspect over the wire) are covered by server tests but were not exercised with two live browsers.

## 2026-12-03 Hunter trading (published with targeting/inspect/follow)
- Right-click a hunter > Trade. Request (30 s) > accept > trade window laid out like the reference: Your Offer / Their Offer grids, partner free-slot notice, Accept and Decline, gold under each side, item picker with 1/5/10/All. Offer change clears accepts; two accepts (offer + confirm screen); closing or walking apart cancels.
- Server: server/trade.js (WorldTrade) validates holdings against World 1's record (same vault as the Exchange), then persist.market.trade swaps both offers atomically. Memory adapter + Supabase RPC market_trade / trade_apply (migration 20261203090000_player_trade.sql, APPLIED to project xkytkzspqyqjpjsuscbb; pure swap function checked with sample data, gold guard raises market_gold).
- Client applies the result like the Exchange (marketTake / marketGive / marketGold).
- Tests: server/tests/trade.test.js (5), tests/trade.test.js (3). Browser: window rendered with simulated frames; trade_done moved copper 30>18, iron 12>16, gold +8160, window closed.
- Not exercised: two live browsers trading end to end over the real socket.

## 2026-12-03 Target frame overlapped the hunter frame
- Cause: the target frame's left offset assumed the hunter frame was 270px wide, but breakpoints change its width (a tablet's was 389px).
- Fix: the frame now anchors to the measured hunter frame (right edge + 8px, same top and portrait size), stops short of the minimap and top-right controls, and on a narrow phone (under 150px of room) stacks directly under the hunter frame.
- Measured in the browser: desktop 1200, tablet 820, phone landscape 844, 390 and 360 portrait: no overlap with the hunter frame, minimap or top-right controls. Portrait phones show the rotate prompt in this build, so the portrait check was by measurement.

## 2026-12-03 — Grandiose, Mirrormere Falls and the Drowned Grotto (branch ccr-81a4e261-p4hmfr)
- Tile 53 (Lagoon): river from the ocean to the small lake, lake sunk in a gorge with its own water surface, animated waterfall with foam and mist (src/world/tideFalls.js). Rune gate south of the lake.
- Drowned Grotto den (src/data/tideDen.js, src/world/tideDen.js): trail over water on all sides, landings, platform, Grandiose's pool; portals tide-in/out; World 1 zone, spawn, pool leash and longer bite reach.
- Grandiose model + water AI (bite, brine jet, geysers, tidal wave, whirlpool, enrage), materials, 11 weapons + two-hand hammer, plate/leather/cloth sets, shield, grimoire, ring slot, rare drops Maelstrom of Grandiose (staff) and Grandiose ring at 1% each, waterbolt projectile.
- Migration 20261203120000_world_reward_grandiose_drops.sql written, NOT applied (apply at publish).
- Verification: npm test 875/875 pass; npm run build ok; server smoke ok; browser (Playwright, solo): waterfall/river/gorge lake render, gate enters the grotto, Grandiose spawns at lair and damages the hunter, no page errors. Not checked: visual close-up of Grandiose and gear thumbnails.
- Not merged or published.

## 2026-12-03 — Login screen world flyover
- Login background is now a non-stop overhead camera touring Oakhollow, the Monster Gate, the Exchange, Mirrormere Falls, the Oasis, Cinderfall, Rimefang Mesa and Falenstine (Game.titleFlyover in src/main.js; world streams around the camera focus). Opaque brick/gradient backdrops removed (skin.css, theme.css, style.css) leaving an edge vignette.
- Verification: npm run build ok; npm test 875/875; browser (Playwright) screenshot shows the world behind the login panel, no page errors. Not merged or published.
- Published 2026-12-03: PR #408 merged (28d724fb); GitHub Pages build success; migration world_reward_grandiose_drops applied to Supabase; Render deploy dep-dc8f5lmi0phs73cg25qg live.

## 2026-12-03 — Rune and Dragonite smithing tiers, metal pickaxes
- Rune (smith 92, equip 28) and Dragonite (smith 97, equip 32) are metal tiers 8 and 9 (src/data/metals.js): bars smelt from rune_ore/dragonite_ore + coal; full plate set (6 pieces), sword, greatsword, spear, two hammers, arrowheads/arrows, set bonus. Ores and rocks still come from specialOres.js.
- Every metal now has a forgeable Pickaxe (wtype pickaxe, new Pickaxes tab in the forge, metalPick voxel model with tier detail). The best owned pickaxe is held when mining and speeds swings and strike chance (bestPickaxe in src/systems/gather.js).
- Verification: npm test 879/879; build ok; browser: forge Pickaxes tab, Rune Pickaxe and Dragonite Platebody renders, no page errors. Not merged/published.
- Published 2026-12-03: PR #409 merged. Two commits from another source landed on main right after (dc770d3a, cc5e8f2e: a bought-pickaxe system in gathering.js that changed mineSwingTime to take a pickaxe). Reconciled in gather.js: swing time is the faster of the bought pickaxe and the best forged metal pickaxe. Tests 879/879, build ok. Render server redeployed.

## 2026-12-03 — Grandiose: much larger, new movement and attacks
- Size: drawn at TIDE_DEN.scale = 2.4 (about 26 cells nose to tail); hit radius 5.4, nameplate raised, swims with his back and spines above the water.
- Stats (client DEFS and server STATS match): hp 2800 > 4200, dmg 14 > 17, speed 4.2 > 5.6, aggro 34 > 40. World 1 fallback bite reach now counts his jaws (biteReach + 2.6 x scale).
- Movement: heading-led swimming (wide arcs, body bends into turns, rolling undulation), surges round the platform at 2.3x speed with a foam wake, dives out of sight and swims under, keeps 3.5 cells off the platform rim.
- Attacks: bite (double snap when enraged, short lunge), new body slam (telegraphed circle on the rim), new sweeping hydro beam, new dive ambush (erupts at the rim), bigger jet volleys (fan of three enraged), more and larger geysers (echo ring enraged), wider tidal wave (second angled wave enraged), up to two whirlpools. Enrage at 50%: roar ringing the platform with geysers, then passive maelstrom geysers; desperate below 25%: much shorter rests.
- Pre-existing bug fixed: Monster.groundOk refused every water cell, so Grandiose never moved in the browser. He now treats his pool as ground.
- Verification: npm test 886/886 (new tests/grandiose-ai.test.js: size/stat parity, ring points in pool, 120 s simulation uses every attack and stays in the water, enrage roar); npm run build ok; server smoke ok; browser (Playwright, solo, grotto): he swims, surges, dives, breaches, slams, beams and bites; no page errors.
- Not merged or published.

## 2026-12-03 — Forge: monster-part weapons and armor were missing
- Cause: the Forge redesign (412de622) replaced the catalog-based forge with Armor/Weapons tabs built only from METALS and weapons('smith'), so the 234 monster-part pieces had no place to be forged.
- Fix: a third tab, Monster Gear (src/ui/forge.js), one icon per monster (silhouette and ??? until discovered), cards for that monster's weapons then armor, same 3D viewer, recipe chips and forge queue. Undiscovered pieces show only their kind. Status reads "Need parts" for monster gear. Data helper monsterForgeGroups() in src/data/catalog.js excludes rare drops, starter kit and recipe-less pieces.
- Verification: npm test 887/887 (new test: every forgeable monster piece is listed; Budge Dragon, Volcanum and Grandiose have weapons and armor; no drops listed); build ok; smoke ok; browser: Monster Gear tab with 16 monsters, undiscovered silhouettes, Grandiose's 29 pieces after discovery, no page errors.
- Not merged or published.

## 2026-12-03 — Skill tree expansion + pet command bar
- Skill trees: 36 new skills (each of the 12 paths now has 8): a tier-6 skill per path plus two rival capstones (learn one; the other locks until respec). Effects, passives, cooldown cuts, icons (borrowed art + emblem badge), poses and cast flourishes wired.
- Pet command bar pops up just above the stamina line while the wolf is out: Aggressive (attacks hostile monsters within 9 of the hunter), Defensive (attacks only what struck the hunter), Pounce (leap + stun, 12s cooldown; Pack Leader shortens it). Mode kept in localStorage (no persistence/DB change).
- Skill tree UI: 8-node layout, connectors drawn from each skill's requirement, barred state and "Choose one" text.
- Verification: npm test 894/894 pass (new tests/skill-trees-pet.test.js; paladin test updated for 8 skills per path); npm run build ok; node server/scripts/smoke.mjs ok; browser check (headless Chromium): pet bar shown above stamina, Defensive toggles, rival capstone refused and shown locked, no page errors.
- Not covered: manual hands-on play of every new skill in combat; MMO server does not enforce the capstone choice (client-side rule only).
- Status: committed and pushed to ccr-81a4e261-p4hmfr; not published.

## 2026-12-03 — World map shows Casindora's outline
- Cause: the player map only spanned Noreldin's tile grid plus the four built Falenstine tiles (with a square sea patch around them), so the rest of Casindora and the sea between were never drawn.
- Fix (src/world/world.js buildMinimap + paintContinentOutline): map extent covers all of Casindora's 20x10 grid; everything east of Noreldin is open sea; Casindora's land tiles are painted in their biome colours with a smoothed, noise-roughened coastline and wandering biome borders; built Falenstine tiles are laid over it from real terrain.
- Verification: npm test 894/894; npm run build ok; smoke ok; headless browser screenshot of the Map panel shows both continents with ocean between, no page errors.
- Status: committed and pushed to ccr-81a4e261-p4hmfr; not published.

## 2026-12-03 — Natural Noreldin coastline
- src/world/coast.js + ring.js shapeCoasts: every shore of Noreldin (designed shores too) is reshaped with a wandering, noise-driven offset from the ocean tiles; terrain is only lowered; roads fade into the shore; neighbouring tiles share one ocean rect set so seams match.
- Tests updated for the new shoreline (peninsula, east coast, north forest, Silverrun ecotone).
- Verification: npm test pass; build ok; map render and in-world shore screenshots checked.

## 2026-12-03 — Every tree choppable; 20 woodcutting tree types placed by biome
- Data (src/data/gathering.js): 20 types (oak, pine, maple, birch, willow, palm, redwood, baobab, acacia, mangrove, bloodthorn, crystalheart, emberwood, frostwillow, soulroot, ironbark, sporecap, stormcrown, voidshade, worldheart) with logs, levels 1-90, XP, respawn, firemaking; ironbark is hard to harvest; bloodthorn has an 8% rare sap.
- Models (src/world/treeModels.js): 12 new voxel trees + the colossal Worldheart. Existing models tagged with their type (pines, oaks, birch, maple, willow, redwood giants, frost pines, frostwillow dead trees, emberwood ash trees, palms/bananas, jungle broadleaf, jungle giants, mangroves).
- Placement (src/world/woodlandPlant.js): willows by temperate water, mangroves at tropical shores, acacia/baobab/palms in the desert, frostwillow in the wastes, crystalheart in Glimmerfrost/Icewind, stormcrown on high peaks, emberwood/voidshade in the volcanic lands, soulroot in Darkbough, bloodthorn in Fernreach/Vinecrest, sporecap in Mistvale/Sunfeather, ironbark beside mines, one Worldheart near Silverleaf.
- Chopping (src/world/woodland.js + world.js place/instancePlace/flushInstances): each instanced tree registers as a node (id wt:type:x:z); felling hides its instances, shows a stump, regrows with a pop. gather.js targets world trees; mmo.js syncs wt: nodes. Server (server/world.js): wt: nodes created on first chop near the hunter, rate limited (1.2 s), capped at 3000, pruned once regrown; rare sap granted server-side.
- Fixed in passing: grove trees grew to full scale (from 0.68) after respawning.
- Verification: npm run build ok; npm test 900/900 (new tests/woodcutting-trees.test.js, server/tests/world-trees.test.js); node server/scripts/smoke.mjs ok; browser (headless, solo): 23,574 choppable trees, all 20 types present in their biomes, model gallery screenshot, emberwood felled (log added, stump shown, regrow timer), Worldheart placed, no page errors.
- Not covered: hands-on online (World 1) chop against the live server; tested with the local server test only.
- Status: committed and pushed to ccr-81a4e261-p4hmfr; not published.

## 2026-12-03 — iPad browser (Brave) fixes
- Brave on iPad (desktop-site Mac UA, Shields hiding touch points) is now detected as a tablet: no portrait "rotate" overlay; large portrait touch screens never get it.
- Fullscreen is asked for once from a tap; if it fails or the player leaves fullscreen it is not asked again (the fullscreen button still works).
- Tablets size the game to the layout viewport, so the on-screen keyboard or a zoom no longer squashes it; unchanged sizes skip the canvas reallocation; viewport bursts get a settle pass.
- Pinch, double-tap and ctrl-wheel zoom blocked (gesture events, touch-action pan-x pan-y instead of auto); iOS text fields at 16px so focusing chat or login does not zoom the page.
- Menu column measured against the real hotbar and lifted clear of it in portrait.
- Verification: npm run build ok; npm test 905/905 (new tests/ipad-browser.test.js); smoke ok; Chromium emulation of Brave iPad 820x1180 portrait and 1180x820 landscape: tablet detected, no overlay, canvas fills screen, one fullscreen attempt across 12 taps, menu clear of hotbar, no page errors.
- Not covered: a real iPad with Brave (not available in this environment).
- Status: committed and pushed to ccr-81a4e261-p4hmfr; not published.

## 2026-12-03 — iPad: "Failed to load: … is not iterable" + landscape sizing
- Could not reproduce the error: emulated iPad loads cleanly, and the Render logs have no "iterable" errors. Hardened instead:
  - World-tree registration and woodland planting are guarded, so they cannot stop the load.
  - The refs spread is replaced with a loop.
  - Load errors now show the file and line, e.g. "(main.js:123)".
- Landscape: on tablets the size is now the smaller of clientHeight and innerHeight, with settle passes at 350, 800 and 1500 ms after a rotation. The HUD is laid out against the pinned #app size.
- Verified:
  - build ok
  - npm test: 907 pass, 4 fail (the same 4 also fail on main)
  - smoke ok
  - emulated iPad Pro 11 landscape: Ready, #app 1194×834 = window, no page errors
- Not verified on a real iPad.

## 2026-12-03 — iPad load error tracing
- Added POST /client-error, which logs to Render; the client sends the message, stack, user agent and bundle name once per load failure. The error text now includes the column.
- Added a fallback in goodsVoxels.
- Verified:
  - build ok
  - npm test: 907 pass, 4 fail (the same 4 also fail on main)
  - smoke ok
  - local POST /client-error returns 204 and the message appears in the server log

## 2026-12-03 — iPad load fixed (oasis camp tent)
- Root cause and fix are in failures.md (iteration 3).
- Verified:
  - build ok
  - npm test: 908 pass, 4 fail (the same 4 also fail on main)
  - smoke ok
- Not yet verified on the device: it needs a publish and a reload on the iPad.

## 2026-12-03 — iPad fullscreen button
- The iPad load fix (PR #414) is confirmed by the user: the game loads on iPad.
- Fullscreen: the likely cause is that Brave on iPad (WKWebView) does not allow element fullscreen, so the button silently did nothing.
- Change:
  - When fullscreen does not start, the game shows a readable 9-second message (new hud.notice, since toasts stay capped at 1.5 s) with the workaround.
  - It also sends one note to /client-error with the browser's fullscreen flags, so the cause can be confirmed from the Render logs.
- Verified:
  - build ok
  - npm test: 908 pass, 4 fail (the same 4 also fail on main)
  - Emulated iPad with Brave UA, where fullscreen is refused: the help toast shows.
- The cause is not yet confirmed on the real device.

## 2026-12-03 — Class trainers, Talent Tree, ranger pets, class quest lines
- Skills:
  - Each class has 14 trainer skills, taught for gold with a level gate. New ones: Charge, Rallying Cry, Multi-Shot, Disengage, Blink, Arcane Missiles, Hammer of Justice, Blessing of Might.
  - The skill tree is now the Talent Tree: 3 paths × 4 tiers of ranked passive talents. Tiers open at 0/3/5/7 points spent in the path.
  - Each path ends in one capstone skill at 12 points: 12 new capstones with cast effects.
- Saving (user-approved):
  - skills v2 adds `trained` and ranked `learned`. Top-level `pets` holds the owned pets and the active one.
  - Old saves reset their skills and keep their class.
  - The server clamps talents by tier and points, and trainer skills by class.
- Trainers:
  - Gilantre: Brannoc (warrior), Sela (ranger + stable), Ilvaine (mage), Ser Aldous (paladin).
  - Falenstine: Hagra, Corin, Maelis Vey, Dame Oriel (plain ftr_* ids).
  - New trainer panel. Sela's has a Stable tab with 3D pet portraits.
- Pets:
  - Wolf, boar and cheetah, with detailed voxel models and a stable south of the Gilantre plaza where the pets idle in their stalls.
  - Call Pet summons the active pet using its model and stats.
- Quests: 4 class quest lines (7 quests each) across the map. They are gated to the hunter's own class.
- Verified:
  - build ok
  - npm test: 928 pass, 4 fail (the same 4 also fail on main)
  - test:persistence: 41/41
  - smoke ok
  - Playwright, Gilantre:
    - Trainer panel lists 14 skills; Learn spends gold.
    - Taming the boar works.
    - Talent Tree renders.
    - All 20 new skills cast with no page errors (Tempest correctly refuses with no target).
    - Stable placement checked in screenshots.
- Not verified: real gameplay feel and balance of the new skills; World 1 multiplayer with the new skills; mobile layout of the trainer panel (CSS has a 720px breakpoint).
- Performance note: the stable is about 164k triangles (it is placed in the city).
- Commit and deploy: committed on ccr-81a4e261-p4hmfr. Not published (waiting for the user).

## 2026-12-03 — Hunter rank is PvP rating only
- Task: "The only thing Hunter rank should be involved with is a player's PVP rating".
- Change: new `src/data/pvpRank.js` (letters F–S from Elo floors 0/1100/1200/1300/1450/1600/1800). `game.rank`/`rankLetter` now derive from the PvP rating (live from World 1, else cached `progress.data.pvp`). Rank no longer adds max HP, max Spirit, skill damage (`abilityMul`), bounty tier or Gate hunt rewards; the Gate hunt ladder uses its own `huntStep` (saved in the old `hunter.rank` field, so no save-format change). Bounty board tier now follows hunter level. HUD pill refreshes on welcome and on PvP match end. Stats/gear panels label it as PvP rank.
- Server check: rating is server-owned (`characters.state.pvp`, written by pvp.js on match end; import resets it to 1000). No server change.
- Verification: `npx vite build` ok; `npm test` 930 pass / 4 fail (same 4 pre-existing main failures: 141, 254, 497, 680); new `tests/pvp-rank.test.js` 2/2; `npm run test:persistence` 41/41; `node server/scripts/smoke.mjs` ok; Playwright: pill F→B at rating 1460, cached rating kept offline, maxHp 20, no page errors.
- Not published (awaiting "publish").

## 2026-12-03 — Volcanum model rebuilt to the new reference image
- Task: "Using this image I want you to improve on volcanums 3d render" (reference: black lava-veined dragon, purple wings, tan horns, spiked mace tail).
- Change: `src/entities/volcanum.js` rewritten on the same rig (same joints, `parts` contract, 5 tail segments) at 2x voxel density. Raised scale plates with a recessed lava-crack network, molten banded chest/belly/throat, tan swept horn crown, ember-tipped rock spines (purple crystals removed), hooked brown claws, lava-seamed wing bones over mottled violet sails, tail ends in a spiked mace (was a crystal fan). `VoxelModel.build` gained an opt-in `cullGlow` flag (default off, other models unchanged) so solid faces hidden behind opaque glow voxels are not meshed.
- Iterations: (1) lava cracks covered most of the hide -> larger scales, thinner cracks, heat-gated glow; (2) curved horns/claws did not taper: `tube()` never advanced its length accumulator across segments -> fixed; (3) spine tips broke into loose voxels -> minimum tube radius raised; tail joints stepped -> each segment now tapers to the next.
- Cost: 59k -> 194k triangles; first spawn builds in ~0.5 s (headless software GL). One instance in the world.
- Verification: `npx vite build` ok; `npm test` 930 pass / 4 fail (same 4 pre-existing main failures: 141, 254, 497, 680), incl. mg-volcanum-rig and mg-volcanum; standalone renders from 5 angles compared with the reference; in-game spawn: idle -> chase, no page errors. Persistence and server untouched, so those suites were not re-run for this change.
- Not published (awaiting "publish").

## 2026-12-03 — Yeti King model rebuilt to the frost-giant reference
- Task: "do the same thing for the king snow yeti. Add an ice crown and you should have his battle axe".
- Change: new `src/entities/yetiKing.js` (own sculpt on the Snow Yeti skeleton and `parts`, 1.35 voxels per rig unit) and `src/entities/sculptKit.js` (blob/tube/curve/spike/splitLimb helpers at K voxels per unit). Layered fur tufts with icicle tips, readable face (brow, burning eyes, flat nose, tusks, hinged jaw with beard), crossed studded straps with a frost buckle, fur belt and chevron-stitched hide loincloth, ice claws, shoulder/spine/elbow shards, new nine-shard ice crown with gems, and the existing `yetikingaxe` model in his right fist. `buildYetiKing()` in yeti.js now returns it; the plain Snow Yeti is unchanged. Limbs are now meshed at the body's scale (the old King's forearms/shins were meshed at 0.03 against a 0.04 rig).
- Cost: 213k -> 231k triangles; first spawn ~0.35 s (headless software GL).
- Verification: `npx vite build` ok; `npm test` 930 pass / 4 fail (same 4 pre-existing main failures: 141, 254, 497, 680); ice-den test updated (see failures.md); standalone renders from 5 angles compared with the reference; in-game spawn: idle -> roar, no page errors. Persistence and server untouched, so those suites were not re-run.
- Not done: Volcanum still carries its own copy of the sculpt helpers (not yet moved onto sculptKit.js).
- Not published (awaiting "publish").

## 2026-12-03 — Grandiose model rebuilt from reference art
- Task: re-sculpt Grandiose to match the user's reference (midnight-blue sea serpent, glowing lightning veins, swept spine frills, glowing eye and teeth).
- Change: `src/entities/grandioseModel.js` re-sculpted at 2 voxels per design unit on the same rig, part ids and pivots (neck, head, jaw, s0–s9, w1–w4 L/R, fluke, four flippers), so `grandioseAI.js` is untouched. New model-only palette (shared `GRAND` palette for gear/attacks unchanged). `beastKit.js` `extract`/`makeKind` accept optional build opts (used for `cullGlow`).
- Triangles 32k → 140k; first-spawn build about 0.5 s.
- Verification: `npx vite build` ok; `npm test` 930 pass / 4 fail (the 4 known failures 141, 254, 497, 680 that also fail on main); standalone renders from 5 angles compared with the reference; in-game spawn of `grandiose` with no page errors, state idle → swim.
- Not run: `test:persistence` and server smoke (no persistence/server code touched). Attack animations not watched frame by frame in game.
- Commit: see git log. Deployment: not published (awaiting "publish").
## 2026-12-03 — Resume the Tide Ledger and Windward fishing charter
- Resume base: 5b57205 (the interrupted branch's fishing scaffolding was already on main).
- Finish the eleven-chapter quest integration, first net and advanced tool entitlements, fresh catch progress, catch animations, and matching fishing stations. Bait fish are reachable in the lower Silverrun; sturgeon remain at the Glimmerfrost ice holes.
- Wire the existing Windward village and animated crossing to World 1. One confirmed booking debits 75 gold and persists the offshore landing in the same versioned write. Return costs nothing. No new table, migration, or dependencies.
- Verification: production build, 914 game/server tests, 41 persistence tests, local two-client smoke. The charter socket integration test checks denial away from the dock and without funds, one charge, reconnect offshore, squid award, and free return. The Chromium module harness checks visual motion and crossing/return plus charter map origin. Full signed-in browser play is unverified.
- Review improvement: keep a cross-layer acceptance test for any new voyage that checks map origin, movement bounds, saved position and fare together.
- Deployment: not deployed. Awaiting review on the task branch.

## 2026-12-03 — Replace the Monster Gate loading clip
- Replace the clip and fallback poster with the supplied n9ed9.mp4 and its first frame. Keep the full 11.04-second sequence and original framing. Encode the existing muted presentation as video-only fast-start H.264, 1.84 MB versus the 4.05 MB source; decoded frame comparison SSIM 0.987.
- Version both media URLs against the clip digest to prevent the previous video or poster from resurfacing on reload. No loading logic, authentication, World 1, or save changes.
- Local production build and full game suite passed. Chromium startup markup checks at 412×915 and 1440×900 confirmed decoding, progress before video completion, the final decoded frame held, and dismissal when loading finishes. No physical-device test.
- Deployment: pending the required exact-PR merge approval.

## 2026-12-03 — Realistic Hunter body, trial on the warrior
- Task: new Hunter visual style from the user's reference (human proportions, layered leather), tried on the warrior class first.
- Change: `src/entities/hunterReal.js` (new) sculpts the torso, arms and legs with longer limbs, a narrower tapered torso and a smaller head; `buildHumanoid({ style: 'real' })` uses it on the same joints and sockets and returns `hipY`, `thigh`, `shin`. Existing armour is painted on the old layout and carried onto the new body (stretched along limbs, squeezed on the chest) as a stopgap. `Player.setArmor` picks the style when the class is warrior; leg depth and hip height in `player.js` now read from the model.
- Also fixed: `Spring.step` (src/engine/motion.js) used steps long enough to diverge on slow frames (knee angle ran to -6e11 at ~5 fps in the headless check, with the old body too); steps are now 4x shorter.
- Verification: `npx vite build` ok; `npm test` 937 pass / 0 fail; standalone renders (front, back, pose, with recruit and Volcanum armour); in-game as a warrior: idle, run, attack, no page errors, ankle 0.12 above ground as designed.
- Not done / known gaps: other players, the HUD portrait, camp line-up and character select still draw the block figure; armour and weapons are not redesigned for the new body; two-handed grips and skill poses not reviewed one by one. Persistence and server smoke not run (untouched).
- Commit: see git log. Deployment: not published.

## 2026-12-03 — Realistic Hunter body for all four classes
- Task: extend the realistic body from the warrior to the paladin, ranger and mage.
- Change: `hunterReal.js` takes a `kit` (class id) and dresses the shared body per class: paladin (tabard with gold cross, mail collar and sleeves, steel pauldrons, vambraces, greaves and knee cops), ranger (green cowl, single quiver strap, laced bracers, one shoulder pad, thigh knife), mage (longer split robe with gold trim, sash, glowing pendant, bell sleeves, cloth mantle, soft boots). `Player.setArmor` now always uses the realistic body with the class kit (no class: warrior kit).
- Verification: `npx vite build` ok; `npm test` 937 pass / 0 fail; standalone front/back renders of each kit; in-game as a mage: stands at the designed hip height, no page errors.
- Not done: other players, HUD portrait, camp line-up and character select still use the block figure; armour and weapons not redesigned; paladin/ranger not walked in-game individually (same code path).
- Commit: see git log. Deployment: not published.

## 2026-12-03 — Character select / creation screen overhaul
- Task: big improvement to the character select and creation screen (environment detail, attractive UI).
- Environment (`src/world/camp.js`): camp now at dusk (hour 19.55, stars); lineup and creation preview use the realistic hunter body with each class kit; new `buildScenery`: flagstone fire ring and paved way widening to a court at the gate, four animated braziers (lights), four war banners that sway, six glowing rune stones, camp gear (anvil, chest, cauldron, hay, well, rack, scarecrow, fence, sign), glowing mushrooms and crystals, giant trees, ground mist and rising embers, key/rim lights. Phone counts reduced.
- UI (`src/ui/charselect.css`, new, loaded after skin.css; `index.html` adds `#cs-sub`; `charselect.js` sets row class colour and the level/class/rank line): glass panels with gold corner accents, class-coloured roster cards with selected glow, round emblems, gold Create button, glowing red "Choose world" call to action, larger title with ornament, selected-hunter banner, pill chips, round swatches, restyled creation panes for wide and phone layouts.
- Test updated: `tests/visual-world.test.js` camp hour assertion 16.7 -> 19.55 (intentional design change).
- Verification: `npx vite build` ok; `npm test` 937 pass / 0 fail; `node server/scripts/smoke.mjs` ok; browser screenshots at 1366x768 and 844x390 of select, create (class) and look tabs reviewed. Persistence not affected, not run.
- Not checked: world-picker and delete-confirm dialogs were restyled by the shared rules but not screenshotted; portrait phone layout not screenshotted.
- Commit: see git log. Deployment: not published (awaiting "publish").

## 2026-12-03 — Published realistic hunter bodies + character screen
- PR #420 merged to main (merge commit bbc57e0b). Render deploy dep-dc8p4529lscs738u0n90 triggered for the merge commit.
- Pre-merge verification on the same head: vite build ok, npm test 937/0, smoke ok.

## 2026-12-03 — Intro video start, game-wide glass UI, legendary attacks and casts
- Intro video: the world build held the main thread, so the clip sat on its poster. `mountLoading` now exposes `waitForStart()` (resolves on `playing`/first `timeupdate`, error, reduced motion, or a 2.5 s cap) and `startGame` awaits it before `new Game()`.
- UI: new `src/ui/glass.css` (after skin.css) swaps the skin's 9-slice images and panel fill for dark glass, thin gold lines and gold corner accents, so every menu, button, tab, slot and HUD plaque matches the character screen with border widths and breakpoints untouched. Bag Find/Clear buttons given the `btn` class.
- Combat: `attackCombos.js` gains `hop` channel plus per-style FLAIR (leaping finishers for sword, greatsword, hammer, axe, spear, scythe, dual, claws, staff, wand; full-turn whirls for greatsword opener, spear sweep, dual and wand finishers); `player.js` lifts the body by the hop. `skillfx.js`: `legendSwing` (class-coloured afterimage crescents, edge sparks, finisher force wave, light pillar, leap landing shock + shake) on every melee swing and `legendCast` (class-coloured power circle, rune pillars, rising motes, extra pillar + shake for long-cooldown skills) under every skill.
- Verification: `npx vite build` ok; `npm test` 937/0; `node server/scripts/smoke.mjs` ok; `tests/mg-boot.test.js` 15/0. Browser: in-game HUD + bag, gear, stats, spellbook, catalog, quest, settings, friends at 1366x768; HUD, bag, gear, stats, quest, settings at 1024x768 and 844x390; character select/create at 1024x768 and 844x390; no page errors. Every skill cast once per class with no exceptions; sword finisher leap confirmed (hop peak 0.5) and posed frames reviewed.
- Not checked: portrait phone (capture did not complete); intro-video timing on a real device/network; leaps/whirls only viewed for the sword, other weapons verified by data/tests only; other players (remote.js) do not show the hop; smooth-motion look of effects (headless renderer too slow to judge).
- Commit: see git log. Deployment: not published.

## 2026-12-03 — Published intro video fix, glass UI, legendary combat
- PR #421 merged to main (merge commit 7021f057). Render deploy dep-dc8vfcd9el5s739dm470 triggered; completion not checked.
- Pre-merge verification on the same head: vite build ok, npm test 937/0, smoke ok.

## 2026-12-04 — Shields only with one-handed weapons or an empty hand
- Rule (`blocksShield` in `weaponCombat.js`): two-handed families (heavy, spear, scythe, bow, crossbow, staff) and dual wield rule out a shield; items declared `swordshield` are one-handed whatever their name (some pickaxes are).
- Enforcement: `Progress.toggleWear` refuses a shield while a two-hander is worn and puts the shield away when one is equipped; `grantFound`/`craft` do not auto-equip against the rule; `enforceShieldRule()` normalises old saves in `applyGear`. `Game.selectSlot` stows the shield when any two-handed item is taken in hand (starter axe, hammer, bow included); `Game.wearPiece` refuses a shield with a toast; the Character screen marks shields "Needs free hand". No schema change.
- Tests: new `tests/shield-two-hand.test.js` (4). Verification: `npx vite build` ok; `npm test` 941/0; `node server/scripts/smoke.mjs` ok; browser: shield on with blade, stowed on taking the axe, refused with the axe, back on with the blade, no page errors.
- Not checked: remote players, other-hand art for wands/tomes with shield, persistence suite (no persistence change). Deployment: not published.

## 2026-12-04 — Published shield rule
- PR #422 merged to main (merge commit 21f733e6; main's title-logo/skin.css changes were merged in first). Render deploy dep-dc90jb40916s738ls3bg triggered; completion not checked.
- Re-verified after the main merge: vite build ok, npm test 941/0. Smoke not re-run after the merge.

## 2026-12-04 — Account saves stuck "awaiting database sync"; Oakhollow class trainers
- Save diagnosis (Supabase logs, last 24 h): account saves are succeeding (save_account_hunt 675×200, hunter function ~5.3k×200). One browser looped every ~4 s for ~360 tries: hunter 401 → refresh token 400 `refresh_token_not_found` / auth `session_not_found`. Root cause: a sign-in on another device revokes the older browser's tokens (`logout?scope=others`), so the old browser gets 401 instead of the 409 `taken` reply; `refreshSession` threw a generic `rejected`, which the save queue and device check treated as a network blip and retried forever while the status read "Saved on this device — awaiting database sync".
- Fix (client only, no schema/server change): `refreshSession` marks a definitive 400/401/403 refusal (or a missing refresh token) `expired`; `flushCloud` stops retrying an expired job (the snapshot stays in the durable outbox and the roster stays on the device); `Game.onPushed`, `watchDevice` and `applyWallet` call new `dropExpiredAccount()`, which checkpoints the hunt locally and returns to sign-in with `SESSION_EXPIRED`. After signing back in, the normal sync merges and pushes the local hunt. 5xx from the auth server still retries. New `tests/save-session-expired.test.js` (2).
- Oakhollow trainers: Garrick Stonebrow (warrior), Wren Halloway (ranger), Edda Quillsworth (mage), Sister Maren Dawnhollow (paladin) added to `NPC_DEFS` with `otr_*` spots in `world.js`; same trainer panel as Gilantre/Falenstine. New `src/data/oakTrainerQuests.js`: 3 quests per class (starter quest from Mira's pointer → meet the trainer and fight; second lesson via Bram / Old Tobin / Lira / the Monster Gate; letter to the Gilantre trainer). The Gilantre openers now require the Oakhollow letter and level 3, so each line runs Oakhollow → Gilantre → Falenstine. Text updated where it named only Gilantre and Falenstine; Mira gains a line naming the four trainers. `tests/class-quests.test.js` updated for the new opening and order.
- Verification: `npx vite build` ok; `npm test` 943/0; `npm run test:persistence` 41/41; `node server/scripts/smoke.mjs` ok. Browser: the four trainers stand in Oakhollow, Garrick's trainer panel opens, a warrior gets "Garrick's Yard" active with Garrick marked and scripted, `warrior-oath` locked until the letter, mage line hidden; no page errors.
- Not checked: the revoked-session flow against live Supabase in a real browser (simulated in tests only); playing the new quests through by hand in the browser (walked end to end by the journal test); World 1 multiplayer view of the new NPCs. Existing hunters will also see the new Oakhollow quests in their journal alongside any Gilantre quest already started.
- Deployment: not published.

## 2026-12-04 — Login logo: transparent cutout and glow
- Problem: the login logo (`title-logo.jpg`, art on solid black) showed as a hard black box on the panel; the `screen` blend also washed out its dark stone.
- Fix: new `src/ui/title-logo.webp` (1200x800, real alpha) cut from the JPG by `tools/cut-title-logo.py`: bright parts grown, enclosed holes filled and shrunk back, so the gate interior and plaque stay solid and only the outside goes transparent; edge pixels un-premultiplied from black to avoid a dark fringe. `skin.css`: logo uses the WebP with no blend mode, a three-layer red drop-shadow glow that follows its outline with a slow 4.2 s pulse (off under reduced motion), and the black patch behind it replaced by a faint ember radial. The JPG stays as the source.
- Verification: `npx vite build` ok (webp 171 kB); `npm test` 943/0; browser screenshots of the login screen at 1366x768 and 390x844: no box, glow visible. Smoke not run (CSS/asset only).
- Deployment: not published.

## 2026-12-04 — Published save session expiry, Oakhollow trainers, login logo
- PR #423 merged to main (merge commit 41e4c40a). Render deploy dep-dc915km7bikc73a43ltg triggered (build in progress when logged; completion not checked).
- Re-verified after merging main: vite build ok, npm test 943/0, test:persistence 41/41, smoke ok.

## 2026-12-04 — All NPCs on the realistic body
- Finding: only hunters (player, camp lineup) used the realistic body (`style: 'real'`); every NPC still built the old block figure. All NPCs are built in one place (`NPC` in `ambient.js`: Oakhollow, Gilantre, Falenstine, Exchange, elves, tribes, farms, captains; 135 in the overworld).
- Change: `NPC` now builds with `style: 'real'`; class trainers wear their class kit (`kit: def.trainerClass`), everyone else a new plain-clothes `folk` kit in `hunterReal.js` (plain tunic, cloth cord or belt per look, optional vest and apron, full sleeve with cuff or leather bracer, plain boots, low collar, no pauldrons or straps). Hats, hoods, hair and faces are unchanged (shared head).
- Verification: `npx vite build` ok; `npm test` 943/0; `node server/scripts/smoke.mjs` ok. Browser: 12 NPCs rendered close up (Mira, Bram, Lira, Old Tobin, the child, Dalla, the four Oakhollow trainers, a Gilantre guard, Sela), no page errors.
- Not checked: every one of the 135 NPCs individually; Falenstine, Exchange, elf and tribe folk viewed (same builder); NPC walk animation in motion; frame rate in crowded Falenstine. Other players in World 1 (`remote.js`) still use the old body: not an NPC, left for a separate change.
- Deployment: not published.

## 2026-12-04 — Weapons and armour at double voxel resolution with a detail pass
- Change: new `src/entities/gearDetail.js`. Weapons, shields, spell books, necklaces, rings (`meshGear` in `humanoid.js`) and worn armour (`meshPart` when hd) are now refined to double resolution with rounded outer edges, then get a detail pass: edge highlights, darkened creases, panel-line seams between different materials, brushed streaks, sheen and nicks on metal, grain on wood and leather. Glowing voxels are left alone. On the body the pass touches only voxels the armour painted (new `GEAR_BIT` flag, cleared before meshing), so skin and hair are unchanged.
- Covered: every themed held weapon, themed shields, books, necklaces, catalog previews (weapon, shield, book, necklace, ring, armour piece), the demon knight shield and the Yeti King axe.
- Limit: models over 20,000 solid voxels stay at base resolution (`GEAR_HD_LIMIT`); only the Volcanum Wing (26,430) exceeds it, it would be about 273k triangles doubled.
- Cost measured in a browser: about 50 ms per weapon build, 148–236 ms to rebuild a full armour set (iron, Darksycle, Volcanum); weapon triangle count about 4x.
- Verification: `npx vite build` ok; `npm test` 943/0 on four runs, 942/1 on the first (see failures.md, not reproduced); `node server/scripts/smoke.mjs` ok. Browser: before/after sheets of weapons, shields and books, and the hunter wearing three armour sets, no page errors.
- Not checked: every weapon and armour set individually; frame rate with many armoured players on screen; low-end phones; attack animations with the new meshes in motion. `npm run test:persistence` not run (no save data touched).
- Not done: "more customization" (needs a decision from the user; dye colours would add a saved field).
- Deployment: not published.

## 2026-12-04 — Gear wears its monster; other players and NPC footing
- Request (user): each weapon and armour piece should reflect the monster it was made from (not player-picked options); upgrade other World 1 players to the new body.
- Audit: rendered all 26 monster armour sets and about 95 monster weapons. Weapons were already sculpted per monster. Gaps: the five big monster families (Budgefang, Darksycle, Volcanum, Grandiose, Snow Yeti) shared one round shield and one book in five colours, and their armour differed mostly by colour and pattern, not silhouette.
- Change: new `src/entities/monsterTrophies.js`. Every armour piece of those families (plate, leather and cloth) now carries sculpted parts of its monster, attached to the joint it sits on: Budgefang swept horns, ear frills, dorsal spines, folded wings, knee claws; Darksycle blade horns, blue crystal back fins, scythe blades on shoulders and forearms; Volcanum ember-cored obsidian horns, back spikes with a magma core, glowing shard pauldrons; Grandiose sail fins on helm, back, arms, calves and heels with nacre spines; Yeti tusks, ice crown, fur mantle and cuffs, icicles, ice claws. Each family also has its own shield (dragonhide heater with an eye boss, scythe crescent, jagged lava-cracked obsidian, ribbed tide shell with a fin sail, fur-topped ice slab with crossed tusks) and its own book cover.
- Back trophies hide while a shield or a back-sheathed weapon is carried, so nothing pokes through.
- Other players (`remote.js`) now use the realistic body in their class kit, at the lighter resolution. The class comes from the server's roster (`rosterAppearance`) as `look.cls`; it is display only and stripped before the session state is saved (`savedLook`), so no saved data changes.
- Bug fixed (mine, from the NPC upgrade): NPCs and remote players set hip height for the old body (`24 * S`); now `m.hipY`. Measured after the fix: NPC, remote and player feet all within 1 cm of the ground.
- Cost (hd hunter, full set): iron 131k triangles; monster sets with trophies 157k–208k (Yeti highest, fur). Trophies are meshed without the 2x refine to hold this down. Build time per full set 140–350 ms.
- Verification: `npx vite build` ok; `npm test` 948/0 (5 new in `tests/monster-trophies.test.js`); `node server/scripts/smoke.mjs` ok; `npm run test:persistence` result on the line below. Browser: front/back sheets of all 15 family sets, shields held and on the back, flat shields and books, five test remote players in Oakhollow (one per class kit plus a plain one), no page errors.
- Not checked: trophies during attack, roll and block animations (clipping in motion); the catalog's single-piece previews on the old body; frame rate with many trophy-wearing players on screen or on phones; a real two-client World 1 session showing the class kit arriving from the server; tiger, raptor, rex, pirate and knight gear got no new ornaments (already bespoke).
- Deployment: not published. Needs the Render server deploy as well as the client when published (server sends the class).
- test:persistence: # pass 41 # fail 0 

## 2026-12-04 — Published monster gear, gear detail, remote players
- PR #424 merged to main (merge commit 4f3aa445). Render deploy dep-dc9283uc6qcc73atqneg triggered; status build_in_progress when logged, completion not checked.
- Re-verified after merging main: vite build ok, npm test 948/0, smoke ok (persistence 41/41 earlier, no persistence files changed since).

## 2026-12-04 — Varkarn the Unbreakable: Ironhide Hollow den, Tusk Beetles, Ironhide gear, quest

**Task:** new boss "Varkarn the Unbreakable" with its monster gate near the Oasis, an instance den guarded by Tusk Beetles, a weapon set and armour set, and a quest.

**Change:**
- Den "The Ironhide Hollow" (`src/data/varkarnDen.js`, `src/world/varkarnDen.js`): sandstone burrow, three egg hollows, 14 Tusk Beetle posts, roofless vault with shed plates and the vein heart. Rune gate on open sand west of the Oasis (-76, 432). Registered in world, portals (`varkarn-in/out`), HUD map labels, journal spot `ironhidehollow`.
- Monsters (`varkarnModel.js`, `varkarnAI.js`, `tuskbeetleAI.js`, `hollowAI.js`): Varkarn (level 340, hp 4800; gore, trunk, charge, quake; enrages below half; plates regrow after 8 s unhurt) and Tusk Beetle (level 160, hp 560).
- World 1 server: stats, spawns, `tickVarkarn` on a shared `tickAreaBoss` (Giant Budge now uses the same brain), regrowth, forward lunge on charge/gore, HEAVY set.
- Gear: 11 Ironhide weapons, plate/leather/cloth sets, shield, grimoire, trophies, 7 materials and drops. Crafted only, no DB migration.
- Quest `ironhide` "The Unbreakable" (Mira, after `budgenest`, hunter level 70).

**Verification (run this session):**
- `npx vite build`: passed.
- `npm test`: 959/959 passed.
- `node server/scripts/smoke.mjs`: "smoke ok".
- Browser (solo, software renderer): entered the den through `enterCave`; 14 Tusk Beetles and Varkarn spawned; beetle tusk telegraph seen; Varkarn states chase, chargewind, charge, recover, quakewind, quake observed; no page errors. Outer gate, den, armour sets and weapons checked in screenshots.
- `npm run test:persistence`: not run (no persistence or schema change).

**Not verified:** walking through the outer gate by hand, the full quest played start to finish, crafting/equipping in the UI, a World 1 two-client fight, gore and trunk attacks seen live (covered by tests and a node sim only).

**Commit / deploy:** committed and pushed on `ccr-81a4e261-p4hmfr`; not merged, not deployed (awaiting "publish").

## 2026-12-04 — Eight monster models rebuilt from reference art

**Task:** visual upgrade of Tyrant Rex, Bengal Tiger, Battle Raptor, Orc Scout, Cursed (skeleton) Pirate, Pirate, Holy Knight, Demon Knight (and the Keep Warden, which shares the Demon Knight model) to the user's reference pictures, on the existing rigs.

**Change:** `trexModel.js`, `raptorModel.js` (+ `leanKit.js`), `tigerModel.js` (+ additive greedy option in `beastKit.js`), `orc.js`, `pirates.js`, `piratePaint.js` (+ `greedyMesh.js`), `knights.js`, `knightKit.js` (AtlasBaker), `knightWeapons.js`. AI files untouched; part ids, pivots and exports kept.

**Resolution and triangles per instance (before -> after):**
- Tyrant Rex 2x: 56,568 -> 158,074
- Battle Raptor 1.5x: 61,356 -> 108,856
- Bengal Tiger head 2x, body 1.5x: 63,496 -> about 78k (measured 77.9k by the builder at this setting)
- Orc Scout 1.35x: 67,384 -> 38,956
- Pirate 1.4-1.8x: 25,824 -> 37,248; Cursed Pirate: 25,876 -> 45,836
- Holy Knight 2x: 119,788 -> 34,328; Demon Knight / Keep Warden 2x: 274,972 -> 59,948
Not every model is a literal 2x: full doubling of the tiger, raptor, orc and pirates was held back for triangle cost.

**Verification (run this session after all four builds landed):**
- `npx vite build`: passed. `npm test`: 959/959. `node server/scripts/smoke.mjs`: "smoke ok".
- Browser (solo): all eight spawned beside the hunter; states seen — trex roar/chase/bitewind, tiger stalk/windup/leap, pirate windL/dash/recover, holyknight wind/strike, demonknight wind/dash/recover; raptor, orcscout and cursedpirate only reached chase in this run. No page errors.
- `npm run test:persistence`: not run (no persistence change).

**Not verified:** death animations, raptor/orc/skeleton-pirate attacks in the combined run (builders report windups in their own runs), frame rate on real or mobile hardware, the tiger re-rendered at its final 1.5x body setting.

**Follow-up:** three similar greedy meshers now exist (`leanKit.js`, `greedyMesh.js`, `beastKit.js` greedy option, plus the knights' AtlasBaker); worth consolidating.

**Commit / deploy:** committed and pushed on `ccr-81a4e261-p4hmfr`; not merged, not deployed.

## 2026-12-04 — Two-handed monster hammers resculpted; Holy Knight drops its hammer

**Task:** replace every monster two-handed hammer design with one built from its own monster; Holy Knight drops its two-handed hammer at 0.5%.

**Change:** the shared block-head template (`heavyMonsterHammer`) is removed. 16 bespoke models in `src/entities/twoHammersBoss.js` (Budge, Darksycle, Yeti, Volcanum, Grandiose, Varkarn), `twoHammersBeast.js` (Rex, Tiger, Raptor, Sandworm, Scorpion) and `twoHammersFoe.js` (Pirate, Cursed Pirate, Orc, Demon Knight, Keep Warden); `holyhammer_twohand` now uses the Holy Knight's own hammer model and is renamed "Dawnspire Judgment". `GEAR_DROPS.holyknight` gains `{ holyhammer_twohand, 0.005 }`. New migration file `20261204120000_world_reward_holy_twohand_hammer.sql` adds the id to the World 1 gear allowlist — NOT applied; needs user approval.

**Verification:** `npx vite build` passed; `npm test` 959/959; `node server/scripts/smoke.mjs` "smoke ok". All 17 rendered on contact sheets; six (rex, tiger, scorpion, holy, budge, cursed) rendered held by the hunter in idle pose.

**Not verified:** swing animations and back-sheath placement; the other eleven in hand; the drop rolled live; World 1 grant (migration unapplied). Boss and foe builders were cut off by a usage limit before reporting, so their triangle counts were not measured (beast set: 49k-76k each). Metal (smithed) two-handed hammers were left as they are.

**Commit / deploy:** committed and pushed on `ccr-81a4e261-p4hmfr`; not merged, not deployed.

### 2026-12-04 — Noreldin land-tile environment audit
- Audited land seams, road and river continuity, collision-sensitive prop placement, and frozen biome transitions.
- Changed Arctic and Frostshore snow masks to continuous noise-warped coverage so thaw lines wander naturally instead of following square tile boundaries.
- Fixed Arctic dressing to use both coordinates for snow coverage and kept trees, boulders and ice structures two cells clear of roads.
- Verification: npm ci; 35/35 focused terrain tests passed; npm run build passed.
- Publishing: GitHub Pages run 811 completed successfully for commit 697d6604bb618b69c369fb0155599c1b2fbe1352.

## 2026-12-04 — Published Varkarn, eight monster rebuilds, two-handed hammers
- PR #429 merged to main (merge commit 88471cff). Render deploy dep-dc98sprm8hqs738l9t20 triggered; status build_in_progress when logged, completion not checked.
- Re-verified after merging main: vite build ok, npm test 972/0, smoke ok.
- Migration 20261204120000_world_reward_holy_twohand_hammer.sql is in the repo but NOT applied to Supabase (awaiting user approval); until then the Holy Knight hammer drop cannot be granted in World 1.
- Migration world_reward_holy_twohand_hammer applied to Supabase project Monster Gate on user approval; apply_migration returned success. Not re-queried afterwards.

## 2026-12-04 — Rare drops proc on hit, themed to their monster

**Task:** rare drop items get a chance-on-hit proc with a visual tied to the monster that dropped them.

**Change:** `src/data/rareProcs.js` (procs per monster, chances: 12% for the weapon in hand, 3% per worn piece, capped 30% per monster), `src/systems/rareProcs.js` (effects and visuals), one hook in `strikeMonster` in `src/main.js`, proc line appended to each rare drop's catalog description, `tests/rare-procs.test.js`. Procs: Demon Knight Hellfire, Holy Knight Judgment, Keep Warden Ashen Balance, Yeti King Avalanche, Volcanum Eruption, Grandiose Maelstrom. Client-side only; the bonus hit goes to World 1 as an ordinary spell hit inside the existing damage bounds. No server or DB change.

**Verification:** `npx vite build` passed; `npm test` 975/975; smoke ok. Browser (solo): each of the six procs fired on a boar — bonus damage landed (48-67 on a 100 hit), burn/slow applied as designed, Avalanche/Eruption/Maelstrom damaged a second boar nearby, no page errors; with the Frostking's Greataxe equipped a forced roll fired Avalanche and a failed roll fired nothing. Found and fixed: the bonus hit's flinch overwrote Judgment's stun (order swapped; not re-run in the browser after the fix, tests and build re-run).

**Not verified:** procs in a World 1 session, the look of each effect at normal camera framing (screenshots caught them at the screen edge), balance of the chances.

**Commit / deploy:** committed and pushed on `ccr-81a4e261-p4hmfr`; not merged, not deployed.

## 2026-12-04 — Item hover cards; bag detail card removed

**Task:** weapon and gear descriptions shown as a hover card in the style of the user's reference; remove the side description card from the inventory.

**Change:** new `src/ui/itemTip.js` (name in quality colour, type/hands, damage, speed, DPS, reach, defense, green "Chance on hit", set bonus, requirements in red when unmet, yellow lore, drop source and chance, sell price). `src/ui/bag.js`: side detail card removed, grid takes the full width, hover shows the card, click opens the item's actions (all of them, headed by the same card for touch), click assigns directly when a hotbar slot is waiting. `src/ui/gear.js`: equipped slots and gear list use the same card. `tests/mg-item-hotbar.test.js` updated for the removed card.

**Verification:** `npx vite build` passed; `npm test` 975/975; smoke ok. Browser: hovered three gear pieces in the bag (card rendered, rare name in orange, proc line green, drop chance shown); clicked one (menu showed card with Equip and Drop); no detail card in the DOM; no page errors.

**Not verified:** the gear panel's hover card, touch layout on a phone, hotbar-assign click, multi-action items (fish Eat/Cook, bones, logs) through the new menu.

**Commit / deploy:** committed and pushed on `ccr-81a4e261-p4hmfr`; not merged, not deployed.

## 2026-12-04 — Item cards on inspect, storage and right-click menus

**Task:** use the item-card style when inspecting another hunter and when right-clicking an item.

**Change:** `src/ui/inspect.js` (slots hover the card; a clicked slot shows the same card in the side column), `src/ui/itemMenu.js` (`openItemMenu` takes an optional card that heads the menu), `src/ui/storage.js` (cells hover the card; the right-click menu is headed by it), `specTip` in `src/ui/itemTip.js` for parts and goods.

**Verification:** `npx vite build` passed; `npm test` 975/975. Browser: inspect window opened with sample gear, clicked slot showed the card (name, slot, defense, chance on hit, set, lore, drop chance); no page errors.

**Not verified:** the storage box hover and right-click menu in the browser — the harness could not keep the storage window open away from a storage box (two attempts; cell not clickable, window closed). Inspect hover screenshot not reviewed, only the clicked state.

**Commit / deploy:** committed and pushed on `ccr-81a4e261-p4hmfr`; not merged, not deployed.

## 2026-12-04 — Published rare-drop procs and item hover cards
- PR #430 merged to main (merge commit bdbee7b7). Render deploy dep-dc99le8jo6nc73buu980 triggered; status build_in_progress when logged, completion not checked.
- Re-verified after merging main: vite build ok, npm test 975/0, smoke ok. No migration in this publish.

## 2026-12-04 — Other players shown in stale gear, skill casts not shown

**Task:** user does not see the other player's actual gear, attacks or skill animations in World 1.

**Finding:** the World 1 server took every hunter's look (armor, held weapon, class) and their learned-skill list only from the saved account roster (`hunter_accounts.progress.roster`), re-read every 5 s. In the live database one account's roster was last saved at 05:50 UTC while its character row was being written at 11:02 UTC, so the server was showing gear and skills over five hours old. A held weapon that is stale also gives the wrong attack style on the remote body, and `relaySkillCast` dropped any skill missing from the stale list. Why that account's roster save stopped was not investigated (account-save code; persistence).

**Change:** the hunter's live `gear_report` (already sent on every change and checked against the catalog) now dresses them for everyone at once: `visualOf` in `server/protocol.js` prefers `liveVisual` over the roster; `gearAppearance` in `server/content.js`; `gearReport` in `server/world.js` stores it and marks the hunter dirty. The report now carries the class id. The cosmetic skill relay shows any skill of the hunter's own class even when the roster's skill list is behind. New test in `server/tests/hunter-actions.test.js`.

**Verification:** `npx vite build` passed; `npm test` 976/976; smoke ok. The new server test connects two clients: a gear report changes the held weapon, armor look and class in the other client's delta, and a class skill cast is relayed while another class's is not.

**Not verified:** two real browsers side by side on World 1 (the user's actual symptom, including basic attack swings); the fix needs the Render server deploy to take effect. The stale account save itself is not fixed.

**Commit / deploy:** committed and pushed on `ccr-81a4e261-p4hmfr`; not merged, not deployed.

## 2026-12-04 — All 17 two-handed swords resculpted

**Task:** "improve on all of the two-handed sword visuals details they should look amazing" — every catalog weapon of type `twosword`: the nine smithed greatswords (copper to dragonite) and the eight monster blades (Fangreaver, Gloomreaver, Glacierfall, Volcanum's, Leviathan, Unbreakable, Tyrant's Jaw, Captain's Greatcutlass).

**Change:** models and their swing visuals only. No stats, ids, recipes, drops, server or database change.
- New `src/entities/greatswordKit.js`: shared sculpting kit. One hilt layout so both fists close on the grip of every sword; outlines as cell maps; blade thickness and paint driven by distance to the edge; turned pommels, grip wraps, inlays, gems, forged-steel paint.
- New `src/entities/greatswordsMetal.js`: one sculpt per metal tier, each with its own outline and furniture. Before, all nine were the same 3,410-voxel model recoloured.
- The eight monster blades rebuilt in their set files (`weaponsBudge.js`, `weaponsDusk.js`, `weaponsFrost.js`, `weaponsVolc.js`, `weaponsGrand.js`, `weaponsVark.js`, `weaponsRex.js`, `weaponsJungle.js`), each from its monster's own features.
- `weaponModels.js`: the registry uses the new metal builder; the iron override and four generic greatsword entries that the set files already overrode are removed.
- `player.js` `TRAIL_SPEC`: trail ends moved to the new guards and points; the nine smithed greatswords get their own trail (they used the short default blade trail). `skillfx.js` `SWING`: slash colours for the 14 greatswords that fell back to the default pale gold.
- New `tests/greatswords.test.js` (5 tests): catalog coverage, weapon scale and 17 distinct silhouettes, length / pommel depth / detailed-mesh voxel limit, nothing but the grip inside either fist, and for each sword a trail that ends at the blade's point plus a slash colour.
- Hotbar, gear panel and catalog pictures are 3D thumbnails of the model, so they follow. The 16x16 pixel icons in `src/ui/icons.js` are not drawn for weapons and were left alone.

**Model cost (measured on the final tree):** 38,400–75,650 triangles each, average 53k (before: 31,692–77,902, average 44k); 4.7k–11.4k voxels against the 20k detailed-mesh limit; one-off sculpt time 6–38 ms per sword, cached per kind.

**Verification:**
- `npm run build`: passed (exit 0).
- `npm test`: 981/981 (976 before, 5 new).
- `node server/scripts/smoke.mjs`: "smoke ok: two clients on :32781, move + chat in sync, /healthz ok".
- `npm run test:persistence`: not run, persistence is not touched.
- Browser play-through (headless Chromium with software rendering against the dev server on the working tree, guest warrior), run three times with the Copper Greatsword, Glacierfall and the Captain's Greatcutlass: sword granted with `grantFound` and equipped with `wearPiece` (in hand and on the back); W moved the hunter; the roll started; `doAttack` gave a two-handed swing with the trail drawn that damaged a Gate Slime (27 -> 15 hp, killed outright, 27 -> 4 hp); a fatal hit brought up the faint card (count 10, "Oakhollow") and then the respawn at (72, 73) at full health with the sword still in hand; Mira's dialogue advanced the first quest to step 1 with 2 journal pages. No page errors, no console errors.
- Renders: all 17 on before/after contact sheets (broadside and three-quarter); all 17 in the hunter's hands (front and side) and sheathed on the back in the running game; hotbar, gear and catalog thumbnails at 64 / 96 / 192 px; swing frames with the trail for six (Gloomreaver, iron, Volcanum's, Greatcutlass, Glacierfall, dragonite). The final tree re-rendered pixel-identical to the sheets those checks were made against.

**Not verified:** frame rate on a real GPU or a phone with the heavier models; a World 1 session and the swords on other players' bodies (same model builder, not looked at); swing frames for the other eleven; the other fourteen swords in the play-through (thirteen need Strength a level-1 guest does not have, Fangreaver was simply not run; all fourteen were posed in hand by setting the held model directly).

**Failures:** four entries added to `failures.md` (first-pass renders reworked, a mistimed swing capture, one over-strict new test assertion, the faint wait in the play-through harness). All resolved.

**Reflection (latest 15 failure entries reviewed):** five of them are one-off browser harnesses failing on their own assumptions, not on the game (Tide Ledger DevTools timeout, Varkarn den page reload, storage right-click window, and this task's swing capture and faint wait). The repository's own gameplay smoke, `tools/combat-browser-smoke.mjs`, cannot be used as it stands: it needs a puppeteer install the container does not have, and it waits 10 s for a respawn that now takes at least 11.6 s (1.6 s fall + 10 s countdown; 27 s at the 2 fps of software rendering). Reading only; the tool was not run.
- **Proposal (needs human approval; nothing applied):** make that tool the maintained browser smoke. (1) Use the pre-installed Playwright when `PUPPETEER_MODULE` is unset. (2) Wait for the faint card, then for the respawn, with limits scaled to a measured frame time. (3) Add `npm run test:browser` and list it under AGENTS.md "Verification commands" as the check for movement, attack, evade, quest progress and village.
- **Evidence:** this session's Playwright port of it passed three times in about two minutes each once the faint wait was corrected.
- **Verification plan:** run the updated tool in this container (headless, software rendering) and on a developer machine; require "BROWSER SMOKE PASS" on an unchanged tree before relying on it.

**Commit / deploy:** committed and pushed on `ccr-80cef709-3xdis5`; no pull request, not merged, not deployed.

## 2026-12-04 — Published live gear and class skill relay
- PR #431 merged to main (merge commit 31b84aed). Render deploy dep-dc99tkmq1p3s73cvavbg triggered; status build_in_progress when logged.
- Re-verified after merging main: vite build ok, npm test 976/0, smoke ok.

## 2026-12-04 — Other hunters' whole attack and skill animations
**Task:** "I'm seeing attack swings now and movement but still not the whole skill animation or attack animation."
**Root cause:** a remote hunter only played a plain arm swing (spear and crossbow excepted) with no weapon effects, and a skill cast drew one generic flare plus a plain projectile for six hard-coded skills. The real per-skill effects and the weapon combo keys were only ever run for the local hunter. The server also dropped a cast relayed sooner than 60% of the listed cooldown, which haste and talents can beat.
**Change:**
- `src/net/remoteFx.js` (new): a looks-only stand-in game per remote hunter. The real skill code (`castSkillVisual` in skillcast.js) and `meleeSwing` run against it; its strikes, afflictions, heals, costs, camera shake, sound and server calls do nothing, monsters are read-only copies, projectiles are forced cosmetic with 0 damage, and pets/clouds live in its own state, ticked and cleared with the hunter.
- `src/entities/remote.js`: melee attacks follow the weapon's own three-step combo keys (arms, elbows, torso, legs, crouch, spin, hop, weapon wrist), fire the slash/shot on the contact frame, and skill casts use every channel of the skill pose.
- `src/main.js` / `skillcast.js`: a remote shot stops on the first monster it meets and shows its blast without reaching `explode()`.
- `server/world.js`: cast relay limit relaxed from max(300ms, 60% of cooldown) to max(250ms, 30%).
**Verification (run):** vite build ok; npm test 979 pass / 0 fail; server tests 120/0; `node server/scripts/smoke.mjs` ok. Browser (dev build, a RemoteHunter driven beside the guest): combos for greatsword, sword, one-hand hammer, bow and two-hand hammer drew slash arcs with no errors; all 68 active skills replayed beside a monster — 67 showed their own effects, `venomburst` fell back to the flare (it needs a poisoned monster); monster HP/statuses, total monster HP and the local hunter's HP and position were identical before and after; no page errors or effect warnings.
**Not verified:** two real clients on the live World 1 server; how each of the keyed combos looks up close on another hunter (checked from the game camera at a distance only).
**Commit / deploy:** committed and pushed on `ccr-81a4e261-p4hmfr`; not merged, not deployed.

## 2026-12-04 — 100-slot storage tabs, working right-click menus, health from Stamina
**Requests:** "make it so players get 100 slots in their storage box"; "when I right click an item and click equip it does nothing ... or drop"; "players gain 10 health for every one level of stamina stat".
**Right-click menu root cause:** the bag menu ignored clicks until the press that opened it was released (so a touch-and-hold could not pick a button). On Windows the context menu event comes after the mouse button is already up, so no release ever came: the first click fell through to the backdrop, which closed the menu. It now waits only when a pointer is actually held down.
**Storage:** each tab now holds 100 slots (10 tabs, 1000 in all, was 40/400). Saves in the old 400-slot layout are remapped so every item stays on its own tab at the same place; 30/120 legacy layouts are kept as before.
**Stamina:** +10 max health per Stamina level above 1 (level 99 = +980); health updates the moment Stamina levels; the Stamina skill text says so. Server hunter health caps raised from 200 to 5000 (protocol hp/max_hp clamp, persistence schema MAX_HP) so high-Stamina hunters are not clipped online.
**Verification (run):** vite build ok; npm test 981/0 (new tests: old 400-slot save remap, Stamina health and level hook); server tests 120/0; persistence tests pass; smoke ok. Browser: Windows-order right-click (button down+up, then contextmenu) on a gear item → Equip equipped it; on 30 copper → Drop 10 left 20; Stamina 1→99 raised max health 20→1000; no page errors. A re-run of the menu check without the fix produced no result lines, so the failure was not reproduced in the harness.
**Commit / deploy:** committed and pushed on `ccr-81a4e261-p4hmfr`; not merged, not deployed.

## 2026-12-04 — Task H: balance bonuses, capes, bag search removal, shield placement
- Balance tool: every armor/weapon/trinket now has editable bonus fields (health, spirit, stamina, melee/ranged/spell power, crit) via GEAR_FIELDS `bonus` specs; overrides rebuild `g.bonus`. Melee power bonus now applied in skillcast; weapon bonuses counted in gearBonus.
- New cape slot: 6 forgeable capes (src/data/capes.js) with voxel models (src/entities/capes.js), worn on the back (humanoid capeG), slot in character menu between Necklace and Chest, synced to World 1 (cleanArmor/gearAppearance/GEAR_SLOTS).
- Bag: removed search box, Find and Clear buttons.
- Shield: on the off arm while a one-handed weapon is drawn, on the back when sheathed or with a two-handed/dual weapon (player + remote). Character/catalog previews show one shield only.
- Verification: `npx vite build` ok; `npm test` 983/983; server tests 120/120; smoke ok; `npm run test:persistence` 41/41; browser checks (shield arm/back states, cape renders, char menu cape slot, bag search count 0, no page errors).
- Deployment: not published. On publish, redeploy the Supabase `admin` edge function (uses _shared/statBounds.js) so new bonus fields survive saves.

## 2026-12-04 — Task I: Varkarn rare drops, realistic ore rocks
- Varkarn the Unbreakable now has two 1% rare drops: `varkarnhammer` (Fortressbreaker of Varkarn, one-handed hammer, dmg 94) and `varkarncape` (Mantle of the Unbreakable, cape, def 5, +16 hp, +20 stamina, +8% melee). Both carry a new "Quake" on-hit proc (stun + area damage). New hammer sculpt (handHammers.js) and a 'chitin' cape style (capes.js).
- Migration `20261204180000_world_reward_varkarn_drops.sql` adds both ids to the World 1 gear allowlist. NOT applied: needs user approval. Until then World 1 cannot grant them (solo can).
- Ore rocks resculpted (gatherModels.js): faceted broken stone, bedded lumps of metal, seams, shards driven out of the top, chips at the foot; depleted stump shows empty sockets and rubble. Five shapes per ore, cached. Ore chunk item model matches.
- Fixed pre-existing bug: metal ore glints were set from a colour list and rendered black.
- Verification: `npx vite build` ok; `npm test` 983/983; server tests 120/120; smoke ok. Browser: cape, hammer and copper/iron rock renders checked, no page errors. Persistence tests not rerun (no persistence code changed; migration only widens an allowlist).
- Deployment: not published.

## 2026-12-04 — Task J: admin pages in the game's look, hunter save editor
- Admin pages (`admin.html`) now load the game's runestone and glass-and-gold skin; admin.css recoloured from navy/blue to the game's purple-black glass, gold frames, gold active tabs and plate buttons.
- New hunter editor (src/admin/editor.js), opened from a hunter's drawer by the guild master: per character it shows gold, worn gear, levels, owned gear, goods, monster parts, storage box and the World 1 record; gold, levels, gear owned, worn gear, goods and parts can be changed and saved.
- New edge ops `hunter_get` / `hunter_edit` (master only) in supabase/functions/admin/index.ts with shared rules in _shared/adminEdit.js: edit is bounded and cleaned, the player's seat is given up first, the account save is written with a fresh stamp and a revision check, and the World 1 record is capped so it cannot hand old numbers or taken gear back. No schema change.
- Limits: a lowered level comes back from the player's device (XP merges as the higher value); characters cannot be renamed; storage box is read only; moderators cannot open saves.
- Verification: `npx vite build` ok; `npm test` 989/989 (one unexplained single failure on the first run, see failures.md; five later runs clean); server tests 120/120; smoke ok; `npm run test:persistence` 41/41. Browser with a mocked admin function: ledger, hunters, balance tabs and the editor on desktop and phone width, edits produced the expected `hunter_edit` request, no page errors. The edge function itself was not run against the live project.
- Deployment: not published. On publish the `admin` edge function must be redeployed (now also needs `_shared/adminEdit.js`).

## 2026-12-04 — Task K: walk-in smithies, forge/anvil split, Oakhollow trainer camps
**Requests:** move Oakhollow's class trainers to their own camps on the outskirts; a bigger smithy a hunter can walk into, roof lifting off inside, with the forge and two anvils in it; forge smelts ore into bars, anvils (click or right click) smith gear, no blacksmith talk needed; same in the other two cities; keep the blacksmith NPCs for quests and talk; wooden smithy floors.
- New walk-in smithy (src/world/smithy.js `placeSmithy`): 8.4 x 6.4 hall, plank floor, open doorway, wall colliders, separate roof that hides while the hunter is inside, one forge and two anvils. Placed in Oakhollow (89.6, 72.4), Gilantre (moved inside the round wall to 444.4, 155.2) and Falenstine (smithy lot, scale 1.6). Old outdoor forges and anvils removed.
- Forge = smelt bars, anvil = smith gear. F at whichever is nearer, left click or right click on the model. Smiths (Bram, Grimbold, Hadrik) stay for quests and talk; only their "open the forge" action is gone. Gilantre's mage trainer moved out of the new hall's footprint.
- Oakhollow trainers each have a camp outside town (src/world/trainerCamps.js): warrior NE by the gate road, mage NW off the forest road, ranger SW toward the lake, paladin SE off the south road. Quest directions updated.
- Verification (run): vite build ok; npm test 995/995 (6 new in tests/smithy-hall.test.js); server tests 120/120; smoke ok. Browser: walked into Bram's smithy (roof hides, returns outside), F and right click open smelting at the forge and smithing at the anvils, walls block and door passes; Gilantre and Falenstine halls and all four camps viewed; no page errors. Persistence tests not rerun (nothing saved changed). Touch controls and World 1 not checked in a browser.
- Deployment: not published.

## 2026-12-04 — Task L: clear ground at every gate
**Request:** "Make sure there are not trees or other terrain or building overlapping or too close to our teleport Gates or monster gates".
- Audit (browser, every overworld gate): trees, palms, tusks, ferns, logs, crates and the new ranger camp stood in or beside 9 of 13 gates (worst: ranger camp torch and barrel 1 unit from the Oakhollow portal; arctic tusks through the yeti gate; palms and big leaves in the grotto gate; a willow in the Oakhollow portal; dead trees at the Ironhide gate).
- New final pass `clearGateGrounds` (src/world/gateClearing.js), run in `finalize()` after every placement pass: each gate keeps a clear disc plus a lane through its opening; any prop reaching in is removed with its collider and woodcutting node. Gate dressing (torches, framing crystals, pier walkways) is registered with `markGateDressing` and kept; props high on a cliff above a cave-mouth gate are kept.
- Ranger trainer camp moved to (44.5, 75), west of town between the forest roads; quest text updated.
- Terrain: no gate has ground rising into it (max +1 at the Volcanum gate's rim; the Darksycle gate is a cave mouth in a cliff by design).
- Verification (run): vite build ok; npm test 1000/1000 (5 new in tests/gate-clearing.test.js); server 120/120; smoke ok; screenshots of all 13 gates after the pass, no page errors.
- Deployment: not published.

## 2026-12-04 — Task M: the continent of Casindora around Falenstine
**Request:** build out all of Casindora's tiles: every terrain type, a mountain with dwarves, high-quality realistic terrain and detail, full connected roads, complete rivers, lakes and ponds, terrain at different levels that can be walked, waterfalls, several mining canyons, lots of room for gameplay. Mid-task: keep the existing major city, improve it and blend it into the new land.

**Data:** `src/data/casindora.js`
- 6 rivers, lava flows, 6 lakes, 5 mining canyons, 14 pads (level ground), 11 roads, place names and map marks.

**Generator:** `src/world/casindoraTerrain.js`
- Each biome has its own relief (dunes, mesas, terraced hills, the Durnhal peak, the Ashen caldera) on a warped coast.
- Lakes, benched canyons with ramps, and pads (cliff-cut for the hold).
- Graded roads (max 0.32 per cell), with bridges wherever they cross a river.
- Rivers run downhill from source to lake or sea, with waterfalls where a run drops far.
- Blends into Falenstine's region within 40 cells.

**Streaming:** `src/world/casindoraStream.js`
- Tiles are built a few rows per frame within 190 units of the hunter, kept to 320 units, then released with their colliders and trees.
- Low-detail far meshes cover the whole continent.
- The HUD shows place names.

**Water:** `src/world/casindoraWater.js` — lakes, sea, flowing river ribbons, waterfalls with foam and mist.

**Dressing:** `src/world/casindoraDress.js` and `casindoraModels.js`
- Biome planting from the shared kits. Trees can be felled.
- Durnhal Hold:
  - Gate terrace at 26: carved gate, two stone kings, pillars, braziers, rune stones.
  - Town at 18: stone houses, the Great Forge, braziers, rune stones.
  - Eight dwarf NPCs with lines, scale 0.74, bearded.
  - The Kingstair switchback joins town and gate.
- Canyons: rails, carts, adits, scaffolds, ore piles and ore veins (gold now and then).
- Bridges, quarry, mining camps, lake and sea landings with docks, Temple of the Vine ruins, Sunwell Oasis, watchtowers with beacons, waymarks and cairns along the roads, reeds and lilies.

**Falenstine:**
- The region stays as it was.
- Its outer edge only drops to the sea where the neighbouring land is sea.
- King's Road and the east road are extended; a new Westway is added; Casindora's roads continue from all of them.

**Verification (run):**
- `npx vite build`: ok.
- `npm test`: 1010/1010 (10 new in tests/casindora.test.js).
- Server tests: 120/120. Smoke: ok.
- Browser screenshots: Durnhal town and gate, Deepdelve mine, forest, jungle, Redgorge, Aldwater gorge, Glasmere Landing, Frostvein camp, Sunwell, and the Falenstine road blend. No page errors.

**Performance (headless software GL, relative):**
- Triangles: Casindora areas 1.0–3.1 M against 4.2 M at the start point.
- Stream update: median 0.1 ms, p95 11.9 ms, one spike of 97 ms while a tile finished building.
- Not measured on a real GPU, phone or tablet.

**Not done / limits:**
- No monsters placed on the new continent yet.
- Dwarves have talk lines only (no quests or shops).
- Felled trees on streamed tiles grow back when the tile reloads.
- The seam where the old Falenstine region meets the streamed land shows as a straight line in tree cover.
- Persistence not touched; `npm run test:persistence` not run.

**Deployment:** not published.

## 2026-12-04 — Task N: Pirate Shore docks, roads and ships
**Request:** "Go over the pirate shore in noreldin and make sure there are no trees on the docks or roads and that the ships are all the way in the water".

**Audit (browser, Pirate Shore and Shellbeach next to it):**
- One palm stood on the long fishing pier.
- The royal galleon's stern lay about 12 units up the beach.
- The brown and black pirate ships' sterns sat in the surf. Their hulls overlapped their piers by about 0.5 units, and the galleon covered the fishing platform's east casting spots.
- No trees stood on any road.

**Fixes:**
- `world.free` now refuses any spot on or overhanging a dock, so later passes (enrich) cannot plant on piers.
- Piers and ship berths are claimed before the beach is planted, and the whole pier length is claimed (before, only a disc at its middle).
- Ships moor at named berths (`SHIP_BERTH`, `berthRect` in src/world/jungle.js):
  - pirate ships 7.2 off their pier, 32 out from its root;
  - the galleon 16.5 off and 42 out (`SHORE_DOCK`).
- The sea bed under each berth is dredged to -2.6, and only where it was already sea. Ship colliders now cover the whole hull.
- Captain Merrow's spot and the voyage landing are unchanged.

**Verification (run):**
- Browser audit after the fix:
  - Trees on docks or roads: 0 on both tiles.
  - Under all three hulls the ground is at most -2.5 against a keel at -1.89, so no cell is above the keel.
  - Screenshots of all three ships. No page errors.
- `npx vite build`: ok.
- `npm test`: 1010/1010 on the second run. The first run had one chance failure in the Grandiose AI test (see failures.md).
- Server tests 120/120. Smoke ok.

**Deployment:** not published.

## 2026-12-04 — Task O: Casindora settlements, NPCs and three underground instances
**Checklist (all done):**
- Cyclops encampments: Frostgaze, Cindereye, Oneye Mesa. Giant one-eyed folk, hide huts, eye totem, spit, bone arch.
- Dwarven outskirt cities: Kragmor, Grimhollow, Ironhearth.
- Elven city Sylvaranth (hall, towers, moonwell, wall), and the elven towns Elandor and Thalindel.
- Orc war camps: Ashfang, Emberjaw, Sandtusk, with orc scouts in solo play. One friendly orc village: Gor'Thrak.
- Fishing village Saltmere (docks, boats, racks) and mining town Copperhold (adit, headframe, rails).
- About 46 named NPCs with lines, spawned one per frame.
- The Durnhal Deeps: a giant cave system entered at the Gate of Durnhal. 10 caverns, an underlake and a magma rift; Tusk Beetles and Lava Budge Dragons.
- The Falenstine Sewers: a drain network entered by a stair on the harbour quay. 10 rooms, a cistern and a sludge channel; slimes and wraiths.
- The Copperhold Deep Mine: 10 galleries with 4 of every ore (36 rocks). They are server nodes with the same ids on World 1.
- All three dens are built lazily on first entry. The server runs their monsters.

**Verification (run):**
- `npx vite build`: ok.
- `npm test`: 1020/1020, including the new `tests/casindora-settlements.test.js` with 10 tests.
- Server tests 120/120. `node server/scripts/smoke.mjs`: ok.
- Browser checks:
  - Screenshots of all six reworked settlements plus Kragmor; NPC scale and positions probed.
  - Walked into and out of all three dens through their outer doors. Correct monsters were stocked and the minimap and lights were present.
  - In the Deep Mine, copper, rune and dragonite rocks were targeted from their standing spots and a copper strike started.
  - No page errors.
- Not run: `npm run test:persistence` (persistence untouched). Online World 1 play in a browser was not run; server-side monsters and nodes are covered by tests.

**Commit:** see git log on `ccr-81a4e261-p4hmfr`. **Deployment:** not published.

## 2026-12-05 — Task P: fishing spots on Casindora, matched to their water
**Done:** 36 spots in `src/data/casindoraFishing.js`, shared by the client (`gatherSite.js`, `buildCasindoraFishing`) and the server (`fishSpots()`, ids `fish_cas_0..35`).
- Lakes (shrimp nets, trout rods): Glasmere ×4, Hollowmere, the Emerald Pool, Sunwell Oasis, and the Westdown and Eastdown ponds near Falenstine, ×2 each.
- Frozen Frostmere: 3 ice holes (pike, sturgeon).
- Rivers (pikeminnow nets, salmon rods): the Aldwater, Vinewater, Coldbrook, Saltwash and Mirewater ×2 each, and 1 salmon rod above Aldwater Falls.
- River mouths: baitfish nets at the Aldwater, Coldbrook and Mirewater mouths.
- Sea (tuna, stingray, tiger shark): 3 off Saltmere's shore and 2 off Falenstine's west harbour quay.
- No sea fish in lakes or rivers. The spots were found from the terrain itself: deep water of the right kind, and a dry, flat, walkable bank above it, away from towns, bridges and waterfalls. The dressing keeps the banks and holes clear.

**Verification (run):**
- `npx vite build`: ok.
- `npm test`: 1026/1026, including the new `tests/casindora-fishing.test.js` (6 tests). They cover habitat and tool per fish, water kind under each spot, a dry walkable bank, server nodes, and `gatherYield` refusing other fish.
- Server tests 120/120. Smoke ok.
- Browser: stood on all 36 banks. Every one is playable and not blocked by colliders, ground matches standY within 0.3, and `findTarget()` picks that exact spot. Screenshots of Glasmere, the Frostmere holes (re-checked after the tree fix), the Westdown pond and the Falenstine harbour. No page errors.
- Not run: `npm run test:persistence` (persistence untouched). Catching a fish online on World 1 was not run in a browser; it is covered by the server tests.

**Commit:** see git log on `ccr-81a4e261-p4hmfr`. **Deployment:** not published.

## 2026-12-05 — Task Q: Smithing levels decide what the forge shows
**Done:**
- Every weapon and piece of armor made at the forge has a Smithing level (`reqSmith`, 1–99), 378 pieces in all. Metal gear keeps its metal's levels.
- Monster gear starts at a base per monster (`MONSTER_SMITH` in `src/data/catalog.js`): tiger and pirate 8, raptor 10, scorpion 12, sandworm 14, cursed pirate 16, Budge Dragon 20, timber wolf 24, Snow Yeti 36, Darksycle 42, T-Rex 78, Volcanum 84, Grandiose 86, Varkarn 88.
- Within a monster's set, stronger pieces need up to 8 more levels.
- **Forge:** pieces above the hunter's Smithing level are hidden. Pieces already made stay visible. Tab counts only count visible pieces. Locked kinds show "Smithing N". Each list ends with an "N more — Next at Smithing X" card, and an empty kind explains when it opens.
- **Hunter Catalog:** forge pieces above the level show as "???" with their Smithing level.
- Drops and starter pieces are not forged, so they have no Smithing level and are never hidden.
- **Admin Balance → Gear:** a new "Forging — Smithing level" field (1–99) on every forged piece. List cards show "· Smithing N" and update while typing. "Set as default", "reset" and "restore" work as they do for the other fields. Drops say they have no Smithing level.
- The value is sanitized by the shared `statBounds.js`. It is stored in the existing balance document, so no DB migration is needed. At publish, the Supabase `admin` edge function must be redeployed so it keeps `reqSmith` in saves.

**Verification (run):**
- `npx vite build`: ok.
- `npm test`: 1032/1032, including the new `tests/smithing-levels.test.js` (6 tests).
- Server tests 120/120. `node server/scripts/smoke.mjs`: ok.
- Browser checks (standing at the anvil):
  - Smithing 1: only the Copper Helm shows; other slots are locked with their levels; weapons explain they open at Smithing 5.
  - Smithing 20: Budge shows its 2 lowest pieces and "27 more, next at 21".
  - Smithing 40: the full Budge set shows.
  - Catalog at Smithing 20: "??? Smithing 30–35".
  - Admin: field, placeholder, live card subtitle, save payload `{reqSmith: 55}`, and the drop note were checked. No page errors.
- Not run: `npm run test:persistence` (player saves untouched).

**Commit:** see git log on `ccr-81a4e261-p4hmfr`. **Deployment:** not published.

## 2026-12-04 — Hunter Enchanting skill, window, trainer and gear visuals

**Task:** new Enchanting stat (1-99); enchantments from level 1 to 99 with buffs, abilities and procs; an Enchanting window opened from the Enchanting tile on the Stats page to enchant gear from the bag; an Enchanting Trainer who teaches enchantments for gold as Enchanting rises; a visual animation per enchantment on the gear (Vampiric = blood dripping from the weapon).

**Change:** `src/data/enchanting.js` (43 enchantments: 22 weapon, 21 armor, levels 1-99; stat buffs, lifesteal, on-hit procs, when-struck guards, regeneration, Phoenix cheat-death; learn/bind gold, XP, caps). `src/data/gathering.js` (Enchanting skill), `src/ui/icons.js` (icon), `src/systems/progress.js` (`enchantsKnown`, `enchants` gear->enchant, learn/bind/normalize; tossing a piece drops its enchant), `src/systems/skillcast.js` (stat mods), `src/systems/enchanting.js` (procs, guards, regen, Phoenix, state), `src/systems/enchantFx.js` (particle styles on the blade / around the body), `src/ui/enchanting.js` (window with animated 2D preview, trainer panel), `src/ui/stats.js`, `src/ui/hud.js`, `src/ui/itemTip.js` (enchant line on item cards), `src/main.js` (hit hook, tick, trainer service), `src/entities/player.js` (guards, barrier, Phoenix, move speed), `src/entities/ambient.js` + `src/world/world.js` (Ysolde Runewright at 68.0, 81.6, Oakhollow), `src/style.css`. Tests: new `tests/enchanting.test.js` (11); `tests/combat-stats.test.js` lists Enchanting as local-only XP like Spirit and Fletching.

**Verification:** `npx vite build` passed; `npm test` 987/987; smoke ok. Browser (guest, ?debug=1, Playwright + swiftshader): move/evade/attack ok; talked to the trainer (panel opened), learned three enchantments through the buttons, a level-99 one refused ("Needs Enchanting 99."); Stats tile opened the Enchanting window; Vampiric bound to the worn blade through the UI (gold and XP changed, state live); 30 hits on a monster landed procs and lifesteal healed; Godslayer + Phoenix bound; a 999 blow at 1 hp left the hunter alive at 8 hp; 0 page errors. Screenshots in `agent-logs/enchanting-verification/`.

**Not verified / limits:** at the game's top-down zoom the in-world blood drops are small (clearly visible in the window preview); other players do not see enchant visuals (not sent over the network); enchantments live in the hunt save (account roster), not the World 1 server character schema; touch layout not checked; balance numbers are first-pass.

**Commit / deploy:** committed and pushed on `claude/hunter-enchantment-system-dmd2ji`; not merged, not deployed.

## 2026-12-04 — Three new Casindora monsters: Morrowgaunt, Velthra, Bellwarden

**Task:** three new monsters for Casindora, each with an instance (minions leading to the boss), a monster gate in a fitting part of the Falenstine Marches, armour and weapons, two rare drops, lore, and screenshots.

**Change:** built in parallel by three builder agents (logs: `agent-logs/morrowgaunt-build.md`, `velthra-build.md`, `bellwarden-build.md`), then merged here.
- Morrowgaunt, the Barrow Stag — den "The Antlered Barrow" (level 75), Gloamhound minions, gate on Wyndmere Moor (2520, 84); rare drops `morrowgauntscythe`, `morrowgauntring`.
- Velthra, the Briar Queen — den "The Briarheart Hollow" (level 80), Thornling minions, gate under the ancient elm in Elmstead Wood (2372, 86); rare drops `velthrascythe`, `velthrabloom`.
- Bellwarden, the Drowned Belfry — den "The Sunken Belfry" (level 85), Shellscuttler minions, gate on Greywatch Strand (2564, 330); rare drops `bellwardenclaw`, `bellwardenknell`.
- Merge fixes: reward migrations chained Velthra (130000) -> Bellwarden (133000) -> Morrowgaunt (150000) so the newest whitelist has all six drops; trophy family count 9; Thornling Leathers sleeve got a briar vine so it no longer matches the Bellwarden leather sleeve.

**Verification (merged branch):** `npx vite build` ok; `npm test` 1024/1024; `node server/scripts/smoke.mjs` ok. Browser (guest, ?debug=1, Playwright + swiftshader, deviceScaleFactor 2), each monster: stood at its gate, walked through it into the den (16-17 den monsters each), minions woke and attacked, boss used attacks (Morrowgaunt charge/sweep/bellow, Velthra thorns/pollen, Bellwarden spray/lunge); 0 page errors. Screenshots in `agent-logs/new-monsters-shots/`. Move, evade and attack were exercised by the builders' runs; village and quest progress covered by tests only.

**Not verified:** World 1 multiplayer fights for the three bosses (server kits only run the main skills: Bellwarden geysers and Thornling spit are solo-only, Velthra pollen slow not applied on the server); the three Supabase migrations are not applied (need human approval); the three quests (`barrow`, `briarheart`, `belfry`) not played start to finish in the browser.

**Commit / deploy:** merged and pushed on `claude/hunter-enchantment-system-dmd2ji`; not merged to main, not deployed.


## 2026-12-04 — Published: swords, Casindora, smithies, admin pages, Enchanting
- PR #432 merged to main (merge commit d51d5aa8) at the user's request ("grab all of the updates, merge and publish"). Merged: `ccr-80cef709-3xdis5` (17 swords), `ccr-81a4e261-p4hmfr` (Casindora, smithies, trainer camps, admin pages, Varkarn drops), `claude/hunter-enchantment-system-dmd2ji` (Enchanting). Conflicts in logs, `ambient.js` and `world.js` resolved by keeping both sides (trainer camps plus the Enchanting Trainer).
- NOT merged: `ccr-d039e19a-ie5asf` (hunter walk/run, sheathing) conflicts with the keyed remote-hunter animation in `src/entities/remote.js` (4 hunks); needs a design decision. Older November branches and open PRs left alone.
- Verified on the merged tree: build ok, npm test 1026/1026, persistence 41/41, server smoke ok. Browser play-through not re-run on the merge.
- NOT applied: migration `20261204180000_world_reward_varkarn_drops.sql` (Varkarn drops not grantable in World 1 until applied); admin edge function not redeployed. Both need approval.

## 2026-12-04 14:38 UTC — Hunter movement, sheathing and leg gap

**Task:** make all hunter movement smooth and human (walking, holding, sheathing and drawing weapons) and leave a small gap between the legs.

**Change:**
- `src/entities/hunterGait.js` (new): one walk/run cycle with a planted and a swinging phase per leg, knee loading and folding, pelvis turn, dip and sway, flight in a run, arms a beat behind the legs. Stride rate now depends on speed (`gaitRate`). Used by `player.js` and `remote.js`; other players' arms used to swing with the same-side leg.
- `src/entities/player.js`: sheathing is now a motion (`tickStow`, 0.85 s): the hand carries the weapon to the hip or over the shoulder, seats it, comes back; the torso and head follow. A draw eases the hand away from the carry (0.32 s, faster into an attack; from the back the wind-up is the draw). Attacks, rolls, blocks and drinks interrupt it. Gameplay timing is unchanged: the weapon is in hand the instant an attack starts.
- `src/entities/humanoid.js`, `hunterArms.js`: `carriedGrip`, `reachCarried`, `seatCarried`, `settleCarried`.
- `src/entities/hunterReal.js`, `humanoid.js`: hip joints 4.9 voxels out (was 3.6) and the inner column of wraps and plates trimmed; measured gap 0.04-0.12 units bare and in iron.
- `tests/hunter-motion.test.js` (new, 6 tests); `tests/weapon-rig.test.js` now ticks the draw like the game loop.

**Verification:** `npm test` 982/982; `npm run build` passed; `node server/scripts/smoke.mjs` ok. Rendered the hunter in headless Chromium on a preview page (not committed): front view of four classes shows the gap; side strips of walk and run; sheathing sequences for sword (hip) and greatsword (back); seat frame for twin blades, bow, spear, hammer, scythe, crossbow, maul; a draw from the hip.

**Not verified:** the live game in a browser (movement, attack, evade, quest, village by hand) — only the preview page and tests. Feel in motion at real frame rate was judged from still frames, not video. Draw-into-attack was seen only as a draw in idle (the preview's stub game could not start an attack); the attack path is covered by `weapon-rig.test.js`.

**Known limits:** planted feet still slide about 0.2 of ground speed. Other players do not see the sheathing motion: the wire sends `held: 'blade'` when the hand is empty (`worldView.js`), so a sheathed hunter shows a basic blade in hand to others; fixing that touches the protocol and was left alone.

**Commit / deploy:** committed and pushed on `ccr-d039e19a-ie5asf`; not merged, not deployed.

## 2026-12-04 — Varkarn migration applied; hunter walk/run and sheathing folded in
- **Migration:** `world_reward_varkarn_drops` (`20261204180000`) applied to Supabase project Monster Gate on the user's instruction; `apply_migration` returned success and `list_migrations` now lists it (`20261204161126`). Function-only change: `varkarnhammer` and `varkarncape` join the gear `grant_world_reward` allows. Live drop not rolled.
- **Folded in `ccr-d039e19a-ie5asf`** (new gait in `hunterGait.js`, arm and sheathing motions, `hunter-motion` tests) on the user's instruction. Only `src/entities/remote.js` conflicted: the gait is now the walking and running baseline of other hunters (arms, legs, knees, pelvis, torso); while a skill cast or a weapon combo plays, its keyed channels override the legs, knees, hips and torso as before, and the gait resumes after.
- **Verified on the merged tree:** build ok; `npm test` 1032/1032; server smoke ok; headless gameplay play-through passed again (equip, move, roll, damaging swing with trail, faint and respawn, quest talk; no page or console errors). A remote hunter driven in the real game: walk and run swing the legs about ±0.5–0.6 rad with knee fold, a keyed swing drives the right arm to -2.2 rad at the hit, a cast plays its keys, the gait returns afterwards, no NaN in any bone angle.
- **Not verified:** how the new gait looks (screenshots of it not reviewed); two real clients side by side on World 1; the admin edge function is still not redeployed (needs approval).

## 2026-12-05 — Admin edge function deployed (v11)
- **Deploy:** Supabase project Monster Gate, function `admin`, deployed on the user's instruction with `functions/admin/index.ts`, `functions/admin/deno.json` and `functions/_shared/*.js` (new `hunter_get` / `hunter_edit` ops via `adminEdit.js`). Result: version 11, status ACTIVE, `verify_jwt: false`.
- **Verified:** unauthenticated POST and GET to the function URL return HTTP 401 `MISSING_CREDENTIALS` (accepted mode: publishable), so the function boots and enforces auth; no 5xx.
- **Not verified:** the authenticated `hunter_get` / `hunter_edit` ops (need a guild-master login); not exercised from the admin page.
- **Rollback:** redeploy the v10 files from git `8b4d6f37^`.

## 2026-12-05 02:50 UTC — War staff visuals
- **Task:** "do the same thing for battle staffs that we did for greatswords": resculpt all nine war staffs.
- **Change:** new `src/entities/staffKit.js` (shared shaft layout with both fist zones, turned shafts, bands, coils, solids carved from distance fields, painted orbs, cut crystals, charms, motes). All nine staffs rebuilt on it in their own files:
  - Emberhorn (`budgestaff`): lyre of two horns with wing membrane, dragon brow and eyes, gilt talons on a burning ember, ember vein wound up the wood.
  - Gloomcore (`darkstaff`): crescent of two thorned sickles round a cut gloom crystal, bat wings and an eye at the socket, runes up the shaft.
  - Frostheart (`yetistaff`): three claws on a cluster of cut ice, ring of shards, fur, lashings, fangs on cords, icicles.
  - Hearthcore (`volcstaff`): three twisting spire horns round a magma core under drifting crust, basalt crown, drips, cracked obsidian shaft.
  - Veinheart (`varkstaff`): four gold-shod tusks caging an amber shard cluster, chitin collar with ruby eyes, vein coiled up the shaft.
  - Riptide (`grandstaff`): coral shaft, cage of five nacre spikes round a turning ball of water, a spout and a pearl, fins at the collar.
  - Deadman's (`bonestaff`): carved skull in a bandana over crossed bones, witchfire in the sockets and off the crown, gold crown collar, doubloons on cords.
  - Amber Eye (`rexstaff`): carved rex skull with open toothed jaws round amber fire, lit eyes, claw crest, fang collar, hide sleeves.
  - Maelstrom of Grandiose (`grandiosestaff`): drawn at 0.76 of the weapon voxel instead of 0.66 (now as tall as the others), grip lengthened so both fists are on hide (the left fist used to close on a vertebra), whirlpool rebuilt as a three-armed vortex round the pearl.
- **Not changed:** stats, ids, recipes, drops, projectiles, icons, animations, server, database. The old shared staff builders in `weaponModels.js` are still there, overridden as before.
- **Side effect, measured:** a bolt starts at the staff head, so on the two staffs that grew it starts further from the hunter: Amber Eye 1.72 m -> 2.03 m, Maelstrom 1.81 m -> 2.07 m (Emberhorn 2.06 m -> 2.10 m; the other six were not measured, their heights moved 0.06-0.2 m). All nine now start about 2.0-2.1 m out.
- **Verification (all run on the final tree):**
  - `npm test`: 1037/1037, including new `tests/warstaffs.test.js` (5 tests: nine staffs listed, all build with distinct silhouettes, 1.85-2.1 m tall with the foot above -0.45 m and under the detailed mesh limit, nothing but the grip within 6 cm of either fist, a lit focus in each head).
  - `npm run build`: passed. `node server/scripts/smoke.mjs`: ok.
  - `npm run test:persistence`: not run; persistence is not touched.
  - Headless play-through in the real game with `budgestaff` (software rendering): equip through the gear path, move, roll, cast (ember leaves the head, slime 27 -> 14), faint and respawn with the staff still in hand, quest talk with Mira; no page or console errors.
  - Looked at renders of every staff (front, three-quarter, side, head close-ups) and at all nine held and sheathed on the hunter in the real game.
- **Not verified:** casting in the play-through with the other eight staffs; the staffs on other players' hunters; frame rate on real GPUs and phones (triangles per staff 43k-106k, was 29k-125k); the live site.
- **Models:** 4.5k-8.9k voxels each; tops 1.92-2.07 m.
- **Commit / deploy:** committed and pushed on `ccr-80cef709-3xdis5`; not merged, not deployed.
## 2026-12-05 — Applied the Casindora reward migration to Supabase

**Task:** apply the World 1 reward migration for the three new monsters' rare drops.

**Finding:** main had gained `20261204180000_world_reward_varkarn_drops.sql` (already live as version 20261204161126). Our three migrations (130000/133000/150000) were dated before it and did not list Varkarn's drops: applying them would have dropped `varkarnhammer`/`varkarncape` from the live whitelist, and a fresh database would replay Varkarn's file last and lose ours.

**Change:** merged origin/main into this branch; replaced the three files with one `supabase/migrations/20261204190000_world_reward_casindora_drops.sql`, the Varkarn function plus the six new ids. Main's new greatsword suite needed our four two-handed swords on its shared hilt: Morrowgaunt/Bellwarden/Velthra greatswords now grip from -18 with the pommel below the left fist (Velthra's grip has no thorn spurs under the fists), the Bellwarden claw is full weapon scale (2.0 m, trail updated), and all four have slash colours in `skillfx.js`; the suite now counts 21 greatswords.

**Verification:** `npx vite build` ok; `npm test` 1069/1069; smoke ok. Before applying, the live function held Varkarn's list and none of ours. Applied with Supabase `apply_migration` (recorded as version 20261205001033, name `world_reward_casindora_drops`). After: all 8 Varkarn + Casindora ids present in the live function; execute granted to service_role only (anon and authenticated false).

**Not verified:** a real World 1 drop granted end to end (1% drops; the server deploy with the new monsters is still needed for anyone to reach them).

**Commit / deploy:** pushed on `claude/hunter-enchantment-system-dmd2ji`; database migrated; app not merged to main, not deployed.

## 2026-12-05 — Three more Casindora monsters: Skyrend, Quagmaw, Grimthresh

**Task:** three more bosses for the new continent with the same scope as the first three: detailed model and attacks, minion-lined instance, gate, full armour/weapon lines, two rare drops each, lore, screenshots.

**How:** three builder agents in parallel worktrees from one brief (per-monster ids, den origins and migration timestamps reserved in advance); merged here one by one. Per-builder notes, failures and screenshots: `agent-logs/skyrend-build.md`, `quagmaw-build.md`, `grimthresh-build.md` and their `*-shots/` folders.
- **Skyrend, the Tempest Gryphon** (level 400): gate on Highreach Downs (2114, 74); the Thunderhold Aerie with Stormfledgling packs; rare drops `skyrendglaive` (Pinionbolt) and `skyrendeye` (Eye of the Tempest), proc Thunderstrike.
- **Quagmaw, the Mire Hydra** (level 420): gate in Saltmarch Hollow (2108, 276); the Drowned Fen with Bogling packs; rare drops `quagmawspear` (Jawspear) and `quagmawlantern` (Wisp-Lantern), proc Mire Maw.
- **Grimthresh, the Wicker Harvester** (level 440): gate in Hollin Fields (2418, 198); the Last Sheaf with Strawling packs; rare drops `grimthreshscythe` and `grimthreshlantern`, proc Harvest Pyre.
- Gear tiers: weapons Velthra x1.04 / x1.08 / x1.12 (rounded up); armour max(that, Velthra +1 / +2 / +3), since small defence values rounded together (see failures.md).
- One migration for all six rare ids: `supabase/migrations/20261205130000_world_reward_casindora_round2_drops.sql`, built on the casindora migration. **Not applied** to the live database.
- Shared counts now 12 shield/book families and 24 greatswords.

**Verification (merged tree, d98ee75):** `npx vite build` ok; `npm test` 1112/1112; `node server/scripts/smoke.mjs` ok. Each builder also ran its own browser play-through (move, evade, attack, gate into den, minion pack, three or more boss attacks and the enrage; zero page errors). Final screenshots on the merged build (`agent-logs/round2-shots/`, script with a free film camera): gate, instance with minions, arena, boss close-up and three attacks per boss; zero page errors; boss state sequences show wind-up, strike, recover for every attack (Skyrend pounce/rake/gale, Quagmaw gas/sweep/bite, Grimthresh bale/sheaves/flail). One run hit a 30 s screenshot timeout (logged); rerun passed.

**Not verified:** World 1 multiplayer fights with real clients (server kits are unit-tested only); the three quests played through in the browser (unit tests only); a rare drop granted end to end; `npm run test:persistence` (no persistence code changed).

**Commit / deploy:** pushed on `claude/hunter-enchantment-system-dmd2ji`; migration not applied; app not merged to main, not deployed.

## 2026-12-05 — World 1: other hunters' gear, swings and shields shown as their own screen shows them

**Task:** "not seeing players' gear, attacks or attack animations" on World 1 (recurring); everything must depend on the online server and every player must see the same thing. (Offline play removal is the next entry.)

**Root causes found:**
1. **The live server was one release behind the site.** Render ran 23a96e0 (PR #433) while the published site was 799a508 (PR #434). The server checks every reported gear id against *its own* catalog and silently drops what it does not know, so gear added in the newer release showed to others as a plain blade and no armour (and so the wrong swing animation). Server deploys are started by hand through the Render API after a merge; nothing redeploys the server when main changes, which is why this keeps coming back.
2. **Swings were rebuilt from poses.** Others never heard "a swing started"; they inferred it from the 10 Hz pose stream (4 Hz beyond 32 units), re-quantised by the server and delayed 120 ms. A quick swing could be cut short, start late, or be missed between two poses.
3. **Shield-up was sent by the client but dropped by the server** (not in the relayed pose), so nobody saw another hunter block.

**Change:**
- New `swing` message: `Player.beginAttack` tells the server (combo step and real length); the server relays it to everyone in range with the weapon it shows for that hunter; `RemoteHunter.playSwing` plays the whole swing on its own clock, with the contact-frame effects and projectile as before. Once swings arrive this way the pose stream stops starting swings for that hunter (no double play); with an older server the pose path still works.
- `block` is carried through `readMove`, `applyMove`, the pose patch and the client buffer; other hunters raise the shield with the same arm pose as the local hunter.
- `gear_report` carries `show` (how each piece looks on the sender's screen). The server uses its catalog for ids it knows and `show` only for ids it has no entry for (plain ids only, at most 24 characters). Looks only; stats, drops and inspect still use the catalog.
- Gear changes are reported within 0.5 s (was 1.5 s). `/healthz` now includes `build` (the commit Render deployed).

**Verification:** `npx vite build` ok; `npm test` 1139/1139 (new: `tests/remote-swing.test.js`, one case in `server/tests/hunter-actions.test.js`); `node server/scripts/smoke.mjs` ok.
Two real browser clients against a local World 1 (Playwright, software rendering, a few frames a second): B saw A's Velthra sword, shield and armour set, and every swing A made arrived as a told swing (`swingEvents` true) and ran through on B's screen on the same combo step (0, 0, 1) from start to finish, returning to idle when A did.

**Not verified:** at normal frame rates on real hardware; the shield raise in a browser (unit test only); gathering (chop, mine, fish) and stagger still show as standing on other screens; enchant glows and pets on other hunters not checked.

**Commit / deploy:** f5381b7 pushed on `claude/hunter-enchantment-system-dmd2ji`; not merged to main; server not deployed (the live server is still on PR #433).

## 2026-12-05 — Offline play removed: the game is World 1 only

**Task:** "get rid of the offline play all together"; everything depends on the online server.

**Change (builder notes, failures and screenshots: `agent-logs/online-only-build.md`, `agent-logs/online-only-shots/`):** no guest or solo entry anywhere (title, world picker, hunter camp, settings, sign-in window, login queue); a remembered offline mode goes online; signed out always lands on sign-in; when the connection drops the hunt is held (`src/net/worldHold.js`: the game does not step, with Reconnect now / Leave hunt) instead of carrying on alone; `playAsGuest()` and `?debug=1`, `?mock=1`, `?mockwake=` work on the dev server only; production friends/party always use the World 1 backend. Server refusal text no longer mentions solo play.

**Verification (merged tree with the swing/shield/gear change):** `npx vite build` ok; `npm test` 1144/1144; `node server/scripts/smoke.mjs` ok. Builder's browser checks: production build 11/11 (no guest control, forced guest cannot enter, debug flags inert), dev server with a local World 1 13/13 (hold freezes clock, hunter, monsters and progress for 9 s of input; resumes on reconnect), account path 4/4, dev entry 6/6; zero page errors.

**Not verified:** the real sign-in -> Gate Pass -> World 1 path against live Supabase (unreachable from the sandbox); the hold card on phones; the friends/party backend change in a browser; `npm run test:persistence` (no persistence code changed).

**Open product questions:** guest-only saves are no longer read and nothing imports them into an account; the whole game is now behind sign-in plus the paid Gate Pass; if World 1 is down nobody can play.

**Commit / deploy:** pushed on `claude/hunter-enchantment-system-dmd2ji`; not merged to main; not deployed.

## 2026-12-05 — Merged and deployed (user's go-ahead)

- PR #435 merged into main as `6cb1768` (GitHub API, merge commit). `Build and publish GitHub Pages` and `World 1 production verification` both succeeded on `6cb1768`.
- Render `monster-gate-world-1` redeployed from `6cb1768` (deploy `dep-dc9s61vlk1mc738a72t0`, live 07:55 UTC). `/healthz` now reports `"build":"6cb176892da5"`, so the server and the site are on the same release.
- Supabase: `world_reward_casindora_round2_drops` applied. Before: the live function had the round-one ids and none of round two. After: all round-one and round-two ids present; execute for service_role only (anon and authenticated false).
- User answers: guest entry existed only for their AI agents' testing (it stays on the dev server); the paywall (sign-in plus Gate Pass for the whole game) is intended.

**Not verified:** monstergate.online fetched from here (the sandbox proxy refuses the host; the Pages workflow succeeded); a real signed-in hunt on the live site.

## 2026-12-05 — Combat flourishes, enchantments, buffs and pets drawn the same for everyone (builder B)

**Task:** another hunter's enchant aura, enchant procs/guards/regen/phoenix, rare-drop procs, hit reactions, buffs and lasting skills, pets, drink bursts and shots must look on my screen as on theirs.

**Change (details, screenshots and gaps: `agent-logs/combat-build.md`, `agent-logs/combat-shots/`):** worn enchant ids on gear_report (server-checked) drive `tickEnchantAura` on figures; a new checked, rate-bounded `hunter_fx` relay replays enchant procs, guards, regen, phoenix, rare procs, hit bursts, Bolt and Fury with the same functions; the act carries buff timers (`bf`) and the pet pose (`pe`), and pets are drawn with the same model as puppets; skill casts carry talents and use a per-skill bucket, so real casts are never dropped; figures play drink bursts; ranged shots share `shotOf`, pierce and homing; monster afflictions and facing are shown on every screen.

**Verification:** `npm test` 1159/1159; `npx vite build` ok; `node server/scripts/smoke.mjs` ok; two-browser probe with zero page errors (enchantments, talents and pet seen; Pack Tactics 4.85/4.9 and War Cry 4.85/4.9 own/other).

**Not verified / not matching:** guards and Phoenix never fire in World 1 because `monster_hit` bypasses `Player.hurt` (pre-existing); cast-time aura particles are not shown to someone who arrives mid-buff; pet leg phase differs; short bursts are not captured in the stills (1.5 fps sandbox); `npm run test:persistence` not run (no persistence change); no manual live-site check.

**Commit / deploy:** committed on the worktree branch only; not pushed, not deployed.
## 2026-12-05 — World 1 same-view sweep (sky, hens, village life, journeys)

**Task:** sweep everything outside builder A's (gathering, fishing, fires, level-up) and builder B's (combat flourishes, enchants, buffs, pets) areas that one hunter could see differently from another, and fix it. Full list with status: `agent-logs/sweep-build.md`; screenshots `agent-logs/sweep-shots/`.

**Change:** one world clock from World 1 (`world_ms` in `welcome` and `pong`) for the hour, clouds, water/glows and the windmill; Skip +3h removed; World 1 runs every hen (meadow and Mara's pen; a hen pays 1–2 gold and 3 XP); monsters World 1 does not run are dropped on the client (no private field monsters, no private Darksycle dragon); villagers, cows and butterflies move by the world clock and fixed seeds and face the nearest hunter; travelling hunters step (no streak) and other screens play the same arrival flash, including when the traveller arrives from out of sight.

**Verification:** `npm test` 1160/1160; `npx vite build` ok; `node server/scripts/smoke.mjs` ok. Two browsers with clocks 5 minutes apart: same sky hour (8.243 / 8.255), same 12 server hens, no local monsters, same villagers and cows, one arrival flash at the landing and no in-between position. `npm run test:persistence` not run (no persistence code changed).

**Not fixed (stated in sweep-build.md):** Volcanum's and the Yeti King's ceiling spikes (client-run per hunter); items dropped from the bag (needs a server ground-item list); the storage crate lid; particle-level snow, ash and smoke.

**Commit / deploy:** committed on the worktree branch; not pushed, not merged, not deployed.
## 2026-12-05 — World 1: gathering and skilling look the same on every screen (builder A)

**Task:** everything another hunter does while gathering or skilling (fishing line and float, strike chips/sparks/splashes, catches, campfires, cooking, level-up bursts) shows on my screen as on theirs.

**Change (details: `agent-logs/gathering-build.md`):** new `src/systems/gatherFx.js` holds the one copy of each looks-only piece, used by the local hunter and by other hunters' figures; stroke effects are replayed from the replicated stroke (act `g`) crossing its contact frame; the act's `fl` now carries the fished water spot; World 1 tells `gathered` (authoritative, to gatherer and watchers), relays `gather_fx` (level-up, cooking), and keeps lit campfires (`fire_light`, `entities.fires`, AOI, expiry). Axe strikes and gather flourishes now also play on the gatherer's own World 1 screen (they were missing).

**Verification:** `npx vite build` ok; `npm test` 1159/1159; `node server/scripts/smoke.mjs` ok. Two real browsers on a local World 1: fishing line/float, mining, chopping, campfire (incl. a late comer walking up), cooking and level-up matched (numbers and screenshots in the build note, `agent-logs/gathering-shots/`).

**Not verified:** real hardware; net fishing and tinder spark in a browser (unit tests only); `npm run test:persistence` (no persistence change).

**Commit / deploy:** committed on this builder's worktree branch; not pushed, not merged, not deployed.

## 2026-12-05 — Volcanum's and the Yeti King's ceiling spikes run by World 1

**Task:** the ceiling-spike volleys were rolled, aimed and judged by each fighting hunter's own browser (each saw their own volley, hurt only by their own). Make World 1 run them so every hunter sees the same volley and the hits are the server's. Notes: `agent-logs/spikes-build.md`; screenshots `agent-logs/spikes-shots/`.

**Change:** shared `src/data/ceilingSpikes.js` (constants, targets for every hunter in the chamber, roll, hit test, wire form and check) and `src/data/denPlans.js` (the two dens' floor plans, moved from `src/world/` so the server can read them); `server/world.js` `tickCeilingSpikes` rolls each volley, sends `ceiling_spikes` to everyone nearby and judges each spike as it shatters through `hurtByMonster` (now with an optional knock-back point); the client only draws told volleys (`showCeilingVolley`, timed on the world clock) and applies the knock-back from `monster_hit`. No local volley or local spike damage is left.

**Verification:** `npm test` 1183/1183; `npx vite build` ok; `node server/scripts/smoke.mjs` ok. Two browsers in Volcanum's chamber and in the Yeti King's hall: the same volleys (2 of 2 each), the same spikes in the same places with the same turn and size, one World 1 hit per hunter per volley from the spike on them.

**Not verified / not matching:** rolling or blocking does not avoid a spike on World 1 (as for every World 1 monster blow); no full moving fight was run in the browsers; `npm run test:persistence` not run (no persistence change); live server not deployed.

**Commit / deploy:** committed on the worktree branch only; not pushed, not deployed.

## 2026-12-05 — Other hunters are heard (builder H)

**Task:** other hunters were silent on World 1 (their figure and stand-in game had `audio: QUIET`). Make every sound the hunter's own screen plays heard by others nearby, by distance, not doubled; monster blows by distance. Notes: `agent-logs/sound-build.md`; probe and screenshots `agent-logs/sound-shots/`.

**Change:** `voiceOf` in `src/engine/audio.js`, new `src/net/hunterSound.js`; remote figure, stand-in game, gather strokes (`gatherSound`), flourishes, server monster hits and falls, and the World 1 `monster_hit` cry now play through positional voices.

**Verification:** `npm test` 1225/1225; `npx vite build` ok; `node server/scripts/smoke.mjs` ok; two browsers: Ann's swing 2 notes / Bea 2 notes ×0.83 at 5.4; Ann's chop 2 strokes / Bea 2 strokes ×0.83; at 40 Bea hears 0.

**Not verified / not matching:** server-path monster windups are silent on every screen; level-up jingle local; eating not replicated; skills/drinks/rolls/flourishes in a browser (unit tests only).

**Commit / deploy:** committed on the worktree branch only; not pushed, not deployed.
## 2026-12-05 — Shared dice for hunter, skill, enchantment, gathering and world effects (builder F)

**Task:** every effect a hunter, skill, enchantment, gathering or the world shows must roll dice every World 1 screen agrees on, not each screen's own `Math.random`. Notes: `agent-logs/dice-build.md`; screenshots `agent-logs/dice-shots/`.

**Change:** new `src/engine/diceBox.js`; skill effects roll the caster's dice by a cast number now relayed with `skill_cast` (`n`), swings by the swing number relayed with `swing` (`n`, server `fxSeqOf`); bursts by spot; every steady emitter (projectiles, auras, motes, statuses, zones, clouds, pets, enchant auras, frost, skid, wade, fire embers, spike grit, corpse glints) on World 1's clock; fish leaps are a pure function of World 1's clock and the spot id, each spot with its own fish.

**Verification:** `npx vite build` ok; `npm test` 1226/1226; `node server/scripts/smoke.mjs` ok; 9 new two-screen tests + 1 server relay test; two browsers: the same fish at the same place and pose at the same World 1 second (numbers identical).

**Not matching (in the build note):** chain lightning arc only on the caster's screen (gameplay roll not relayed); bag-overflow stack local only; spot-keyed bursts can roll differently when the two screens' spots fall in different half-block cells; first event of an emitter; spot shimmer pixels in the browser pair not explained. `npm run test:persistence` not run (no persistence change). Movement/attack/evade/quest/village not hand-checked in a browser.

**Commit / deploy:** committed on the worktree branch; not pushed, not deployed.
## 2026-12-05 — World 1 monsters draw the same particles, debris and sway on every screen (builder G)

**Task:** everything a World 1 monster draws (boss skill sprays, thorns, lightning, drips, embers, dust, death debris, flicker, idle sway) came from each screen's own Math.random; convert it to the shared dice. Notes: `agent-logs/monster-dice-build.md`; shots `agent-logs/monster-dice-shots/`.

**Change:** `src/entities/monsterDice.js` (moment dice keyed by the monster's server id and the server's state count, world-clock emitters, flicker, clock phase); `server/protocol.js` sends `sq` (state count) in `monsterView` (additive); `src/entities/monsters.js` and the on-path parts of 16 AI files converted; fall side and sway phase from the id; poison/burn puffs on the world clock; Grimthresh's crow wheel eased onto the world clock; a dead monster no longer replays its last strike.

**Verification:** `npx vite build` ok; `npm test` 1224/1224; `node server/scripts/smoke.mjs` ok; two browsers at deviceScaleFactor 2: Bellwarden spray 26/26 particles identical, death impact 23/23.

**Not matching (stated in the build note):** interpolated-position rounding, per-screen gait phases and state timers, solo-only effects not drawn on World 1. `npm run test:persistence` not run (no persistence change).

**Commit / deploy:** committed on the worktree branch; not pushed, not merged, not deployed.

## 2026-12-05 — World 1: everything matching, round 3 (integration)

**Task:** owner: "When I say I want everything matching I mean I want everything matching. Each player should see the exact same thing when playing together in world 1."

**Merged on `claude/hunter-enchantment-system-dmd2ji`:** ground items, crate lid, clock-seeded weather/den particles, PvP hurt flush, pet strides, late buff auras, server-checked Mana Shield/Phantom (builder E, `gaps-build.md`); server-run ceiling spikes (D, `spikes-build.md`); other hunters' sounds by distance (H, `sound-build.md`); shared dice for hunter/skill/enchant/gather/fish effects (F, `dice-build.md`) and monster effects (G, `monster-dice-build.md`). Own changes: `src/engine/sparkDice.js` (shared dice), FX/VFX sparks keyed by spot, World 1 honours dodge-roll invulnerability (`noteRoll`), eating and drinking replicate with their amounts and "+N", chain-lightning jumps relayed (`hunter_fx` `arc`), full-bag spills go to World 1's ground, fury carries its dice number, monster states carry their World 1 start time (`sa`).

**Verification (462df83):** `npm test` 1248/1248; `npx vite build` ok; `node server/scripts/smoke.mjs` ok; `npm run test:persistence` 41/41. Two browsers on a local World 1: gear, swing combo, sheath, chop, stagger match (`agent-logs/same-view-shots/final-*-side-by-side.png`).

**Still different between screens:** network delay (~0.1–0.3 s) on everything another hunter does; spot-keyed sparks can differ when the spot lies on a half-block boundary; graphics quality setting changes particle density and draw distance per device; monster legs' stride phase is counted per screen; solo-only boss attack effects (yeti spikes/breath, knight fire line, volcanum lava, sandworm sand, grandiose hazards) are not drawn on World 1 for anyone; dropped stacks live in World 1 memory (a restart clears them); non-boss dropped gear needs migration `20261205210000_world_reward_ground_items.sql` + `GROUND_GEAR_GRANTS=1`.

**Commit / deploy:** pushed to the branch; not merged to main; World 1 not redeployed; migration not applied (awaiting owner's go-ahead).

## 2026-12-05 — Dodge roll: arms thrown forward, tuck and roll

**Task:** owner: the roll should throw the arms forward, then tuck and roll like a real dodge roll; the arms stayed down and only the head tucked.

**Cause:** the roll set the shoulders to -1.8 and the elbow bend to +1.6, and the shoulder target is their sum, so the upper arm stayed at -0.2 (down); legs and head held one fixed pose for the whole roll.

**Change:** `rollPose(u)` in `src/entities/player.js`: reach (arms forward and up, nearly straight, body diving off the front foot), tuck (chin down, knees to the chest, forearms wrapped in while the body turns over), open (legs plant, arms out for balance, the hunter rises). The same code draws other hunters' rolls on every screen.

**Verification:** `npm test` 1249/1249 (new roll test in `tests/hunter-motion.test.js`); `npx vite build` ok; smoke ok; `npm run test:persistence` 41/41; browser frames of the roll at eight moments: `agent-logs/same-view-shots/dodge-roll-sequence.png`.
## 2026-12-05 — Gate Pass in CRO and SOL, "Pay with" logo switcher, 5% player referrals

**Task:** add Cronos (CRO) and Solana (SOL) Gate Pass payments alongside KLV. Put KLV, CRO and SOL logo buttons under "Pay with" at the bottom of the Gate Pass to switch the payment option. Add a referral system (a Settings button, a referral page with link, referees and totals, payout wallets per token). Referrers earn 5% of the referred player's subscription payment, and nothing for a token with no payout wallet connected.

**Change:** see `docs/payments-and-referrals.md`.
- New migration `20261205200000_gate_pass_multichain_referrals.sql`.
- `supabase/functions/_shared/payChains.js` and `referrals.js` (pure; tested).
- The membership edge function has CRO and SOL rate, quote, watch and blockhash ops, plus the referral, referral-claim and referral-payout ops. Every chain goes through `activate_membership_payment`.
- The admin function returns per-token totals and referral payouts owed, and has a `referral_paid` op.
- New client files: `src/wallet/chainPay.js`, `src/ui/tokenLogos.js`, `src/referral/` (capture, page, css).
- Changed client files: Gate Pass window (`membership.js`/`.css`), Settings shortcut (`hud.js`), guild ledger (Subscriptions tab).

**Verification:**
- `node --test tests/gatepass-multichain.test.js`: 14/14.
- Full `node --test` in the sandbox: the same 122 file-level failures before and after the change, all from missing `node_modules` (no registry access in this sandbox), and no new failures. The 15 new cases pass.
- Pinned-source checks from `subscriptions.test.js` and `mg-hud.test.js` were run by hand and pass.
- The migration was applied to a local Postgres 16 on top of the membership migrations. Checked: claims (ok, again, self, bad code, after paying), CRO, SOL and KLV activation, underpay and wrong-wallet refused, quote reuse refused, the 5% reward booked, the reward forfeited with no SOL payout wallet, mark paid, the old `activate_membership_service` still working, and invalid quotes rejected.
- Headless Chrome with mocked services: Gate Pass KLV→CRO switch, connect, quote, `eth_sendTransaction` (to the vault, memo in `data`), watch until activation. Also a phone-width SOL view and the referral page on desktop and phone, with payout wallet connect and save. No page errors.

**Not verified:**
- `npm run build`, the full `npm test` and `node server/scripts/smoke.mjs` (left to PR CI).
- Real wallets and mainnet RPCs: a real Cronos or Solana payment end to end, and Phantom's handling of the esm.sh `@solana/web3.js` transaction.
- The edge function under Deno: syntax- and type-checked with tsc only.

**Needs the owner:**
- Add `public/brand/cro-logo.png` and `public/brand/sol-logo.png`; until then the buttons show token badges.
- Optionally set `SOLANA_RPC_URL` to a dedicated RPC.
- Apply the migration before deploying the membership and admin functions.

**CI on PR #436 (commit f014c65):** `test-and-build` passed (`npm ci`, full `npm test`, production `npm run build`); `verify` and `verify-xp-persistence` passed.

**Commit / deploy:** f014c65 on `claude/gatepass-cro-sol-referrals`, PR #436; not merged; migration and edge functions not deployed.

## 2026-12-05 logos and deploy status
- Added public/brand/cro-logo.png and sol-logo.png (supplied by the user; 256px circles).
- Live: migration applied; membership edge function deployed (v16). admin edge function NOT yet deployed (ledger per-token totals / referral payouts pending).

## 2026-12-05 new accounts started with an "Unsworn" hunter
- Cause: Roster.migrate() adopted the browser's signed-out save (saveKey(null)) as the first character of any account with no roster yet, named after the email and with no class.
- Fix: migrate() only adopts a pre-roster hunt saved under the account's own key; the signed-out save is never consumed.
- Verified: tests/roster-new-account.test.js fails on the old code and passes now (2/2); mg-character-sync-guard and mg-save-bridge pass. starter-armor and `npm run build` cannot run here (three/vite missing, npm registry blocked) — same as before this change; CI on the PR will run them.
- Gate Pass UI: PR #436 is not merged; GitHub Pages publishes from main, so the live site still has the old Gate Pass.

## 2026-12-05 live rollout complete
- PR #436 merged to main (d1901a1); "Build and publish GitHub Pages" succeeded on d1901a1 — new Gate Pass (KLV/CRO/SOL), referral page, logos and the no-auto-hunter fix are live.
- Edge functions: membership v16 (serving 200s, boots cleanly), admin v13 (all seven files; index.ts verified identical to repo after deploy).
- Still to do by the owner: one small real CRO and one small real SOL payment to confirm end to end.

## 2026-12-05 Gate Pass mobile: Pay with overlap, free pass drop-down
- Pay with section rebuilt as plain block layout (label, then a wrapping row of fixed-size logo buttons); hover lift off on touch screens. Could not reproduce the overlap in Chromium with the published CSS (likely mobile Safari); verified layout at 390x780, 360x600, 844x390.
- Free pass code is now a collapsed drop-down row; opening it reveals the code field and focuses it. Verified open/close and aria-expanded in headless Chrome.
- Tests: gatepass-multichain, membership-pass-codes, klever-payment-loader, mg-theme pass; subscriptions.test.js cannot load here (three missing) — same as before.

## 2026-12-05 character slots: 1 free, 4 more at $3 (KLV/CRO/SOL)
- Migration 20261205230000_character_slots.sql: product on quotes/payments, $3 slot price check, character_slots (base/purchased), character_slots_for(), activate_membership_payment handles slots + 5% referral. Existing rosters grandfathered (base = roster size).
- Verified on local Postgres 16: grandfathering (3-char account -> limit 3), slot quote price check, SOL slot activation (+1 slot, payment product=slot, 5% referral pending, no membership row), Gate Pass activation unchanged, limit math.
- membership function: product on quotes (KLV/CRO/SOL), slots op, KLV matching restricted to same product. admin/subscriptions: slot sales counted apart from paid members.
- Client: buyCharacterSlot() reuses the pay window (title, one $3 plan, Buy Slot, no free-code box); character select shows "n / limit character slots" and "Unlock Slot · $3" when full.
- Tests: character-slots (6), roster-new-account, gatepass-multichain, membership-pass-codes, klever-payment-loader, mg-theme, mg-character-sync-guard — 34/34 pass. Headless Chrome: slot window CRO flow end to end with mocked server; Gate Pass window unchanged.

## 2026-12-05 character slots live
- Migration character_slots applied to production (2 accounts grandfathered: base 2 and 4). membership v17, admin v14 deployed. PR #438 merged (8c06379); GitHub Pages publish succeeded.
- Not done (by decision): rejecting account saves that exceed the slot limit — a refused save marks the device's saves refused and stops sync, so an honest two-device race could cost a player cloud sync. Limit is enforced at create/restore in the game.
- Owner to verify: buy one slot with a small real payment.

## 2026-12-05 save guard fix live
- Applied save_guard_talent_rework to production; the latest refused snapshot for the affected account now passes account_progress_regressed (false). PR #439 merged (b148ea0) after CI passed.
- The account has not retried yet: the client holds back an identical refused payload until the hunt changes.

## 2026-12-05 removed manual transaction-id check from the pay window
- Gate Pass and character slot windows no longer show "Already paid? Paste the transaction hash" + Check transaction; Check for payment now and the auto-watch remain. Tests 30/30; headless CRO slot flow passes.
- PR #440 merged (c13bec4); Pages publish succeeded. Pay windows show no vault address or manual tx field: payment is only through the in-game wallet Buy button.

## 2026-12-05 CRO/SOL on phones
- Phone browsers have no injected wallet, so CRO said "No Cronos wallet found". Added src/wallet/walletConnect.js: WalletConnect (EthereumProvider 2.17.0 from esm.sh/jsDelivr, chains [25], own bottom sheet with cryptowallet:// and metamask:// links, approve sheet for the payment). Needs WALLETCONNECT_PROJECT_ID (owner creating at cloud.reown.com). Without it, phones get open-in-wallet links (MetaMask; Phantom/Solflare for SOL) and Onchain browser instructions.
- Verified in headless Chrome with an iPhone user agent and a mocked WalletConnect module: connect sheet -> quote -> approve sheet -> eth_sendTransaction -> watch -> activated. Fallback links verified with WalletConnect off. Not verified against the real WalletConnect relay or a real phone (sandbox has no network to esm.sh).
- WalletConnect switched on (project id from owner).
- Onchain button did nothing on a real phone: cryptowallet:// is outdated. Switched to the WalletConnect directory links (https://wallet.crypto.com/deeplink/wc?uri=..., dfw://) and MetaMask universal link.

**Deploy (2026-12-05):** PR #444 merged to main (9601737); migration `world_reward_ground_items` applied to Supabase (ground ids may pay any gear; execute: service_role only, checked); Render `monster-gate-world-1` env `GROUND_GEAR_GRANTS=1` set and redeployed (dep-dca08ilg1s2s73a5amdg), `/healthz` build `9601737556a6`; GitHub Pages publish and World 1 production verification workflows succeeded on 9601737.

## 2026-12-05 dodge roll launch, take 2 (user: "they don't cast their arms in front of them to launch")
- Cause: the take-1 reach lasted about 0.05 s at real speed, with the hands at head height; it was verified only with held poses.
- Change (`src/entities/player.js`): in `rollPose` the arms are thrown straight out in front for u 0–0.36 (about 0.15 s), the forward turn happens after the launch, and the arms are pulled down and wrapped in for the tumble from u≈0.4. The roll joint rate is 64 and the head spring is 40 while rolling, so the chin tucks with the turn. Gameplay timing is unchanged (0.42 s, 0.38 s invulnerable).
- Test (`tests/hunter-motion.test.js`): at real 60 fps steps the arms must be held straight out for at least 0.1 s before the tumble, with little turn during the launch.
- Verification: `npm test` 1273/1273; `npx vite build` ok; `node server/scripts/smoke.mjs` ok. Real-time browser frames (60 fps from a standing start, no held poses) in `agent-logs/same-view-shots/dodge-roll-realtime.png`.
- The pose code draws other hunters too (RemoteHunter.body is a Player), so every screen sees the same roll.

## 2026-12-05 13:51 UTC — Referral code box in the Gate Pass window

**Task:** give newcomers a place to type a referral code in the subscription (Gate Pass) window.

**Change:** `src/wallet/membership.js` adds a fold-down "Invited by a player? Enter their referral code" panel under the free pass code panel (Gate Pass only, not the character slot window). It sends the existing `referral-claim` operation (the same one `?ref=` links use), so no server or database change. It shows a message for each server answer (applied, not found, own code, already linked, circular, already paid). A code already applied from an invite link shows as applied. `src/wallet/membership.css`: spacing. Test added to `tests/gatepass-multichain.test.js`.

**Verification:** `npm test` 1274/1274; `npm run build` passed; `node server/scripts/smoke.mjs` ok. Browser (headless Chromium, server answers stubbed): too-short code, unknown code, applied code (input locks), already-paid account, code from invite link, phone width 390 px with no sideways overflow; screenshots reviewed.

**Not verified:** against the real membership service; the server rules themselves are unchanged and were already in production.

**Commit / deploy:** committed and pushed on `ccr-d039e19a-ie5asf`; not merged, not deployed.

## 2026-12-05 14:05 UTC — Teleportation Tome: Oakhollow only for hunters, every portal for moderators

**Task:** regular players may only use the tome to teleport back to Oakhollow; moderator accounts get every teleport portal.

**Change:** `src/ui/teleport.js` lists Oakhollow alone unless `game.staffRole === 'moderator'`, which lists every portal (as before); a click on a portal is refused again if the role is gone. Portals a hunter attuned earlier stay saved in their progress but are no longer listed. `src/main.js`: pressing F at a portal as a regular hunter shows "This portal answers only to moderators…" instead of attuning; the portal's label reads "moderators only". `src/ui/bag.js`: tome description. Test in `tests/mg-input.test.js` updated.

**Verification:** `npm test` 1274/1274; `npm run build` passed; `node server/scripts/smoke.mjs` ok. Real game in headless Chromium (dev guest, `?debug=1`): a hunter with the Oasis portal attuned saw only Oakhollow and was taken from (300, 300) to (72, 73); F at Glimmerfrost portal showed the refusal and opened nothing; as moderator the tome listed Oakhollow and all six portals and Glimmerfrost Portal travelled there. No page errors. Screenshots reviewed.

**Not enforced on the server:** the World 1 server still accepts a landing at any portal (`isPortalLanding` in `server/limits.js`) and does not know staff roles, so a modified client could still jump to a portal. It also did not check attunement before this change. Enforcing it means adding a staff lookup to server sign-in (auth), which needs human approval.

**Commit / deploy:** committed and pushed on `ccr-d039e19a-ie5asf`; not merged, not deployed.

## 2026-12-05 14:47 UTC — Teleportation portals: their own attuned list with a Yes/No confirmation

**Task (corrected):** world portals are for everyone. Attuning or using a portal opens a list of every portal the player has attuned; choosing one asks "Are you sure you want to teleport to …?"; Yes travels, No cancels. The Teleportation Tome is separate and lists only Oakhollow for regular players (every portal for moderators, unchanged from the previous entry).

**Change:** `src/ui/teleport.js` adds `mountPortalList` (attuned portals only; the portal you stand at shows "You are here" and is disabled; Yes/No confirmation; Yes travels once to the portal's arrival point). `src/main.js`: `attunePortal` attunes for everyone again and opens the new list (`openPortalList`); portal label "F · attune" / "F · travel". `src/ui/hud.js`: 'portals' panel. `src/style.css`: disabled row and Yes/No row. Test added to `tests/mg-input.test.js`.

**Verification:** `npm test` 1275/1275; `npm run build` passed; `node server/scripts/smoke.mjs` ok. Real game in headless Chromium (dev guest, regular player): F at Oasis portal attuned it and opened the list; F at Glimmerfrost attuned it and listed both (Glimmerfrost "You are here"); choosing Oasis asked the question; No left the player in place and returned to the list; Yes moved them from Glimmerfrost (484, -230) to Oasis (50, 458) and closed the window; the tome then listed only Oakhollow. No page errors. Screenshots reviewed.

**Not enforced on the server:** as before, the World 1 server accepts a landing at any portal or Oakhollow and does not check attunement or staff role.

**Commit / deploy:** committed and pushed on `ccr-d039e19a-ie5asf`; not merged, not deployed.

## 2026-12-05 16:10 UTC — Custom referral codes, unique World 1 names with a live check, one referrals list

**Task:** players can choose their own referral code (no two alike); no two World 1 characters share a name, and character creation says whether a typed name is taken; remove the second "Your referrals" list at the bottom of the referral page. Merge and publish without asking.

**Change:**
- Migration `20261206000000_custom_referral_codes_unique_names.sql`: referral codes may be 4–16 letters/digits (stored upper-case, so the existing unique column makes them unique regardless of case); `claim_referral` accepts them. New `hunter_name_reservations` table and `hunter_name_status` / `reserve_hunter_name` / `release_hunter_name` (service_role only). A name is taken when another account's World 1 character has it (`characters`, case-insensitive) or another account holds it (30 days). The `characters_name_lower_idx` unique index stays the final guard.
- `membership` edge function: ops `referral-code` (`check: true` only checks) and `name-check` / `name-reserve` / `name-release`. Shared helpers `_shared/referrals.js` (`customReferralCodeProblem`) and `_shared/hunterNames.js` (name rules + the account's own World 1 record ids, same derivation as `server/persistence/ids.js`).
- Referral page: "Customize code" with a live availability check; bottom referrals list removed (the "Hunters referred" card stays). Gate Pass referral texts no longer say "8-letter".
- Character creation (`src/ui/charselect.js`, `index.html`): signed-in accounts see "<name> is available." / "That name is already taken in World 1." shortly after typing; Create Hunter reserves the name first and stops if it is taken; deleting a character releases its name. If the service is unreachable creation continues (World 1 still refuses a duplicate on entry).

**Verification:** `npm test` 1280/1280 (new `tests/unique-hunter-names.test.js`, referral tests extended); `npm run build` passed; `node server/scripts/smoke.mjs` ok. Migration run on a local Postgres 16 with stub tables: own name available, another account's name taken (any case), invalid name refused, reservation blocks a second account, release frees it, expired reservation can be taken, custom code claimable, duplicate code rejected by the unique constraint, lower-case code rejected by the check. Headless Chromium (membership answers stubbed): referral page — no bottom list, too-short/taken/available messages, saving updates code and link; character creation — "Bram" taken, "Lady Ash" available, Create blocked for "bram", created "Lady Ash". No page errors. Screenshots reviewed.

**Not verified:** guests (no account) get no live check; their names are still refused by World 1 on entry if taken.

**Deploy (16:40 UTC):** migration `custom_referral_codes_unique_names` applied to production Supabase; `membership` edge function v18 deployed. Live checks: function answers (401 for a bad sign-in, so it boots); `hunter_name_status` on production returns taken for another account's existing hunter name (different case), available for the owner and for an unused name.

## 2026-12-05 — Published PR 434 (Tasks O, P, Q)
- Merged `origin/main` into `ccr-81a4e261-p4hmfr`. It brought in Enchanting, the two-handed sword resculpt and the walk/run work. Conflicts were only in the agent logs; both sides were kept.
- Re-verified after the merge:
  - `npx vite build`: ok.
  - `npm test`: 1054/1054.
  - Server tests 120/120. Smoke ok.
  - Browser: the forge at Smithing 20 and the Catalog's Smithing-locked cards, with no page errors.
- PR 434: CI `test-and-build` and `verify` passed. Merged as 799a5084.
- Render deploy `dep-dc9puc0u01pc73avpvcg` for 799a5084: live.
- Supabase `admin` edge function redeployed (version 12) from the repo files. Its `statBounds.js` now keeps `reqSmith` and the gear bonus fields; version 11 had neither, so bonus edits were also being dropped on save. Unauthenticated POST returns 401 (expected).
- No migration was needed. `world_reward_varkarn_drops` and `world_reward_casindora_drops` were already applied.
- Not checked: loading monstergate.online from this container (the network policy blocks the host).

## 2026-12-05 08:20 UTC — Task R: hunter elbows, knees and thighs; lively character select
- **Elbows** (`src/entities/hunterElbows.js`, new; `player.js`, `remote.js`, `hunterArms.js`):
  - Free arms hang with a soft bend that breathes.
  - Melee swings keep the elbows loaded and straighten only on the contact frame.
  - On two-handed weapons the lead hand draws the second grip within about 93% of the support arm's reach (`pullLeadGrip`), so the support elbow stays bent too. It is drawn again after chest clearance.
  - Measured (same body): support elbow about 40° through wind-up and recovery and about 20° at the hit, where it was 4-15°. Local and other players match within a few degrees.
- **Other players' arms:** `RemoteHunter` now eases its arms from its own stored pose, not from the joints. This fixes IK corrections piling up over frames.
- **Knees and thighs** (`hunterGait.js`):
  - More knee give under load.
  - The thigh drives forward with the folding knee late in the swing: about 41° forward at a walk and 59° at a run, with the knee up to about 90°.
  - Standing knees stay soft, a little more with a weapon out.
- **Character select and create** (`src/entities/hunterIdle.js`, new; `src/world/camp.js`):
  - Each hunter breathes and shifts its weight from leg to leg; the pelvis slides and drops and the chest counters.
  - Knees and elbows stay soft, and the weapon arm is bent and hefts the weapon now and then.
  - The head glances around, meets the camera, looks down at the weapon or the ground, and stretches the neck now and then.
- **Tests:** `tests/hunter-idle.test.js` (new).
- **Verification:**
  - `npx vite build`: ok.
  - `npm test`: 1055/1055.
  - Server tests: 120/120.
  - `node server/scripts/smoke.mjs`: ok.
  - Headless Chromium on the dev server: close-ups of the character-select lineup over about 6 s show head turns, weight shifts and bent arms, with no page errors. Side frames of a greatsword walk, run and swing show the knee fold and the thigh drive.
- **Not verified:**
  - Motion at real frame rate (judged from still frames).
  - Two real clients side by side on World 1.
  - The live site.
  - Movement, attack, evade, quest and village by hand in a full play-through; covered by tests and frames only.
- **Commit / deploy:** committed and pushed on `ccr-81a4e261-p4hmfr`. Not merged, not deployed.

## 2026-12-05 UTC — Task S: Game Menu and Options window
- **Game Menu** (settings button, T): a short list in the runestone theme. It holds Options, Catalog, World Creator (moderators only), Keybindings, Account & Wallet, Fullscreen, Character Select, Log Out and Return to Game, with a footer showing the player and the build.
- **Options** (`src/ui/options.js`, `src/ui/options.css`, new):
  - Game and Account tabs, a search box and a category sidebar. Pages:
    - System: Audio, Graphics.
    - Gameplay: Controls, Interface, World, Keybindings.
    - Account: Account, Wallet, Session.
    - Debug: only with `?debug=1`.
  - Each page has a Defaults button. The footer has Game Menu (back) and Close; Escape steps back to the Game Menu.
  - All the old settings are kept. Connecting a Klever wallet now lives under Account → Wallet.
- **Keybindings** (`src/engine/keybinds.js`, new; `input.js`):
  - A Command / Key 1 / Key 2 table. Click a key, press a new one; a key taken from another command is named.
  - Buttons: Reset to Default, Unbind Key, Okay, Cancel.
  - Saved per browser in `localStorage` as changes from the defaults. Escape and Tab cannot be bound.
  - The menu column's key hints follow the bindings.
- **Audio:** new master volume slider; sound on/off and volume are remembered (`localStorage`). No server or database change.
- **Tests:** `tests/keybinds.test.js` (new, 7). 13 source-grep tests now read `options.js` too.
- **Verification:**
  - `npx vite build`: ok.
  - `npm test`: 1062/1062.
  - Server tests: 120/120.
  - `node server/scripts/smoke.mjs`: ok.
  - Headless Chromium, desktop 1280×800 and phone 390×844:
    - Game Menu, every Options page, search, Account and Wallet.
    - Rebinding Move forward key 2 to O worked live and was saved.
    - Real key presses: W moves, J attacks, Space rolls, T opens the Game Menu, Esc closes, Q opens the quest log.
    - After rebinding, O moves and W no longer does.
    - No page errors.
- **Not verified:**
  - Signed-in email account wallet connect flow (needs a real account; the existing `mountWalletSettings` is reused unchanged).
  - Touch rebinding (touch has no keys; shows a note).
  - Village interactions and quest progress by hand (unchanged code; covered by tests).
  - The live site.
- **Commit / deploy:** committed and pushed on `ccr-81a4e261-p4hmfr`. Not merged, not deployed.

## 2026-12-05 UTC — Task T: complete quest system
- **Task:** rebuild the quests from the ground up: 100 story quests over both continents, complete class lines, a line per skill, fair gold and XP.
- **What changed:**
  - Story: 100 quests in 10 acts of 10 (`src/data/story/`), Oakhollow to the closing of the Gate; the 17 shipped story quests keep their ids and sit inside the acts. 84 places visited, every den entered, every World 1 monster hunted.
  - Class lines: 17 quests each for Warrior, Ranger, Mage and Paladin, level 1 to 90 (`src/data/classQuests.js`, `src/data/classLate/`).
  - Skill lines: 10 quests each for mining, smithing, cooking, woodcutting, firemaking, fletching and enchanting, 11 for fishing (`src/data/skillQuests/`). 249 quests in all.
  - Rewards are computed from quest level and length (`src/data/questRewards.js`); quests now pay XP as well as gold; skill quests pay XP in their own skill.
  - Engine: new step kinds (`skill`, `level`, `act`), a shared place registry (`src/data/questPlaces.js`), act hooks for equipping, buying, smelting, forging, fletching, fires, cooking, enchanting, banking, bounties, sailing, rifts and Exchange listings. Journal window has a line filter and shows level and reward.
  - World 1 server: 349 overworld monster posts on both continents (`server/overworld-posts.js`) and 11 new monster types, so quest hunts exist online. 475 server monsters.
  - Changed requirements on shipped quests: the Gilantre errands need `road-east`; `keepassault` needs `ashen-road`. Story quests from level 10 open at 80% of their level.
- **Verification (all run):**
  - `npx vite build`: built.
  - `npm test`: 1070 pass, 0 fail. Includes a walk of every quest to its reward for each class, and reward fairness checks.
  - `cd server && npm test`: 120 pass, 0 fail.
  - `node server/scripts/smoke.mjs`: ok.
  - Local World 1 server, headless Chromium, signed-in test hunter: six server orc scouts stood at the Brookside camp; three killed through the normal attack path; "Smoke over Brookside" read 3 of 6 with its journal pages. Journal window opened with the story and skill filters; no page errors.
- **Not verified:**
  - A full hand play-through of the 249 quests (covered by the automated walk only).
  - Kills of the other new server monster types on World 1 (same code path as the orc scouts).
  - Movement, evade and village interactions by hand (code unchanged; tests pass).
  - The live site.
- **Known limits:** `light` and `cook` steps cannot check where the hunter stands. No quest uses buying from the Exchange, since it needs another hunter's listing. The broker "Odila Vane" shares Edrik Vane's surname; not yet explained in the story.
- **Commit / deploy:** committed and pushed on `ccr-81a4e261-p4hmfr`. Not merged, not deployed.

## 2026-12-05 hunters start as their chosen class; admin dashboard tracks every purchase (KLV, CRO, SOL)
- Unsworn: `Roster.migrate()` and the legacy `loadRaw()` branch made classless hunters named after the account out of stray saves or a new account's server record (seen live in hunter_account_save_history). Both now adopt only a hunt that already has a class (`sworn()`); every new hunter comes from the create screen with the class picked there. Tests: tests/roster-new-account.test.js.
- Admin dashboard (Subscriptions tab and dashboard cards):
  - dollar totals: all sales and this month, split into Gate Pass and character slots;
  - one card per token (KLV, CRO, SOL) with real logos, token total and dollar value;
  - sales by month in USD across all tokens;
  - sold by product (Gate Pass 1/6/12 months, character slot);
  - a purchase log of every buy (time, product, token amount, USD, buyer hunter and email, explorer link);
  - a subscriber list (active or ended, paid or free pass, days left, total spent, last purchase).
  - The admin function now reads each payment's quote (USD price, term) and the buyer's email and hunter name.
- Verification: `npm test` 1276/1276; `npx vite build` ok; `node server/scripts/smoke.mjs` ok; local browser create-screen probe kept the Mage class into World 1.

## 2026-12-05 mage class improvement run (casts, cast animations, staffs / wands / books in hand)
- Branch `ccr-80cef709-3xdis5` first merged current main (99 commits) with the war staff commit kept; `tests/warstaffs.test.js` now names the nine resculpted staffs (main added six newer staffs with their own builders: Morrow, Bell, Velth, Skyr, Quag, Grim — not resculpted).
- Before: every mage skill played one of nine bare-hand arm poses; the staff or wand just rode in the fist, bolts left the chest, eight skills (Blink, Inferno, Blizzard, Storm Call, Arcane Missiles, Cataclysm, Absolute Zero, Tempest) borrowed another skill's animation and effect, and a spell book hung by the thigh.
- Cast animations (`src/entities/skillPoses.js`, `src/entities/player.js`): skill poses can now key the weapon (`lv` aim in the hunter's frame, `wp` pitch, `wy` turn, `wr` roll, `two` support hand). All 17 active mage skills have their own timeline, each with a `staff` version worked in both hands (lance thrust, side sweep, jab, ground sweep, spin and plant, sky call and slam, upward rip, leap and plant, whirl overhead, levitate and drop) and a wand version with the book arm raised. `skillPose(id, heldKind)` picks the version; other hunters' figures are Players too, so they play the same one for what they hold.
- Spells leave the focus (`src/systems/skillfx.js` `focusPos`, `spellMuzzle`, `atRelease`; `src/systems/skillcast.js`): Fireball, Frost Bolt, Spark and Arcane Missiles spawn at the staff head or wand tip on the release beat (0.09 s after the press, 0.06 s for Spark, on the effects clock so every screen agrees), held within 0.25 m of the line of fire and 0.95-1.45 m high. Chain Lightning's first arc starts at the focus. The cast flourish trail follows the staff head or wand tip instead of the hands.
- Own effects: Arcane Missiles (three staggered violet homing missiles, own flight look), Blink (fold, streak, unfold), Inferno (flame wall on the rim, rising spiral), Blizzard (sky call, falling sleet, ice on the rim), Absolute Zero (three rings of standing ice, white lock), Storm Call / Tempest / Meteor / Cataclysm (a line of power from the focus into the sky).
- Holding: a spell book beside a drawn wand is carried in the crook of the arm at the ribs, not hanging; the staff keeps both hands on it through every cast.
- Gameplay changes to note: bolt spells release 0.06-0.09 s after the press instead of on it; Arcane Missiles fire 0.11 s apart and home (2.4) instead of all at once in a fan; Tempest also draws a small thunderclap ring at the caster (looks only). Costs, cooldowns, damage and ranges are unchanged.
- Verification (final tree): `npm test` 1285/1285 (new `tests/mage-casts.test.js`, 7 tests); `npm run build` ok; `node server/scripts/smoke.mjs` ok (two clients, move + chat in sync). `npm run test:persistence` not run: persistence untouched.
- Headless Chrome on the dev server, guest hunter, real effects against a live monster on level ground: all 17 skills with `budgestaff` and again with `budgewand` played their own animation and (Blink aside) damaged the monster; bolts left 2.0 m out with a staff and 1.6-1.7 m out with a wand, 1.1-1.45 m high; Blink moved 1.43 m (a well stood in the way). No page errors.
- Other players: a second hunter's figure on this screen (RemoteHunter + playRemoteSkillFx) cast Fireball, Meteor, Ice Nova and Arcane Missiles with a staff and Frost Bolt with a wand: same animation id, both hands on the staff (support weight 1), focus aimed, and looks-only shots (dmg 0) from their staff head / wand tip.
- Failure logged: the first play-through "missed" with Frost Bolt; the monster stood on a slope (harness), see failures.md.
- Not verified: two real browsers over the World 1 server watching each other; a real GPU frame rate; the other eight catalogue staffs and other wands in the play-through (one of each was used); feel at normal frame rate (the headless run is about 2 frames a second). Not merged, not deployed.
- Reflection (task end): two harness failures this session came from where the test monster stood (inside the staff's reach earlier, on a slope now). Proposal for the owner to approve: add a note to `agent-logs/team-workflow.md` that browser combat checks place the target on level ground at a stated range.

## 2026-12-05 UTC — Merge and publish: quest rebuild, menus, hunter movement, mage rework, admin purchase log
- Asked by the user: "merge and publish all upgrades and all of these chats".
- Merged into `ccr-81a4e261-p4hmfr`:
  - `origin/main` (96 commits: six Barrow Gate bosses, shared-world sweep, online only, gathering mirror, referrals, Tome/portals and more).
  - `claude/hunter-enchantment-system-dmd2ji` (admin purchase log and subscriber list; hunters start as their chosen class).
  - `ccr-80cef709-3xdis5` (nine war staffs resculpted; mage staff and wand casts).
  - `ccr-d039e19a-ie5asf` was already on main (PR 447); nothing to merge. Older November branches and open PRs left alone, as before.
- Conflicts and how they were settled:
  - `src/data/quests.js`: main's six boss quests (`barrow`, `belfry`, `briarheart`, `thunderhold`, `drownedfen`, `lastsheaf`) moved into `src/data/gateQuests.js` as a journal line "The Barrow Gates". Ids, steps, givers and `minLevel` kept; quest level 75-99, size 4; rewards now from level and size like every other quest. Boss halls added to `questPlaces.js`.
  - `src/entities/remote.js`: main's version kept (other hunters are now drawn by the Player code, so the elbow and knee work reaches them through `player.js`).
  - `src/entities/player.js`: both sides kept (imports; resting elbow bend plus the mage branch's book-in-the-crook pose).
  - `src/ui/hud.js` / `src/ui/options.js`: Game Menu kept; main's Refer & Earn added to it; Solo world button and the time skip removed from Options, as main did.
  - `server/content.js`, `src/engine/audio.js`, `src/main.js`: both sides kept.
  - Tests updated: den tests read boss quest places from `questPlaces.js`; the referral test finds the button in `options.js`; village hens are exempt from "every monster is hunted".
- Verified on the merged tree (all run):
  - `npx vite build`: ok.
  - `npm test`: 1311/1311.
  - `cd server && npm test`: 147/147. `node server/scripts/smoke.mjs`: ok.
  - `npm run test:persistence`: 41/41.
  - Local World 1 and headless Chromium (dev guest hunt, then a dev-token World 1 session): Game Menu shows Options, Catalog, Keybindings, Account & Wallet, Fullscreen, Character Select, Log Out; journal lists all five lines; three server orc scouts killed and "Smoke over Brookside" read 3 of 6. No page errors.

## 2026-12-06 UTC — Ranger rework: skills drawn and loosed on the bow, own animations and effects
- Asked by the user: "Now I want you to do the same thing for the hunter class" (after the mage run). Taken to mean the Ranger, the bow / pet / poison class; every player is called a hunter, and Ranger is the class the wording fits.
- Before (captured): every arrow skill pointed the empty left arm while the bow hung at the side, the string never moved, and the arrow appeared at the chest on the press. Eight skills borrowed another skill's animation and effect; Toxic Cloud threw the bow arm overhead; Disengage flew in the warrior's arms-high leap.
- Animation: skill timelines can now work the bow rig the basic shot uses (`aim`, `dw`, `pull`, `arw`, `dl` keys). The bow arm comes onto the line, the left hand draws the string to the anchor, a nocked arrow sits on it and is gone at the release. Each shot has its own stance: Poison Volley a canted snap shot, Multi-Shot the bow laid flat from a wide stance, Aimed Shot upright and held, Plague Arrow a deep lunge, Snipe on one knee, Heartseeker an over-draw that rocks the archer, Rain of Arrows aimed at the sky. Each also has a crossbow timeline (stock shouldered, support hand on the fore-end, kick on the trigger).
- Everything that is not a shot is done with the free left hand so the bow stays put: Toxic Cloud (underarm lob), Venom Burst (reach, close, rip), Blightstorm (arm hauled overhead and thrown down). Call of the Wild and The Wild Hunt raise the bow; Disengage tucks the legs and nocks the next arrow in the air.
- Skills: arrows leave the arrow rest (or the crossbow's nose) on the release beat keyed in the animation, on every screen: 0.13 s Poison Volley, 0.16 Multi-Shot, 0.18 Plague Arrow, 0.2 Aimed Shot and Rain of Arrows, 0.24 Snipe, 0.32 Heartseeker. Deadeye aim is still spent on the press. Rain of Arrows picks its ground on the press and starts raining at the release.
- Own effects: Multi-Shot (five-line fan, own arrows), Heartseeker (collapse on the arrowhead, red line, dust kick, own arrow), Rain of Arrows (signal shaft, closing mark, first flight), Disengage (dust and wake), Venom Burst (threads to the closing hand, burst column), Blightstorm (column, rings, spores), Call of the Wild (bow flare, ground wave to the pet), The Wild Hunt (shockwave, spectral streaks). Ranger shot effects start at the bow instead of the grip.
- Gameplay changes to note: arrow skills release 0.13-0.32 s after the press instead of on it (a short draw sound plays on the press); Heartseeker adds a small camera shake. Costs, cooldowns, damage, ranges and fan angles are unchanged.
- Verification (final tree, all run): `npm test` 1318/1318 (new `tests/ranger-casts.test.js`, 7 tests); `npm run build` ok; `node server/scripts/smoke.mjs` ok (two clients, move + chat in sync). `npm run test:persistence` not run: persistence untouched.
- Headless Chrome on the dev server, guest hunter, real effects against a live monster on level ground: all 17 skills with `budgebow`, `budgeshortbow` and `budgecrossbow` played their own animation; every damaging skill damaged the monster; arrows left 0.8-1.1 m out at bow height 0.15-0.35 s after the press; with the bows the string reached full draw (0.9-1.09) with the string hand on the nock (0.00 m) and the arrow shown; Disengage moved 2.68 m.
- Other players: a second hunter's figure on this screen (RemoteHunter + playRemoteSkillFx) played Aimed Shot, Multi-Shot, Rain of Arrows and Disengage with a longbow, Poison Volley with a shortbow and Heartseeker with a crossbow: same animation, string drawn and arrow nocked (both hands on the crossbow), looks-only arrows (dmg 0) leaving their bow after the release beat.
- Failure logged: the first play-through stopped on a harness mistake (only three of Multi-Shot's five arrows recorded), see failures.md.
- Not verified: two real browsers over the World 1 server watching each other; a real GPU frame rate and feel (the headless run is about 2 frames a second); bows other than the three used; the skills with a non-ranger weapon in hand (they play the bow timeline as a mime, unchanged shot origin).
- Commit and deployment: committed and pushed to `ccr-80cef709-3xdis5` (see git log). Not merged to main, not deployed.

## 2026-12-06 UTC — Paladin rework: own animations with sword-and-shield and two-hander, blows and bolts on the release beat, own effects
- Asked by the user: "Okay now do the same thing for the paladin" (after the mage and ranger runs).
- Before (captured): the 17 paladin skills shared five borrowed animations (heal, smite, cleave, guard, spin); a two-hander was swung in one hand; Smite and both hammers appeared at the chest on the press; melee skills hit on the press, before the swing; the hammers were holy bolts; six skills borrowed another skill's effect.
- Animation: every skill has its own timeline, and each has a two-hander variant with the support hand on the grip (`pose.heavy`, chosen by `skillPose` for two-handed melee families; the arm rig's second-grip now also serves heavy weapons and scythes during a cast). Avenger's Shield has no two-hander variant (the throw is the shield arm); Divine Ascension keeps the arms spread. Lay on Hands and Guardian of Light plant the sword point-down (one hand) or hold the greatsword upright in salute (two hands). The shield stays on the arm throughout.
- Skills: Smite, Hammer of Justice and Hammer of Wrath leave the weapon on the release beat (0.1 / 0.12 / 0.2 s); Avenger's Shield leaves the shield hand at 0.1 s; Crusader Strike, Judgment and Lightbringer's Verdict land at 0.1 / 0.17 / 0.3 s, when the blade arrives, instead of on the press. Costs, cooldowns, damage and ranges unchanged.
- Own effects: the two hammers are tumbling hammers with their own impacts; Holy Nova, Retribution Aura, Blessing of Might, Divine Ascension, Lightbringer's Verdict and Guardian of Light each have their own effect; Smite starts at the weapon tip.
- Verification (final tree, all run): `npm test` 1324/1324 (new `tests/paladin-casts.test.js`, 6 tests); `npm run build` ok; `node server/scripts/smoke.mjs` ok (two clients, move + chat in sync). `npm run test:persistence` not run: persistence untouched.
- Headless Chrome on the dev server, guest hunter, live monster on level ground: all 17 skills with `ironsword` + `budgeshield` and with `coppergreatsword` played their own animation; every damaging skill damaged the monster; bolts and hammers left 1.8-1.9 m out 0.1-0.2 s after the press; melee skills hit at 0.1 / 0.2 / 0.3 s; with the greatsword the support hand was on the grip (weight 1) for all but Avenger's Shield and Divine Ascension.
- Other players: a second hunter's figure on this screen (RemoteHunter + playRemoteSkillFx) played Smite and Hammer of Wrath with a sword, Judgment, Lightbringer's Verdict and Hammer of Justice with a greatsword (both hands on it) and Divine Ascension: same animations, looks-only shots (dmg 0). On one slow frame the remote Hammer of Wrath started from the chest point instead of the weapon (the muzzle's fallback).
- Failures logged: four, see failures.md (a unit-test stub, two play-through misses, an over-strict remote timing check).
- Not verified: two real browsers over the World 1 server watching each other; a real GPU frame rate and feel (the headless run is about 2 frames a second); weapons other than the two used (one-handed hammers and maces play the one-handed timeline).
- Commit and deployment: committed and pushed to `ccr-80cef709-3xdis5` (see git log). Not merged to main, not deployed.

## 2026-12-06 UTC — Published: PR 448
- PR 448 (`ccr-81a4e261-p4hmfr` → `main`) merged as `1c6a028d`. CI passed before merge: test-and-build, verify, verify-xp-persistence.
- GitHub Pages: "Build and publish" succeeded for `1c6a028d` (gh-pages commit `5730f3ff`). "World 1 production verification" for `1c6a028d` succeeded.
- Render World 1 (`monster-gate-world-1`): deploy `dep-dcaa40ou01pc73ce7h50` for `1c6a028d` is live (started 23:45, live 23:47 UTC on 12-05).
- Supabase: every migration in the repo is already applied; none needed. `admin` edge function deployed as version 15 (purchase log and subscriber list). A POST without credentials returns 401.
- Not checked: the live site was not loaded in a browser from this container; the checks above are CI, the Pages and production-verification workflows, and the Render and Supabase status.
- Older November branches and open PRs left alone.

## 2026-12-06 UTC — Health after the Stamina update; stronger potions
- User report: "I keep starting with 28 health even though my character has 468"; make everything health-related fit "10 health for every Stamina level"; potions give too little.
- Cause (live data): the hunter's saved health was 28 (20 base + 8 gear: full health before the update). It is restored on entry as `min(max, saved)` and health never mends by itself, so every sign-in started at 28 of 468.
- Changes:
  - Entering the world (sign-in or Character Select) starts the hunter at full health. A newer copy of the hunt adopted mid-hunt still keeps its health. No save format change.
  - `src/data/healing.js`: `scaleHeal(n, maxHp)`: a heal of n mends n per 100 max health, never less than n. Used by health potions, food, Lay on Hands, Faith Shield (cast heal and its per-blow mend), Holy Nova and Consecration (all through `holyHeal`), Sanctuary block heal, Regeneration/Eternity enchantments, pet bite heals, Bloodthirst, and the health heart pickup (whose float text now shows what it healed). Heals that are a share of damage dealt (Smite, leech, Avatar, Titan, phoenix, rare procs, Divine Ascension) already grow and are unchanged; Smite is no longer grown twice.
  - Potions: Small 8→20, Medium 16→35, Large 28→50, Great 40→75 (per 100 max health). At 468 max: 94 / 164 / 234 / 351. Prices unchanged.
  - Food and potion descriptions, bag text and item cards say the share; the bag shows the amount for the hunter's own max.
  - A heal on another hunter: cap raised from a flat 60 to 60 or 60% of the healed hunter's max, on World 1 (`server/world.js`) and on the client; heals on another hunter are sized for that hunter's max.
  - Other hunters' health bars: the 999 limit raised to 5000, matching World 1 and the save cap.
- Verified (all run): `npm test` 1317/1317 (new `tests/health-scaling.test.js`; `tests/potions.test.js` updated to the new strengths); `npx vite build` ok; `cd server && npm test` 147/147; `node server/scripts/smoke.mjs` ok. Browser on local World 1 (attached): a hunter with Stamina 45 and saved health 28 entered at 460/460 (no gear on the test hunter); a mid-hunt restore kept 28; a Small potion took 100 → 192 and the HUD read "192 / 460". Unattached run: Small 92, Medium 161, Large 230, Great 345, Cooked sturgeon 166 at 460 max. No page errors. `npm run test:persistence` not run: no persistence code or save format changed.
- Not changed: gear max-health bonuses (+4 to +16) and monster damage were not rescaled to the larger pool; left for the user to decide.

## 2026-12-06 UTC — Mining: loot card back, rocks wait by ore level
- User report: mined ore arrives but the loot card (3D item, name and amount on the left) does not show; a mined rock comes straight back; the wait should grow with the ore.
- Cause: when the World 1 link was not ready (`g.mmo.marketReady` false), mining, woodcutting and fishing were settled on the hunter's own screen: the good was bagged with no loot card and World 1 never knew, so its next node update showed the rock ready again. The World 1 path itself already showed the card and held each rock for its time.
- Changes:
  - `src/systems/gather.js`: `gatherMode()`: World 1 settles every stroke; a signed-in hunt whose link is not ready gets "Reconnecting to World 1…" and nothing is granted; only the developer-only local hunt (`localHunt()`) gathers locally, and it now shows the loot card too.
  - One ore wait table: World 1's `NODE_RESPAWN` reads each rock's `respawn` (`src/data/metals.js`), which now matches what World 1 used: copper 11 s, iron 16, coal 22, mithril 36, adamite 48, rune 50, titanium 60, platinum 70, dragonite 90.
  - `tests/mining-world1.test.js`.
- Verified (all run): `npm test` 1319/1319; `cd server && npm test` 147/147; `npx vite build` ok; `node server/scripts/smoke.mjs` ok. Browser on a local World 1, real swing at the Greyrock Pit: "Copper ore x 1" card shown, the rock down for 11.2 s; with the World 1 link closed mid-hunt: no ore, the rock stayed, "Reconnecting to World 1…" shown. No page errors.
- Not known: why the user's World 1 link was not ready while mining; the new toast will show when it happens.

## 2026-12-06 UTC — Logout works when the World 1 link is down
- User report: the World 1 connection dropped and the game would not log out.
- Cause: a signed-in logout on World 1 required World 1 to confirm the logout spot; with the link down (or held after another login, a refused sign-in, or a World 1 restart) that confirmation always failed and logout stayed blocked ("World 1 could not confirm your location. Wait for it to reconnect, then retry logout.").
- Change: `mmo.waitForWorld(ms)` (`src/net/mmo.js`) waits up to 6 s for the link to come back, and gives up at once when it is held and cannot come back by itself. `signOut` (`src/main.js`) confirms the spot with World 1 whenever it is reachable, as before; when it is not, logout goes on (World 1 already saves the hunter's spot when a link closes: `drop()` → `persistPose`). A World 1 that is reachable but refuses or does not answer the save still asks for a retry. The account cloud save is unchanged.
- Verified (all run): `npm test` 1323/1323 (new `tests/logout-offline.test.js`; `tests/logout-save-order.test.js` updated); `cd server && npm test` 147/147; `npx vite build` ok; `node server/scripts/smoke.mjs` ok. Browser on a local World 1, email-account session (cloud step held to its "guild refused" path): link held after another login → logged out at once; link dropped with World 1 gone → logged out after the 6 s wait; link up → World 1 confirmed the spot, logged out in 0.7 s. Same check on the old code with the link held: still signed in. No page errors.
- `npm run test:persistence` not run: no save format or persistence code changed.
- Not live: on branch `ccr-81a4e261-p4hmfr` with the health and mining fixes; merge and publish wait for the user.

## 2026-12-06 UTC — Merge and publish: ranger and paladin reworks
- Asked by the user: "Merge and publish".
- `ccr-80cef709-3xdis5` was current main plus the ranger (4fdcf441) and paladin (760dec85) commits; no conflicts.
- PR 449: CI `test-and-build` and `verify` passed. Merged as b154e135.
- GitHub Pages "Build and publish GitHub Pages" for b154e135: success. "World 1 production verification" for b154e135: success.
- Render deploy `dep-dcad1le8bjmc739mu010` for b154e135: live (03:06 UTC; Render deploys here are API-triggered).
- `npm test` on the merged tree: 1324/1324.
- No migration or edge function changes in this merge.
- Not checked: loading monstergate.online from this container (the network policy blocks the host).

## 2026-12-06 UTC — Server, logout/save, character list and gear report: investigation and keep-awake fix
- Asked by the user: "Having server issues and log out and save issues as well as characters not displaying at character login and gear disappearing figure out what's going on fix it and publish it live".
- Found (evidence):
  - World 1 (Render `monster-gate-world-1`) is on the free plan, which sleeps after ~15 min without traffic; a cold start takes 30-60 s, during which the World 1 link fails or hangs and logout could not confirm the spot. The GitHub keep-awake workflow (`*/10 * * * *`) ran only ~3 times a day (runs 2026-12-03 18h, 12-04 09h/18h, 12-05 01h/09h/18h, 12-06 00h); Render metrics show no instance from ~16:30 to 23:45 on 12-05 and 13 instance replacements in 24 h.
  - Every commit to main redeploys and restarts World 1, disconnecting everyone: 7 deploys in 24 h, two of them 10 minutes apart tonight (PR 449 at 03:04, PR 450 at 03:15). Logins at 03:12 and 03:18-03:20 followed those restarts.
  - A player's browser crashed while loading the world at 03:20 (`RangeError: Array buffer allocation failed`, `src/world/ring.js` makeTile via `world.js` generateRing, mapped with the matching production bundle `index-C7ao0T1K.js`). The whole world (68 land tiles, ~3,900 geometries) is built on page load: ~1.65 GB of buffers kept after load (headless Chromium, after GC), ~2 GB peak; the 2026-12-04 build was ~1.6 GB, so this has grown gradually.
  - Stored saves are intact: every account's characters are in `hunter_accounts`, all hunter-function calls since 02:50 returned 200, no refused (409) saves since 2026-12-05 10:30, and no owned gear (`crafted`) dropped between stored saves in 72 h (only in refused saves, which were never stored). The one "lost" shield (Alm, 03:15) is still owned; it was unequipped by a two-handed hammer.
  - World 1's own `characters` rows hold a stale copy (e.g. Alm: no armor/weapon, 21,831 gold vs 57,926 in the account). On join World 1 shows that copy until the client's gear report and the roster refresh arrive; it is not written back to the account.
  - Character select renders all characters with their gear in the current code (dev server, four characters, paladin in Volcanum gear).
- Fixed and live: migration `20261206034603_keep_world1_awake.sql` (pg_cron + pg_net) pings World 1 `/healthz` every 5 minutes from the database. Applied to production Supabase; runs at 03:50 and 03:55 UTC returned 200 (`build 217be3ffbe04`, 1 player).
- Not fixed (needs a decision or a larger change): load memory (build only the lands near the hunter, or free far land geometry); World 1 restarting on every deploy (paid plan / deploy only server changes / deploy at quiet times); the stale World 1 character rows.
- Not verified: the user's own device and account (no reproduction details); loading monstergate.online from this container (blocked).
- Verification: see the commit for this entry.

## 2026-12-06 — World 1 character records hold the real gear, look and gold; no gold ceiling
**Task (user):** "World 1's own character records are stale… Alm with no gear and 21,831 gold against 57,926 in the account save." Then: "there is only supposed to be world one… everything should be accurate as it is in world 1 and there's no cap on how much gold a player can have they should have how much they earned".
**Root causes:**
- Gear and look: World 1 wrote back the gear its record already held (loaded at join), never the gear from the account save or the live gear report. The save also dropped any worn piece not in the record's `crafted` list (Alm's record knew 1 of 28 pieces), and `armor` was merged slot by slot, so a slot taken off never cleared.
- Gold: only World 1's own rewards, the Exchange and trades reached the record. Gold earned in the hunter's game (quests, bounties, merchant sales, pickups) never did. Trainer and stable fees were not mirrored as spending. The charter fare was taken twice (World 1 debits it; the client then reported it as spending again). Spending while World 1 was out of reach was dropped. Gold was capped at 1,000,000 in SQL, the server and trades, and truncated to 32 bits on the client.
**Change:**
- `server/world.js`: the account save's weapon, armor and look are kept on the session and so written to the record; the live gear report wins once it arrives; the join snapshot is marked `join: true`.
- `server/persistence/schema.js`: worn gear need not be in `crafted` (looks only; trading still checks ownership); `armor` is replaced, not merged; `MAX_GOLD = Number.MAX_SAFE_INTEGER`; gold column no longer `| 0`.
- `server/market.js` + `server/persistence/market.js`: new `inv_earn` → `op_earn` → store `earn` (memory, and SQL `inventory_earn`); balance caps removed from spend, collect and trades.
- `src/systems/progress.js` (`goldAmount`, `onEarn`, trainer/stable spends), `src/main.js` (earn mirror, `worldGold` for gold World 1 paid itself, join catch-up), `src/net/mmo.js` (earn batch; spend/earn kept until World 1 is reachable; snapshot read with what is unsent), `src/ui/voyage.js` (fare not taken twice), `src/data/trade.js` (no trade gold ceiling).
- Migration `20261206044704_uncapped_gold_and_earn_mirror.sql` (applied to production 2026-12-06, version 20261206044704; column bigint and no balance cap in the 8 functions checked after): `characters.gold` → bigint; the 7 gold functions rewritten in place, each edit asserted; `inventory_earn` (service role only).
- Tests: `server/tests/worldRecords.test.js` (3), `tests/gold-purse.test.js` (3), one in `tests/mmo-client.test.js`, two trade tests updated and one added, persistence import test updated.
**Verification:** `npm run build` ok; `npm test` 1344/1344; `npm run test:persistence` 41/41; `node server/scripts/smoke.mjs` ok. Migration dry run on production inside a transaction that raised on purpose: column bigint, no 1,000,000 balance cap or integer gold cast left in the 7 functions, privileges unchanged; afterwards the column was still integer and `inventory_earn` absent (rolled back). Browser (dev server, guest, Playwright + swiftshader): +2,500,000 reported as earned, -500,000 as spent, a World 1 reward and an Exchange payment not reported back, the join snapshot (gold 0) reported the whole 2,000,800 gap, the purse and HUD read 2,000,800, the hunter walked and the attack and evade keys ran with 0 page errors.
**Not verified:** attack and evade by hand beyond pressing the keys; quest and village checks were covered by the tests only; the two-player join view was covered by the server test only.
**Limits (told to the user):** earned gold is the hunter's own game's word, as the account save already was; the admin edit tool still limits a gold edit to 1,000,000; listing prices keep their 1,000,000 limit; the record's owned-gear list is still only what World 1 has seen.
**Deployment (2026-12-06):** PR #452 merged as `fc717c28`. GitHub Pages "Build and publish" and "World 1 production verification" both succeeded. Render did not start a World 1 deploy on its own within ~6 minutes (auto-deploy is on), so it was triggered by API (`dep-dcaeku3rjlhs739nisq0`); `/healthz` reports build `fc717c28395e` and the start log shows no errors. One-time backfill in production (SQL): the six World 1 records with a single matching account character now carry that character's worn armor, weapon and look, and gold raised to the account save's figure where the record was lower (Alm 99,488 → 134,230; Machine 98,807 → 109,653; Enforcer 600 → 1,793). Coinkinng's record (10,047) is above the account save (2,362) and was left as is. Alm was backfilled after World 1 showed 0 players. The backfilled records pass `sanitizeState` unchanged.
**Not verified live:** a real signed-in join against production (no account in this container); the earn mirror on production was checked through the tests and the browser check only.

## 2026-12-06 — Smithy smelts with a full bag
**Task (user):** "Even though I have ore the smith it's not letting me smith the bars the button is greyed out find out why and fix it".
**Root cause:** the bag was full (Machine: 42/40). One bar needed a new bar slot while its ore kept its slot, and `smeltCan` stopped at that first count instead of trying the whole batch, which fits. The button then read "Need ore".
**Change:** `src/systems/progress.js`: `smeltHave`, `smeltFits`; `smeltCan` returns the largest batch that fits; `smeltLocked` returns 'bag' when ore is there but nothing fits; `smelt(id, all, batch)` lets a step go ahead when the rest of its batch fits, and puts the bars in directly (room already checked) so no ore is used without its bar. `src/ui/smithy.js`: the queue passes how much of the batch is left; "Smelt 1" reads "Bag full" when one bar has no room; "Smelt all (N)" stays usable then. Tests: two in `tests/mg-metals.test.js`; `tests/mg-smithing-queue.test.js` pattern updated.
**Verification:** `npm test` 1346/1346; `npm run build` ok; `node server/scripts/smoke.mjs` ok. Machine's saved bag in `Progress`: copper 35 and iron 118 can smelt, all of it smelted, bag stays 42. Browser (dev server, guest, Playwright + swiftshader) with that bag and the real smithy panel code: "Bag full" (disabled) and "Smelt all (35)" (enabled); Smelt all turned 35 ore into 135 bars, bag 42, 0 page errors.
**Not verified:** the panel did not appear in the screenshot (state read from the page instead); a cancelled Smelt all can leave the bag a slot over full until the player makes room (allowed by the existing over-full rule).


## 2026-12-06 UTC — Published: PR 450 (health, mining, logout)
- Merged latest `main` (PR 449, paladin and ranger rework) into `ccr-81a4e261-p4hmfr` first; only the agent logs conflicted (both sides kept). No heal code came in from main. On the merged tree: `npm test` 1336/1336, `cd server && npm test` 147/147, `npx vite build` ok, `node server/scripts/smoke.mjs` ok.
- PR 450 CI passed (test-and-build, verify, verify-xp-persistence; Supabase Preview skipped) and was merged as `217be3ff`.
- GitHub Pages: "Build and publish GitHub Pages" and "World 1 production verification" succeeded for `217be3ff`.
- Render World 1: deploy `dep-dcad6e8u01pc73cnn7cg` live at 03:16:43 UTC; `/healthz` returns `ok: true`, build `217be3ffbe04`.
- No database migration and no edge function change.
- Not checked: monstergate.online was not loaded from this container (the egress proxy refuses the host).

## 2026-12-06 UTC — Gear and monster damage fit the larger health pools; dragonite 3-5 min
- User request: "make dragonite 3-5 minutes and rescale gear and monsters".
- Dragonite: a mined dragonite rock now waits 3 to 5 minutes on World 1, picked fresh each time (`respawn: 180`, `respawnMax: 300` in `src/data/specialOres.js`; World 1 `NODE_RESPAWN_MAX`, `nodeRandom`). Other ores unchanged.
- Gear and talents: every flat max-health bonus ×10 (one old point of health counts as one Stamina level): armor pieces and necklaces, metal and monster set bonuses, capes, enchantments (cap 16 → 160), and every talent that adds health (in data and in `skillcast.js`). Descriptions updated; the old "(N hearts)" wording removed.
- Monsters: every World 1 blow (ordinary, special, falling spike) is multiplied by `monsterDamageScale(level)` = (20 + 10·(L−1)) / (20 + (L−1)/2), L = monster level capped at 99, before armor and Defense (`src/data/combatStats.js`, `server/world.js` `hurtByMonster`). A fight takes about as many blows to lose as before the Stamina update: level 1 ×1 (slime still 2), level 3 ×1.9, level 15 ×5.9, level 45 ×10.9, level 99+ ×14.5. The bestiary's Attack shows the scaled blow. Admin monster overrides still apply (their levels feed the scale).
- Not changed: PvP damage between hunters; the developer-only local hunt (client-side monster AI) still uses unscaled blows.
- Verified (all run): `node --test --test-timeout=60000 tests/*.js server/tests/*.test.js` 1340/1340 plus new `server/tests/dragonite-wait.test.js` 1/1 (new `tests/balance-rescale.test.js`; world, cape and necklace tests updated); `cd server && npm test` 147/147; `npx vite build` ok; `node server/scripts/smoke.mjs` ok. Browser on a local World 1: Rimefur Mantle took a new hunter from 20 to 120 max health; a level-1 slime hit for 2, a level-3 boar for 6 (was 3), each confirmed by World 1's `monster_hit`. World 1 test: dragonite down 180 / 240 / 300 s for rolls 0 / 0.5 / 1. No page errors.
- No database or save format change. Not live: on branch `ccr-81a4e261-p4hmfr`.
**Publish (smithy fix, 2026-12-06):** PR #454 merged as `606afe11` with `[skip render]` (client only). Before merging, main (PR #453) was merged into the branch (conflicts only in the two agent logs, both sides kept); after the merge `npm test` 1351/1351, build ok, smoke ok. GitHub Pages "Build and publish" and "World 1 production verification" succeeded. World 1 stays on `0f4432b1` (main's latest server code, which already includes #452 and #453).

## 2026-12-06 — "World 1 is not connected" on entering World 1
**Task (user):** "Why am I seeing this message after I attempt to log into world one once I click world one I should just be automatically logged in and there should be no reason that world one is not connected right away find out what the problem is fix it so we never have this issue again" (screenshot: the hold card "World 1 is not connected / Your hunt is held until World 1 is back…").
**World 1 itself was up:** `/healthz` 200 in 0.47 s; Render events show only successful deploys (03:04, 03:15, 04:54, 05:06 UTC), no failures or restarts.
**Root cause (reproduced in a browser, before the fix):** the card was the game's own. The World 1 view starts as "offline" and stays so until the socket client reports to it. The client (`src/net/mmo.js`) and the view (`src/net/worldView.js`) were loaded on demand as two extra files after the hunt had started, so on every entry the hunt was "started + offline" until they arrived and the card, which treats offline as World 1 being down and shows at once, went up: 1.0 s, 5.3 s and 5.8 s in three entries on the page-opened-on-`?mmo=1` path the live site uses, and 1.1 to 4.0 s on the in-place path. If either file failed to load (for example a tab or cached page from before a publish, whose hashed files GitHub Pages has replaced) nothing ever connected, the card stayed for good, and "Reconnect now" did nothing because there was no client to retry.
**Change:**
- `src/main.js`: the view and the client are imported with the game (no separate files; the build no longer emits `worldView-*.js` / `mmo-*.js`, main bundle +80 kB). `mountOnlineClient` checks for a client and attaches in one step. `ensureOnlineClient` never rejects: a failure is logged, noted once to World 1's log, and resolves null.
- `src/net/worldHold.js`: a hunt with no connection of its own yet is "Joining World 1…", not "not connected" (`client`, `hasWorldClient`). While held without one the hold asks the game for it every 1.5 s by itself; after 10 s without one the card says "The game could not start its World 1 connection." with Reconnect, and Reconnect starts it.
- `src/net/mmo.js`: the signed-out refusal carries its reason ("Sign in to hunt online.") so it cannot read as an unexplained outage.
**Verification:** `npm test` 1354/1354 (3 new in `tests/mg-no-guest-entry.test.js`, one pin updated in `tests/world-view.test.js`); `npm run build` ok; `node server/scripts/smoke.mjs` ok. Browser (Playwright + swiftshader, local World 1, signed-in test account, membership answered locally), same probe as before the fix: dev server, 4 entries (first, back to camp and again, reload on the World 1 URL, camp and again) and 2 reload entries all joined with no "not connected" card; on the reload path the status is "connecting" in the same 15 ms sample as the hunt start. Production build (`vite preview` on `dist`): 3 reload entries joined the same way, one socket each. With the connection start forced to fail: "Joining World 1…" for 10 s, then the card with the reason, 10 automatic attempts, and it joined by itself 1.8 s after the fault was removed, nothing pressed.
**Not verified:** a real signed-in join against production (no account in this container); attack, evade, quest and village by hand (not touched; covered by the suite and the smoke script's move + chat); a real phone. Which of the two (slow load or failed load) the user hit could not be told from the screenshot; both are fixed.
**Limits:** a World 1 that is really down or asleep still holds the hunt, as "Waking World 1…" / "Connection lost", by design. World 1 restarts on every server deploy (about 1 to 2 minutes).

## 2026-12-06 — Enchanting: essence and disenchanting
**Task (user):** "Enchanting will cost essence and essence comes from disenchanting armor and weapons when a player disenchants a weapon or armor they should get a random amount of essence. There will be different types of essence and the different types will have a grade and the grade will depend on the level of the equipment the player disenchants. As enchantments get higher level they will require higher grade essence and more lower grade essence. The amount and grade will increase with the level of enchantment."
**Design (my reading, told to the user):** each type of essence is a grade: Faint (gear/enchant level 1-19), Lesser (20-39), Greater (40-59), Radiant (60-79), Celestial (80-99). They are bag items (stack 20, sellable: 3/8/20/45/100 gold).
- Gear level (`gearLevel`, `src/data/disenchant.js`): the Smithing level the piece needs (1-99, the same scale as Enchanting); a piece that is not forged takes its monster's best forged piece, then twice its wear requirement; starter gear is 1.
- Disenchanting (`Progress.disenchant`): the piece and any enchantment on it are gone; it gives 1-2 of its own grade (1-3 in the top half of the band) and 0-2 rising to 0-4 of the grade below, random, plus Enchanting XP (`disenchantXp`, 5 to 123). Worn pieces, the storage box, the carving knife and debug grants cannot be disenchanted. Essence is added even past a full bag (the piece's slot has just been freed).
- Binding costs essence instead of the gold reagent fee (`essenceCost`): its own grade, 1 rising to 4 within the band (Faint: 1 at level 1 to 5 at 19), plus the grade below from level 20, 4 rising to 14 at level 99. Examples: Sharpness (1) 1 Faint; Vampiric (16) 5 Faint; Thunderclap (30) 3 Lesser + 5 Faint; Godslayer (99) 4 Celestial + 14 Radiant. Learning at the trainer still costs gold.
**Change:** `src/data/enchanting.js` (grades, `essenceGrade`, `essenceCost`, `essenceText`; `applyGold` removed), new `src/data/disenchant.js`, `src/data/gathering.js` (essence goods), `src/systems/progress.js` (`enchantBlock`/`enchantGear` with essence, `disenchantBlock`, `disenchant`), `src/ui/enchanting.js` (essence pouch, essence cost pills, Disenchant with a confirm step, in the same action bar as Enchant), `src/ui/bag.js`, `src/style.css`, `src/world/gatherModels.js` (a crystal per grade), `src/data/questActs.js` (`disenchant` act), `src/data/skillQuests/enchanting.js` (new opening quest "What Is Left Over": disenchant one piece; "Steel Remembers" now requires it, and its lines say bindings cost essence).
**Verification:** `npm test` 1358/1358 (4 new in `tests/enchanting.test.js`, 2 updated for essence instead of gold); `node tests/quest-check.mjs` exit 0; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `cd server && npm test` 152/152. Browser (Playwright + swiftshader, signed-in test hunter on a local World 1): Enchanting window showed the pouch and "Level 49 gear. Breaking it down gives 1-2 Greater Essence and 0-3 Lesser Essence, and 63 Enchanting XP"; Disenchant asked "Destroy Darksycle Scythe for essence / Keep it"; the second click removed the scythe and gave random essence (runs: 1 Greater + 1 Lesser, 1 + 2, 2 + 3, 2 + 1) and 63 XP; Vitality then bound to a Budgescale Helm for 1 Faint Essence. First screenshot showed the Disenchant bar covering the Enchant button (both sticky); fixed by one shared action bar and re-checked.
**Not verified:** another player seeing anything (nothing here is drawn to others: disenchanting has no world effect); a real phone; balance in real play.
**Deploy note:** World 1 must be redeployed with this (no `[skip render]`): its records keep only bag items it knows (`server/persistence/schema.js` GOOD_IDS from `GOODS`). The admin edit tool does not list essence.

## 2026-12-06 — Ten legendary two-hand swords; metal bars in every monster gear recipe
**Task (user, with a reference picture of a broad single-edged slab sword):** "Using this as a reference for sword type only make me 10 legendary 2 hand swords made from parts from multiple boss monsters and make them very custom based on what monster parts they used. They should each have a proc effect. We also need to make it so all monster gear and weapons also take metal bars to make the level of metal bar should depend on the level of weapon or gear".
**The swords** (`src/data/legendSwords.js`, sculpts in `src/entities/greatswordsLegend.js`; all of the reference's type: broad single-edged slab, straight back, curved edge, engraved flat, blocky guard with a boss, long wrapped grip, heavy pommel). Name: bosses; damage; Smithing; proc.
- Winter Eclipse: Darksycle Dragon + Yeti King; 112; 90; Eclipse (bonus hit, deep chill, a mark that makes blows land harder, freezes what is close).
- Reaping Jaw: Grimthresh + T-Rex; 116; 92; Feeding Frenzy.
- Rotbriar: Velthra + Quagmaw; 116; 93; Rotbloom.
- Cinderstorm: Volcanum + Skyrend; 118; 94; Firestorm.
- Graveknell: Morrowgaunt + Bellwarden; 120; 95; Last Toll.
- Trenchbreaker: Grandiose + Varkarn; 126; 96; Crushing Depths.
- Boiling Tide: Volcanum + Grandiose; 120; 97; Scalding Geyser.
- Ossuary: Varkarn + Morrowgaunt + T-Rex; 124; 97; Bone Storm.
- Crowthorn: Skyrend + Velthra + Grimthresh; 118; 98; Murder of Storms.
- Gatefall: one core from each of the nine greater bosses; 132; 99; Gatefall (14% chance; the others 12%).
Each takes parts from every boss it names plus 10 bars (Gatefall 12) of its level's metal. They are forged at the Forge under a new "Legendary" group, shown once the hunter has met every boss of the sword; forging one takes 36 s. Gold name on the item card, "Forged from: ..." line, own swing trail, slash colours and icon.
**Procs:** kept in `RARE_PROCS` under the sword's id, so the existing check, World 1 relay and replay on other screens carry them with no new message; effects in `src/systems/rareProcs.js`.
**Bars:** every forged monster piece (443 pieces, plus the 10 swords) now takes bars besides its parts: the best metal whose Smithing level is at or below the piece's own (`barMetalFor`: copper 1, iron 15, steel 30, mithril 50, adamite 65, titanium 80, platinum 90, rune 92, dragonite 97), so a smith who can forge a piece can smelt its bars. Count by size: chest 3; legs, helm, shield 2; other armor 1; two-hand weapons 3, one-hand 2, wands 1. The 8 knight and orc hammers that already took bars are unchanged. Forge and catalog wording says "parts and bars".
**Also fixed (found by the two-player check, older than this task):** World 1 refused every message that tells other hunters a monster is burning, poisoned, slowed, marked or stunned ("Need protocol 1." on the sender's screen); see the failure log. The strength now travels as `s`.
**Verification (all run after the last change):** `npm test` 1370/1370 (new `tests/legend-swords.test.js`, 11 tests; nine gear test files and `tests/greatswords.test.js`, `tests/remote-flourish.test.js` updated); `cd server && npm test` 153/153 (one new: afflictions and a legendary proc between two sockets); `npm run build` ok; `node server/scripts/smoke.mjs` "smoke ok: two clients ... move + chat in sync, /healthz ok"; `node tests/quest-check.mjs` exit 0. Browser (Playwright + swiftshader, two signed-in test hunters on a local World 1): the Forge listed the ten swords under Legendary, Winter Eclipse with parts but "Platinum bar 0/10" read "Need parts and bars", Cinderstorm with everything read "Ready to forge" and was forged in 30 s through the button (all parts and the 10 rune bars spent, sword equipped); the second hunter saw the first holding Cinderstorm in two hands and saw the swing; all ten procs fired on the first screen arrived on the second (10 of 10 `hunter_fx` `rare`), drawn there, with no rejected frame and no page error on either. Sculpts: each renders, 60k to 75k triangles (existing greatswords 47k to 68k), nothing inside either fist.
**Not verified:** a proc rolled by a real hit in the browser (fired directly there; the roll at the sword's own chance is covered by a test); the ten swords each in hand in the browser (one was; all ten in the render harness); thumbnails in the Forge window (blank for a long time under the software renderer, old gear too; they draw when asked for directly); attack, evade, quest and village by hand beyond the swing above; a real phone; balance in real play.
**Persistence:** no schema or save format change (recipes and gear ids are data; World 1 learns the new gear ids from the shared catalog). `npm run test:persistence` not run.
**Deploy note:** not live; on branch `ccr-80cef709-3xdis5` with the two earlier unpublished commits. World 1 must be redeployed with it (no `[skip render]`): it shares the catalog (held weapon of each hunter) and the effect check. Until then an old World 1 drops the new procs and afflictions for other hunters, as it dropped afflictions before.
**Changes existing players will notice:** monster gear they have parts for now also needs bars.
**Commit:** `d2d3c6b3` on `ccr-80cef709-3xdis5`, pushed. Not merged, not deployed.


## 2026-12-06 UTC — Noreldin environment pass: every tile inspected, terrain and assets reworked
- **User request:** "Do inspection of every world tile in the Noreldin continent and improve all of our environment, environment assets and terrain visual details making them much more detailed and realistic looking fixing any issues you find."
- **Inspection:** all 52 built Noreldin tiles captured in a headless browser at midday (three ground views at game camera pitch and one aerial each), before and after. Second full run after the changes: 52/52 tiles, no page errors.
- **Bugs found and fixed:**
  - Sky-coloured triangles on stepped ground (seen on 3-4, 3-5, 4-3, 4-5, 4-6, 5-5, 6-2, 7-1, 7-3, 7-6, 7-8, 8-1, 8-3, 1-5, 1-6, 3-3): on a staircase the middle step welded its corner lower than the step above. `buildTerrainMeshes` now walls the gap along the shared edge.
  - White line along the top of every ledge: walls stand 0.04 outside the cell and left a slot beside the top face. The top course now leans back onto the edge.
  - Desert cacti, scrub and buttes were never drawn (`desertProps.js` took `hash % length` of a 0..1 hash, so every colour lookup missed); only stray accent voxels showed as thin green poles.
  - Snow-capped arctic snags and mossy grey rocks in the desert; replaced with bleached snags (same count and woodcutting type, so the same trees stand in the same places) and sandstone.
  - Furrows and brick turned per cell (basket-weave fields on 3-6, 7-5, 7-6).
  - One atlas tile stretched over tall rolled slopes (oasis cliffs, 4-8).
  - Windward Haven (8-1) huts were plain boxes under a flat cone; now voxel cottages.
- **Detail added:** world-space ground detail in the terrain shader (grain, clumps, patches; lush/dry grass, sand ripples, snow hollows), richer grass/dirt/snow/sand/gravel tiles, loose ground feathering into its neighbour (drawn mesh only), foliage shaded in clumps with a lit crown, softer autumn/maple colours, finer giant-tree crown (1/3 wu voxels), fuller tussocks, weathered rocks, surf as a thin line with broken lace.
- **Not changed (seen, left):** prop placement and collision; the land data (`top`, `tint`, heights); the path's tint blocks on Ashen Road (3-3); the sawtooth where the road crosses the oasis cliff (4-8); Southford's straight river channel; scattered farm plots on 7-5/7-6; white surf on small ponds.
- **Cost:** giant tree 11,136 → 23,296 vertices each; grass tuft 256 → 336; desert props now have their real geometry (cactus ~6,000 vertices). Frame rate was not measured (software renderer here).
- **Files:** `src/world/terrain.js`, `src/engine/materials.js`, `src/world/models.js`, `src/world/treeModels.js`, `src/world/desertProps.js`, `src/world/arcticModels.js`, `src/world/enrich.js`, `src/world/fishingVillage.js`, `src/world/world.js`, new `tests/noreldin-environment.test.js` (11 tests).
- **Verification (all run after the last source change):** `npm test` 1360/1360; `npm run build` ok; `node server/scripts/smoke.mjs` ok. The staircase test fails on the old mesh (57 sight lines through) and passes on the new.
- **Not verified:** `npm run test:shaders` was not run; the shader was exercised by the capture runs only (SwiftShader, no compile errors logged). No phone or iPad was tried. Attack, evade, quest progress and village interactions were not played by hand; the change touches drawing only, and the captures moved a hunter through every tile. The last terrain edit (wedge colour) was not re-captured.
- **Commit / deploy:** on branch `ccr-d039e19a-ie5asf`; not merged, not live. No database or server change.

## 2026-12-06 UTC — Published: PR 453 (gear health ×10, monster damage by level, dragonite 3-5 min)
- Merged latest `main` (PRs 451 and 452) into `ccr-81a4e261-p4hmfr` first; only the agent logs conflicted (both sides kept). Their migrations (`keep_world1_awake`, `uncapped_gold_and_earn_mirror`) were already applied in Supabase. On the merged tree: `node --test --test-timeout=60000 tests/*.js server/tests/*.test.js` 1349/1349, `cd server && npm test` 152/152, `npx vite build` ok, `node server/scripts/smoke.mjs` ok.
- PR 453 CI: test-and-build, verify and "Verify pull requests" passed; Supabase Preview skipped; verify-xp-persistence did not run (no persistence files changed). Merged as `0f4432b1`.
- GitHub Pages: "Build and publish GitHub Pages" and "World 1 production verification" succeeded for `0f4432b1`.
- Render World 1: deploy `dep-dcaeqr8u01pc73ct73ng`; `/healthz` returns `ok: true`, build `0f4432b1eb55`.
- No database migration or edge function change in this PR.
- Not checked: monstergate.online not loaded from this container (egress proxy refuses the host).

## 2026-12-06 UTC — Storage vault shows everything the bag shows
- User report: "items I see in my inventory that I don't see in my inventory when I open my storage vault".
- Cause 1: the vault's Carried panel listed only what the box can take (goods, parts, gear, potions). The bag also shows hotbar kit (starter weapons, pickaxe, axe, hammer, bow, throwing stones, torches) and the Tools tab (Teleportation Tome, Carving knife, fishing pole, tinderbox, earned fishing tools). A browser comparison on a local World 1 found 15 bag items missing from the vault.
- Cause 2: Holy Dust and Demon Ash (knight drops) were missing from `MATERIAL_ORDER`, so they showed in neither the bag nor the vault and could not be stored, although saves kept them.
- Fix: `src/systems/bagKit.js` (new) holds the bag's kit lists (`carriedKit`, `bagTools`, `keptInBag`); `src/ui/bag.js` builds its Bag and Tools entries from it; `src/ui/storage.js` lists the kit in Carried, dimmed, tagged "Kept", under a new "Kept" filter, not draggable; a click says it stays in the bag. Holy Dust and Demon Ash added to `MATERIAL_ORDER`. Torches and stones stay unstorable: their counts refill each session and are not saved, so storing them would need a save format change (not made).
- Verified (all run): `node --test --test-timeout=60000 tests/*.js server/tests/*.test.js` 1354/1354 (new `tests/vault-matches-bag.test.js` 5/5); `cd server && npm test` 152/152; `npx vite build` ok; `node server/scripts/smoke.mjs` ok. Browser on a local World 1: bag and vault both list 21 items, none only in one; Holy Dust deposited (3 → 2 carried, 1 in the box); a kept item is not draggable and toasts "Hunter Blade stays in your bag"; every thumbnail drew; no page errors.
- Not verified by hand: movement, attack, evade, quest and village (UI-only change; covered by the test suite).
- No database or save format change. Not live: on branch `ccr-81a4e261-p4hmfr`.

## 2026-12-06 UTC — Character select camp: sculpted terrain, water, detailed props, more motion
- User request: improve the character selection screen's 3D terrain, environment and assets; much higher quality and detail.
- New `src/world/campScenery.js`; `src/world/camp.js` uses it. Camp only: nothing in the game world, saves or World 1 changed.
- Terrain: the flat disc, dirt circles, cone tufts and loose flagstone boxes are replaced by one voxel heightfield (0.3 m columns, 0.6 m on phones): level stage round the fire, hills rising behind, baked flagstone ring and gate way with mortar and moss, trodden and scorched earth, wildflowers, contact shading, level pads under the tents and well.
- New features: a rock cliff with a stream, an animated waterfall with spray, and a pond with ripples, foam, reeds, lily pads and mossy boulders; a stepped mountain range with forest, rock and snow that keeps its shape through the haze (replaces 11 cones).
- Props: voxel hearth (soot-dark stones, ash, live coals) with climbing flame tongues; carved stone braziers with iron bowls; three weathered rune stones with moss, cracks and glowing glyphs (replace box menhirs); log benches; bedrolls by the tents.
- Motion: ~3000 grass clumps sway in the wind (shader), trees sway, banners ripple in hinged strips, water and falls animate.
- Phones and low quality: coarser terrain and peaks, 420 grass clumps, fewer rocks, reeds and flame tongues.
- Verified (all run): `node --test --test-timeout=60000 tests/*.js server/tests/*.test.js` 1359/1359 (new `tests/camp-scenery.test.js` 5/5; `tests/visual-world.test.js` camp test updated); `cd server && npm test` 152/152; `npx vite build` ok; `node server/scripts/smoke.mjs` ok. Browser (dev server, Playwright + swiftshader): camp built and rendered at 1280×760 and at 390×844 touch with 0 page errors; screenshots in `agent-logs/charselect-shots/`.
- Not verified: real frame rate (the software renderer gave 1.3 fps before and after; triangle count in that harness went 1.72M → 2.03M with the world unparked, draw calls 591 → 633). Movement, attack, evade, quest and village not checked by hand (camp-only change; covered by the suite).
- Not live: on branch `ccr-81a4e261-p4hmfr`.

## 2026-12-06T23:38Z — Party invite clears; Casindora travel and instances reach players
- Party invite: the online social backend never removed an invite after it was answered, so the card stayed up. Accept/decline now drop it, a party_state also clears it, and expiry is capped at 60 s (src/social/mmo.js, tests/party-invite-clears.test.js).
- Boat to Falenstine: World 1 clamped every move to x <= 1700, so each Falenstine move became x = 1700, failed the landing check and was refused as a teleport. The server kept both hunters at the Pirate Shore pier, so they were drawn in Noreldin and out of each other's view. x now runs to 4200 (server/protocol.js), matching the saved-pose bounds.
- Empty Casindora: the same clamp meant the server never saw anyone on Casindora, so its monsters were never sent. The Deeps, Sewers and Deep Mine doors were also not accepted landings, so entering was refused as a teleport. Added them (src/data/portals.js, tests/dens.test.js).
- New: server/tests/casindora-travel.test.js (fails without the fix, passes with it).
- Verification: full suite 1397/1397, server npm test 156/156, vite build ok, smoke ok; two-browser local World 1 check shows Alm and Elm drawn to each other on the Falenstine quay with no "too far" toasts.
- Commit: see git log. Not deployed (awaiting user's go-ahead to merge and publish, incl. World 1 Render deploy).

## 2026-12-06 UTC — Admin balance sheet shows the full catalog
- Balance tab now lists every catalog monster (including ones with no drop table), every combat creature missing from the catalog, and a dossier on each monster, drop, and piece of gear: habitat, style, combat numbers, part quantities and rates, recipes, sets, and where a part is used.
- A Gaps list names the holes. Class kits and legend swords are not treated as missing monsters. The one-time Orc Scout Blade (40%) is shown even though it is not on the editable gear-drop table.
- Holes still in the data, now visible: Gate Slime, Void Slime, Thorn Boar, Gate Wraith, and Orc Scout have no unique parts. Holy Dust, Demon Ash, and the four Oasis Croc parts drop but no recipe uses them.
- Verification: `npm test` 1384/1384; `npm run build` ok. The guild-master screen was not opened in a browser (it needs a master login). No persistence change.

## 2026-12-06 UTC — Balance sheet is faster to scan
- List cards show health, damage, gold, and part count (or damage/defense for gear) so a page can be read without opening each card.
- Each dossier links to the drop table, the gear made from that creature, and the creature a piece comes from. A drop row links to the recipes that use it, and shows the expected count per kill.
- Previous and Next walk the current filter. Monsters can be sorted by level, health, damage, gold, or name. Gear can be filtered by kind and sorted by power or Smithing. Search waits a moment before redrawing.
- A creature whose health is at least 2.5× or at most 0.4× the median of similar-level creatures is listed under Gaps. On the live catalog that is Tyrant Rex and Sand Spine Worm.
- Verification: `npm test` 1384/1384; `npm run build` ok. The guild-master screen was not opened in a browser.

## 2026-12-06 UTC — Gear tabs for weapons, armor, and trinkets
- On the Gear section, All, Weapons, Armor, and Trinkets are tabs with counts. Rings, necklaces, capes, and spell books are trinkets. Shields, quivers, and worn plate stay under Armor.
- The kind dropdown only lists kinds in the selected tab, and resets when the chosen kind is not in that tab.
- Verification: balance, smithing, and stat-override tests passed. Full `npm test` had one flaky Grandiose arsenal miss (`used dive`) that passed on an immediate rerun. `npm run build` ok. The guild-master screen was not opened in a browser.

## 2026-12-07 UTC — Balance bands, keys, and a path from the dashboard
- Monsters and drops can be filtered by level band: 1–10, 11–40, 41–120, and 121+. Counts sit on the tabs.
- While the Balance tab is open, j/k and the arrow keys move the balance list, / focuses the balance search, and Escape closes the open card. The ledger hunter list no longer steals those keys.
- The ledger has a Balance card for a guild master. The bestiary search box filters slain creatures, and each row has a Balance button that opens that creature's card.
- If gold min is above gold max, the card says a save will raise the max to the min.
- Verification: `npm test` 1400/1400; `npm run build` ok. The guild-master screen was not opened in a browser (it needs a master login). No persistence change.
## 2026-12-06 UTC — Published: PR 458 (Casindora travel and instances, party invite, vault, camp)
- PR 458 CI: test-and-build and verify passed; Supabase Preview skipped. Merged as `6a359f3a`.
- GitHub Pages: "Build and publish GitHub Pages" and "World 1 production verification" succeeded for `6a359f3a`.
- Render World 1: no automatic deploy started within ~1 minute, so it was triggered by API (`dep-dcav9lp7lnhs73d01qkg`); `/healthz` returns `ok: true`, build `6a359f3acafb`.

## 2026-12-07T00:25Z — World map: no square round Noreldin, Casindora drawn in full, wilds gates spread out
- Square round Noreldin: the map's gold frame and compass were painted before Casindora's sea was laid over the east part, so the frame survived only round Noreldin, and the sea faded to parchment at the edge of Noreldin's grid. The sea now carries on past the grid (src/world/playmap.js) and the frame is drawn round the whole map after Casindora is painted (framePlaymapCanvas).
- Casindora looked unfinished: only rough biome blobs were drawn until a tile had been walked. The whole continent is now sampled from the terrain generator in idle slices (casMapRaster, World.paintCasindoraMap), with rivers, lava and roads stroked on top, Falenstine's country feathered in, and the continent's name, holds, towns and landmarks lettered (src/ui/hud.js).
- Monster Gates: five of the six gates round Falenstine moved onto new level pads across Casindora (src/data/casindora.js gateSite): Briarheart to the western forest, the Sunken Belfry to the east coast south of Gullhaven, the Thunderhold Aerie to the peaks east of Glasmere, the Drowned Fen to the south-west marsh, the Last Sheaf to the far eastern meadows. The Antlered Barrow (lowest level) stays on Wyndmere Moor. Quest text, den banners and bestiary habitats name the new places; the old yards and Tithe Lane are removed. World 1 reads the same data for its landings.
- Verification: full suite 1397/1397 (ten den/gear tests updated to the new sites), server npm test passed, vite build ok, smoke ok. Browser (dev server, Playwright + swiftshader): map before/after in agent-logs/worldmap-shots/; each of the five gates visited, ground height equals the gate's base, no page errors.
- Not verified: walking the full road route to each gate by hand, entering each den from its new gate in the browser (landing acceptance is covered by tests), frame rate, a real phone.
- Commit: see git log. Not deployed (World 1 needs a redeploy with it: gate landings moved).

## 2026-12-07T01:04Z — Forge (smithing) menu: one filtered list; everything within Smithing shows and can be forged
- Found: (1) monster gear showed as "???" and could not be forged until the hunter had met the monster, even with the Smithing level; (2) the Leather Quiver (Smithing 15) is forgeable but was in no tab; (3) 25 monster icons in a side-scrolling strip and three tabs made it slow to find anything.
- Changed (src/ui/forge.js, src/style.css): one list of every forgeable piece plus arrowheads. Category chips (All / Armor / Weapons / Arrowheads, with how many are ready to forge); filters for search, kind (every armor slot and weapon kind, only kinds the hunter can make), source (metal, monster gear, legendary) with a monster picker, show (all I can make / ready to forge / not forged yet) and order (ready first by default, level, damage/defense, name). Cards show their Smithing level, kind and stat; 48 at a time with "Show more". Header shows Smithing XP to the next level, how many pieces are ready, and how many open at the next level. Filters are kept while the game runs. The monster-met gate is gone from the forge: every piece at or below the hunter's Smithing shows and forges.
- Tests: new tests/forge-menu.test.js; tests/smithing-levels.test.js pattern updated.
- Verification: full suite 1401/1401, server npm test 156/156, vite build ok, smoke ok. Browser (Playwright + swiftshader, Smithing 60): 209 pieces listed, 34 ready; monster source 156, monster+ready 8; quiver found by search; forged a piece from the list (crafted 2 -> 3, ready 34 -> 33); phone layout at 390x844; no page errors. Screenshots in agent-logs/forge-shots/.
- Not verified: frame cost on a real phone; search under software rendering lags while thumbnails redraw (settles correctly).
- Commit: see git log. Not deployed (client only).

## 2026-12-07 UTC — Bows move to Fletching; new arrow models

- Task: take bows out of the smithing (forge) menu, make them at the Fletching menu along with arrows, and greatly improve the arrow 3D render.
- Short and long bows (26, all monster gear) are gone from the forge list and its Kind filter. Crossbows stay at the forge.
- New `src/data/bowyer.js`: `isFletchedBow`, `craftSkillOf`, `craftSkillLabel`, `bowXp`. Progress `smithKnown` / `canCraft` / `craftLock` / `craft` use the Fletching level for bows (`fletch:N` lock) and pay Fletching XP (`10 + 2 x level` when a bow has no own figure). The `reqSmith` field name is kept, so admin overrides and saves are unchanged. No save-format change.
- Fletching menu now has Arrows and Bows tabs. Bows tab: Kind / Source / Show filters, cards with level badges, an "N more · Next at Fletching X" card, a detail with the 3D viewer, recipe, XP, a timed Make button and Equip. The catalog says "Make at the Fletching menu" for bows.
- Flying arrow (`src/systems/arrowMesh.js`): one merged mesh with vertex colours. It has a round shaft, cresting bands, a socketed leaf broadhead with honed edges, spine and barbs, three vanes (cock feather in the shot colour) and a split nock. In flight it pitches with its path, follows homing turns and spins about the shaft.
- Bag/menu arrow (voxel, every metal): a longer, slimmer model with a grained shaft, cresting, a red cock feather and cream hens, a dark nock, and a metal-tinted barbed leaf head.
- Verification: `node --test tests/*.js server/tests/*.test.js` gave 1411 pass, 0 fail (new tests/bow-fletching.test.js; forge-menu and smithing-levels updated). `cd server && npm test` gave 156 pass. `npx vite build` ok. `node server/scripts/smoke.mjs` ok.
- Browser (local World 1):
  - Fletching 60 showed 7 bows, 1 ready. Made the Scalebound Shortbow: crafted, +58 Fletching XP, Smithing XP unchanged.
  - Forge Kind list has no short or long bows; a "bow" search shows only the 15 crossbows.
  - Real arrow shots fly and aim (pitch and yaw) with no console errors.
  - Screenshots checked: arrow shelf, arrow viewer, flight close-up.
- Not published. Client only; no World 1 redeploy needed for this part.

## 2026-12-07T05:20Z — World map: zoom into the real world, names in their places, every map function checked
- Task: let the player zoom the world map in until it shows the world tiles as they really are; check every place name sits on its place; make sure every world map function works.
- Zoom: world map up to 48x (den/rift maps 10x). From about 1.5 screen px per world unit the map fades into real top-down photographs of the world (src/ui/mapDetail.js, src/world/mapPhoto.js): 160-unit squares first, 40-unit squares close in, nearest the middle first, made between frames while the map is open, cached (80). Photos are taken at noon with no sky, fog, hunters or monsters.
- Casindora tiles nobody has walked to yet are built for the photo only (src/world/mapCasPreview.js: real terrain, water, rivers and dressing, about 0.4 s a tile, 12 kept), then thrown away; the live world is not touched. Open sea is painted (src/world/mapGround.js).
- Names: labels keep their place at every zoom (scaled from their anchor, laid out again as the zoom changes); smaller names appear as you zoom in, including 24 new minor Casindora names. Corrected positions: Oakhollow, Monster Gate, Greyrock Pit, Tobin's Farm, Mirrormere, Darksycle Cave, the Oasis, Durnhal Hold, Sunwell, Falenstine's hamlet, farms, inn, shrine and castle, Noreldin farm marks. A test checks every Casindora name against the continent plan.
- Also fixed: Falenstine tower roofs rendered black (a palette passed where a colour was expected); they are shingled now.
- Late fix: at deep zoom the browser rounded each photo square to a whole map pixel before zooming, opening 48-px green strips between squares and shifting them up to ~2.7 world units. Squares are now laid out in screen pixels on a counter-scaled layer.
- Verification: `node --test --test-timeout=60000 tests/*.js server/tests/*.test.js` 1421/1421 (new tests/world-map-zoom.test.js, 10 tests; mg-hud-layout updated). `cd server && npm test` 156/156. `npx vite build` ok. `node server/scripts/smoke.mjs` ok.
- Browser (dev server + local World 1, Playwright + swiftshader), no page errors in any run:
  - +/− buttons (1 -> 1.6 -> 1, minus disabled at 1, plus disabled at max), wheel zooms about the cursor, drag pans, double-click doubles and returns to 1 at max zoom.
  - L hides and shows names; the player pin follows the hunter; 12 gate pins; closing the map stops the photo work; reopening starts at 1x.
  - Phone (844x390): two-finger pinch to 6x and one-finger pan work.
  - Darksycle Den map: max 10x, no photo layer, cave names shown.
  - Close-up over Oakhollow: names on the town, pit and farm; photos move with drag; no seams at 48x.
  - Screenshots: agent-logs/worldmap-zoom-shots/.
- Not verified: a real phone or GPU (headless software rendering takes ~5 s per photo square; a real GPU should be far faster); river water looks pale from straight above (left as is). Core loop (move/attack/evade/quests/village) not re-played by hand this round; the only change outside the map is one guarded call in the render loop that runs only while the map is open.
- Commit: see git log. Not deployed (client only).

## 2026-12-07 UTC — Guild master can see, add, and remove World 1 spawn points
- The ledger has a Spawns tab (rail and dashboard card) for a guild master. It lists every World 1 post and draws them on a map. Clicking empty ground chooses a spot; Add spawn point creates a `custom_` post; Delete removes a built-in post or an added one. The only post of a monster type asks before it is removed.
- Edits live on the existing balance document as `spawns: { remove, add }`. An empty edit is omitted, so older documents stay the same shape. World 1 applies them on its next balance read (within a minute): removed posts leave the live list, added posts join it, and a second read with the same edit does not duplicate them. Rift monsters are left alone. Solo roaming packs are unchanged; the tab says so.
- Out-of-range coordinates are dropped rather than clamped to the world edge. Caps: 800 removals, 200 additions.
- Verification: `npm test` 1405/1405; `cd server && npm test` 157/157; `npm run build` ok; `node server/scripts/smoke.mjs` ok. The guild-master screen was not opened in a browser (it needs a master login). No new table.

## 2026-12-07 UTC — Spawn map zooms
- The Spawns tab map scrolls to zoom toward the cursor, drags to pan, and has Zoom in, Zoom out, and Fit. The closest view is 16 world units across. A grid tightens as you zoom, and the line above the map shows the cursor's exact X and Z.
- A click still sets the new point, and that point stays under the cursor while zooming. Filtering by zone, monster, or search frames those posts. Saving and the balance document are unchanged.
- Verification: `npm test` 1406/1406; `npm run build` ok. The guild-master screen was not opened in a browser (it needs a master login).
## 2026-12-06 UTC — Published: PR #456 (legendary swords, bars in monster gear, essence enchanting, World 1 join fix)
- User: "Merge and publish all updates".
- Merged latest `main` (#455, Noreldin environment pass) into `ccr-80cef709-3xdis5` first; only the two agent logs conflicted (both sides kept). On the merged tree: `npm test` 1381/1381, `cd server && npm test` 153/153, `npm run test:persistence` 41/41 (after `npm ci --prefix server/persistence`), `npm run build` ok, `node server/scripts/smoke.mjs` ok, `node tests/quest-check.mjs` exit 0.
- PR #456 CI: test-and-build, verify, verify-xp-persistence passed (Supabase Preview skipped). Merged as `a4b76729`.
- On `main` for `a4b76729`: build-and-publish (GitHub Pages) and verify succeeded. Supabase Preview failed with "Remote migration versions not found in local migrations directory." — the same failure as on the two previous `main` commits (`606afe11`, `dcbab07c`); this change has no migration.
- Render World 1: auto-deploy did not start; triggered `dep-dcaqais0916s73d4ep2g` at 18:11:23 UTC. `/healthz` at 18:13:00 UTC: `ok: true`, `protocol: 1`, build `a4b76729f64d`.
- No database migration and no edge function change.
- Not checked: monstergate.online itself was not loaded from this container.

## 2026-12-07 UTC — Boat crossings show the hunter sailing, with a route progress bar
- User: "make the boat transitioning much more detailed and realistic it should actually look like the player is sailing on the boat in game with a loading bar until they get to the new continent".
- The crossing is now a 3D scene in the game's own renderer (`src/world/voyageStage.js`, numbers in `src/world/voyageTrack.js`): the royal galleon (or a fishing cutter for the charter) rides a moving swell with bow wave, wake, spray, gulls and dolphins; the hunter stands on deck in their own look and gear beside a captain and crew; the port left behind falls astern and the destination coast rises ahead. The camera circles the ship on the seaward side.
- `src/ui/voyage.js`: route bar with a ship marker, from/to names, a stage line ("Casting off…", "…falls astern", "Under full sail…", "…in sight", "Coming alongside…"), percent and seconds to landfall, Skip button, fade to dark before landing. Galleon crossings last 28 s (were 10 s); the charter keeps World 1's 10 s. If the scene cannot be built the old flat overlay shows.
- Unchanged: where the hunter lands, the charter's booking and fare, and what other players see (the hunter waits at the dock, then appears at the destination).
- Verification: `npm test` 1411/1411 (6 new in `tests/voyage.test.js`); `cd server && npm test` 157/157; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `node tests/quest-check.mjs` exit 0. Browser (Playwright, software renderer, local World 1, signed-in test hunter): Falenstine and return crossings ran from start to landing — landed at (2332, 484) Falenstine and (-183, 400) Pirate Shore, scene removed, HUD back, no server errors; screenshots reviewed at 5/30/50/80/93%.
- Not checked: the charter was viewed as a scene only (both directions); its booked flow from the captain's dock was not walked in the browser. Not viewed at night or on a phone. No persistence change.
- Commit pushed to `ccr-80cef709-3xdis5`. Not merged or published. Client-only: no World 1 deploy needed.

## 2026-12-07 UTC — Spawn map shows the land
- The Spawns tab was a dark panel with gold dots, so it did not read as a map. It now paints Noreldin, Casindora, and the three dens (Durnhal Deeps, Falenstine Sewers, Copperhold Deep Mine) in world coordinates. North is up, the same way as the game map: the top of the picture is low world z.
- Zoom, pan, the grid, the cursor readout, and click-to-place stay. Choosing a point that is off the current view centers it. The balance document and World 1 are unchanged.
- Critic note, not applied: the previous map tests checked zoom math and button labels, which let a blank panel ship. The new test checks that Oakhollow paints as land, open water stays blue, and the Deeps are drawn. No rule change.
- Verification: `npm test` 1407/1407; `npm run build` ok. The guild-master screen was not opened in a browser (it needs a master login). The land picture itself was rendered from the chart painter.

## 2026-12-07T05:48Z — Published PR #466 (world map zoom, boat crossings, bows at Fletching, forge list, Casindora gates)
- The user asked to publish this branch "and the boat update". The boat update was branch ccr-80cef709-3xdis5 (commit 1ebaf7d5, "Boat crossings show the hunter sailing a ship, with a route progress bar"), never opened as a PR; merged into this branch.
- Before merge, on the combined code: full suite 1434/1434, server 157/157, vite build ok, smoke ok, browser map-controls rerun with no page errors. CI on a73ca1b1: test-and-build, verify, verify-xp-persistence all success.
- Merged as 3d4a2b24. GitHub Pages: "Build and publish GitHub Pages" success; gh-pages head 5c53a984 "Publish Monster Gate 3d4a2b2...". World 1 production verification workflow success.
- World 1 (Render): deploy dep-dcb4gg8u01pc73f5scug triggered; /healthz reports build 3d4a2b244668, ok:true.
- Not verified: the live site from this sandbox (monstergate.online is not reachable from here); boat crossing not replayed by me (verified in its own session).

## 2026-12-07T08:12Z — Ground blends across tile borders on both continents (world and map)
- User: "Use the world map to go over both continents and blend all of the environment better you can still see how there are square color differences".
- Noreldin and Falenstine: new `src/world/landBlend.js`. Each land keeps its own data. A drawn copy (`land.look`) blends ground across every tile border: the same ground shades into the other side's colour over 48 cells; different loose ground (grass, snow, sand, ash...) meets on a line that wanders up to 34 cells either side, with a scatter across it. Terrain meshes and map paint use the copy. Casindora tiles streamed in later blend one-sided into Falenstine. The choice depends only on world position, so every player sees the same thing.
- Casindora generator (`casindoraTerrain.js`): the surface biome is now picked from the existing height mix by patchy noise, so biomes meet in a ragged band instead of on near-straight lines, and Casindora fades to meadow within 56 cells of Falenstine (its dirt used to stop on a line there). Heights are unchanged, so coasts, water, paths and fishing spots stay put.
- Falenstine coast water: a thin white foam line ran down the sea at Falenstine's west edge, because cells past its edge on Casindora counted as dry land. They now read the Casindora tile type (sea or land). This line was already there before this task.
- `ring.js` desert-to-woodland ecotone: the straight dirt band's depth now wanders along the border.
- Verification: full suite `node --test tests/*.js server/tests/*.test.js` 1439/1439 (5 new in `tests/land-blend.test.js`; `world-map-zoom` source check updated for the blended preview); `npx vite build` ok; `cd server && npm test` 157/157; `node server/scripts/smoke.mjs` ok. Browser (local World 1, software renderer): full map dumped before and after, 3D map photos before and after at the Falenstine west edge, the south Falenstine sea, and the volcano/snow border; core keys (move W, attack J, evade Space, menus, key rebinding) work with no page errors. Water build time is unchanged (3.6 s before, 3.2 s after in this browser).
- Screenshots: `agent-logs/blend-shots/`.
- Not done (pre-existing): tree density still changes at some tile lines (trees are placed per tile); pale-blue lines along two Casindora tile edges north of Falenstine (x 2304 and z -432), present before this change; Falenstine's east coast is a straight cut; the Dawnspire plaza and Hellspire square are built features. Quest progress was not replayed in the browser; quest tests pass in the suite.
- Client-only: no World 1 server deploy needed. Not yet published.
## 2026-12-07 UTC — Spawn map close ground
- Zoomed in, the spawn map was a few stretched biome pixels, and a wide panel stretched north-south differently from east-west. The view now matches the panel, so one step across is one step down.
- Once the view is closer than the continent chart, it repaints that ground. Casindora uses the real cells (roads, rivers, lava). The dens use their floor plans. Other land is sampled per pixel. Closer than 40 world units, the grid is every 1 unit. Clicks are read from the picture itself.
- A view wider than 420 world units stays on the continent chart and does not build ground tiles.
- Verification: `npm test` 1435/1435; `npm run build` ok. The guild-master screen was not opened in a browser. A close render of one Casindora tile shows the river and the roads.

## 2026-12-07 UTC — Grandiose arsenal check on the spawn-map CI
- World 1 verify failed once on `close attacks` in `tests/grandiose-ai.test.js`. His picks are random. The test now uses the first of three fights that shows the arsenal. Local runs passed three times.

## 2026-12-07 UTC — Ten hunt-feel passes on systems that already exist
- Swings keep an early follow-up press. Holding attack continues the combo. A dodge can queue the next swing, including by holding attack through the roll.
- A swing, evade, or block with no stamina says so. An empty melee swing kicks dust. Falling landings nudge the camera. Wading has a footstep.
- Damage numbers stack. Health pulses under 28%. The camera shortens when a ridge would swallow it. Loot is taken from a little farther. The minimap marks the current visit or talk step. Toasts stay up for the time they were given (they had been cut to 1.5s).
- Verification: `npm test` 1445/1445; `npm run build` ok; `node server/scripts/smoke.mjs` ok. No browser hunt was driven, so the feel of the camera and the combo was not watched in play.

## 2026-12-07 UTC — Published PR #469 (ground blends across tile borders)
- User: "Publish".
- Merged latest `main` (#467, spawn map sharpening) into `ccr-81a4e261-p4hmfr` first; only the two agent logs conflicted (both sides kept). On the merged tree: full suite 1440/1440, `npx vite build` ok, `cd server && npm test` 157/157, `node server/scripts/smoke.mjs` ok.
- PR #469 CI: test-and-build, verify, World 1 production verification, Verify pull requests all success (Supabase Preview skipped). Merged as `84870374`.
- On `main` for `84870374`: "Build and publish GitHub Pages" success, gh-pages head `3bb9ecd9` "Publish Monster Gate 84870374..."; World 1 production verification success.
- World 1 (Render): not redeployed; this change is client-only. `/healthz` ok:true, build `3d4a2b244668` (the server from PR #466, unchanged).
- Not checked: monstergate.online itself was not loaded from this container.

## 2026-12-07 UTC — Disenchant gear from the bag (cast, bar, World 1 effects)
- User: no way to disenchant gear; right-click gear should offer Disenchant, which destroys it for essence by gear quality and gives Enchanting XP that grows with gear level. Then: it needs an animation and a loading bar like the other skills.
- Bag right-click menu on a gear piece: Equip/Unequip, Disenchant, Drop. The first Disenchant click turns into a red "Destroy <name>" confirm and shows the gear level, the essence it can give and the XP. Worn pieces show "Disenchant (take it off first)", disabled.
- Disenchanting runs behind the same timed action bar as smithing and burying bones ("Disenchanting <name> · 0/1", 3 s). The hunter kneels with cupped hands; motes in the essence grade's colours spiral into the hands; when the bar fills the piece breaks in a flash, ring and burst of those colours, then a toast lists the essence and XP. Moving, attacking, rolling or fainting stops it and keeps the piece.
- Rules unchanged: quality is gear level (`gearLevel`), grade Faint 1–19, Lesser 20–39, Greater 40–59, Radiant 60–79, Celestial 80+; XP `round(4 + level*1.2)`; `Progress.disenchant` grants both.
- World 1: the pose rides the existing hunter act sync (`castAnim` disenchant1..5); the break burst is a new `hunter_fx` kind `disen` (shared `src/net/hunterFx.js`, so the World 1 server needs a redeploy for it to relay). No persistence or DB change.
- Files: `src/systems/disenchantFx.js` (new), `src/data/disenchant.js`, `src/entities/skillPoses.js`, `src/entities/player.js`, `src/entities/remote.js`, `src/net/hunterFx.js`, `src/net/remoteFx.js`, `src/main.js`, `src/ui/bag.js`, `src/style.css`, `tests/disenchant-cast.test.js` (new).
- Verification: full suite `node --test tests/*.js server/tests/*.test.js` 1456/1456; `npx vite build` ok; `cd server && npm test` 157/157; `node server/scripts/smoke.mjs` ok. Browser, two hunters on local World 1: Alpha's menu ["Equip","Disenchant","Drop"], confirm text "Level 49 gear ... 1-2 Greater Essence and 0-3 Lesser Essence, and 63 Enchanting XP"; bar 47% at 1.4 s and 97% at 2.9 s; after it the scythe was gone, Alpha had Greater 1 and Lesser 1 and 63 Enchanting XP; Beta saw Alpha in `disenchant3` and received the `disen` burst (ring and blue sparks in the screenshot); walking during a second disenchant stopped it and kept the piece; no page errors on either. Core loop on World 1: move, attack, evade, menus, quests and talking to Mira all ok. Screenshots in `agent-logs/disenchant-shots/`.
- Not checked: a real GPU or phone; the kneel pose is small from the default camera height.
- Commit and push: see git log on `ccr-81a4e261-p4hmfr`. Not published (no PR yet).
## 2026-12-07 UTC — Forge menu is easier to move through
- Choosing a piece, forging, or Show more rebuilt the whole panel and put the list back at the top. The list now stays where it was. A real filter or search change still starts at the top, and the chosen card is pulled into view if it would sit outside the list.
- Armor and Weapons show their kinds as chips (Helms, Chest, swords, and the rest) instead of one long Kind menu. All still opens on search, source, show, and order. Ready now switches the list to what can be forged right now. Clear sits in the filter bar whenever a filter is not the default. Arrow keys move through the cards while the forge is open, and they do not also walk the hunter. The line under the filters names the view (Armor · 48 of 315).
- An empty filter used to say the piece was locked behind a Smithing level. It now says nothing matches, and to clear the filters.
- Recipes, Smithing levels, and what can be forged are unchanged. The Smithy (ore into bars) is unchanged.
- Verification: `npm test` 1452/1452; `npm run build` ok; `node server/scripts/smoke.mjs` ok. Browser, on the dev server with a debug hunt standing on the Greyrock anvil: Armor chips showed every armor kind, the list stayed at scroll 240 when a card was picked, ArrowRight moved the selection from Dragonite Helm to Rune Shield, Ready now set Show to ready, and Clear returned to All.

## 2026-12-07 UTC — Fishing stays on the spot and says what it is doing
- A World 1 catch used to put the rod away. The hunter now stays and casts again once the swim has settled and come back.
- The spot names the cast, the waiting float, the twitch, the haul, and an empty net or a slipped hook, instead of only "Move to stop". A nibble has a small plip, and a bite nudges the camera.
- The prompt offers only fish this hunter can take, and names the net or reel they still need.
- Verification: `npm test` 1453/1453; `npm run build` ok; smoke ok. A live fishing session was not driven in a browser.
- The live site was still the old client: a World 1 catch called `cancel()` and put the rod away. That stay-on-spot change had not been merged. A bite while the spot is down now waits for it to come back instead of stopping.

## 2026-12-07 UTC — Published PR #472 (disenchant gear from the bag)
- User: "Publish".
- Merged latest `main` (#471, forge list) into `ccr-81a4e261-p4hmfr` first; only `agent-logs/progress.md` conflicted (both sides kept). On the merged tree: full suite 1458/1458, `npx vite build` ok, `cd server && npm test` 157/157, `node server/scripts/smoke.mjs` ok.
- PR #472 CI: test-and-build, verify, verify-xp-persistence, Verify pull requests, Character XP save reliability, World 1 production verification all success (Supabase Preview skipped). Squash-merged as `fff55fec`.
- On `main` for `fff55fec`: "Build and publish GitHub Pages" success (gh-pages `90faf01f`); World 1 production verification success. `main` then also got #470 (fishing, merged separately), published as gh-pages `38f406d9`.
- World 1 (Render): redeployed because shared `src/net/hunterFx.js` gained the `disen` kind. The deploy built main's head `c0b96700` (#472 plus #470); deploy `dep-dcbf5f6tlv9c73epf89g` live; `/healthz` ok:true, build `c0b967000d7d`.
- Not checked: monstergate.online itself was not loaded from this container, and the live server's relay of `disen` was not watched with two live clients.

## 2026-12-07 UTC — Carving, fletching and stringing animations; arrowhead model
- User: "We need to make a animation for carving and fletching as well. Then we need to improve the arrow head visual to match the new arrow visual".
- Carving shafts, fletching arrows and stringing a bow now play a looping work pose while the bar runs:
  - Carving: a knife in the right hand shaves a log stick held across the body, and shavings in the wood's colours fall.
  - Fletching: an arrow of the chosen metal is held level, and a feather is laid along it with puffs of down.
  - Stringing: the bow stands upright in front, and the right hand presses the top limb down until the string seats.
- The weapon, offhand, shield and book are hidden while working and come back after. Walking, attacking, rolling or fainting lets the pose go, and standing still with the bar running brings it back.
- World 1: the pose is the hunter's cast (`carve-oak`, `fletch-copper`, `string-<bow id>`) on the existing act sync, so every screen draws the same props. `applyAct` keeps a held work cast topped up and releases it when the hunter stops. No server or persistence change; `src/net/hunterAct.js` is shared, but the changed branch only runs on clients.
- Fletching arrows now runs behind a timed bar too: bundles of up to 15 every 1.8 s ("Make 1" makes one). `Progress.fletchArrows` takes a number for "up to N".
- Arrowhead goods model rebuilt as the arrow's socketed leaf broadhead: collar with binding ring and rivet, neck, honed leaf blade with raised spine, and solid swept barbs in the metal's own colours.
- Files: `src/systems/craftWork.js` (new), `src/entities/skillPoses.js`, `src/entities/player.js`, `src/entities/remote.js`, `src/net/hunterAct.js`, `src/main.js`, `src/ui/smithy.js`, `src/ui/fletching.js`, `src/systems/progress.js`, `src/world/gatherModels.js`, `tests/craft-work.test.js` (new), `tests/fletching.test.js`.
- Verification:
  - Full suite `node --test tests/*.js server/tests/*.test.js` 1468/1468.
  - `npx vite build` ok.
  - `cd server && npm test` 157/157.
  - `node server/scripts/smoke.mjs` ok.
  - Browser, local World 1 (earlier in the task): real carving turned 3 oak logs into 45 oak_shaft; "Make all (20)" fletched 20 copper arrows behind "Fletching copper arrows · up to 15 each".
  - Two-client check (earlier in the task, before the last string-pose tune): Beta saw all three poses with props and oak shavings, walking released the pose on both screens, cancelling restored the weapon slot. No page errors.
  - Pose and arrowhead renders: `agent-logs/craft-shots/`.
- Pending at commit: the final two-client re-run. The first attempt ran alongside the test suite and Beta never got online (see failures.md). The re-run's result follows in the next entry.
- Not checked: a real GPU or phone; the core-loop World 1 script was not re-run for this change.
- Not published (no PR yet). World 1 needs no redeploy for this change.

## 2026-12-07 UTC — Two-client check for the work poses (follow-up to 15594267)
- Re-ran `craft3` on a freshly restarted local World 1 server, nothing else running. Beta stood 2.4 m from Alpha with 1 remote.
  - carve-oak: Beta saw the pose with props held and weapon slot hidden after 4.7 s (software rendering lag), plus oak shavings (cut 2, heart 2). Released on both screens when the work stopped; Alpha's weapon slot came back.
  - fletch-copper: seen after 3.7 s. Walking let the pose go on Beta (3.6 s) and standing brought it back on both (3.0 s). Released on stop.
  - string-budgeshortbow: seen after 4.2 s with the bow held; released on stop.
  - No page errors on either client. Beta's view: `agent-logs/craft-shots/beta-sees-alpha.png` (small at the default camera; pose detail is in `work-poses.png`).
- The earlier failed attempts are in failures.md (CPU load; refused teleport on a stale local server).

## 2026-12-08 UTC — Budge Dragons rebuilt at double voxel resolution
- User: "We need to improve the visuals of the budge dragons and the giant budge dragon using the improved voxel resolution like we have for the rest of the monsters visual upgrades".
- New `src/entities/budgeModel.js`: the Budge Dragon sculpted with 0.027 m voxels (was 0.054) on the same skeleton. Part groups, pivots and sizes in metres are unchanged, so the brain and animations in `monsters.js` are untouched. `creatures.js` now calls it; the old block model is removed.
- Look: smooth body, neck and limbs; diamond scales with dark seams and a lit tip; belly scutes; a darker saddle along the back; a dragon head with brow ridges, slit-pupil eyes, nostrils, fangs outside the lower jaw, ringed swept horns and ear frills; swept back fins; knee and heel claws; wings with arm and finger bones, veins and a scalloped trailing edge; a leaf tail fin.
- Three kinds share the body:
  - Green Budge Dragon: as above.
  - Giant Budge Dragon: longer horns and a second pair, cheek spikes, chin beard, taller and partly broken back fins, moss on what faces the sky, glowing veins, tattered wings and ear frills, a barbed tail fin.
  - Lava Budge Dragon (it shared the old model, so it is upgraded too): mostly dark crust with glowing cracks, ember belly seams, glowing horn tips and wing veins.
- Cost: about 52k triangles per dragon, any kind (greedy-meshed). The old count was not measured. Geometry is built once per kind (about 200–350 ms on first use in Node) and shared by every dragon of that kind; each dragon keeps its own material for the hit flash.
- Client-only and looks-only: every World 1 player builds the same model. No server, stats or persistence change; World 1 needs no redeploy.
- Files: `src/entities/budgeModel.js` (new), `src/entities/creatures.js`, `tests/budge-model.test.js` (new).
- Verification:
  - Full suite `node --test tests/*.js server/tests/*.test.js` 1472/1472; `npx vite build` ok; `cd server && npm test` 157/157; `node server/scripts/smoke.mjs` ok.
  - Renders of all three kinds from four angles: `agent-logs/budge-shots/`.
  - Browser, local World 1: walked to the server's own Green Budge Dragon near Oakhollow. Over 26 samples it went through chase, windup, bite, recover and idle with jaw, wings, legs and tail all moving (26 distinct poses), no page errors. `in-game.png` shows it mid hit-flash.
- Not checked: the Giant and Lava dragons in their dens in the live game (seen only in the standalone renders; they use the same parts and animation code); the death animation in-game; frame rate on a real GPU or phone.
- Not published (no PR yet).
## 2026-12-07 UTC — Desktop chat resizes from the corner
- On a desktop layout the chat has a grip on the top-right corner. Dragging it right or up makes the box wider and the log taller; dragging back shrinks it, not past the usual 200×112 log. The size is kept in `mg-chat-size`. Phones (`body.touch`) keep the fixed chat.
- Verification: `npm test` 1465/1465; `node --test tests/chat-resize.test.js` 4/4 after the grip styling; `npm run build` ok; `node server/scripts/smoke.mjs` ok. Browser, debug hunt at Oakhollow with the chat open: the log started at 320×112 showing 4 lines, a drag of the corner made it 489×283 showing 8 lines, the cursor was nesw-resize, and `localStorage` saved `{"w":489,"h":283}`. No page errors. Screenshot `/opt/cursor/artifacts/chat-resize.png`.
## 2026-12-06 UTC — Published: PR 455 (Noreldin environment pass)
- User request: "Merge and publish".
- Merged latest `main` (PR 454, smithy) into `ccr-d039e19a-ie5asf` first; no conflicts. On the merged tree: `npm test` 1362/1362, `npm run build` ok, `node server/scripts/smoke.mjs` ok.
- PR 455 CI passed (test-and-build, verify; Supabase Preview skipped) and was squash-merged as `dcbab07c`.
- GitHub Pages: "Build and publish GitHub Pages" and "World 1 production verification" succeeded for `dcbab07c`.
- Render World 1 still reports build `0f4432b1eb55` on `/healthz` (ok: true); the change is client-only, so the game server needs no redeploy.
- No database migration and no edge function change. monstergate.online was not loaded from this container (the egress proxy refuses the host).

## 2026-12-08 UTC — Character screen: Skills, PvP and ranger Pet tabs
- User request: add the PvP and Skills tabs to the character menu and a Pet tab for rangers, no Reputation tab yet. Use the game's own UI theme with the layout of the WoW-style PvP frame from the screenshot. The PvP tab is where hunters see their PvP teams and arena ranking.
- Tab row (`src/ui/charTabs.js`, used by Character, PvP and Pet): Character · Inventory · Stats · Talent Tree · Skills (the Skill & Spell Book) · PvP · Pet (rangers only). No Reputation tab.
- PvP tab (`src/ui/pvp.js`):
  - Header: portrait, name, class, Hunter Rank letter, and a Today / Yesterday / Lifetime table of Kills, Wins and Losses.
  - Arena Rating, with a bar showing how far it is to the next rank letter.
  - One card for each bracket (1v1 / 2v2 / 3v3). Each card has a coloured banner, the team (the hunter alone, or the current party when it is exactly the bracket's size), Team Rating, This Week's Games, Win – Loss and Win Rate, and the lifetime record.
  - Footer link: "Manage your teams in Friends".
- Pet tab (`src/ui/pet.js`):
  - Active pet portrait, status (out with time left, or resting) and stat bars.
  - The pet's special with its cooldown and a Use button.
  - Aggressive / Defensive stance buttons, which also work while the pet is resting (new `petMode()` getter).
  - The tamed roster, with Make active. Taming stays at the stable.
- World 1 data:
  - The server only kept one rating and a lifetime W/L. It now also keeps `pvp.log` (`src/data/pvpLog.js`): lifetime arena kills, today's and yesterday's kills / wins / losses, and each bracket's lifetime and this-week record. Days are UTC; weeks are ISO, starting Monday 00:00 UTC.
  - `pvp.log` is recorded in `server/pvp.js`, sanitized in the persistence schema (bounded, and reset on import), saved with the rating, and sent in `welcome.you.pvp_log` and in `pvp_match_end`.
  - The rating is still one per hunter, shown on each bracket card. There are no per-bracket ratings.
  - The game server needs a redeploy before the kill and weekly counts are recorded live; until then the tab shows zeros for them.
- Pet stance toast names the active pet instead of always "Wolf".
- Verification:
  - `npm test` 1503/1503 (includes the new `tests/pvp-tab.test.js` and the extended `server/tests/pvp.test.js`).
  - `npm run test:persistence` 41/41.
  - `npm run build` ok.
  - `node server/scripts/smoke.mjs` ok.
  - Browser (Playwright on the dev server, guest hunter with a sample record set client-side): the gear tabs read Character*/…/Skills/PvP; the PvP tab showed the record table, rating 1,238 with "62 to rank C", and the three cards with correct weekly numbers; no page errors.
- Pet tab browser check: pending at commit time (see the next entry).
- Pet tab browser check (after commit 301d32f5), with the guest hunter set to ranger and owning Wolf and Boar:
  - Tab row: Character/Inventory/Stats/Talent Tree/Skills/PvP/Pet.
  - The Pet tab showed Grey Wolf "Resting · use Call Pet", Pounce "Needs your pet out", and the roster Wolf Active / Boar Make active / Cheetah locked.
  - Clicking Defensive lit it.
  - The Skills tab opened "Skill & Spell Book".
  - With the class set to warrior, the row had no Pet tab.
  - 0 page errors.
- Screenshots: `agent-logs/char-tabs-shots/`.
- Not checked: a live World 1 match updating the tab (covered by the server test), a phone layout, and a pet that is out.
## 2026-12-08 UTC — Published PR #482 (crafting work animations, arrowhead, Budge Dragons)
- PR #482 squash-merged to main as `f049dbba`, after merging main (`dbfe067c`, #473–#481) into the branch as `177f7aa1`.
- Before merge, on the merged tree: full suite 1510/1510; `npx vite build` ok; `cd server && npm test` 186/186; `node server/scripts/smoke.mjs` ok. PR checks: test-and-build, verify, verify-xp-persistence success; Supabase Preview skipped.
- On main `f049dbba`: build-and-publish success, verify success. gh-pages is `431130b6` ("Publish Monster Gate f049dbba").
- Supabase Preview fails on main with "Remote migration versions not found in local migrations directory". It failed the same way on `dbfe067c` and `8c7203b0`, before this merge; this PR has no migration. Not fixed here.
- World 1 not redeployed: the live deploy is `dbfe067c` and nothing under `server/` changed since. `src/net/hunterAct.js` is imported by the server only for `cleanAct`, which did not change.
- Not checked: the live site in a browser after publish.
## 2026-12-08 UTC — DASH payments from DashPay
- DASH is a fourth "Pay with" option (Dash logo) beside KLV, CRO and SOL, for the Gate Pass and for character slots. Vault: `XngU8J2RAvixmeNkdFcDLJ9SjPPkR9W9mB` (given by the user; base58 checksum and Dash mainnet version byte 0x4c checked).
- How it works: DashPay cannot connect to a web page or attach a memo, so each DASH quote asks for an amount no other DASH quote of the last 30 minutes holds: the price rounded up to 0.00001 DASH plus a 1–999 duff tag (overpay under one cent). `create_dash_quote()` picks the tag under an advisory lock. On a phone, Buy opens DashPay with a `dash:` link holding the vault and exact amount; on a computer a QR code of the same link is shown. The window then asks the server every 5 s; the server reads the vault's latest transactions from Insight and activates the quote when one output pays exactly the quoted amount, InstantSend-locked or confirmed, inside the quote window. The player can also paste a transaction id. Reopening the window resumes the watch for 45 minutes.
- Prices: Coinbase DASH-USD, Kraken DASHUSD as the fallback.
- Referral page: a DASH payout address can be entered (DashPay cannot connect). Admin ledger: DASH totals and logo; referral payouts read `payout_dash_address`.
- Files: `supabase/functions/_shared/payChains.js`, `supabase/functions/membership/index.ts`, `supabase/functions/admin/index.ts`, `supabase/migrations/20261208100156_gate_pass_dash.sql` (new), `src/wallet/dashPay.js` (new), `src/wallet/membership.js`, `src/wallet/membership.css`, `src/ui/tokenLogos.js`, `src/admin/view.js`, `src/referral/page.js`, `public/brand/dash-logo.png` (user's logo, 256×256), `tests/gatepass-dash.test.js` (new), `tests/gatepass-multichain.test.js`, `tests/subscriptions.test.js`.
- Verification:
  - `npm test` 1519/1519; `npx vite build` ok; `cd server && npm test` 186/186; `node server/scripts/smoke.mjs` ok. Edge functions bundle with esbuild (no Deno in this container).
  - Live API shapes read through the database's `pg_net`: Insight `/txs?address=` for the vault, `/status`, Coinbase, Kraken; the test fixture is the real vault transaction.
  - Browser, stubbed membership service: desktop 1280×860 and iPhone 13. DASH chip switches the window; estimate 0.167085 DASH; Buy fetched quote 0.16709123 DASH with no payer wallet sent; QR shown on desktop (decoded with jsQR to `dash:XngU8J2RAvixmeNkdFcDLJ9SjPPkR9W9mB?amount=0.16709123`), hidden on the phone with an "Open DashPay" button; the window polled `watch` by itself and activated; reopening resumed the watch; no page errors, no horizontal overflow.
  - Database (approved by the user): migration applied as `20261208100156 gate_pass_dash`. In a rolled-back transaction, two `create_dash_quote` calls gave different amounts (16709952, 16709472) and `activate_membership_payment` accepted a DASH payment with no payer; afterwards 0 DASH quotes and 0 DASH payments remained.
- Deployed (user said "Deploy everything"): edge function `membership` v19 and `admin` v17 (verify_jwt false). Every deployed file was compared with the repo and matched byte for byte.
- Released: PR #489 squash-merged as `11c1ecf4`. Checks test-and-build and verify passed; Supabase Preview was skipped. After the merge, "Build and publish GitHub Pages" and "World 1 production verification" both passed. gh-pages `127108b4` contains `brand/dash-logo.png` and the vault address in its bundles. World 1 (Render) was not redeployed: this change has no server code, and the live deploy is already on the latest server commit (#484).
- Not checked: a real DASH payment end to end; DashPay's handling of the `dash:` link on a real phone; monstergate.online itself (this container cannot reach it).
## 2026-12-07 UTC — Detailed potion bottles; bone burying animation on every screen
- User: "Improve the visual of the potions add more detail and make look more realistic. Also we need to make the bone burying animation".
- Potions (`src/world/potionModels.js`): each potion has its own bottle — round red flask, tall blue teardrop (wax-sealed), wide orange flask, square purple apothecary bottle with a paper label, gilded gold flask with collar, set gem and wax seal. Liquid is shaded dark to bright with a lit surface and bubbles; corks, cords and a glass highlight. In the hand the bottle sits inside a see-through glass shell; as a carried/dropped good its glass is painted as tinted voxels. New bag icons for all five; market potion shelves show little corked bottles. Same models on every screen (built by the shared code).
- Burying bones (`src/systems/buryFx.js`): the hunter puts the weapon away, kneels, scoops a hole in three handfuls (earth flies onto a heap), lays the bone in, sweeps the earth back, pats the mound, and a pale spirit rises; a fresh grave stays a few seconds and settles. One bone per 1.8 s bar as before. It is a gather pose (`'bury'`) passed through World 1's act, so other hunters see the same kneel, hole, bone, mound, dirt and sounds. Moving, rolling, a hit, fainting or starting a gather stops the burial; burying needs dry ground and a free hunter.
- Verification: `npm test` 1417/1417 (new `tests/bury.test.js`, `tests/potion-models.test.js`); `cd server && npm test` 157/157; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `node tests/quest-check.mjs` exit 0. Browser, two signed-in hunters on a local World 1: Ann buried bones, Bea's screen showed Ann's body in `gather`/`bury` with the grave site and the grave left after each bone; walking off stopped it and Bea saw Ann idle within a second; Bea saw Ann's great potion in hand. Potion models and icons rendered in a browser page.
- Not checked: market stall shelves were not viewed in a browser; no phone check.
- Commit pushed to `ccr-80cef709-3xdis5`. Not merged or published. Client-only (the server reads the act cleaner from `src/net/hunterAct.js`; the new `'bury'` value needs the World 1 build to pass it on, so World 1 must be redeployed when published).

## 2026-12-07 UTC — Hammering at the anvil; smithing and smelting keep going with the menu closed
- User: "make a animation for smithing where the player uses the anvil … the loading bar for smithing weapons and armor stays and continues the task even if the player leaves the menu same with the smelting of bars".
- `Game.runStationJob` (src/main.js) runs anvil and forge work on the hunter instead of inside the menu: the bar sits on the screen (the same spot as the burial bar) and keeps going when the menu is closed or switched. The forge menu (weapons, armor, monster gear, arrowheads) and the smithy (smelting) use it; one job at a time, and re-opening the menu cannot start a second.
- At the anvil the hunter takes a smith's hammer (new held model `smithhammer`), holds the work with the left hand and strikes every 0.66 s with sparks and a ring of metal; at the forge they work the bellows and the fire flares (src/systems/stationFx.js). Both are gather poses passed through World 1's act, so other hunters see them. Moving, a roll, a hit, fainting, sailing or going more than 5.2 m from the station stops the job (toast "You stop smithing/smelting"); the weapon goes back in hand.
- Verification: `npm test` 1420/1420 (new `tests/station-work.test.js`); `cd server && npm test` 157/157; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `node tests/quest-check.mjs` exit 0. Browser, two signed-in hunters on a local World 1: anvil job of 6 arrowhead batches ran to the end with the forge menu closed (90 heads made); Bea saw Ann in `gather`/`smith` holding `smithhammer`; "Smelt all (30)" clicked in the smithy, menu closed, still smelting at 5/30 four seconds later; Bea saw `smelt`; walking off stopped it and the blade came back.
- Not checked: a full weapon or armor piece forged through the menu button (the arrowhead path uses the same runner); no phone check.
- Needs the World 1 build when published (new act values `smith`/`smelt` pass through the server's act cleaner).

## 2026-12-07 UTC — Metal bars resculpted as cast ingots
- User: "improve on our metal bar visual more detail and realisticness".
- `ingot(metal)` in `src/world/gatherModels.js` replaces the plain box for all nine bars: a tapered, bevelled ingot (wide foot, narrower top, sloped ends) with a poured top face (grain and shrink pits), sides darkening to the foot with a band of reflected light, bright rims, and the smith's stamp sunk in the top with a raised mark. Rune bars glow in the stamp; dragonite smoulders through cracks. Same size as before (about 1 m long). Used everywhere bars are drawn: bag/menu thumbnails, the smithy and forge, carried and dropped goods.
- Verification: `npm test` 1421/1421 (new `tests/ingots.test.js`); `cd server && npm test` 157/157; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `node tests/quest-check.mjs` exit 0. All nine bars rendered in a browser page and reviewed.
- Not checked: the bars were not viewed inside the bag/forge menus in the game (thumbnails come from the same model).

## 2026-12-08 UTC — Publishing: merge of latest main into the branch
- User: "Publish".
- Merged `origin/main` (`dbfe067c`, 30 commits incl. the forge list rework #471, disenchant #472, fainted-hunter rules #478–#481) into `ccr-80cef709-3xdis5`. Conflicts: agent logs (both kept); `src/main.js` (`onPlayerDeath` keeps both `cancelStationJob` and `cancelDisenchant`); `src/ui/forge.js` and `src/ui/smithy.js` (main's new forge list kept, its queue routed through `Game.runStationJob`, with main's fainted-hunter guard). `tests/…` "crafting and enchanting do not start while defeated" now pins `game.player?.dead || game.stationJob` in the smithy.
- On the merged tree: `npm test` 1509/1509, `cd server && npm test` 186/186, `npm run build` ok, `node server/scripts/smoke.mjs` ok, `node tests/quest-check.mjs` exit 0. Browser re-run (two hunters, local World 1): anvil job continued with the forge menu closed and Bea saw `smith` with the hammer; smelting continued at 7/30 with the menu closed and Bea saw `smelt`; walking off stopped it.

## 2026-12-08 UTC — Publish PR #483: second merge of main
- Main moved (#482: carve/fletch/string work poses via `Game.startWork`/`workQueue`, Budge Dragons). Merged; only conflict was `agent-logs/failures.md` (kept both sides).
- One job at a time across the two systems: `workQueue` refuses during station work or burial; `runStationJob` and `buryBones` refuse while `game.work` runs. Pinned in `tests/station-work.test.js`.
- Verification on the merged tree: `npm test` 1521/1521, `cd server && npm test` 186/186, `npm run build` ok, `node server/scripts/smoke.mjs` ok, `node tests/quest-check.mjs` exit 0.
- Browser, two clients on local World 1: anvil job 20 batches ran with the menu closed (7/20 → 15/20 → done, 300 arrowheads), Bea saw `smith` with `smithhammer`; smelting reached 6/30 with the menu closed, Bea saw `smelt`; walking off stopped it. No socket errors.

## 2026-12-08 UTC — PR #483 published
- PR #483 CI: test-and-build, verify, verify-xp-persistence all success (Supabase Preview skipped). Squash-merged as `a3889439`.
- Main after merge also holds #484 (Colosseum team) and #489 (DASH payments), merged by others after #483. Main post-merge runs on `a3889439` and `11c1ecf4`: build-and-publish success, verify success; Supabase Preview failure (pre-existing migration-history mismatch, unrelated).
- Render World 1 deploy `dep-dcbu4qmq1p3s73bslo3g` (manual trigger, built main HEAD `11c1ecf4`, which includes #483): live 10:58 UTC. `/healthz` reports `"ok":true,"build":"11c1ecf4ded2"`.
- Not checked: monstergate.online itself in a browser from this container.
## 2026-12-08 UTC — DASH fixes: instant confirmation and a steady button row
- The first real DashPay payment (character slot, 0.10057747 DASH, tx `b01c0750…38f8`) stayed on "Payment seen — confirming": Insight never marks today's InstantSend locks. The membership function now asks Blockchair (`api.blockchair.com/dash/dashboards/transaction/<txid>`, env `DASH_LOCK_URL`) when Insight shows an unconfirmed transfer of exactly the quoted amount, and accepts it once Blockchair reports `is_instant_lock` (or a block). The quote window is measured from Blockchair's first-seen time. If Blockchair cannot answer, the first block confirmation still activates it.
- The check button no longer swaps its label to "Checking Dash…" on every poll; on a phone that made the DashPay button row slide sideways every 5 seconds.
- Files: `supabase/functions/_shared/payChains.js` (`readBlockchairDashLock`, `withDashLock`), `supabase/functions/membership/index.ts`, `src/wallet/membership.js`, `src/wallet/membership.css`, `tests/gatepass-dash.test.js` (2 new tests built from the real Insight and Blockchair answers for that transaction).
- Verification: `npm test` 1537/1537; `npm run build` ok; server tests 189/189; `node server/scripts/smoke.mjs` ok; phone probe (iPhone 13, 390 px, stubbed service): across 3 polls every button and panel kept one size and position.
- Released (user: "Yes deploy"): `membership` edge function v20 (verify_jwt false); PR #495 squash-merged as `e49a7f65`; Pages published (gh-pages `3694616b`), World 1 production verification passed. v20's `_shared/hunterNames.js` was the pre-#491 copy (no reserved-name check); at the user's request `membership` was redeployed as v21 from main, and every deployed file now matches main byte for byte. Not checked: a live accept through Blockchair; the slot paid in tx `b01c0750…` is not credited yet (its window stopped polling at 10:33:38 UTC).

## 2026-12-08 UTC — DASH on a phone: one Open DashPay button, no spinning panel; pasted ids claim earlier quotes
- The user's recording (Android) showed the DashPay panel one word wide and rotating: it had the class `phone`, which `src/style.css` styles as the spinning rotate-your-device icon. Renamed to `mg-gatepass-dash-phone`. The watch message keeps two lines so the card no longer bounces between polls.
- At the user's request, on a phone the panel's own Open DashPay button and the copy address/amount row are hidden; the action row's Open DashPay opens the wallet. The panel keeps the exact-amount text and "Paid already? Enter the transaction id".
- Server: a pasted DASH transaction id now also pays an unused quote of the same account and product with exactly that amount (inside that quote's window), so a payment made before the window made a new quote can be claimed.
- Verification: `npm test` 1547/1547; `npm run build` ok; `node server/scripts/smoke.mjs` ok; phone probe (Pixel 7, game stylesheets loaded, stubbed service): panel 368px wide, card, panel and watch box kept one position across 3 polls; the action row's Open DashPay navigated to `dash:XngU8J2RAvixmeNkdFcDLJ9SjPPkR9W9mB?amount=0.10057747` from the tap; panel button and copy row hidden, transaction id link shown.
- Not checked: DashPay opening from that link on a real phone.
- Not done: the membership function is not deployed and the client is not published (both need the user's approval). Not checked: a live accept through Blockchair; the slot paid in tx `b01c0750…` is not credited yet (its window stopped polling at 10:33:38 UTC).

## 2026-12-08 UTC — Publish: character Skills / PvP / Pet tabs
- User request: "Publish".
- Merged latest `main` (up to #495) into `ccr-d039e19a-ie5asf`. Two conflicts:
  - `server/pvp.js`: main's #484 rates fighters from match "sheets", so a dropped hunter still gets rated. `pvp.log` now rides those sheets: the live session or the match roster snapshot. A kill also updates the roster entry, so it survives a later disconnect.
  - `agent-logs/progress.md`: kept both sides.
- On the merged tree: `npm test` 1549/1549, `npm run test:persistence` 41/41, `cd server && npm test` 189/189, `npm run build` ok, `node server/scripts/smoke.mjs` ok.
- Published: PR 496.
  - CI passed (test-and-build, verify, verify-xp-persistence; Supabase Preview skipped).
  - Squash-merged as `4c465aee`.
  - GitHub Pages "Build and publish GitHub Pages" and "World 1 production verification" succeeded.
  - World 1 (Render `monster-gate-world-1`) was redeployed by hand through the Render API, because the PR changes the server; `/healthz` reports build `4c465aeefa20`, ok: true.

## 2026-12-08 UTC — Separate rating for each Colosseum bracket
- User request: "add separate ratings for each bracket".
- What changed:
  - `pvp.log.brackets[mode].rating`: each bracket starts at 1000 and is bounded 100–3000.
  - At match end, `server/pvp.js` runs the same Elo (K = 32) a second time using only the teams' ratings in that bracket, and moves only that bracket's rating.
  - The hunter rating, and the rank letter it sets, are unchanged.
  - The bracket rating does not reset weekly.
  - Bad or forged saved values are clamped, or fall back to 1000.
- PvP tab:
  - Each card shows its own Rating (1v1) or Team Rating (2v2 / 3v3), even when no full party is formed.
  - The header bar is now labelled Hunter Rating.
- Verification:
  - `npm test` 1550/1550: new bracket-rating unit test; the server Colosseum test checks that the winner's 1v1 rating rises, the loser's falls, and 2v2 stays at 1000.
  - `npm run test:persistence` 41/41.
  - `npm run build` ok.
  - `node server/scripts/smoke.mjs` ok.
- Browser (guest hunter, sample record with ±15/−14 bracket deltas): cards read 1v1 Rating 1,001, 2v2 Team Rating 1,030, 3v3 Team Rating 986 — matching the sample; 0 page errors. Not published yet (branch only).

## 2026-12-08 UTC — Starting kit from Oakhollow quests; storage crate half size and moved
- User request:
  - Hunters start with only their Teleportation Tome. They earn the carving knife, fishing pole, small net and tinderbox from quests available in Oakhollow.
  - The storage crate is drawn about half size.
  - Oakhollow's crate moves in front of the vendor tents, outside the town.
- Quests (`src/data/kitQuests.js`, new journal line "The Hunter's Kit"):
  - Dalla (market): chop 3 birch logs → carving knife.
  - Pip (square): collect 5 feathers from the hens → fishing pole.
  - Old Tobin (farm): slay 3 slimes → tinderbox.
  - The small net stays with Mira's existing first fishing quest ("A Net from Oak Hallow"). Its first talk hands it over.
  - All four quests are open from the start and start by themselves, like the other first quests.
- Tool rules:
  - New `KIT_TOOLS` and `QUEST_TOOLS` (`src/data/gathering.js`); the journal's `ownedTools` keeps them.
  - The bag's Tools tab lists only the Tome until the quests are done.
  - The pole is needed for rod fishing, on the client and on World 1 (`server/world.js` now refuses a rod catch without `fishrod`).
  - The tinderbox is needed to light logs.
  - The knife is needed to open carving and to carve shafts (`progress.hasKit`).
  - Each refusal names the Oakhollow NPC who has the tool.
- Existing hunters:
  - The first load after this change counts a hunter as an existing player if they have a finished quest, a quest tool, any skill XP or any kill.
  - Those hunters keep all four tools, and their kit quests are marked done.
  - New hunters start with only the Tome.
  - The journal's `kit: 2` marker stops it running again; it is also kept by the World 1 save schema.
- Storage crate:
  - `CRATE_SCALE = 0.5` for Oakhollow's crate and the Falenstine Vault crate. Collision, light and nameplate are scaled to match.
  - Oakhollow's crate moved from the square (67.4, 74.2) to (66.6, 89.6): south of the market stalls, on their goods side (away from the town), beside the south road. The debug `tp crate` spot follows.
- Skill quest lines keep their rule of opening at the start with no outside requirement (`tests/quest-integrity.test.js`). Their tool steps point to the kit giver instead, so I did not gate them on the kit quests.
- Tests updated for the intended changes:
  - Trout now needs the pole on World 1.
  - Old Tobin and Pip show quest marks for a new hunter.
  - The Tools tab test and the debug crate spot follow the new rules.
  - Carving needs the knife.
  - The quest checker accepts the `kit` line and kit tools.
- New `tests/starter-kit.test.js` plays each quest through to its tool, checks the existing-hunter migration, the World 1 save schema and the crate size and position.
- Verification:
  - `npm test` 1598/1598.
  - `npm run test:persistence` 41/41.
  - `cd server && npm test` 189/189.
  - `npm run build` ok.
  - `node server/scripts/smoke.mjs` ok.
  - Browser check: running at commit time.
- Fix found in the browser check: Pip stands within talk range of Lira, and F always opened the first NPC listed (Lira). `tryTalk` now picks the nearest NPC in range (`nearestTalkNpc`), commit 5c2ad166.
- Browser (Playwright, a new guest hunter on the dev server):
  - The bag Tools tab started as ["tome"], and all four kit quests (including Mira's net) were active.
  - Lighting birch logs toasted "You need a tinderbox. Old Tobin at the Oakhollow farm has a spare." Opening carving toasted "...Dalla at the Oakhollow market has one for you." and opened no panel.
  - Beside Pip, F opened Pip's quest lines. With 5 feathers the hold step completed, and talking to him finished the quest: Tools became ["tome","fishrod"], and the Tools tab showed 2.
  - The crate stands at (66.6, 89.6) at half size, on the goods side of the red-and-white stall beside the south road, and pressing F beside it offers storage.
  - Quest marks show on Pip and Dalla.
  - 0 page errors.
  - `npm test` 1598/1598 after the fix.
- Not checked in the browser: Dalla's and Old Tobin's quests and Mira's net. Those are covered by `tests/starter-kit.test.js`.
- Not published: changes are only on `ccr-d039e19a-ie5asf`. World 1 needs a redeploy for the pole check on rod catches.

## 2026-12-08 — Hotbar holds only real items; pickaxe and hatchet required; copper tool quests; hatchets in every metal; Tools tab

- Requests (user, mid-publish):
  - "hot bar should only be linked to real items": cut the starter pickaxe, axe, hammer, bow, stones, torch, twin blades, crossbow, wand and field tome from a new hunter's hotbar.
  - Mining needs a pickaxe and woodcutting a hatchet in the inventory. Add a quest for a copper pickaxe and one for a copper hatchet. Add a hatchet for every smithable metal.
  - The knife, pickaxe, hatchet and tinderbox belong in the bag's Tools tab, kept apart from the rest of the inventory.
- Hotbar (commit 4603ac16):
  - `startingHotbar()` in `src/data/items.js` empties the slots of the unowned starter tools (`UNOWNED_STARTER`), keeping 14 slots so saved layouts still load.
  - `restoreItemHotbar` restores an old saved starter-tool slot as empty, never as a copy of another item.
  - What is left: slot 0 holds the hunter's weapon (the plain blade until one is worn), plus the counted potion stacks.
- Hatchets: a `hatchet` kind in `src/data/metals.js` WEAPON_KINDS gives every metal a forged hatchet, copper through dragonite.
  - Same Smithing level as that metal's pickaxe.
  - `hatchetPower` speeds chopping the way pickaxes speed mining.
  - New 3D model `metalHatchet`, with a forge tab "Hatchets", WEAPON_LABEL and the cursor kind.
- Tool requirement:
  - Client: `src/systems/gather.js` `bestPickaxe` and `bestHatchet` (owned and not in storage). Without one, mining or chopping is refused with a toast pointing to Bram, and the node label reads "Needs a pickaxe" or "Needs a hatchet".
  - World 1: `server/world.js` gather refuses mine and chop unless the World 1 record or the roster save holds a pickaxe or hatchet of any metal.
- Quests, from Bram the blacksmith in Oakhollow (`src/data/kitQuests.js`):
  - `kit-pickaxe`: talk, visit Greyrock Pit, talk; rewards the copper pickaxe.
  - `kit-hatchet`: talk, slay 2 slimes, talk; rewards the copper hatchet.
  - Dalla's knife quest now requires `kit-hatchet`, because it chops birch.
- Tools tab:
  - `isToolGear` (catalog) marks every pickaxe and hatchet. They are listed in Tools (`bagTools`, after the knife), not in Gear.
  - They take no bag slot (`bagSlotsFrom`, shared with World 1), the storage box refuses them, and a full bag never turns one away.
  - A quest tool is never auto-equipped as the weapon.
- Existing hunters: the one-time kit migration also gives a copper pickaxe and hatchet to hunters who own none of that kind, so they keep mining and chopping.
- Verification:
  - `node --test tests/*.js server/tests/*.test.js` 1624/1624.
  - `npm run test:persistence` 41/41.
  - New `server/tests/gather-tools.test.js` 3/3: World 1 refuses without a tool, any metal from the save works, and a hatchet does not open a rock.
  - `npm run build` ok.
  - `node server/scripts/smoke.mjs` ok.
- Browser (Playwright, new guest hunter):
  - Hotbar: blade, potion and spirit philter only.
  - Move, attack and roll all work.
  - Mining and chopping are refused with the Bram toasts.
  - Bram's two quests completed: the pickaxe and hatchet are owned, the weapon is not replaced, and bag slots used = 0.
  - Mining then starts.
  - The Tools tab shows the Tome, the Copper Pickaxe and the Copper Hatchet; Gear shows 0.
  - Hatchet thumbnails checked for copper, mithril and dragonite.
  - 0 page errors.
- Test helper: `startWorld` gives test hunters copper tools unless `gatherTools: false`, since the old gather tests mine and chop.
- Failures this task:
  - The first full run hung on the new server test because it shared node objects between tests. Fixed by copying the nodes per test.
  - The first hatchet model was half the size of the old axe and read as a sliver. Enlarged.
- Published 2026-12-08:
  - PR #504 squash-merged as 732aff2f, after CI passed (test-and-build, verify, verify-xp-persistence).
  - "Build and publish GitHub Pages" and "World 1 production verification" both succeeded on 732aff2f.
  - World 1 Render deploy dep-dcc0tk61egvs73f7moj0 was triggered; healthz reports build 732aff2fb48f.

## 2026-12-08 UTC — Ship landing portal (#503); stop after Pages
- Owner Brandon: get the landing page live, then stop. Dropped the rest of the queue.
- #500 (`cursor/world-queue-1dc7`) left as-is on origin `d2f2020c`. Not merged. No ui-polish, launch-blocker PRs, D08/D09.
- #503 (`cursor/landing-portal-1dc7`) merged `origin/main` `732aff2f` (#504), then landing copy:
  - Headline: "Monsters are coming through the Gate."
  - Capacity line: "up to 40 hunters at once" (no "40 spots")
  - Play (`#btn-play` button) calls `openAccount('signin')`. Never `href="/play"`.
  - `/privacy` and `/terms` stay `hidden`.
  - Portal activate prefers Play. 10-day passcode, Gate Pass, accounts, saves, inventory, storage keys, auth logic, `server/`, `mmo.js`, and Supabase untouched.
- Verification:
  - `npm test` 1649/1649
  - `npm run build` ok
  - Persistence not run (no save/auth/server change)
- Next: CI green, squash-merge #503 to main, confirm GitHub Pages, live-check, then stop.

## 2026-12-08 UTC — Beta tour: an interactive 3D landing page ahead of the login card
- Owner ask: make the landing page an exciting, interactive 3D showcase announcing "beta coming soon"; it leads to the login page, which stays as it is.
- Built (`src/landing/showcase.js`, `showcaseScenes.js`, `showcase.css`, `#showcase` markup, hooks in `src/main.js`):
  - The tour is the first page after loading. "Enter the Gate" closes it and shows the existing login card (`#title`, unchanged). The login card has a "Back to the tour" button.
  - Seven scenes staged in the live world with the game's own models: the Gate (click looses monsters), Classes (four class chips, click casts real skills), Bosses (four bosses with a party, click provokes), Skills (mine / chop / fish, click upgrades the tool metal), Gear (six armour sets, click cycles legendary weapons), Colosseum (1v1 / 2v2 / 3v3), Beta ("Beta is coming soon", fireworks, big Enter button).
  - Drag to orbit, wheel / arrows / swipe / rail to change scene, auto-advance every 16 s when untouched (off under reduced motion).
  - Display only: `RemoteHunter` figures and `puppet` monsters. No sign-in, save, socket, damage or loot. Server untouched.
  - Skipped for `#login`, `?tour=0`, sign-in / recovery links, and after entering once in the same tab. `?scene=N` jumps to a scene.
  - The camera picks a bearing with no tree or building in the way (`clearYaw`), and stands further back on phones held upright.
- Verification:
  - `node --test tests/*.js server/tests/*.test.js`: 1655 pass, 0 fail (new `tests/landing-showcase.test.js`, 6 tests).
  - `npm run build` ok. `node server/scripts/smoke.mjs` ok.
  - Persistence not run (no save, auth or server change).
  - Browser (Chromium, software GL): all seven scenes screenshotted at 1440x900; Gate, Classes, Bosses and Beta at 390x844. Click-through of every scene, chip and action, arrow keys, Enter -> login card, Play -> account panel, reload stays on login, Back to the tour: 0 page errors.
- Failures this task: none that needed a retry of approach; staging fixes were iterations on screenshots (camera inside a tree, crops and a villager in front of figures, Colosseum hidden until its group is shown, phone caption overflowing).
- Not checked: frame rate on real hardware (software GL here runs 1.5-4.5 fps, the same order as the title flyover), and landscape phones.
- Not published. Pushed to `ccr-d039e19a-ie5asf` only.

## 2026-12-08 UTC — HARD STOP #500; landing portal ring + remove preview + Pages HTTPS

- Owner: no further commits or pushes to `cursor/world-queue-1dc7` (PR #500). Leave at current head.
- #500 head confirmed unchanged: `1be144260d41121d3853b022f585ce96443b1a99`.
- Portal ring (#508) and remove preview (#509) authorized to merge; do not merge #500, #505, #510.

### 1. Portal ring (#508, merged `beb71c5a`)
- Root cause: live `#title` starts `.hidden` during hunt boot; canvas sized 1×1 and stretched over the CSS ring. Preview showed `#title` immediately.
- Fix: wait for `#title` to leave `.hidden`; `sizeCanvas` refuses boxes under 8px.

### 2. Remove public `/landing-portal-preview/` (`cursor/remove-portal-preview-1dc7`)
- Root cause: Vite extra HTML input emitted `dist/landing-portal-preview/`; Pages copied all of `dist/`.
- Change: drop the extra rollup input, delete the preview folder, fail the Pages job if that path is present.

### 3. Pages HTTPS (report only; no settings change)
- `cname=monstergate.online`, `https_enforced=false`, `https_certificate.state=approved`, `protected_domain_state=null`, `build_type=legacy`, `source={branch:gh-pages,path:/}`.
- Repo `public/CNAME` is `monstergate.online`. Fix is enabling Enforce HTTPS in Pages settings (owner).

## 2026-12-08 — Interactive beta landing page

- Rebased onto the current standalone landing architecture merged in #511. The site root remains the lightweight beta page and the game remains at `/play/`.
- Upgraded the live three.js hero from a bare portal ring to a giant detailed Monster Gate: segmented stone pillars and arch, glowing runes, horned crown, claws, rubble footing, animated braziers, layered metal trim, and a shader-driven swirling inner portal.
- The gate keeps the existing pointer, touch, and device-tilt parallax. Mobile still uses the lower particle and pixel-density budgets, and reduced-motion / low-end devices retain the poster fallback.
- Added a large keyboard- and touch-accessible hit area directly over the inner portal with `ENTER THE GATE` copy.
- Clicking the inner portal or the hero CTA opens `/play/?signin=1`. The game consumes that one-shot route after loading and opens the existing email sign-in form directly. Signed-in hunters continue through the existing account/character flow.
- Kept the countdown, approved beta copy, gallery, waitlist, auth deep-link forwarding, save keys, World 1 connection ownership, and game bundle separation unchanged.
- Verification:
  - `npm run build` — pass.
  - `node --test tests/standalone-landing.test.js tests/landing-portal.test.js` — pass, 24/24.
  - `node server/scripts/smoke.mjs` — pass.
  - `npm test` — attempted. The isolated checkout cannot materialize required binary brand assets through the available GitHub text connector, so unrelated full-suite tests remain for production CI.
  - Desktop/mobile screenshot pass — attempted. The installed Chromium payload is missing and the Playwright browser CDN is blocked.
- Deployment status: pending commit and production workflows.


## 2026-12-09 UTC — Beta tour becomes the landing hero (rebased onto the standalone landing, #511)
- Owner chose: the 3D tour is the landing. Main had meanwhile split the site: `/` standalone landing (never loads the game bundle or sockets), game at `/play/`.
- Design: `/` frames the tour as a lazy iframe of `/play/?embed=tour` (`src/site/tour.js`, started from `src/site/boot.js` after page load/idle). The landing document itself still loads no game code and opens no socket.
  - Frame stays invisible until it posts `mg-tour-ready`; then the giant 2D/3D gate behind it stops and the hero copy becomes screen-reader/SEO-only. If it fails or is not ready in 70 s, it is removed and the poster + gate remain exactly as before.
  - Not offered to reduced-motion, low-end, data-saver or 2G visitors (they keep the poster and gate).
  - Off screen (IntersectionObserver) the frame is told to stop drawing (`embedPaused`).
  - In the frame: no `clearSession`, no rotation recovery (a landing visitor is not signed out of anything), page wheel scrolls the page, vertical touch drags scroll the page, "Enter the Gate" navigates the top window to `/play/?signin=1` (the existing sign-in form).
  - `/play/` itself goes straight to login as on main; the tour only opens there with `?tour=1` / `?scene=N` for review. Removed the in-game "Back to the tour" button and the session "seen" flag.
- Merge: root `index.html` = main's landing; tour markup moved to `play/index.html`; `src/main.js` keeps main's `?signin=1` handling.
- Verification:
  - Full suite 1670 pass, 0 fail (tour tests rewritten for the new design); `npm run build` ok (dist has landing at `/` and game at `/play/`); `node server/scripts/smoke.mjs` ok. Persistence not run (no save/auth/server change).
  - Browser (Chromium, software GL, vite dev): `/` at 1440x900 and 390x844: frame appears after load, becomes ready, tour visible, Enter -> `/play/?signin=1`; `/play/?signin=1` direct: sign-in panel open, no tour; 0 page errors. Seven scenes were checked earlier at desktop size.
  - Bug found and fixed in review: a CSS cleanup matched the wrong selector and cut the tour's styles; restored.
- Not checked: real-GPU frame rate; the iframe on a real phone; Safari/Firefox.
- Published 2026-12-09 (earlier note, added on a new branch because the first branch could not be reset):
  - PR #512 squash-merged as 9435141c after CI passed (test-and-build, verify, verify-xp-persistence).
  - "Build and publish GitHub Pages" and "World 1 production verification" both succeeded on 9435141c; gh-pages `version.json` reports build 9435141.
  - No server code changed, so no Render deploy.

## 2026-12-09 UTC — Follow-up: the owner did not see the new landing page after publish
- Report: monstergate.online did not show the tour after #512.
- Checked: gh-pages was at 9435141 (deployed). A local production build served with `vite preview` shows the tour on `/` (frame appears, becomes ready, Enter -> `/play/?signin=1`), so the code works. Could not load the live domain from this sandbox (proxy blocks it).
- Likely causes (not confirmed on the live site): (1) the tour was only started after the old giant gate had loaded and the page went idle, then stayed invisible until the whole game finished loading, with nothing on screen saying it was coming, so a visitor saw the old gate; (2) GitHub Pages serves the old root page from its CDN for up to ~10 minutes after a deploy (a hard refresh fixes it).
- Fix: the tour frame now starts at once, the old gate no longer loads while the tour does, and the poster shows an "Opening the Gate" loader fed by the game's real load progress. The old gate is brought up only if the tour fails or does not become ready within 100 s. Reduced-motion, low-end and data-saver visitors still get the poster and gate.
- Verification: 1670 tests pass, build ok; production build in Chromium: loader visible at 3 s with progress, tour ready and loader gone, 0 page errors.
- Not checked: the live domain, real-GPU speed, real phones.

## 2026-12-09 UTC — Tour polish: real movement, accurate clicks, class skills, glow; no old hero before the tour
- Owner asks: "make the player movements more real the interaction or accurate and the graphics better"; "Use actual class skills in the attacks"; "It still shows the old landing page for a second loading before the new one pops up we do not want that".
- Movement (`src/landing/showcase.js`): tour hunters now run in, swing three-hit strings, step round their foe, roll or raise a shield when a monster rears back, stagger and get knocked back when struck; bow and staff keep range and keep moving. Monsters turn, chase, wind up, lunge and recover; bosses turn on the party and their told attacks land on the turn. Arena bouts are fought to a winner, then restart. All figures are still display-only puppets (no AI, damage, saves or sockets from the game).
- Class skills: every fighter's rotation casts its own class's real skills (ids checked against `src/data/skills.js` by a test) with the game's cast pose and effect, the skill's name over the hunter, and an area hit sized from the skill's data.
- Interaction: a press acts on the figure under the pointer (picked by its projected size) or the ground point under it; hovering a figure names it and what a click does. Damage numbers and health bars are pinned over figures. The rail no longer scrolls the parent landing page.
- Graphics: optional bloom pass for the tour only (`src/landing/showcasePost.js`, loaded on demand, off on phones/low quality/reduced motion, `?glow=0` turns it off); camera shake on heavy blows; scene arrival settles in; the hunt camera follows the fight; arena camera moved inside the pillar ring (a pillar cap used to cross the view).
- Landing first paint: an inline script in `index.html` marks the page `tour-pending` before anything is drawn where the tour will run, so the poster and old hero copy are not painted first; a dark hero with the "Opening the Gate" loader shows instead. The mark is lifted if the tour is not coming (poster path, tour failure, or script never loading: 8 s timer).
- Verification: `node --test tests/*.js server/tests/*.test.js` 1674 pass, 0 fail; `npm run build` ok; `node server/scripts/smoke.mjs` ok. Chromium (software GL): all 7 scenes ran 12–14 simulated seconds with 0 errors (monsters slain, arena bout won, boss enraged); hover on a monster showed its label and a click cast "Warrior: Whirlwind" at it; landing at 0.7 s had the poster hidden, copy collapsed and loader shown, then the tour became ready and Enter went to `/play/?signin=1`.
- Not checked: a click on open ground moving the hero (the test point was off screen), real-GPU frame rate with the glow pass, real phones, Safari/Firefox, the live domain. `npm run test:persistence` not run (persistence untouched).
- Status: committed and pushed to the polish branch; not published (no PR) until the owner asks.

## 2026-12-09 UTC — Tour monsters use their own skills (e.g. the Darksycle Dragon takes flight)
- Owner asks: "Make sure in the tour the monsters are using their skills as well like for example the dark circle dragon should fly up at some point".
- Before: tour bosses played a scripted list of poses with one generic shockwave, and the Darksycle list held a breath it does not have; its flight was the third move (~14 s in, the scene auto-advances at 16 s), with no air attacks or dive. Small monsters only lunged.
- Change: every tour monster now runs its own game AI (chase, telegraphs, attacks, the dragons' flight with air attacks and dive, Volcanum's lava breath, the Yeti King's rakes/breath/leap slam, the Giant Budge Dragon's gust and sweep, tiger stalk and swipes, bites and charges). A one-line hook in the puppet branch of `Monster.update` (`if (this.drive?.(dt)) return;`) lets the tour run it; the monster stays a puppet outside that call, so `net/mmo.js` still never syncs it. While the AI runs it sees a guarded game: its quarry is a stand-in for a tour fighter whose `hurt` is the tour's own hit (rolls dodge, shields block), no `net`/`mmo`/`remotes`, its projectiles are spawned `cosmetic` with no damage and the tour lands them on the fighter in their path, camera shake and floating words go to the tour. If a monster's AI throws, the tour falls back to its old puppet brain for that monster.
- Also: dragons take flight 2.5–4 s after the boss appears; Provoke makes the boss act now (every other press sends a dragon up); a boss below half tour health enters its real frenzy; the boss camera follows the fight and sits a little further back; the white hit flash is rate-limited (four hunters kept the bosses white); Gate monsters have more health so they fight back before falling.
- Verification: `node --test tests/*.js server/tests/*.test.js` 1675 pass, 0 fail; `npm run build` ok; `node server/scripts/smoke.mjs` ok. Chromium (software GL), fast-forwarded 12–20 s per boss, 0 errors: Darksycle slash/sickle/gloom + ascend/air/descend (airborne at 4–5.4 s, hover 5.2), Volcanum breath/slash/tail + flight (hover 6.6), Yeti King roar/rakes/breath/leap slam, Giant Budge gust/sweep; hunt scene tiger stalk/swipes and orc bites. Real time: one Provoke press and the dragon was in the air; screenshot shows it airborne.
- Not checked: real-GPU frame rate with the monsters' full effects, real phones, the live domain.
- Status: committed and pushed to `claude/tour-monster-skills-1796780879`; not published (no PR) until the owner asks.

## 2026-12-09 UTC — Loading screen: the game's own Gate pulsing red on black; tour camera no longer goes dark
- Owner asks: "At the opening the gate loading bar for the landing screen I want a giant monster gate in the background with a light glow pulse"; "Use the actual in game Monster gate for the loading side of the landing screen"; "I want the gate facing straightforward and everything else behind it black with it pulsing red so it's only visible when the pulse happens"; "the landing page keeps going black for a second and then coming back ... fix this".
- Loading screen: `public/site/gate-loading.webp` (30 KB) is a render of the in-game Oakhollow Gate model (`world.gatePortal`), alone and straight on, cut onto black. `index.html` shows it only while the tour is pending; `site.css` fades it from nothing to full and back every 3.4 s under a red multiply wash with a red glow, so between pulses the screen is black. Loader sits below the rift. (Two earlier tries in this task, a drawn SVG gate and a scenic render, were replaced at the owner's direction.)
- Going black: not reproduced on the live site (not reachable from here). Checked the glow pass for all-black frames: 74 real-time frames of the boss scene, 0 black. Found a real cause instead: since #514/#515 the camera follows fights and can pass through a tree's foliage, from inside which the whole view is dark (seen when a test camera was placed in the trees by the Gate). Fix: `dodgeYaw`/`viewClear` in `src/landing/showcase.js` swing the view aside whenever a tree, rock or building is on the camera's line to the scene. Whether this was the only cause of what the owner saw is unconfirmed.
- Verification: `node --test tests/*.js server/tests/*.test.js` 1677 pass, 0 fail; `npm run build` ok (image and markup in dist); `node server/scripts/smoke.mjs` ok. Chromium: loading screen captured at pulse peak, middle and trough on desktop and phone (black at the trough, Gate red at the peak); scenes 1–3 simulated 14 s with 0 errors after the camera change.
- Not checked: the live domain, real devices, whether the blackouts are gone for the owner.
- Status: committed and pushed; not published (no PR) until the owner asks.

## 2026-12-09 UTC — Loading-screen Gate: finer build, much more detail, 2000 px
- Owner ask: "We need to make the gate visuals and details much better and higher resolution then publish".
- Before: the loading image was a 760 px capture of the in-game Gate scaled up to 960 px (soft, blocky rift).
- Change: `buildRuneGate(detail)` in `src/world/runeGate.js`. Detail 1 (the default, what every placed Gate uses) is unchanged: its geometry fingerprint (sha1 of positions, colours, normals) is identical before and after. A higher detail builds the same Gate from voxels that many times finer: round arch, voussoir joints, mortar joints cut into the ashlar, chipped stone, chamfered pillar ribs, bevelled gold, a faceted ruby in a gold bezel, gems on the pillar bases, rune strokes on every voussoir and along the plinth, finer portal rings. `public/site/gate-loading.webp` is now a 2000 x 2000 render (141 KB) of the detail-4 Gate (17x the geometry), alone, straight on, on black, with a soft glow added to the lit parts. The red wash over it is lighter (0.72 -> 0.55) so the gold and stone read. No placed Gate asks for the fine build, so in-game cost is unchanged.
- How the image was made (not in the repo): a throwaway page placed one detail-4 Gate in an empty black three.js scene, 2400 px canvas, 16 degree lens straight on; cropped, glow added and scaled to 2000 px with PIL.
- Verification: `node --test tests/*.js server/tests/*.test.js` 1678 pass, 0 fail; `npm run build` ok (141 KB image in dist); `node server/scripts/smoke.mjs` ok. Chromium: loading screen captured at pulse peak and trough on desktop and phone (Gate sharp and red at the peak, black at the trough).
- Not checked: the live domain, real devices, download time of the larger image on slow phones.

## 2026-12-09 UTC — Landing waitlist replaced by real account creation; welcome email; game-style form
- Owner asks: "What do we need to make the waiting list email sign up work?"; "Could we not make the waiting list like the regular account creation and the email sent would just say welcome to the beta ... create your account today and be ready for launch?"; "Yes go ahead and publish"; "The UI needs to match the games ui".
- Before: the landing waitlist form validated the email and discarded it (client-only stub). No waitlist table or function existed on Supabase (checked the live project).
- Landing: "Create your account today" form (email + password) calls the existing `signup` edge function, the same one the game uses, so signups are real game accounts. Success shows "Your account is ready" and an "Enter the Gate" button to `/play/?signin=1`; an existing email gets "already has an account"; "Already have an account? Sign in" link. Hero button and FAQ now say create your account; the FAQ no longer promises an emailed pass code. `src/site/waitlist.js` replaced by `src/site/signup.js`.
- Look: `src/site/gameui.css` gives the form the game's sign-in panel (gold-cornered frame, socket inputs, pixel labels, stone plate button, red rune button), artwork copied from `src/ui/glass.css` and scoped to `.join-card` (the game theme files restyle html/body, so they are not loaded on the landing).
- Welcome email: `supabase/functions/_shared/welcomeEmail.js`; `signup` sends it through Resend after the account is made, only when the `RESEND_API_KEY` secret exists (optional `WELCOME_FROM`, default `Monster Gate <welcome@monstergate.online>`). Without the key nothing is sent; a failed send never fails signup. Deployed to Supabase as `signup` v5 (see failures.md: v4 had a placeholder file for ~35 s).
- Owner to do: Resend account, verify monstergate.online in Resend (DNS records), add `RESEND_API_KEY` as a Supabase edge function secret.
- Verification: `node --test tests/*.js server/tests/*.test.js` 1681 pass, 0 fail; `npm run build` ok; `node server/scripts/smoke.mjs` ok. Chromium (desktop + phone): short password shows the game-style error; a valid submit posts `{email, password}` to `/functions/v1/signup` (mocked) and shows the success card; 0 page errors. Live `signup` v5 answers invalid input with 400 (no account made).
- Not checked: a real account created end to end from the landing on the live site (not reachable here); a welcome email actually delivered (no Resend key yet). `npm run test:persistence` not run (no save/persistence code touched).

## 2026-12-09 UTC — Free 10-day Gate Pass for every new account, switching on January 1
- Owner ask: "Make sure supabase is sending the welcome email with the 10 day gate pass that works and activates the 1st of January".
- Design: no code to type. `supabase/migrations/20261209120000_welcome_passes.sql` adds `welcome_passes` (one row per account), `grant_welcome_pass(user)` (pass starts at launch, 2027-01-01 08:00 UTC = 12:00 AM PT like the site countdown, or at once after launch), `activate_welcome_passes()` (adds 10 days to `memberships.expires_at`, the field the game already reads, same as a redeemed pass code) and a pg_cron job `activate-welcome-passes` every 10 minutes (no-op before launch). Table and functions are service-role only.
- `signup` (Supabase v6) grants the pass right after it creates the account, then sends the welcome email (subject "Welcome to Monster Gate: your 10-day Gate Pass") describing it. Applies to accounts made in the game too. Landing copy, success message and FAQ mention the pass.
- Why not the existing MG- pass codes: a code redeemed before launch would start the 10 days at once, and changing redemption needs a hand redeploy of the 47 KB `membership` function. An account-bound pass cannot be shared or lost.
- Live checks: migration dry-run in a rolled-back transaction (pending before launch, membership untouched, second grant no-op, after launch exactly +10 days once); migration applied; RLS on, anon/authenticated cannot read the table or call the functions; cron job active. End to end on live: one test account `mg-welcome-check-…@example.com` created through the live `signup`, its pass row read back (starts 2027-01-01 08:00 UTC, not active, no membership), then the test user deleted.
- Also: `tests/support-api.test.js` required the support migration to be the newest file; now checks it runs after the save-history migration (its actual intent).
- Verification: `node --test tests/*.js server/tests/*.test.js` 1682 pass, 0 fail; `npm run build` ok; `node server/scripts/smoke.mjs` ok.
- Not done / owner to do: emails are only sent once `RESEND_API_KEY` is set as a Supabase function secret (Resend account + monstergate.online DNS verification). Accounts created before this change have no welcome pass.

## 2026-12-09 UTC — Published: landing account signup (#517) and free 10-day Gate Pass (#518)
- #517 squash-merged as cb927617, #518 as 40d78e9a, each after `test-and-build` and `verify` passed. For #518: "Build and publish GitHub Pages" success, "World 1 production verification" success; gh-pages `version.json` reads build 40d78e9 and its `index.html` carries the new account form and pass wording.
- Supabase: `signup` v6 deployed (grants the pass, sends the welcome email when `RESEND_API_KEY` exists); `welcome_passes` migration applied with cron job `activate-welcome-passes`. No server change, so no Render deploy.

## 2026-12-09 UTC — Loading Gate: still Gate, red light pulsing behind it, turning whirlpool
- Owner ask: "the monster gate is not supposed to pulse they're supposed to be a red light behind it that pulses that way the gate becomes visible when the light peaks it's pulse also the gate Whirlpool needs to be swirling". Also: no welcome-pass backfill for older accounts (only new signups), so nothing changed there.
- Layers in `.hero-loadgate-art` (nothing on the Gate itself animates): `.hero-loadgate-light` (red radial glow behind, `lg-light` 0 to 1 to 0 over 3.4 s); `img.hero-loadgate-stone` (the detail-4 Gate re-rendered with a transparent background); `.hero-loadgate-shade` (black, masked by `gate-shade.png`, the Gate silhouette slightly grown, `lg-shade` 1 to 0.15 to 1), so the stone is black at the trough and lit at the peak; `.hero-loadgate-rift` (masked by `gate-opening.png`, the arch opening as seen past the stone) holding two whirlpool layers rendered from the game's rift shader, spinning continuously (7 s reverse and 9 s forward). Reduced motion: still frame, half lit, no spin.
- Whirlpool frames: the rift shader copied into the render page with its fade-out threshold removed and its angle terms made seamless; the in-game shader is unchanged.
- Verification: `node --test tests/*.js server/tests/*.test.js` 1682 pass, 0 fail; `npm run build` ok (mask URLs resolve to /site/…; Pages builds with base /); `node server/scripts/smoke.mjs` ok. Chromium desktop 1440x900 and phone 390x844: computed opacities at 0 ms light 0 / shade 1 / rift 0, at 1700 ms light 1 / shade 0.15 / rift 1; swirl rotation advances between samples; screenshots show the Gate lit from behind with a red halo at the peak and dark between, whirlpool only inside the arch.
- Not checked: real devices and the live domain.

## 2026-12-09 UTC — Published: loading Gate with red light behind and turning whirlpool (#520)
- Owner: "Yes merge and publish". #520 squash-merged as 6295eab3 after `test-and-build` and `verify` passed. "Build and publish GitHub Pages" success, "World 1 production verification" success; gh-pages `version.json` reads build 6295eab and its `index.html` carries the new light and whirlpool layers. No server change, so no Render deploy.

## 2026-12-09 UTC — Login card, first tour scene, crypto on the landing, back button
- Owner asks: login page UI off and not quite centered; remove "Log in with Klever" and "Sign in with email" (Play goes to the same place); the first landing scene shows the Gate mostly blocked by trees (use a different viewpoint); advertise that we accept crypto and flash the coin logos one at a time; Back from the login screen showed the login page's loading screen instead of the landing's.
- Login: `play/index.html` loses `#btn-account-signin` and `#btn-wallet`; the title is now Play + "Create an account" (Play opens the sign-in form). `src/main.js` no longer binds them (`refreshWalletUi` no longer needs the Klever button); the Klever sign-in code and Account-settings wallet linking are untouched. Measured with Chromium: Play was 7 px off centre on a phone (320 px button in a 307 px column); card ran off the bottom of a 1440x900 screen with a narrow left-aligned form and dead gaps. New `src/ui/loginCard.css` (loaded last): panel 340 px, one column, empty hint/error rows take no room, Forgot password right-aligned, Play capped to the card, and while the form is open the controls row and small logo give the card height; every control centred on x=720 / 195.
- First scene: camera moved from the south through the woods (dist 22, lift 2.2, yaw 0.3) to the south-east, higher and further back (dist 28, lift 5.5, yaw 0.8, phone 1.22x), checked in screenshots at 1440x900 and 390x844 (whole Gate and whirlpool visible, guards in front).
- Crypto: new band "We accept cryptocurrency" (CSS-only flash: KLV, CRO, SOL, DASH one at a time on an 8 s loop, plus a full list; the list alone under reduced motion) and a hero line linking to it. Coins are the ones the Gate Pass really takes (payChains.js); logos are 192 px webp copies of the game's own `public/brand/*-logo.png`.
- Back button: root cause (not reproducible in headless Chromium, which has no back/forward cache): landing restored from the bfcache brings its tour frame back, and the game page's own `pageshow` handler reloads itself, flashing the game's loading screen in the hero. Fix: the landing reloads itself on a persisted `pageshow` (its own Opening the Gate loader shows, as on a first visit), and the game page's reload is skipped inside the tour frame. Checked by dispatching `pageshow` with persisted true/false (reloads only when true). A real phone/browser back swipe was not tried.
- Verification: `node --test tests/*.js server/tests/*.test.js` 1686 pass, 0 fail; `npm run build` ok; `node server/scripts/smoke.mjs` ok. Tests updated for the removed buttons and added for the scene camera, back handler, crypto band and login card.
- Not checked: real devices, the live domain, the bfcache path in a real browser.

## 2026-12-09 UTC — Published: login card, first scene, crypto band, back fix (#522)
- Owner: "Merge and publish". #522 squash-merged as 1e2d47f1 after `test-and-build`, `verify` and `verify-xp-persistence` passed. "Build and publish GitHub Pages" success, "World 1 production verification" success; gh-pages `version.json` reads build 1e2d47f; its landing `index.html` has the "We accept cryptocurrency" band and its `play/index.html` has no Klever or email sign-in buttons. No server change, so no Render deploy.

## 2026-12-09 UTC — Launch offers visible on phones
- Owner: "I don't see the crypto advertisement or the free 10-day pass notice on the mobile display".
- Root cause: both lived in sections far below the hero (the crypto band 6,420 px down a 7,686 px page), and on a phone the 3D tour fills the hero and takes every touch, so a visitor cannot swipe the page down to them; the hero copy that mentioned them is hidden once the tour runs.
- Fix: a `.hero-promo` panel over the tour (above its frame and loader): "Free 10-day Gate Pass with every new account" (links to the sign-up form) and "We accept crypto" with the KLV, CRO, SOL and DASH logos flashing one at a time (links to the crypto section). Phone: a strip under the title, Enter and Beta rows (360 and 390 px wide checked); tablet: a strip under the title row; wide screen (1100 px up): centred in the top bar. Hidden only while the tour is still loading, so the loading Gate stays clean. Reduced motion: the first logo, still.
- Verification: `node --test tests/*.js server/tests/*.test.js` 1687 pass, 0 fail; `npm run build` ok; `node server/scripts/smoke.mjs` ok. Chromium with the live tour at 390x844, 360x640 and 768x1024: panel on screen, clear of the brand, Enter and Beta, over the tour. The 1440 wide placement was seen only over the fallback hero (the tour was still loading in that run).
- Not checked: real devices; the wide-screen placement over the live tour.

## 2026-12-09 UTC — Published #524; unboxed offers with all four logos; phone info panel is a drop-down
- #524 (launch offers over the tour) squash-merged as 8fb0e657 after `test-and-build` and `verify` passed; "Build and publish GitHub Pages" and "World 1 production verification" success; gh-pages `version.json` build 8fb0e65 and its `index.html` carries `hero-promo`. #523 (the #522 publish note) merged earlier as d1e48b76. No server change, so no Render deploy.
- Owner: "We don't need a box and a background behind the we accept crypto and the free 10-day pass notification. Instead of we accept crypto integrated and show all four logos below it. Also on mobile let's make the information section above the tabs a drop-down option so mobile can have a bigger viewpoint".
- Offers: no box, border or background any more; plain text with a dark edge so it reads over the scene. "We accept crypto" now has all four logos (KLV, CRO, SOL, DASH) in a row under it, still (the flashing one-at-a-time version stays in the crypto section lower on the page).
- Drop-down: on a phone layout (width up to 760 px, or portrait) the tour's caption shuts by default to its kicker and a two-line title (96 px tall instead of 270-290 px at 390x844 and 360x640); a chevron in its corner opens everything under the title (text, chips, action button, note) and shuts it again. Wide screens never fold. `src/landing/showcase.js` (`setFold`), `showcase.css`, `play/index.html` (`#sc-fold`, `#sc-body`).
- Verification: `node --test tests/*.js server/tests/*.test.js` 1688 pass, 0 fail; `npm run build` ok; `node server/scripts/smoke.mjs` ok. Chromium with the live tour at 390x844, 360x640 and 768x1024: starts folded, click opens (270/286/194 px) and shuts, offers readable and clear of the brand and Enter and Beta.
- Not checked: real devices; the wide-screen placement of the offers over the live tour; the drop-down on a phone held sideways (it uses the sideways layout's own rules and was not changed).
## 2026-12-09 — Welcome email from the owner's Gmail (no DNS)
- Owner chose Gmail over Resend and DNS. The Gmail connected to Claude is monstergateonline@gmail.com.
- `_shared/welcomeEmail.js`: new `mailer` option for `sendWelcomeEmail`, which wins over Resend, plus `gmailFrom()`.
- `signup`: when the `GMAIL_USER` and `GMAIL_APP_PASSWORD` function secrets are set, it sends through smtp.gmail.com:465 (nodemailer, 8–10 s timeouts); otherwise behaviour is unchanged. It logs `welcome email sent|skipped|failed`.
- The email still carries the 10-day Gate Pass line ("switches on by itself … January 1, 2027 at 12:00 AM Pacific, and runs for 10 days").
- Verified:
  - `npm run build` ok; `npm test` 1688/1688, including a new test for the Gmail path and the pass text in both text and html.
  - Preview of the exact email sent through the Gmail connector to the owner's inbox.
- Not done:
  - The owner must create a Google app password for monstergateonline@gmail.com (needs 2-Step Verification), then add the `GMAIL_USER` and `GMAIL_APP_PASSWORD` Supabase function secrets.
  - Merge and `signup` deploy await approval.
  - Live SMTP send from Supabase not yet tested; no Deno available here to type-check index.ts.

## 2026-12-09 — Welcome email confirmed; character slot $5; dragon browser icon
- Welcome email: the owner signed up on the live site and got the email (in spam). The edge log shows `welcome email sent`, and the new account's welcome pass starts 2027-01-01 08:00 UTC.
- Slot price $3 → $5:
  - `SLOT_PLAN` in membership.
  - Pay window option (total 5, "$5.00").
  - Character select button and text, the slots-full message, admin "sold ($5 each)", docs and comments.
  - Migration `20261209140000_slot_price_5.sql` lets slot quotes be 3.00 or 5.00; old quotes stay valid. Gate Pass prices are unchanged.
- Browser icon: the owner's new logo is cropped to the dragon head inside the gate, at all sizes:
  - favicon.ico (16/32/48), favicon-16/32, apple-touch-icon 180, manifest icon-192/512.
  - Links are cache-busted with `?v=dragon1` on index, play, admin and reset-password, and the manifest is now v=4.
- Verified: `npm test` 1691/1691; `npm run build` ok and dist has the new icons; `node server/scripts/smoke.mjs` ok.
- Pending owner approval:
  - Apply the slot migration first, because the database rejects 5.00 slot quotes until then.
  - Then deploy `membership`, then merge to publish the site.

## 2026-12-09 — Landing tour always at full High quality

- Cause: the landing hero's 3D tour (/play/?embed=tour) could draw at lower quality in four ways:
  - adaptResolution dropped the render scale to as low as 55% whenever frames averaged over 24 ms.
  - A lower preset saved in the game, or the crash-recovery Low budget, carried over into the tour.
  - Touch devices skipped the glow and some actors (`lite`).
- Fix: when embedded, the Game uses defaultQuality() (High: dpr 2, 3072 shadows, full density), with lightBoot off (antialias, high-performance GPU) and no adaptive resolution. Showcase.lite is false inside the frame. The game's own /play page is unchanged.
- Verification: npm run build passed; npm test passed 1692/1692; node server/scripts/smoke.mjs passed. Added a test in tests/quality.test.js.
- Browser check: built dist; landing page at 2x device scale with a saved Low preset; swiftshader, which renders slowly. The tour frame's canvas stayed 2560 px wide for 1280 CSS px (full dpr 2, no adaptive drop) for 40+ s after the tour opened. One local 404 for a resource the static server does not host.
- Not deployed yet: the branch ccr-81a4e261-p4hmfr needs a PR merged to main to publish.
## 2026-12-09 UTC — Published: unboxed offers, four logos, phone drop-down (#525)
- Owner: "Merge and publish live". #525 squash-merged as 698c0683 after `test-and-build` and `verify` passed. "Build and publish GitHub Pages" success, "World 1 production verification" success; gh-pages `version.json` reads build 698c068; its `play/index.html` has the `sc-fold` drop-down and its landing `index.html` the unboxed `promo-coins`. No server change, so no Render deploy.

## 2026-12-09 UTC — Ravenous Snow Yeti sculpted to the Yeti King's standard
- Owner: "We need to improve the visuals of the ravenous snow yeti just like we did for the snow yeti King". Branch `claude/snow-yeti-sculpt-1796806991`.
- `src/entities/yetiKing.js` now sculpts both yetis on the one skeleton. The King is unchanged apart from cleaner straps on his back (mantle fur no longer grows through them). The Snow Yeti is the wild form: the same layered icicle-tipped fur, roaring face, lit eyes, tusks and ice claws, with thin worn straps knotted on a bone toggle, a shorter torn loincloth, a shaggy crest and a few shards of ice. No crown, no axe.
- `src/entities/yeti.js` is now a thin wrapper; the old speckled painters and `yetiDetail.js` are removed. Parts and joint positions are the same, so `yetiAI.js` poses it as before. This is a shared client model, so every player sees the same yeti.
- Cost: Snow Yeti 137,432 triangles (was 183,260), drawn at 1.15 voxels per rig unit, so its voxels on screen are smaller than before. Each kind is carved once (about 0.5 s for the Snow Yeti, 0.75 s for the King in node) and cloned after that (about 1 ms), sharing geometry (`userData.sharedGeo`); each yeti owns its material. Before, every spawn re-carved the model, four at a time on the peak.
- Verification: `node --test tests/*.js server/tests/*.test.js` 1694 pass, 0 fail before merging main; after merging main (56129254) 1693 pass, 1 fail, and the one failure (`tests/weapon-rig.test.js`, budgegreatsword grip) failed the same way on main itself (see `failures.md`); it was fixed on main by #530 (c6c78ffb) and this branch was brought up to date with it. `npm run build` ok, `node server/scripts/smoke.mjs` ok. Rendered front, back, side, three-quarter and open-jaw views in Chromium and compared them with the old model and the King. In the live tour (`/play/?scene=0`, the real `Monster` class and game lighting) spawned three Snow Yetis, disposed a fourth, no page or console errors.
- Not checked: a fight on the Yeti Peak in a signed-in World 1 session, and real devices.
- Also carries the #525 publish note from PR #526, so that PR is no longer needed.
## 2026-12-09 UTC — Greatsword carry rebuilt: low at the sword-hand side, both fists on the hilt
- Owner: "fix the new great sword handling style the sword should be held to the left side of the Hunter angled down almost as if dragging it from the weight and the grip needs to look correct". Branch `claude/greatsword-carry-1796808002` off main (43bb9f59).
- State found on main: the four greatsword commits (6c802847..43bb9f59) left both fists inside the torso at the belt with the sword floating at the hip, and `tests/weapon-rig.test.js` red (`budgegreatsword: main grip is in front of the chest`), so `verify` was failing on main.
- New carry (`trailGreatsword` in `src/entities/hunterArms.js`, replacing the greatsword branch of `guardLongWeapon` and the wrist-only solve):
  - Both fists meet on the hilt in front of the belt, pommel toward the far hip, as low as the two short arms reach with elbows bent. The torso turns 0.9 rad toward the sword (`GREATSWORD_STANCE_YAW`), head kept on the way ahead, so in the hunter's own frame the blade runs back along the sword-hand side. That is the hunter's left, and the left of the screen from behind.
  - The blade stands on its cutting edge and falls as steeply as keeps its whole edge 0.07 above the ground, from a per-sword edge profile (`bladeProfile`, measured once when the sword is taken in hand), so long and curved blades (Gloomreaver) drag without sinking in.
  - Each fist is turned so the hilt runs through it: free roll about the forearm, up to 0.7 rad of wrist bend, solved together with the arm reach. The second hand is solved onto the hilt after the sword arm.
  - The pose eases in over about 0.2 s after a draw or a swing; attacks, casts, rolls and the other long-weapon guards are unchanged.
- Same `Player` code draws other hunters (`RemoteHunter`), so everyone sees the same carry.
- `tests/weapon-rig.test.js`: greatswords are now checked for the trailing carry instead of the forward guard (fists in front of the belt and outside the body, second hand within 0.02 of its grip, hilt through both fists, blade back, down, on the sword side and on its edge, lowest point 0 to 0.3 above the ground, torso turned), for all 34 greatswords.
- Verification: `node --test tests/*.js server/tests/*.test.js` 1691 pass, 0 fail (the red test on main is green again); `npm run build` ok; `node server/scripts/smoke.mjs` ok. Swept all 34 greatswords on both body builds (bare and iron chest) in node: second-hand gap 0.000, no fist inside the torso, lowest point 0.03 to 0.17 above the ground. Rendered standing, running, mid-swing and after-swing poses in Chromium from behind, front and both sides. Ran the landing tour's warrior (Volcanum's Greatsword, real engine) through idle, moving and attacking with no page errors.
- Not checked: a signed-in World 1 session and real devices; how the carry reads on steep slopes (the point is kept off flat ground only).

## 2026-12-09 UTC — Published: greatsword carry (#530) and Snow Yeti sculpt (#529)
- Owner: "Merge and publish". #530 squash-merged as c6c78ffb after `test-and-build` and `verify` passed. The Snow Yeti branch was then brought up to date with main (the greatsword test is green again), its checks passed, and #529 was squash-merged as 8ec24011.
- "Build and publish GitHub Pages" success and "World 1 production verification" success on 8ec24011; gh-pages `version.json` reads build 8ec2401. No server/ change, so no Render deploy.
- PR #526 (the #525 publish note) was closed: its note already went in with #529.
- Not confirmed by the owner: the new greatsword carry and the Snow Yeti on real devices or in a signed-in World 1 session.

## 2026-12-09 — Landing: black flashes, "Crypto integrated", crypto top right on phones

- Owner asks: "The landing page is flashing black again and we didn't change the text from we accept crypto to crypto integrated then we need to move that crypto integrated and the logos to the top right of the page on mobile".
- Black flashes, likely cause, not reproduced: PR #531 turned the tour's glow pass on for phones and tablets in the landing frame. The pass uses an EffectComposer with 4x multisampled full-screen half-float targets plus bloom mip chains. On a phone that costs enough GPU memory to lose the WebGL context, and while the context is lost the loop draws nothing (black) until the browser restores it. Fix: `Showcase.loadPost` skips the glow on touch devices again. Everything else from #531 stays: High preset, no adaptive resolution, antialiasing, the full cast. Neither the black flashes nor the fix was checked on a real phone (none here).
- Text: "We accept crypto" is now "Crypto integrated" in the hero offer and the hero note, and the crypto section heading "We accept cryptocurrency" is now "Crypto integrated".
- Phones (up to 520px): "Crypto integrated" and the four logos sit in the top right corner beside the title, Enter and Beta rows; the free Gate Pass offer sits under the Beta row. Under 380px wide, "Crypto integrated" goes on two lines so it clears the title. Tablets are unchanged. Desktop 1100–1399px: the offers moved to a strip just under the title, because the centred top-bar row ran into "Beta coming soon" (the new text is one character longer, and it was already tight). From 1400px: centred in the top bar, shifted 26px left with an 18px gap.
- Verification: npm test 1701/1701; npm run build ok; node server/scripts/smoke.mjs ok. Chromium screenshots (agent-logs/landing-crypto-shots/): iPhone 13, iPhone SE, desktop 1280 and 1440. No overlaps.

## 2026-12-09 — Browser icon: dragon under new file names

- Owner: "The monstergate.online browser icon is still the old monster gate image we need to use the new one provided".
- Found: the published icons (favicon.ico, favicon-16/32.png, apple-touch-icon.png, manifest icons) already were the dragon from #528 (byte-identical on gh-pages), so what the owner sees is a cached icon. Browsers keep favicons in their own store for days, and a `?v=` change does not always evict one.
- Fix: the dragon icons (regenerated from the owner's logo, same head crop) now live under new file names, `public/brand/dragon/` (favicon.ico 16/32/48, favicon-16/32/48.png, apple-touch-icon.png, icon-192/512.png). index.html, play/index.html, admin.html, reset-password/index.html and the manifest point at them, and the manifest link is `?v=5`. The old root paths hold the same images for browsers that probe /favicon.ico. Test updated in tests/mg-boot.test.js.
- Verification: npm test 1701/1701; npm run build ok (dist has brand/dragon/*, pages link them); smoke ok.
- Not checked: the live domain in a real browser (blocked from this container). A browser that already cached the old icon under the old name still shows it until its favicon cache clears, so the first look may need a different browser or a private window.

## 2026-12-09 — Link preview card: the new MONSTERGATE logo

- Owner (with a screenshot of a monstergate.online link card on X): "It's still shows the old icon". The card is the Open Graph / Twitter image, `brand/og-image.jpg`, which still held the old ".online" logo. It is separate from the browser tab icon fixed in #528 and #535.
- Fix: `public/brand/og-monstergate.jpg` (1200x630, the owner's MONSTERGATE logo on black, fitted whole). index.html and play/index.html point og:image and twitter:image at it (new file name, so X and other crawlers fetch it again) and add og:image width, height and alt. `og-image.jpg` carries the same image for anything still linking it.
- Verification: npm test 1701/1701; npm run build ok (dist has the file); smoke ok.
- Not checked: the live link card. X, Facebook and similar sites keep their own saved copy of a page's preview for days, so a link already posted may keep the old card; a fresh post of the link, or a refresh through the platform's own tool, picks up the new one. Not checked from here (live domain blocked).

## 2026-12-09 — Admin Traffic tab: visits, new and returning visitors, sources

- Owner: "We need to make it so the admin dashboard shows all web activity visits new visits revisits all of this analytical data should be displayed on the admin dashboard".
- Tracking (new): `src/site/visit.js` sends one beacon per page load from the landing page, the game page (/play/, but not the landing's embedded tour frame) and the password reset page. A random visitor id kept in localStorage tells new from returning visitors. A session id kept in sessionStorage ends after 30 idle minutes, which separates visits from page views. It sends the path, the referrer, the utm_source/ref tag, the language and the screen width. It never throws or delays the page, and skips automated browsers (navigator.webdriver).
- Edge function `track` (new, verify_jwt false, publishable key): `_shared/visits.js` cleans the beacon, reads device/browser/system from the user agent, drops bots and link-preview fetchers, and keeps only the referrer's host. It inserts into `site_visits` with the service role. No IP address and no account id are stored.
- Migration `20261209160000_site_visits.sql` adds:
  - the table `site_visits`, with RLS on and no client grants;
  - `site_analytics(p_days)`, which only service_role can execute. It returns: totals (page views, visits, unique, new, returning, return visits, bounces, active in the last 5 minutes, all-time visitors); new and returning visitors per UTC day; the top 10 pages, referrers, campaigns, devices, browsers, systems and languages; and the latest 50 page loads.
- Admin: a new `analytics` op in the admin function (guild master only). The "Traffic" tab, with a Traffic card on the Dashboard, shows:
  - a 1/7/30/90-day selector and seven KPI tiles;
  - a stacked bar chart of new visitors (orange #e76624) over returning visitors (blue #338ced), with a legend, hover tooltips and a table view. The colours were checked with the dataviz validator on the #0e0d0f surface;
  - top lists and a recent visits table.
  It refreshes every minute while open.
- Verification:
  - npm test 1714/1714; npm run build ok; node server/scripts/smoke.mjs ok.
  - Chromium screenshots of the tab with sample data at 1280 and 390 wide: agent-logs/traffic-shots/. Fixed a date label overlap, the chart width, and the phone table, which now scrolls sideways.
- Not done yet: the migration and the `track` function are not deployed to Supabase, and the admin function is not redeployed (all to be done at publish). The SQL was not run against the database. A dry run inside a rolled-back block was attempted twice, and both times the approval was cut off by a session restart. There is no traffic data until it is deployed; earlier visits were never recorded.

## 2026-12-09 UTC — Deepwell (Oasis mining pit): one more iron, coal and mithril seam
- Deepwell seams moved to one shared list, `src/data/deepwellOres.js`, read by the game (`src/world/gatherSite.js`) and the World 1 server (`server/content.js`), so ids and places cannot drift. Added `ore_iron_48`, `ore_coal_49`, `ore_mithril_50` at the end; existing ids 40–47 unchanged.
- Tests: new `tests/deepwell-ores.test.js` (counts, on the pit floor, off the ramp, ≥2.2 m apart, server = game); `server/tests/world.test.js` lists the three new ids; `tests/mg-metals.test.js` reads the shared file too.
- Verification: `npm test` 1718/1718, `cd server && npm test` 202/202, `npm run build` ok, smoke ok, quest-check exit 0. Browser, two clients on a local World 1 at `/play/`: both draw the same 11 rocks; the server streams all 11 Deepwell nodes ready, including the three new ones.
- Deploy: World 1 must be redeployed for the server to track the three new rocks.

## 2026-12-09 UTC — Admin Spawn Points: resource points (ore, trees, fishing) placed on the game's own World Map
- Owner: admin should add resource spawn points the same way as monster spawn points, on a map that works like the in-game World Map (zoom down to the real ground). Chosen: the dashboard builds the game world in the background; resources = ore rocks, trees and fishing spots.
- Balance document: a new `resources` section (`remove`: built-in node ids; `add`: `res_…` rows, kind ore/tree/fish, fish rows carry tool, catches, water height and the bank to stand on). It is sanitized and described by `_shared/statBounds.js` (`cleanResources`).
- World 1 (`server/world.js`, `server/content.js`): `reconcileResources` rebuilds the node list from the built-in nodes plus the edits once a minute, keeps each node's state, tells every hunter (`resources` message) and includes the edits in the welcome.
- Game (`src/world/gatherSite.js` `applyResourcePoints`, `src/net/mmo.js`, `src/main.js`): hides removed nodes and their colliders, and builds added rocks, trees (the world's own tree models) and fishing spots with World 1's ids.
- Dashboard:
  - `src/admin/gameMap.js` builds the world offscreen, then mounts the same World Map: labels from `src/ui/mapLabels.js`, which was moved out of hud.js; close-up photos from `mapDetail`; wheel/drag/button zoom; pins; click to place.
  - `src/admin/spawns.js` adds a Monsters/Resources switch, resource add/remove/undo, and "Go to selected". Typed coordinates move the map there. For fishing it finds the water and a bank automatically (`src/admin/resourcePlace.js`, `casWaterAt`).
  - It warns when the admin service drops the resource section.
  - The old flat chart stays as a fallback if the world cannot be built.
- Verification:
  - `npm test` 1727/1727; `cd server && npm test` 205/205; `npm run build` ok; smoke ok; quest-check exit 0.
  - After the last spawns.js fix, the affected client tests (39/39) and the server resource test (3/3) were rerun and the build passed.
  - Browser, dashboard Spawn Points tab with a mocked admin service:
    - the world map was ready in about 37 s, with 392 monster pins and 35 place names;
    - zooming to the Oasis pit showed 16 close-up photos of the real ground;
    - a click placed a mithril rock; the save's confirm listed `resources.add … ore mithril` and the saved document carried it;
    - a fishing spot at Mirrormere found its bank, and so did one on a Casindora lake;
    - an old admin service that drops resources shows the warning.
  - Browser, two players on a local World 1: after a balance change both drew the same new mithril rock, maple and fishing spot and hid the removed birch (screenshots match). World 1 treats the rock as a real node (it refused level-1 mining: "Requires mining level 45"). Undoing the change restored the birch for both.
- Commit: 0b5ec4fc on ccr-80cef709-3xdis5, pushed. Deploy: not deployed. Saving resource points needs the Supabase `admin` edge function redeployed with the new `statBounds.js` (the deployed one strips unknown sections). World 1 must be redeployed to apply them. Both need the owner's go-ahead.
## 2026-12-09 UTC — Published: admin Traffic tab (#539) and the traffic function

- Owner: "Merge and publish".
- Database: the `site_visits` migration was first run against production inside a rolled-back block, which gave the expected totals. It was then applied (`site_visits` table and `site_analytics()`). Checked with the public key: reading the table gives "permission denied", and so does calling `site_analytics`.
- `track` edge function v1 deployed (verify_jwt false). Live checks:
  - no key: 401;
  - bad ids: 204, nothing saved;
  - a bot (no browser user agent): 204, nothing saved;
  - the table still has 0 rows.
- #539 squash-merged as 1c3a45c6 after test-and-build, verify and the XP save check passed. "Build and publish GitHub Pages" and "World 1 production verification" passed.
- The admin function was NOT redeployed:
  - The new "Deploy traffic functions" workflow failed because the repository has no `SUPABASE_ACCESS_TOKEN` secret ("Access token not provided"). See failures.md.
  - Retyping the admin function's 80 KB of files into the deploy tool by hand is how `signup` went down earlier (failures.md 2026-12-09).
  - So the Traffic data moved to its own small function, `traffic`, deployed as v1. It uses the same guild-master check and one-device seat as admin, and only the `analytics` op. The deployed files were read back from Supabase.
  - Live checks: no access token gives 401 "Sign in again."; a bad token gives 401; any other op gives 400.
  - The `analytics` op was removed from admin/index.ts, so the repo matches the deployed admin (v20). `src/admin/api.js` sends the Traffic call to `traffic`.
  - The workflow now deploys `track` and `traffic`, and will only work once that secret is added.
- Verification: npm test 1715/1715; npm run build ok; smoke ok.
- Not checked: the Traffic tab signed in as the guild master on the live site (no account here; the live domain is blocked from this container); a real browser visit landing in `site_visits`.

## 2026-12-08 UTC — Open-beta (b) password reset flow
- Fresh branch `cursor/password-reset-1dc7` off `main` (`ddaac3cf`). After #500 and #505. Do not merge.
- Traced signed-out Forgot password? → `requestPasswordReset` → `https://monstergate.online/reset-password` (Auth allowlist, GitHub Pages 301s to `/reset-password/`) → dedicated page → `/?reset=ok` sign-in.
- Fixes (publishable key only, no real accounts, no save/schema changes):
  - Recovery tokens accepted from the query as well as the hash (301 / mailers that drop fragments).
  - `token` + `type=recovery` OTP verify; `type=recovery` with no token is treated as an expired link.
  - Auth secrets stripped from the address bar after they are consumed; `?ref=` kept.
  - Network errors on send do not start the 60s cooldown; recovery network errors keep tokens for retry and show the unreachable copy instead of "expired".
- Live probe with publishable key: `POST /auth/v1/recover` for a non-existent email returned 200 `{}`. `/reset-password` 301 → `/reset-password/` 200.
- Verification: `npm test` **1651/1651**. Persistence not run (no save change).

## 2026-12-07 UTC — Casindora instance monsters
- The Durnhal Deeps, Falenstine Sewers and Copperhold Deep Mine already shared one post list between solo play and World 1, and every post stood on open floor. The first chamber of each was empty: the Gatehall, the Quay Stair's Overflow Hub (one slime only), and Shaft Bottom. Those are the rooms the quests send a hunter into.
- Gatehall now has four tusk beetles. The Overflow Hub has a slime, a void slime and a wraith. Shaft Bottom has a void slime and a wraith, off the landing. Every post still lands in the room it was written for, on open floor, and World 1 creates the same list.
- On World 1 an instance monster can only step onto open floor of its own den. A chase into a wall, the underlake, the cistern pools or the magma rift stops at the shore, and the monster's height follows that floor. A hunter's monster-move into a closed cell is refused. Overworld packs are unchanged; the 135 Casindora overworld posts already sit on dry ground at the height they were given.
- Verification: `npm test` 1407/1407; `cd server && npm test` 158/158; `npm run build` ok; `node server/scripts/smoke.mjs` ok. The dens were not walked in a browser.

## 2026-12-09 UTC — Open PR triage: merged the safe ones

- Owner: "Merge all and deploy", then "Triage them and merge what's safe".
- 100 open PRs:
  - 69 target old feature branches, not main (Nov 7–18 stacked branches), so merging them would not reach the game. Left open.
  - 31 target main. Each was trial-merged into current main.
- Merged together (one merge commit each, so the originals show as merged):
  - #542, build number only in the Game Menu (merged cleanly);
  - #105, tiger shark sculpt (merged cleanly; only its model function and a new test);
  - #543, quest roads across both continents (conflicted in progress.md only);
  - #507, password reset fix (conflicted in progress.md only);
  - #463, Casindora instance entrances and mobs on the floor, a server change (conflicted in the log files only).
  Log conflicts were resolved by keeping both sides.
- Verification on the combined branch:
  - npm test 1722/1722; npm run build ok; node server/scripts/smoke.mjs ok; npm run test:persistence 49/49.
  - Chromium: /play/, / and /reset-password/ load with no page errors. The swiftshader screenshot timed out, so the text was read instead.
- Not merged, and why:
  - #498 World 1 join queue: merges cleanly, but caps World 1 at 40 players and 4 connections per network, and its client screen #500 conflicts with main. This is the owner's call.
  - #375 save fixes: persistence, which needs owner approval, and it conflicts.
  - #338 and #314: drafts.
  - #510, #506, #505, #502, #501, #476, #474, #462, #460, #459: conflicts in game code with newer work on main (src/main.js, server/world.js, index.html, admin, hud). Some may already be covered: #502 by the landing High-quality work, #505 by #537.
  - #251, #144, #131, #110, #108, #107, #104, #101, #100, #60, #21: Nov PRs whose conflicts span much of the codebase; most of their features are already in main in newer form.

## 2026-12-09 UTC — Silver and gold: deposits, bars and gear upgrades
- Owner's request: two new metals. Every ore rock above copper has a 2% chance to grow back as a silver deposit and a 1% chance to grow back as a gold deposit. Silver and gold hold value and trade, and upgrade weapons and armor. Both are in the smithy and the forge.
- Owner's choices:
  - Silver needs Mining 20, gold Mining 40.
  - Upgrades go to +3. +1 and +2 cost silver, +3 costs gold.
  - Each weapon step adds 0.5% crit. Each armor step adds 1% evade.
  - Upgrades only for now: no new forge recipes.
- Data: new `src/data/preciousMetals.js`, wired into the rock, goods, bag order and smelting tables and the mining/smithing unlock lists.
  - Silver ore sells for 60, its bar for 100. Gold ore sells for 150, its bar for 250.
  - Smelting takes one ore per bar, at Smithing 20 for silver and 40 for gold.
  - The Exchange already accepts every good, so the new ores and bars can be traded.
- World 1 (server/world.js `tick`): when a mined rock above copper respawns, the server rolls once (`rollDepositType`). That covers iron, mithril, adamite, titanium, platinum, rune and dragonite. Coal and copper never turn.
  - A deposit keeps its rock's respawn time. Once mined, it re-rolls from the rock's own ore.
  - Nodes now carry `home`, the rock's own ore (server/content.js, server/protocol.js `nodeView`).
  - The client redraws the rock when `type` changes (`retypeRock` in src/world/gatherSite.js, called from src/net/mmo.js), so every player sees the same deposit.
- Upgrades:
  - Save data: `data.upgrades` in progress.js, cleaned on load. An upgrade is lost if its piece leaves the bag.
  - Effect: `gearBonus` gets the weapon's crit and `evade` from the armor worn.
  - Forge: a new **Upgrade** tab, and an Upgrade button on owned pieces.
  - Bag: names show "+N", and stats show the crit or evade bonus.
- Evade:
  - On World 1, `hurtByMonster` reads the upgrades from the account save the same way it reads the worn armor. An evaded blow sends `monster_hit` with `evaded: true` and `damage: 0`, and the client shows "Evaded".
  - Off World 1, `Player.hurt` rolls it.
  - PvP does not evade.
- Tests:
  - New: `tests/precious-metals.test.js` (6) and `server/tests/precious-deposits.test.js` (2).
  - Updated: three older tests that assumed every rock is placed in the world, and the forge category list.
- Verification:
  - `npm test` (tests + server tests): 1727 passed and 3 failed on the first run; after the test updates, 1730/1730 (see failures.md).
  - `npm run build` ok; `node server/scripts/smoke.mjs` ok.
  - After merging main (admin resource spawn points): silver and gold cannot be placed from the admin map, and admin-placed ores above copper can still turn. Full suite 1743/1743, build ok, smoke ok.
  - Persistence was not run: no persistence or schema change, since upgrades ride in the existing roster hunt blob.
- Browser check (Chromium, swiftshader, local guest hunt):
  - Two iron rocks were turned into gold and silver deposits; the gold rock shows gold crystals, and the label reads "Silver deposit".
  - The forge Upgrade tab listed an iron sword and platebody. Upgrading the sword to +3 spent 3 silver bars and 1 gold bar and shows "+1.5% crit".
  - The smithy lists the silver and gold ores and bars. No page errors.
- Server changed (server/world.js, content.js, protocol.js), so World 1 needs a Render deploy after merge.

## 2026-12-09 UTC — Publish: admin resource spawn points + Deepwell ore (PR #547)
- Owner: "Merge and publish".
- Merged `origin/main` (20 commits) into the branch. Only the agent logs conflicted, and both sides were kept. On the merged code: `npm test` 1734/1734, `cd server && npm test` 206/206, build ok, smoke ok, quest-check exit 0.
- PR #547 was merged into main as e4cb4f1a. GitHub checks on it: `verify` and `build-and-publish` passed. `Supabase Preview` failed with "Remote migration versions not found in local migrations directory"; it fails the same way on the earlier main commits 522a0f1c, 9f5e83a3 and cd7536ea, so it was already failing and is not from this change.
- Supabase `admin` edge function redeployed as version 21 (verify_jwt false, as before), from the repo files at e4cb4f1a, through the Supabase connector. Before the deploy, the live version 20 matched the repo except for the new resource code in `_shared/statBounds.js` and one comment in `_shared/subscriptions.js`. After the deploy, all 9 live files were downloaded and compared byte-for-byte with the repo: all match. The function answers its preflight (204) and turns away a request with no key (MISSING_CREDENTIALS), so it boots.
- World 1: deploy dep-dccmgiom7kps739c7lbg for e4cb4f1a is live: /healthz {"ok":true,"build":"e4cb4f1ac6da"}. This also puts the three new Deepwell rocks (ore_iron_48, ore_coal_49, ore_mithril_50) on World 1.

## 2026-12-09 UTC — Landing: stuck loader fixed, old landing removed
- Owner: "The landing page loading screen seems to be stuck… fix it then merge if need be and publish it", then "there should only be the new landing as an option" (with a photo of the old hero).
- Cause: on a device that remembers an admin sign-in, the tour frame was sent to the admin ledger, so the landing waited 100 s and then showed the old hero. Details in failures.md.
- Changes:
  - src/main.js: inside the tour frame (`Showcase.embedded()`), skip the ledger redirect. Post `mg-tour-failed` on a load error, a WebGL failure and a dead GL at boot.
  - src/site/tour.js: no timeout fallback. A stall (60 s without progress or ready) or a failure reloads the frame, at most twice. After that, the Gate loader shows "The Gate is not opening" with Try again and Enter the Gate (/play/). `canShowTour` and `clearPending` are removed.
  - src/site/boot.js: every visitor gets the tour; the poster, startGate and hero3d paths are removed. src/site/hero3d.js deleted.
  - index.html: `<html class="tour-pending">` from the first byte; the inline 8 s timer is removed; the poster, canvas, vignette and gate link markup are removed. The hero copy is kept for search engines and screen readers only.
- Verification:
  - `npm test` (full run 1734/1735 before the admin-gate test update; the 3 affected files 38/38 after); `cd server && npm test` 206/206; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `node tests/quest-check.mjs` exit 0.
  - Chromium on the built dist:
    - desktop: tour live by 25 s, no poster;
    - admin session seeded: the frame stays on /play/?embed=tour and the tour goes live (before the fix it went to admin.html);
    - forced failure (/play/ posts mg-tour-failed): try=1 and try=2 reloads, then the stuck loader with both buttons, no poster.
    - Pixel 7 forced failure: stuck loader with both buttons, no poster (screenshot checked).
    - Pixel 7 normal run: the screenshot timed out at 30 s while the tour rendered in swiftshader (a known container limit), so the phone's live tour was not confirmed here.
  - Full `npm test` after the test updates: 1735/1735.

## 2026-12-09 UTC — Landing loader bar keeps moving (follow-up to PR #549)
- Owner: "The landing page loading bar is still not progressing". Cause in failures.md.
- Changes:
  - play/index.html: in the tour frame, the intro clip's source is removed and its download aborted.
  - src/main.js: in the tour frame the loading screen is skipped (no wait for the clip); the frame posts 0.08 when the code arrives; progress messages carry the phase text; world build is capped at 0.9.
  - src/site/tour.js: a creeping fill that never goes backwards; the phase text is shown; the watchdog is 120 s for the first word and 90 s after.
  - src/site/site.css: a compositor shine on the bar; a shorter width transition.
- Verification:
  - `npm test` 1737/1737 (after the mg-boot assertion update; the 3 landing/boot files 56/56 after the CSS tweak); `cd server && npm test` 206/206; `npm run build` ok; smoke ok; quest-check exit 0.
  - Throttled Chromium probe (4 Mbit/s, 150 ms latency) on dist:
    - bar at 8 → 15% while downloading;
    - then "Shaping the land" … "Painting the final touches" 85%, "Waking the villagers" 95%, ready at 52 s;
    - no 100% before ready, never backwards, and the intro clip request was aborted.

## 2026-12-09 UTC — Publish: silver and gold (PR #548)
- Owner: "Merge and publish".
- Main had moved again (landing fixes #549 and #550), so it was merged into the branch. Only the agent logs conflicted, and both sides were kept. On the merged code: full suite 1746/1746, build ok, smoke ok. CI `test-and-build` and `verify` passed.
- PR #548 was squash-merged into main as 38eeb5ed.
- Site: "Build and publish GitHub Pages" succeeded, and gh-pages version.json reads build 38eeb5e. "World 1 production verification" passed, including the persistence tests.
- World 1 server: Render deploy dep-dccnnnsipgvc73etcmsg on 38eeb5ed went live at 16:05 UTC.
- Not checked in production: no live player has yet mined a silver or gold deposit or evaded a blow with upgraded armor. The deposit roll and evade are covered by server tests only.

## 2026-12-09 — Landing: black square flashes, root cause and permanent fix

- Owner: "I'm getting black square flashes on the landing page again ... figure out why this is happening and permanently fix it".
- The earlier fix (#534) was a guess, never reproduced: it turned the glow off on phones on the theory of a lost WebGL context. The squares continued.
- Root cause, reproduced: the tour's glow (UnrealBloomPass) blurs the picture over smaller and smaller levels. A single NaN or infinite pixel from any shader spreads through those levels: on a GPU it shows as black squares (one per blur level), and in Chromium/SwiftShader here it turned the whole frame black. Proof (scratch script): a 0.01-unit quad writing NaN made 518,400 of 518,400 pixels black without the fix; with the fix only the quad's own ~25 pixels were dark and the tour drew normally.
- Where the NaN came from: GLSL pow() of a slightly negative number is NaN on real GPUs. The spell/weapon trail strip (`1.0 - abs(vS)`, vS can interpolate a hair past 1) and the shield dome fresnel (`1.0 - abs(dot(...))`, a hair past 1) both did this, with additive blending, in the tour's fight scenes. SwiftShader interpolates exactly, so the 90 s screencast and the float-target scan here showed no flash.
- Fix: (1) every GLSL pow() base is now clamped (vfx strip and dome, vfx edge, voyage sea, Quagmaw den sparks, Budge Nest sea, sky); (2) `showcasePost.js` adds a clean pass between the scene and the bloom that turns any NaN/infinite/negative pixel black on its own and caps brightness at 32, so no future shader can make squares; (3) `tests/glow-nan-guard.test.js` fails on any new unguarded GLSL pow() and checks the clean pass sits before the bloom.
- Verification: npm test 1725/1725; npm run build ok; node server/scripts/smoke.mjs ok; the NaN proof before/after above. `npm run test:shaders` could not run (no puppeteer-core / Chrome in this container); the edited sky and the clean pass compiled and drew in the tour during the proof run.
- Not checked: the owner's own device. The cause is device-independent (any GPU with the glow on), so desktop browsers were the ones affected; phones already had the glow off.

## 2026-12-10 UTC — Landing: scroll, blank shots, red tour; no auto-login
- Owner:
  - "scrolling down to see the information below the opening the gate is stuck";
  - "blank screenshots that need to be filled in";
  - "the 3D tour eventually goes blank red and it should just continue or start back over";
  - "when I hit enter the gate it automatically logs me into the admin account … all accounts should have to punch in the information each time".
- Changes:
  - **Red tour:** reproduced. Auto-advancing into a far cut (Gear → Colosseum, Colosseum → Beta) left `hold` full until the cut landed 380 ms later, so `frame()` called `go()` every frame and restarted the cut each time. The red flash never lifted (Playwright: seq 3 → 4 → 5, scene stuck at 4). Fix: `tourTick()` in showcaseScenes.js restarts the hold the moment the tour moves on; `go()` ignores a second request for a cut already under way; the flash is lifted in a `finally`, when the tour closed meanwhile, and by a 3 s watchdog. The last scene wraps to the first, so the tour loops forever.
  - **Scroll:** inside the tour frame, the wheel (caught ahead of the game's zoom), an upright touch swipe (measured in screen pixels) and Up/Down/PageUp/PageDown/Home/End are handed to the landing page (`mg-tour-scroll` / `mg-tour-key`, checked against origin and the frame), which scrolls itself. Left/Right still turn the tour.
  - **Blank shots:** four real screenshots from the live tour scenes: public/site/gather.jpg, colosseum.jpg, classes.jpg, boss.jpg (crafting and multiplayer were blank; monsters and combat reused other pictures). The trailer slot plays the game's teaser clip instead of "coming on the launch build". The class heading now names all four classes.
  - **No auto-login:** every /play/ load drops the saved email session (except the tour frame, and Klever's mid-rotation rebuild seconds after Enter World). The guild ledger takes a saved session only from a hand-off marked within 30 s of a guild-master sign-in in the game; any other visit clears it and shows its own login.
- Verification:
  - Tests: full suite 1757/1757; build ok; smoke ok.
  - Playwright (dev server, SwiftShader):
    - The auto-advance cut lands once and the flash lifts.
    - Desktop: the wheel over the tour scrolls to 600; PageDown with the tour focused scrolls to 680; Home goes back to 0; ArrowRight still turns the tour.
    - Pixel 7: a 400 px swipe scrolls 396 px.
    - Sign-in: a planted guild-master session is wiped on /play/ with no redirect; admin.html shows its login form.
    - Landing: no broken images.

## 2026-12-10 UTC — Publish: landing scroll, real shots, no red tour, no auto-login (PR #553)
- Owner: "When you fix these issues merge and publish".
- CI on #553 passed: `test-and-build`, `verify`, `verify-xp-persistence`.
- Squash-merged into main as d6810d09.
- "Build and publish GitHub Pages" and "World 1 production verification" passed. gh-pages version.json reads build d6810d0.
- No server/ change, so no Render deploy.

## 2026-12-10 UTC — Loading screen: the intro clip starts when the bar is halfway
- Owner (screenshot of /play/ loading on a phone): "Make it so this loading screen video doesn't start until the loading bar reaches halfway merge then publish".
- Changes:
  - play/index.html: the clip no longer autoplays; it only buffers, and its poster shows.
  - src/ui/boot.js: `INTRO_AT = 0.5`. `setProgress` starts the clip once the bar reaches 50%; `dismiss` starts it if a load never reported halfway. `waitForStart` no longer holds boot for a clip that has not been asked to play.
- Verification:
  - Full suite 1757/1757; build ok; smoke ok.
  - Production-build probe in Chromium (412×915, SwiftShader):
    - the clip stayed paused at 0:00 at 0%, 10% and 30%;
    - it was first seen playing at 65% (the bar jumps 30% → 65% while the world builds);
    - it played to its end (11.04 s), then the screen closed;
    - no page errors.

## 2026-12-10 stuck white lines (swing ribbons) fixed
- Cause: `WeaponTrail` had no `dispose()`, so another hunter's swing ribbon stayed drawn, frozen, after their figure was removed mid-swing (PvP death, leaving view, zone change).
- Fix (`src/engine/trail.js`): `dispose()` removes the ribbon from the scene; a ribbon starts afresh when the weapon jumps more than 3 blocks between samples.
- Fishing lines (`src/systems/gatherFx.js`, `src/systems/gather.js`): not drawn for a hidden figure, or farther than a cast reaches (20 blocks).
- Verification:
  - `tests/stuck-lines.test.js` (3 tests); `npm test` 1760/1760; `npx vite build` ok; `node server/scripts/smoke.mjs` ok.
  - Real-browser probe: 5 figures removed mid-swing left 5 visible ribbons on the old code and 0 on the new code.

## 2026-12-10 UTC — Scythe carry: one hand, blade toward the opponent

- Owner: "correct the way the hunter holds a scythe the sight blade should be facing the opponent instead of hooked backwards like it currently is and the hunter should be carrying it with one hand until they are swinging it".
- Found: at rest scythes used the shared two-hand long-weapon guard (`guardLongWeapon`), haft across the body to the off side, both hands on it, and the blade pointing down and back (blade direction in the hunter's frame -0.28, -0.64, -0.72).
- Change:
  - `carryScythe` in `src/entities/hunterArms.js`: the weapon fist at the weapon-hand side of the belt, the haft nearly upright and leaning a little forward, the blade at the top square to the haft and reaching forward (now 0.75 forward, 0.66 down). It eases in over about 0.2 s after a draw or a swing.
  - `armRig` in `src/entities/player.js`: a scythe's support hand only goes on the haft for a melee swing (and for skills keyed two-handed, as before); at rest the off arm hangs and swings with the stride like a one-handed carry.
  - All 15 scythe models have their blade on the model's -X, so every one points forward.
  - Other hunters are drawn by the same `Player` code (`RemoteHunter`), so everyone sees the same carry.
- Tests: `tests/weapon-rig.test.js` checks every scythe for the one-hand carry (support hand off, free hand away from the haft, haft upright, blade forward) and that both hands reach the haft in the swing.
- Verification: npm test 1760/1760; npm run build ok; node server/scripts/smoke.mjs ok. Rendered in Chromium (front, side, three-quarter) at rest and mid-swing: `agent-logs/scythe-shots/`.
- Not checked: a signed-in World 1 session with two clients; real devices.

## 2026-12-10 UTC — Scythe carry: held at mid-haft, blade toward the ground

- Owner: "When the [scythe] is being held with one hand it should be held closer to the middle of the handle and the [blade] should be facing down towards the ground to look more realistic like it's being carried".
- Change (`carryScythe` in `src/entities/hunterArms.js`, slide in `Player.armRig`):
  - The scythe slides through the fist so the hand closes at 0.42 of the haft's length (`SCYTHE_CARRY_GRIP`); for a swing it slides back to the foot of the haft in about 0.12 s.
  - The arm is low at the weapon-hand side, the haft runs forward and a little down past the hip (direction 0.10, -0.15, 0.98 in the hunter's frame), and the blade at the front hangs toward the ground (blade direction y -0.99).
  - All 15 scythes clear the ground at rest: lowest point 0.07 to 0.24 above the feet.
- Tests: `tests/weapon-rig.test.js` now checks the mid-haft grip, the free hand off the haft, the blade end leading, the blade hanging down and the ground clearance for every scythe, and both hands on the haft in the swing.
- Verification: npm test 1760/1760; npm run build ok; node server/scripts/smoke.mjs ok. Renders: `agent-logs/scythe-shots/carry-mid-haft-blade-down.png`, `swing-after-mid-carry.png`.
- Not checked: a signed-in World 1 session with two clients; real devices; steep slopes (clearance measured on flat ground).

## 2026-12-10 UTC — Merge #498 (World 1 join queue) and deploy

- Owner: "Merge #498 and deploy to World 1" (keeps both limits: 40 hunters on World 1, 4 connections per network; earlier they said the per-network limit is to stop bot spam).
- #498 merged cleanly with main (branch `claude/join-queue-merge-*`). It also brings a 15-minute idle kick for current clients (warning about a minute before) and a staff skip via `public.support_staff`.
- Added because #500 (the queue screen) was closed: a "World 1 is full, #N in line · about M min" card with Leave (`syncQueueOverlay`/`queueLine` in `src/net/worldView.js`, styles shared with the wake card), the pill reads "In line", and toasts for the idle warning and idle kick (`src/net/mmo.js`). Test: `tests/world-queue-card.test.js`.
- Verification: npm test 1789/1789 (before the card test; with it all pass), npm run test:persistence 50/50, npm run build ok, node server/scripts/smoke.mjs ok.
- Open risk checked after deploy: `clientIp` trusts the first X-Forwarded-For entry, which a client can set itself.
- Deploy: #558 merged as a merge commit (1553ef3); #498 shows as merged. Pages published build 1553ef3 (version.json); "World 1 production verification" passed; Render deploy dep-dcd79th42hec739ct9i0 live, /healthz reports build 1553ef3bcbcb, maxPlayers 40.
- X-Forwarded-For check: UNVERIFIED. From this container, 5 plain websocket connections were all accepted (the cap never fired), and 5 with spoofed X-Forwarded-For were also accepted. The plain result means this container's connections probably leave through several outgoing IPs, so the spoof test proves nothing either way. The server logs don't record the client IP. `clientIp` left unchanged: switching to the last entry without seeing Render's real header could put every player behind one proxy IP and cap the whole world at 4.

## 2026-12-10 UTC — Mage: staff carried by the middle, casts point the head instead of thrusting

- Owner: "make the mage hunters movements during skill usage more realistic and their staff handling also more realistic", then "[staffs] also need to be held closer to the middle like [scythes] are when they are just being carried".
- Before: the staff was gripped at its very foot in both hands like a flagpole, and bolt casts drove it out level like a spear (`agent-logs/staff-shots/before-fireball-spear-thrust.png`).
- Change:
  - `carryStaff` (`src/entities/hunterArms.js`): at rest and walking, one hand holds the staff at 0.47 of its length (`STAFF_CARRY_GRIP`), at the hip; the head rides forward and up, the foot trails low behind; the other hand is free.
  - Casting (`Player.armRig`): the staff slides down to 0.3 of its length (`STAFF_CAST_GRIP`) and both hands hold it. If a pose would push the foot into the ground, the shaft rides up through the hands instead (`STAFF_FOOT_CLEAR`).
  - `src/entities/skillPoses.js`, staff timelines: fireball, frostbolt, spark, arcane missiles and chain lightning now draw the staff back head-high and sweep the head down to point at the target (about 25–35° up), with bent elbows. Meteor and cataclysm come down to a pointing head, not level. Flame wave sweeps the head at waist height. Glacier, ice nova and thunderclap strike the foot down beside the body. The second hand stays on the shaft until the settle, and the settle hands back to the one-hand carry without a pop.
  - Bolts still leave the staff head: `Player.muzzle`, `focusPos` and `weaponTip` (`src/systems/skillfx.js`) include the slide.
  - Remote hunters use the same `Player` rig, so everyone sees the same thing.
- Tests:
  - `tests/weapon-rig.test.js` checks the mid-shaft carry for all 15 staves.
  - New `tests/staff-casts.test.js` covers all 15 staves × 17 mage skills: the head is never levelled (lowest shaft rise 0.30), both hands stay on the shaft (support gap ≤ 0.06), and the staff stays above the ground.
  - `tests/mage-casts.test.js`: the staff bolt release is now "head raised and pointed" (pitch between -0.75 and -0.3). The wand release is unchanged.
- Verification:
  - npm test 1792/1792; npm run build ok; node server/scripts/smoke.mjs ok.
  - Scratch script: all 60 staff bolt casts (15 staves × 4 bolts) launch from the staff head.
  - Rendered in Chromium: `agent-logs/staff-shots/`.
- Not changed: wand (one-hand) timelines.
- Not checked: a signed-in World 1 session with two clients; real devices.

## 2026-12-10 UTC — Hunters: a human head, a closed fist, rounded limbs and torso

- Owner: "make another round of improvements to attempt to make the hunter characters features more realistically human and less boxy".
- Before: a cube head with a flat painted face, box fists, square-post limbs and a slab torso (`agent-logs/hunter-form-shots/before-warrior.png`).
- Change (all at the fine resolution, after `refine`; the block layout that armour painters, joints and sockets share is untouched):
  - New `src/entities/hunterHead.js` (`sculptHead`): the head's bare skin becomes a rounded skull with a jaw that tapers to a chin, a nose that stands off the face, a brow ridge over set-in eyes, lips and ears. Eyes (white, iris, pupil, catch-light, lash line), brows, lips and the beard are painted on that surface. Hair, hats and helms stay where the block head put them; hair is only trimmed at the four upright corners. Nose and ears do not grow through a visor, cheek plate or hair.
  - New `src/entities/hunterForm.js`:
    - `roundPart`: every level of an arm, leg or the torso is drawn in to a rounded section fitted to that level's own extent. `ARM_FORM` / `LEG_FORM` narrow the wrist, elbow, knee and ankle and round the shoulder; `TORSO_DEPTH` gives a waist and chest in side view. A voxel left on the new surface takes the colour that was outside it, so straps, rivets and plates survive. Studs and thin lips standing off a face are not shaved.
    - `sculptFist`: a bare hand is a closed fist with finger partings, knuckles and a thumb, inside the old fist block so weapon grips are unchanged. A gauntlet is only rounded (`fistIsBare`).
  - `src/entities/humanoid.js`: wires the passes in for `hd` + `style: 'real'` bodies (hunters, including remote hunters and the camp line-up). The head sculpt is for `hero` looks without tusks, elf ears or a single eye. Not changed: townsfolk (not `hd`), catalog previews, monsters.
- Tests: new `tests/hunter-form.test.js` (head shape and symmetry; hair and worn gear untouched; rounding keeps width, symmetry and surface colour; the fist stays in its block and mirrors; joints, sockets and torso bounds of the built hunter).
- Verification:
  - npm test 1797/1797; npm run build ok; node server/scripts/smoke.mjs ok.
  - `torsoBounds` identical before and after for 4 kits × (no armour, iron, darkcloth, tigerleather): carried weapons sit where they did.
  - Rendered in Chromium (vite dev): all four kits; bald, short, long and messy hair; beard; three skin tones; iron, steel, dragonite, darkcloth and tigerleather sets; a sword in the hand. Kept: `agent-logs/hunter-form-shots/`.
  - Landing page loads with hunters on it and no console errors.
- Cost: building one hunter takes about 180 ms in Node, up from about 140 ms (measured while the test suite was running, so rough). Built once per hunter and on gear change.
- Not checked: a signed-in World 1 session with two clients; real devices; every one of the 60+ armour sets (five were rendered).
- Deployment: not deployed. Branch pushed; no pull request opened.

## 2026-12-10 UTC — Hunters: fuller shoulders joined to the torso, slimmer forearms

- Owner: "shoulder seem a little too small and not connected realistically to the torso", "forearm seem a little too big".
- Root cause of most of it: `splitLimb3` passed each piece's first limb row as `row0`, but a slice keeps its rows where they were in the limb, so the row was counted twice. `ARM_FORM` was read far above the arm: the whole upper arm got the shoulder-cap value (0.74, thin) and the forearm got 1 (not slimmed). `LEG_FORM` was misplaced the same way. Logged in `agent-logs/failures.md`.
- Change:
  - `src/entities/humanoid.js`: limb pieces pass `row0` 0, so the curves act at the rows they name.
  - `src/entities/hunterForm.js`: `ARM_FORM` retuned (wrist 0.76, forearm 0.79–0.86, elbow 0.86, upper arm filling to 1 at the shoulder). New `ARM_FORM_ARMORED` draws arm armour in a little further. New `roundPart` option `core`: the section is fitted to the bulk of each level and fins/spikes past it are left alone, so a finned gauntlet no longer spares its whole level.
  - `src/entities/hunterReal.js`: a deltoid under whatever is worn, the shoulder carried two voxels in toward the chest, and a torso yoke that slopes from the shoulder to the neck.
- Tests: `tests/hunter-form.test.js` gains "the arm fills out from the wrist to a shoulder that meets the torso" (all four kits: forearm slimmer than the upper arm, full shoulder, no gap to the torso).
- Verification:
  - npm test 1798/1798; npm run build ok; node server/scripts/smoke.mjs ok.
  - `torsoBounds` identical to main for 4 kits × (no armour, iron, darkcloth, tigerleather).
  - Rendered in Chromium (vite dev): warrior, mage, paladin in iron, warrior in steel, ranger in tigerleather. Kept: `agent-logs/hunter-form-shots/arms-after-*.png`.
- Not checked: a signed-in World 1 session with two clients; real devices; the other armour sets; swing and walk animations with the new arm shape (joints and sockets are unchanged).
- Deployment: not deployed. Branch pushed; no pull request opened.

## 2026-12-11 UTC — Grand Exchange: sell items for crypto (KLV, SOL, CRO, DASH)

- Owner: list an item as normal and also accept one or more of the four coins; verify payment on-chain; the seller gets the coin, the buyer gets the item; 5% fee to the same game wallets that take subscriptions.
- Design (non-custodial split): the buyer pays 95% straight to the seller's payout wallet and 5% to the Gate Pass treasury (the `PAY_CHAINS` receivers, checked equal by test). The game never holds the coin.
  - KLV and SOL: one transaction with both transfers and the memo `MG-EXCHANGE:<order>`. CRO: two transactions (fee first). DASH: two exact-amount payments; each leg carries a random 1–999 duff tag, unique among pending DASH orders, so payments are matched by amount.
  - A listing keeps its gold price. Crypto is an optional USD price ($1–$5000) for the whole lot plus the accepted coins. A quote is held 15 min (45 min once tx ids are reported). A late payment counts up to 30 min after expiry.
  - World 1 watches pending orders every 20 s and on demand, then settles atomically in SQL: the item goes to the buyer and the listing becomes sold/settled. If the buyer paid after the listing closed, the order is "unfilled" and needs an admin.
- Files:
  - New: `src/data/cryptoMarket.js`, `server/cryptoPay.js`, `src/wallet/exchangePay.js`, `src/ui/exchangeCrypto.js`, `supabase/migrations/20261211120000_exchange_crypto_sales.sql`.
  - Changed: `server/market.js`, `server/persistence/market.js`, `server/world.js`, `src/ui/exchange.js`, `src/main.js`, `src/net/mmo.js`, `src/style.css`, both Dockerfiles (copy `payChains.js`).
- Tests (new): `server/tests/crypto-pay.test.js` (12), `server/tests/market-crypto.test.js` (4: CRO full flow, SOL watcher, DASH tags/drop/watcher, expiry), `server/persistence/tests/market-crypto.test.js` (7, including rpc argument names against the SQL).
- Verification:
  - Migration applied twice (idempotent) on local Postgres 16. Every SQL scenario passed: wallets, reserve/replace, gold buy and cancel blocked while reserved, record_tx and hold stretch, settle, double settle refused, tx reuse refused, expiry frees the listing, the unfilled path, DASH amount clash, ack.
  - npm test 1814/1814; npm run test:persistence 57/57; npm run build ok; node server/scripts/smoke.mjs ok.
  - UI rendered in Chromium through a throwaway harness (fake World 1 link), desktop and 390 px mobile: sell section, browse cards, coin picker, CRO and DASH quotes, paying status, My listings (purchases, sales, payout wallets). The quote countdown was blank until the first tick; fixed.
- Not checked: real payments on any chain, since the sandbox cannot reach chain or price hosts. The KLV two-transfer and memo transaction has not been signed by a real Klever extension. Also not checked: a signed-in World 1 session with two clients.
- Deployment: not deployed. The migration is not applied. Branch `claude/exchange-crypto-1796965784` pushed; no pull request. Waiting for owner approval (payments, DB schema).
- Update 2026-12-12: owner approved ("Merge publish apply to migration and deploy on world 1"). PR #562 squash-merged as 9d427b9d, migration `exchange_crypto_sales` applied to Supabase, World 1 deployed on Render (deploy dep-dcdpi2d9fdbs73afgdng live; /healthz build 9d427b9dd9f3).

## 2026-12-11 — "Hunter in game still looks like the old version" (investigation)
- Main (9d427b9d) and gh-pages (published 9d427b9d) both hold the latest hunter body update, #561 (afa1cb5c): sculpted head, fists, rounded limbs, fuller shoulders, slimmer forearms. The #561 branch has no content diff against main, and no other remote branch changes humanoid/hunterReal/hunterForm/hunterHead.
- In-game render probe (/play/?debug=1, fresh warrior, quality high and low): the player is built with hero:true, style 'real', hd. 125,748 tris at both qualities. It matches the #561 "arms-after" look. Shot: agent-logs/hunter-form-shots/ingame-main-9d427b9d.png.
- No service worker in the repo. No code change made. Asked the owner to hard-refresh and to say which update they mean, if it is newer than #561.

## 2026-12-11 — Character select on phones showed the old blocky hunter
- Root cause: `Camp.setLineup` built lineup figures with `hd = !this.phone`. On touch devices or low quality, the hunters were drawn without the hd pass, so no sculpted head, fists or rounded limbs (sculpting needs hd). The world draws every hunter hd, so players saw two different models.
- Fix: lineup figures are always hd (src/world/camp.js).
- Cost measured in Node: about 170 ms per hd figure build vs 82 ms non-hd. About 125.7k triangles per figure, the same as in the world.
- Verified with a phone probe (412x820, touch, low quality): camp.phone=true and all 3 lineup figures hd at 125,748 tris. Shot: agent-logs/hunter-form-shots/camp-phone-after.png.
- npm test: 0 failed. npx vite build: ok. node server/scripts/smoke.mjs: ok.
- Shipped: PR #563 merged as c3f3f02b. PR checks test-and-build and verify passed. After the merge, "Build and publish GitHub Pages" and "World 1 production verification" both succeeded, and gh-pages holds ae5f54e4, "Publish Monster Gate c3f3f02b". The change is client-only; World 1 /healthz still reported build 9d427b9d at that time, with Render auto-deploying from main.

## 2026-12-11 — Remove the old portal ring behind the sign-in card; carry two-handed axes one-handed at mid-haft
- Ring: /play's #title still mounted the old landing portal (poster plus canvas ring, #landing-portal) behind the Play / Create account card. Removed the markup from play/index.html and the bootLandingPortal() call from main.js; portal.css stays because it also styles the title text. tests/landing-portal.test.js now asserts the portal is gone. Phone check (412x860): no #landing-portal and no ring (agent-logs/axe-shots/signin-no-ring-phone.png).
- Axe: new carryAxe (hunterArms.js), used when the held weapon is a two-handed axe ('heavy' family, combo style 'axe', not a pickaxe): Woodcutter Axe and Frostking's Greataxe. Same treatment as the scythe and staff: one fist about halfway down the haft (AXE_CARRY_GRIP 0.45 of the haft from its foot), head forward, blade upright, the free hand off the haft. Both hands return to the foot of the haft for swings. The Frostking's head spreads along X, so the carry rolls it upright from the model's shape (heldWideX), not from gripRoll. Iteration note: adding the roll on top of gripRoll cancelled the Frostking axe's own -90° edge roll (test "blade stands upright (0.01)"), so the roll now comes from the model's shape alone.
- Remote hunters use the same Player rig, so every player sees the same carry.
- Tests: weapon-rig adds assertAxeCarry (mid-haft, free hand off, head leads, blade upright, clear of the ground; both hands on the haft and slid back in the swing).
- npm test: 1814 of 1814 passed. npx vite build: ok. node server/scripts/smoke.mjs: ok. Browser shots: agent-logs/axe-shots/.
- Shipped: PR #564 merged as 20938bb2. PR checks passed: test-and-build, verify and verify-xp-persistence. After the merge, "Build and publish GitHub Pages" and "World 1 production verification" both succeeded.

## 2026-12-11 — Optional free orbit camera (third person, zoom to first person), toggled in Options → Controls
- New `src/engine/cameraMode.js`: the camera modes are Classic (the existing camera, first option and default) and Free orbit (second). The choice is saved in localStorage `mg-camera-mode`. Pure helpers: zoomFreeDist (distance 0 to 40, steps scale with distance, snaps into first person), clampFreePitch (-0.6 to 1.4 rad), freeClearDist and freeCameraPose (orbit round the head; slides in along the ground instead of sinking; first person at the eyes).
- main.js: `setCameraMode`; `positionFreeCamera` (yaw shared with classic, own distance and tilt, cave/rift height floors kept in third person). In first person the hunter's own body is hidden on this screen only (`showOwnModel`), and the hide-around-hunter shader is off. Classic is unchanged.
- input.js, free mode only:
  - mouse: middle-drag and right-drag turn and tilt. A right click that doesn't drag still loots or evades, on release.
  - touch: a one-finger swipe turns and tilts; a two-finger pinch zooms.
  - keyboard: Ctrl+Arrow keys turn and tilt.
- Options → Controls → Camera: Classic / Free orbit (a gfx-switch choice); Defaults sets Classic.
- The camera is each player's own view; no world state changes, so all players still see the same world.
- Verified in the browser (agent-logs/camera-shots/):
  - Options shows Classic* / Free orbit, and picking Free saves 'free'.
  - Right-drag changed yaw (+1.2) and pitch (0.38 → -0.10) with no roll; a plain right click rolled.
  - Wheel goes out to 40 and in to 0: first person with the body hidden.
  - Switching back to Classic restores the body.
  - Touch, in a phone viewport: a swipe changes yaw and pitch; pinch apart zooms 10 → 3.8, pinch together → 14.8, with yaw unchanged while pinching.
- Tests: tests/camera-mode.test.js (7). npm test: 1821 of 1821 passed. npx vite build: ok. smoke: ok.
- Shipped: PR #565 merged as f406a18f. PR checks passed: test-and-build, verify and verify-xp-persistence. After the merge, "Build and publish GitHub Pages" and "World 1 production verification" both succeeded, and gh-pages holds de67cbb4, "Publish Monster Gate f406a18f".

## 2026-12-11 — Admin spawn map: works like the World Map; precise monster and resource placement
- Map handling, like the hunter's World Map (src/admin/gameMap.js):
  - two-finger pinch and move, with a tap slop by pointer type;
  - double click zooms in, and from the closest zoom resets to the whole world;
  - the same landmarks (new src/ui/mapMarks.js, now also used by hud.js), the red Monster Gate pins, label leader lines;
  - Names button or N hides the place names; + and − keys zoom.
- Precision:
  - drag the chosen-spot cross; drag the selected point the guild added (its pin is outlined);
  - with the map focused, arrow keys nudge 0.1 (Shift: 1);
  - live "Moving to x, z · ground h" readout, and the cursor readout shows the ground height;
  - pins carry their names from zoom 20, and each monster kind has its own colour.
- Ground (new groundAt in resourcePlace.js): Noreldin from the built world, dens/halls/arenas from their own floors, Casindora from its terrain module. A monster point's Height now follows the ground. Bug fixed: it defaulted to 3, and World 1 only moves a monster within 3 of its post's height. The form warns on water, unwalkable ground and towns.
- Editing: added points get X/Z/Height boxes and "Update point". Built-in points get "Move this point", which replaces them with an editable copy (fishing spots find their water and bank again). Typed X/Z move the map in both tabs.
- Layout: help text folded into "How to place"; the side panel scrolls on its own and stays above the save bar.
- Verified in the browser (vite + the spawn editor in a local harness page, admin API stubbed):
  - typed 89.9, -119.7 gives Height 4 and "Noreldin · ground height 4";
  - dragging the cross gives 97.5; the nudges give 97.6, -118.8;
  - adding then dragging the pin moved it; typing 95, -118 updated it;
  - moving a built-in slime saved remove + a custom copy;
  - pinch zoomed 38.4 → 9.6 without placing anything;
  - double click cycles up to 48 and resets;
  - the saved document holds spawns.add with y 4;
  - den floors read correctly: The Antlered Barrow 2.1 against post y 2.
- Tests: tests/admin-spawn-precision.test.js (5). npm test: 1826 of 1826 passed. npx vite build: ok. node server/scripts/smoke.mjs: ok.
- Not merged or published yet: waiting for the owner.

## 2026-12-11 — Character select: hunters carry two-handed axes (and scythes, staffs) as they do in the world
- Owner report: on the character screen, warriors still held the axe the old way (fist at the foot of the haft, raised), while in game it was fixed.
- Cause: the camp lineup (src/world/camp.js CampFigure) poses hunters with its own idle pose and never called the in-game carry (player.js carryAxe / carryScythe / carryStaff, PR #564).
- Fix:
  - new `campCarry(held)` picks the carry, using the same test as player.js (staff, scythe, or a two-handed 'heavy' axe that is not a pickaxe);
  - setDrawn slides the weapon through the fist by AXE_CARRY_GRIP / SCYTHE_CARRY_GRIP / STAFF_CARRY_GRIP, and stands a head that spreads along X on its edge (the player's heldWideX);
  - update() applies the same carry pose after the idle pose.
- Verified in the browser at the character-select camp, with the selected hunter turned side-on:
  - before: the Woodcutter Axe was held at its foot, raised;
  - after: the Woodcutter Axe and Frostking's Greataxe are held one-handed at mid-haft, head forward, blade upright; the scythe is carried forward.
  - Shots: agent-logs/axe-shots/camp-*.png.
- Tests: tests/camp-carry.test.js. npm test: 1827 of 1827 passed. npx vite build: ok. node server/scripts/smoke.mjs: ok.
- Not merged or published yet: waiting for the owner, together with the admin spawn map work (36dd29f1).

## 2026-12-11 — Shipped: admin spawn map precision + character-select axe carry (PR #566)
- PR #566 merged as b4e25c02. PR checks test-and-build and verify passed. verify-xp-persistence did not run for this PR; it appears to run only when persistence files change, and none changed.
- After the merge, "Build and publish GitHub Pages" and "World 1 production verification" both succeeded.
- gh-pages: a382126d Publish Monster Gate b4e25c027858112426c2058c8459b261925ef9d7

## 2026-12-11 — More realistic monster movement (World 1, all monsters)
- Server: new server/monsterMotion.js, used by the generic monster AI and by boss walking in server/world.js. All players see the same result.
  - Monsters turn at a limited rate: heavy ones turn slowly, light ones quickly.
  - They accelerate and brake toward a speed that drops while they turn, so paths curve.
  - They pause briefly when they first notice a hunter.
  - They strike only once facing the target, and keep turning during wind-up.
  - Idle monsters look about, rest, and amble to pre-sampled safe spots around their post. They walk home when pulled away.
  - Monsters on the move are pushed apart so they don't overlap.
- Roam spots: scripts/gen-roam-spots.mjs builds the real map in a browser and casts rays from each post. It rejects water, steep steps and colliders.
  - Output: server/roam-spots.js, 355 posts, 2036 spots.
  - Posts that got no spots only look about. Cave, rift, boss and passive monsters are skipped.
  - content.js adds roam / roamR to each monster.
- Client:
  - src/entities/serverMotion.js keeps a timestamped buffer of server poses. Monster.update draws the pose from 110 ms ago, interpolated, so it moves at an even pace between 15 Hz ticks instead of an exponential blend.
  - Legs keep stepping while a monster turns on the spot (turnStepSpeed), but not during attacks.
- Tests: server/tests/monster-motion.test.js (8, including a World 1 integration test) and tests/server-motion.test.js (4).
- Verification:
  - npm test: 1839/1839 passed. cd server && npm test: 260/260 passed.
  - npx vite build: ok. node server/scripts/smoke.mjs: ok (two clients, move + chat in sync).
  - Server tick with all 603 monsters and 16 engaged hunters: 1.29 ms, up from 0.60 ms, against a 66.7 ms budget.
- Browser: two signed-in hunters on a local World 1 at 15 Hz, near the Harefield boars.
  - Both clients saw the same five monsters, with no position gap between them at matching times.
  - Idle boars and slimes ambled at about 1 m/s and turned at up to 3.8 rad/s.
  - Trace when Ann stepped in: the boar turned toward her over about 0.3 s (yaw 1.55 → 0.79), paused, then sped up 0 → 2.5 over about 0.33 s. It chased in a straight line, eased to 2.26 at reach, stopped, and wound up while facing her. It struck, recovered and repeated.
  - Not checked: frame-by-frame smoothness on screen. The headless browsers drew about 2 frames per second. Even pacing is covered by the unit test of sampleAt.
- Not merged or published yet: waiting for the owner.

## 2026-12-12 — Restore in-game Help & Support (from closed #501) on current main
- Branch: claude/project-thread-5khhjs. Re-applied #501's client changes (Game Menu → Help & Support panel, /support-admin/ staff desk, src/support/*, src/content/support.js) on main at 98c2920. Applied cleanly; #501's agent-logs entries not carried over.
- Backend check (read-only): production project has the `support` edge function (ACTIVE) and migration `support_tickets`.
- Test fix: tests/help-support.test.js assumed index.html was the game and had no FAQ. On main, index.html is the landing page (with a FAQ that points players to Help & Support) and the game is play/index.html. The test now checks the landing FAQ answer matches SUPPORT_COPY.reportBug, and checks Forgot password? on play/index.html.
- Verification: npm run build ok. npm test 1857/1857. node server/scripts/smoke.mjs ok. Panel rendered in a headless browser (signed-out view, ticket list with mocked API, new-ticket form); no console errors.
- Not checked: a real ticket against production (no test rows created); full in-game click path from the Game Menu while signed in.
- Not merged: waiting for the owner.

## 2026-12-11 — Shipped: realistic monster movement (PR #567)
- PR #567 merged as 98c29209. PR checks test-and-build and verify passed.
- "Build and publish GitHub Pages" and "World 1 production verification" both succeeded. gh-pages: 18c78472.
- World 1 server on Render deployed with a manual deploy (dep-dce8rq2f); /healthz now reports build 98c29209fad2.

## 2026-12-12 — Mages cast with realistic hand and body movement
- Request: "Mages should use hand movement and body movement when casting spells to make it look realistic as possible".
- Open hands (src/entities/hunterForm.js sculptOpenHand, humanoid.js):
  - Each hunter gets a voxel open hand on each wrist: palm, four curled fingers and a thumb. It is hidden by default and takes the skin or glove colour.
  - Cost: about 3k extra triangles per hunter; build time unchanged (203 ms vs 203 ms).
- Hand channels (skillPoses.js):
  - New channels per hand: oL/oR (open), xL/xR (wrist bend), tL/tR (forearm turn), uL/uR (side tilt).
  - Presets for the gestures: cupped gather, palm push, claw, raised palm, press down, flare.
- All 17 mage spells rewritten (fireball … blink):
  - Wand or bare-handed: the free left hand gathers, then pushes, claws, raises or presses with the cast. The body arcs were kept or extended.
  - Bare-handed casters use both palms.
  - Staff: both hands grip the shaft through the wind-up. The support hand lets go after the release to gesture, and is always a fist while on the shaft.
- player.js poseCastHands:
  - Applies the wrist channels and swaps fist for open hand by pose weight.
  - Only on a free hand: not under an offhand book, a staff grip (ikW) or a held item.
  - The hands close as the pose fades.
- attackCombos.js: the wand basic-attack chain gestures with the left hand too (hand channels in CHANNELS; steps flag `hands`).
- Online: remote hunters are drawn by the same Player body, so other players see the same hands.
- Tests: tests/mage-hands.test.js (7 tests) plus the existing mage, staff, paladin and ranger cast tests: 28/28 passed.
- Verification:
  - npm test: 1846/1846 passed.
  - cd server && npm test: 260/260 passed.
  - npx vite build: ok.
  - node server/scripts/smoke.mjs: ok (two clients, move + chat in sync).
- Browser:
  - Single-hunter renders: wand fireball palm push, meteor raise-then-press, staff stormcall raised hand, bare-handed fireball with both palms, wand attack chain, staff fireball and cataclysm (fist on the shaft, then an open push or press).
  - World 1 two-client check (local server, Ann and Bea signed in): Ann, a mage with the Fangtip Wand, cast Fireball. Bea's screen drew Ann's remote body with castAnim "fireball", the left open hand visible from u 0.16 to 0.81 and closed at u 0.89 and later. The right (wand) hand stayed a fist. Screenshot taken on Bea's screen.
- Not merged or published yet: waiting for the owner.

## 2026-12-12 — Invisible barriers removed (Darksycle gate and the continents)
- Request: "I found another invisible barrier behind the monster gate for darksycle dragon. Fix it and look for any other invisible barriers that will keep the hunter from exploring our continents and get rid of them".
- How they were found:
  - A browser scan of the real world (all 66 lands). For every pair of neighbouring 1 m cells, it flagged walkable ground next to dry ground the hunter could step onto (step ≤ 1, under the mountain line) but was refused.
  - A map of the result (scratchpad bar/map-main.png).
  - A collider audit: each prop rendered top-down, then every collider with nothing drawn on it was screenshotted in game.
- Found and fixed:
  1. Behind the overworld Darksycle gate (Southford): a 14 m strip of flat ground (x 130–144, height 2.5–3.5) was closed. Fixed-rectangle rules in World.playable() also closed Southford's west strip and four corners of Oakhollow (red on the map). Now: Oakhollow and Southford are open to their edges for dry ground under the mountain line, like the continents around them. The deliberate limits stay: mountain peaks with their marked climbs, the volcano crater, deep water, the world edge.
  2. Inside the Darksycle den: the exit corridor was 3 cells wider than the gate, and invisible circles closed the open floor beside it. Now the corridor is as wide as the gate; its walls are real cave wall, and the only colliders on the gate line sit under the gate's stone.
  3. Gate clearing (gateClearing.js) removed props crowding a gate, but only the colliders sitting exactly on the prop's spot. Two invisible posts were left where the Barrow gate's doorway was taken out. Colliders can now name their prop (`of`); fences and the Barrow doorway do. Nothing else orphaned found.
- Not changed (checked): the mountain-top limits, the volcano lava pools and crater, den archway feet (they stand on drawn arch stone or against walls).
- Tests: tests/invisible-barriers.test.js (6). On the old code 5 fail (the walk stops at x 129.5).
- Verification:
  - npm test: 1851/1852. The one failure was the landing tour's timer test while a browser scan ran; it passes 27/27 alone, 3 runs.
  - cd server && npm test: 260/260. npx vite build: ok. node server/scripts/smoke.mjs: ok.
- World 1 two-client check (local server, Ann and Bea signed in): Ann held W from behind the Darksycle gate (126,188) and walked east to 141.2. Old code stopped her at about 129.7. Server and Bea's screen put her at 141.27 / 141.28. The map scan after the fix shows no red strips in Oakhollow or Southford.
- Not merged or published yet: waiting for the owner.

## 2026-12-12 — Account saves: refusals only on the guard's signal, refused hunts kept, fuller refusal print

- Readiness doc (docs/open-beta-readiness.md, Saves) items 1, 2 and 4 (MG-SYS-13). Closed PR #375 was server-side (gather increments, shutdown order, crafted-item guard) and is not reused here.
- 409 handling: `pushEmailHunt` and `isAccountProgressRegressed` treat a 409 as "refused" only on `protected: true`, `code: account_progress_regressed` or the guard's exact message. A plain 409 (another save landed first) no longer freezes the hunt: `onPushed` merges the stored hunt (`mergeStoredHunt`) and resends, up to `CLOUD_CONFLICT_RETRIES` (2) times. Only after that does it fall back to the old "refused" state, now keeping the device copy.
- Logout: the final save is always tried (it used to be skipped after any refusal), with the same merge-and-resend on a plain 409. If the account still refuses, the first press explains and the button becomes "Log out anyway"; a second press leaves. No window.confirm here, so a WebView without dialogs cannot trap the player. The `mg-cloud-refused:<user>` copy is no longer deleted on logout or sign-in.
- Sign-in: after the account sync, if a kept refused copy differs from the roster on the device, the player is asked (window.confirm) whether to load it. OK loads it (stamped now); Cancel deletes it. No dialog available: the copy is kept and nothing changes. An accepted save clears the copy.
- `huntGuardPrint` now includes gold, goods, stock, materials, storage, armor, weapon, upgrades and enchants. Position is still ignored.
- Tests: tests/mg-save-queue.test.js (+4), tests/logout-save-order.test.js and tests/mmo-online-vis.test.js updated (they encoded the old behaviour).
- Verification: npm test 1844/1844 passed; npm run build ok. Not run: server smoke (no server change), browser play-through of a real refused save (needs a staging Supabase).
- Not in scope: flushCloud keepalive on hide (item 3), forced hide pushes during a conflict (MG-SYS-14).

## 2026-12-12 — Instance improvement run (two passes): decor, moving air, creatures, boss sigils, hoards, new guards

- Request: "an improvement run on all of the instances adding detail and game content", then "take another pass".
- One shared layer for all 16 instances (src/world/instanceLife.js). It is worked out from each den's own map and a fixed seed, and built the first time the den is shown (den.prepare). It is themed per den kind (INSTANCE_THEMES).
  - Pass 1:
    - wall-foot pieces (stalagmites, crystals, coral, candles, mushrooms, magma rock);
    - clutter a step or two in (bones, pebbles, shells, urns);
    - the boss's hoard (coins with gems, a chest, bones) at the wall nearest its lair;
    - moving air: embers rise, snow and ash fall, motes, spores and wisps drift, bubbles rise. These are GPU points on the shared world clock.
  - Pass 2:
    - creatures: bats in the caves, gulls over the Budge Nest, the Aerie and the charter boat, glowing jellyfish in the Drowned Grotto, leaping fish at the Grotto and the Fishing Grounds;
    - a pulsing rune sigil round each boss's floor (only where that floor is level and open);
    - a warm lamp over each hoard (taken into the den's torch lights).
  - Nothing here collides. Spawn (5 m), gate (7 m) and boss floor (8 m) are kept clear. Props that already have colliders and ore nodes are avoided.
  - Every creature's pose is a pure function of world time (lifePose), so all World 1 screens match.
- Content:
  - Darksycle Den: the dragon's brood, 3 Gate Wraiths and 2 Void Slimes (src/data/darksycleDen.js, server/content.js darkbrood_*).
  - Drowned Grotto: 7 Shellscuttlers on the trail and its landings (TIDE_DEN.guards, tidescuttler_*).
  - Server: denFloorStep keeps those dens' monsters on their floor, never into the cave wall or the grotto's water (Grandiose excepted). It covers both server steps and client-controlled moves.
- Fixed on the way: mote sizes were in pixels and washed the screen out (first browser pass). They are now in metres and capped at 28 px. Darksycle's sigil was cut to 2.4 m to sit on the raised nest.
- Tests:
  - tests/instance-life.test.js (10): decor clear of spawn, gate and boss floor; no colliders; plans deterministic; creatures in bounds, the same at the same world time; swimmers in water; sigil and lamp placed.
  - server/tests/instance-guards.test.js (2): the server's own chase keeps the brood off the cave wall and the Shellscuttlers out of the water. With denFloorStep switched off, both fail (step 145 into the wall, step 113 into the water).
  - Updated: tests/bellwarden-den.test.js counts only the Belfry's Shellscuttlers; tests/dens.test.js reads the Darksycle layout from src/data/darksycleDen.js.
- Verification:
  - npm test: 1869/1869.
  - cd server && npm test: 262/262.
  - npx vite build: ok.
  - node server/scripts/smoke.mjs: ok (two clients, move and chat in sync, /healthz ok).
  - Browser, every instance: all 16 build their layer with no console errors.
    - The 13 boss dens have wall decor and a hoard. The Casindora caves get wall decor, clutter and bats; Castle Falenstine only air; the Fishing Grounds air, gulls and fish.
    - 10 dens get a sigil. The Volcano Den and the Frozen Throne are skipped because their boss floor is not level.
    - Screenshots are in the scratchpad (inst/after, inst/pass2).
  - World 1, two signed-in clients on a local server, in the Darksycle Den and the Drowned Grotto:
    - Ann and Bea have the same decor hash, the same creature position at the same world time, and the same server monster ids (5 brood, 7 Shellscuttlers). The server puts the brood at y 2 and the crabs at y 1.6.
    - Their world clocks differed by 166 ms, the existing sync that already drives water and gates.
    - No brood step off the floor, no crab step in the water.
  - Core loop, guest play in the Darksycle Den: a wraith was attacked to death (36 → dead), evade moved 3.0 m, walking moved 7.5 m on the floor.
  - Not checked by hand: quest progress and the village (not touched by this change).
- Not merged or published yet: waiting for the owner. The branch also carries the earlier mage-hands work (ba3f3eaf), not yet on main.

## 2026-12-12 — Hunter ability visuals: smoke, dust, mist, gas and debris (built on the existing effects)
- Request: "Let's continue to work on the hunters abilities visuals making them look as exciting and realistic as possible build off of what we currently have do not remake them".
- Engine (src/engine/vfx.js): three new layers; nothing existing removed.
  - Soft pixel puffs (`puff`, `plume`): a lumpy pixel cloud sprite with 6-step alpha. Each puff grows, drags, curls, rises or sinks, stops at the ground, dims at night, and can start lit orange (fire smoke).
  - Solid debris (`debris`): lit tumbling chunks that bounce up to 3 times, kick dust on a hard landing, come to rest on a face and sink away.
  - A 3-light flash pool on medium and high quality, so one blast no longer steals the only light from another. `flash` gains a range.
  - Dice: `plume` and `debris` use the spot's dice (`fixed`), so they are the same on every screen (feedback_online_only_same_view).
- Skills (src/systems/skillfx.js): new helpers earthBlow, fireSmoke, coldMist, iceShards and gasCloud, called from the existing effects.
  - Warrior: dust and earth on Shield Bash, Whirlwind, Execute, Leap (start and landing), Earthquake (shattering spikes throw chunks) and War Cry.
  - Ranger: dirt puffs where Rain of Arrows lands; dust on Disengage; gas on Venom Burst and Blightstorm.
  - Mage:
    - Smoke off Flame Wave and fire blasts; charred chunks off big blasts.
    - Mist and ice shards on Frostbolt, Ice Nova, Glacier, Blizzard and Absolute Zero.
    - Earth and smoke on Thunderclap; void smoke on void bursts.
  - Paladin: golden haze on Consecration; dust and chunks along Judgment and Lightbringer; a dust ring on the Divine Ascension landing; earth on hammer impacts.
  - Projectiles: smoky ones leave a soft wake of smoke (lit for fire). The meteor trails smoke and blasts a crater of earth. Arrows, stones and mud kick dirt.
- Tests:
  - New: tests/skill-matter-fx.test.js (4). Every class skill draws without throwing and the same on caster and watcher (≥25 throw matter). Projectile hits are the same on two runs. A plume or debris burst is fixed by its spot.
  - tests/enchanting.test.js and tests/mg-paladin.test.js: their vfx stand-ins gained plume, debris and puff.
- Verification:
  - Full suite: 1854/1854 passed.
  - The first full run had 3 failures: those two stand-ins lacked `plume` (logged in failures.md).
  - `npm run build`: ok.
  - `node server/scripts/smoke.mjs`: ok.
  - Browser check (dev server, tour hunt scene, SwiftShader), SKILLFX cast in front of the camera:
    - Earthquake: dust ring and chunks.
    - Fire explosion: charred chunks and smoke.
    - Flame Wave: smoke. It was too brown and dense at first; made greyer and thinner, then re-checked.
    - Ice Nova: mist.
    - Blightstorm: green gas.
    - Thunderclap: dust and chunks.
  - Not checked: frame pacing on a real GPU. Low quality keeps 1 flash light and 55% density.
- Not merged or published yet: waiting for the owner.
- Follow-up in the same task: the owner said the skill elements "look like clear cylinders". Prisms (vfx.prism) are now drawn by what they are made of; timing, rise and shatter are unchanged.
  - Rock (solid, not blue): lit, shaded block by block, craggy, with rubble round the foot. It sinks back into the ground instead of fading to glass.
  - Ice (solid and pale blue): an opaque faceted crystal, deeper blue at the root and frosted white at the tip, with a specular glint. It also sinks.
  - Fire and light (non-solid): a shader with soft edges, ragged flickering tongues and a hot core, in place of additive glass boxes.
  - Browser checks, each before and after: Earthquake (stone spikes and rubble), Ice Nova (crystals), fire explosion (flame tongues), Judgment (light beam).
  - Full suite 1854/1854 passed. `npm run build` ok.
- Published (2026-12-12): the owner said "Merge and publish".
  - PR #574 was squash-merged as 01abd50f after CI passed (test-and-build and verify).
  - "Build and publish GitHub Pages" succeeded; gh-pages version.json shows build 01abd50.
  - "World 1 production verification" succeeded.
  - No Render deploy was needed: the PR changes nothing under server/.

### Shipped: instance improvement run (PR #573)
- Merged into main as 7cdc48c1 at the owner's request ("Merge and publish").
- GitHub Pages publish: success. "World 1 production verification" workflow: success.
- Render deploy dep-dcedtjifngtc73cp4ac0: live. Production /healthz reports build 7cdc48c1dafe.

## 2026-12-12 — Hunter pet visuals: contact shadow, companion ring, eyeshine, paw prints

- Request: "a run on improving the current pet system visuals for the Hunter, don't actually change anything we have in place, just make improvements".
- Additive only. The pets' AI, stats, stride, pose sharing and models are untouched.
  - The three pet meshes were hashed before and after (positions, colours, joint offsets): byte-identical.
  - A test confirms the layer never moves a joint or the pet.
- New: src/world/petFx.js, one small layer per pet out in the world:
  - Contact shadow: a soft oval on the ground under the pet. It shrinks and thins as the pet leaves the ground on a pounce. None over water.
  - Companion ring: a faint dashed ring in the pet's colour (wolf ice-blue, boar amber, cheetah gold). It turns slowly on the world clock and swells and brightens while the pet bites or the pack howls.
  - Eyeshine: two soft glows that ride the head joint, at night (World 1's shared night) and in dens. They blink about every 4 s on the world clock.
  - Paw prints: left where each foot comes down on dry ground, fading after 7 s.
    - Wolf: four toes with claws. Cheetah: rounder, wider toes with faint claw tips. Boar: cloven hooves with dew claws.
    - None in water, none mid-pounce, none while standing.
    - One instanced draw call per pet (a 32-print pool).
- Same view on every screen:
  - Everything is driven by the pose every screen already shares (sharePet / posePet: position, yaw, speed, attack, stride) and the world clock.
  - Another hunter's screen gets the stride only a few times a second, so it sees a footfall late. Each print is placed back along the pet's path to where the foot actually fell (from the shared stride rate and speed), so both screens put it on the same spot.
  - The owner's screen, whose stride only runs forward, accepts long slow-frame steps, so a slow client still leaves every print.
- Small hooks only:
  - src/world/petModels.js records where each sculpt already paints its eyes (data only) and exposes them head-local on the model.
  - src/systems/skillcast.js creates the layer in animatePetModel, after the pet is posed, and disposes it in dropWolf. A failure there only turns the layer off for that pet; it never stops the pet.
- Tests: tests/pet-fx.test.js (7):
  - eyes on the head, mirrored;
  - one footfall per stride per leg;
  - prints left while walking and faded after 7 s, none while standing;
  - none in water or mid-pounce;
  - a remote screen with the stride at 10 Hz and a 3 fps owner screen both put prints within 3 cm and at the same moment as a 60 fps owner screen;
  - eyeshine by night and in dens, with blinks;
  - the pet's joints untouched.
  - Mutation check: with the back-projection removed, the remote test fails ("same spot and moment (0.250)").
- Verification:
  - npm test: 1876/1876.
  - cd server && npm test: 262/262.
  - npx vite build: ok.
  - node server/scripts/smoke.mjs: ok.
  - Browser (guest, ?debug=1):
    - a stand-in pet of each kind trotting on open ground by day and night shows prints, ring, shadow and eyeshine (screenshots in the scratchpad: pets/show);
    - the real called pet attaches the layer with no console errors;
    - all three pets still fight: a slime went 27 → 19 (wolf), → 9 (boar), → dead (cheetah).
  - World 1, two signed-in clients on a local server (Ann ranger with the pet, Bea watching), every print polled on both screens through a walk:
    - cheetah: 16 / 16, all within 0.058 m;
    - boar: Bea 10, all matching Ann's within 0.02 m; Ann 2 more at a start/stop edge;
    - wolf: 2 / 2 within 0.005 m. Ann's pet was sent home part-way through by the existing rules; the pet was fighting nearby.
    - Ring phase and night/eyeshine state are the same on both.
  - Core loop (guest, Darksycle Den): wraith 36 → dead, evade 3.01 m, walk 8.01 m.
  - Not checked by hand: quest progress and the village (not touched).
- Not merged or published yet: waiting for the owner.

## 2026-12-12 — Exchange audit: front end, back end and layout
- Owner: "Beautiful front end and back end Auto of the in-game market system and make sure all of the mechanics are working properly do a audit of the UI and make sure that it is laid out as efficiently as possible".
- How: two independent reviews (back end, front end). Then a two-player run on a local World 1 (Ann sells, Bea buys) through the real Exchange panel in Chromium, at desktop 1280 and phone 390. Every gold mechanic was checked against both saves: list, buy 1, buy the rest of a lot (prorated), sold notices, collect, gear list and cancel.
- Back-end fixes (new migration `supabase/migrations/20261212120000_exchange_crypto_fixes.sql`, plus the memory adapter and server/market.js):
  1. A crypto sale of a lot no longer wipes the gold the seller is owed from earlier single sales (`pending_payout` is kept; collect pays it).
  2. A crypto payment that lands after part of the lot sold for gold is marked unfilled. It no longer delivers the whole original quantity.
  3. The crypto price follows the lot: 8 left of 10 quotes 8/10 of the dollar price (min $1). Same rule in SQL, the memory adapter, browse cards and quotes (`lotUsdCents`).
  4. Re-quoting cannot hold a listing forever. A buyer gets 30 minutes of quotes on one listing, then waits until 2 hours after the first (`crypto_requote_limit`).
  5. A transaction id already used by another order is refused in both columns (`market_crypto_tx_taken`). A KLV/SOL/CRO tx that is visible on-chain but does not pay this order is refused at once (`crypto_tx_mismatch`).
  6. A payment still confirming is not expired at the late deadline (24 h backstop). A DASH re-quote checks the chain first, so a sent payment is never orphaned. The watcher now scans 200 orders.
- Front-end fixes (src/ui/exchange.js, src/ui/exchangeCrypto.js, src/net/mmo.js, src/main.js):
  - Buy, list, cancel and collect apply to the local save even if the panel closed during the request.
  - A request that loses its socket or gets no answer in 12 s says "No answer from World 1. Check My listings and your bag before trying again" (`market_unknown`). It no longer says "busy".
  - Selling: the bulk total follows per-item × quantity until the seller types their own. Going from 1 to many keeps the price they set. A blank or bad price no longer turns into 1 gold; List is disabled and the reason shown.
  - Filters hidden by a category (monster, level) are cleared. An emptied last page steps back. Prev/Next and buttons are disabled while busy.
  - Crypto pay window: an expired quote cannot be paid; it offers "Get a new quote". A CRO payment with only the fee sent offers "Send the seller's share". The status poll repaints only when something changed. A failed DashPay chunk shows one error instead of looping. Delivered orders are also remembered in memory, for browsers that block storage.
  - The buy confirm is a dialog (role, Escape, focus), stays in view when scrolled, survives repaints and is dropped on reconnect. Tabs have tab roles; the note is aria-live.
- Layout:
  - Browse cards are two rows: picture, name, seller and time on top; then a full-width strip with the price ("22g each / 100g for all 5") and short buttons (Buy 1, Buy all). Long names and sellers no longer get squeezed. There is no buy button on your own listing.
  - The Collect tab is gone. A collect bar sits at the top of My listings ("36 gold from sales, after the fee … Collect 36g"); the tab shows a green "36g" badge.
  - Payout wallets fold into a "Payout wallets · N of 4 set" row. The empty "Crypto sales" heading is gone.
  - Help and description text back to 12px (the panel's 16px paragraph rule was overriding it). Phone: the three tabs fit on one row, a smaller header and hero, and picking an item scrolls the form into view.
- Tests: tests/market-request.test.js (3, new); server/tests/market-crypto.test.js (+1, the SOL test updated for the tx check); server/persistence/tests/market-crypto.test.js (+5).
- Verification:
  - npm test 1854/1854; cd server && npm test 261/261; npm run test:persistence 62/62; npm run build ok; node server/scripts/smoke.mjs ok.
  - Migration on local Postgres 16, after the three earlier market migrations: prorated cents (800 for 8 of 10), settle keeps 19g owed and collect pays it once, tx reuse refused across columns, late shrunk lot unfilled with the lot untouched, re-quote window and 2 h wait, another buyer still blocked by the hold, and execute only for service_role.
  - Two-player browser run at desktop and phone: Ann listed 10 copper (4 each / 36 bulk; a blank bulk disabled List). Bea bought 1 for 4g, then the rest for 33g. Ann got two sold notices and collected 36 from the bar. Budge Scale listed and cancelled. Both saves matched; 0 page errors.
- Not checked: real coin payments (no chain or price hosts in the sandbox). The crypto pay window was not re-rendered with a live quote after these changes; it is covered by code review and the server tests.
- Open for the owner (not changed):
  - The fee rounds down, so sales under 20 gold pay no fee (Bea paid 37, Ann got 36).
  - World 1 gold is effectively client-authoritative through `syncServerRewardState` (max of local and server).
  - The market request queue is global and serial.
  - DASH is matched by amount, not by a memo.
- Deployment: not deployed. The migration is not applied. Branch `claude/market-audit-1797053897`; no pull request. Waiting for owner approval (payments, DB schema, World 1).

## 2026-12-12 — Referral system audit: front end and back end
- Task: full audit of the referral system (link capture, attach, 5% reward booking, Refer & Earn page, Gate Pass code box, guild payout ledger). Branch `claude/referral-audit-1797063440`.
- Checked and found working:
  - Live database (read-only queries): `claim_referral`, `activate_membership_payment` and `mark_referral_rewards_paid` match the latest migrations (custom 4–16 character codes, DASH payout). Referral tables have RLS on and no anon/authenticated access; the RPCs execute for service_role only. Production has 1 referral code, 0 referrals, 0 rewards, so the flow has never run end to end with real players.
  - Deployed `membership` edge function (v27) is byte-identical to the repo.
  - Reward booking: 5% of the quoted amount (not an overpayment) in the paid token, booked in the payment transaction for Gate Pass and slot purchases on all four chains; forfeited when no payout wallet for that token.
- Fixed:
  1. A referral was only attached when the new player entered the world in the same browser that opened the link. Signing up on a phone and playing on a desktop lost it. Both sign-up forms now send the kept `?ref=` code, and the `signup` function attaches it right after creating the account (`claimSignupReferral`, best-effort; never blocks sign-up).
  2. Sending the same code again (sign-up already attached it, a second device kept the link) answered "already linked to a referrer". It now answers "applied", so the Gate Pass box shows the code as applied.
  3. Changing a custom code freed the old one for anyone. Another player could take it and be credited for links already shared. A code that has referred anyone stays reserved for the player who used it.
  4. The guild "Mark paid" recorded the wallet connected at that moment, not the one shown and paid. If the referrer changed wallets in between, the record named a wallet that never got the coins. The admin now sends the address it paid; the server refuses (409) when the wallet, referrer, token or pending state changed, and the ledger reloads. Lines with no wallet cannot be marked paid.
  5. Copy said only Gate Pass purchases pay referrers; character slots do too (page intro and the Gate Pass "already subscribed" message).
  6. Removing a payout wallet now takes a second tap and says new fees in that token will be missed and pending ones still go to that wallet.
- Not changed: the list of referred hunters stays off the page (removed on purpose in #447).
- Tests: tests/referral-audit.test.js (6, new); tests/gatepass-multichain.test.js updated for the payout address.
- Verification:
  - npm test 1914/1914; cd server && npm test 263/263; npm run test:persistence 62/62; npm run build ok; node server/scripts/smoke.mjs ok.
  - `deno check` on signup, membership and admin: no new type errors (same pre-existing errors as main).
- Not checked: the Refer & Earn page and Gate Pass box in a browser (copy and one button changed; covered by source tests). No real sign-up or payment was made.
- Open for the owner (not changed): only direct A↔B referral loops are refused; a second account by the same person can still refer itself. Old links stop working when a player changes their code.
- Deployment (owner approved "Merge and publish"):
  - PR #578 merged to main as 5f6c84ed (squash). CI on the PR: test-and-build success, verify success.
  - Post-merge on 5f6c84ed: "Build and publish GitHub Pages" success; "World 1 production verification" success.
  - Edge functions (verify_jwt false, as before):
    - `signup` v10, deployed first. Read back and compared with main by eye (the read-back came inline, so no scripted byte diff).
    - `membership` v28. Read back; a scripted diff of all 7 files against origin/main showed them byte-identical.
    - `admin` v22, deployed only after the Pages publish succeeded (the new function needs the `address` that only the new guild page sends). Scripted diff of all 9 files: byte-identical.
  - Boot checks on all three:
    - CORS preflight answers 204.
    - With no key: 401 MISSING_CREDENTIALS.
    - With the publishable key and no sign-in, each handler answers with its own refusal: signup 400 "Enter the email address for this account.", membership referral-claim 401, admin referral_paid 401.
  - Not exercised live: a real referred sign-up and a real payout record (needs real accounts; production has 0 referrals).
  - No migration and no World 1 deploy were needed.

## 2026-12-12 — Riding stable, stable master and mounts (Gilantre)
- Task: stable and stable master in Gilantre where players level 50+ buy a mount; a horse, and an alpha mount with twice the speed, better armour and a bigger body; walk-in like the smithy with the stable master inside; then 50,000 / 200,000 gold, or $5 / $15 in crypto "the same way as an extra character slot".
- Branch: `claude/stable-mounts-1797069831` from main cf4466af. Status: committed and pushed to that branch only (see git log for the commit). No PR. NOT deployed. The migration is NOT applied. The edge function is NOT deployed. Pages is NOT published. These need owner approval.
- What was built:
  - Walk-in riding stable outside Gilantre's east gate at (493,156): aisle, stalls, office, paddock; the roof lifts off inside like the smithy; stable master Garrow Halden stands inside (NPC at about 499.1, 158.2). The Ranger pet stable (Sela Thornwick) stays.
  - Bay Riding Horse: level 50, 50,000 gold or $5, 7.5 m/s. Alpha Warhorse: 1.12× scale, steel barding, level 99, 200,000 gold or $15, 15 m/s (twice the horse). Speeds are fixed and under the server's SPEED_MAX of 16.
  - Rider and mount are seen by other World 1 players (gait, mount and dismount).
  - Mount key Y, plus a touch horseshoe button (#tb-mount). Riders get down at walk-in halls; mounting inside is refused; attack, roll, cast, gather, shield, stagger or death dismounts. Every character enters the world on foot.
  - Crypto: Garrow's panel has "Pay $N in crypto" beside the gold button. It opens the existing pay window (KLV, CRO, SOL, DASH) with mount wording; no code or referral boxes (one-time buy like a slot); the 5% referral reward applies as for slots. A paid mount belongs to the account (`account_mounts`) and is given to every hunter on it when they enter the world; riding needs the mount's level. Guests and signed-out players can only pay gold. Quotes for `mount_horse` ($5) and `mount_alpha` ($15) are checked server-side; an account that already owns the mount is refused (409). Mount payments are listed in the admin sales ledger as "Mount · …" and do not count as a Gate Pass or paying member.
- Decisions to report: level 100 is unreachable (the cap is 99), so the alpha needs 99; "twice" means twice the horse. The crypto purchase keeps the level gate (50, 99).
- Persistence / database (needs approval, not applied): the hunt save gains an additive `mounts` field (`server/persistence/schema.js` normalisation, no DB migration). `supabase/migrations/20261212150000_mount_purchases.sql` extends the product checks, rewrites the term/price check ($5 horse, $15 alpha, duration 0), adds table `account_mounts` (RLS on, service role only) and `account_mounts_for(uuid)`, and replaces `activate_membership_payment`. Deploy order if approved: migration, then the `membership` edge function, then the Pages publish (same as the slot flow), then `admin`. The `admin` function imports `_shared/subscriptions.js`, which changed, so it must be redeployed after Pages (an old admin would not know the mount products and could count a mount payment as a Gate Pass).
- Quest spots moved because they sat inside the stable site: Elara's oak (506,156) → (507,149.6); Lyra's reed (486,156) → (475,153).
- Known, not fixed: the panel's close button covers the panel title on narrow phones — pre-existing on the other panels too.
- Verification (final tree):
  - `npm test` 1936/1936 (mounts tests: 22). `npm run build` ok (INEFFECTIVE_DYNAMIC_IMPORT warnings are pre-existing). `npm run test:persistence` 62/62. `node server/scripts/smoke.mjs` ok. `git diff --check` clean.
  - Browser, core loop (move, attack, roll, quest step via Mira, quest panel, ride, dismount, attack and roll from the saddle): pass, no page errors.
  - Browser, two clients on World 1: the watcher sees the rider mount, gait and dismount.
  - Browser, crypto purchase against a STUBBED membership function with DASH: panel shows both prices and buttons, guest is told to sign in, pay window shows mount text and no code box, quote request is `mount_horse`, a found payment gives the mount with gold unchanged (777 → 777), the panel repaints, account sync gives the second hunter both mounts, a level-10 hunter is refused ("You need level 50 to ride the Bay Riding Horse.") and level 60 rides. The same run at phone size (844×390) gave the same results; the panel and the pay window fit and scroll like the other panels.
  - Local Postgres 16 with all migrations: new migration applies and re-applies; $5 / $15 accepted, wrong prices and terms rejected, reuse, underpay and another account's quote rejected, a mount payment makes no membership or slot, referral reward 5% correct ($0.75 pending for the alpha), `authenticated` role cannot read `account_mounts`. `deno check` on the membership function: the same 5 pre-existing errors as main, none new.
- Not checked: real KLV, CRO, SOL or DASH wallets and a live payment; the live Supabase project (nothing applied); the admin page in a browser (covered by a unit check of the sales summary).

### Shipped: Hunter pet visuals (PR #575)
- Before merging, main (4 new skill-effect commits) was merged into the branch. Only the agent logs conflicted (both sides added entries; both kept). Re-verified on the merged tree: npm test 1882/1882, server 262/262, vite build ok, smoke ok, and in the browser all three pets still fight.
- PR #575 CI: test-and-build and verify both passed. Merged by the owner as b393b070.
- Publish: GitHub Pages and World 1 production verification both succeeded for b393b070. Main then moved on (#576, #577, f22f9886); the pet files are unchanged there, and Pages published f22f9886 (publish commit bcccc35c, monstergate.online).
- World 1 server not redeployed: this change is client-only. The merge touched no server code, only render.yaml and server/README.md text from another main commit. /healthz still reports build 7cdc48c1dafe, which is expected.

## 2026-12-12 — Pickaxes: bigger, one-handed, spike toward the ore
- Owner asks:
  - "make the pickaxes slightly bigger";
  - "the pickaxe should be facing the ore it is mining and should be held like the other weapons when not being swung with one hand pic facing down".
- Changes:
  - `src/entities/weaponModels.js`:
    - `PICK_SCALE = 1.2`: every smithed pickaxe and the starter `pick` are built at 1.2× voxel size. Axes, hatchets, hammers and swords are unchanged.
    - `gripRoll` returns π for picks, so the spike hangs down at rest and leads the mining stroke into the rock.
  - `src/entities/weaponCombat.js`: `weaponFamily` classes any pick as 'hammer' (one-handed). Before, "pickaxe" matched /axe/ and was drawn two-handed ('heavy'), although its gear is sword-and-shield.
  - Side effects:
    - Pickaxe combat swings are now one-handed (still the axe combos; the free arm balances, as with the one-hand hammer).
    - The starter `pick` family is now 'hammer' instead of 'tool'.
    - Catalog and camp previews use the new roll.
- Tests: tests/pickaxe-hold.test.js (4, new): scale for every pickaxe; held length vs the hatchet; family 'hammer', one-handed, not shield-blocking; spike points down after the grip roll. Mutation check: removing the family line fails test 3; removing the roll fails test 4.
- Verification:
  - npm test 1918/1918; cd server && npm test 263/263; npx vite build ok; node server/scripts/smoke.mjs ok.
  - Browser (dev server, guest):
    - held ironpickaxe 1.035 → 1.242 m (×1.2); hatchet 1.005 unchanged;
    - idle: one-handed, spike down (0.95);
    - mining stroke: the spike leads toward the ore at u 0.56 (0.85), and the haft aims into the rock at impact (0.95–1.0).
  - World 1 two clients (local server, ann/bea): Bea sees Ann's pickaxe one-handed (no support arm), spike down (0.98 vs 0.95 on Ann's screen), and the same mining stroke a few frames later.
  - Core loop (Darksycle Den: attack wraith, evade, walk), stashed baseline vs change:
    - baseline: hp 36→18 / 36→14, evade 1.90 / 2.45, walk 3.31 / 3.30; holding a pickaxe 36→11, 2.20, 2.85;
    - change: 36→1 / 36→3, 2.84 / 2.20, 2.87 / 3.04; holding a pickaxe 36→13, 2.45, 3.22.
    - No regression; the pickaxe still hits in combat.
- Not checked: quest progress and village interactions (not touched by this change); a live production check (not deployed).
- Deployment: not merged or published; waiting for the owner.
## 2026-12-12 — Bows carried in one hand at rest: string up, facing down
- Request: "The hunters are still not carrying the bows correctly bow and arrow should be facing down string up carried in one hand when not firing".
- Before: a bow at rest (standing or walking) was held upright out in front with both arms forward, as if ready to shoot. A tour armory screenshot confirmed it: the bow was levelled for every bow whenever a hunter held one.
- Change, built on the existing one-handed carry used for scythes, staves and two-handed axes:
  - `carryBow` in src/entities/hunterArms.js:
    - The bow hand alone, the arm hanging at that side with a soft elbow.
    - The limbs run fore and aft, upper limb in front, the front limb dipping 0.3 rad. `bowCarryDip` dips less if a long bow's tip would come within 0.2 m of the ground.
    - The bow faces the ground, so the string rides on top.
    - The fist swings forward and back with the stride.
  - `Player.carryBowAtRest` in src/entities/player.js:
    - The bow stays up for 0.4 s after a shot, so a run of shots is not lowered between them.
    - It goes down over about 0.4 s and comes back up in about 0.1 s for the next shot or skill.
    - While the bow is carried, pose() treats the other arm as free (it swings like an empty arm).
  - The same Player code draws other hunters (RemoteHunter), so every screen shows the same carry.
- Test: weapon-rig.test.js checks the carry for every bow in the catalog (27) and that each bow is upright by the release of each shot. On the old code it fails with "budgebow: lowered to the carry (0.00)".
- Verification:
  - Full suite: 1914/1914 passed. `npm run build`: ok. `node server/scripts/smoke.mjs`: ok.
  - Browser check (dev server, tour armory scene, SwiftShader), Duskfang bow, turntable and flourish frozen:
    - Close-ups from the front, side and front-right.
    - Walking frames with the camera alongside.
    - A shot: the bow comes up in about 2 frames, stays up 0.4 s after, then lowers (frame log).
  - Measured at rest: fist 0.79 m above the ground under the shoulder (1.36 m); front tip forward and low (0.56 m); the bow's face points down.
- Published (2026-12-12): the owner said "Merge and publish". PR #580 was squash-merged as 4efe3bb1. "Build and publish GitHub Pages" and "World 1 production verification" both succeeded on the merge commit. No Render deploy was needed for this PR alone (only client files), but one followed anyway for #584, below.

## 2026-12-12 — A worn quiver shows on the hunter's back
- Request: "The quiver should show on the hunters back when equipped". Branch `claude/back-quiver-1797077853`.
- Before: a worn quiver showed nowhere. `armorLook()` and the inspect look skipped the slot, the client and server look whitelists had no quiver slot, and there was no worn model.
- Look pipeline: a quiver now names itself in the look, as a necklace or a cape does.
  - Client: `Progress.armorLook()`, the inspect look, World 1 `cleanArmor` (src/net/worldView.js).
  - Server: `cleanArmor` (protocol.js), `gearAppearance` (content.js), `unknownLooks` (world.js). `cleanGear` already kept it.
  - So it shows on your own hunter, the gear-screen paper doll, character select, inspect and to other hunters in World 1.
- Model: new src/entities/quivers.js (`buildQuiverModel` in weaponModels.js).
  - An oval leather tube with a birch foot, a rolled rim, two iron bands and a stitched panel, holding 8 fletched arrows.
  - About 16k triangles (a cape is about 54k). A hunter build takes at most about 14 ms longer (117 → 131 ms bare; a cape adds about 40 ms).
- On the hunter (humanoid.js):
  - Slung diagonally across the back: the mouth behind the drawing hand's shoulder (low x), the foot by the opposite hip; the fletching shows over the shoulder.
  - It rests on the back, or just over a cape, never inside either.
  - A weapon or shield carried on the back sits over it. Back spines and fins hide while it is worn.
  - Its strap is painted across the chest, over any chest armour, on both the real and the block body (`quiverStrap` in hunterReal.js).
  - The bare ranger's own painted strap is mirrored to the same shoulder, so the two never cross.
- A cape under a quiver stays strapped down: no running flare; it still stirs (player.js).
- The landing tour ranger wears a quiver (showcase.js).
- Not changed: the shot animation. The draw hand ends in front of the chest and never reaches back to the quiver, as before. Offered to the owner as a follow-up.
- Also carried in this branch: the #574 publish note (cherry-picked from `claude/skill-vfx-log-1797057173`, which had no PR).
- Tests: tests/quiver.test.js (5 tests).
  - Every catalog quiver has a look and a model; unknown and prototype ids draw nothing.
  - The look pipeline end to end.
  - Placement on both bodies: behind the back, mouth left, foot right, fletching above the shoulders, back slot behind it, strap painted (also over a breastplate).
  - Clear of a cape.
  - Mutation check: flipping the sling's lean fails both side tests.
- Two clients watching each other (memory note on World 1, same view for all): new test in server/tests/hunter-actions.test.js.
  - Hunter B reports a chest piece and a quiver; hunter A's delta shows `{ chest: 'copper', quiver: 'quiver' }`, and A's `normalizePlayer` keeps it.
  - Mutation check: without the quiver in the server's `gearAppearance` list, it fails.
- Browser checks (dev server, armory tour, SwiftShader):
  - darkleather, the bare ranger, the yeti cape and dragonite plate, from the back, side and front;
  - a stowed bow crossing over the quiver; a shield on the back covering it with the fletching peeking out;
  - the gear-screen paper doll (block body) from behind, bare and with the iron set.
  - Running in a cape: the cape's tilt peaks at 0.014 rad with a quiver and 0.158 rad without one. No page errors.
  - One early paper-doll capture showed no quiver; a fresh capture showed it. The first was a stale capture, not a bug.
- Verification:
  - `npm test` 1919/1919 passed (main's 1914 plus the 5 new tests). This includes server/tests.
  - After the two-client test was added: server/tests/hunter-actions.test.js 6/6. The full suite was not re-run locally; CI re-runs it.
  - CI on PR #583 (de040f19): test-and-build success (`npm test`, build); verify success (full suite, persistence tests, build).
  - `npm run build` ok.
  - `node server/scripts/smoke.mjs` ok: two clients, move and chat in sync, /healthz ok.
  - Persistence is not touched, so `npm run test:persistence` was not run.
  - Not played in-game: movement, attack, evade, quests and the village. They are unchanged; the rig change was exercised walking and shooting in the tour.
- Deployment (2026-12-12): the owner said "Merge and publish".
  - PR #580 (bow carry) merged first as 4efe3bb1.
  - The quiver branch was rebased onto the new main (only agent-logs/progress.md conflicted, both PRs append to it; no code conflict) and re-verified: full suite 1920/1920, `npm run build` ok, `node server/scripts/smoke.mjs` ok.
  - Force-pushing the existing branch was refused again, so the rebased branch was pushed under a new name (`claude/back-quiver-rebase-1797089000`) and opened as PR #584; PR #583 was closed with a comment pointing to it. CI on #584 passed (test-and-build, verify).
  - PR #584 was squash-merged as a29e0b56.
  - "Build and publish GitHub Pages" and "World 1 production verification" both succeeded on a29e0b56.
  - Render service srv-dbt3p35g1s2s738mel8g: the last live deploy was at f22f9886, well behind both merges, and every past deploy on this service was manually triggered (no autoDeploy), so a deploy was triggered for a29e0b56 (dep-dcel4gt9el5s73b4cf6g). Confirmed live: production /healthz now reports build a29e0b5655f9.

## 2026-12-12 — Menu column: no Skills or Catalog button
- Request: "We do not need a skills button or catalog button on this menu" (the right-edge menu column, shown in a screenshot). Branch `claude/menu-drop-skills-catalog-1797095000`.
- Change: removed the Skills (red book, `spellbook` panel) and Catalog (open book) buttons from play/index.html. The column is now bag, gear, stats, quests, map, friends, rotate, settings.
  - The layout reserves room for `MENU_COUNT` buttons: 11 → 9 (same one spare as before), so the column sits lower and the buttons keep their size.
  - Nothing else removed: the panels still exist. Skills is still the "Skills" tab in the character tabs; G and C still open Skills and the Catalog by key. The Catalog has no button now.
- Test: tests/mg-hud-columns.test.js checks the column still runs bag … quest … settings and has no spellbook, catalog or skills button.
- Verification: `npm test` 1924/1924; `npm run build` ok; `node server/scripts/smoke.mjs` ok. Browser (dev server, desktop 1280×720): the column lists the 8 buttons above; no page errors.
- Not checked: the layout on a real phone (the layout maths is covered by tests/mg-hud-layout.test.js). Not merged: waiting for the owner.

## 2026-12-12 — Published: menu column without Skills and Catalog (PR #588)
- Published: the owner said "Merge and publish". PR #588 was squash-merged as d4e0e8f7 after CI passed (test-and-build and verify).
- "Build and publish GitHub Pages" succeeded.
- "World 1 production verification" failed on its first attempt: one timing-dependent test in tests/landing-showcase.test.js (a 40 ms real sleep against 20 ms stall timers), unrelated to the menu. It passes locally 10/10, including under CPU load. The failed job was re-run: attempt 2 succeeded (1924/1924). Details in failures.md; a fix for the test is proposed there and needs the owner's approval.
- No Render deploy was needed: the PR changes nothing under server/.
- Not checked: the new menu on a real phone.

## 2026-12-12 — Fix: the tour reload test no longer races on a busy machine
- The "World 1 production verification" workflow failed after the last two merges (#588, #589) on the same test, tests/landing-showcase.test.js "the tour is the only hero…". Both times the Pages publish succeeded and the failed job passed on re-run (first run only; the second run is re-run below).
- Cause and fix are in failures.md: the test now uses mock timers instead of a real sleep. No game code changed.
- Verification: the file passes 3/3 here; mutation check fails as it should; `npm test` 1924/1924; `npm run build` ok; `node server/scripts/smoke.mjs` ok.
- Not merged: waiting for the owner.


## 2026-12-13 — Fix: the World Map zooms again (wheel, pinch, +/-)
- Report: "The hunter world map is not allowing zoom on either desktop or mobile". Branch `claude/fix-worldmap-zoom-1797230000`.
- Cause: opening the map threw `landMapLabels is not defined` (a re-export left by 0b5ec4fc binds no local name), so none of the zoom or pan handlers were attached. Details in failures.md.
- Change: src/ui/hud.js imports `landMapLabels` and re-exports it (still importable from hud.js); a test in tests/world-map-zoom.test.js guards it.
- Verification: `npm test` 1950/1950; `npm run build` ok; `node server/scripts/smoke.mjs` ok.
- Browser (dev server, guest, real input events, no page errors):
  - Desktop 1280×800: five mouse-wheel steps over the map took it from scale 1 to 6.05; the + button to 9.68.
  - Phone 844×390 with touch: a two-finger pinch took it from 1 to 6.8; a one-finger drag panned it; the − button zoomed out to 4.25. The map, place names and zoom buttons were drawn.
- Not checked: a real phone, and movement, attack, evade, quests and the village by hand (the change touches only the map panel's import).
- Not merged: waiting for the owner.
## 2026-12-13 — Missing Volcanum's Greatsword on Machine; inventory and vault display audit
- Owner report: the character Machine "had the volcanums greatsword", and it is not in the inventory or the vault.
- Checked live data (read-only SQL on Supabase; nothing changed):
  - Account save (`hunter_accounts` roster) and all 506 account checkpoints for this account (26 Nov to 12 Dec): `volcgreatsword` never appears. No checkpoint of any player has it.
  - World 1 reward ledger (`world_reward_claims`) for Machine: Volcanum dropped `volcanumwing` and `volcanumheart` on 2 Dec at 07:58 (the admin had set both drop rates to 1 for testing, `stat_override_log` 14–20). Both have been in every save since. No `volcgreatsword` claim.
  - The greatsword is smithed (Spirehorn 4, Cinderscale 4, Lavavein 1, Hearthcore 1). Machine has held Hearthcore 1 since 2 Dec without it ever dropping, so it was never crafted.
  - Market listings and admin edits: none for this item.
  - Machine's volcanic gear now: Volcanum Wing (worn, two-handed, enchanted with Sharpness), Spire Lance / `volcspear` (hotbar), Volcanum bow (vault), full Cinderscale armour (worn).
  - Likely explanation: a `?debug=1` session. `grantDebugUnlock` gives every catalog item, the greatsword included, for that session only and never saves it ("Tester session. The hunter save is not written."). Or the owner means the Volcanum Wing.
  - The World 1 `characters` row is behind the account save (28 vs 49 gear, empty vault). That is expected: the client merges its owned gear into the account save on join and never removes any (`syncServerRewardState`). It is not what the bag shows.
- Display audit:
  - Every item id held in any live save resolves in the catalog (gear, goods, parts). `knife` is the starter carving knife, kept with the tools on purpose.
  - Browser (dev server, debug session, nothing written): loaded a copy of Machine's exact save, opened the bag and the vault, and compared what they show with the save. All 49 gear pieces show (bag, worn, vault or Tools), and all 92 vault item kinds show with full counts.
- Found risk: loading silently drops an unknown id (`storageEntry`, `normalizeGoods`, `normalizeMaterials`), and the next save deletes it for good. Nothing live is affected today.
  - Added tests/live-item-ids.test.js (2 tests): every id held in a live save must keep resolving, and a save holding all of them keeps every item through load → save → load.
  - Mutation checks: a retired id fails both tests; dropping Lavavein from the vault loader fails the round-trip test.
- Verification: npm test 1926/1926; cd server && npm test 264/264; npx vite build ok; node server/scripts/smoke.mjs ok.
- No game code changed; test-only commit. Not merged or published.
- Release (owner: "Merge and publish"):
  - Merged main (28e3e98e, including the Volcanum armour redesign #595) into the branch first. Every live item id still resolves.
  - Checks on the merged branch: npm test 1951/1951; server 264/264; build ok; smoke ok.
  - PR #596: CI test-and-build and verify passed. Squash-merged as 705ddd05.
  - On 705ddd05: build-and-publish (GitHub Pages) and verify passed; Pages deployment created at 2026-12-13 19:59:59 UTC.
  - "Supabase Preview" fails, and already failed on 28e3e98e before this change.
  - World 1 server not redeployed (test-only change); /healthz ok.

## 2026-12-14 — The Teleportation Tome is bound to one town, set by that town's guild master
- Owner request: the tome "should only allow them to teleport to one place", and "that place can be changed by talking to the guild Master of that city or town".
- Only Oakhollow had a guild master (Mira). I asked the owner which towns should get one; the request was re-sent without an answer, so I went with the recommended option: Mira binds Oakhollow, and Gilantre gets a new guild master, Corvina Ashgrove (plaza, west of the well, 425,144), who binds Gilantre. More towns are one line each in `TOME_TOWNS` (src/data/portals.js) plus their NPC.
- What changed:
  - src/data/portals.js: `TOME_TOWNS`, `tomeTownById`, `tomeTownOfNpc`. Every tome town is an accepted World 1 landing (`isPortalLanding`), so the server never refuses the jump.
  - src/systems/progress.js: `tomeTown` saved per hunter (default Oakhollow; old saves and bad values fall back), `tomeTown()`, `bindTome(id)`.
  - src/ui/teleport.js: a hunter's tome lists the bound town only, re-checked on the click. Moderators keep every portal (unchanged), with the bound town first.
  - src/main.js: talking to a guild master whose town is not the bound one (and with no quest talk under way) offers "Bind my tome to X" / "Not now".
  - src/world/gilantre.js: the new guild master.
- Tests: tests/tome-binding.test.js (binding, save round trip, fallbacks, every town has a guild master and an accepted landing); a Gilantre world test (the guild master and landing are on open, walkable plaza ground); server/tests/tome-towns.test.js (applyMove accepts each tome town; two World 1 clients: Bea sees Ann land in Gilantre, no refusal). Mutation check: dropping the tome towns from `isPortalLanding` fails both server tests.
- Browser check (dev server, local guest, nothing saved to the cloud): a new hunter's tome shows Oakhollow only. Corvina offers the binding, "Bind my tome to Gilantre" binds it, and the next talk is plain dialogue. The tome then shows Gilantre only, and travelling lands at 428,144.
- Verification: `npm run build` ok; `npm test` 1957/1957 (run with PR #597's changes as well); tome tests re-run on this branch 22/22; `node server/scripts/smoke.mjs` ok.
- Needs a Render redeploy after merge: World 1 must accept the new Gilantre landing.
## 2026-12-13 — Teleport portals: the tap that opens the list no longer picks a portal; admin spawn map zooms closer
- Owner report: a teleport portal "automatically asked me to teleport to the last place I selected". Wanted: every click shows a fresh list of attuned portals, then "are you sure?", then Yes teleports.
- Cause: on touch the use button fires on release (src/engine/input.js), and the browser's click that follows lands on whichever list button now sits under the finger, usually the portal picked last time. So the list jumped straight to the confirm.
  - Reproduced in Chromium with Pixel 7 touch emulation against the old src/ui/teleport.js: one tap opened the list *and* asked "Are you sure you want to teleport to Oasis Portal?".
  - With the fix, the same tap leaves the list showing; a second, real tap asks.
- Fix (src/ui/teleport.js `mountPortalList`): a pointer click counts only after a press started inside the list; keyboard clicks (detail 0) always count. The list was already rebuilt fresh on each opening.
- The earlier headless-probe finding (a far-away guild master stayed "near") was a probe artifact: the probe never joined its local World 1, so the world hold stopped the game step and nothing refreshed. Not a game bug.
- Admin spawn map (src/admin/gameMap.js): max zoom 48 → 80, one more ×1.6 step. The hunter's world map is unchanged.
- Tests: new ghost-tap test in tests/mg-input.test.js (fails on the old code), and a MAX_ZOOM assertion in tests/admin-spawn-precision.test.js.
- Verification: `npm run build` ok; `npm test` 1952/1952; `node server/scripts/smoke.mjs` ok.
- Not checked: a real phone; the admin map at zoom 80 in a browser (needs a guild login).
- Still to do from the same request: the tome bound to one town, set at that town's guild master; the admin dashboard placing portals.
### 2026-12-13 · Budge Dragon armor
- Designed and implemented dragon plate with a vented snout, a leaf-green cowl and hide harness, and a pointed flame hood with a scalloped embroidered hem. Compared matched HD renders against 705ddd05. Body pieces only. No changes to stats, animations or other sets.
- Final source 20b639d36299c8080e36cb73bad008db4b3e047b (local 68801fa). The plate / leather / cloth HD rigs changed from 111,448 / 109,880 / 117,144 triangles to 102,912 / 101,624 / 112,646. No claim about hardware performance. No deployment. Full suite runs on the review branch through GitHub Actions.
- Proposal after reviewing the recent failure history. Check connected surfaces after arm rounding as well as before meshing. Test by restoring the outer rim tips and confirming the rounded silhouette check detects the loose pixels seen on the second pass.
- Independent tester, iteration 4 (68801fa). Production build, two-client smoke and all 9 armor and trophy tests passed. The HD upper arms, forearms and closed fists each form one component per side after rounding. Full HD sets now have 102,912 / 101,624 / 112,646 visible triangles in the player probe. All 285 unrelated slot grids matched the baseline, and all nine combinations of Budge legs and boots matched their expected rows. Six standard and six HD rigs passed the geometry and joint checks. The probe covered 912 local HD and 31 remote animation frames.
- Suggested regression check from the failure review. Capture each upper-arm voxel grid just before meshing and count face-connected components. Replaying b2f0565 gives three components on each side and 68801fa gives one.
- Published:
  - PR #549 (stuck loader, old landing removed) merged as e7aadb9a; Pages run succeeded.
  - PR #550 (bar keeps moving) merged as 72afc3dc; Pages run succeeded, and gh-pages 1714ec5e contains the new play/index.html.
  - No server code changed, so World 1 was not redeployed.
  - monstergate.online itself cannot be reached from the container, so the live domain was not loaded here.

## 2026-12-13 UTC — Exchange: "my listings are gone" (Gilantre Exchange)
- Owner: listings in the Exchange show nothing for sale and no listings. Even an expired listing should stay under the hunter's listings so they can collect their goods.
- Investigation (live Supabase, read-only):
  - market_listings has 4 rows in total and 0 deletes on record. All 4 are by the character Coinkinng (character id c61bf392…), made Dec 4: budgescale x160, budgemembrane x50 and budgehide x37 are active and expired on Dec 7 (not collected); one budgehide x37 was cancelled. Nothing was lost.
  - Coinkinng is one of three characters on the owner's account (Machine, Coinkinng, Enforcer).
  - Today (Dec 13, 19:34–19:54 UTC) World 1 asked for My listings with seller id 07e800c9…, which is the character Machine. Listings belong to the character that made them, so Machine correctly had none. Browse correctly had nothing for sale: the only listings on the Exchange are Coinkinng's three expired ones.
  - No market_list calls in the last 24 h of API logs, and no market warnings in the World 1 logs.
  - A local World 1 run confirmed that an expired listing stays in its character's My listings and comes back on Collect.
- Fix: My listings now names the account's other characters with lots waiting (listed / expired to take back / gold to collect) and says to switch to that character to collect. Collection stays with the character that listed, so goods and gold return to where they came from.
  - server/market.js: op_mine adds `others` from the account's character list. A failure here is logged and never blocks the hunter's own listings.
  - src/ui/exchange.js, src/style.css: the "Your other characters" box.
- Verification:
  - New server test (an expired lot on Ann is not for sale; Alt on the same account is told "Ann: 1 expired"; back on Ann the lot is listed and Collect returns all 200).
  - `npm test` 1951/1951; `cd server && npm test` 265/265; `npm run build` ok; smoke ok; quest-check exit 0.
  - The panel was not opened in a browser against World 1. Persistence tests were not run: no persistence code changed.

## 2026-12-14 UTC — Gilantre storage vault
- Request: "We need to put a player storage vault in gilantre".
- What was built:
  - `src/world/gilantreVault.js`: a walk-in stone strongroom (6.4 × 5.2). It has ashlar walls with iron bands, barred windows, an iron-framed door with the leaves swung open, a gold key sign, shelves of lock boxes, the keeper's counter with a ledger and scales, and a slate roof with a gold finial. The roof lifts off inside, like the smithy and the riding stable (`world.walkIns`).
  - The vault stands in Gilantre north-west of the plaza, between the town hall and the fountain, at (418.6, 126.4). Its door faces east.
  - Inside are a storage crate (same model and lid as Oakhollow's) and the Vault Keeper Hesper Vane (`gtr_vault`, `service: 'storage'`) behind the counter.
  - The crate and the keeper both open the one shared storage box (`hud.openPanel('storage')`). No new storage data.
  - `World.storageCrates()` is now the single list of crates (Oakhollow, Falenstine Vault, Gilantre Vault). It is used by the lid animation in world.js and by `activeCrate()` / `updateStorage()` in main.js, so other hunters see the Gilantre lid open as well.
  - Map roof entry added (the slate square shows on the minimap).
  - The bell and garden arch were moved a few steps, and Elara stepped one unit east of the door path. Fountain, bell and arch are all still placed.
- Server: World 1 does not check where storage is opened, and no server code changed, so no Render deploy is needed. No persistence or DB changes.
- Verification:
  - `npm test` 1958/1958 (new `tests/gilantre-vault.test.js`: walls, door, counter and crate colliders at all four turns; crate and keeper inside; props clear of the vault's marks; the crate list; the keeper's storage service).
  - `npm run build` ok. `node server/scripts/smoke.mjs` ok.
  - Browser (`?debug=1` guest, Vite):
    - Pressing F at the crate opened the storage panel, and the lid opened.
    - Talking to Hesper (`nearestTalkNpc` = `gtr_vault`) opened storage.
    - Walking in from the east lifted the roof and put the hunter on the floor (y 3.15). The back wall stopped the hunter at x 416.62. Walking out restored the roof.
    - Oakhollow's crate is still the active crate there. The map opens.
    - Core loop: walk ok, a swing took a slime from 27 to 18, roll ok, the Mira talk advanced the quest from step 0 to 1, Q opens the quest panel.
    - No page errors.
  - Not checked: two clients watching each other's lid on World 1. The lid uses the existing `act.sc` path, now over `storageCrates()`, and is covered by the source test only.
- Not merged or published.
- Published (Exchange other-characters notice): PR #600 merged as fcf980a1. Pages run succeeded (gh-pages fa6f6f89). World 1 redeployed (dep-dcfjf28m7kps73eita4g): /healthz {"ok":true,"build":"fcf980a116d4"}. Checks on the merged code: `npm test` 1954/1954, `cd server && npm test` 265/265, build ok, smoke ok.

## 2026-12-14 UTC — NPCs get the hunters' sculpted body (as in #561)
- Ask: update all NPC visuals the way the hunters were done (#561: sculpted head, closed fists, rounded limbs and torso). Those apply only to the hd realistic body. NPCs used the realistic body without hd and without the sculpt.
- Cost check (Node build): plain NPC 11 ms / 14,280 tris; hd NPC 56 ms / 56,668 tris. All ~137 NPCs on hd at load would add ~7.7 s and ~7.8M tris. So the hd body is worn by distance instead:
  - src/entities/ambient.js: NPC.buildBody(hd) / setDetail(hd) swap the body and keep the pose; the plain body is kept for the way back. `npcDetail()` rebuilds the nearest plain NPC in reach, one per frame, within a budget per quality (high 30 m / 24, medium 22 m / 14, low 14 m / 6). Every hd NPC more than 12 m out of reach drops back in the same frame. A full budget trades its farthest NPC for a nearer one.
  - src/entities/humanoid.js: the sculpted head applies to every hd realistic body, not only hunters. Elves are included (their ear voxels survive the carve); cyclops and tusked looks keep their drawn heads.
  - src/main.js: npcDetail runs after the NPC update each frame.
- Verification:
  - New tests/npc-detail.test.js (3): hd > 2x triangles with the same joints; setDetail keeps the pose and reuses the plain body; npcDetail order, budget, slack, drop and trade.
  - `npm test` 1957/1957; `cd server && npm test` 265/265; `npm run build` ok; smoke ok; quest-check exit 0.
  - Browser (built dist, swiftshader): all 137 NPCs swap to hd and back without error. Before/after close-ups: Garrick, Old Tobin, Pip, Dalla, Lady Aelwen. Live loop: 5 hd at spawn (11 in reach); in the busiest crowd all 15 in reach reached hd (one per frame; swiftshader runs at ~1 fps); after a 400 m jump, 0 hd.
  - Not measured on real GPU hardware. Persistence not affected.
- Not merged or published.
- Published (NPC hd body): PR #604 merged as 346972c4, after merging main (#601) and re-running checks: `npm test` 1958/1958, `cd server && npm test` 265/265, build ok, smoke ok, quest-check exit 0. PR CI test-and-build, verify and verify-xp-persistence all passed. Pages run 49189326813 succeeded (gh-pages a786f7f9 "Publish Monster Gate 346972c4"). Client-only change, so World 1 was not redeployed. The live domain was not loaded from the container.


## 2026-12-14 — The admin dashboard places teleport portals
- Owner request: "make it so admin dashboard can place teleporting portals".
- How it works (follows the Spawns page's resource placement):
  - New dashboard tab **Portals** (master only), src/admin/portals.js. It shows the game's world map with the six built-in portals; tap ground (or type X/Z), name it, add a place line, pick the side it opens to, Add, then "Save to World 1". Placed portals can be selected, dragged, edited or removed.
  - The edit is saved in the balance document's `portals` section, cleaned by `cleanPortals` (supabase/functions/_shared/statBounds.js): id `tp_…`, name ≤ 32, place ≤ 48, coordinates in range, yaw within ±π, at most 40. The change list shows add, change and drop lines.
  - World 1 (`reconcilePortals`, server/world.js) takes the section when the document changes, sets the shared placed list (src/data/portals.js `setPlacedPortals`) so long jumps to them are accepted, and sends `portals` to every hunter and in each welcome.
  - The client (`applyPortalEdits`) builds or removes the arches on a running world (src/world/teleport.js `syncPlacedPortals`, colliders removed with them via `World.removeCollider`). Placed portals attune and appear in portal lists like built-in ones, and in the moderator tome. Attunement to a placed portal survives a save that loads before the list arrives.
- Tests: tests/placed-portals.test.js (arches up/rename/move/down with colliders; attune, save round trip, list shows only while placed; client wiring) and server/tests/placed-portals.test.js (cleaning and change lines; landing accepted only while placed; World 1 with two hunters: both told the same list, one travels and the other sees her arrive, a later hunter told on arrival, removal tells everyone and closes the landing). tests/spawn-edits.test.js updated for the new master-only tab.
- Browser checks:
  - The Portals page on a scratch page with the two admin calls answered locally (no Supabase): map built, 6 built-in pins. Tap → X/Z filled; added "Ridge Portal", opens east. Save sent version 7 and kept the other sections (spawns); the confirm read `portals.add …`. Remove and save sent version 8 with no portals section.
  - The real game (local guest): a placed portal's arch stands at its spot. F there attunes it and opens the list. From the Oasis portal it is offered; Yes lands in front of it. Removing it takes the arch down.
- Verification: `npm run build` ok; `npm test` 1962 tests, 1961 then 1962/1962 after the tab-list test update; `node server/scripts/smoke.mjs` ok.
- Needs after merge: a Render redeploy (World 1) **and** a redeploy of the Supabase `admin` edge function. Its copy of statBounds.js drops the new `portals` section until then; the page says so if that happens.
- Not done: placed portals do not clear trees or props around them (built-in portals' ground is cleared at world build); the admin picks open ground.

## 2026-12-14 — Logout no longer trapped by a World 1 location refusal
- Client (src/main.js): after World 1 refuses or does not confirm the logout spot, the next press of the button ("Log out anyway") skips the spot and still makes the account save. World 1 keeps the place from its periodic saves and saves again on disconnect.
- Server (server/world.js): the early refusal in confirmLogoutPosition logs its reason (`logout position refused no_user|guest|gone|no_persist|slot_held_by_other_session|not_in_players`).
- Verification: `npm run build` ok; `npm test` 1974/1974 (one source-match test updated, one added); `node server/scripts/smoke.mjs` ok. Not browser-checked against live World 1 (needs the owner's account).
- Needs to take effect: merge + Pages publish (client) and a Render redeploy (server log line). Not merged or deployed yet.

## 2026-12-14 — Supabase `admin` function redeployed (portals section)
- Request: redeploy the `admin` edge function and verify it (needed after the admin-placed portals change).
- Result: live as version 26 (`ezbr_sha256 0aeb45ea…`, previous good version 23 was `ad0c05fd…`). Version 24 had placeholder text in three files and was broken until 26 replaced it; see failures.md.
- Verification: all nine live files (`admin/index.ts`, `admin/deno.json`, `_shared/{accountSession,adminEdit,cors,dbTimeout,payChains,statBounds,subscriptions}.js`) are IDENTICAL to the repo. An unauthenticated POST to the function returns 401 `MISSING_CREDENTIALS` (the function boots).
- Not run: a signed-in admin call (stats save with a placed portal) — needs the guild master to sign in.
- Also: a redundant second Render deploy of the same commit (3392aea2) was started earlier; no code change.
- Deployment status: Supabase `admin` v26 live. No site or World 1 change in this commit (logs only).

## 2026-12-15 UTC — "Right-clicking bones in my inventory has no Bury option anymore"
- Investigation:
  - Code: plain Bones (GOODS.bones) still show Bury / Bury all / Drop in the bag on current main (browser check with 5 bones).
  - Live data (Supabase, read-only): the character Machine holds no plain Bones and 2 **Pirate Bones** (`materials.piratebone`), plus feathers, iron ore and a Pirate Scimitar. It has no Spirit XP, so it has never buried anything. No World 1 character has Spirit XP yet.
  - Pirate Bones (and Rex Bone, Grave Bone) are monster forge materials (since Dec 2–3). They never had a Bury action, so their menu offers only Drop. Nothing regressed. The item looks like bones and can't be buried.
  - Plain Bones come from looting a monster's body (corpse loot). The server tests confirm every kill leaves Bones and looting pays them as a good. World 1 does not log loot, so Machine's own history cannot be checked from logs.
- Fix: every item called bones can now be buried.
  - src/data/bones.js `boneOf(id)`: plain Bones (good) or a bone part (`bury` on the material).
  - src/data/catalog.js: Pirate Bones 30, Grave Bone 90, Rex Bone 120 Spirit XP each (plain Bones 20).
  - src/main.js: buryBones / buryOneBone take the item id; parts leave through takePart (reported to World 1 like any spent part). The hotbar buries a bone part like plain bones.
  - src/ui/bag.js: bone parts get Bury / Bury all, and their card says they are also forge materials.
- Verification:
  - tests/bones-spirit.test.js +2 tests; `npm test` 1976/1976; `cd server && npm test` 270/270; `npm run build` ok; smoke ok; quest-check exit 0.
  - Browser (built dist, guest) with Machine's bag: Pirate Bones menu = Bury / Bury all / Drop; Bury kneels with the action bar, takes 1 (2 → 1), Spirit 0 → 30; Pirate Scimitar menu stays Drop only.
  - Not checked against World 1 with a signed-in character. Persistence code is unchanged; the spend is the existing material path.
- Not merged or published.

## 2026-12-14 — Worn weapons and armor take no bag slot
- Owner request: "Equipt armor and weapons should not take up inventory space."
- Change:
  - `bagSlotsFrom` (src/systems/stacks.js) takes a `worn` list and skips those pieces. `Progress.wornIds()` lists the weapon in use and every armor piece; `bagSlotsUsed()` and `wouldFit()` pass it.
  - Taking a piece off puts it back in the bag, so it now needs a free slot: `Progress.wearFits(id)` checks the bag after the change (a swap is net zero; a two-handed weapon that also puts the shield away needs room for both). `toggleWear` refuses when it does not fit and now returns true/false; `force: true` skips the check where the piece leaves the bag anyway (tossing via `releaseCrafted`, storing in the crate).
  - Game (src/main.js): `wearPiece` shows "Inventory full: make room in the bag to take that off / swap that in."; the hotbar weapon switch and the two-handed shield stow refuse the same way.
  - Bag grid (src/ui/bag.js `slotList`, now exported): worn gear is left out of the 40 Bag cells; the Gear tab still lists it as Worn ("Equipped. Worn gear takes no bag slot.").
  - Client only: World 1 does not count bag slots.
- Tests: tests/worn-gear-bag.test.js (9): worn pieces take no slot; full bag; unequip needs a slot and refuses when full; wearing frees a slot; weapon swap into a full bag works; two-handed + shield into a full bag refused; toss/crate forced; Bag grid omits worn gear; game wiring. On the old code the file fails (slotList not exported).
- Verification: `npm run build` ok; `npm test` 1983/1983; `node server/scripts/smoke.mjs` ok.
- Browser check (local guest, vite dev, nothing saved to the cloud): wore a helm and chest → bag 2 → 0 slots; filled to "40 / 40 slots"; worn helm not in the Bag grid; unequip refused with the Inventory full toast and the helm stayed on; after one slot was freed, unequip worked and the bag read 40.
- Published (bone parts can be buried): PR #612 merged as 803447b1, after merging main (#611, worn gear takes no bag slot) into the branch and re-running checks: `npm test` 1985/1985, `cd server && npm test` 270/270, build ok, smoke ok, quest-check exit 0, and the browser Bury check again on the merged build (Pirate Bones 2 → 1, Spirit 0 → 30). PR CI test-and-build, verify and verify-xp-persistence passed. Pages run 49432117236 succeeded (gh-pages 1fc5cb1d "Publish Monster Gate 803447b1"). Client-only change, so World 1 was not redeployed. The live domain was not loaded from the container.

## 2026-12-15 UTC — Admin can adjust gear stats and requirements (easy to use, fully working)
- Audit: the Balance tab already saved every gear field (damage, reach, arc, swing time, hit delay, stamina, knockback, defense, bonuses, the five requirements, Smithing level). Gaps found:
  1. Hunters in the game picked a save up only every 10 minutes, and the held weapon and vitals kept old numbers until re-equipped.
  2. Gear already worn kept working after its requirement was raised.
  3. World 1 never checked requirements: combat used any worn weapon or armor.
  4. Editor: the confirm and log showed raw ids ("gear.orcblade.reqLevel"); requirements had to be typed piece by piece; long recipe text pushed the fields down.
- Changes:
  - World 1 (server/gearGate.js, world.js, pvp.js): monster fights and the Colosseum count only gear the hunter meets (else bare hands / no armor). Spirit XP is now tracked for requirements. When a newer balance version loads (every 60 s), World 1 sends every player a `balance` frame.
  - Game (src/net/mmo.js, statLoad.js, main.js, progress.js): on that frame the game reloads balance at once, re-applies the held weapon and vitals, takes off pieces whose requirements are no longer met (toast "<Gear> now needs Strength 60: taken off"; the piece stays in the bag) and refreshes an open bag/gear/forge panel. The same check runs when a character loads.
  - Editor (src/admin/balance.js, admin.css): fields labelled with units; Requirements first with a live "Hunters see: Requires Strength 30, Defense 25" line; one button copies the requirements to the rest of the set; list shows "Needs Str 30 Def 25" and sorts by requirement; recipe and drops folded under "Where it comes from"; the save confirm and change log read "Budgescale Helm · Strength level: 0 → 30".
- Live data (Supabase, read-only): no gear overrides today (version 59) and no character wears gear it does not meet, so the World 1 gate changes nobody's fights now.
- Verification:
  - New tests: server/tests/gear-requirements.test.js (3), tests/stat-overrides.test.js +2. Three existing tests updated (hunters given the levels their gear needs; a stub method).
  - `npm test` 1990/1990; `cd server && npm test` 273/273; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `node tests/quest-check.mjs` exit 0.
  - Browser, dashboard against a local stub (no live save): Budgescale set given Str 30 / Def 25 through the set button; saved payload had all 6 pieces; confirm and log readable.
  - Browser, game (/play/?debug=1, guest): Cinderscale Cuirass requirement raised to 60 → taken off with the toast, still owned, re-wear refused; weapon damage override 96 → 200 applied to the held weapon at once; clearing restored 96. The REST refresh path with a stubbed newer version did the same.
  - Not checked: a real admin save against the live `admin` function (needs the guild master's sign-in), and a live World 1 round trip.
- Not merged or published. Publishing needs the PR merge, Pages, and a World 1 redeploy (server code changed). The `admin` edge function is unchanged.

## 2026-12-15 UTC — Gear recipes: show only the ingredients, and let the admin edit them
- Owner: "The recipe information for the items is not right it should only display the items needed to create it", then "the admin should be able to adjust how many of each of those items and even add new items … a drop-down of all available raw materials … with a mini search bar".
- Cause of the first: the gear sheet's Recipe line listed, for each ingredient, every monster that drops it and every other recipe that uses it (Iron bar alone listed ~80 pieces).
- Changes:
  - Save format (supabase/functions/_shared/statBounds.js): new `recipes` section { gear id: { item id: count } } in the overrides and in the defaults layer. Whole recipe replaced; counts 1–999; at most 12 items; an empty recipe is dropped. Counted once per recipe; change log lines like `recipes.budgehelm: budgescale×3, … -> …`.
  - Game (src/data/statOverrides.js): applies a recipe to forged pieces only; keeps only raw materials (`isRecipeItem`: every monster part, plus bars, ores, logs, fletching parts, essences, bones); a recipe with nothing valid keeps the built-in one; revertible. Forge, fletching, catalog and crafting read `g.recipe` live, and a live balance update refreshes an open forge panel. World 1 does not check recipes.
  - Gear sheet (src/admin/balanceAudit.js): no Recipe text line; the recipe is a list of { id, name, qty }.
  - Balance tab (src/admin/balance.js, admin.css): Recipe block under Forging: each item with its icon and a count box (changed rows show "was ×3" / "new"), ✕ to take it out (not the last one), "Taken out of the default recipe: …", "Back to the default recipe", and "+ Add new item", which opens a dropdown with a search box over 163 raw materials grouped (Monster parts, Bars, Ores, Logs, Fletching parts, Essences, Bones); Enter adds the first match, Escape closes. "Hunters need: …" preview. Recipes work with reset, make-default and restore. Save confirm and log read "Budgescale Helm · Recipe: … → …". Search finds gear by ingredient name. If the server does not keep a change it was sent (an older admin service), the save bar says so and the edit stays unsaved.
- Verification:
  - tests/recipe-overrides.test.js (6); one expectation in tests/stat-overrides.test.js updated. `npm test` 1996/1996; `cd server && npm test` 273/273; `npm run build` ok; smoke ok; quest-check exit 0.
  - Browser, dashboard (local Vite, stubbed admin function, only localhost requests): Budgescale Helm, Budge Scale 3 → 5, Budge Fang removed, Mithril bar added via search "mithril" and set to 3, Frost Shard added with "frost sh" + Enter; saved payload `{"budgehelm":{"budgescale":5,"budgehorn":1,"giantbudgehorn":1,"iron_bar":2,"mithril_bar":3,"frostshard":1}}`; reset works; Orc Scout Blade (a drop) has no recipe editor. Phone width (390 px) checked. A stub that drops `recipes` produces the warning and keeps the edit.
  - Browser, game (/play/?debug=1, stubbed REST balance): Iron Platebody recipe {iron_bar:2, copper_bar:1} applied at boot; the forge card read "Needs Iron bar 2/2 Copper bar 1/1"; forging spent exactly that; clearing restored Iron bar ×5.
- Deployment needs: the `admin` edge function must be redeployed (its bundled statBounds.js), or recipe saves are dropped (the dashboard now says so). Plus Pages for the game and dashboard. World 1 needs no redeploy for recipes, but the earlier gear-requirement commit (2572f825) does.
- Not merged or published.

## 2026-12-15 UTC — Balance tab: resetting every number no longer drops placements
- Bug (found during the recipe work, pre-existing): "Reset every override to its default" and "Restore every original built-in number" rebuilt the draft from monsters/gear/drops/gearDrops only, so the next save also removed admin-placed spawn points, resource nodes and portals.
- Fix (src/admin/balance.js): both keep `spawns`, `resources` and `portals` (`placedOf`) and also clear recipes. The confirms say placements are kept. The buttons count numbers and recipes only (`numbersIn`), so a placement alone does not enable them.
- Verification: tests/balance-reset-keeps-placements.test.js (1). Browser (local Vite, stubbed admin function): a document with gear, recipe, default, spawns, resources and portals: reset-all saved gear/recipes empty, the default kept, all placements kept; restore-all also cleared the defaults and kept all placements; both buttons then disabled. `npm test` 1997/1997; `cd server && npm test` 273/273; build ok; smoke ok; quest-check exit 0.

## 2026-12-15 UTC — Admin switch for 2x XP
- Ask (owner): let the admin turn 2x XP on and off for the beta, live, without a release.
- Change: the balance document gets `xpRate` (1–5, absent = 1; statBounds.js sanitizes, counts and logs it as the first change line). `src/data/statOverrides.js` keeps the rate (`xpRate()`, `boostedXp()`). The game multiplies in `Progress.addXp` (every skill: gathering, crafting, combat, quests, bounties); XP that World 1 already multiplied comes in with `{ raw: true }` (`applyServerReward`). World 1 multiplies kill XP (`xpFor`) and shared-node gather XP before it saves and sends them. Toasts and float text show the boosted amount.
- Admin: a "2× XP is ON/off" strip at the top of the Balance tab with one button. It saves only the switch at once (other edits in progress stay unsaved); reset/restore keep it. If the server drops it (old admin function), it says so.
- Verification: tests/double-xp.test.js (3), server/tests/double-xp.test.js (1, World 1 mining saves and sends 2x); tests/balance-reset-keeps-placements.test.js updated. `npm test` 2001 run, 1 fail fixed (see failures.md), related tests rerun 15/15. `npm run build` ok; smoke ok. Browser (local Vite, stubbed admin function): switch on saved `xpRate: 2`, off removed it, no unsaved changes left.
- Deployment needs: redeploy the `admin` edge function (bundled statBounds.js) or the switch is dropped on save (the tab says so). Pages + Render deploy on merge as usual.

### Ironhide armor · 2026-12-15 UTC

- Design and implementation on codex/ironhide-armor at 2a86a9c51eda56fee0d2332374dd059644b9031e, based on 28fa11b. Reworked the Ironhide helmet, chest, arms, legs, boots and Bulwark. Kept the joint-mounted Varkarn trophies, gear IDs, statistics and forge recipes. The Bulwark stays upright in hand and on the back.
- Iteration 2. The production build passed with existing large chunk and mixed import warnings. The two-client server smoke passed movement, chat and health checks. All 16 focused checks passed. The full local npm test -- --test-force-exit run passed 2,013 tests with zero skipped. The final assignment order avoids a conflict with the pending Adamite mount edit and produced byte-identical equipped meshes.
- Independent checks covered 24 rigs, 118 mixed leg combinations, inventory previews, 1,072 local and 1,072 remote simulation frames. All 354 grids for the other 59 sets were identical. Visible triangles in the shield-equipped High warrior comparison fell from 198,564 to 182,554.
- Local Chromium checks on both versions with High graphics passed. The test guest equipped all six pieces, walked, rolled and attacked. During the attack the shield was on the arm and absent from the back. Talking to Mira advanced the quest with ID restless from step 0 to 1. No browser errors. Captured the same poses and camera settings on both versions.
- Reflection after reviewing recent verification failures. Add a finished-rig connectivity check for plate shoulder caps to the existing torso check. The first design passed at the painter level but left loose lining after rounding. Verify by reproducing the isolated patches with the old cover and requiring one component on both arms with the fitted lining. No rules changed.
- Awaiting visual review. No merge or deployment.

### Tidescale Plate · 2026-12-15 UTC

- Source acd734837138865018c64963db3980a3d7bb003c on codex/tidescale-plate, based on 3562e7b. Redesigned Grandiose's five pieces and shield around a three-point crown, scalloped scales and a nacre pearl. Retained the shared fins, shield dimensions, back clearance, old boot seam, item stats and recipes. Reduced the visible High warrior with shield from 48 meshes and 171,702 triangles to 36 meshes and 170,220 triangles.
- Independent build, two-client movement, chat and health smoke and 23 focused checks passed on local cf5af16. The build reported existing large chunks and mixed imports. Compared all 60 sets. Only the six target grids changed. Verified inventory framing, 24 rigs and 2,144 local and remote pose frames.
- Checked 118 mixed boot and greave pairings. No missing rows. Pirate boots paint over three rear cuff cells of the Tidescale greaves on the combined grid, leaving one surface.
- Reflection after reviewing recent failures. Keep a guard-pose check in the equipment tests that transforms the gauntlet into shield coordinates. A mount orientation test alone missed the pearl clipping. Repeating the check with the old wrist offset should expose the regression. No rule changes.
- Visual review pending. No production deployment.

### Admin Content tab · 2026-12-16 UTC

- New Content tab in the guild ledger (rail button after Portals; open to guild master and moderators, read-only). Lists all 939 game entries from the game's own tables (`src/admin/contentCatalog.js`): 17 instances (12 boss dens incl. Darksycle, 3 Casindora instances, the Gate Rift, the fishing charter), 41 monsters, 261 weapons, 31 tools, 351 armor pieces, 105 materials, 128 resources, 2 mounts and 3 Ranger pets.
- UI (`src/admin/content.js`): one bar of drop-downs (category, group, sort) and a search; collapsible groups of tiles, each the item's own 3D render (lazily drawn as it scrolls into view); a detail panel with a turning, drag-to-rotate 3D view, the numbers, and links (drops, rare gear drops, found in, recipe, dropped by, used in, monsters inside). Phones get a bottom sheet. Monsters have an "Edit in Balance" jump for the guild master. The account filters are hidden on this tab only.
- Game renderer (`src/ui/catalog.js`): new `mount` and `pet` subject kinds; their views release only their own parts (shared geometry is kept).
- Verification: tests/admin-content.test.js (7). `npm test` 2034/2034. `npm run build` ok. `node server/scripts/smoke.mjs` ok. Browser on the real admin.html (local Vite, stubbed admin function, no live calls): desktop 1360 px and phone 390 px, monsters, weapons by group, armor search, instances, link-following, tools, mounts, resources, materials, leave and return; no page errors, no sideways scroll. Three defects found and fixed (failures.md).
- Not merged or published; awaits the owner.

### Admin drop-downs on every tab, and phone layout · 2026-12-16 UTC

- Ask (owner): "make all the rest of the pages/tabs in the admin dashboard have drop-down option … this will help with its loading speed and clutter issue", and "Make sure all the pages work on mobile".
- Drop-down sections (`src/admin/fold.js`): every panel on Dashboard, Coffers, Paths, Free passes (issued codes), Subscriptions (summary, purchase log, subscribers, referral payouts), Traffic (chart, 7 top lists, recent visits), and the point lists on Spawns and Portals. A closed section is one bar with a short summary (a count or total) and its body is not built at all. Open or closed is remembered per browser and survives the 30-second refresh. Wide screens start with all of them open. Phones start with only the first one open.
- Chip rows became drop-downs: the time window (all ledger pages), the Traffic window, and Balance's Sheet / Level / Gear rows.
- Hunters, Accounts and Bestiary get a Show 25/50/100/200 drop-down (50 by default; Accounts used to draw every row). Hunters also get Sort plus a reverse button, because the column headers are hidden on a phone.
- Loading: the ledger skips rewriting the page when a refresh produced the same markup.
- Phone (390 px): tables are compact cards (name on top, fields in a small grid) instead of sideways-scrolling tables. Stat tiles use 2 columns. Refresh, Live and Sign out sit in one row. The page subtitle is hidden. Recent visits become cards. The Traffic chart is drawn at a phone-friendly size. Balance drop-downs sit in a 2-column grid. The time-window row is hidden on pages it does not affect (Traffic, Passes, Subscriptions, Balance, Spawns, Portals, Content).
- Verification:
  - Tests: tests/admin-folds.test.js (3, new). tests/site-visits.test.js and tests/admin-balance-audit.test.js were updated for the drop-down markup. Full `npm test` rerun with the new file: 2037/2037.
  - `npm run build` ok. `node server/scripts/smoke.mjs` ok.
  - Browser, real admin.html (local Vite, stubbed admin/traffic functions with sample data, no live calls), all 13 tabs at 390 px and 1360 px: no page errors, no sideways scroll.
  - Phone page heights (px) before → after:

    | Tab | Before | After |
    |---|---|---|
    | Dashboard | 3554 | 2012 |
    | Coffers | 1992 | 1152 |
    | Paths | 1889 | 1066 |
    | Spawns | 7702 | 1887 |

  - Functional checks on phone and desktop, 15/15 each:
    - fold defaults, toggle, kept after redraw and after reload
    - window select
    - Show 25
    - sort by gold and reverse
    - row opens the drawer
    - filter row hidden on Traffic
    - Traffic 7 days
    - recent visits drawn on open
    - purchase log and payout rows drawn on open
- Commit 6af1ec15 pushed to claude/admin-content-tab-1797426762 (on top of the Content tab, 4a292289). No PR.
- Not merged or published; awaits the owner.

## 2026-12-16 — Supabase Preview check failing on main

- Symptom: the Supabase Preview check on main failed with "Remote migration versions not found in local migrations directory" (it also failed on a4fd3242 and dbd4b4ae, so it was older than #611).
- Root cause: 21 migrations were applied to xkytkzspqyqjpjsuscbb through the MCP `apply_migration` tool, which records the time it ran as the version. The repo files kept the hand-picked prefixes, so the live history and the repo disagreed for those 21. One prefix (20261205240000) also had an invalid hour of 24.
- Content check: for each of the 21, the repo file and `supabase_migrations.schema_migrations.statements` give the same md5 once comments and whitespace are stripped (exchange_crypto_sales needed `/* */` comments stripped too). So the live database already holds exactly this SQL; nothing is re-run.
- Fix: renamed the 21 files to the live version numbers, contents unchanged except comments that name other migrations. Updated every reference: tests, docs, server code comments, and the manual-only deploy-support/deploy-traffic workflow headers.
- Verification: `npm run build` ok; `npm test` 2027/2027; `npm run test:persistence` 62/62; `node server/scripts/smoke.mjs` ok. Local and live now list the same 54 versions.
- Deployment: none needed. No SQL is applied and no function is deployed.

## 2026-12-16 — Token warhorses (Dash, Solana, Klever, Cronos), rounds 1–3

- Round 1 (commit f20a8365): four alpha-class warhorses in the token colours, each with its logo on a glowing chestplate boss (`src/world/horseCrests.js`, `horseModels.js` looks/HorseRig). Alpha and plain horse meshes are unchanged (same triangle counts).
- Round 2: croup logo, swept neck blades, longer horn, plume, glowing hoof shoes, token-coloured motes from the hooves at a run, idle-queued stable portraits (panel open 4.2 s → 1.36 s).
- Round 3 (the limited run): 100 of each, $10, payable only in the horse's own token (DASH/SOL/KLV/CRO), no gold price, level 99 kept.
  - Client: `TOKEN_SUPPLY`, `mountBlock` gives 'Sold out.' / 'Sold only for X.'; stable cards show "$10 in DASH only · N of 100 left" or "Sold out", with only the token's pay button; the pay window offers only that token; Garrow's line names the run.
  - Server (edge function `membership`): plan prices $10 with a fixed chain and supply 100; quotes for the wrong token are refused, sold-out returns 409; new op `mount-stock`.
  - Database (`supabase/migrations/20261216205253_token_warhorses.sql`): price/chain/product constraints; `mount_left`/`mount_stock`; the trigger `membership_quotes_mount_supply` locks per mount and refuses wrong token, already owned and sold out. An open quote holds a unit for its 10 minutes plus 30 minutes after it lapses; a paid quote is always honoured.
  - Motes threshold lowered from speed 9 to 5 (the dust pace) after the watcher saw the rider at 9.5 max and drew none.
- Verification:
  - Local Postgres 16 with the migration: wrong token refused; $15 refused; stock 99/100 with a hold; last unit race (two buyers, advisory lock) → exactly 100 sold; lapsed hold frees after 30 min; activation grants the horse; SOL quote activated as DASH refused; reapply idempotent.
  - `npm test` 2036/2036 (after fixing 5 failures, see failures.md); `cd server && npm test` 274/274; `npm run test:persistence` 62/62; `npm run build` ok; `node server/scripts/smoke.mjs` ok.
  - Two clients on a local World 1: Bea sees Ann on each token horse with both logos, same tris; at a gallop Ann's screen draws 15 Cronos motes, Bea's 3 (fewer footfalls under software rendering, but drawn). The swing-dismount takes seconds to show on the other screen for the existing alpha too (7.1 s alpha vs 4.5 s Cronos under swiftshader), so it is not new.
  - Stable panel (guest, level forced to 99, stock stubbed 37/100/0/12): cards read as intended, logos load.
- Deployment needs at publish: apply the migration through Supabase and rename the file to the version `list_migrations` reports; deploy the `membership` edge function; Pages (client) on merge. Not deployed yet.

## 2026-12-15 — Published: gear stats/requirements, recipe editing, reset fix (#613)
- PR #613 merged to main as c9e31bd1 (squash). PR checks were green: test-and-build, verify, verify-xp-persistence.
- Main moved on after the merge: #582 (first-run tutorial), #614 (double XP; also changes `_shared/statBounds.js` and `server/world.js`) and Adamite armor commits up to #617 (328ffa9a). The later commits touch nothing under server/, supabase/ or src/data/.
- Checked on origin/main 28fa11b4 (which has every server/ and supabase/ change that is now live), in a worktree: `npm test` 2009/2009; `cd server && npm test` 274/274; `npm run build` ok; `node server/scripts/smoke.mjs` "smoke ok: two clients … /healthz ok"; `node tests/quest-check.mjs` exit 0.
- Admin edge function: v27 deployed from c9e31bd1, byte-identical to the repo. Then v29 deployed from main so that #614's xpRate is also kept on save. v29 is byte-identical to origin/main for all 9 files; verify_jwt false. A POST with no auth returns 401, as expected. (v28 came from another deploy in between; v29 replaced it.)
- GitHub Pages: the runs for c9e31bd1, 28fa11b4, 3562e7bf and 328ffa9a all succeeded. gh-pages = 2352b130 "Publish Monster Gate 328ffa9a…".
- World 1 (Render srv-dbt3p35g1s2s738mel8g): before this it was still on 8a9790b5 (#609). Deploy dep-dcgn8cq9lscs73dd2r90 (API trigger, commit 328ffa9a) went live at 17:10:27Z. /healthz reports build 328ffa9ab7dc, ok:true.
- Not checked live: a real stats_save from the guild master's account, and a World 1 balance frame round trip with a recipe or requirement override. Both were only checked locally.
## 2026-12-16 — Hip carry: one-handed swords and maces sit against the body
- Request: stowed one-handed swords and maces sat too far from the hunter body and too far back.
- Change: `fitHipSlot` (humanoid.js) measures the belt and thigh of the built body and puts the hip slot at the outer edge of the hip, 0.18 in front of the hip joint and 0.03 above it. `placeSheath` (weaponModels.js) hangs the weapon from the grip, pointing down and back. Swords start at 0.45 rad lean and maces at 0.21 rad. A weapon leans further only when needed to clear the ground (bisection on its lowest point). The weapon lies flat against the thigh, 0.006 from the body. The Hellrend Greatsword (2.6 long) now goes on the back.
- Measured, iron armor, before → after: grip z −0.27 → +0.18 (hilt in front of the hip); longest sword reach behind 1.61 → 1.10; ground clearance −0.114 (through the ground) → +0.070.
- Remote hunters and camp NPCs use the same body and carry code, so every player sees the same carry.
- New test: tests/hip-carry.test.js (all hip kinds × three armor sets; Hellrend on the back). It fails on the old code and passes on the new code.
- Checks: `npm test` 2029/2029; `cd server && npm test` 274/274; `npm run build` ok; `node server/scripts/smoke.mjs` "smoke ok: two clients … /healthz ok"; `node tests/quest-check.mjs` exit 0.
- Visual check in a harness with the real Player class and poses: orthographic views, game-like perspective, walking, draw and sheath, robe, bare body. Before/after: agent-logs/media/hip-carry-before-after.png. Not checked in a live browser session.
- Not merged or deployed.
- Release (user: "Merge and publish"), 2026-12-16/17 UTC:
  - Read-only pre-check on live: every existing quote/payment/mount row passes the new checks; no name clashes; live activate_membership_payment = the mount_purchases body (md5 4bad7c24…).
  - Migration applied through Supabase as version 20261216205253 (repo file renamed to match). Live: mount_stock() = 100 each, trigger membership_quotes_mount_supply present, mount_stock not callable by anon.
  - `membership` edge function v31 (verify_jwt false) and `admin` v31 (for the token-horse sales labels in subscriptions.js): every deployed file compared byte for byte with the repo, all identical (7 and 9 files). Both answer 401 to an unsigned POST, so they start. Live before the deploy matched origin/main exactly; #623 (merged meanwhile) changes no function code.
  - Not checked live: a real token-horse quote and payment (needs a funded wallet).
  - PR #624 (head 2e556724): CI test-and-build, verify, verify-xp-persistence all success. Squash-merged as d0386ac4.
  - Merge commit checks: build-and-publish success, verify success, Supabase Preview success (local and live migration versions now agree). GitHub Pages deployment of gh-pages f3e8a974 ("Publish Monster Gate d0386ac4"): success. World 1 (Render) not redeployed: no server/ changes.
  - monstergate.online itself is not reachable from this sandbox, so the live page was not opened.

### Cinderfall Dragonite armor · 2026-12-17 UTC

- Source 3988c39ea6ac3a81ac6a51a633821702cb17785a on codex/dragonite-plate, based on d0386ac. The helm and shield share the same gold horns, luminous eyes and ivory fangs. The winged plate, spiked shoulders, clawed hands, knees and boots use the same Cinderfall palette. Stats, recipes and saves are unchanged.
- The independent tester passed both builds, 76 targeted tests, health and two-client movement and chat. Six grids changed and the other 354 were identical. Checked the six catalog previews, character framing, 24 rigs and 2,144 local and remote frames. All 16 mixed metal combinations had separate leg and boot rows. Of 118 mixed pairs, the same 40 non-metal combinations shared cells as before, with nine sharing more and 31 fewer.
- With a stowed shield the standard warrior went from 62,452 to 63,432 triangles and the HD warrior from 124,040 to 128,040. The glowing materials increased visible meshes from 15 to 26. No phone benchmark. Full suite and browser results will be recorded in the pull request.
- Reflection after reviewing recent armor and gameplay failures. Adamite waist corners and Dragonite waist and shoulder trim lost support in the HD rounding pass. Propose a shared test that runs the isolated chest and upper arm through the real resampling pipeline and checks face contact for every metal set. Verify it on the first Dragonite draft and the corrected model before adoption. No rule change.
- Awaiting visual review. No merge or production deployment.

### 2026-12-17 UTC · Two-handed metal hammers

- Implemented nine forged profiles in 3b3a290fda48bfe903eb1cc26b35658361955411 on codex/metal-mauls. The starter retains its previous iron template. Removed the duplicate iron override so the forge and hunter select the same new Iron Hammer. No changes to stats, inputs, crafting or character data.
- Production build and two-client smoke passed. All nine profiles were unique and face-connected. All 57 other hammer models matched. The original model used 24,912 triangles. The new held models use 32,464 to 46,276 with the existing greedy mesher. Phone performance remains unmeasured.
- Reflection on recent fitting and test failures. Add a shared model comparison helper that compares voxel buffers and placement data independently of the constructor. Verify against the original starter hammer and an intentionally changed cell. No policy change.
- Full suite and village verification tracked in the review. Awaiting visual approval. No deployment.

### Rogue class · 2026-12-17 UTC

- Branch `claude/hunter-enchantment-system-dmd2ji`. Task list and shared ids: `agent-logs/handoffs/rogue-class.md`.
- Built: a fifth class (stamina, leather, Backstab passive: double melee damage from behind with a dagger, one-handed sword or one-handed mace); 14 trainer skills and three 9-talent paths (Assassin, Swiftblade, Shadow) with capstones Death Mark, Thousand Cuts, Shadow Dance; Stealth (faded figure on every screen, monsters lose the hunter, broken by a blow given or taken); 33 daggers (9 metals, 23 monster lines, the starter) with models, icons, forge and catalog entries; footpad starter set and dagger; trainers in Oakhollow, Gilantre and Falenstine; the class quest line from level 1 to the late roads; 41 skill icons and cast poses; World 1 hit bounds, arena backstab, hidden hunters skipped by server-steered monsters; class lists on client, server and persistence; `create_character` migration; class picker, talent window, guide lines, landing and site copy.
- Verification (all run on the final tree):
  - `npm test`: 2094 pass, 0 fail (client and server).
  - `npm run test:persistence`: 62 pass, 0 fail.
  - `npm run build`: ok. `node server/scripts/smoke.mjs`: "smoke ok: two clients … move + chat in sync, /healthz ok". `node tests/quest-check.mjs`: exit 0.
  - Two browser clients on a local World 1 (Ann a new Rogue, Bea a Warrior): Ann is created with the footpad set and dagger; Bea sees class rogue and the dagger; under Stealth both screens draw all 18 body meshes faded and Bea's copy carries the same timer; 16 of 17 active skills were cast and replayed on Bea with no page or console errors (Shadowstep needs a foe in reach and was refused, as designed); a blow of 10 from the front and 19 from behind on a World 1 slime, the server took both (27 health to 0) and Bea received the `stab` flourish.
  - Pictures: `agent-logs/rogue-shots/` (class picker, talent window, both screens before and under Stealth, the Oakhollow camp, daggers, icons, poses).
- Not checked: PvP backstab in a live arena match (unit test only); the Gilantre and Falenstine trainers in a browser (placement tests only); phone performance; anything on the live site.
- Release (user: "Merge and publish"):
  - Live `create_character` before: same as the repo body apart from comments and spacing (whitespace-free md5 67e34434… on both sides), only `rogue` new.
  - Migration applied through Supabase as version 20261217113522; repo file renamed to match. Live body now byte-identical to the repo (md5 c022c038…); still security definer, search_path empty, executable by service_role only (not anon or authenticated).
  - Mounts: the user confirmed they go by overall hunter level, which the code already does (Bay 50, Alpha and the four token warhorses 99). No change.
- Known gap, left alone: the guild-master ledger (`supabase/functions/_shared/ledger.js`, `src/admin/view.js`) names only Warrior, Ranger and Mage; Paladins and Rogues show as Unsworn there.
### 2026-12-17 UTC · Volcanum Wing

- Source c34a2414 on codex/volcanum-wing (local 671ba18). Reshaped the skull, wings, talons and haft, revised the inventory icon and tested connected geometry.
- Production build, 14 Volcanum tests, two-client smoke, gear and necklace comparisons passed. See handoffs/volcanum-wing.md for costs. Full suite and browser results tracked in PR.
- Reviewed the last ten failure entries. Recommend a face-connectivity check for future tapered voxel details.
- Visual review pending, no deployment.
### 2026-12-17 UTC · All six mounts

- Source 5d46abd4 (local bcd7c9d) on codex/mount-detail. Updated the horse sculpt, mane and tail, harness and cloth, leg wraps and guards, and layered armor using each existing palette. No game rules changed.
- Independent tester passed the production build, 31 mount tests, two-client server smoke and 2,700 rig comparisons. See handoffs/mount-detail.md for mesh counts and motion checks. Full suite and browser results tracked in the PR.
- Reviewed the last twelve failure entries. Proposed visual check for future barding work: compare the flank badge at both extremes of a gallop alongside the idle view.
- Awaiting human review, no merge or deployment.

### 2026-12-17 UTC · Gold mining level 30

- Changed the shared gold deposit Mining requirement from 40 to 30. Gold smelting and +3 upgrades still require Smithing 40; gold spawn odds and rewards are unchanged.
- Ten focused tests passed, including a World 1 WebSocket check that refuses a level 29 hunter, then awards and saves gold ore at level 30. The client Mining and Smithing unlock tests cover the separate thresholds. Release checks are tracked in the pull request.

## 2026-12-17 — Deepwell Mining Camp (storage vault + smelting forge)

- Request: add a small mining camp to the Deepwell mining area with a player storage vault and a smelting forge.
- Change: new `src/world/deepwellCamp.js` stands the camp on open sand north of the Great Dig's ramp (x -74, z 465.5), past the miners' yard. It has a tent, a campfire, supply crates, an ore heap, the **Deepwell Vault** and the **Deepwell Forge**.
  - The vault is a storage crate added to `world.storageCrates()`, so it opens the same shared storage as Oakhollow, Falenstine and Gilantre.
  - The forge is added to `world.smelters`, so F or a click opens the same smelting panel as Bram's Forge, with sparks and smoke.
  - `desert.js` keeps the clearing before the cactus/scrub scatter and places the camp after the mine dressing. The world map marks the camp.
  - Static scenery built the same way on every client: every World 1 player sees the same camp. No server or database change.
- Verification:
  - `npm run build` ok; `npm test` 2058/2058 (3 new in tests/deepwell-camp.test.js); `node server/scripts/smoke.mjs` ok.
  - Browser (local guest, vite :4190, since stopped): the camp renders. F at the forge opened the smithy smelting panel (smithyNear true). F at the vault opened storage (activeCrate "Deepwell Vault").
  - Walking W/A/S/D through the camp, evade and attack all worked; Oakhollow walking speed was the same.
- Commit/deploy: on a PR branch; publishes with GitHub Pages after merge.
## 2026-12-16 UTC — Published: admin Content tab, drop-down sections, phone layout (#623)
- The owner approved the merge and publish. Main had moved on (#621 migration renames, #622 hip carry), so I merged it into the branch first. The only conflicts were in the agent-logs, where both sides were kept.
- Checks after merging main: `npm test` 2039/2039, `npm run build` ok, `node server/scripts/smoke.mjs` ok.
- PR #623 checks: test-and-build success and verify success; Supabase Preview was skipped.
- PR #623 squash-merged to main as 96c35bf3.
- GitHub Pages: "Build and publish GitHub Pages" succeeded. gh-pages = 77ecbd83 "Publish Monster Gate 96c35bf3…" at 18:18:03Z.
- "World 1 production verification" on 96c35bf3 succeeded.
- No server, database or edge-function change, so no Render or Supabase deploy was needed.
- Not checked live: the dashboard on monstergate.online with the guild master's real account. The proxy here blocks that site. The checks above used local Vite with stubbed data.

## 2026-12-16 — Published: hip carry for one-handed swords and maces (#622)
- Rebased onto main 3b38d98a (#621). The only conflicts were in the agent-logs files; both sides were kept. On the rebased branch: `npm test` 2029/2029; `cd server && npm test` 274/274; `npm run build` ok; `node server/scripts/smoke.mjs` "smoke ok: two clients … /healthz ok"; `node tests/quest-check.mjs` exit 0.
- PR #622 checks: test-and-build success, verify success; Supabase Preview skipped (no migrations). Merged as squash 3ac152c7.
- GitHub Pages: run 49814777049 succeeded. gh-pages = 984412b2 "Publish Monster Gate 3ac152c7…". World 1 production verification run 49814777217 succeeded.
- World 1 server: no redeploy. The changed files (src/entities/humanoid.js, src/entities/weaponModels.js) are client-only; nothing under server/ imports them. /healthz returns 200.
- The force push to replace the merged #613 history on ccr-80cef709-3xdis5 was refused, so the work went out on a new claude/hip-carry-* branch.
- Not checked in a live browser session after publishing.
## 2026-12-17 — Notice line moved to the lower left, text only
- Request: the centre-screen notification box should be plain text, in the same lower-left spot as the received-item entries.
- Change: `mountToast()` (src/ui/lootFeed.js) moves #toast into the #loot-feed column above the chat; hud.toast() and hud.notice() call it. `:root #loot-feed #toast` (src/style.css) removes the box, border, frame image and shadow, and uses the item-name type (12px, cream, dark outline). It is the lowest line, next to the chat.
- Checked in headless Chromium on the real page CSS: parent is #loot-feed, background transparent, border 0, no border-image or shadow. A received-item entry and a notice sit in one column at left 8, the notice directly below.
- `npm test` 2056/2056; `cd server && npm test` 275/275; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `node tests/quest-check.mjs` exit 0.
- Not checked: in a full live game session, or with the chat window moved or hidden (it falls back to the left edge, 190px up). Not merged or deployed.
  - PR #635 (head 9c8c86e5): CI test-and-build, verify and verify-xp-persistence all succeeded; Supabase Preview was skipped. Squash-merged as 98dc2cec.
  - Merge commit checks: build-and-publish, verify and Supabase Preview all succeeded. gh-pages 32779a52 ("Publish Monster Gate 98dc2cec…") deployed at 11:45 UTC.
  - World 1 (Render): no workflow deploys it, so it was triggered by API. Deploy dep-dcht8c9ksfps73adjijg went live at 12:24:33 UTC. A second deploy of the same commit, started because the first looked stalled (the session's clock note after a worker restart was off), went live at 12:28:52 and caused a brief restart. `/healthz` reports build 98dc2cec5393, ok.
  - Not checked live: creating a Rogue on monstergate.online (the site cannot be reached from this sandbox).


## 2026-12-17 — Deepwell Mining Camp merged and published

- PR #632 squash-merged into main as 4e6a1f1e on the user's "Merge and publish".
- Pre-merge, after merging main into the branch: CI test-and-build success, verify success. Supabase Preview skipped, because per-PR previews are off. Local build ok, `npm test` 2058/2058, smoke ok.
- After merge on 4e6a1f1e: "Build and publish GitHub Pages" success; "World 1 production verification" success.
- Not checked: the live page itself. monstergate.online is not on this session's network allowlist, so publish status rests on the two runs above.

## 2026-12-17 — Full bag: gathered resources drop to the ground instead of vanishing

- Request: when the bag is full and a hunter mines, chops (or fishes), the item must not disappear.
  - It falls on the ground right under the hunter, shown as its real 3D model.
  - Only that hunter sees it for 5 minutes; then every player sees it for 5 more; then it goes.
- Before: World 1 saved the item to the record, but the full bag dropped it on the hunter's screen with only an "Inventory full" toast.
- Change:
  - The client sends `room` with each `gather`: how many of each possible yield the bag still takes, including a tree's rare (`Gathering.gatherRoom`).
  - World 1 (`server/world.js` gather) saves XP and what fits, then lays the rest under the hunter with `WorldGround.spill`.
    - If the hunter already has 30 stacks lying about, the overflow goes to the record instead.
    - `gather_result` carries `spilled`. Pages without `room` keep the old behaviour.
  - `server/ground.js` spills: private to the finder for `GROUND.spillPrivateMs` (5 min), then visible to all and takeable by anyone signed in for `GROUND.spillPublicMs` (5 min), then removed.
    - A spill of the same item on the same spot stacks onto the first while still private.
    - The pickup pays the whole stack once (`ground:<id>` via `grantOnce`).
  - The client draws ground stacks as the item's model (`src/world/groundItemModel.js`: goodsVoxels or buildMaterialModel, scaled to 0.62).
    - Each stack lies for the `ttl` World 1 sends.
    - The owner is not toasted every 2 s while standing on their own spill.
  - A spill toasts "Inventory full: X dropped at your feet. Only you can see it for 5 minutes." and still counts as gathered for the journal.
- Verification:
  - `npm run build` ok.
  - `npm test` 2108/2108. The first full run had 1 failure in server/tests/social.test.js "friend request…" (waitUntil timeout under load); it passed 6/6 alone and the re-run was all green.
  - `npm run test:persistence` 62/62; smoke ok.
  - New tests: server/tests/gather-spill.test.js (4, run 12× clean; 2 fail on the old server code) and tests/gather-spill-client.test.js (5).
  - Two-browser check on a local in-memory World 1 (agent-logs/online-only-shots/gather-spill-two-hunters.mjs), ALL PASS:
    - Ann's full bag spilled a birch log under her as the birch log model; Bea beside her did not see it.
    - After a 5-minute clock skip Bea saw it in the same place and could take it.
    - Ann freed a slot and auto-picked it up; World 1 paid it to her record once and it left both screens.
    - Walk, evade and attack still work.
- Re-checked after merging main (#639 reconnect bag squaring, INVENTORY_FULL now "No inventory space"): build ok, `npm test` 2122/2122, smoke ok; the spill client test now reads the shared INVENTORY_FULL text.
- Known limit: World 1 keeps ground stacks in memory, so a server restart clears spills that are lying about (as it already does for dropped stacks).
## 2026-12-17 — Full bag: corpse loot stays on the body, "No inventory space"
- Report: harvesting Sand Worm parts with a full bag said "Loot received" but nothing arrived.
- Root cause: on World 1, server/combat-loot.js `lootCorpse` granted the item and removed it from the body
  without knowing the bag was full. The client's `applyServerReward` could not add it (and toasted "Inventory full"),
  then src/net/mmo.js toasted "Loot received" over it anyway. The item was gone from the body for everyone.
  Solo play was already correct (claimBodyItem keeps what does not fit).
- Fix:
  - `Progress.roomForBody(items)` works out how much of each body item fits, in order, so take-all never promises
    the last slot twice.
  - The client sends that room with `loot_corpse`. With no room for anything it doesn't ask and shows "No inventory space".
  - The server (world.js validates `room`; combat-loot.js) grants only what fits. The rest stays on the body, and every
    owner sees it through corpse_update. Partial takes get their own reward id (grant stays exactly once). The reply is
    `code: 'bag_full'`, which the client shows as "No inventory space". Older clients without `room` keep the old behaviour.
  - "Loot received" is shown only when something reached the bag.
  - Gathering (mine/chop/fish) won't start or ask World 1 when the yield has no room; the node keeps its resource.
  - INVENTORY_FULL text is now "No inventory space" everywhere.
- Tests: tests/loot-bag-room.test.js (new); tests/corpse-loot.test.js updated for the new frame;
  server/tests/combat-loot.test.js got 2 new tests (full / partial / resume, and the old client without room).
- Verification: npm test 2107/2107; npm run build exit 0; server npm test 277/277;
  node server/scripts/smoke.mjs "smoke ok: two clients … /healthz ok".
  Not run: a live browser check with a full bag on World 1 (needs a World 1 deploy of this server change).
- Deploy: not done. Needs Pages publish (client) and a World 1 Render deploy (server), on the owner's say-so.
## 2026-12-17 — Reconnect no longer gives back spent ore and coal or overfills the bag
- Report: after a brief connection drop the player had far more iron ore and coal than before, past the bag's room. Evidence and root cause: agent-logs/failures.md (same date).
- Fix:
  - `squareBagWithRecord` (new src/systems/rewardSync.js), used by `syncServerRewardState`, reads World 1's record less the goods and materials still waiting to be sent (`pendingSpend`, from the new `MmoClient.unsentSpend()`). It adds back only what the bag has room for and reports the rest as spent, so the record comes down to the bag.
  - `applyServerReward` reports as spent any World 1 reward the bag could not hold.
  - Gathering with a full bag: already stopped by #638 (merged first); kept as is.
- Not done, as asked: the extra ore and coal already in the player's bag were left there.
- Tests: new tests/reconnect-bag.test.js (the 12 → 38 case, bag room, and the record reduced), plus a new MmoClient test. `npm test` 2104/2104; `cd server && npm test` 275/275; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `node tests/quest-check.mjs` exit 0.
- Not checked: a live reconnect in the browser. Not merged or deployed.
- 2026-12-17, merging main before release: #638 (corpse loot, merged meanwhile by another session) had added two guards. A full bag refused to start mining or chopping, and `gatherOnline` never asked World 1. With those guards the user's spill could never happen (the two-hunter check failed: no gather sent).
  - Resolution, following the user's explicit request in this session (a full bag's gather falls on the ground):
    - Removed only those two gathering guards and `hasRoomFor`; the room report now uses #638's `yieldOf`.
    - #638's corpse-loot room handling and #639's reconnect squaring are unchanged.
    - Updated the two source-check tests (tests/loot-bag-room.test.js, tests/reconnect-bag.test.js) to the spill behaviour.
  - Re-verified: build ok; `npm test` 2122/2122; smoke ok; two-hunter World 1 check ALL PASS.
## 2026-12-18 — Apple audit: Safari, iPhone and iPad
- Method: a code audit of Safari/iOS APIs and CSS, plus a device sweep (agent-logs/apple-audit/device-shots.mjs). Devices: iPhone SE (portrait and landscape), iPhone 15 (portrait and landscape), iPhone 15 Pro Max, iPad mini, iPad Pro 11 landscape (Mac user agent with touch, as iPadOS sends), and Mac Safari at 1440x820. Each covers the landing page, title, character create, HUD, bag, map and options. It records page errors, off-screen controls, small tap targets, inputs under 16px and horizontal overflow.
  - Only Chromium with device emulation was available. Real WebKit and real devices were not tested.
- Result: no page errors on any device, no horizontal overflow, and the landscape HUD fits on every phone and iPad. Portrait phones show the "rotate your device" screen by design.
- Fixed:
  - Title screen on short landscape phones (iPhone SE, 320px tall): the card was `overflow: hidden`, so "Create an account" sat below the edge and could not be reached. It now scrolls (src/ui/theme.css). Checked with a touch swipe: the card scrolled 125px and the button came into view.
  - iOS zoom on focus: the options search box was 14px on iOS because `:root .opt-search` outranked the `body.ios input` 16px rule. The rule is now `:root body.ios …` and the box measures 16px (src/style.css).
  - Sound after locking the phone, a call, or an app switch: it stayed silent because the unlock listener ran only once and only resumed a 'suspended' context. iOS also uses 'interrupted'. It now resumes any context that is not running, on every pointerdown, touchend or keydown, and when the tab becomes visible (src/engine/audio.js, src/main.js).
  - Options card: added a `100dvh` height so Safari's toolbars don't cut off the bottom; the `vh` value stays as a fallback (src/ui/options.css).
  - Quest tracker header: 14px tall on touch screens. It got a taller invisible tap area, with no visual change (src/ui/theme.css).
  - Safari before 15.4: `Object.hasOwn` was replaced with `hasOwnProperty.call` in 4 files; `crypto.randomUUID` goes through a new `src/engine/uuid.js` fallback (wallet account and link).
  - Safari before 16: the map frame keeps a 100% size where container units (`cqw`/`cqh`) are not supported.
  - Admin page on iOS: inputs are 16px on iOS only, so they don't zoom.
- Found, not changed (product decisions or low value):
  - iOS boots at High quality, also after a memory kill (quality.js: "killed is ignored on purpose"). The landing page's tour iframe also forces High. On older iPhones this may cause reloads; lowering it is the owner's call.
  - The silent switch mutes the game (no `navigator.audioSession`).
  - `color-mix()` (Safari 16.2) and `:has()` (Safari 15.4) have no fallbacks. Older Safari loses some tints and the login-card compaction.
  - Save import uses DecompressionStream (Safari 16.4). It is already caught with an error message.
  - Trainer, stable and catalog previews never dispose their WebGL renderers. iOS caps live WebGL contexts, so this is worth a later look.
  - Portrait iPhone at 320px wide: the landing layout is 350px wide (1st-gen SE only).
- Tests: new tests/apple-compat.test.js covers the uuid fallback, no `Object.hasOwn` or bare `randomUUID` in src, audio resume for suspended and interrupted contexts, and the options dvh rule. tests/ipad-browser.test.js was updated for the new selector.
- Verification: `npm run build` ok; `npm test` 2126/2126; `node server/scripts/smoke.mjs` "smoke ok: two clients … /healthz ok". The device sweep re-run after the fixes had no errors. Persistence tests not run (no persistence change).
- Not merged or deployed.

### Admin ledger: Paladins and Rogues · 2026-12-17 UTC

- The guild ledger (`supabase/functions/_shared/ledger.js`, used by the admin page only; no edge function imports it) knew only Warrior, Ranger and Mage, and its path table still held the old five-skill paths from before the talent rework, so most hunters' paths were not recognised either.
- Now: `CLASS_DEFS` has all five classes, `PATHS` has the 15 current paths with their nine talents each, the class counts come from `CLASS_DEFS`, and the admin Paths tab draws a section per class with depth out of the path's own talent count (was "/5").
- Test: `tests/admin-ledger.test.js` checks that the ledger's classes and paths match `src/data/skills.js` exactly, and that a Paladin and a Rogue are counted under their own class and path (not Unsworn), filtered by class, and drawn on the Paths tab.
- Verification: `npm test` 2124/2124; `npm run build` ok; `node server/scripts/smoke.mjs` ok. Admin Paths tab rendered with the real admin styles and sample data: `agent-logs/rogue-shots/admin-paths-tab.png`. Not checked on the live admin page (needs the guild master's sign-in).

### 2026-12-18 UTC · Monster-part daggers

- Source 329a490e, local 6d0cc8a, codex/monster-dagger-detail. Sculpted 19 part-crafted daggers, preserved all 14 other daggers and added a geometry test.
- Independent production build, 43 focused checks and local two-client smoke passed. See handoffs/monster-daggers.md for model comparisons. Browser and full suite results tracked in PR.
- Reviewed eleven recent failure entries. Both Volcanum Wing and these daggers had disconnected tapers. Recommend testing component counts alongside existing shape tests for new weapon sets.
- Awaiting review. No deployment.

### Landing Gate loader finishes in Klever's in-app browser · 2026-12-18 UTC

- Cause: the landing tour frame did the one-time hop to the old-site save bridge, which brings a fresh visitor back to the plain game page, not the tour, so the loader waited on a ready message that never came. Details: agent-logs/failures.md (same date).
- Fix: `src/main.js` boots through `bootSaveBridge(inTourFrame)`. The tour frame skips the hop and starts at once; the game's own `/play/` page still offers the old-site restore as before. `savebridge.js` and the bridge page are unchanged.
- Test: new `tests/tour-save-bridge.test.js`. It fails on the old code and passes now.
- Verification:
  - `npm test`: 2126/2126.
  - `npm run build`: ok.
  - `node server/scripts/smoke.mjs`: ok.
  - Browser check: the built site was served as monstergate.online to an Android WebView user agent, with a fresh profile and swiftshader. Before the fix, the frame hopped to github.io in 0.5 s and the loader stalled at 22%. After the fix, the frame stays on `/play/?embed=tour` and the loader reaches "Ready", 100%, `has-tour` at 31.8 s.
  - Top-level `/play/` still hops through the bridge, sets `mg_migrated` and shows the title card.
- Not checked: the real Klever app on a phone (not available here); iOS WKWebView.
- Deploy: not published. Client-only change (Pages); no World 1 deploy needed.
## 2026-12-18 — iPhone functional double-check (after #641 was published)
- Method: new agent-logs/apple-audit/iphone-functional.mjs. Emulated devices: iPhone SE, iPhone 15 Pro and iPhone 15 Pro Max in landscape, and iPad Pro 11 landscape (Mac user agent with touch). Each hunter signs in to a local World 1. Every action is a real touch event (CDP), not a game API call.
- Checked on each device (69 checks, ALL PASS after the fix):
  - The page runs as iOS with touch.
  - The title card scrolls to "Create an account".
  - Joins World 1 signed in.
  - The stick walks the hunter 2.18 units, and World 1 sees the same move.
  - The attack button swings; the evade button rolls.
  - The quest tracker toggles.
  - Village: the Talk button shows beside Mira; Talk opens her dialog; tapping through closes it.
  - Quest progress: the journal moves on to "Ask Bram the blacksmith about a pickaxe".
  - Bag opens from its button, fits the screen and closes with its X.
  - Settings, then Options, fits the screen; the search box is 16px; it closes with its X.
  - Sound comes back on the next touch after a suspend.
  - No page errors.
- Bug found and fixed: on landscape phones the right-hand menu column jumped 65px for a frame after every tap (4 resize passes per tap, with the hotbar lift a frame late). On iPhone SE a tap on Inventory missed 3 runs out of 3. `HUD.layoutHud` (src/ui/hud.js) now lifts the column in the same pass. Details in failures.md.
- Tests: tests/apple-compat.test.js has a new check that the lift runs in the same pass.
- Verification: `npm run build` ok; `npm test` 2131/2131; `node server/scripts/smoke.mjs` ok; iphone-functional.mjs ALL PASS (4 devices).
- Limitation: Chromium device emulation only. There is no WebKit here and no real iPhone, so real Safari behaviour (toolbar, audio session, memory limits) is unverified.
- Not merged or deployed.
- Released 2026-12-18: PR #640 (also carries the admin ledger fix) passed test-and-build, verify and verify-xp-persistence, and was squash-merged as `a2a995c7`. On the merge commit, build-and-publish and verify passed. gh-pages `dce2163c` was published at 01:12 UTC, and its `/play/` bundle `index-B87Q9egp.js` contains the tour-frame guard. Client-only, so no World 1 deploy. Not checked: monstergate.online itself (not reachable from this sandbox) or a real Klever phone.

### Menu pictures use the hunters' real body · 2026-12-18 UTC

- Ask (owner): the forge shows the old armor and weapon renders; upgrades must show everywhere.
- Fix: `buildSubject` (src/ui/catalog.js), which draws every menu picture, now builds the realistic HD body in a class outfit, as Player.setArmor does, for:
  - armor pieces (the set's own class: plate warrior, leather ranger, cloth mage);
  - full sets (codex);
  - the character-sheet and inspect figures (with the hunter's own face, hair and class);
  - portraits (HUD, PvP, party, target frame; villagers in their trade's outfit).
- Callers updated: gear.js, inspect.js, hud.js, pvp.js, targetFrame.js, hunterPortrait.js (the cache key now includes the class).
- Weapons unchanged: menus already used the in-hand model. The one-handed metal hammers' redesign (#627) had never been merged; see below.
- Test: new `tests/menu-pictures-real-body.test.js` (2 of its 3 fail on the old code).
- Verification:
  - `npm test` 2129/2129; `npm run build` ok; `node server/scripts/smoke.mjs` ok.
  - Browser (dev guest, `?debug=1`): six redesigned sets drawn before and after (`agent-logs/menu-pictures/armor-before.png`, `armor-after.png`), and the Ironhide set worn in the world for comparison. The forge with Ironhide shows the new pieces and the turning preview. The character sheet shows the hunter's own face on the real body (`character-sheet-before.png`, `character-sheet-after.png`). No page errors.
- Not checked: the inspect window on World 1 with a second client (it uses the same viewer). Not merged or published.
### Metal maces · 2026-12-17 UTC

- Source 211dd1147daa6afa2b67078e9f9956eda90e079a on codex/metal-maces, based on 30da988. Sculpted four flanges, recessed panels, nine inlays, a laced grip and a counterweight. Gear data is unchanged. The Squire War Hammer uses the same Iron model.
- The independent tester passed the production build, two-client smoke, 30 targeted tests, all nine connectivity probes and 144 framing checks. All 57 other hammer models matched. Triangle counts dropped from 25,428 to 23,056–24,626. In local Chromium on High, both versions passed walking, evading, attacking with the shield in hand and advancing Mira's quest. Full suite results tracked in the pull request.
- Reflection after reviewing recent fitting failures. Compare unique held IDs using compact voxel buffer comparisons and list all catalog aliases before checking unchanged items. Verify the helper against the Squire and Iron alias and an unrelated two-handed weapon. No rule changes.
- Awaiting visual review. No deployment.

### One-handed metal hammers (PR #627) brought in · 2026-12-18 UTC

- The owner pointed out the one-handed hammers were already redesigned in PR #627 (codex/metal-maces). It was never merged: still open, with a conflict against main (`mergeable_state: dirty`), so the game kept the old shared shape.
- Merged codex/metal-maces into this branch. Conflict in `src/entities/weaponModels.js`: the Rogue's `${m.id}dagger` line sat next to #627's `metalHandHammer(KIT, m)`, so both were kept. The log conflicts kept both sides.
- Verification:
  - `npm test` 2130/2130 (includes `tests/metal-maces.test.js`); `npm run build` ok; smoke ok.
  - Browser: the nine one-handed metal hammers now have #627's flanged heads and per-tier inlays (`agent-logs/menu-pictures/metal-hammers-after-627.png`). The forge shows them (`forge-one-handed-hammers-after-627.png`), and the hunter holds the same Adamite model.

## 2026-12-18 — Character select kept showing old armor
- Report: the character select page still showed the old armor renders.
- Findings: select and game build hunters the same way (camp.js CampFigure and player.setArmor both call
  buildHumanoid({ armor: armorLook(), hd: true, style: 'real' })). A browser check on current main showed the new
  Cinderfall Dragonite design in the lineup. Production Pages was on main (version.json 67fca8e).
- Root cause: an open page asked for the published build only once, at load (syncPublishedBuild in the
  constructor). A tab or installed app left open kept drawing with the old bundle. Also, after one automatic
  update the URL kept ?mgb=, and any ?mgb= blocked every later update (only the "stale" notice showed).
- Fix: the page checks again every 3 minutes, on returning to the tab/app (throttled to once per 30 s), and on
  returning to character select. At title or select it loads the new build by itself, after saving the roster and
  flushing the cloud push. While typing or creating a character it retries in 20 s. A hunt is never reloaded: it
  gets the reload button. ?mgb= now blocks only a repeat for the same build (boot script and main.js).
- Tests: tests/mg-pages.test.js updated (same-build guard) plus 2 new tests (next build still loads; watch and
  select wiring).
- Browser check (dev, fake version.json): while hunting, no navigation, pending build set, reload button shown.
  After returnToCharacterSelect the page went to ?mgb=newsha9.
- Verification: npm test 2124/2124; build exit 0; server npm test 281/281; smoke ok.
- Note: reloading at character select means signing in again (no session restore, by design).
- Deploy: not done. Client only (Pages); no server change.
## 2026-12-18 — iPhone landscape HUD matches Android
- Report: the iPhone landscape HUD looked cluttered next to Android's.
- Finding: both draw the same HUD. Only the space differs: Android Chrome (Pixel 7) gives the game 863x360 CSS px, while iPhone Safari loses width to its toolbar and the notch (iPhone 15 Pro 734x343, SE 568x320). Same-size controls in less width crowded together: the action buttons sat against the menu column and the minimap. On SE the shield button ran under the minimap.
- Fix: on landscape phones smaller than the Android reference, the HUD scales down as one piece instead of squeezing.
  - `phoneHudScale` (src/ui/hudLayout.js) is min(1, w/863, h/360), never below 0.8. Android-size phones, iPads, portrait and desktop are unchanged.
  - `resize()` (src/main.js) lets `--ui` go below 1 only for those phones. The hunter frame, hotbar, action buttons and stick already scale with `--ui`.
  - The menu buttons follow it (`scaleMenu`, passed through `layoutHud` and `applyHudLayout`), and so does the minimap (src/ui/hunterHud.css).
  - Result: iPhone 15 Pro at 0.85, with 34px menu buttons and a 59px attack button. iPhone SE at 0.8, with 32px and 55px.
- Tests: new tests/phone-hud-scale.test.js covers scale values, tap sizes, CSS variables, and no overlap of the HUD pieces at iPhone sizes.
- Verification: `npm run build` ok; `npm test` 2138/2138; `node server/scripts/smoke.mjs` ok. Screenshots at 2x, with the debug-only DEBUG badge hidden, in agent-logs/apple-audit/hud-compare/: Pixel 7, iPhone 15 Pro before and after, 15 Pro Max and SE after. agent-logs/apple-audit/iphone-functional.mjs ALL PASS on all 4 devices with the smaller HUD.
- Limitation: Chromium device emulation; there is no real iPhone or WebKit here.

## 2026-12-18 — Realistic two-handed mining swing
- Task: mining looked like both arms flung up with a one-handed strike. Wanted: pick pulled up over the right shoulder with both hands, slammed on the ore; every second swing swoops down and up the right side, over the shoulder, then strikes.
- Root cause: the support-hand IK was off during `gather`, so only the right hand held the pick; mine shared chop's generic raise/strike pose.
- Change: new `src/entities/minePose.js` (on-ore, over-shoulder, low-back, side-high keys; lift vs swoop wind-up; accelerating slam to STRIKE_AT; small pry after). `player.js` uses it for `mine` (elbow + pick pitch too) and pins the left hand on the haft while mining with a pick. `gather.js` `runMine` alternates swings and sends the swing in `gAnim.dip`, so World 1 players see the same swing (remote picks the swing at dip >= 0.5, since dip is blended between snapshots).
- Verification: browser screenshots (Playwright, dev server) of ore, lift top, swoop low/side, strike, pry from three angles — both hands on haft, pick behind right shoulder at the top. `tests/mine-swing.test.js` 7/7 (grip test confirmed failing with ikW=0 when the fix is removed). `npm test` 2139/2139, `npm run build` ok, server tests 281/281, smoke ok.
- Commit: branch `claude/mining-swing-1797565761`. Not merged, not published, no World 1 deploy (client-only change; World 1 relays `act.g` unchanged).
- 2026-12-18, admin dashboard (owner: still old armor there): the admin Content and Balance tabs draw through the game's `renderThumb`/`buildSubject`, so this fix covers them; the dashboard was still old only because the fix was not yet published. Checked the admin Content tab locally (armor, Ironhide): pieces drawn on the real body (`agent-logs/menu-pictures/admin-content-armor-after.png`). After merging main (#641, #642, #644): `npm test` 2143/2143, build ok, smoke ok.
- Released 2026-12-18: PR #646 passed test-and-build and verify, and was squash-merged as `49150c78`. On the merge commit, build-and-publish and verify passed. gh-pages `9ce8a053` was published at 06:25 UTC. The published `assets/catalog-8SORB_O9.js` builds menu humanoids with `style:'real'`, and the admin Content chunk imports that file. Client-only, so no World 1 deploy. PR #627 is left open: its changes shipped in #646. Not checked: monstergate.online itself (not reachable from here).

## 2026-12-18 — New monster: Grizzly Bear
- Task (owner): "add a new monster called a grizzly bear a big Brown angry man eating bear make the 3D render extremely realistic".
- What it is: a level 10 forest monster (260 base health, 390 as World 1 spawns it; hits a hunter for about 23). It roams alone, roars when it first sees a hunter, charges at a gallop, rears up on its hind legs and slams one forepaw down, alternating paws. It drops Grizzly Pelt and Grizzly Claw (new materials, with bag pictures) plus bones.
- Model (`src/entities/bearModel.js`): sculpted at two resolutions like the tiger (fine head, coarser body), 131,542 triangles (wolf 42k, tiger 77k, T-rex 158k). Shoulder hump, shaggy silver-tipped coat in flat locks, tan muzzle, snarl with fangs, small deep-set eyes, five long pale claws per forepaw, plantigrade hind feet.
- Behaviour (`src/entities/bearAI.js`): World 1 runs its plain attack cycle; the client maps windup → rear and attack → paw slam (`serverAnim.js`). No server AI change: only data (`server/content.js`, `monsterMotion.js`, nine posts in `overworld-posts.js`, their rows in `roam-spots.js`).
- Where: one each in Pinestrand, Elmshade, Darkbough, Mossmere, Rimewood, Elderwood and three Casindora forests (Glasmere, Hollowmere, Sylvaranth). Each post is last in its tile's list so no existing monster id changed.
- Quests: story step `ford-wolves` (Act 5) now counts wolves or grizzlies, so the "story hunts every World 1 monster" rule holds; `tests/quest-check.mjs` lists the bear at level 10.
- Same view for every player: the paw is chosen from the server's state count (`maulSide`), the roar from the server's idle → chase change. Rage-on-hit was left off because it is applied locally.
- Verification:
  - `npm test` 2152/2152 (includes new `tests/grizzly-bear.test.js`, 8 tests); `npm run build` exit 0; `node server/scripts/smoke.mjs` ok. Persistence not affected (no schema or save change), so `test:persistence` was not run.
  - Two browsers on a local World 1 (Ann fights, Bea watches): both screens and the server agreed on the bear's position; the logged beats were identical on both (chase, rear L, slam L, recover, chase, rear R, slam R, …) in three runs; the server took 23 from the hunter per slam; the kill registered and the body held 1–2 pelts, 2–3 claws and bones. Hiding the bear did not change the frame rate.
  - Pictures in `agent-logs/grizzly-shots/`: model (side, three-quarter, face), attack sequence, the bear in Pinestrand on both players' screens (roam, roar, slam, recover, death), codex / target frame / bag pictures, admin Content tab (shows 9 World 1 spawns).
  - Not checked in a browser: walking, attacking and evading by hand against it at normal speed. The software-rendered test browser runs at about 3 frames a second, so the fight was watched in slow motion with the local server's clock slowed to match. No in-world photo of the rear itself was captured (it is in the attack-sequence render).
- Known gaps: the pelt and claw have no recipe yet (no bear gear set). The landing-page showcase does not include the bear.
- Commit: on `claude/hunter-enchantment-system-dmd2ji`. Not merged, not published. Publishing will need a World 1 (Render) deploy as well as Pages, because server data changed.
- Released 2026-12-18: main was merged into the branch first (70 commits; the two log conflicts kept both sides) and the checks re-run on the result: `npm test` 2174/2174, build exit 0, smoke ok. PR #652 passed test-and-build and verify and was squash-merged as `ab4d54e2`. On the merge commit build-and-publish and verify passed; gh-pages `5abe9767` was published at 10:06 UTC with version.json `ab4d54e`, and its `assets/monsters-*.js` and `assets/catalog-*.js` contain the Grizzly Bear. World 1 was deployed by hand (Render deploy `dep-dcigb6q9lscs73dlp4vg`); `/healthz` reported build `ab4d54e2f466` at 10:12 UTC. Not checked: the bear seen in the live game itself (the live site is not reachable from the agent's sandbox).

## 2026-12-12 — One leveling pace for every skill
- Request: "make sure the leveling of skills seems right and are equally challenging to level as well as incrementally increasing leveling difficulty". Branch `claude/project-thread-a65ovn`.
- Audit: new `tools/progression-audit.mjs` costs every skill from the game's data (XP awards, action times, chances, node respawns, unlocks). Before: hours of efficient play to 99 ranged from 28 h (Fishing) and 42 h (Woodcutting) to 940 h (Smithing), 1,000 h (Agility) and 6,600 h (Spirit). Agility, Stamina and Spirit paid flat XP, so later levels took ~10% longer each, forever; Smithing and Fletching paid no more for high bars than for iron.
- Change: one pace (XP/hour grows 3.5% a level, 99 in 200 h) for every non-combat skill.
  - Rock, tree, fish, cook, fire, bar and arrow XP recalibrated (data files); Enchanting scaled by `ENCHANT_XP_SCALE` 0.39; precious ores/bars and silver/gold upgrades halved.
  - `src/data/skillXp.js`: roll/run (Agility), stamina spent (Stamina) and burying (Spirit) now grow with the skill's level. Carving pays 1 XP each to Woodcutting and Fletching per log (was 15, which out-earned chopping).
  - Combat kill XP 18 → 7.2 per monster level (`killXp`, used by server/world.js); owner chose "Slow combat to match". Owner chose crafting "Ride along with gathering" (no cap on bought-materials crafting).
- Tests: tests/skill-progression.test.js (every skill within 10% of 200 h at 99, near the target at 30/50/70/90, each ten levels slower than the last, tables on the calibrated pace). Updated world.test.js (copper XP), bones-spirit.test.js, mg-metals ordering (rune bar 1050).
- Verification: `npm test` 1929/1929 (after the combat change: tests/ 1665 + server/tests 264); `npm run build` ok; `node server/scripts/smoke.mjs` ok. Not played in-game: XP numbers only, no flow changed.
### 2026-12-12 · Unbreakable Greatsword

- Design and implementation on codex/unbreakable-greatsword from a29e0b5. Resculpted the Varkarn greatsword and added a visibility check for the crest and three amber facets on both faces. No item data, rig, effects or gameplay changes.
- Exported the original and revised buildHeld meshes under identical studio conditions. The new model has one connected body, 16,341 filled cells including 694 luminous cells, and a tip at 1.92 m. All ten other Varkarn weapon grid hashes match. Six greatsword tests passed.
- Independent tester, code d51891a. The production build, two-client movement, chat and health smoke, and all 19 focused equipment and rig tests passed. A 256-frame Three.js probe with Varkarn armor kept one held model and finite arm transforms through movement, all three combo poses, evade and recovery. No browser playthrough or device performance test.
- Both tips reach 1.92 m. The new mesh has 102,574 triangles across two parts compared with 75,650 originally. All ten sibling weapon hashes matched the baseline. Suggested follow-up after reviewing recent failures is a preview check that reports disconnected cells and triangle counts for each changed model. Verify it against this pair, with 49 disconnected cells before and zero after.
- Full npm test passed 1,921/1,921 with zero skipped. No deployment from the test session.
- GitHub code commit d51891a. Synced with e3783f1 for the pickaxe change. The production build, two-client smoke and 23 focused checks passed on the combined source. The full suite above ran before the pickaxe sync. Both exported greatsword mesh buffers match the final studio renders byte for byte. Pending owner review, no production deployment.
## 2026-12-14 · Copper and iron armor
- Designed distinct silhouettes for both Greyrock metals and matching shields. Eight of the ten original isolated body pieces had loose voxels. Replaced the shared cuts on these two tiers only. The designs use a crested copper helm, green patina and a sun disc, and a closed iron visor, folded plate and blue cloth.
- Source b7cb1ace9e09166545a8eb0a48a5731466d2f2c3 on 3392aea2. The same four files are in local verification commit cf9b363. Checked 30/30 targeted tests on iteration 2, then both geometry tests including the added torso bounds check. Confirmed original shield mount and extents. Comparisons use HD meshes with identical pose, lights and camera for each pair.
- Reviewed recent failures. Propose including an assembled torso bounds comparison alongside the isolated slot checks in future metal armor passes. The iron hem passed the isolated check but failed the draw test. The new test reproduces the first model's bounds mismatch and passes for the adjusted models.
- Independent verification and full PR checks pending. No deployment or game data changes.
- 05:05 UTC, iteration 3. Confirmed the tapered shield now sits point down in an assembled rear view. Added a wrist and back orientation check. Source c5bdfd2b4b8fa8c9cd0d2673a3a3431806187ad7 corresponds to local commit 42b2ea7. The extra two lines in humanoid.js apply exclusively to the iron shield on the back.
- 05:06 UTC, iteration 4. Restored original mixed-metal slot coverage after the independent tester identified a two-row seam with higher-tier boots. Source 76f47c5390f95f16c8f0a655c9b6b9bb222e4a93 corresponds to local 6cd80cf. Full outfits retain the same geometry.
- Independent tester, iteration 4, local 6cd80cf. Production build, two-client smoke and all 32 focused tests passed. All 32 metal leg and boot combinations involving copper or iron matched the expected rows. All 348 slot grids for the 58 other sets retained their SHA-256 hashes. Each HD upper arm, forearm and closed fist formed one connected component per side. The iron shield tapered down on both mounts. Six standard and six HD builds covered full sets and mixed outfits. Local animation checks covered 1,032 HD frames and remote checks covered 62. No deployment. Full suite assigned to GitHub Actions.
- Suggested test after reviewing recent failures. Compare the rows of mixed metal leg and boot grids with the corresponding complete sets across all nine tiers. The seam regression in 42b2ea7 affected 28 combinations, although same-tier tests passed. On 6cd80cf every affected pairing matched.

## 2026-12-18 — Admin dashboard shows the newest gear renders
- Ask: Darksycle armor and weapons (and every other gear piece) must show the most recent upgraded render on the admin dashboard.
- Root cause 1: the admin Content and Balance tabs draw with the game's own builders (buildSubject → buildHeld / buildHumanoid HD), so they show whatever main holds — but four finished redesigns were never merged: Darksycle armor (#598), Copper/Iron plate (#607), Steel/Mithril plate (#608), Varkarn's Unbreakable Greatsword (#587). Checked every other gear branch: maces (#627) and Volcanum greatsword (#590) are already on main; Adamite rebuild #615 was closed unmerged, so main's Adamite stays.
- Root cause 2: the admin page never checked for a newer published build, so a dashboard opened before a publish kept the old models until reloaded.
- Change: merged the four redesign branches (Darksycle conflicts resolved against main's later Budge move; armor test now covers Budge and Darksycle); replaced Object.hasOwn in the new plate lookups (older-iPhone check). New `src/admin/buildWatch.js`: checks version.json on load, every 3 min and on focus; on the sign-in screen it loads the new build, when signed in it shows a Reload banner (a reload signs the admin out, and nobody is signed in automatically).
- Verification: rendered all 660 GEAR items through the admin renderer (renderThumbNow, same spec as the Content tab): 0 errors, sheets reviewed; full outfits rendered for the new sets. `tests/admin-build-watch.test.js` 3/3; `npm test` 2154/2154; `npm run build` ok; server tests 281/281; smoke ok.
- Not merged, not published. Open PRs #587, #598, #607, #608 would be superseded by this branch.

## 2026-12-18 — Casindora world map: no square round Falenstine
- Ask: remove the obvious square on the Casindora world map round Falenstine. The map should blend as smoothly as Noreldin's.
- Root causes:
  1. The map's continent painting ignored Falenstine. Its picture was pasted on top: an opaque sea strip, hard edges and no border blend, unlike the world, where blendIntoDrawn does this.
  2. Falenstine's own terrain had a ruler-straight south shore across the whole region, square corners, and a straight 18-cell fall on every edge facing sea.
- Changes:
  - New `src/world/falMapBlend.js`. The continent raster takes Falenstine's ground and water inside it, so its sea joins the open sea. Within 64 units outside, dry ground shades into Falenstine's along a wandering line. Falenstine's detail is laid on with a per-pixel alpha that is clear over water and fades at every edge, including the early draw before the continent is painted (`World.falenstineMapOverlay`).
  - `falenstineLand.js`: the south coast wanders in bays and points away from the city. Below the city wall the beach only widens, never at the harbour mouth. Corners facing sea round off. Shores facing sea wander 6–44 cells in. Shores keep clear of every yard and field (Saltwick) and of roads.
  - The server is unaffected: it uses only rectangles.
- Verification:
  - Map captures (Playwright): before.png showed the square. after4.png (final) is described below.
  - New `tests/fal-map-blend.test.js`: 5/5.
  - Falenstine and den tests: 117/117.
  - `npm test`: 2182/2182.
  - `npm run build`: ok.
  - Server tests: 281/281.
  - `node server/scripts/smoke.mjs`: ok.
  - Failures and retries are logged in failures.md.
- Not merged, not published.
## 2026-12-18 — Admin Balance cards show current stats; no "original" layer
- Request (admin dashboard, Balance → Gear): cards showed the built-in stat (e.g. "3 def") instead of the numbers in force. Drop the separate "original"; the default is the only number to go back to.
- Change (src/admin/balance.js):
  - Each card's stat line now comes from `scanOf`. For gear that is current damage or defense; for monsters it is hp, damage and gold. "Current" means the edit, else the default, else the built-in number. The line also updates while typing.
  - Field hints read "default N" only.
  - Removed "Restore original", "Restore every original built-in number" and `restoreOriginal`. "Reset to default", "Reset every override to its default" and "Make these the new default" stay.
- Tests: updated tests/stat-overrides.test.js and tests/balance-reset-keeps-placements.test.js, and added a test for the card stat line. `npm test` 2151/2151; `cd server && npm test` 281/281; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `node tests/quest-check.mjs` exit 0.
- Not checked: the admin page in a browser (it needs a guild master sign-in). Not merged or deployed.


## 2026-12-18 — Admin dashboard Skills page (XP per level, what each level opens, what each combat level gives)
- Ask: the admin dashboard edits everything about every skill: the XP each level takes, and what each level opens (e.g. which ores open at which Mining level), for all 14 skills.
- Data: new `skills` section in the balance document (`supabase/functions/_shared/statBounds.js` `cleanSkills`): per skill `xp` (XP from the level before, levels 2–99), `unlocks` (thing id → level) and, for the six combat skills, `rates` (per-level numbers: melee %, move speed, health/stamina, hit chance, damage reduction, spirit). Applied by `applySkills` in `src/data/statOverrides.js` on every game and on World 1, undone on clear.
  - Per-skill XP tables (`levelForXp(xp, skill)` / `xpForLevel(level, skill)`); every caller passes its skill. Quest-reward XP stays on the built-in table.
  - Unlocks: rocks (Mining), bars (Smithing; also moves that metal's forged gear and arrowheads by the same amount, a Balance-tab piece level still wins), fish (Fishing), new cooking gate per catch (default 1 = no gate; enforced in `cook()` and shown in the bag), trees (Woodcutting), logs (Firemaking), arrows (Fletching, follow Smithing unless set), enchantments (Enchanting).
  - Combat skills read `SKILL_RATES` (`src/data/combatStats.js`); in-game skill pages are generated from it.
  - Guild ledger now counts levels on the game's own curve (its old copy lacked the +15%) and follows the saved curves.
  - Stored XP: persistence caps at each skill's own level-99 XP, never below the built-in one (cheats still clamp; a dearer curve keeps real XP). Admin XP edits allow up to 200,000,000.
- Admin UI: `src/admin/skills.js` (Skills rail item, guild master only): skill list with change counts; per skill "What every level gives" with a level 1/10/25/50/99 preview, "What each level opens" grouped tables, "XP for each level" table with live totals, a scale-every-step tool and resets; Save shows the change lines and warns if the admin service drops the section. Balance resets keep the `skills` section.
- Verification:
  - New tests `tests/skill-settings.test.js` (8) and `server/tests/skill-settings.test.js` (World 1 refuses copper at a raised level, accepts it on a cheaper curve, restores on clear).
  - `npm test` 2186/2186; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `npm run test:persistence` 62/62 (first run failed on the 200M cap, see failures.md; fixed with the per-skill cap).
  - Browser, admin page (stub service): edits, focus kept while typing, live totals, save payload and phone layout. Screenshots in `agent-logs/skills-shots/`.
  - Browser, two clients on local World 1 with iron moved to Mining 1 and copper to 5: both games show the same levels and Mining page; World 1 refused copper ("Requires mining level 5"), the game refused it first with a toast; Ann mined iron at Mining 1 (+17 XP) and both Ann and Bea saw the same rock emptied.
- Not merged, not published. Release needs: Pages, a World 1 deploy, and a redeploy of the admin edge function (it sanitizes the document; the live one would drop `skills` on save).


## 2026-12-18 — New monsters: Lesser Demon and Greater Demon
- Request (owner): "add two new monsters to the game lesser demons and greater demons these will be humanoid type demons with red skin and horns long claw and vampire like fangs with shackles around their wrists and dragging chains". Only the look was given; levels, stats, places and drops below are my choices.
- Look (`src/entities/demonModel.js`): one sculpt at two builds. Red skin shaded from its own shape, horns, pointed ears, burning eyes, two long fangs over the lower lip, black claws as long as the hand, an iron shackle on each wrist and a five-length chain on each that hangs from the wrist and drags on the ground. Lesser: lean, horns swept back, 59,620 triangles. Greater: 1.5 times the size, darker red, heavier, great horns curving out and up, bone spurs on shoulders and spine, thicker chain, 79,090 triangles.
- Behaviour (`src/entities/demonAI.js`): Lesser screams, lopes in and rakes with one hand, hands alternating (chosen from the server's state count so every screen agrees). Greater roars, walks in, lifts both arms and smites the ground. World 1 runs its plain attack cycle; `serverAnim.js` maps windup/attack to `clawwind`/`claw` and `slamwind`/`slam`. No server AI change, only data.
- Chains: `hangChain` hangs each length straight down while there is air under it, tips it as it meets the ground and lays the rest flat, from the wrist's real height each frame.
- Numbers: Lesser Demon level 12, 340 health (510 as World 1 spawns it), damage 6, speed 3.6, gold 95-150. Greater Demon level 160, 900 health (1,350 on World 1), damage 9, speed 3.4, gold 420-640.
- Where (posts appended last in each tile's list, so no existing monster id changed; roam spots generated): Lesser x3 at Cinderfall, x2 in Cinderdeep; Greater x2 in the Ashen Caldera, x1 in Cinderdeep. No Greater Demon at Cinderfall, because a level 11 story step sends hunters there.
- Drops (new materials with bag models, `materialsDemons.js`): Lesser: Demon Claw, Demon Fang. Greater: Demon Claw, Greater Demon Horn, Hellforged Shackle. Plus bones. No recipe uses them yet.
- Quests: story step `squatters` (Act 3, level 11) counts Lesser Demons; `caldera-dragons` (Act 9, level 68) counts Greater Demons, so the "story hunts every World 1 monster" rule holds.
- Verification:
  - `npm test` 2189/2189 (new `tests/demons.test.js`, 11 tests); `cd server && npm test` 281/281; `npm run build` exit 0; `node server/scripts/smoke.mjs` ok; `node tests/quest-check.mjs` exit 0. Persistence not affected (no save or schema change), so `test:persistence` was not run.
  - Browser (vite dev, guest hunter at Cinderfall, both demons spawned beside him): both screamed, chased, and the Lesser Demon went through `clawwind` → `claw` and took health off the hunter. No page errors.
  - Pictures in `agent-logs/demon-shots/`: both models, the Lesser's face, walk and run, the claw and smite sequences, and the two in Cinderfall.
- Not checked: two players watching one demon on a live World 1 (the alternating hand is covered by a unit test only); the Greater Demon's blow landing in the browser (the run ended while it was still walking in); the admin Content tab.
- `scripts/gen-roam-spots.mjs` also rewrote four `field_slime_*` rows that have nothing to do with this change. I kept the old rows and added only the eight demon rows.
- Release: rebased onto #653 (d93ac42d). Re-run there: `npm test` 2198/2198, server 282/282, build, smoke and quest check ok.
- Commit: on `claude/demons-1797590993`. Not merged, not published. Publishing needs a World 1 (Render) deploy as well as Pages, because server data changed.

## 2026-12-19 — Superseded gear PRs closed; admin Airdrop on the Accounts page
- Closed PRs #587, #598, #607 and #608 at the owner's word. Their work went to main in #651.
- Ask: on the Accounts page, select accounts, then specific characters, and airdrop items into their bags. A full bag still holds the item, and the airdrop must not change the bag's capacity.
- Findings:
  - The game already tolerates an over-full bag. `Progress.fitsBag` refuses only changes that would use more slots than are already in use, and nothing trims a save. BAG_SLOTS is a constant (40).
  - The account save is the bag. The World 1 record is a floor and is what the Exchange draws on.
- Changes:
  - `supabase/functions/_shared/airdrop.js` (new): shared rules used by both the edge function and the panel preview. Items and targets are sanitized. Counts add up to the stack limit; gear the hunter already owns is skipped. The account save gets a fresh savedAt so it beats a device's older copy. The World 1 record is raised by what was given and never lowered.
  - Admin edge op `airdrop` (master only). For each account it gives up the player's seat first, as an edit does, then writes against the revision it read and re-reads on a clash. It then raises each character's World 1 record with a version check. A failed account does not stop the rest.
  - `src/admin/airdrop.js` (new): the panel, opened from an Airdrop bar on the Accounts tab. Steps: search and tick accounts, tick characters (bag preview, e.g. "40 → 42 / 40 · 2 over, held until room is made"), add gear, goods or parts with amounts, confirm, send. Results are shown per character.
  - The game's bag shows a note when it is over 40.
- Verification:
  - `tests/admin-airdrop.test.js` 7/7, including the real `Progress` with a full bag taking an airdrop: 42/40, new pickups refused, putting items down allowed, back to 40 with no extra room.
  - Playwright run of the panel against a stubbed admin function at 1280 and 390 wide: no page errors, no sideways scroll.
  - `npm test` 2210/2210, build ok, server tests 282/282, smoke ok.
- Not merged or published. The `admin` edge function needs a redeploy for the new op.
- Published 2026-12-18: PR #654 squash-merged as fd1f27dd after its checks (test-and-build, verify) passed. "Build and publish GitHub Pages" and "World 1 production verification" succeeded on fd1f27dd. World 1 deploy dep-dcihprbncjis73b8s750 (triggered by API); `/healthz` reports build fd1f27dd5a7b.
## 2026-12-18 — Bows carried correctly in character select and menu pictures
- Report (with a character-select screenshot): "hunters are still not holding their bows correctly". The bow hung diagonally across the leg like a walking stick, not as asked in #580 ("facing down string up carried in one hand when not firing").
- Cause: #580 put the carry (`carryBow`) only on the hunter in the world (`Player.carryBowAtRest`, which other hunters also use). Two other places pose hunters themselves and never got it:
  - The character-select camp (`CampFigure`, src/world/camp.js). `campCarry` carried only staves, scythes and two-handed axes; a test even asserted a bow got no carry. A bow fell back to the default grip, the diagonal in the screenshot.
  - The menu pictures (`buildSubject` in src/ui/catalog.js: character sheet, inspect). Any weapon was held out at -0.85 rad, so a bow was held like a sword.
- Fix:
  - `campCarry` returns `bow` for bows, and `CampFigure` calls `carryBow` with the same ground-clearing dip as the world (`bowCarryDip`, measured from the bow's limbs and the fist height).
  - `buildSubject` drops the arm and applies `carryBow` when the weapon is a bow.
  - Crossbows are unchanged (their own family).
- Checked in a browser (Chromium, high quality), budgebow: character select from 4 angles, the character-sheet picture and the world idle carry. All show one hand at the side, limbs front and back, face down, string up. Screenshots: agent-logs/bow-carry/.
- Tests: tests/camp-carry.test.js updated (bows carried in the camp; menu pictures carry bows). `npm run build` ok; `npm test` 2198/2198; `node server/scripts/smoke.mjs` ok.


- Released 2026-12-18:
  - PR #653 squash-merged as `d93ac42d`. CI before merge: test-and-build and verify passed. On the merge commit: build-and-publish, verify and Supabase Preview passed.
  - Pages: gh-pages `834bb5e9` published at 11:24 UTC; version.json shows `d93ac42`.
  - World 1: Render deploy `dep-dcihjlrncjis73b8b5f0`; at 11:34 UTC healthz showed build `d93ac42dba23`.
  - Admin edge function: before the deploy, the live version 32 matched main file for file. Deployed from main as version 34. All 9 fetched files are byte-identical to main and include `cleanSkills`. An unsigned call returned 401 "Sign in again.", so the function boots.
  - Not checked live: a guild-master save from the Skills page (needs a sign-in).


## 2026-12-18 — Mount button on desktop
- Report: the mount (horseshoe) button showed on mobile but not on desktop.
- Cause: the only button, `#tb-mount`, lives in `#touch-controls`, which desktop hides. On desktop only the Y key mounted.
- Change:
  - `play/index.html`: new `#mb-mount` horseshoe in the desktop menu column (`#menu-col`), above Settings, with `data-action="mount"`.
  - `src/engine/input.js`: a click presses the same `mount` action the Y key fires.
  - `src/ui/hud.js`: `setMountButton` drives both buttons (hidden until a horse is owned, lit while riding, `aria-pressed`). `paintKeyLabels` labels it with the bound Mount key.
  - `src/style.css`: hidden on touch screens (they keep `#tb-mount`), with a gold ring and a glow while riding.
- Verification:
  - New `tests/mount-button-desktop.test.js` (4).
  - `npm test` 2191/2191; `npm run build` ok; `node server/scripts/smoke.mjs` ok.
  - Browser, two desktop clients on local World 1:
    - Without a horse, Ann's button is hidden.
    - Once she owns a horse it shows at the top of the menu column, labelled Y.
    - A mouse click mounts her (the button lights, `aria-pressed` true); World 1 and Bea's screen show her on the horse.
    - A second click dismounts her, and World 1 and Bea follow.
    - The Y key behaves the same.
    - A phone client keeps `#mb-mount` hidden.
- Client only: no World 1 or admin function deploy needed.
- Released 2026-12-18:
  - PR #657 squash-merged as `721e8b9d`. CI before merge: test-and-build and verify passed on `a5355c01`. The first push stalled because the PR conflicted with #656; see failures.md.
  - On the merge commit: build-and-publish, verify and Supabase Preview passed.
  - Pages: gh-pages `0a109365` published at 12:37 UTC; version.json shows `721e8b9`.
  - The published `play/index.html` has `#mb-mount`, and `assets/index-DWKRTvv6.css` has the touch rule.
  - No World 1 or admin function deploy (client only).
  - Not checked on the live site: the sandbox cannot reach monstergate.online.


## 2026-12-18 — The Primeval Basin: dinosaur Monster Gate (Sobekar and Sickleclaw Raptors)
- Request: a dinosaur-themed gate by the T-Rex in the Noreldin jungle, raptor defenders at level 55, a giant spinosaurus boss at level 120 with several special attacks, crafted weapons and armor, and four rare drops (shield, dagger, bow, quiver) with chance-on-hit procs.
- Built:
  - Gate: a rune gate by the Tyrant Rex spawn (rib arches, amber, a nest, cycads) leading to the Primeval Basin, a fern gorge that opens into a flooded hall. Portals `basin-in` / `basin-out`.
  - Defenders: 15 Sickleclaw Raptors, level 55 (call, flank, wind up, pounce). 69,892 triangles.
  - Boss: Sobekar, the River King, level 120, 172,314 triangles. Seven attacks, each with its own telegraph, pose and effects: snap, claw rake, tail sweep, rush, water torrent (lane beam), quake and roar. Below half health the sail burns and the pool turns amber.
  - World 1: stats, den places, spawn posts, the boss kit (`SOBEKAR_KIT`, `tickSobekar`), motion and loot, so every hunter sees the same fight.
  - Quest: "The Primeval Gate" (`primevalbasin`, level 62) from Mira.
  - Gear (monster `sobekar`): 7 materials; 14 forged pieces (sword, greatsword, dual, hammer, spear, scythe, staff, wand, shortbow, longbow, crossbow, dagger, shield, book); three armor sets (Riverking Plate, Sickleclaw Leathers, Sailweave Robes). Tier sits just under Tyrant Rex gear.
  - Rare drops, 1% each from Sobekar: Sailcrest Aegis (Sailguard, 8%), Riverfang dagger (Death Roll, 12%), Spinebow of the River King (Spine Volley, 12%), Riptide Quiver (Riptide, 8%). Each has its own effect, sent to nearby hunters through the existing hunter-effect path.
  - `server/persistence/rewardGear.js` and migration file `supabase/migrations/20261218150000_world_reward_sobekar_gear.sql` list the four rare ids.
- Verification (merged tree):
  - `npm test` 2224/2225 on the first merged run; the one failure was `tests/budge-nest.test.js` pinning the den list. After adding the new den to that list the file passes A final full run on the committed tree: 2225/2225.
  - `cd server && npm test` 282/282; `npm run test:persistence` 62/62; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `node tests/quest-check.mjs` exit 0.
  - New tests: `tests/sobekar-den.test.js` (9), `tests/sobekar-gear.test.js` (8).
  - Browser, solo dev guest: gate outside reads well; the den shows nests, amber, ferns, 15 raptors and the boss; raptors pounce; the boss used rush, torrent, roar, quake and rake with damage; water animates and turns amber on enrage; Riverking Plate, the Aegis and Riverfang show on the hunter; all four procs fired on the boss with effects and no page errors.
  - Pictures: `agent-logs/basin-shots/`, `agent-logs/sobekar-shots/`.
- Not checked:
  - Two players on a live World 1 in the den (only the server smoke and unit tests cover the shared fight).
  - New gear on remote hunters and in the character-select camp; item icons; swing-trail fit by eye.
  - Admin Content tab for the new monsters and gear.
  - A real 1% drop from a kill.
- Status: on branch `claude/saurian-gate-1797601153`, pushed. Not published. The migration is not applied to production; World 1 and Pages are unchanged.


## 2026-12-18 — Primeval Basin gear: second visual pass on weapons and armor
- Request: "take another run at improving the visuals and detail on the weapons and armor then merge and publish".
- Armor (`src/entities/armorSobekar.js`, `src/entities/monsterTrophies.js`):
  - Riverking Plate: the per-voxel speckle is replaced by lapped keeled scales (four wide, four tall, brick-laid) with dark saddle bands; lapped scute pauldrons and tassets; an amber-eye belt buckle; a tongue of sail between the tassets front and back; bone ribs round the flanks. The knee eyes and toe claws were sculpted but buried inside the leg, and the eye's socket covered its own front; both now stand clear. Taller sail crest on the helm.
  - Sickleclaw Leathers: finer lapped hide; mantle, pauldrons and a new kilt in tiers of barred russet feathers with cream tips; fang-studded harness straps; raptor-skin bracers; raptor-eye buckle.
  - Sailweave Robes: the horizontal barrel stripes are replaced by the sail's pattern (dark spine ribs every sixth column, staggered dark blue bars, gold to red toward the hem); red-hemmed sleeves over a blue cuff; eyespot buckle; taller crest on the hood.
- Weapons and off-hands (`weaponsSobek.js`, `handHammers.js`, `quivers.js`, `daggers.js`, `src/ui/icons.js`), done in a parallel worktree and merged:
  - Resculpted: sword, dual hooks, spear, scythe, staff, wand, shortbow, crossbow (rewritten), one-hand maul (now the snout head), dagger, the Riverfang rare dagger (rewritten, icon redrawn) and the Riptide Quiver.
  - Left as they were by choice: greatsword, longbow, Spinebow, Sailcrest Aegis, forged shield, codex.
  - No stat, recipe or name changes.
- Verification (merged tree `f950741e` plus logs):
  - `npm test` 2225/2225; `cd server && npm test` 282/282; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `node tests/quest-check.mjs` exit 0. `npm run test:persistence` not re-run (no persistence change since its 62/62 earlier today).
  - Render sheets viewed before and after: rack, rares, three sets front/side/back, single pieces, four worn loadouts (`agent-logs/sobekar-shots/`).
  - Browser, solo dev guest in the den: each of the three sets dressed on the hunter with shield, quiver, bow, staff and book; no page errors.
- Not checked:
  - Swing trails against the new blade shapes by eye (the one-hand maul head changed most).
  - The new gear on other players' hunters and in the character-select camp (same builder, not viewed).
  - Forged weapon icons and the redrawn Riverfang icon as rendered in the bag.
  - Scythe top is 1.67 m against a 1.7 m test limit.

## 2026-12-18 — Release: the Primeval Basin and its gear (#661)
- Approval: the owner's "merge and publish" on the second visual pass. This publishes both entries above.
- PR #661, squash-merged into main as `9f9f4c15da7b19055738bceda62a0ad557f0bd48` (branch head `865c4497`).
- CI:
  - On the PR before merge: test-and-build success, verify success, Supabase Preview skipped.
  - On the merge commit: build-and-publish success, verify success, Supabase Preview success; workflows "Build and publish GitHub Pages" and "World 1 production verification" success.
- Pages: `gh-pages` commit `40ef97f4` ("Publish Monster Gate 9f9f4c15… 2026-12-18T15:38:35Z"); its `version.json` reads `{"build":"9f9f4c1"}`. Read from the branch, not from monstergate.online (that host is not reachable from this session).
- World 1 (Render `srv-dbt3p35g1s2s738mel8g`): deploy `dep-dcilcllg1s2s73eavokg` started 15:50:46Z, live 15:52:22Z. `/healthz` at 15:52:39Z: `ok:true`, build `9f9f4c15da7b` (was `fd1f27dd5a7b`), 0 players.
- Supabase production (`xkytkzspqyqjpjsuscbb`): migration `20261218150000 world_reward_sobekar_gear` was already in the migration list when checked after the merge, and the live `grant_world_reward` lists `sobekaraegis`, `sobekarfang`, `sobekarbow`, `sobekarquiver`. Not applied by hand in this session.
- Not checked after release:
  - The live site in a browser (gate, den, the boss fight, the new gear on a hunter).
  - Two players in the den on live World 1; a real 1% drop; the items listed as not checked in the two entries above.
- Later the same day: main moved to `02d33f42` (the Battle Raptor merge below, from another session, not deployed by this one). Checked at 16:46Z: Pages `version.json` reads `02d33f4` and World 1 `/healthz` reports build `02d33f429406`.


## 2026-12-18 — Battle Raptor

- 7d76b0587 on codex/sobekar-battle-raptor targets the Saurian Gate branch. Awaiting review, no production deployment.
- Sobekar alone rolls a Battle Raptor Whistle (0.005) using existing solo and World 1 corpse loot. Use in the bag for a permanent hunter unlock. Includes moving saddle, armor, two-legged gait, stable and admin preview.
- Vite build, two-client smoke and 62 persistence tests passed. Initial suite 2216/2221. All five failures passed on targeted reruns (107 focused checks including three new mount tests, plus five progression checks). Local Chromium passed movement, evade, attack, whistle redemption, direct mount and dismount, rider pose and village quest progress with Mira from step 0 to 1.


## 2026-12-19 — Two approved rule changes; release-log conflict logged
- Request: "Approve both rule suggestions" and "add the conflict to agent-logs/failures.md".
- `AGENTS.md` (Constraints): when adding dens, monsters or gear, grep `tests/` in the same change for lists and counts that pin existing content, and update them.
- `agent-logs/team-workflow.md` (new "Gear and visual work"): judge new or reworked gear from close-up render sheets (front, side, back) before the first commit, not from catalogue tiles.
- `agent-logs/failures.md`: the PR #663 merge conflict (main moved during local checks; CI never queued), with the owner's approval of both suggestions recorded.
- Docs and logs only: no game, server or database change, so no World 1 deploy.
## 2026-12-18 — Release log: Apple audit, iPhone HUD and bow carry
- #641 Apple audit (Safari, iPhone, iPad fixes): merged as f7701ce0.
- #643 iPhone same landscape HUD as Android, and a steady menu column: merged as ca4bb13b after merging main into the branch twice. Re-verified before merge: build ok, `npm test` 2150/2150, smoke ok. CI test-and-build, verify and verify-xp-persistence passed.
- #656 Bows carried string up in one hand in character select and menus: merged as 763e8b94. CI test-and-build and verify passed.
- For all three, after the merge, "Build and publish GitHub Pages" and "World 1 production verification" passed on main.
- World 1 (Render): not redeployed by me. None of the three changed server/. At the time of writing, /healthz reports build fd1f27dd5a7b (a later deploy, not from this session).
- Not checked: the live site itself (monstergate.online is not reachable from this session's network) and a real iPhone or Safari (only Chromium device emulation here). Open pages pick up the new build on reload.
- Memory: a note was sent that weapon-pose changes must also reach the character-select camp and the menu pictures. Its save was still being checked when this was written.
## 2026-12-19 — Environment and terrain audit and fix pass, both continents
Owner's list, each item's status:
1. Roads and trails that meet at the wrong width or height: done. Noreldin: 0 unwalkable road steps (was 21 clusters). Root cause found: a ring road read its own last stamp as the ground, so it held its starting height across the whole tile (Brookside's road sat 2 below its fields; 36 trench or dyke runs, now 4, all beside ponds or the oasis bowl). Roads now follow the lie of the land, ramp through banks and ledges, and never rise above the walkable cap. Trails cut by the passes are one width (3 cells), made roads 4, and they drift instead of running ruler-straight. Casindora: junctions take the other road's height at both ends, and bridge ramps are no longer cut away by the river bank.
2. Roads that do not connect: done. New links: Northleas to Goldmead, Brookside to Harefield, Cinderfall to Dawnspire's east gate, Seawind to Gilantre's Exchange, Elderwood through Silverrun's north wood to the river village, Southford's west and east lanes and cave lane. Gilantre's west road had a strip of grass across it at the tile seam: fixed. Greystone's trail was a slot cut at one height that ended in a 20-block wall under the summit (the summit could not be reached on foot; the reachability test had an allowance for it): it is now a graded climb to the top.
3. Lakes and rivers: done for what the audit found. Southford's river has wandering banks and a second ford; ring brooks meander and taper at their springs; pond shores are irregular; Casindora's rivers bend (held at fishing spots, gentle in Redgorge); Oakhollow's river and lake no longer draw green on the world map. The Silverrun and Gilantre seam had one-cell ridges and grooves up to 2 blocks high: removed. Not changed: Casindora's small round ponds and Noreldin's Silverrun river edges.
4. Trees: done. Every open-world tree type rebuilt on a shared kit (`src/world/treeKit.js`): limbs, roots, bark, whorled conifers, separate leaf masses. Before and after sheets in `agent-logs/tree-shots/`. Not changed: cactus, banana plants, two den-specific trees.
5. Rocks: done. Every placed rock and boulder rebuilt in the ore-rock style with 11 shape families (`src/world/rockSculpt.js`); ore rocks are byte-identical (hash checked). Sheets in `agent-logs/rock-shots/`. Field rocks are 1.6 to 3.6 times their old vertex count (a small rock is 2.6k to 5k vertices; an ore rock is about 29k); `FIELD_VOX` in rockSculpt.js lowers it.
6. Audit tool: `node tools/terrain-audit.mjs [outDir] [--no-cas] [--crop=...]` builds both continents headless and reports road steps, trenches, roads stopping at borders, seam faults and water stopping on borders, with pictures.

Verification (run on the final tree):
- `npm run build`: ok.
- `npm test`: 2228 pass, 0 fail. Two tests (`east-coast`, `north-forest`) changed to walk the road itself instead of the straight line between its points (`tools/road-walk.mjs`).
- `node server/scripts/smoke.mjs`: ok.
- Audit, both continents: Noreldin 0 road steps, 0 roads stopping at a border, 0 seam faults, 0 water faults. Casindora: 8 small flags left, all at bridge decks (the deck is walked, not the bed under it), and 3 one-to-three-cell flags where a road crosses a tile border at a slant.
- Browser (headless Chromium, dev guest, vite dev): boots, enters the world, no page errors; movement and the evade roll confirmed; the changed areas were visited and photographed (`agent-logs/terrain-shots/`).
- Not checked: attack (the key was pressed during the roll, so the reading is inconclusive), quest progress and village talk in the browser; a real phone; `npm run test:persistence` (persistence not touched); frame rate with the heavier rocks.

Server: `server/roam-spots.js` regenerated with `node scripts/gen-roam-spots.mjs` (371 posts, 2123 spots) because the land changed. World 1 was not deployed: until it is, monsters on the live world roam the old spots, a few of which may now sit on changed ground.
Commit and push: see git log on `claude/sleepy-meitner-e3c3fp`. No pull request opened.

## 2026-12-19 — Admin airdrop released

- PR #667 squash-merged to main as 82c372fc.
- Pages run 50455134334 ("Build and publish GitHub Pages"): success.
- World 1 verification run 50455134320: success.
- `admin` edge function redeployed (owner approved) as version 37: `verify_jwt` false and the same files as main, plus `_shared/airdrop.js`.
  - Unsigned `overview` and `airdrop` calls both answer 401 "Sign in again.", so the function boots and the new op is routed through the staff check.
- Not checked live: a signed-in airdrop to a real account. The guild master can test it from Accounts → Open airdrop.

## 2026-12-18 — Casindora map blend released (#655)

- 2026-12-18 merge and publish (owner said "Merge and publish"):
  - Merged latest main (#650, #653, #654) into the branch first. Then `npm test` 2203/2203, build ok, server tests 282/282, smoke ok.
  - PR #655, squash-merged as 43ab6792.
  - "Build and publish GitHub Pages" run 50291051576: success.
  - "World 1 production verification" run 50291051566: success.
  - Live version.json was not fetched: this session's network does not allow monstergate.online.

## 2026-12-19 — Release notes merged too

- The owner asked that release notes be merged and published as part of every "merge and publish", not left on a side branch.
- This change merges the two notes that were left unmerged: the Casindora map blend (#655) and the admin airdrop (#667).
## 2026-12-19 — Airdrop: one searchable list of every item
- The airdrop's item picker no longer asks for Gear, Goods or Monster parts first. One box searches every item in the game (gear, gathered goods and monster parts) by name or id, each result tagged with what it is; tap a result (or press Enter on an exact or single match) and Add. The kind is still kept underneath, so the server and the bag rules are unchanged (`src/admin/airdrop.js`, `src/admin/admin.css`).
- Verified: `npm run build` ok; `tests/admin-airdrop.test.js` 7/7; real browser (phone width) on a harness page: the list shows 60 of all items, "iron" finds goods and gear together, picking fills the box, Add and Enter both add, no match says so. Not checked: the live admin page behind sign-in, and a real send.
## 2026-12-19 — Airdrop: the item search box gets a row of its own
- Owner report: on their phone there was nowhere to type the item name. The live bundle did have the box; on their screen it was not visible (their earlier screenshot shows the old name box missing in the same row too). It shared a wrapping row with the amount and Add, at a shrinkable width.
- Now a labelled "Search items" box at full width on its own row (plain text input, 16px, 44px tall), then the chosen item with the amount and Add, then the list (`src/admin/airdrop.js`, `src/admin/admin.css`).
- Verified: build ok; `npm test` all pass; headless Chromium in mobile mode on the real admin page at 300, 315 and 412 px wide: the box is full width and 44px tall, tapping it and typing "iron dag" lists Iron Dagger first, tapping it shows it as chosen, Add adds it. Not checked: the owner's own phone (Brave on Android).
- Failure: 2026-12-19, airdrop item picker, iteration 1. The first version passed a desktop-width and Pixel-width check, but on the owner's phone the box was not there to type in. Root cause not proven (the live bundle has the box); most likely the box was squeezed out of the shared row on their screen. Retry: give it its own full-width row.

## 2026-12-19 — Airdrop: the item search box was hidden by ad blockers
- Cause: EasyList (used by Brave Shields and most ad blockers) hides every `[data-ad-name]` element, which was the item search box; it also hides `.ad-result`, which held the "Sent" results.
- Fix: every airdrop class and data attribute renamed from `ad-`/`data-ad-` to `drop-`/`data-drop-` (`src/admin/airdrop.js`, `src/admin/admin.css`).
- Verification: `npm run build` ok; `npm test` 2235 pass / 0 fail; `node server/scripts/smoke.mjs` ok. Playwright mobile mode on admin.html with all EasyList generic hide rules (raw.githubusercontent.com easylist_general_hide.txt) injected: old code had 1 airdrop element hidden, new code 0; at 300/315/412 px the box is 234/249/346 × 44 px and "iron dag" → Iron Dagger chosen and added. Not checked on the owner's phone.
- Deploy: admin page only; Pages publish on merge, no World 1 deploy needed.

## 2026-12-19 — Hunter camp in phone landscape: fills the screen, fullscreen button, list clear of the lineup
- Owner report (Android Brave, landscape, character select): black band under the game, browser toolbar showing, folded CHARACTERS tab on top of a nameplate, and no fullscreen button outside the hunt.
- Cause of the band: before a hunt starts, `syncImmersive` and the visual-viewport listener did nothing, so `#app` kept the height it had when the toolbar last changed. Reproduced on unchanged main (Chromium, 800×360 landscape touch): toolbar shown → visible height 304 px, `#app` stayed 360 px; the reverse leaves the black band.
- Fixes:
  - `src/main.js`: on the camp screen (`charSelect.active`) the viewport and rotation events resize the stage, without any fullscreen prompt; `#cs-fs` click → `toggleFullscreen()`; the "can't go fullscreen" help shows as a camp note there.
  - `play/index.html`, `src/ui/charselect.css`, `src/ui/hud.js`: new `#cs-fs` button (same icon as the HUD one) at the top left of the camp and of Create Hunter; 44 px on touch.
  - `src/ui/charselect.js`, `src/world/camp.js`: in landscape the camera frames the lineup in the space left of the character list (open or folded), measured every 0.25 s; the old 74 % framing stays the limit, so desktop is unchanged. The chosen hunter's plate sits a little higher; `charselect.open()` resizes once.
  - Short landscape (≤520 px tall): smaller nameplates so neighbours don't run together.
- Verification:
  - `npm run build` ok; `npm test` 2238 pass / 0 fail (new `tests/charselect-landscape.test.js`, 3 tests); `node server/scripts/smoke.mjs` ok.
  - Headless Chromium, touch emulation (`agent-logs/charselect-landscape/charselect-shots.mjs`): toolbar shown → `#app` 304 px, hidden → 360 px; on Android 800×360 and iPhone 15 Pro 734×343 the list starts at x 528 / 483 and the rightmost nameplate ends at 457 / 421, open or folded; portrait Pixel 7 unchanged. No page errors.
  - `agent-logs/charselect-landscape/fullscreen-check.mjs` (Pixel 7 landscape, CDP touches): a plain tap on the camp does not go fullscreen; tapping the button does, a second tap leaves; entering the world keeps fullscreen, the camp button hides and the HUD one shows.
  - Screenshots: `agent-logs/charselect-landscape/*.jpg` (`before-android-s21.jpg` is unchanged main).
  - Not checked: a real Android or iPhone browser (no device here; WebKit is not installed). iPhone Safari has no fullscreen API, so there the button shows the add-to-home-screen help, as the HUD one does.
- Deploy: client only (Pages on merge); no World 1 deploy needed.
## 2026-12-19 — iPad landing: pulsing Gate, no loading bar, nothing loading
- Request: "my iPad when loading the landing page doesn't show the loading bar under the pulsing gate and doesn't seem to be actually loading".
- Branch `claude/ipad-landing-loader-17976694595971` (from main `b660b64e`). Not merged, not deployed.
- Cause found (reproduced in Chromium at iPad size, `agent-logs/ipad-landing/stale-copy-before.png`): a copy of the landing page from before the latest publish. Over the last 10 publishes (16 hours) the page's two stylesheets kept their names, while its three scripts (`index-*.js`, `cloud-*.js`, `visit-*.js`) were renamed by every publish, and the publish step removed the old files at once. The old copy therefore drew the Gate (styles found) and ran no script (three 404s): no loader, no tour, no retry. The loader existed only once the script ran. GitHub Pages lets pages be kept for 10 minutes, and Safari reuses a stored page for a restored tab or a back swipe for much longer, which fits this being seen on Apple devices. Not confirmed on the iPad itself.
- Ruled out: the landing scripts use no syntax newer than Safari 13.4 needs; EasyList and EasyPrivacy (general and specific) block none of the 102 asset URLs; World 1's log holds no client error since 12-16.
- Changes:
  1. `index.html`: the loader ("Opening the Gate", bar, note, hidden Try again / Enter the Gate) is in the page itself, so it shows with the Gate before any script. `src/site/tour.js` takes that element over instead of making one.
  2. `index.html`: an inline guard. When a script, stylesheet or preload of the page will not load, it asks `/version.json` for the latest build, fetches the page past the browser's stored copy and reloads it (`?fresh=<n>.<build>`, twice at most). After that, or when the script has not started in 25 s on a current page, the loader reads "The Gate is not opening" with Try again and Enter the Gate. It posts one line to World 1's `/client-error` (build, latest build, file, browser), so the next report from a device can be traced. `src/site/boot.js` marks `__mgLandingBooted`, drops `fresh` from the address, and no longer lets the countdown or account form stop the tour from mounting.
  3. `.github/workflows/publish-pages.yml`: a publish keeps the previous build's files in `assets/` for one more publish (`assets/.build-files` lists a build's own files), so a page copy one publish old still finds its scripts. Two builds at most. This also covers the game page in the minutes after a publish.
- Tests: new `tests/landing-guard.test.js` (12 tests; the guard runs in a `vm` page).
- Verification (09:00 UTC): `npm run build` ok; `npm test` 2247/2247; `cd server && npm test` 282/282; `node server/scripts/smoke.mjs` ok; `node tests/quest-check.mjs` exit 0. Persistence not affected.
- Browser check (`agent-logs/ipad-landing/guard-check.mjs`, Chromium as iPad Pro 11 landscape, all passed): current page boots and frames the tour with no reload; a stale copy is replaced by the current page, boots, the address is clean again and one report is sent; a server that only ever serves the stale copy gets two reloads, then the message and buttons, and Try again reloads; with scripts off the bar is already under the Gate (`bar-before-script.png`, `cannot-recover-after.png`).
- Publish step: run in a local sandbox over four publishes (`agent-logs/ipad-landing/publish-sim.sh`): each keeps exactly its own and the previous build's files; publishing the same build again makes no commit.
- Core loop: no game code changed; the two-client smoke passed. Movement, attack, evade, quests and village not checked by hand.
- Publish needs: Pages only (no server change; the guard uses World 1's existing `/client-error`).
- Not checked:
  - A real iPad or Safari (no WebKit here). The cause is inferred from the publish history and reproduced in Chromium.
  - The publish step on GitHub itself: its first real run is the merge of this change.
  - Copies of the page already stored before this ships have no guard, and their files are already gone: they still need one manual reload.

## 2026-12-19 — Mounts are gear: a piece per mount, a Mount slot, whistles make the piece

- Request: mounts must be physical items with 3D icons under Gear; blowing a whistle creates the mount item in the inventory; the character equipment page gets a Mount slot; the mount in that slot is the one the mount button calls.
- Branch `claude/hunter-enchantment-system-dmd2ji`, commits `3cc23bb8` and this one. Not merged, not published.
- What changed:
  1. `src/data/catalog.js`: eight gear pieces `<kind>mount` (slot `mount`, `bound: true`), `ARMOR_SLOTS` ends with `mount`. `src/data/mounts.js`: `settleMountGear` turns an old stable record into pieces once (`mounts.gear` marks it); owning a mount is now having its piece.
  2. `src/systems/progress.js`: a new mount goes to the Mount slot when that is empty, else to the bag (a free bag slot is needed for whistles and gold purchases; crypto claims and the migration are never refused). `activeMount` is the piece in the slot.
  3. `src/main.js`: the bag's whistle action is "Blow whistle"; the mount button rides the slot's mount; changing or emptying the slot while riding swaps or dismounts; an empty slot gives a toast that says where to equip one.
  4. UI: Mount slot on the character page (`src/ui/gear.js`) and in inspect (`src/ui/inspect.js`); mount pictures are the animal's 3D model through `buildSubject` (`src/ui/catalog.js`), so bag, slot, slot list, inspect, tooltips and the admin Content tab share it; the stable says where each owned mount is.
  5. `server/world.js`: `GEAR_SLOTS` includes `mount`, so inspect shows it.
- Decisions made without the owner (to confirm): mount pieces are bound (no trade, sale, ground drop, disenchant or enchant; the storage crate is allowed), because paid and limited warhorses are granted to every hunter on an account. Whistles stay tradeable. Buying a second mount no longer switches to it when the slot is taken.
- Tests: new `tests/mount-gear.test.js` (10 tests); `tests/mounts.test.js` updated for the bag rule.
- Verification (final tree): `npm test` 2260/2260; `npm run build` ok; `npm run test:persistence` 62/62; `node server/scripts/smoke.mjs` ok.
- Browser check, two clients on a local World 1 (`gear.mjs` in the session scratchpad):
  - An old save (`owned: horse, alpha; active: alpha`) became pieces `horsemount`, `alphamount` with the alpha in the slot.
  - Bag Gear tab shows 3D pictures; "Blow whistle" spent the whistle, added `battleraptormount` and the Gear count went 6 → 7.
  - Mount slot list showed all three; equipping the Battle Raptor, then the mount button: Ann rode `battleraptor`, the server and Bea saw `battleraptor`.
  - Swapping to the bay while riding: `horse` on Ann, server and Bea. Unequipping while riding: dismounted on all three.
  - Mount button with an empty slot: "No mount equipped. Put one in the Mount slot of your character page."
  - Bea's inspect of Ann shows "Mount: Alpha Warhorse". The stable shows "in your Mount slot" / "in your bag".
- Not checked in a browser: the storage crate step (the run hit its time limit; unit-tested), the admin Content tab picture, a phone layout, crypto claims.
- Failure logged: the bag crashed on a missing `mountFacts` import in run 1 (`agent-logs/failures.md`).
- Core loop: two-client smoke passed; movement and riding seen in the browser run. Attack, evade, quests and village not checked by hand.
- Publish needs when asked: Pages and a World 1 deploy (`server/world.js` and shared `src/data` changed). No admin edge function redeploy.

## 2026-12-19 — Other hunters' attacks, arrows, spells and skills on every screen
- Request: "if I'm able to see another player I should be able to see their arrow spells and attacks as well as skills visualizations and animations make sure all of this is happening appropriately".
- Branch `claude/remote-combat-fx-1797655572` (from main `4bb60afa`). Not merged, not deployed.
- Two-client browser check (`agent-logs/remote-combat/`, README there): every class's swings and all 17 skills per class were drawn on the watching hunter's screen, with the same kinds of effect and the same projectile counts. Two gaps found and fixed:
  1. A hunter who comes into view while a lasting ground zone burns (Toxic Cloud, Consecration, Rain of Arrows, Blizzard, Blightstorm, Smoke Bomb) did not see it: the cast had been told only to those already in view. Each pose now carries up to 4 live zones (kind, spot, time left, radius; `src/net/hunterAct.js`, cleaned the same way on World 1 through `server/protocol.js`), and the watching screen lays down, moves or ends the stand-in's zones to match (`keepZones` in `src/systems/skillcast.js`, called from `src/net/remoteFx.js`). Toxic Cloud and Consecration now also draw a ground disc and rim.
  2. Venom Burst spends the foe's poison on the caster's screen, but other screens kept drawing poison on that boar until it ran out. The caster's screen now tells the end (`Monster.endAffliction`, `afflict` with time 0 in `src/net/hunterFx.js`), and other screens end it after 0.5 s, so the burst told just after still finds the poison (`ENDED_LINGER` in `src/entities/monsters.js`). Stand-in effects never change real monsters.
- Tests: new `tests/remote-zones.test.js` (8 tests); `tests/remote-flourish.test.js` now covers the rogue's skills too.
- Verification (07:30 UTC): `npm run build` ok; `npm test` 2236/2236; `cd server && npm test` 282/282; `node server/scripts/smoke.mjs` ok; `node tests/quest-check.mjs` exit 0. Persistence not affected, so `npm run test:persistence` not run.
- Browser evidence on the branch: late-arrival check all passed (on main: 3 FAILED, Bea saw Ann but no zone); Venom Burst drawn on the watching screen and the boar's poison 0 on both screens after it.
- Core loop: move, attack and skills exercised by the two-client runs; evade, quest progress and village not touched by this change and not checked by hand.
- Publish needs: Pages build, and a World 1 Render deploy (server cleans the new pose field and the status-end message through shared code).
- Not checked:
  - Real GPU browsers and live World 1.
  - Hunters 32–96 m apart, where poses arrive at 4 per second.
  - Short effects already running when a hunter walks into view (for example Thousand Cuts): they are not replayed, only lasting zones are.
  - The pet's pounce start ring is still drawn only on the owner's screen.
- Rule change approved by the owner ("Yes", 2026-12-19): `agent-logs/team-workflow.md` has a new "Long browser checks" section (frozen copy or build, HMR off, no source edits during a run, one browser check at a time). Recorded under the matching entry in `agent-logs/failures.md`.

## 2026-12-19 — Hunter camp landscape fix released (#676)
- Merge and publish (owner said "Merge and publish"):
  - Merged main into the branch first (through #675). After that, `npm test` 2253/2253, build ok, and CI test-and-build, verify and verify-xp-persistence all passed.
  - PR #676 squash-merged as 3f1c0be3.
  - "Build and publish GitHub Pages" run 50472194126: success.
  - "World 1 production verification" run 50472194083: success.
  - No World 1 deploy: client-only change.
  - Live monstergate.online was not fetched: this session's network does not allow it.
## 2026-12-19 — Release: landing guard (#675) and other hunters' zones and spent poison (#677)
- Request: "Merge and publish". Both branches that were waiting were published, the landing fix first.
- #675 Landing: never a pulsing Gate with no loader and nothing loading. Rebased onto main `5ac4a84b` (log files conflicted; both sides kept). Re-verified: build ok, `npm test` 2250/2250, `cd server && npm test` 282/282, smoke ok, quest check exit 0. CI test-and-build and verify passed. Squash-merged as `71c2cb08`.
  - On main: "Build and publish GitHub Pages" (run 50469847263) and "World 1 production verification" (run 50469847260) passed.
  - First real run of the new publish step, read from `gh-pages` commit `ed745b0e`: `version.json` `71c2cb0`; `assets/.build-files` lists 102 files and `assets/` holds 129, so 27 files of the previous build were kept (two `cloud-*.js` and two `visit-*.js` are there). The published `index.html` has `id="hero-tour-load"`, `mg-build` `71c2cb0` and the World 1 address in the guard.
  - No server change: World 1 not deployed for this one.
- #677 Show other hunters' lasting zones and spent poison on every screen (with the approved "Long browser checks" rule). Rebased onto `71c2cb08` (log files conflicted again; both kept). Re-verified: build ok, `npm test` 2258/2258, server 282/282, smoke ok, quest check exit 0. CI test-and-build and verify passed. Squash-merged as `b3a31e8a`.
  - On main: Pages (run 50470909461) and World 1 production verification (run 50470909446) passed.
  - World 1 (Render `srv-dbt3p35g1s2s738mel8g`): deploy `dep-dcj53bugekts738poo3g` started 09:43:11Z, live 09:45:12Z. `/healthz` at 09:45:17Z: `ok:true`, build `b3a31e8a0c66` (was `abd4a4c86b6a`), 0 players before and after.
- Later the same hour main moved to `3f1c0be3` (#676, another session). `gh-pages` commit `42ea271c` reads `version.json` `3f1c0be`, which contains both merges; its `assets/` holds 130 files for 102 listed.
- Not checked after release:
  - The live site in a browser (monstergate.online is not reachable from this session) and a real iPad or Safari.
  - Two hunters on live World 1 seeing each other's zones.
  - Any `landing-` line in World 1's client-error log: none expected until a visitor hits a missing file.


## 2026-12-19 — Release: mounts are gear (#681)

- PR #681 squash-merged as `da3fcdd6` after `test-and-build`, `verify` and `verify-xp-persistence` passed on head `94cdc259` (branch merged with main at `b87648e4` first; re-checked after that merge: `npm test` 2272/2272, build ok, persistence 62/62, smoke ok).
- Pages: `build-and-publish` and `verify` passed on `da3fcdd6`; gh-pages `ae9d4530`; `version.json` reads `da3fcdd`.
- World 1: Render deploy `dep-dcj5q96gekts738ru3dg` triggered; `/healthz` reports build `da3fcdd6dff6`.
- Admin edge function: not redeployed (no change under `supabase/`).
- Not checked live: monstergate.online itself (not reachable from the sandbox).

## 2026-12-19 — Character window layout on phones

- Owner's screenshot (landscape phone, about 1000×450): the bottom slots (Gloves, Mount) sat on top of the tab row, the tabs were too large, and the close button covered the window title.
- Cause:
  - The landscape rule gave the slot columns a fixed height of `min(40vh, 132px)`, but five 46px slots need about 230px, so they spilled down over the tabs.
  - Portrait and narrow non-touch screens had the same kind of fixed height.
  - The close button relies on `float: right`, but in landscape the card is a flex column, where floats do nothing, so it sat on the left over the title.
- Fix (`src/style.css` only):
  - Slot columns take the height their slots need. The doll canvas has zero base height and fills whatever is left, so it can no longer push the hand slots or tabs off the window.
  - Smaller slots on phones: 40px in landscape, 36px on screens under 380px tall.
  - Smaller tabs (7px text, thinner frame) that share one row. Below 800px wide in landscape they form two rows of three, so no name is cut off.
  - In landscape the close button is pinned right inside a taller title bar. In portrait the title bar is tall enough that the button no longer covers the first row.
  - In portrait, smaller hand slots so they never reach Gloves or Mount on 360px-wide phones.
- Verified with a Playwright harness on a touch device that measured overlaps between every slot, tab and the close button, plus anything outside the card:
  - Sizes: 1000×450, 844×390, 740×360, 667×375, 640×360, 390×844, 360×740 and 1280×800. All show 0 overlaps and nothing outside the card.
  - Screenshots looked at. Inventory, Stats, Talent Tree, Skills, PvP and Quests windows checked at 1000×450.
- Checks: `npm test` 2272/2272, `npm run build` ok, server tests 282/282, `node server/scripts/smoke.mjs` ok.
- Not checked: a real phone (Chromium emulation only).
- Not merged or published.
## 2026-12-19 — Landing on the owner's iPad, second fix: start without module scripts (published as #683, release below)
- Report after #675 went live: "I'm still getting the gate is not opening this page could not finish loading try again error".
- What the first fix got wrong: I had concluded the iPad held a stale copy of the page. World 1's client-error log (Render, 09:40–10:08 UTC, seven `landing-missing` lines) shows otherwise:
  - Browser: Brave on iPadOS 18.7.
  - `build` equals `latest` on every line (`b3a31e8`, later `b87648e`): the page was current, not stale.
  - `what` is always `/assets/rolldown-runtime-4tVxZq34.js`, the bundler's 237-byte helper file, at attempts 0 and 2.
  - That file is on `gh-pages`, correct and complete. No rule in EasyList, EasyPrivacy, uBlock or Brave's lists (88,793 rules checked) matches its address, and the site has never registered a service worker.
  - Why the iPad refuses it: unknown.
  - The first guard also made things worse there: the failing element was a `<link rel="modulepreload">` (a hint), and the guard reloaded the page for it and then showed "The Gate is not opening", whether or not the page's script would have started.
- Change (branch `claude/landing-classic-fallback-179767532631325`):
  - `vite.config.js`: the build now also writes `/landing-classic.js`, the landing's script (`src/site/boot.js`) as one plain file with no imports (the build fails if module syntax is left in it). The landing page links no module preloads any more (the game page keeps its 52). The helper file is named `assets/base-<hash>.js` instead of `rolldown-runtime-<hash>.js`.
  - `index.html` guard, rewritten:
    - A failed preload is only noted, never acted on.
    - Stale page (build differs from `version.json`): fetched again, twice at most, as before.
    - Current page whose module script fails or has not started in 25 s: the guard loads `/landing-classic.js`. If that starts the page, nothing is reloaded.
    - If it does not: two reloads, then "The Gate is not opening" with Try again and Enter the Gate.
    - The line sent to World 1 now carries, for the entry script and the files it imports: status, type and size fetched fresh, the same from the browser's stored copy, the text of the `import()` error, how the plain script fared, and which elements failed.
  - `src/site/boot.js`: runs once per page (`__mgLandingStarted`), whichever copy arrives first.
- Verification (all on this branch, 2026-12-19):
  - `npm run build`: ok. `dist/landing-classic.js` 41 kB; `dist/index.html` has 0 modulepreload links, `dist/play/index.html` 52.
  - `npm test`: 2267/2267 (17 in `tests/landing-guard.test.js`).
  - `cd server && npm test`: 282/282. `node server/scripts/smoke.mjs`: smoke ok. `node tests/quest-check.mjs`: exit 0.
  - Browser (Chromium as an iPad, frozen build, `agent-logs/ipad-landing/guard-check.mjs`, output in `guard-check-classic-run.txt`), all passed:
    - Fresh page: boots from the module, no reload, no plain script, no report; adding the plain script on top changes nothing (one tour frame).
    - Stale once: replaced by the current page, boots, address clean, one report.
    - Stale always: two reloads, then the plain script starts the page.
    - The helper file refused on every request (the iPad's case): no reload, the plain script starts the page, the report names the refused file and says `classic: ok`.
    - Every script refused: two reloads, then the stuck message with both buttons; reports say `classic: refused`.
    - Scripts off: the bar is in the page under the Gate.
- Not checked / unknown:
  - A real iPad, Brave or Safari. Whether the plain script loads on the owner's iPad is not known until it is published and the owner loads the page; the report line will say.
  - In the "helper file refused" case the 3D tour inside the hero (it is the game page, `/play/?embed=tour`) cannot load either: it needs the same file. If the iPad refuses the renamed file too, the landing will show its bar and the tour's own "Try again", and the game will not load there; the report will show that.
- Commit: see `git log` on the branch. Deployment: not published (waiting for "merge and publish"). No server change.

## 2026-12-19 — Release: landing starts from a plain script when its module script will not (#683)
- Request: "Merge and publish".
- Rebased onto main `da3fcdd6` (#681). Re-verified: build ok, `npm test` 2277/2277, `cd server && npm test` 282/282, smoke ok, quest check exit 0.
- PR #683 opened. CI test-and-build and verify passed on `8d5dc1c3`, but main had moved to `76f69783` (#682, a log entry only) and the PR could not be merged ("Pull Request has merge conflicts").
  - Rebased again. The conflict was in `agent-logs/progress.md` only; both sides kept. `git diff da3fcdd6 76f69783` touches only that file, so the full suite was not rerun; build ok and `tests/landing-guard.test.js` 17/17.
  - CI test-and-build and verify passed on `f30baa20`.
- Squash-merged as `008894f0`.
- On main: "Build and publish GitHub Pages" run 50478209228 and "World 1 production verification" run 50478209259 passed.
- Read from `gh-pages` commit `8c924ef5`:
  - `version.json` is `008894f`.
  - `landing-classic.js` is there (41,290 bytes) with no module syntax.
  - `index.html` has no modulepreload links, has the guard with `/landing-classic.js`, and points at World 1 `wss://monster-gate-world-1.onrender.com`.
  - `assets/base-*.js` is there. The old `rolldown-runtime-4tVxZq34.js` is still kept, for pages from the previous build.
- No World 1 deploy: no server change.
- Not checked after release:
  - The owner's iPad. Its next load should either start the page or send a `landing-missing` line with per-file results to World 1's log.
  - The live site in a browser: monstergate.online is not reachable from this session.


## 2026-12-19 — Admin Balance page: bound or tradeable, per item, with a check box

- Request: "make it so the admin can make items bound to the hunter or tradeable with the toggle of a check mark box … add this function to the balance page for now".
- Branch `claude/hunter-enchantment-system-dmd2ji`. Not merged, not published.
- What changed:
  1. `supabase/functions/_shared/statBounds.js`: a new `bound` section of the balance document, `{ gear, material, good: { <id>: true | false } }` (`cleanBound`, counted and described in the change log).
  2. `src/data/market.js`: `tradeable(kind, id)` now reads the bound rule when asked (`itemBound`): the guild master's choice, else the game's own rule (mounts and starter gear bound, everything else tradeable). The knife, session goods and debug ids never change hands. `TRADE_ITEMS` lists everything that could; `tradeableItems()` what may now; `tradeInfo` keeps names for old listings.
  3. `src/data/statOverrides.js`: `applyBound` marks each chosen item (`boundSet`), undone with every other override. Every game and World 1 apply the same document, so trade, the Exchange and shared ground drops follow one list.
  4. `server/market.js`: a listing bound after it was made cannot be bought (`market_bound`, also for crypto quotes); its seller can cancel it. Listings carry `bound`.
  5. `src/admin/balance.js`: a "Bound or tradeable" sheet. Every item (948: 702 gear, 118 parts, 128 goods) has a Bound check box in its row and in its editor, and filters for kind and Bound only / Tradeable only. "Bind all shown" and "Make all shown tradeable" apply to the filtered list. Each item has a reset to its default. A full reset keeps these choices.
  6. Mount-only rules now key on the Mount slot, not on "bound": a mount is never sold to a merchant, dropped or disenchanted, whatever its trade setting. Gear the admin binds can still be sold to a merchant, dropped (only its owner sees it on the ground) and disenchanted. A mount made tradeable leaves its hunter only through a trade or listing World 1 accepted (`releaseCrafted(id, { transfer: true })`).
  7. Account-paid mounts are recorded once given (`mounts.claimed`, kept by World 1's save check). A paid mount traded away is not handed back at the next login; one bought again in the pay window is.
  8. Tooltips and the bag say "Bound to this hunter: it cannot be traded or listed on the Exchange." from the live rule.
- Tests: new `tests/item-bound.test.js` (5) and `server/tests/item-bound.test.js` (1: a real World 1 refuses to list, buy or trade a bound helm and trades a tradeable horse). Tests updated for renamed exports and the reset list: `tests/exchange.test.js`, `tests/mount-gear.test.js`, `tests/balance-reset-keeps-placements.test.js`, `tests/skill-settings.test.js`.
- Verification (12:05 UTC, final tree): `npm test` 2283/2283 (client and server); `npm run build` ok; `npm run test:persistence` 62/62; `node server/scripts/smoke.mjs` ok.
- Browser checks (`agent-logs/item-bound/`):
  - Admin sheet against a stubbed admin function, 1280 and 390 wide. No page errors and no sideways scroll on either. Unticking the Alpha Warhorse, ticking Budgescale Helm in the editor and "Bind all shown" on copper ore gave 3 unsaved changes. The confirm read them in plain words, and the save sent `{ gear: { alphamount: false, budgehelm: true }, good: { copper_ore: true } }`. Bound only then lists 33 items.
  - Two hunters on a local World 1 with the bay horse made tradeable and Budgescale Helm bound. World 1 and both games applied the list. Ann's trade window offered only the horse, and Bea saw it. After both accepted twice, the horse left Ann (her Mount slot is empty; the mount button says she has none) and arrived with Bea, who rode it. Ann's screen shows Bea on the horse. A helm sent by hand was dropped by World 1.
- Not checked: the live admin page behind sign-in; a real save through the deployed admin function; the Exchange window in a browser (covered by the server test).
- Publish needs when asked: Pages, a World 1 deploy (`server/market.js` and shared `src/data` changed), and a redeploy of the `admin` edge function. That function sanitizes saves with `statBounds.js`, so until it is redeployed a save drops the `bound` section, and the page says the admin service needs updating.

## 2026-12-19 — Landing on the owner's iPad, third fix: a tour that restarts the page (published as #686, release below)
- Report after #683 went live: "The landing page seems to load all the way then entering the landing page for a second but it just flashes back to the gate loading".
- Evidence:
  - World 1's log has no report from the iPad since #683 (none from 10:45 to 11:07 UTC). The page now starts, and nothing it catches fails.
  - Once the tour reports ready, `src/site/tour.js` never goes back to its loader. So the flash is either the whole landing page restarting, or the game frame reloading itself.
  - `src/main.js` notes that "iPad Safari and Brave reload the tab when the framebuffer peaks at the end of loading", and its boot marker treats a leftover mark as "the iPad crash-restart". The tour frame skips those cuts: it always draws at High with multisampling, inside the landing page.
  - The game frame also re-checks the published build every 3 minutes and on focus or return, and reloads itself when it changed. Two publishes went out at about 10:50 and 11:03, around the owner's load.
  - Which of the two the owner saw: not known.
- Change (branch `claude/tour-crash-lite-1797678618`):
  - `src/site/tour.js`: while the tour loads or runs, sessionStorage `mg-tour-run` holds `{stage, lite, t}`; leaving the page (`pagehide`) clears it. A landing that finds it set ended without being left:
    - it reports `landing-tour-restart` (stage, light or not, seconds since the mark, screen, pixel ratio, browser);
    - and starts the light tour (`/play/?embed=tour&lite=1`).
    - If the light tour went the same way, no tour starts by itself: "The 3D tour is too heavy for this device." with Try again and Enter the Gate.
  - `src/landing/showcase.js` / `src/main.js`: the light tour is Low quality with the light renderer (no multisampling, default power) and the showcase's lighter cast. The full tour stays High.
  - `src/main.js`: the tour frame never reloads itself for a newer build.
  - `index.html`: the guard has `note(kind, data)` for the page's own script to write to World 1's log.
- Verification (2026-12-19, this branch):
  - `npm run build`: ok. `npm test`: 2284/2284 (new `tests/tour-restart.test.js`, 7 tests; pinned lines updated in `tests/quality.test.js`, `tests/landing-guard.test.js`, `tests/landing-showcase.test.js`). `cd server && npm test`: 282/282. `node server/scripts/smoke.mjs`: smoke ok. `node tests/quest-check.mjs`: exit 0.
  - Browser (Chromium as an iPad, frozen build; `agent-logs/ipad-landing/restart-check.mjs`, output in `restart-check-run.txt`), 11/11 passed:
    - Normal load: full tour at High, marked while loading and live, no report.
    - After a page that ended while its tour ran: light tour framed, live at Low with the light renderer, one `landing-tour-restart` report.
    - After the light tour went the same way: no frame, "too heavy" message with both buttons, and Try again frames the light tour.
  - Screenshots: `light-tour-live.jpg`, `too-heavy.jpg`.
- Not checked / unknown:
  - A real iPad. Whether the light tour fits in the iPad's memory is not known; the next restart report will say.
  - A real WebKit restart: the browser check seeds the mark instead of crashing a tab.
- Deployment: not published (waiting for "merge and publish"). No server change.

## 2026-12-19 — Release: the tour starts light after a page restart, and the tour frame never reloads itself (#686)
- Request: "Merge and publish".
- Main had not moved since the branch was made (`0288c430`), so no rebase. Local checks ran on this code before the log commit: build ok, `npm test` 2284/2284, `cd server && npm test` 282/282, smoke ok, quest check exit 0. The log commit only added files under `agent-logs/`.
- PR #686: CI test-and-build, verify and verify-xp-persistence passed on `67a30c2d`. Squash-merged as `67cf0674`.
- On main: "Build and publish GitHub Pages" run 50482254572 and "World 1 production verification" run 50482254628 passed.
- Read from `gh-pages` commit `6d1f9710`:
  - `version.json` is `67cf067`.
  - `index.html` has the guard's `note()`.
  - The landing entry and `landing-classic.js` both carry the `mg-tour-run` mark.
  - The game entry (`assets/index-BniFTZ7A.js`) carries the light tour (`liteTour`).
- No World 1 deploy: no server or shared file changed. World 1 `/healthz` at 11:40 UTC: `ok:true`, build `da3fcdd6dff6`, 0 players.
- Not checked after release:
  - The owner's iPad. Its next landing after a restart should frame the light tour and send a `landing-tour-restart` line to World 1's log.
  - The live site in a browser: monstergate.online is not reachable from this session.
- The rule suggestion in `agent-logs/failures.md` (11:25 entry, report line first for a bug on one device we cannot test) is waiting for the owner's answer; `agent-logs/team-workflow.md` is unchanged.


## 2026-12-19 — Release: character window layout on phones (#688)

- Owner said "Merge and publis[h]":
  - Merged latest main (#686, #687) into the branch first. Then `npm test` 2284/2284, build ok, server tests 282/282, smoke ok.
  - PR #688, squash-merged as 56c026af.
  - "Build and publish GitHub Pages" run 50483602502: success.
  - "World 1 production verification" run 50483602476: success.
  - CSS only: no edge function or World 1 (Render) deploy needed.
  - Live site not fetched (this session's network blocks monstergate.online). Open pages pick up the new build on reload.

## 2026-12-19 — Approved rule: bugs on one device we cannot test
- Request: "Add the rule", answering the suggestion in `agent-logs/failures.md` (11:25 UTC entry), made after three failed fixes for the owner's iPad landing.
- `agent-logs/team-workflow.md` has a new section, "Bugs on one device we cannot test": the first fix sends a report line to World 1's log saying what that device did, and no cause is named until that report has been read.
- `agent-logs/failures.md`: the owner's approval recorded under that entry.
- Docs and logs only: no game, server or database change, so no World 1 deploy.

## 2026-12-19 — Windward fishing vessels and piers rebuilt in detail (#693, Pages published)
- Request: "Improve on the fishing vessels 3D render details as well as the docks next to them".
- Before: the two boats at Windward Haven were a brown cylinder under a flat sail, the three piers were one plank-coloured box each on square posts, and the charter vessel at the fishing grounds was the same cylinder stretched 2.2 times under a bare deck box.
- Change (branch `claude/gifted-ptolemy-eb2tua`):
  - New `src/world/windwardModels.js`: voxel models built like the rest of the world's.
    - Fishing cutter: planked hull with sheer, boot stripe, rubbing strake, bulwark, cap rail and scuppers; planked deck; wheelhouse with lit windows, door, stove pipe, life ring and side lights; mast, boom, gaff, shrouds and forestay; hatch, windlass, anchor, fish crates, lobster pots, net heap, keg, marker buoys, fenders. Moored (sail furled, a net drying from the forestay) or under sail. Three paint schemes.
    - Charter vessel: 47 m hull with a level working deck, raised foredeck and quarterdeck, cabin bulkhead with door, windows and stairways, wheel and binnacle, two masts with furled sails, ratlines and a crow's nest, hold hatch with the catch on it, net winch, rod racks, buckets and lanterns along the rails.
    - Pier lengths (6 m): uneven planks with nail heads and gaps, stringers, piles with weed and barnacles at the waterline, cross braces, rope rails; berth lengths with bollards, a ladder and fenders; a lamp head at the seaward end and a lamp arch at the landward end.
    - Mooring lines, a tender, lobster pot stacks, fish crates, net racks, rope coils.
  - `src/world/fishingVillage.js`: each pier is laid from seven lengths over the same three walkable rectangles; three cutters lie alongside their berths with lines to the bollards; two tenders; goods on the planks (solid) and two net racks on the strand; six lamp lights.
  - `src/world/fishingCharterDen.js`: the den stands the charter vessel so her working deck is the walkable rectangle at the same height. The hatch, winch, crate stack and mainmast are solid. The den's lights are her rail lanterns. Its map shows the hull.
  - `src/world/voyageStage.js`: the crossing sails the same blue cutter (sails set); the moored boat at Windward and the boat at the grounds are the fleet's cutters; Windward's pier in the scene is laid from the same pier lengths.
  - No server change: pier rectangles, the charter deck, fishing stands, the arrival spot and Captain Mera's spot are where they were.
- Verification (2026-12-19, this branch):
  - `npm run build`: ok. `npm test`: 2290/2290 (new `tests/windward-fleet.test.js`, 6 tests). `node server/scripts/smoke.mjs`: smoke ok. `node tests/quest-check.mjs`: exit 0.
  - Browser (Chromium, dev guest, High quality; `agent-logs/windward-shots/shots.mjs`): the village, the booked crossing (`startVoyage` returned true, the hunter arrived on the charter deck at y 1.40) and the charter deck were photographed at noon. Pictures in `agent-logs/windward-shots/`: `before-*.jpg` and `day-*.jpg`.
- Not checked:
  - Walking round the goods on the piers and the gear on the charter deck by hand (the rectangles are tested, the walk was not driven in a browser).
  - Two clients side by side: these are world models built the same on every client, with no per-player state.
  - Frame rate or memory on a tablet. The three cutters and the charter vessel add about 0.5 million vertices to the world's models.
  - The lamps at night after the last changes (an earlier dusk run showed them lit).
- Deployment: not published. No World 1 deploy needed.

## 2026-12-19 — Inventory window layout on phones
- Task: give the Inventory (bag) window the same phone layout fix as the character window.
- Change (src/style.css, src/ui/bag.js):
  - Phone on its side (`max-height: 520px`, touch): small gold line and a thin capacity bar; the "Click an item…" hint is hidden (it spoke of hovering), but the hotbar "Choose an item to place in slot N" hint stays (new `assign` class); the five bag tabs sit in one row of small 7px tabs with the sort select beside them; slots are packed 46px cells instead of six stretched columns. Under 720px wide the tabs wrap into rows of three.
  - Portrait: gold line and sort select share the top row, tabs wrap in two rows sized to their labels, packed 52px slots, the hover hint is hidden on touch.
- Verification (touch Android emulation, DPR 2, full bag of 40 items): no overlaps and nothing outside the card at 1000×450, 844×390, 740×360, 667×375, 390×844 and 360×740. At 1000×450 all 40 slots show in two rows plus three without scrolling (was about four rows visible and the body scrolled 621 vs 364). Screenshots checked by eye.
- `npm test` 2296/2296, `npm run build` ok, server tests 283/283, `node server/scripts/smoke.mjs` ok.
- Not merged or published yet: waiting for the owner's say-so.
## 2026-12-19 — Release: bound or tradeable toggle (#694)

- PR #694 squash-merged as `769d8185` after `test-and-build`, `verify` and `verify-xp-persistence` passed on head `11345e48`. The branch had main (`e7323116`) merged in first; after that merge: `npm test` 2290/2290, build ok, persistence 62/62, smoke ok.
- Pages: `build-and-publish` and `verify` passed on `769d8185`; gh-pages `ed673216`; `version.json` reads `769d818`.
- World 1: Render deploy `dep-dcj7ggjl550s73bujff0` triggered; `/healthz` reports build `769d81856bd7`.
- Admin edge function: live version 39 (updated 12:27:17 UTC, a minute after the merge, not by this session) matches the repo byte for byte in all nine files, `statBounds.js` with `cleanBound` included. No redeploy was needed.
- Not checked live: monstergate.online itself, and a save through the live admin page (both not reachable from the sandbox).

- Release (2026-12-19):
  - Branch merged with main first (both logs only had new entries at the end; both kept). After the merge: `npm test` 2290/2290, `npm run build` ok.
  - PR #693: CI test-and-build and verify passed on `92f1ce14`. Squash-merged as `47c2f666`.
  - On main: "Build and publish GitHub Pages" run 50487046657 and "World 1 production verification" run 50487046878 passed.
  - #694 (Admin Balance page) merged right after, so the live build is `769d818`, which includes `47c2f666`.
  - Checked on `gh-pages` commit `ed673216`: `version.json` is `769d818`; `play/index.html` loads `assets/index-DGg0-0sf.js`, which holds the new cutter and pier code (`cutterSet`, `windwardPier`).
  - No World 1 deploy: no server change.
  - Not checked after release: the live site in a browser (monstergate.online is not reachable from this session).

## 2026-12-19 — iPad: landing remembers the full-tour crash; game reports restarts and offers Low (published as #697, release below)
- Requests: "Yes, make it remember and start light, then merge and publish" and "Also now when I go to enter world 1 it crashes and starts the monster gate play page loading screen again".
- Evidence read first (World 1 client-error log, owner's iPad, Brave, iPadOS 18.7, portrait 834x1194, pixel ratio 2):
  - `landing-tour-restart` at 11:48:50 and 11:49:57: stage `live`, full tour, 3 s after it went live.
  - 12:03:44: `live`, 2 s.
  - 12:09:45: `loading`, 56 s.
  - No light-tour restart reported.
  - Cause for the landing: the full tour at High restarts the tab on this iPad (confirmed by those reports).
  - The game page: no report at all. Its boot marker is cleared at the first title frame, so a restart while entering the world was never seen. Cause there: unknown, not named (rule "Bugs on one device we cannot test").
- Change (branch `claude/ipad-crash-memory-1797682417`):
  - `src/site/tour.js`: a full-tour restart is remembered in localStorage (`mg-tour-heavy`, for 30 days), so later visits start the light tour from the first load.
  - New `src/systems/playRun.js` and `src/main.js`: the game page marks its stage in sessionStorage (`mg-play-run`: boot, title, entering, world every 10 s) with quality, pixel ratio, canvas size and the renderer's texture, geometry and draw-call counts. `pagehide` clears it.
  - A page that finds the mark reports `play-restart` to World 1.
  - After a restart while entering or in the world, the title screen offers "Use Low graphics" or "Keep my graphics". Only the player's tap changes the preset (chooseBootQuality's rule that a crash never lowers graphics by itself is kept).
- Verification (2026-12-19, this branch):
  - `npm run build` ok. `npm test` 2289/2289 (new `tests/play-run.test.js` 3, `tests/tour-restart.test.js` now 9). `cd server && npm test` 282/282. `node server/scripts/smoke.mjs` ok. `node tests/quest-check.mjs` exit 0.
  - Browser (Chromium as an iPad, frozen build; `agent-logs/ipad-landing/memory-check.mjs`, output `memory-check-run.txt`), 9/9 passed:
    - Remembered device: light tour from the first load, no report.
    - Normal game load: title marked with renderer counts, no offer, no report; pagehide clears the mark.
    - After a restart while entering: offer shown (`crash-offer.jpg`), `play-restart` report with stage and counts, quality still High until the tap; the tap sets and saves Low.
- Not checked:
  - A real iPad.
  - Entering World 1 in the browser check (it needs a signed-in member account). The `entering` and `world` marks are pinned by unit tests only.
  - Whether Low keeps World 1 running on the owner's iPad.
- Deployment: not published yet. No server change.

## 2026-12-19 — Release: Inventory window layout on phones (#700)
- Merged #700 (squash 4c58191f) to main after merging the latest main into the branch and re-running checks: `npm test` 2301/2301, `npm run build` ok, server tests 283/283, `node server/scripts/smoke.mjs` ok.
- What players get: on phones the Inventory window has a small gold line, one row of small tabs with the sort menu beside them (two rows when upright or narrow), and packed slots so a full bag shows without scrolling on a phone on its side. The hover hint is hidden on touch; the hotbar placing hint still shows.
- Publishing: watched the "Build and publish GitHub Pages" and "World 1 production verification" runs for 4c58191f: Pages run 50491147197 success, World 1 run 50491147194 success.
## 2026-12-19 — Release: iPad crash memory, game restart report and Low offer (#697)
- Request: "Yes, make it remember and start light, then merge and publish".
- Rebased onto main `cf12f8d6` (#693, #694, #695; the log files conflicted, both sides kept).
  - Re-verified: build ok, `npm test` 2301/2301, `cd server && npm test` 283/283, smoke ok, quest check exit 0.
  - CI test-and-build, verify and verify-xp-persistence passed on `0e03cbfe`.
- Squash-merged as `ec807423`.
- On main: "Build and publish GitHub Pages" run 50490280996 and "World 1 production verification" run 50490281012 passed.
- Read from `gh-pages` commit `884f6636`:
  - `version.json` is `ec80742`.
  - `play/index.html` has the `crash-note` offer.
  - The game entry carries `mg-play-run`, and `landing-classic.js` carries `mg-tour-heavy`.
- No World 1 deploy: no server change in #697. World 1 `/healthz` at 13:05 UTC: `ok:true`, build `769d81856bd7`, 0 players.
- Not checked after release:
  - The owner's iPad. The next restart on entering World 1 should send a `play-restart` line to World 1's log and show the Low offer on the title screen.

## 2026-12-19 — Orc Warrior and Orc Warlock
- Request: "We need to add a orc warrior and a orc warlock to the game use the orc scout as reference".
- Branch `claude/orc-warrior-warlock-1797676484` (from main `da3fcdd6`, main `769d8185` merged in). Not merged, not published, not deployed.
- What was added:
  - Models (`src/entities/orc.js`), on the scout's rig and parts. The scout's meshes are unchanged (same geometry fingerprint before and after).
    - Warrior: horned iron helm, spiked pauldrons, breastplate with red claw marks, greaves, a war horn and a great axe held in both hands.
    - Warlock: hooded violet robe, beast-skull shoulders with fel-lit eyes, a lit fel rune, and a ram-skull staff with a fel flame. The fel fire grows in the free hand while it casts.
    - Both stand with their weapon held when still: in the codex, on the landing page and at rest.
  - World 1 (`server/content.js`):
    - Warrior: level 6, 70 hp, 6 dmg, speed 2.5.
    - Warlock: level 6, 46 hp, 5 dmg, speed 2.4.
    - Posts at the end of the camp lists: Brookside 1 warrior and 1 warlock; Ashfang, Emberjaw and Sandtusk 2 warriors and 1 warlock each. Ground sampled from the built world; `server/roam-spots.js` regenerated (11 new entries, nothing else changed).
  - The warlock's ranged attack (`src/data/orcWarband.js`, `server/world.js`):
    - It casts from 9 lengths: 0.8 s windup, then rest.
    - World 1 aims at where the hunter stood and sends the point to every screen (`aim` in monsterView while it throws).
    - The bolt lands after its flight time, only on a hunter still in its path, so a step aside or a roll dodges it.
    - Every screen draws the same look-only `felbolt` (`src/systems/skillfx.js`) to that point.
  - The warrior's attack plays as the scout's (`serverAnim.js`).
  - Solo play: both have their own fight and pose (`src/entities/monsters.js`) and join the Brookside and Casindora solo camps.
  - Content:
    - Codex entries, and ledger names (`supabase/functions/_shared/ledger.js`).
    - `MONSTER_MIN_LEVEL` 5 for both.
    - The act 9 Sandtusk step now counts any orc ("Defeat 15 orcs at the raider camps"). The step id and count are unchanged, so hunters already on it keep their count.
  - Loot: bones, gold and XP by level only. No gear drops yet.
- Tests:
  - New `tests/orc-warband.test.js` (4): models, codex and World 1 wiring, the bolt's path, and the look-only bolt on a World 1 screen.
  - New `server/tests/orc-warlock.test.js` (3): it throws from range with the aim sent, hits a hunter who stays, misses one who steps aside, and the camps' posts and roam spots.
  - `tests/casindora-settlements.test.js` updated for the camp spawn list.
- Verification on the merged tree (12:40 UTC):
  - `npm test` 2303/2303.
  - `npm run build` ok.
  - `node server/scripts/smoke.mjs` ok.
  - `node tests/quest-check.mjs` exit 0.
  - Persistence not affected, so `npm run test:persistence` not run.
- Browser check, two clients (Ann, Bea) on a local World 1 (`w1play.mjs` in the session scratchpad):
  - The world ran in the script's own process. Cloud and Gate Pass calls were answered inside the browser, so nothing reached the live service.
  - Both screens showed the same warrior and warlock (same server ids, `orcHand` weapons) and 6 scouts at Brookside.
  - Both screens drew the same 13 fel bolts, look-only, aimed at the same points (Ann's spot first, then Bea's).
  - World 1 landed warlock (13), warrior (16) and scout (8) hits on both hunters. A screenshot shows the bolt bursting on Bea.
  - Core loop on World 1 at 2.5 fps (software rendering, so the game runs slowly): W moved Ann, Space rolled her, J started an attack.
  - Solo debug play: the warlock went chase, windup, cast and recover, and its real bolt hurt the hunter. The warrior went chase, windup, bite and recover, and knocked the hunter back.
  - Model renders checked in rest, windup and strike poses.
- Deviation from "Long browser checks": the runs served the working tree on Vite with HMR on, not a frozen copy. No source was edited during a run and runs went one at a time; no reload happened.
- Not checked: quest progress and the village by hand (the quest walk test covers the act 9 step), real GPU browsers, phones, live World 1.
- Publish needs, when asked: Pages, a World 1 Render deploy (server and shared `src/data` changed), and the admin edge functions for the ledger names.

## 2026-12-19 — Orc weapons held the right way round
- Request: "It looks like the orcs are holding their weapons facing the wrong direction make sure all the weapon types are being held properly".
- Branch `claude/orc-warrior-warlock-1797676484`. Not merged, not published, not deployed.
- What was wrong, from side renders:
  - The scout's cleaver lay flat to the front, so it struck with its flat, not its edge.
  - The warrior's great axe hung head-down under his fist and was held out like a spear, so it read as upside down.
  - The warlock's staff was already upright, with the skull facing forward.
- Fix:
  - `GRIP` in `src/entities/orc.js` sets each weapon in the fist (`turn`) and the fist's bend at rest (`wrist`).
  - The cleaver is turned edge to the front. The axe is turned head up out of the top of the fist, bit forward. The staff is unchanged.
  - The warrior's wrist now moves with the chop (`monsters.js`): upright at rest, cocked back over the shoulder in the windup, thrown out in line with the arm as it comes down, so the bit lands in front of him.
  - Every screen runs the same animation, so World 1 players all see the same grip.
- New test in `tests/orc-warband.test.js`: the cleaver's edge faces forward and its point down; the axe head is above the fist with the bit forward, and low in front at the end of the chop; the staff stands upright.
- Verification:
  - `npm test` 2304/2304.
  - `npm run build` ok.
  - `node server/scripts/smoke.mjs` ok.
  - Renders at rest, windup and strike: axe behind the head with the bit up, then down in front bit first; cleaver overhead point up, then forward-down edge first.
  - Solo browser check on a dev server with HMR and file watching off: the warrior's wrist ran 1.5 (chase), 1.26 (windup), 2.85 (bite), back to 1.5 (recover). The hunter was hit twice. No page errors.
- Not checked: live World 1, real GPU, phones.

## 2026-12-19 — Belt potions tradeable on the Exchange and in trades
- Request: "Anything that is not so bound should be tradeable on the exchange".
- Audit: gear, monster parts and bag goods already follow the Bound or tradeable sheet. The only unbound items that could not change hands were the two belt potions (Small Health Potion, Spirit Philter), kept in the save's `stock` map rather than goods. The knife, Teleportation Tome, journal tools, the session hotbar kit (stones, torches) and debug or session goods stay never-tradeable, as before.
- Change:
  - New Exchange and trade kind `stock` (`src/data/market.js`: `STOCK_IDS`, `STOCK_MAX` 99; a Potions category). A lot or trade row holds at most 99, a full belt.
  - World 1: `vaultOf` shows the belt; the memory store, trade swap and crypto delivery handle the `stock` bag with a 99 cap.
  - Database: `supabase/migrations/20261219120000_exchange_belt_potions.sql` adds `market_bag`, `market_bag_cap` and `market_cap`, widens `market_listings_kind_check`, and redefines `market_list`, `market_buy`, `market_buy_quoted`, `market_cancel`, `market_collect`, `market_crypto_settle` and `trade_apply` from their live bodies to use them. Not applied to the live database yet.
  - Client: `marketTake`/`marketGive` move belt potions (`marketBelt`); the Exchange Sell list, trade window and pictures include them.
  - Admin Balance, Bound or tradeable: a Potions tab; `bound.stock` is kept by `cleanBound` (`statBounds.js`, shared with the admin edge function) and applied by `applyBound`.
  - Fix found on the way: World 1's save rules dropped a potion count of 0, so a hunter who emptied the belt was handed the 10 starting potions again on the next load. With selling that would mint potions. Zero counts are now kept (`normalizeStock` in `server/persistence/schema.js`).
- Verification:
  - `npm test`: 2316/2316 (one pinned offer shape in tests/trade.test.js updated). New: `tests/belt-potions-exchange.test.js` (6) and `server/tests/belt-potions-exchange.test.js` (1).
  - `npm run build`: ok. `npm run test:persistence`: 62/62. `node server/scripts/smoke.mjs`: ok.
  - Migration applied on a scratch Postgres over the Exchange migrations: listing, buying, the 99 cap (`market_full`, `market_invalid` for 100), cancel, expiry returns and a potion trade behave correctly; goods still list.
  - Two-client World 1 browser check (`agent-logs/belt-potions/exchange.mjs`): Ann listed 4 potions in the Exchange window (belt 10 → 6, record 6); Bea saw the lot under Potions and bought it (belt 3 → 7, gold 500 → 460, record the same); Ann's My listings shows 38 gold to collect. No page errors. Screenshots in `agent-logs/belt-potions/`.
  - Admin sheet (`agent-logs/belt-potions/admin.mjs`, stubbed admin function): Potions (2) tab, both tradeable by default; binding the Spirit Philter saved `{stock:{manapotion:true}}`; no sideways scroll at 390 wide.
  - Not checked: a crypto purchase of a potion lot end to end (covered only by the shared helper in SQL and the memory store).
- Publish needs: the migration applied to Supabase before the World 1 deploy, Pages, a World 1 deploy, and an admin edge function redeploy (`statBounds.js` changed).
- Commit and deploy status: squash-merged to main as `ad208dc1` (PR #708); Pages published (version.json `ad208dc`); World 1 deployed (`dep-dcj9o9btqb8s73bp7f90`, healthz build `ad208dc1a24d`); migration `exchange_belt_potions` applied live; admin edge function redeployed as v40 and all 10 files confirmed identical to the repo. Not tested end to end: a crypto purchase of a potion lot.
## 2026-12-19 — Release: Orc Warrior and Orc Warlock, and the orcs' weapon grip (#699)
- Owner said "Merge and publish".
- Merged main twice into the branch, as #697, #698 and #700 landed. Both times only the logs conflicted (new entries at the end, both kept). After the last merge: `npm test` 2309/2309, build ok, smoke ok, quest-check exit 0.
- PR #699: `test-and-build`, `verify` and `verify-xp-persistence` passed on `9a04a854`. Squash-merged as `ec2ccc78`.
- On main: "Build and publish GitHub Pages" run 50492621389 and "World 1 production verification" run 50492621316 passed.
- Not yet deployed (waiting for the owner):
  - World 1 on Render. Until then the live server spawns no warriors or warlocks. Players all see the same camps with scouts only, and the act 9 step still counts the scouts.
  - The `admin` edge function (live version 39, updated 12:27 UTC, before this merge). Its ledger names are for display only; until it is redeployed, the admin page shows new orc kills as "Orcwarrior" and "Orcwarlock".
- Not checked live: monstergate.online (not reachable from this session).
- Deploys, 2026-12-19, after the owner said "Yes deploy world one and the admin function" (and that these should be done automatically with "merge and publish/deploy" when needed):
  - World 1: Render deploy `dep-dcj8h7uk1f9s73aefom0` is live (13:39 UTC); `/healthz` reports build `08099bbfdebc`, which includes #699.
  - Admin edge function: no redeploy was needed. The note above was wrong: `supabase/functions/_shared/ledger.js` is imported only by the admin page (`src/admin/*`), which went out with Pages, not by any edge function. All nine files of live admin version 39 match main byte for byte.
  - Not checked live: the new orcs in a live World 1 session (needs a real sign-in).

## 2026-12-19 — Storage vault window layout on phones
- Task: give the storage vault (Storage Crate) window the same phone layout fix as the character and Inventory windows.
- Found and fixed a regression from #700: the Inventory phone rules also matched the vault's "Carried" grid (`fl-grid bag`), stacking carried items in a single column on touch phones. The rules are now scoped to `.bag:not(.fl-grid)` (logged in failures.md).
- Change (src/style.css), touch phones on their side (`max-height: 520px`) and upright:
  - help line 11px, compact search box, small 8px section titles, smaller type chips and storage tabs (46px), packed 44px item cells;
  - each side's items scroll on their own, so the search, chips and tabs stay in view; on a phone on its side the carried and storage columns stay side by side even under 760px wide; upright, each grid is capped at 30% of the screen so the storage box shows below the carried items.
- Verification (touch Android emulation, DPR 2, 44 carried items, 2 stored stacks, 2 tabs): nothing spills out of the window sideways at 1000×450, 844×390, 740×360, 667×375, 390×844 and 360×740; panel body fits at 1000×450 (364/364) and scrolls at most 15px on the other side-on sizes. The Inventory window re-checked at 1000×450 and 360×740: unchanged. Screenshots checked by eye.
- `npm test` 2309/2309, `npm run build` ok, server tests 286/286, `node server/scripts/smoke.mjs` ok.
- Not merged or published yet: waiting for the owner's say-so.
## 2026-12-19 — Rowboats and Pirate Shore piers rebuilt at full detail
- Request: "Improve the rowboats and Pirate Shore docks too".
- Cause of the old look: the jungle kit averaged these models down (`LODS`: piers by 3.2, the platform by 2, rowboats by 1.7), so rails were slabs and hulls were mush. Casindora's and Falenstine's boats were coarse 0.2–0.25 m voxel shells.
- Change (branch `claude/gifted-ptolemy-eb2tua`):
  - `src/world/windwardModels.js`: one shared `buildRowboat` (planked hull with a sheer strake, ribs, thwarts, stern sheets, rowlocks, shipped oars, coiled painter, bailer; `upturned`, `scale`, `lift`, `alongZ` options). `buildSkiff` now wraps it. `buildPierPiece` takes `lamp: ±1` (a lamp post on one side's pile). New `buildPierStage` (10 m railed fishing stage: nine piles, corner lamps, gutting table with the catch, crates and keg, rod rack, coil, pots).
  - `src/world/jungleShips.js`: `pierSegment` / `pierEnd` / `pierPlatform` are built from those at full detail, no longer through `setLod`. The old pier builders are removed (only `jungle.js` used them).
  - `src/world/jungle.js`: every other pier length carries a lamp on the side away from the berthed ship; light spots sit on the real lanterns (pier, pier head, stage corners). Colliders added for the stage's landward rails, table, crates, rod rack and pots. Dock rectangles, edge colliders and fishing stands are unchanged.
  - Rowboats everywhere: jungle coast and Pirate Shore (`buildRowboats`: one upright, one blue keel-up), Casindora fishing towns (`buildRowboat`, 5.6 m, along z), Falenstine strand (`buildBoat`, 6.7 m), Windward tenders.
- Cost: about 450k more vertices in the jungle kit (four pier pieces ~60k each, the stage 144k, two rowboats ~35k each). The stage was first built at 0.1 m voxels (218k) and cut to 0.125 m for that reason. Not measured on a tablet.
- Verification (2026-12-19, this branch):
  - `npm run build` ok. `npm test` 2304/2304 (run before the stage was coarsened and one plain pier variant dropped; after that only `tests/windward-fleet.test.js` was rerun: 9/9, three new tests). `node server/scripts/smoke.mjs` "smoke ok". `node tests/quest-check.mjs` exit 0.
  - After merging main (`5262d79e`): `npm run build` ok, `npm test` 2312/2312, smoke ok, quest-check exit 0.
  - Browser screenshots before/after in `agent-logs/shore-shots/` (dev guest, `shots.mjs`): both Pirate Shore piers, the fishing stage, both shore rowboats.
- Not checked:
  - Casindora's and Falenstine's boats in the browser (sizes pinned by unit test only).
  - The jungle-coast pier with the black ship (same code path as Pirate Shore).
  - Walking into the new stage colliders by hand; fishing from the stage.
  - Lamps at night. Tablet frame rate and memory.
- Release:
  - PR #704 CI (test-and-build, verify) passed on `6e4617c3`; squash-merged as `76aad7fb`.
  - Pages run 50495733499 and World 1 production verification run 50495733569 passed.
  - `gh-pages` commit `4f017d07`: `version.json` is `76aad7f`; the built chunk `assets/casindoraStream-DBHN97mE.js` holds the shared rowboat and pier code.
  - No World 1 deploy: no server change.
  - Not checked after release: the live site in a browser.

- Deployment: not published. No server change.

## 2026-12-19 — iPad: Low graphics offered in a pop-up, chosen by the player
- Request: "No the switch should always be done manually with a pop-up option fix this then merge and publish". Before that: "I did not have to tap low graphics button it is still looping once I hit world 1".
- Evidence (World 1 `[client-error]` reports, builds ec80742/ec2ccc7/08099bb, all High, dpr 2, 2388x1426):
  - `play-restart` at stage `entering` about 2 s after the World 1 tap (13:06, 13:26, 13:39 UTC).
  - `play-restart` at stage `boot`, during loading, after 19–45 s (13:25, 13:27, 13:35, 13:38).
  - `play-restart` at stage `title` after about 75 s (13:31, 13:34).
  - The #697 title-screen offer was never shown: it only followed `entering`/`world` restarts, and the next load's `boot` mark overwrote that stage.
- Change (branch `claude/low-graphics-popup-1797687938`):
  - Any restart of the game page now leaves an offer waiting on the device (localStorage `mg-low-offer`), unless the player is already on Low.
  - Before the game loads, a pop-up asks: "Use Low graphics" or "Keep my graphics" (`src/ui/lowGraphicsPrompt.js`). Nothing changes until the player taps. Low is saved as the player's own choice; Keep leaves graphics as they were. The offer is cleared either way.
  - Each answer sends a `low-offer` report (pick, stage, build) to World 1's log.
  - The title-screen `#crash-note` is removed. `chooseBootQuality` still never lowers graphics by itself.
- Verification:
  - `npm run build` ok. `npm test` 2311/2311. `cd server && npm test` 286/286. `node server/scripts/smoke.mjs` ok. `node tests/quest-check.mjs` exit 0.
  - Browser check (`agent-logs/ipad-landing/memory-check.mjs`, output `memory-check-run.txt`, picture `low-popup.png`), 12 checks passed: remembered light tour; normal load with no pop-up; restart while loading shows the pop-up before the game starts, Low tap gives quality low and saves it, both reports sent; a waiting offer answered Keep stays High; a Low player sees no pop-up.
- Not checked: a real iPad. Low is not yet proven to keep World 1 running there; the next `low-offer` and `play-restart` reports will tell.

## 2026-12-19 — Release: Low graphics pop-up after a restart (#707)
- Owner said "fix this then merge and publish".
- Rebased on main twice; both times only `agent-logs/progress.md` conflicted (both sides kept). After the first rebase: build ok, `npm test` 2314/2314, server 286/286, smoke ok, quest-check exit 0. The second rebase brought only a log commit.
- PR #707: `test-and-build`, `verify` and `verify-xp-persistence` passed on `2423bdf1`. Squash-merged as `7c545fb5`.
- On main: "Build and publish GitHub Pages" run 50498059001 and "World 1 production verification" run 50498058973 passed.
- gh-pages `1da53078`: `play/index.html` has no `crash-note`; the game entry `assets/index-BrF65UWE.js` has `mg-low-offer`. World 1 `/healthz` 200.
- No changes under `server/`, `src/data` or `supabase/functions/`: no World 1 Render deploy and no edge function redeploy needed.
- Not checked live: monstergate.online on a real iPad. Next: read the `low-offer` and `play-restart` reports after the owner tries again.

## 2026-12-19 — Release: storage vault layout on phones, carried grid fix (#711)
- Merged #711 (squash 5142f6a6) to main after merging the latest main into the branch and re-running checks: `npm test` 2314/2314, `npm run build` ok, server tests 286/286, `node server/scripts/smoke.mjs` ok.
- What players get: on touch phones the Storage Crate window is compact (smaller help, search, chips and tabs, packed items, each side scrolls on its own, side by side when the phone is on its side, storage box visible below carried items when upright). Fixes the #700 regression that stacked carried items in one column in the vault on touch phones.
- Publishing: Pages run 50499317378 success, World 1 verification run 50499317418 success. CSS only (src/style.css and agent-logs): no World 1 Render deploy or Supabase edge function redeploy needed.


## 2026-12-19 — Mage and rogue animation pass: feet, knees, arms, hands and weapons in every skill and chain
- Request: "go over all of the movement animations and skills for the mage and the rouge … arms are bending correctly legs are bending correctly torsos are leaning … hands and feet are also moving correctly".
- How it was reviewed:
  - `agent-logs/mage-rogue-anim/poses.mjs` played all 17 mage skills × wand, tome and dark staff, all 17 rogue skills, and the basic chain with each weapon. That makes 54 mage and 20 rogue moves, each frame-stepped in the real game. Each move got a front and a side contact sheet, plus joint, foot and weapon numbers for main and this branch.
  - `live.mjs` played the core loop with real key presses.
  - Evidence: `agent-logs/mage-rogue-anim/README.md` (per-move table) and `compare/` (10 before/after images).
- What was wrong on main:
  - Feet went through the floor in every rogue move (worst 22 cm, Vanish) and in 44 of 54 mage moves (worst 17 cm, Thunderclap's kneel).
  - Fists sat inside the chest: worst 14 cm (Kidney Shot), and in 19 mage and 9 rogue moves by more than 3 cm.
  - Once the feet were planted, the staff shaft went through the body in 15 mage moves, and weapons went under the floor (Ambush's dagger, the sword chain's finisher, Thunderclap's wand).
  - Feet also sank 6–10 cm at a walk and at a run (older than this branch).
- Changes (shared hunter rig, so remote hunters get the same fixes; camp figures and catalog portraits are static poses, so they are unchanged):
  - New `src/entities/hunterFeet.js`. Standing, casting or swinging, both feet stay on the floor whatever the stance. The hip rests on the longer leg and each knee bends or straightens until its foot is down. A knee raised on purpose, about 30 cm short of the floor, stays up. A thigh comes no higher than level with the hip. The ankle sits flat.
  - `player.js`:
    - On every grounded frame, the lower sole cannot pass through the floor, at a walk and at a run too. A hop, a leap and a roll still leave the ground.
    - The free hand is moved out of the chest (`clearFreeHand`).
    - The staff shaft is turned, by the smallest angle, so it misses the body, with the fist allowed out toward the hip (`clearStaffShaft`).
    - A held weapon stops at the ground instead of passing into it (`keepHeldOffFloor`).
  - Poses:
    - Stealth: cloak arm up, blade reversed and tucked back.
    - Vanish: cloak arm raised across the face, then the kneel.
    - Ambush and Death Mark: the plunge kept low, with the body behind it, stopping above the ground.
    - Kidney Shot: the hook kept out of the chest.
    - Crippling Poison: both hands up off the chest.
    - Thunderclap: the wand is not driven into the floor.
    - Sword and hammer chain finishers stop at the floor. These chains are shared with warriors and paladins; their spot check (Execute, Earthquake, Whirlwind, Avenger's Shield, Disenchant, greatsword chain) was clean.
- Results (worst frame, main → branch):

  | Class | Measure | main | branch |
  |---|---|---|---|
  | Mage | foot sink | 17.3 cm | 0.2 cm |
  | Mage | fist in chest | 11.2 cm | 6.0 cm |
  | Mage | shaft through body (main with feet fixed) | 14.7 cm | 0 |
  | Rogue | foot sink | 22.3 cm | 1.5 cm |
  | Rogue | fist in chest | 13.9 cm | 1.6 cm |
  | Rogue | weapon under floor (main with feet fixed) | 31.1 cm | 0 |
  | Walk / run | lower foot sink | 5.7–10.1 cm | 0.3–0.6 cm |

  - The mage's 6 cm is the left fist holding the staff in front of the chest.
  - The rogue's remaining 5 cm blade is the sword chain's backhand, shared with warriors.
- Tests: new `tests/hunter-feet.test.js` (6), `tests/hunter-clearance.test.js` (3) and a gait test in `tests/hunter-motion.test.js`, which fails on main (`sinks -0.056 … at speed 1.41`).
- Verification (this branch, 2026-12-19):
  - `npm run build`: ok.
  - `npm test`: 2322/2322 after merging main `76aad7fb` (2319/2319 on `08099bbf`, 2287/2287 before the first rebase).
  - `node server/scripts/smoke.mjs`: smoke ok, before and after the rebase.
  - Live check (`live.mjs`) as a mage and as a rogue in Oakhollow: idle, walk, turn, stop, sword chain, roll and first skill ran with no page errors, and the lower foot stayed within 1 cm of the floor. The chain finisher's leap leaves the ground on purpose. The same numbers on main showed the walk and attack sinks.
  - Not run: `npm run test:persistence` (no persistence change).
  - Not checked by hand: quest progress and village interactions. This change touches only pose code (`player.js` pose and arm rig, `hunterArms.js`, `hunterFeet.js`, `skillPoses.js`, `attackCombos.js`); the unit suite covers those systems.
  - Not checked: other classes' every skill, mounted riding, a real phone.
- Failures and retries: `agent-logs/failures.md`, "Mage and rogue animation pass" (9 iterations). Its reflection proposes one rule for owner approval; not applied.
- Commit and PR: branch `claude/mage-rogue-anim-1797679011`, see `git log`. Deployment: not published (waiting for "merge and publish"). Client only; no World 1 or admin change.


## 2026-12-19 — Item drops for the Orc Warrior and the Orc Warlock (not yet published)
- Request: "Add item drops for the orc warrior and warlock any weapons or armor should be a very low chance".
- Branch `claude/orc-drops-1797688381`. Not merged, not published, not deployed.
- Drops (`src/data/catalog.js`), all items the game already has, plus the bones every monster leaves:
  - Orc Warrior: Iron ore 55% (1 to 2), Coal 30% (1 to 2), Iron bar 10% (1).
  - Orc Warlock: Faint Essence 50% (1 to 2), Coal 25% (1), Lesser Essence 8% (1).
- Rare weapons, 1% each (`GEAR_DROPS` in `src/data/knights.js`). Found only, not forged. No armor drops.
  - Warband Greataxe (`orcgreataxe`): two-handed axe, 20 damage, Strength 6. Proc "Warcry": bonus damage and a brief stun.
  - Fel Skull Staff (`felskullstaff`): war staff, 14 damage, Strength 6, throws fel bolts. Proc "Fel Burn": bonus damage and a burn.
  - Models in `src/entities/weaponsOrc.js`, made to match what the orcs carry; icons in `src/ui/icons.js`; swing trail for the axe.
- World 1 rolls these from the same tables, so nothing in `server/world.js` changed. `server/persistence/rewardGear.js` and a new migration (`20261219140000_world_reward_orc_warband_gear.sql`) add the two ids to the gear World 1 may grant. The migration changes nothing else in `grant_world_reward`.
- Tests:
  - `tests/orc-drops.test.js` (4): drop tables, the two weapons, models, and the migration diff.
  - `server/tests/orc-drops.test.js` (4): on a local World 1, a lucky kill leaves the goods and the weapon and looting grants them; an unlucky kill leaves only bones; a roll just over 1% pays goods but no weapon.
  - `tests/ice-den.test.js` now reads the new migration as the newest grant list.
- Verification: `npm test` 2317/2317, `npm run build` ok, `node server/scripts/smoke.mjs` ok, quest-check exit 0.
- Browser, solo debug guest on a dev server with HMR and file watching off: both weapons equipped and showed in the hand and on the hotbar; the axe swung; the staff fired two `felbolt` shots; no page errors. Model renders checked beside the Yeti King axe and the Grandiose staff.
- Not checked: a real drop on the live World 1, the procs firing in a browser, real GPU, phones.
- Publish needs: Pages, the database migration, and a World 1 Render deploy (shared `src/data` and `server/persistence` changed). No edge function change.

## 2026-12-19 — Release: mage and rogue animation pass (#705)
- Request: "Merge and publish and it's release notes".
- PR #705 had to be brought up to date four times, because other sessions appended to `agent-logs/progress.md` and `failures.md` on main while it waited (each time a log-only conflict, both sides kept; the last merge also took main's vault-layout CSS from #711).
  - The code under test never changed between those merges.
  - CI `test-and-build` and `verify` passed on `1d4ad331` and on `d7ae53f8`. `verify-xp-persistence` did not run for this PR.
  - The final head `4cf2b97b` was merged right after pushing, without waiting for its own CI, to stay ahead of the next log commit.
    - What ran on that head: before pushing the earlier merge, local `npm run build`, `npm test` 2322/2322 and `node server/scripts/smoke.mjs` ok.
    - What did not run on that head: CI. Its only difference from the CI-verified `d7ae53f8` is main's #711/#712 (the CSS-only vault layout and its log entry), which passed their own CI.
- Squash-merged as `5cffd936`.
- On main:
  - "Build and publish GitHub Pages" run 50500050424: success.
  - "World 1 production verification" run 50500050401: success.
- Read from `gh-pages` commit `5672eb7e`: `version.json` is `{"build":"5cffd93"}`.
- No World 1 deploy and no admin function change (client-only change; nothing under `server/` or `supabase/`).
- Not checked after release:
  - monstergate.online itself (not reachable from this session).
  - A real device.
  - The animations on the live build: the browser checks were run on the branch.
- Owner follow-ups:
  - AGENTS.md rule proposed in `failures.md` ("grep `tests/` for a skill id before changing a pose"): waiting for approval, not applied.
  - PR #684 (fishing vessel) is still open and unmerged; main gained related Windward fleet work (#693, #704), so it may need updating first.

## 2026-12-19 — Forge window layout on phones
- Task: give the Forge window the same phone layout fix as the character, Inventory and vault windows.
- Change (src/style.css), touch phones, scoped to `.cf-forge` so the Smithy and Fletching windows (which share the `cf` styles) are untouched:
  - short blacksmith header and Smithing badge; the six category tabs small (7px) and in one row on a phone on its side, rows of three upright;
  - search and the Source / Show / Order selects in one row on its side without the small labels (the labels stay for screen readers), two rows upright;
  - smaller cards; on its side the list and the detail sit side by side and each scrolls on its own, so the header, tabs and filters stay in view.
- Verification (touch Android emulation, DPR 2): nothing spills out of the window sideways at 1000×450, 844×390, 740×360, 667×375, 390×844 and 360×740. On its side the panel body scrolls at most 13px (was 723 vs 364 at 1000×450, with the list and detail cut off below the filters). Screenshots checked by eye.
- `npm test` 2339/2339, `npm run build` ok, server tests 291/291, `node server/scripts/smoke.mjs` ok.
- Not merged or published yet: waiting for the owner's say-so.
## 2026-12-19 — Release: Orc Warrior and Orc Warlock item drops (#709)
- Owner said "Merge publish and deploy if necessary".
- Main moved three times while the checks ran (#704/#706, #707/#710, #705/#711/#712), so the branch was merged with main four times; each time only `agent-logs/progress.md` conflicted (new entries at the end, both kept). After the last merge: `npm test` 2322/2322 on the earlier round and 2332 pass on the last, build ok, smoke ok.
- PR #709: `test-and-build` and `verify` passed on the final head. Squash-merged as `1551eca4`.
- On main: "Build and publish GitHub Pages" run 50501005133 and "World 1 production verification" run 50501005167 passed.
- Database: migration `world_reward_orc_warband_gear` applied to the Supabase project (no newer migration touched `grant_world_reward`; the only newer one applied was `exchange_belt_potions`, unrelated). It adds `orcgreataxe` and `felskullstaff` to the gear World 1 may grant.
- World 1: Render deploy `dep-dcj9n7uq1p3s73fng9b0` on `d9ad4a37` (includes `1551eca4`) is live; `/healthz` reports build `d9ad4a3776b6`.
- No edge function change.
- Not checked live: a real drop on World 1 (1% weapon rolls, so a live check needs many kills), and monstergate.online itself (not reachable from this session).

## 2026-12-19 — Fishing vessel PR #684 closed without merging
- Request: "Merge and publish the fishing vessel PR updated if necessary". Outcome: closed, not merged, at the owner's decision. Supersedes the "#684 is still open" follow-up in the release note for #705.
- What #684 was: a voxel trawler (`src/world/fishingVessel.js`) for the charter boat, the Windward Haven moored boats and the crossing, written before #693 and #704 were on main (branch `claude/fishing-vessel-model-1797677517`, last head `978c09ec`; CI had been green, 2275/2275 tests, build and smoke ok).
- Why it was not merged:
  - Main had since gained its own fleet for the same three places: #693 (Windward fishing cutters, charter vessel, piers; `src/world/windwardModels.js`, `tests/windward-fleet.test.js`) and #704 (rowboats and Pirate Shore piers at full detail).
  - A trial merge of main into the branch conflicted in `src/world/fishingCharterDen.js` (1 block), `src/world/fishingVillage.js` (3) and `src/world/voyageStage.js` (2). The two designs differ (main: a 47 m vessel with its own walkable-deck data and lamps; #684: a 44 m trawler with a 10 × 29 m deck), so either side winning would have replaced the other's work. `agent-logs/progress.md` merged without a conflict that time.
  - Side-by-side screenshots (main's `agent-logs/windward-shots/` against #684's `agent-logs/vessel-shots/`; different camera angles, shot by different sessions) showed main's boats as the more detailed: rigging, nets, ladders and full piers, where #684's boats sat on the old plain piers.
  - The question went to the owner, with the images, with three options: close #684, merge it over main's boats, or leave it open. The owner chose to close it.
- Done: a comment on the PR saying why, then the PR closed. The merge was aborted with nothing committed. No code change, no deploy, no World 1 or edge function change.
- Left in place: the branch on GitHub, with the model and `agent-logs/vessel-shots/`, in case a piece is wanted later.
- Not done: the comparison images were shown in chat and are not committed.
- Also checked at the same time: #705 (animation pass) changed only `src/entities/{attackCombos,hunterArms,hunterFeet,player,skillPoses}.js`, and nothing under `server/` or `supabase/` imports them, so no World 1 or edge function deploy was due for it.

## 2026-12-19 — Release: Forge window layout on phones (#716)
- Merged #716 (squash ce4b14cf) to main after merging the latest main into the branch and re-running checks: `npm test` 2339/2339, `npm run build` ok, server tests 291/291, `node server/scripts/smoke.mjs` ok.
- What players get: on touch phones the Forge window is compact (short blacksmith header, small category tabs in one row on a phone on its side, filters in one row, smaller cards, list and detail scroll on their own side by side). The Smithy and Fletching windows are unchanged.
- Publishing: Pages run 50505572221 success, World 1 verification run 50505572180 success. CSS only (src/style.css and agent-logs): no World 1 Render deploy or Supabase edge function redeploy needed.

## 2026-12-20 — Smithy and Fletching windows layout on phones

- Task: "The smithy and fletching windows need the same phone layout fix".
- Change (src/style.css only): new block "The Smithy and Fletching on a phone", scoped to `body.touch .panel-card :is(.cf-smelt, .cf-fletch)` under `(max-height: 520px), (max-aspect-ratio: 1/1)`.
  - Compact header, tabs, stock chips, metal/arrow type cards, wood picker and recipe chips (recipe chips laid out in a row).
  - On phones the Smelt/Make buttons are no longer sticky. Before, they sat on top of the recipe chips; now they come after them.
  - Bows filters in one row with visually hidden labels (still read by screen readers). The "Clear filters" button gets `flex: none`, because a shared button rule had stretched it to 140px tall.
  - Narrow landscape keeps the picture and details in two columns.
- Body scroll (scrollHeight/clientHeight), before → after:
  - smithy 1000×450: 658/364 → 364/364 (fits); 390×844: 975 → 647; 844×390 367/304; 667×375 382/291.
  - fletching 1000×450: 710/364 → 386/364; 390×844: 1308 → 839; 844×390 389/304; 667×375 456/291.
  - bows 844×390 331/304; 667×375 316/291 (Clear filters button 140px → 32px).
  - No sideways spill except the smithy ore row, which is meant to scroll sideways.
- Verification: `npm test` 2339 pass, 0 fail; `npm run build` ok; `cd server && npm test` 0 fail; `node server/scripts/smoke.mjs` ok (two clients, move + chat in sync, /healthz ok). Screenshots reviewed at 1000×450, 844×390, 667×375, 390×844 and 360×740.
- Deploy: none needed (CSS only). Not merged yet.

## 2026-12-20 — Migration file versions renamed to match the live database
- Cause: the Supabase Preview check failed with "Remote migration versions not found in local migrations directory". The MCP `apply_migration` tool stamps the apply time as the version, so the live database recorded `exchange_belt_potions` as `20261219142736` and `world_reward_orc_warband_gear` as `20261219145836`, while the repo files carried `20261219120000` and `20261219140000`.
- Change: renamed the two files to the live versions and pointed the two tests that read the Orc warband file at the new name. No SQL changed. The two entries above that name the old file names are left as written.
- Verification: `npm test` 2339 of 2339 pass. Deploy status: nothing to deploy (filenames and tests only).
## 2026-12-20 — Release: Smithy and Fletching windows on phones (#720)

- Merged #720 (squash 482273a5) into main.
- "Build and publish GitHub Pages" on 482273a5: success.
- "World 1 production verification" on 482273a5: success.
- Deploys: none needed. The change is CSS only (src/style.css); no `server/`, shared `src/data` or Supabase edge function changed.
## 2026-12-19 — Ranger beta-test fixes (12 items)
- Request: fix the Ranger beta report without altering player saves or inventories; verify each fix and run build/tests before deploying.
- Branch `claude/nice-gates-cvllk8`. Not merged, not published, not deployed.
- 1. World 1 "No hunter slots" with a new hunter, and the card's endless spinner:
  - Cause: a World 1 `characters` row whose hunter was deleted from the cloud roster kept its slot, and nothing showed or freed it.
  - Fix: when a join would fail with `slot_limit`, World 1 reads the account's roster (`hunter_accounts.progress.roster`, as it already does for gear), retires the rows whose names are not on it (plus any hunter of the account online now), and tries the create once more (`createJoining` / `retireOrphanHunters` in `server/world.js`).
  - Retiring only sets `retired_at` (new nullable column, migration `20261219160000_world1_retire_orphan_hunters.sql`): name, state, gold and items are untouched; retired rows are not counted or listed. A hunter restored to the roster later is revived by `create_character`, under the same slot check as a new hunter, so a slot cannot be gained by cycling the roster. No readable roster: nothing is retired.
  - The hold card's spinner now shows only while something is retrying (joining, reconnecting, the full queue); hidden on "No hunter slots" and "World 1 down" (`holdSpins` in `src/net/worldHold.js`, plus CSS).
- 2. Heartseeker: the arrow carries `power × 1.8` with `crit: true` (the projectile handler does not roll or multiply a crit again); its mark is 0.7 with Kill Shot, else 0.5.
- 3. Pack Tactics multiplies `mods.ranged` as well as `mods.melee` (×1.4).
- 4. `returnToCharacterSelect()` calls the new `clearHuntWorld()`: `clearSkillWorld` (pets, Toxic Cloud, Blightstorm, Rain of Arrows, arcs), arrows in flight removed without splash, the target dropped, and a hunt epoch so a cast waiting on its release beat (`atRelease`) never fires on the next hunter.
- 5. Target frame: cleared on death and on respawn; a damage-over-time tick on a fainted hunter's foe no longer re-acquires it.
- 6. Venom Coating melee hits go through `applyPoison()`; Paralytic Toxin's slow lasts as long as the poison, Concentrated Venom's +2 s included.
- 7. The Wild Hunt: 90 s with Loyal Companion, 60 s without.
- 8. First-run tutorial card: bottom centre above the hotbar with a mouse and keyboard, under the zone banner on touch screens.
- 9. "Unlock Slot · $5" stays on one line (was two squashed lines at 1440×900).
- 10. The creation sheet's fold button ("−") is hidden in the wide desktop layout; the title is centred.
- 11. Creation preview: a bow-carrying hunter turns 0.8 rad toward the bow side so the bow's curve and string show (it was edge-on). Other weapons stay face-on.
- 12. `/play/` no longer probes the old github.io save bridge on every load (`LEGACY_AUTO_HOP = false`; the `#mgimport=` path and Settings → Import old saves remain). The latin Press Start 2P woff2 is preloaded from `play/index.html` (same hashed asset the CSS uses).
- Tests added: `server/tests/slot-reconcile.test.js` (4), `tests/world-hold-spinner.test.js` (2), `tests/ranger-beta-fixes.test.js` (8), `tests/ranger-beta-ui.test.js` (4).
- Verification:
  - `npm run build` ok; `npm test` 2357/2357; `npm run test:persistence` 62/62; `node server/scripts/smoke.mjs` ok.
  - Browser (dev server, debug guest, swiftshader): `tools/combat-browser-smoke.mjs` ported to Playwright: movement, evade, attack, death (target cleared), respawn in Oakhollow (target frame hidden), Mira dialogue and quest step: pass.
  - Browser: Companion wolf and Toxic Cloud out of the scene after Character Select. Screenshots at 1440×900 of the camp (one-line button), creation title (no stray button), Ranger preview (bow readable) and Oakhollow (card clear of banner and Mira's plate).
  - Production build in `vite preview`: one font request, no failed requests, no bridge request.
- Not checked: the migration on the real database, a real slot_limit join on live World 1, a real GPU, phones, monstergate.online itself.
- Deploy needs: Pages (client), the database migration (apply before or with the World 1 deploy; without it the server's retire call fails softly and joins behave as before), and a World 1 Render deploy (`server/` changed). No edge function change.

## 2026-12-20 — Third migration file renamed to its live version
- The Supabase Preview check still failed after the first rename because `world1_retire_orphan_hunters` (another change, applied through the MCP tool) is recorded live as `20261220061807` while its repo file was `20261219160000`. Renamed the file and the test that reads it. No SQL changed.
- Why it keeps happening: the MCP `apply_migration` tool ignores the version in the filename and stamps the apply time. Applying a migration that way means renaming its repo file to the version `list_migrations` then shows, in the same change.
- Verification: `npm test` 2357 of 2357 pass; nothing to deploy.

## 2026-12-20 — AGENTS.md: rule for migration file versions
- Added one line to the Constraints in `AGENTS.md`: after applying a migration through the MCP `apply_migration` tool, rename its repo file to the version `list_migrations` shows, in the same change. Added at the user's request, after the Supabase Preview check failed three times for this reason (PRs #722 and #723).
- Verification: documentation only; no code or tests changed. Nothing to deploy.
## 2026-12-20 — Release: Ranger beta-test fixes (#718)
- Request: "Merge publish and deploy is need be".
- Database first: checked that the live `create_character`, `list_characters` and `character_world1_count` matched the repo (whitespace-stripped md5 of each body), then applied `world1_retire_orphan_hunters` on project `xkytkzspqyqjpjsuscbb` (recorded as version `20261220061807`; #723 later renamed the repo file to match). After: 10 `characters` rows, 0 retired, the new function on the service role only (anon cannot run it).
- PR #718: main was merged into the branch twice while it waited (log-only conflicts in `progress.md`, both sides kept; main's CSS for the Forge, Smithy and Fletching windows merged cleanly). CI `test-and-build`, `verify` and `verify-xp-persistence` passed on `b7cd943`. Its last merge brought in only main's release-note commit #721 (log file only), and that head was merged without waiting for its own CI.
  - Local on `b7cd943`: `npm run build` ok, `npm test` 2357/2357, `node server/scripts/smoke.mjs` ok.
- Squash-merged as `3ea6cdb`. Pages run 50591291093 and World 1 production verification run 50591291065 both passed; `gh-pages` `version.json` was `{"build":"3ea6cdb"}`.
- World 1 Render deploy `dep-dcjtrkl9el5s73asbiqg` (manual trigger, built main at `1a3aa08`, which added only the migration file renames #722/#723): live; `/healthz` `{"ok":true,"build":"1a3aa08d0055"}`. Pages for `1a3aa08` (run 50594055187) and World 1 verification (50594055096) passed; `version.json` `{"build":"1a3aa08"}`.
- No edge function change.
- Not checked after release: a real slot_limit join on live World 1 (no account in that state was used), monstergate.online itself (not reachable from this session), real devices.

## 2026-12-20 — Ranger quest tracker and skill-unlock fixes (World 1 build dc12916)
- Request: four issues found live; no change to player saves or inventories (no save field added, renamed or migrated; all fixes read existing data).
- 1. Quest tracker: the HUD tracker looks through the pinned quest, then the main story, then the rest (`Journal.trackOrder`); the Hunter's Kit errands come first in `QUESTS` and hid the story. Finishing a quest's opening talk with its giver (Mira for The Restless Gate) pins that quest. TRACK QUEST still pins any other active quest.
- 2. Slots: `slotFallback` / `slotLabel` in `src/data/skillSlots.js` are the one source for the Talent Tree bubbles, the Skill & Spell Book, the round skill buttons and `castSlot`. A Ranger's empty slots read Empty everywhere and cast nothing ("No skill equipped. Press K."). Other classes keep the Spirit Bolt (1) and Fury (3) defaults on empty slots, as before.
- 3. Onboarding: the tree header reads e.g. "2 points ready · 0 spent of 2 earned (2 starting) · next point in 8 kills · 0 gold" (kill points shown once earned), and, until the hunter knows a trainer skill, a line naming their class trainer and camp (`src/data/classTrainers.js`; for the Ranger: Wren Halloway, west of Oakhollow between the two forest roads; Call Pet, 13 gold at level 1). The Skill Book's empty Skills section shows the same line. Call Pet is not given free (hotbar/starter rule: no free items).
- 4. "New version available, reload?" moved to the top centre (below the player frame on screens ≤ 700 px), clear of the hotbar, the stamina bar and the tutorial card.
- Tests added: `tests/skill-onboarding.test.js` (7).
- Verification:
  - `npm run build` ok; `npm test` 2364/2364; `node server/scripts/smoke.mjs` ok.
  - Browser (dev server, debug guest Ranger, swiftshader): tracker showed "Ask Bram the blacksmith about a pickaxe" with the kit quest pinned, then "Walk up to the Monster Gate" (restless pinned) after Mira's talk. K and G both show slots 1–5 Empty, and the trainer hint. Banner rect at 1440×900 [569,12,871,46] vs stamina top 811; at 390×844 [98,132,293,179] vs stamina top 761, below the player frame.
  - Browser combat smoke (warrior): move, evade, attack, death, respawn, Mira quest step: pass.
- Not checked: monstergate.online itself, real devices. Not changed: the Rogue (also stamina) still gets the Spirit Bolt / Fury empty-slot defaults.
- Deploy needs: Pages only (client). No server, database or edge function change.

## 2026-12-20 — Cooking window like the Smithy

- Task: "Build a Cooking window like the Smithy". Before this there was no cooking window; cooking only started from the bag's "Cook" on a raw fish.
- New `src/ui/cooking.js` (`mountCooking`), panel `cooking` in hud.js, `Game.openCooking()` in main.js.
  - A strip of every catch that cooks (cooked render, "N to cook" or "Cooking N" when locked), a spinning 3D view of the cooked fish, Cooking level, XP, burn chance, heal cooked vs raw, and raw → cooked or burnt chips.
  - Cook 1 / Cook all (N). While cooking, the buttons show "Cooking shrimp…" and a Stop button. With no lit campfire close by, the buttons say "Need a lit fire".
  - Uses the Smithy's `cf cf-smelt` layout, so the phone rules from #720 apply.
- Ways to open it: F beside a lit campfire (new `fire` gather target, plate "Campfire · F · cook"), and the Cooking tile on the Skill Tree (like Fletching and Enchanting). The bag's "Cook" still cooks the whole stack, unchanged.
- `Gather.cook(id, count = Infinity)`: the session stops after `count` fish, so Cook 1 cooks exactly one. The cooking itself is the same gather session, so animation, fx and World 1 sync are as before.
- Browser check (harness fast-forwards the cook timer, since the headless software renderer runs the game at a few percent speed): F at a fire opens the window; Cook 1 took shrimp 5 → 4 with 1 cooked; Cook all on 3 trout left 0 raw and 3 cooked or burnt; no page errors. Fits with no scroll at 1280×800 (566/566), 1000×450 touch (364/364) and 390×844 touch (640/640).
- Verification: `npm test` 2368 pass, 0 fail (new tests/cooking-window.test.js); `npm run build` ok; `cd server && npm test` 295 pass, 0 fail; `node server/scripts/smoke.mjs` ok.
- Deploy: none needed when published (client only: no `server/`, `src/data` or edge function change). Not merged yet.
## 2026-12-20 — Release: Ranger quest tracker and skill-unlock fixes (#726)
- Request: "Merge publish and deploy".
- PR #726: main (#725, AGENTS.md only) merged into the branch first; CI `test-and-build`, `verify`, `verify-xp-persistence` passed on `7d62786`. Squash-merged as `e5dbaaf`.
- Pages run 50638923397 and World 1 production verification run 50638923475 passed on `e5dbaaf`.
- World 1 Render deploy `dep-dcjv35gm7kps73bii620` (manual, shared `src/data` changed): live; `/healthz` build `e5dbaafbe1e1`.
- No database migration or edge function change.
- Not checked after release: monstergate.online itself (not reachable from this session), real devices.

## 2026-12-20 — The Low graphics pop-up no longer calls a background unload a crash
- Report: the "Monster Gate restarted on this device … ran out of memory" pop-up came up on the owner's desktop PC, which had not run out of memory.
- Cause: the pop-up (PR #707) fires whenever the tab's play mark survives to the next load, and the mark is cleared only on `pagehide`. Chrome's Memory Saver unloads a background tab without a `pagehide` and reloads it later; a browser closed with the game in the background restores the tab with its sessionStorage. Both left the mark behind and were taken for a crash. World 1's log had no play-restart note from a Windows PC (the note is sent only after the pop-up is answered).
- Change (`src/systems/playRun.js`, `src/main.js`): the mark records whether the page is hidden (updated on `visibilitychange`); `restartCause` names a restart `discarded` (`document.wasDiscarded`), `background` (the page was hidden when it ended) or `crash`; only a crash offers Low graphics. A page restored from the back/forward cache marks itself again. The play-restart note now carries `cause` and the navigation type, so the next unexplained one can be told apart.
- Not covered: a duplicated tab copies the running tab's sessionStorage and can still show the pop-up once.
- Verification: `npm test` 2366/2366 pass; `npm run build` ok; `node server/scripts/smoke.mjs` ok; browser check `agent-logs/restart-prompt/check.mjs` on the dev server's `/play/`: a mark left by a visible page shows the pop-up, a mark left by a hidden page does not, no mark shows nothing, no page errors (`agent-logs/restart-prompt/log.txt`, `visible-crash.png`). Not checked in a browser: the mark flipping to hidden on a real tab switch (headless Chromium does not hide pages); covered by the unit test.
- Commit and deploy status: squash-merged to main as `a2ee7154` (PR #729); Pages published (version.json `a2ee715`). Client-only change: no World 1 deploy and no edge function change needed.

## 2026-12-20 — Release: Cooking window like the Smithy (#731)

- Merged #731 (squash 98936ab9) into main, after merging the latest main into the branch and re-running the checks: `npm test` 2370 pass, 0 fail; `npm run build` ok; server tests 295 pass, 0 fail; smoke ok.
- "Build and publish GitHub Pages" on 98936ab9: success.
- "World 1 production verification" on 98936ab9: success.
- Deploys: none needed. Client only (src/ui, src/systems/gather.js, src/main.js, src/style.css); no `server/`, shared `src/data` or Supabase edge function changed.
## 2026-12-20 — Paladin beta-test fixes (10 items)
- Request: check whether each issue in the Paladin live beta report (builds ad208dc → ce4b14c, hunter PaladinBeta) exists and fix it.
- Branch `claude/nifty-mayer-e2xfgg`. Not merged, not published, not deployed.
- Evidence gathered (read only): Render World 1 ran ad208dc from 2026-12-19 15:02 to 2026-12-20 13:54 with no restart; it logs nothing when it refuses a join. PaladinBeta's `characters` row was created 15:12 and last seen 15:25 (ordinary state, 1.7 kB). Its Gate Pass row is valid until 2026-12-29. Supabase logged every `membership` call from that session as 200.
- 1. World 1 stuck on "Waking World 1": not reproduced (no live account used). Found and fixed what made it endless and silent:
  - A join World 1 refused with an error frame (for example `persist`, `protocol`) was overwritten by the reconnect's `reconnecting` status, which the hold card reads as "World 1 is starting up". The client now keeps the refusal (`joinRefusalOf`) on the card through the retries until a `welcome` (`src/net/mmo.js`).
  - World 1 now logs each refused join by stage and code, with no account id, name or token (`logJoinRefusal` in `server/world.js`), so the next one can be traced in Render's logs.
  - Client/server mismatch ruled out: ad208dc → ce4b14c changed only logs and the Forge CSS.
- 2. Freeze after "I then C": not reproduced. I is skill slot 5 and C opens the Hunter Catalog (not camera keys). With swiftshader the Catalog opened and closed with no errors; it shares one WebGL renderer across opens (no context leak). No change. A real GPU was not available.
- 3. Gate Pass stuck on "Checking subscription…": the server answered, so the panel's own load is now bounded (15 s, then "Your Gate Pass could not be checked right now." and "Check again"). "Get 30-day access" is shown only once the server has said there is no active pass (`src/wallet/settings.js`). The exact production stall was not reproduced.
- 4. Reload banner ignored clicks: cause found. While World 1 holds the hunt, every `#app` child but a short list is `inert`, and the banner is one. `build-reload` is now in `HOLD_LIVE_IDS`. Saving before the reload is best effort, and the button says "Reloading…".
- 5. Banner over the hotbar: #726 (merged meanwhile) moved it to the top centre in a hunt; that is kept. On the title and camp, where the top centre holds the game's title, it goes to the top-right corner (`src/ui/buildReload.js`). My first version, placed above the bottom bar, was dropped in the merge with main.
- 6. "Resource Mana" vs "Spirit": the creation screen now uses `RESOURCE_NAME` (Spirit), as the HUD, trainer and skill book do.
- 7, 8, 9. Right-edge icon, first click, Esc on the Catalog: on a connected hunt every right-edge button (the helmet is Character, E) opened on the first click and Esc closed the Catalog. On a held hunt none of them work, by design of the hold. Esc also did nothing, and keys pressed during the hold fired together when it lifted. A held hunt now closes a window on Esc and drops other queued keys. A click on the held game shakes the hold card, so the click gets visible feedback.
- 10. Account creation: a published build reloaded the title and camp by itself, and every load of /play/ signs out (no auto login, kept). A signed-in title or camp, or a sign-in in progress, is now offered the banner instead of being reloaded. Creating an account shows "Account created. Signed in as …".
- Tests: `tests/paladin-beta-fixes.test.js` (11). Updated `tests/gatepass-settings.test.js` and `tests/mg-pages.test.js` for the two lines they pin.
- Verification:
  - `npm run build` ok; `npm test` 2368/2368; `cd server && npm test` 295/295; `npm run test:persistence` 62/62; `node server/scripts/smoke.mjs` ok.
  - Browser (dev server, debug guest Paladin, swiftshader): move, evade and attack pass. Banner placement checked by screenshot in a hunt and on the camp. On a held hunt: the banner clicks through to the reload, Esc closes the Catalog, a queued C is dropped and the card shakes. Gate Pass panel (stubbed membership) shows "Active Gate Pass · 9 days remaining" with no buy button. Creation detail reads "Resource Spirit".
- Not checked: a live World 1 join with PaladinBeta, a real GPU, phones, monstergate.online itself.
- Deploy needs when released: Pages (client) and a World 1 Render deploy (`server/world.js` changed). No migration, no edge function change.

## 2026-12-20 — Release: Paladin beta-test fixes (#732)
- Request: "Yes" to merging and doing the Pages publish and the World 1 Render deploy.
- PR #732: main was merged into the branch three times while it waited. The first merge brought #726's reload banner at the top centre; that is kept in a hunt and my above-the-hotbar placement was dropped (top right stays on the title and camp). The other two merges touched only this log.
  - Local on the final head: `npm run build` ok, `npm test` 2381/2381, server 295/295, `npm run test:persistence` 62/62, `node server/scripts/smoke.mjs` ok.
  - CI on the PR: `test-and-build`, `verify`, `verify-xp-persistence` passed.
- Squash-merged as `0929d46`. The squash message still describes the first banner placement ("above the hotbar"); the code puts it at the top centre in a hunt, as above.
- Pages: run 50650746239 passed; `gh-pages` `version.json` `{"build":"0929d46"}`.
- World 1: Render deploy `dep-dck3f53ncjis73bm3vhg` (API trigger) live; `/healthz` `{"ok":true,"build":"0929d46618f0"}`. World 1 production verification run 50650746492 passed.
- No migration and no edge function change.
- Not checked after release: a live World 1 join with PaladinBeta, monstergate.online on a real device or GPU. The next refused join is logged on Render as "World 1 join refused at <stage>: <code>".

## 2026-12-20 — Talent points come from Hunter level, not kills

- Task: talent points were earned at 2 + 1 per 8 non-chicken kills. They are now 2 for the class pick + 1 per overall Hunter level past 1. Kills grant none.
- One formula, `skillPointsEarned(classId, hunterLevel)` in `src/data/talents.js`, used by the game (`Progress.skillPoints`) and World 1 (`server/persistence/schema.js` `clampSkills`, which now works out the Hunter level from the saved combat XP instead of counting kills).
- Talent Tree text: "2 to start, plus 1 for every Hunter level past 1" and "next point at Hunter level N". The "Talent point earned. Press K." toast fires on a Hunter level-up (combat training and quest XP), no longer on a kill. `killsToNextPoint` and `SKILL_POINT_PER_KILLS` removed.
- Live saves checked read-only before the change: Alm (paladin, the only hunter with a large tree) is Hunter level 46, so 47 points, which covers the full 42-point tree. Betaprobe (level 1) keeps its 2. World 1 `characters` rows have no talents spent. Nobody loses talents.
- Verification: `npm run build` ok; `npm test` 2385/2385; `npm run test:persistence` 62/62; `node server/scripts/smoke.mjs` ok. New tests/talent-points-hunter-level.test.js; updated tests/mg-sys.test.js BAL-4 and tests/skill-onboarding.test.js.
- Not done: manual browser smoke of the Talent Tree panel. Not merged or deployed (World 1 needs a Render deploy for the server rule once merged).

## 2026-12-21 — Restart pop-up: a duplicated tab is not a restart

- Task: "Fix the duplicated tab case too". After PR #729, Chrome's Duplicate (and some "open in new tab" paths) copies sessionStorage, play mark included, into a new tab while the original still runs. The copy read that mark as a restart and offered Low graphics.
- Each play mark now carries the page's id (`pid`, from `src/engine/uuid.js`). A page that finds a mark asks over BroadcastChannel `mg-page-alive` whether that page is still running; a running page answers for its own id (`answerPageAlive`, kept on the game). An answer within 1.5 s means `restartCause` is `duplicate`: no pop-up. A busy original can answer late, so the copy keeps listening for 30 s and withdraws the pop-up if it does (`askLowGraphics(..., { withdraw })` resolves `withdrawn`, sent in the `low-offer` note). A copied mark whose page is gone still offers it.
- Verification: `node --test tests/play-run.test.js` 8/8 (real Node BroadcastChannel, late-answer and withdraw cases); `npm test` 2386/2386; `npm run build` ok; `node server/scripts/smoke.mjs` ok. Browser check `agent-logs/restart-prompt/check.mjs` (dev server `/play/`, Swiftshader) 5/5: visible crash → pop-up; hidden end → none; no mark → none; duplicate of a running tab → shown while the original was slow, withdrawn when it answered, copy's game started with a new id; copied mark of a gone page → pop-up.
- Not covered: a real Chrome "Duplicate" on a PC with a GPU (the harness seeds the copied mark into a second tab of the same browser). Persistence not affected, so `test:persistence` not run. Client-only: no World 1 or edge function deploy needed.
## 2026-12-21 — Enchanting window layout on phones

- Task: "The enchanting window needs the same phone layout fix".
- Change (src/style.css only): new block "The Enchanting window (and the Enchanting Trainer) on a phone", scoped to `body.touch .panel-card .cf.en`, under `(max-height: 520px), (max-aspect-ratio: 1/1)`, plus landscape rules under `(max-height: 520px)`.
  - Compact header, essence chips, tabs, gear cards (72px, 64px in landscape), enchantment rows, pills and text.
  - The header text is a block, so it no longer takes its parent's taller line height (it was double-spaced).
  - The Enchant/Disenchant buttons are no longer sticky. Before, they sat on top of the list and text; now they come after them. This also fixes the Trainer, whose buttons covered the enchantment description.
  - Landscape: the gear list stays beside the detail and scrolls on its own, and the preview sits beside the gear's details.
  - `.cf.en` is shared with the Enchanting Trainer (lesson from #700), so the Trainer was measured and screenshotted too. Its preview first lost its height limit in landscape (483 → 622), so the side-by-side rule now covers the Trainer's detail as well.
- Harness gave the hunter 9 gear pieces and 4 known enchantments (without gear the window only shows "Choose a piece of gear").
- Scroll (scrollHeight/clientHeight), before → after:
  - Enchanting 1000×450: 739/364 → 463/364; 390×844 (whole card scrolls): 1447 → 1073; 844×390: 519/304.
  - Trainer 1000×450: 483/364 → 364/364 (fits); 390×844: 970 → 745; 844×390: 319/304.
  - No sideways spill.
- Seen but not changed: in portrait every window scrolls as a whole card, so scrolled content shows under the window title. This is shared by all panels, not Enchanting only.
- Verification: `npm test` 2385 pass, 0 fail; `npm run build` ok; `cd server && npm test` 295 pass, 0 fail; `node server/scripts/smoke.mjs` ok. Deploy: none needed (CSS only). Not merged yet.
## 2026-12-21 — Release: talent points from Hunter level (#735)

- PR #735 squash-merged as 145b30b. CI on the PR: test-and-build, verify, verify-xp-persistence passed (Supabase Preview skipped, no migration).
- GitHub Pages run 50689651346 succeeded; gh-pages version.json reads {"build":"145b30b"}.
- World 1 Render deploy dep-dckbkmafngtc738bv1k0; /healthz reports build "145b30bd4057". World 1 production verification run 50689651321 succeeded.
- No Supabase edge function or migration changed, so nothing redeployed there.
- Not done: manual browser smoke of the Talent Tree panel.

## 2026-12-21 — Release: Enchanting window on phones (#737)

- Merged #737 (squash 84ca8b16) into main, after merging the latest main into the branch and re-running the checks: `npm test` 2385 pass, 0 fail; `npm run build` ok; server tests 295 pass, 0 fail; smoke ok.
- "Build and publish GitHub Pages" on 84ca8b16: success.
- "World 1 production verification" on 84ca8b16: success.
- Deploys: none needed. CSS only (src/style.css); no `server/`, shared `src/data` or Supabase edge function changed.

## 2026-12-21 — Release: duplicated tab is not a restart (#738)

- Merged PR #738 as `70c3a928` (CI on head `d5512c0e`: test-and-build, verify, verify-xp-persistence success; on main: build-and-publish, verify, Supabase Preview success).
- GitHub Pages `version.json` serves `70c3a92`.
- Client-only change: no World 1 Render deploy and no Supabase edge function deploy needed.

## 2026-12-21 — Alchemy window layout on phones

- Task: "The alchemy window needs the same phone layout fix".
- Lira's Alchemy is a plain shop list (not the `cf` craft layout), and its `alc-*` classes are also used by the Carving Knife window, so the shop's content now sits in a `div.alc-shop` (src/ui/hud.js) and the new CSS is scoped to it (lesson from #700: check every element that carries a shared class). Carving is unchanged.
- Change: a short one-line intro, a small gold line, compact rows (40px icon, 36px Buy button) on phones; on its side (max-height 520px) the potions sit in two columns.
- Scroll (scrollHeight/clientHeight), before → after: 1000×450 462/364 → 364/364 (fits); 844×390 304/304 (fits); 390×844 584 → 435. No sideways spill.
- Seen, not changed: the Carving Knife window is broken on a portrait phone (390×844): the log name wraps one word per line and the Carve buttons run off the right edge (`.smith-acts`, `.cat-btn` spill). Not part of this request; needs its own fix.
- Verification: `npm test` 2386 pass, 0 fail; `npm run build` ok; `cd server && npm test` 295 pass, 0 fail; `node server/scripts/smoke.mjs` ok. Deploy: none needed (client only). Not merged yet.
## 2026-12-21 — Rogue empty slots stay empty (same fix as the Ranger, #726)
- Request: "Apply the same empty-slot fix to the Rogue".
- `NO_FALLBACK_CLASSES` now holds `ranger` and `rogue`: a Rogue's empty slots read Empty in the Talent Tree, Skill & Spell Book and skill buttons, and cast nothing (no Spirit Bolt on 1, no Fury on 3). Warrior, Mage and Paladin unchanged. No save change.
- Test: `tests/skill-onboarding.test.js` checks both classes (7/7).
- Verification: `npm run build` ok; `npm test` 2385/2385; `node server/scripts/smoke.mjs` ok; browser (debug guest Rogue): K and G show slots 1–5 Empty, no page errors.
- Deploy needs: Pages, plus World 1 (shared `src/data` changed).

## 2026-12-21 — Release: Rogue empty slots stay empty (#743)
- Request: "Yes" (merge, publish and redeploy World 1).
- Main (#738, #740, #741) merged into the branch first; log-only conflict in `progress.md`, both sides kept. Local after the merge: `npm run build` ok, `npm test` 2386/2386. CI `test-and-build` and `verify` passed on `df4dc3c`.
- Squash-merged as `eaf2bae`. Pages run 50853871124 and World 1 production verification 50853871140 passed; `gh-pages` `version.json` `{"build":"eaf2bae"}`.
- World 1 Render deploy `dep-dckmes0u01pc73fhrl4g` (manual): live, `/healthz` build `eaf2bae27f9c`.
- No database or edge function change. Not checked: monstergate.online itself, real devices.

## 2026-12-21 — Release: Lira's Alchemy window on phones (#745)

- Merged #745 (squash 798f41a6) into main, after merging the latest main into the branch and re-running the checks: `npm test` 2386 pass, 0 fail; `npm run build` ok; server tests 295 pass, 0 fail; smoke ok.
- "Build and publish GitHub Pages" on 798f41a6: success.
- "World 1 production verification" on 798f41a6: success.
- Deploys: none needed. Client only (src/ui/hud.js, src/style.css); no `server/`, shared `src/data` or Supabase edge function changed.

## 2026-12-21 — Blacktide Cove: the Pirate King instance

- Request: "I want to make a pirate king instance. We need to make the pirate boss and the pirate minions to defend it the pirate king should be on a wreaked ship at the end of the cave instance".
- What was built (the names and numbers are my choices, not the owner's; say so in the PR):
  - **Blacktide Cove**, a sea cave under Pirate Shore (`src/data/pirateCove.js`, `src/world/pirateCove.js`). A rune gate at the east end of the Pirate Shore beach, dressed with flags, skull totems and torches. Inside: a torch-lit tunnel past three pirate camps, a black sand beach, and a flooded grotto. At the far end the stern half of a wrecked flagship, the *Sovereign Tide*, stands out of the water: black hull, red bulwarks, gold line, lit cabin windows, lanterns, a mizzen with a tattered skull sail, a broken bow and a fallen mast in the shallows, gold heaped on the sterncastle. One gangway of her own planks leads from the shallows up to the deck.
  - **Minions**: Blacktide Corsair (`corsair`, level 60, 14 of them, in the tunnel and camps) and Drowned Deckhand (`drownedpirate`, level 70, 5, in the shallows round the wreck). They are the pirate rig with new palettes and fight with the pirate strokes.
  - **Boss**: Captain Blacktide, the Pirate King (`pirateking`, level 140, 3200 base health), on the deck. Six marked attacks on the shared area-boss brain: cleave, sweep, a blunderbuss shot down a 24 m lane, a boarding charge the length of the deck, a powder ring that spares whoever stands at his feet, and below half health a tide surge. He never leaves the deck; a hunter on the beach is shot at.
  - Drops reuse pirate gold, scimitars and pirate bones. No new gear (offered as a follow-up).
  - A gate quest, "The Pirate King" (`blacktidecove`, Mira, level 65, min level 60): reach the grotto, 6 corsairs, 3 deckhands, the King. It was not in the first plan; `tests/quest-integrity.test.js` requires every World 1 monster type to be hunted by a quest.
- Online-first: stats, spawns, floor (`pirateCoveFloorAt`, shared by client and server) and the King's brain (`tickPirateKing`) live on the World 1 server; the client only draws the states it is told. `cove-in` / `cove-out` are den landings, so the jump through the gate is accepted both ways.
- Side fix: `pirate` and `cursedpirate` had no `serverAnimState` mapping, so on World 1 their attacks did not animate. All four pirate types now map the server's generic `wind` / `strike` to a real stroke.
- Everywhere the den and monsters are listed: bestiary (`MONSTERS`), `DROPS`, admin Content tab (`BOSS_DENS`), admin resource areas, minimap labels, quest places, roam-spot kit list, heavy-monster lists, instance theme (with a `noDecor` hook that keeps cave decor off the wreck).
- Tests: new `tests/pirate-cove.test.js` (12). Updated the pinned lists in `tests/dens.test.js` (landing ids), `tests/budge-nest.test.js` (`get dens()`), `tests/instance-life.test.js` (den files), `tests/quest-check.mjs` (monster minimum levels).
- Verification:
  - `npm run build` ok; `npm test` 2397/2397; `node server/scripts/smoke.mjs` ok ("two clients ... move + chat in sync, /healthz ok").
  - After merging main (`cf12a667`, log-only conflicts, both sides kept): `npm run build` ok; `npm test` 2398/2398; `node server/scripts/smoke.mjs` ok. The browser checks were run before that merge; main's changes since are the restart pop-up and the Enchanting window layout.
  - Two browsers on a local World 1 (`agent-logs/pirate-cove/world1.mjs`, result in `world1-result.json`): both hunters walk in from the Pirate Shore gate and arrive at the same spot on the server with no refused move; both screens show exactly the monsters the server sends (12 from the arrival point: the area of interest is 96 m and the cove is 180 m long), 0 m apart; a corsair and a deckhand wind up and strike on both screens; on the deck the server ran 10 wind-ups in 40 s (shot, powder, board, sweep) and both screens were told the same 10 in the same order and played them; the King stayed on the deck; blows from all three types landed on both hunters; the walk out lands on Pirate Shore on both sides.
  - Local guest hunt screenshots from fixed cameras (`agent-logs/pirate-cove/look.mjs`): `cove-gate-outside.jpg`, `cove-entry.jpg`, `cove-beach.jpg`, `cove-ship-sw.jpg`, `cove-king.jpg`, `cove-top.jpg`.
- Not run: `npm run test:persistence` (persistence is not touched). Not checked: a real GPU, phones, a live World 1 join, the fight with a levelled hunter (the test hunters are level 1 with blows weighed down so they survive), balance of the King's numbers.
- Deploy needs when released: Pages (client) and a World 1 Render deploy (`server/*` and shared `src/data` changed). No migration, no edge function change.
- Not merged or deployed.

## 2026-12-21 — Blacktide Cove, second pass: three caves of pirates, wards, a gunner and a First Mate

- Request: "Continue to improve on the pirate king instance visuals and gameplay as well as the instance environment itself players should have to fight their way through caves of pirates to get to the pirate king".
- Same branch and PR as the first pass (#742). How it is done is my design, not the owner's: the cave names, the wards, the two new pirates and every number below.
- What changed:
  - **Three caves instead of one tunnel** (`src/data/pirateCove.js`: `caves`, map now 90 x 230). The way in winds through The Powder Store, The Crew's Quarters and The Hoard, each a chamber about 26 m across with two side chambers, joined by necks about 8 m wide, then the beach and the grotto as before.
  - **Wards** (`wards`, `coveWardStep`; drawn and kept in `src/world/pirateCove.js`). A curtain of black tide hangs across the way out of each cave and across the gangway. It stands while any of that cave's crew does and stops a hunter going in; it never stops anyone walking out. Whether a ward stands comes from World 1's own monster states (`game.mmo.entities.monsters`, by `coveGuardId`), so it is up or down on every screen at once; a guard the screen has not been told of counts as standing. The frame carries a skull whose eyes go from red to green, two lamps, and the minimap marks each ward. A hunter who walks into one is told how many of the crew still stand.
  - **Crews fall and return together** (`server/combat-loot.js` `crewReady`, `monster.crew` set in `server/content.js`). Nobody of a cave's crew comes back while a crewmate stands, so a party can take a cave one pirate at a time; when the last has fallen they all return 150 s later, at their posts. A fight that was walked away from resets after 240 s. Solo dens use the same 150 s.
  - **Blacktide Gunner** (`gunner`, level 62, 360 base health, 8 of them): keeps its distance and fires a pistol down a marked lane. On World 1 it uses the server's existing ranged branch (the Orc Warlock's bolt clock), so the shot is aimed, flies and is judged on the server and a hunter who steps off the line is missed. New model (pistol in the left hand), aim and recoil poses, muzzle flash, ball and impact.
  - **First Mate Ironjaw** (`firstmate`, level 95, 1500 base health): an elite who holds the foot of the gangway with two gunners. Pirate rig at 1.42 scale with a steel jaw, a pauldron and a long cutlass. The gangway ward falls with him and his guns.
  - 25 guards in all: Powder Store 3 corsairs + 2 gunners, Quarters 4 + 2, Hoard 2 corsairs + 2 deckhands + 2 gunners, 5 deckhands on the beach and in the shallows (no crew, no ward), the First Mate + 2 gunners.
  - **Dressing and light**: each cave has its own things (`src/world/coveProps.js`: powder keg stacks, hammocks, a mess table, a gibbet, the ward frame; plus cannons, cargo, tents, cook-fires, gold heaps, chests, skull totems). A lamp over each cave and each side chamber.
  - **Quest** `blacktidecove`: talk, 10 corsairs or gunners, reach the grotto, 3 deckhands, the First Mate, the King, talk. The hunts come in the order the wards allow.
  - Bestiary and drops for the two new pirates; `tests/quest-check.mjs` minimum levels.
- Not done: no new attack for the King (he keeps his six), no new gear.
- A bug the new test found before it shipped: in the first version of `crewReady` the first of a crew to stand up in a pass made the rest wait the 240 s "walked away" time. Each crew is now judged once per pass.
- Tests: `tests/pirate-cove.test.js` 14 (was 12; new: the caves and their crews, the wards: none can be walked round, each crew is on the hunter's side of its own ward, the next crew is beyond it, out is always free). New `server/tests/cove-crew.test.js` (4): crews, crews returning together, the gunner firing from range, the shot missing a hunter off the line. Grepped `tests/` for pinned monster lists and counts: none besides the ones updated.
- Verification (all after the last source change):
  - `npm test` 2404/2404; `npm run build` ok; `node server/scripts/smoke.mjs` ok ("two clients ... move + chat in sync, /healthz ok").
  - Two browsers on a local World 1 (`agent-logs/pirate-cove/world1.mjs`, `world1-result.json`), "ok: both screens agree": same crew on both screens as the server sends; all four wards shut on both; a hunter who runs at the first ward is held 0.7 m short on her screen and on the server; the corsair's, gunner's, deckhand's and First Mate's strokes play on both screens; 14 pistol balls drawn on each screen and 14 landed on the hunter in the lane; with one of the Powder Store's five left both screens still show the ward shut, with none left both show it open and both hunters walk through; the same for the Quarters, the Hoard and the gangway, each tried shut first; the King's twelve wind-ups told to and played on both screens in the server's order; the Powder Store's crew were all five back (on their own timer, during the King fight) with the ward standing again on both screens; a hunter past it walked out through it and was held on turning back; the walk out to Pirate Shore accepted.
  - Model sheet `agent-logs/pirate-cove/models-new-crew.png`; local guest screenshots `cove-entry.jpg`, `cove-powder-store.jpg`, `cove-ward-1.jpg`, `cove-quarters.jpg`, `cove-quarters-lobe.jpg`, `cove-hoard.jpg`, `cove-hoard-low.jpg`, `cove-beach.jpg`, `cove-ramp.jpg`, `cove-ship-sw.jpg`, `cove-king.jpg`, `cove-top.jpg`; World 1 pictures `w1-ward-shut-bea.jpg`, `w1-ward-open-bea.jpg`, `w1-gunner-bea.jpg`, `w1-firstmate-bea.jpg`, `w1-king-ann.jpg`, `w1-king-bea.jpg`.
  - After merging main (`eaf2bae2`, the Rogue empty-slot fix; one log-only conflict, both sides kept): `npm test` 2404/2404; `npm run build` ok; `node server/scripts/smoke.mjs` ok. The browser checks were run before that merge; main's change since touches `src/data/skillSlots.js` and its test only.
- Not run: `npm run test:persistence` (persistence is not touched). Not checked: a real GPU, phones, the live World 1, a fight with levelled hunters (the test hunters are level 1 with blows weighed down so they survive, and the crews were cut down from one point of health), so the balance of the new numbers is untested. The forced crew return in the check did not fire because the crew had already returned by themselves.
- Known limit: a ward is enforced by the client from the server's monster states, like the rest of a hunter's movement; the server does not refuse a step through one.
- Deploy needs when released: Pages (client) and a World 1 Render deploy (`server/*` and shared `src/data` changed). No migration, no edge function change.
- Not merged or deployed.

## 2026-12-21 — Blacktide Cove, third pass: the gate moves to a cave mouth in Blacktide Rock, on the Shellbeach coast

- Task (owner): "Put the pirate monster gate in the jungle above the pirate ships and make a giant rock hill and a cave entrance to place it in front of. The rock and cave should be right on the water." Same branch and PR (#742).
- Where, and why there (my reading, not the owner's words): the only place where jungle north of the pirate ships meets the sea is the west coast of the Shellbeach tile, north-west of the Shellbeach pirate dock. Pirate Shore's jungle has a beach between it and the sea. The whole thing moves by changing `ROCK` and `YAW` in `src/data/pirateCove.js`.
- What was built:
  - **Blacktide Rock** (`coveRockAt` in `src/data/pirateCove.js`, raised by `raiseSeaRock` in `src/world/jungle.js`, called from `generateRing` after the coasts are shaped): a rock hill 46 across and 24 high, middle at world (-390, 335). About two thirds of it stand in the sea; the Shellbeach road passes clear of it to the east. Sheer from its edge (7.5 of cliff before the first ledge), ledges and a crown above, dark stone with moss higher up. Nothing is planted on it.
  - **The cave mouth**: a level bay of sand cut into the south-east face, 15 wide at the gate and widening toward the shore, looking down the coast toward the pirate dock. On its seaward side the sea is left to run in. A height map cannot hang a roof, so `placeCoveGate` (`src/world/pirateCove.js`) builds the mouth: two standing stones as jambs, a mossy slab across them as the brow, two stones wedged under its corners, and the dark of the cave behind the gate. Colliders stop anyone walking round the gate into the dark.
  - **The gate** stands in the mouth at (-381.5, 347.4), a few strides from the water, facing out. The landing is 3.4 in front of it. In front: torches, skull totems, a strongbox, cargo, a red flag, the crew's boat at the waterline, and a large black flag on the crown as a landmark (seen over the palms from the dock).
  - The way in is kept clear of trees from the shore (`clear` on the gate, read by `src/world/gateClearing.js`), and the rock itself of anything other planting passes leave on it (`clearAlso`).
  - Texts follow: quest blurb, opening, objective, Mira's lines and the journal (`src/data/gateQuests.js`), the bestiary habitats, the Shellbeach tile text, the den's area ("Shellbeach") and banner ("Beneath Blacktide Rock").
  - `server/roam-spots.js` regenerated twice (`node scripts/gen-roam-spots.mjs`, 382 posts, 2189 spots): identical to before. No monster post or roam spot is in the rock or its mouth.
- Tests: `tests/pirate-cove.test.js` 15 (the gate test now expects Shellbeach and the Shellbeach land; new: the rock is sheer on every bearing but the mouth, the bay, walls and apron, the sea kept on the seaward side). New `tests/blacktide-rock.test.js` (4) on the land as built: the rock in the sea with jungle and the road to landward, the mouth level and at the waterline, a walk from the landing to the road and the gate with nothing over 6 high reached, the clear lane and bare rock, and no post or roam spot in the rock. Grepped `tests/` for the old gate place: only the test updated here.
- Verification (all after the last source change):
  - `npm run build` ok; `npm test` 2409/2409; `node server/scripts/smoke.mjs` ok ("two clients ... move + chat in sync, /healthz ok").
  - `node agent-logs/pirate-cove/rock.mjs` (local guest hunt, the game's own step rule and colliders, half-stride flood from the landing): "ok: the road reaches the gate, the rock cannot be climbed, nobody gets behind the gate". Highest ground reached at the rock: 4 (jungle floor). Crown 24.5. 56 planted props cleared for the gate. Result in `rock-result.json`; pictures `rock-air.jpg`, `rock-mouth.jpg`, `rock-shore.jpg`, `rock-sea.jpg`, `rock-dock.jpg`, `rock-top.jpg`.
  - Two browsers on a local World 1 (`agent-logs/pirate-cove/world1.mjs`): "ok: both screens agree". Both hunters stand at the new gate and see it and each other (`w1-gate-ann.jpg`, `w1-gate-bea.jpg`), go in, fight through all four wards as before, and walk out: client and server both put the hunter at (-379.6, 350.2), zone "Shellbeach".
  - After merging main (`cd0283c5`, the Alchemy window on phones; one log-only conflict, both sides kept): `npm run build` ok; `npm test` 2409/2409; `node server/scripts/smoke.mjs` ok. The browser checks were run before that merge; main's change since touches `src/ui/hud.js` and `src/style.css` for the Alchemy window only.
- Not run: `npm run test:persistence` (persistence is not touched). Not checked: a real GPU, phones, the live World 1. The rock is drawn by terrain and props every client builds the same way from shared data; nothing about it is sent by the server.
- Known limits: the dark behind the gate belongs to the gate's own group, so far enough away for the gate to be streamed out, the opening shows the bay's back wall instead of black. The walk check reached no sea cell, so the rock's seaward side is seen from the shore, not walked round.
- Deploy needs when released: Pages (client) and a World 1 Render deploy (shared `src/data/pirateCove.js` moved the den landing the server accepts). No migration, no edge function change.
- Not merged or deployed.

## 2026-12-21 — Release: Blacktide Cove, the Pirate King instance, and Blacktide Rock (#742)

- Merged #742 (squash 75f26295) into main at the owner's word. Main had not moved since the branch was last merged and checked: `npm test` 2409 pass, 0 fail; `npm run build` ok; smoke ok; PR checks `test-and-build`, `verify` and `verify-xp-persistence` success.
- "Build and publish GitHub Pages" on 75f26295: success.
- "World 1 production verification" on 75f26295: success.
- Deploys: World 1 on Render (`dep-dckornlg1s2s73ffa5qg`, needed for `server/` and shared `src/data`): live; `/healthz` reports build `75f26295d22b`. 0 players were online when it was checked. No migration and no Supabase edge function changed.
- Not checked on the live game: a walk through the new gate, phones, a real GPU, the balance of the fights with levelled hunters.

## 2026-12-21 — The Sunless Court: the dark elves' instance and the Dark Prince, under the sea at Vinecrest

- Task (owner): "Now we need to make a instance for the dark elves the entrance will be below the water line in vine crest in noreldin. The boss will be the Dark Prince a dark elves prince". Branch `claude/dark-prince-instance-179788788318183`.
- My own choices, not the owner's words: the place in Vinecrest, the reading of "below the water line" as a parted sea, every name, the levels, the minions, three new materials with no gear made from them yet, and the Prince's attacks (below).
- What was built:
  - **The Drowned Stair** (`drownedStairAt` in `src/data/sunlessCourt.js`, cut by `sinkDrownedStair` in `src/world/northJungle.js`, called from `generateRing` after the coasts are shaped). In the sea bay at Vinecrest's north-west corner the dark elves' wards hold the sea back: a stair 9 wide runs west from the beach down to a round floor on the sea bed, 10.5 below the surface. The rune gate (10 high) stands on that floor at (9.5, -404.5), so all of it is under the water line, with walls of water round the well and along the stair. Ward pylons with glowing tips stand in the sea round the well and at the head of the stair.
  - **Dry ground under the sea** (`land.data.dry`, `world.isDry`, `world.isWater`, sea mesh cut-out and water walls in `src/world/world.js`): ground the sea is held off is walked, not waded, on the hunter's own screen and for other hunters seen there (`src/entities/player.js`, `src/entities/remote.js`). The map shows it as stone.
  - **The Sunless Court** (`SUNLESS_COURT`, `planSunlessCourt`, `sunlessCourtFloorAt`; den builder `src/world/sunlessCourt.js`, props `src/world/sunlessProps.js`): three halls in a line, the Drowned Gallery, the Moonless Cloister and the Hall of Veils, then the Sunless Throne. Each hall is held by its own guard (6, 7 and 7) and a veil of shadow hangs across its way out while any of them stands (the pirate cove's ward code, reused). Columns with violet bands, cold braziers, a black well, banners, the throne with an eclipse ring behind it.
  - **Four monsters**, built on the pirate rig with their own palettes, heads and gear (`src/entities/darkElfModel.js`, `src/data/darkPrince.js`):
    - Sunless Blade (`darkelfblade`, level 68, 480 base health): melee.
    - Sunless Hexer (`darkelfhexer`, level 70, 390): keeps its distance and throws a bolt of shadow down a marked lane, on the server's existing ranged branch. No sword.
    - Vael, the Shadowguard (`shadowguard`, level 105, 1700): the elite of the Hall of Veils.
    - Prince Noctyr, the Dark Prince (`darkprince`, level 160, 3600, respawn 120 s): six marked attacks, rend, crescent, lance, shadowstep, eclipse and, enraged only, nightfall. Their shapes are the Pirate King's six with the Prince's own numbers, names and effects; the King's poses are reused (`src/entities/darkPrinceAI.js`). He keeps to a ring of 19 in front of the dais.
  - **Server** (`server/content.js`, `server/world.js`, `server/combat-loot.js`, `server/monsterMotion.js`): stats, spawns with crews `court1..3`, the den's floor and zone, the Prince's kit and brain, the hexer on the bolt branch. Guards fall and return together (150 s) like the cove's crews.
  - **Quest** `sunlesscourt` "The Dark Prince" (level 75, from 65, giver Mira): talk, reach the Drowned Stair, 10 blades or hexers, the Shadowguard, reach the throne hall, the Prince, talk. Bestiary entries, drops, and three new materials with 3D models (`src/entities/materialsCourt.js`): Sunless Silver, Shadowsilk, Eclipse Shard. Nothing is crafted from them yet.
  - Also: den landings `court-in` / `court-out`, quest places, map labels, instance theme, admin catalog, the Vinecrest tile text.
- Tests: new `tests/sunless-court.test.js` (14), `tests/drowned-stair.test.js` (5), `server/tests/court-crew.test.js` (5). Pinned lists updated after grepping `tests/`: `budge-nest`, `dens`, `instance-life`, `pirate-cove` (bolt branch), `quest-check.mjs` minimum levels. `tests/north-jungle.test.js` "no cracks on gentle terraces" now leaves out the cells of the Drowned Stair (its steps are cut stone with risers, checked by `drowned-stair.test.js`); the rest of Vinecrest is still checked, 0 cracks.
- Verification (all after the last source change):
  - `npm run build` ok; `npm test` 2433/2433; `node server/scripts/smoke.mjs` ok ("two clients ... move + chat in sync, /healthz ok").
  - `node agent-logs/sunless-court/stair.mjs` (local guest hunt, the game's own step rule and colliders, flood from the landing): "ok: the road reaches the gate down the stair, no sea is walked, nobody gets behind the gate" (`stair-result.json`: 0 wet cells walked, 1031 cells under the water line, lowest -10.5). Pictures `stair-air.jpg`, `stair-head.jpg`, `stair-floor.jpg`, `stair-sea.jpg`, `stair-shore.jpg`, `stair-plan.jpg`.
  - Two browsers on a local World 1 (`agent-logs/sunless-court/world1.mjs`, `world1-result.json`): "ok: both screens agree", first run. A hunter walks the stair in 11 steps from y 1 to -10.5 with no step refused by the server, not wading and not in water on her screen; the other screen shows her at the foot, not wading. Both enter (client and server at the den's arrival point, zone "cave"); both screens show the 13 monsters the server sends from there, 0 m apart; all three veils shut on both; a hunter who runs at the first is held 0.7 m short on her screen and on the server; the blade's and the Shadowguard's strokes and the hexer's aim and throw play on both screens; 14 bolts drawn on each screen and 7 landed on the hunter in the lane; each veil stays shut with one guard left, opens on both screens with none, and both hunters walk through; the Prince's 12 wind-ups (lance, eclipse, shadowstep, then rend and crescent) are the same on the server, in what both sockets were told and in what both screens played, and he stands at the same spot on all three; the first hall's guard return together and its veil stands again, lets a hunter out and not back in; the walk out puts client and server at the foot of the stair (12.9, -404.5), zone "Vinecrest", on dry floor. Pictures `w1-*.jpg`.
  - Model sheets `models-elves.png`, `models-prince.png`, `models-prince-skills.png`; den pictures `court-*.jpg` (local guest hunt).
  - `node scripts/gen-roam-spots.mjs`: `server/roam-spots.js` unchanged.
- Not run: `npm run test:persistence` (persistence is not touched; the new materials are ids in the existing bag). Not checked: a real GPU, phones, the live World 1, a fight with levelled hunters (the test hunters are level 1 with blows weighed down so they survive, and the guards were cut down from one point of health), so the balance of the numbers is untested. Nightfall (the enraged attack) was not seen in the two-browser run because the Prince was not brought under his rage threshold; its shape and hit test are covered by `tests/sunless-court.test.js` only.
- Known limits: a veil is enforced by the client from the server's monster states, like the cove's wards. The water walls and the dry floor are built by every client from shared data; nothing about them is sent by the server.
- Deploy needs when released: Pages (client) and a World 1 Render deploy (`server/*` and shared `src/data` changed). No migration, no edge function change.
- Commit d406cb41, PR #749. PR checks on d406cb41: `test-and-build`, `verify` and `verify-xp-persistence` success; Supabase Preview skipped (no migration).
- Not merged or deployed.

## 2026-12-22 — The Blackrock Delve: the dark dwarfs' instance and King Black Rock, outside Durnhal Hold

- Task (owner): "Now let's do a dark dwarf instance out side of the hold on the second continent these dark dwarfs will be the enemy of the Dwarfs in the durnhal hold. The boss will be the dark dwarf king "black rock" this will be a underground instance". Branch `claude/dark-dwarf-instance-17978988138359`, made from the head of the Sunless Court's branch (`a0633f21`, PR #749, not merged), because both instances add to the same lists (monster stats, bolt branch, den landings, quest levels). This work therefore sits on top of #749.
- My own choices, not the owner's words: "the second continent" read as Casindora; the door's place (the west side of the King's Road, just below the Hold's town); every name but "Black Rock"; the levels; the three kinds of dwarf under the King; three new materials with no gear made from them yet; the King's six attacks; the story (the dark dwarfs were Durnhal's own, walled in nine hundred years ago); the quest and its giver.
- What was built:
  - **The Sundered Door** (`blackrockDoor()` and `CAS_DENS.blackrock.outer` in `src/data/casindoraDens.js`, pad `blackrock-door` in `src/data/casindora.js`, dressing in `src/world/casindoraDress.js`, `placeDelveGate()` in `src/world/world.js`). A bay cut level into the cliff on the west side of the King's Road, below Durnhal Hold's town. The rune gate stands against the bay's back wall and faces east onto the road, between two pillars, two braziers and two rune stones, with rubble of the fallen wall beside it. It is named on the map.
  - **The Blackrock Delve** (`CAS_DENS.blackrock`, kind `blackdelve`, level 65; builder `src/world/blackrockDelve.js` on the Casindora den builder, which gained `tile`, `room`, `tunnel` hooks in `src/world/casindoraDens.js`). Underground, a map of its own. Three halls in a line, each with a side chamber: the Outer Watch (with the Thrall Pens), the Slag Halls (with the Slag Pit, lava), the Underforge (with the Armoury), then the Black Throne with the Lake of Fire behind it. Dark stone floors, a blood-red runner to the dais, pillars with glowing rune bands, braziers, hammer banners, cages, anvils, hearths, crucibles, slag heaps, weapon racks, and a high-backed throne on a three-step dais with gold heaped round it.
  - **Three iron gates** (`DELVE_GATES` in `src/data/blackRock.js`): a portcullis is down across the way out of each hall while any of that hall's garrison stands (7, 8 and 8 dwarfs), and lifts when the last falls. The garrison returns together after 150 s and the gate comes down again. A gate never bars the way out. Enforced by each client from the server's monster states, with the pirate cove's ward code.
  - **Four monsters** on the pirate rig with a dwarf's build, their own palettes, helms, beards and gear (`src/entities/darkDwarfModel.js`, `src/entities/blackRockAI.js`):
    - Blackrock Ironbreaker (`darkdwarfaxe`, level 72, 560 base health): melee.
    - Blackrock Arbalest (`darkdwarfbolt`, level 74, 420): keeps its distance and shoots an iron bolt down a marked lane, on the server's existing ranged branch.
    - Gorrim, the Slagmaster (`slagmaster`, level 115, 1900): the elite of the Underforge.
    - Black Rock, the Dark Dwarf King (`blackrockking`, level 180, 4000, respawn 120 s): six marked attacks. Hammerfall (a blast in front), sweep (a wide arc), rush (a charge down a lane), boulder (a block thrown at a hunter standing off), quake (a ring round him, safe close in) and, under half health only, fissures (three lines of fire fanned out). He keeps to a ring of 18 in front of the dais.
  - **Server** (`server/content.js`, `server/world.js`, `server/combat-loot.js`, `server/monsterMotion.js`): stats, spawns with crews `blackdelve1..3`, the King's kit and brain (`tickBlackRock`), the arbalest on the bolt branch.
  - **Quest** `blackrockdelve` "The Dark Dwarf King" (level 85, from 65), given by King Thrainar Stonebeard in Durnhal Hold: talk, reach the Sundered Door, 10 Ironbreakers or Arbalests, the Slagmaster, reach the Black Throne, Black Rock, talk. Bestiary entries, drops, and three new materials with 3D models (`src/entities/materialsDelve.js`): Blackrock Iron, Slagglass, Heartcoal. Nothing is crafted from them yet.
  - Also: den landings `blackdelve-in` / `blackdelve-out`, quest places, map labels, instance theme (bats, rising embers), admin catalog.
- Tests: new `tests/blackrock-delve.test.js` (12) and `server/tests/delve-crew.test.js` (5). Pinned lists updated after grepping `tests/`: `dens.test.js` landing ids, `casindora-settlements.test.js` (the door test allows for a gate that faces along x), `sunless-court.test.js` (two regex pins on the shared bolt branch), `quest-check.mjs` minimum levels.
- Faults found by the checks and fixed before this entry (details in `agent-logs/failures.md`): the delve's map first overlapped Quagmaw's den (his boglings stood in the throne hall and his floor raised the King); the arrival point was so close to the exit gate that the game's camera sat behind the gate; pillars in a doorway; halls too dark and fires pale; a tan floor.
- Verification (all after the last source change):
  - `npm run build` ok; `npm test` 2450/2450; `node server/scripts/smoke.mjs` ok ("two clients ... move + chat in sync, /healthz ok").
  - Two browsers on a local World 1 (`agent-logs/blackrock-delve/world1.mjs`, `world1-result.json`): "ok: both screens agree". A hunter walks from the King's Road into the bay in 8 steps, level (18.6 to 19), every step taken by the server; the other screen shows her at the door. Both enter (client and server at the den's arrival point, zone "cave"); the delve's map holds only its own 24 monsters (14 Ironbreakers, 8 Arbalests, the Slagmaster, the King) and both screens show the 15 the server sends from the arrival point, 0 m apart; all three gates down on both; a hunter who runs at the first is held 0.7 short on her screen and on the server; the Ironbreaker's and the Slagmaster's strokes and the Arbalest's aim and shot play on both screens; 14 bolts drawn on each screen, 7 landed; each gate lifts on both screens only when its own garrison is down (still down with one dwarf left), and both hunters then pass on screen and server; the King's run of attacks is told to and played by both screens in the server's order, close in (12 wind-ups) and, under half health with a hunter standing off, all six kinds including fissures, rush and boulder (34 wind-ups); he stays on his floor and in his ring on both; the first gate is down again with its garrison back, a hunter walks out through it and is held when she turns round; she leaves and stands on the floor of the bay on both sides. No refusals from the server, no page errors.
  - A flood walk of the bay with the game's own step rule and colliders (scratch probe, not kept): the road is reached, the gate's threshold is reached, 0 cells behind the gate.
  - Pictures from a local guest hunt (`look.mjs`): `delve-door*.jpg` (the Sundered Door), `delve-arrive.jpg` (the game's own camera on arrival, in front of the exit gate), `delve-*.jpg` for each hall, gate, the throne and the King (`delve-king-far.jpg`; a close view of the King was dropped because he had walked up to the camera). Model sheets `models-dwarfs.jpg`, `models-king.jpg`, `models-king-skills.jpg`. World 1 pictures `w1-*.jpg` (both screens at the same moment in `w1-king-ann.jpg` / `w1-king-bea.jpg`).
  - `node scripts/gen-roam-spots.mjs`: `server/roam-spots.js` unchanged.
  - In the final browser run the first garrison had already returned by itself before the "returns together" step, so that step only saw 7 of 7 standing; the together-return is covered by `server/tests/delve-crew.test.js`.
- Not run: `npm run test:persistence` (persistence is not touched; the new materials are ids in the existing bag). Not checked: a real GPU, phones, the live World 1, a fight with levelled hunters (the test hunters are level 1 with blows weighed down so they survive, and the dwarfs were cut down from one point of health), so the balance of the numbers is untested.
- Known limits: the gates are held by each client from the server's monster states, like the cove's wards; the server does not stop a modified client walking through one. The stance correction that settles a dwarf into a crouch is applied only to the Slagmaster and the King; the Ironbreakers and Arbalests stand a little straighter. In the fissures wind-up the King holds his hammer head-up. The boulder only comes when a hunter is more than 9.5 away as his cooldown ends, so melee parties will rarely see it. The Deeps, the Sewers and the Deep Mine have the close arrival-to-gate spacing the delve had (camera behind the exit gate on arrival); not changed here.
- Deploy needs when released: Pages (client) and a World 1 Render deploy (`server/*` and shared `src/data` changed). No migration, no edge function change.
- Commit c41ff7bf, PR #750. Opened against the Sunless Court's branch first; the repository's PR checks only run for PRs into `main`, so its base was changed to `main` (the diff shows #749's commits too until #749 is merged).
- PR checks on c52a1d95: `test-and-build`, `verify` and `verify-xp-persistence` success; Supabase Preview skipped (no migration).
- Not merged or deployed.

## 2026-12-22 — Release: the Sunless Court (#749) and the Blackrock Delve (#750)

- Merged at the owner's word ("Merge and publish and deploy if need be all updates"): #749 first (squash 067fd768), then #750 (squash a1d33f49). Main had not moved since either branch was made. After #749 was squashed, main was merged into #750's branch with its file tree unchanged from the head already checked (`npm test` 2450 pass, 0 fail; `npm run build` ok; smoke ok), and its PR checks were run again: `test-and-build` and `verify` success, Supabase Preview skipped.
- "Build and publish GitHub Pages": success on 067fd768 and on a1d33f49. The scripts served at monstergate.online/play/ name the Sundered Door, the Blackrock Delve, the Dark Dwarf King, the Sunless Court and Prince Noctyr.
- "World 1 production verification": success on 067fd768 and on a1d33f49.
- Deploys: World 1 on Render (`dep-dckvlks0916s73c7f2ig`, needed for `server/` and shared `src/data`), once, for both: live; `/healthz` reports build `a1d33f495484`. 0 players were online before and after. No migration and no Supabase edge function changed.
- Not checked on the live game: a walk through either gate, phones, a real GPU, the balance of the fights with levelled hunters.
- Still open, not part of this release: PR #727 (six Dark Elf and Dark Dwarf enemies for Casindora, from another session).

## 2026-12-22 — Carving Knife window on phones, and a fixed title bar on every portrait window

- Carving Knife (`mountCarve`, src/ui/smithy.js): its content now sits in its own `alc-shop carve-shop` wrapper. On phones the log name and count share one line, the Carve buttons get a full-width row, and the shaft counts are small text. Before, the name wrapped a word per line and the buttons ran off the right edge at 390×844.
- Portrait windows (src/style.css): the title and close button stay put and only `#panel-body` scrolls, as landscape already did. Before, the whole card scrolled and content slid under the title.
- Talent tree (src/ui/skilltree.js): it lost its scroll place on every repaint, because the place was read after the tree was emptied. It is now read first, and for either scroller.
- Browser, 390×844: 30 windows opened and scrolled to the end; the title never covers the body, the close button stays inside the title and the end is reachable. Portrait tablet (1024×1366): stats, bag, carve, quest, map, catalog, same result. Carving also at 844×390 and 1000×450: fits without scrolling with one or two kinds of log.
- Not checked: a real phone, and carving a log to the end in the new layout.
## 2026-12-20 — Casindora raiders, PR #727
- Tested da889cf018c531b32116daf674ce1872e0e7e2ef. Added melee and ranged enemies to Ashfang, Emberjaw and Sandtusk. Existing posts, material rewards and server authority retained.
- Local production build, 107 client tests available in the checkout, 8 server orc tests, two-client smoke, WebGL preview, movement, roll, attack and village quest passed. Full GitHub checks pending at handoff. No production deploy.
- Reflection after reviewing recent failures. Before reusing a partial checkout, check the hashes of boot imports against the same commit and stage any replacements before starting Vite. Verify by booting a fresh local guest.

## 2026-12-20 — PR #727 hunt coverage
- Updated Sandtusk and ash-camp kill lists, quest minimum levels and ledger display names. Kept step IDs and counts. All 11 quest-integrity checks passed locally. Recheck full CI before merging.

## 2026-12-20 20:41 UTC — Dark Elf Rogue and Dark Dwarf Hunter
- Added the level 7 Rogue and level 8 Hunter to the same three Casindora camps, replacing two more scout slots. Both count for the existing hunts. Reused gear materials, geometry caching and the server dodge check. No account or schema edits.
- Production build, 118 available tests and two-client movement/chat smoke passed. Verified both models in WebGL. Review combined camp difficulty before release. Emberjaw's two new sentries keep their existing stationary posts until alerted.
- Proposed check for partial workspaces after the missing admin page and earlier boot failures. Verify every Vite entry and dependency path before launching browser tests. Handoff for human merge review after CI.

## 2026-12-20 21:19 UTC — Casindora visual revision, PR #727
- Rebuilt the Dark Elf Scout and Rogue and the Dark Dwarf Cannoneer and Hunter on the orc rig, with distinct heads, weapons and gear. Recorded orcs as the visual standard for new enemies in AGENTS.md. Combat stats, posts and rewards unchanged.
- Reviewed WebGL lineup and paired views. Production build, 119 available tests, server two-client smoke and High graphics guest walk, evade, attack and Mira quest step 0 to 1 passed. This visual revision is on the PR branch for human review before publishing.

## 2026-12-20 22:40 UTC — Casindora camp guards, PR #727
- Added level 8 Dark Elf Mage at Emberjaw and level 8 Dark Dwarf Warrior at Ashfang and Sandtusk. Solo adds one guard to the six existing posts. World 1 reuses the second warrior post and its sampled patrol. Included drops, quests, bestiary and ledger. No migrations.
- Compared with the Orc Scout in WebGL and checked windups. Production build, 119 available tests including ranged dodges, server smoke and High graphics guest walk, evade, attack and Mira quest step 0 to 1 passed. Review the added solo guard for encounter balance before release. PR branch only.

## 2026-12-22 05:06 UTC — PR #727 reviewed and brought up to date with main
- Merged main (Pirate Cove, Sunless Court, Blackrock Delve). The World 1 ranged line keeps the warlock, gunner, hexer and arbalest and the raiders' mage, cannoneer and hunter.
- Fixes from the review: the mage's bolt and the cannonball now tumble in flight like the other bolts; the Dark Dwarf Warrior keeps the same distance from its neighbours as the Orc Warrior; the ash-camp quest says "dark dwarfs" as the rest of the game does; the post notes name the raiders. Patrol routes regenerated against current land: same routes, new order in the file. The two Emberjaw posts without routes had none on main either.
- Verified: `npm run build`; client tests 2144 passed, 0 failed; server tests 310 passed, 0 failed; persistence tests 62 passed, 0 failed; `node server/scripts/smoke.mjs` ok.
- Two hunters on a local World 1 at Ashfang, Emberjaw and Sandtusk (`agent-logs/casindora-dark-raiders/world1.mjs`, results in `world1.json`): eight enemies per camp on both screens, at most 0.43 apart while walking, none drawn by one browser alone, every raider's windup, stroke, shot and fall on both, no refused messages. Pictures in the same folder; `lineup.mjs` draws the raiders beside the Court's and the Delve's people.
- For the owner: the PR adds an "Enemy art direction" rule to AGENTS.md. The raiders are taller and more finely modelled than the dark elves and dark dwarfs of the two instances. Four of five Orc Scout posts and one of two Orc Warrior posts per camp change hands, so fewer Orc Scout and Orc Warrior drops in Casindora.
- To release: World 1 (server and shared data) and the admin edge function (creature names in `_shared/ledger.js`). No migration. Not merged or published.

## 2026-12-22 — Release: Carving Knife on phones, fixed title bar on portrait windows, talent tree scroll (#752)

- Merged #752 (squash d0baa763) into main, after merging the latest main (#727) into the branch and re-running the checks: `npm test` 2457 pass, 0 fail; `npm run build` ok; server tests 310 pass, 0 fail; smoke ok.
- "Build and publish GitHub Pages" on d0baa763: success.
- "World 1 production verification" on d0baa763: success.
- Deploys: none needed. Client only (src/style.css, src/ui/smithy.js, src/ui/skilltree.js); this change touched no `server/`, shared `src/data` or Supabase edge function.
- Not checked: a real phone.

## 2026-12-22 UTC — Dark elf visuals, codex/dark-elf-court-finishes

Seven elves, cached rank-specific armor and weapons. See agent-logs/dark-elf-art.md in this commit. Local node --test tests/dark-elf-art.test.js passed 2/2. WebGL comparisons checked against 9426e33 and Orc Scout. Partial source checkout, full build, suite and server smoke left to CI. No deployment.
Proposal after reviewing recent visual and verification failures — add a reusable render sheet that fits the bounding box at every pose, including extended swords, and check each silhouette against the frame.
## 2026-12-22 — Market windows on phones: the item merchant and the Gilantre Exchange

- Item merchant (`mountMarket`, src/ui/hud.js): on phones the item name and count have their own line and the amount, Max and Sell share a full-width row; two columns in landscape. Before, at 390×844, the name wrapped a few letters per line. The search box, category, amount and Max now use the game's own input and button styles on every screen (Max was pale text on white).
- Exchange (src/style.css only): tighter header and cards, Filters beside the search box in portrait. In landscape the header sits beside the tabs and each column scrolls by itself, so the window no longer scrolls inside a scroll. Body height at 844×390: browse 515 → 304, sell 477 → 304, my listings 428 → 304 (304 visible). Browse in portrait, 24 listings: 3094 → 2500.
- Browser: 390×844, 844×390 and 667×375 with sample listings (browse, filters, sell, my listings); buy confirmation, away-from-Exchange and connecting states at the first two; both windows at 1280×800 desktop. A Max sale of 26 copper ore paid 104g.
- Checks: `npm test` 2458 pass, 0 fail; server tests 310 pass, 0 fail; build ok; smoke ok.
- Not checked: a real phone, a live World 1 trade, and the crypto payment steps in the new layout.
## 2026-12-22 06:55 UTC — Published: the dark raiders of Casindora (#727)
- Squash-merged as `334ff555` on the owner's go-ahead ("Yes merge and publish and deploy all updates"), after `test-and-build`, `verify` and `verify-xp-persistence` passed on the updated head `7c70352f`.
- What players get: Dark Elf Scouts, Rogues and Mages and Dark Dwarf Warriors, Cannoneers and Hunters (levels 6 to 8) among the orcs at Ashfang, Emberjaw and Sandtusk, with drops, bestiary entries and quest credit. Each camp keeps eight enemies, so there are fewer Orc Scouts and Orc Warriors there.
- The merge also adopts the "Enemy art direction" section in AGENTS.md; the owner was told of it before saying yes.
- "Build and publish GitHub Pages" on 334ff555: success. "World 1 production verification" on 334ff555: success. The live game and admin scripts contain the new enemies.
- World 1 Render deploy `dep-dcl1so3l550s7382gedg`: live at 06:54 UTC, `/healthz` build `9426e339d472` (main, with #727, #752 and #753), 0 players before and after.
- Supabase: nothing to deploy and no migration. The review note above said the admin edge function was needed; that was wrong. `_shared/ledger.js` is read only by the admin page (`src/admin`), which publishes with the site; no edge function imports it.
- Not checked: a signed-in fight at the camps on the live server. The two-hunter check ran on a local World 1.
## 2026-12-22 — Player frame: Stamina instead of Fury for Rangers (and Rogues)
- Request: "Fix the Fury label on the Ranger's resource bar".
- Cause: the frame's third meter (`play/index.html`, `Hud.updateHunter`) always showed `player.fury` labelled Fury. Ranger skills are paid from stamina and Rangers never build fury, so it sat at "Fury 100 / 100".
- Fix: the meter follows the class resource (`classMeter`): for stamina classes (Ranger, Rogue) it reads "Stamina", shows `player.stamina / maxStamina`, has a green fill and an aria-label of Stamina. Warrior, Mage and Paladin unchanged. No save change.
- Test: `tests/skill-onboarding.test.js` (8/8).
- Verification: `npm run build` ok; `npm test` 2451/2451; `node server/scripts/smoke.mjs` ok. Browser (debug guest): Ranger frame "Stamina 100 / 100", then "60 / 100" after spending 40 stamina, green fill; Warrior still "Fury 100 / 100", orange; no page errors.
- Deploy needs: Pages only (client UI; no `src/data`, server, database or edge function change).

## 2026-12-22 — Release: Player frame Stamina meter (#756)
- Request: "Yes" (merge and publish).
- Main merged into the branch twice (log-only conflicts in `progress.md`, both sides kept; the first refused merge is in `failures.md`). Local after the first merge: `npm run build` ok, `npm test` 2458/2458. CI `test-and-build` and `verify` passed on `d893455`.
- Squash-merged as `1cdd1c2`. Pages run 50998444210 and World 1 production verification 50998444291 passed. `gh-pages` `version.json` is now `{"build":"d04684a"}` (#758, merged right after, includes this change).
- No World 1 Render deploy (client-only change), no database or edge function change. Not checked: monstergate.online itself, real devices.

## 2026-12-22 — Release: the item merchant and the Gilantre Exchange on phones (#758)

- Merged #758 (squash d04684a2) into main, after merging the latest main into the branch and re-running the checks: `npm test` 2458 pass, 0 fail; `npm run build` ok; server tests 310 pass, 0 fail; smoke ok.
- "Build and publish GitHub Pages" on d04684a2: success.
- "World 1 production verification" on d04684a2: success.
- Deploys: none needed. Client only (src/ui/hud.js, src/style.css); no `server/`, shared `src/data` or Supabase edge function changed.
- Not checked: a real phone, a live World 1 trade, the crypto payment steps in the new layout.

## 2026-12-22 09:05 UTC — Casindora pass: ground, water, roads, settlements (branch `claude/confident-gates-ox402l`)
- Task: go over the whole second continent and make it complete, natural and well blended. Iteration 3. Surveyed it first with a full map (new `tools/cas-map.mjs`), the terrain audit and about 60 photos.
- Ground: every patch border in `surface()` is now a dithered threshold, with a slow colour drift, mud and gravel strips on river banks, a narrow strand round lakes, wet sand and shingle on beaches, greener grass by water, sandstone ledges in the desert, warm desert gravel and closer ash/basalt/cinder shades. Roads take their biome's colour and have frayed, worn edges.
- Pads: town, camp and gate grounds are a worn patch with rounded, uneven edges, no longer rectangles.
- Water: lakes have bays and points (held straight beside fishing spots); the river no longer builds a levee ring or a bed inside a lake, and no foam line where river, lake and sea meet; river ribbons stop inside lakes.
- Roads: 12 trails to places that had none (Ashfang, Emberjaw, Cindereye, Frostgaze, Oneye, Sandtusk, Sunwell, quarry, Briarheart, wreck, tithe barn, Thunderhold with a switchback and its own grade); the coast road reaches Gullhaven and the highland road reaches Frostvein Camp.
- Settlements: dwarf towns, orc camps, mining camps, the two fishing landings, Mirewatch and Highmead got props and buildings. Highmead had none at all: its road blocked every placement, so they now step back from the road.
- Two Glasmere/Aldwater fishing spots moved with the water (`fish_cas_1`, `fish_cas_13`). `server/roam-spots.js` regenerated (382 posts, 2189 spots).
- Verification: `npm run build` passed. `npm test` 2459/2459. `node server/scripts/smoke.mjs` ok. Terrain audit: Casindora road steps 8 → 7 (all seven are the raised sides of bridge abutments, there before), roads stopping at a border 3 → 1 (Falenstine's own), 0 seam faults, 0 water faults. Browser check in the dev guest page (software GL): move, evade, attack and the village quest talk passed at the start village, and move, evade, attack on the Emberjaw trail, at Highmead, on Glasmere's shore and on the Thunderhold climb, with no page errors. Photos reviewed before and after for 30 places.
- Not done: no shader blending between tiles (blending is dither and tint); high peaks stay plain snow; persistence tests not run (no persistence change).
- Commit: see branch head. Not merged, not deployed. On release World 1 needs a Render deploy, since `src/data` and `server/roam-spots.js` changed.
## 2026-12-22 — Exchange crypto payment screens on phones

- CSS only (src/style.css), scoped to touch phones inside `.ex`; no payment code changed.
- Payment window: in landscape it is wide with two columns, so price, amounts, time left and the pay button show together. Content height / visible at 844×390: DASH 554/348 → 368/368, quote 389/348 → 219/219, half-paid CRO 424/348 → 285/285. At 667×375 all fit too. Portrait fits as before, with each DASH code beside its amount. (The DASH "before" had an error line and no codes; the "after" has the codes.)
- Close, Cancel, Copy, View and the wallet buttons were 12–31px tall; they are now 32–44px. "Pay in crypto" stays on one line, and a crypto sale shows its full amount in portrait (it was cut to "+…").
- Browser: 390×844, 844×390 and 667×375 with stand-in orders: cards, coin picker, KLV quote, DASH quote, half-paid CRO, paid, my listings with payout wallets, and the sell form with crypto on.
- Checks: `npm test` 2460 pass, 0 fail; server tests 310 pass, 0 fail; build ok; smoke ok.
- Not checked: a real payment or wallet approval, real DASH codes (the QR library host is blocked here, so a stand-in image of the same size was used), a real phone, and the separate Gate Pass / character slot / mount payment window (src/wallet/).
## 2026-12-22 — Release: Sunless Court weapons and armor, seven dark elves refined (#754)

- Merged PR #754 as `a5be27b5` after merging main into its branch twice (conflicts only in `agent-logs/progress.md`, both sides kept). On head `e565fe09`: `npm test` 2461/2461 and `npm run build` ok locally; CI test-and-build and verify success. On main: build-and-publish, verify and Supabase Preview success.
- GitHub Pages `version.json` serves `a5be27b`.
- Client-only (`src/entities/darkElfModel.js`, `darkRaiders.js`, `pirates.js`; the server imports none of them): no World 1 Render deploy and no edge function deploy needed.
## 2026-12-22 — Player frame: no third bar for Rangers and Rogues (replaces the Stamina meter of #756)
- Request: "on hunters that do not use fury we will just get rid of the third bar as there is already a stamina bar at the bottom of the screen above the hotkey buttons."
- Which classes: Rangers and Rogues (skills paid from stamina; their empty slot 3 casts nothing since #726/#743). Mage and Paladin keep the Fury bar: their empty slot 3 casts Fury once it is full, and hits fill it.
- Change: `Hud.updateHunter` hides the Fury meter for stamina classes (`hidden`, `.hunter-meter[hidden] { display: none; }`) and stops updating it; the #756 Stamina label, value and green fill are removed. No save change.
- Test: `tests/skill-onboarding.test.js` (8/8).
- Verification: `npm run build` ok; `npm test` 2459/2459; `node server/scripts/smoke.mjs` ok. Browser (debug guest): Ranger frame shows Health and Spirit only (Fury meter `display: none`); Mage frame still shows Fury 100 / 100; no page errors.
- Deploy needs: Pages only.

## 2026-12-22 — Release: no third bar for Rangers and Rogues (#762)
- Request: "Yes" (merge and publish).
- Main (#754) merged into the branch cleanly; local after the merge: `npm run build` ok, `npm test` 2461/2461. CI `test-and-build` and `verify` passed on `4cc159e`.
- Squash-merged as `fb7666f`. Pages run 51004990726 and World 1 production verification 51004990732 passed; `gh-pages` `version.json` `{"build":"fb7666f"}`.
- No World 1 Render deploy (client-only), no database or edge function change. Not checked: monstergate.online itself, real devices.

## 2026-12-22 — Release: the Exchange crypto payment screens on phones (#764)
- Request: "Yes" (merge and publish).
- The first merge was refused (HTTP 405, conflict in this log after #762 and #763 landed). Main merged into the branch again, all checks re-run: `npm test` 2462 pass, server tests 310 pass, build ok, smoke ok. CI `test-and-build` and `verify` passed.
- Squash-merged as `082813c6`. Runs passed: Build and publish GitHub Pages 51009500064, World 1 production verification 51009499991.
- No World 1 Render deploy, database or edge function change (CSS only). Not checked: monstergate.online itself, a real phone, a real payment, real DASH codes, the separate Gate Pass / character slot / mount payment window.

## 2026-12-22 — Noreldin audit: roads, shores and borders across the whole continent
- Request: go over all of Noreldin for terrain, asset and environment problems; roads should look real, join up and not suddenly triple in width; everything should blend; the continent's edges should be naturally shaped.
- How it was audited: headless tools in `agent-logs/noreldin-audit/` build all 52 lands the way the game does and draw or measure them (`atlas.mjs` whole-continent map and road mask, `crop.mjs`, `blocks.mjs`, `roads.mjs` road widths and joins at borders, `coast.mjs` land cut at an open-sea tile line and ruled shore runs, `snap.mjs` per-land changed cells). `shots.mjs` takes in-game screenshots of the changed places (debug guest, photo mode).
- Fixed, roads:
  - Gilantre's west and east roads were as wide as the drawbridge (9 cells) for their whole length, three times any other road. They are now one road wide and flare only at the bridge (`gilantre.js` `onBridgeRoad`). The two arms from Eastleas and Hayfield bend onto it instead of meeting it as ruled diagonals.
  - Long road legs were ruler straight. `stampRoad` now lets a leg of 22 cells or more stray up to 1.9 cells, back to nothing at every given point and near tile edges, so junctions, gates and borders did not move.
  - Roads that arrived beside the road they should meet: Mirrormere/Brookside (2 cells off), Silverrun North/Crossing, Eastleas (a spike at its junction).
  - Elderwood's road ran out to the open sea on a straight causeway and stopped; it ends in a glade inland.
  - Cinderfall's road ran through a lava pool's cinder and doubled back in a hairpin at Dawnspire's border; it goes round the pool and crosses as one bend. (84, 108) is still its nearest point to the lair, so Volcanum's gate has not moved.
- Fixed, shores (`coast.js`):
  - No land now reaches a tile line that faces open sea (Silverrun Crossing's islet, Mistwood Neck, Runmouth and Silverleaf were cut square there).
  - Ground kept dry beside a road was measured in grid steps, so a road near a coast gave ruled diagonal shores (Windward's cape); it is true distance now, and the width of that shoulder varies, so a road along a coast no longer draws a straight shore beside it (Runmouth, Ashen Road, Harefield).
  - `RULED_SHORES`: extra coves on three west-coast stretches the shared line left straight.
  - Greystone: the bay under the mountain cut a sea-level notch into its flank. On the two Greystone tiles (`massif`) high ground stands and meets the water as a cliff.
- Fixed, blending (`landBlend.js`): the line between two kinds of ground (snow and grass north of Gilantre) was a row of even teeth. Lobes now differ in reach and the line is ragged in both directions.
- Tests: new `tests/noreldin-shape.test.js` (no land cut at an open-sea tile line; no road jog over 2 cells at any border; Gilantre's west road 3 to 5 cells wide). `tests/silverrun-terrain.test.js` follows the islet path's new points.
- Verification: `npm run build` ok; `npm test` 2462/2462; `node server/scripts/smoke.mjs` ok; `node tests/quest-check.mjs` exit 0. In game (debug guest, local): Gilantre west and east roads and bridge, Eastleas arms, Elderwood glade, Crossing islet, Greystone flank, snowline, Runmouth and Ashen Road coasts, Mirrormere/Brookside join, a Goldmead road, Cinderfall's road; no page errors. Before and after maps in `agent-logs/noreldin-audit/before` and `after`, shots in `shots/`.
- Seen on the maps but not changed (need a decision or a closer look in game): straight south beach along Shellbeach and Pirate Shore, and Mirrormere's north shore along the tile line; the dirt check pattern of the fields round Gilantre and Longacre's slanted field strips; rectangular deep water under Pirate Shore's piers; boxy sand strips in Elderwood and at the river mouth; Cinderfall's road is still hidden under ash for a stretch south of the lair; three one-cell width steps where roads cross borders.
- Not checked: every land on foot (most were checked on the maps only), phones, monstergate.online. Trees, rocks and other dressing are placed from the terrain and were not individually reviewed.
- Server: World 1 holds monster posts and roam spots with the ground baked in. `agent-logs/noreldin-audit/posts.mjs` compares them with the land: one Elderwood Timber Wolf stood on the removed causeway and would have been under water, so its post moved inland to (508.9, 359.2); 14 posts got their new ground height; `server/roam-spots.js` regenerated with `scripts/gen-roam-spots.mjs` (379 posts, 2166 spots). 48 other posts already differed from the land before this change (baked heights a half step off, 9 on a road); left as they were.
- Final verification after the server files: `npm test` 2462/2462 (server tests 310/310 within it), build ok, smoke ok, quest-check exit 0.
- Deploy needs: Pages and a World 1 Render deploy together (the moved wolf post and roam spots are server data; client land and server posts should go out at the same time). No database or edge function change. Not merged; on branch `claude/gifted-ptolemy-eb2tua`.

## 2026-12-22 09:41 UTC — Casindora second pass (branch `claude/confident-gates-ox402l`)
- Request: "Go over everything one more time making visual and detail improvements then merge and publish". Iteration 1.
- Main merged in first (7 commits, including the Noreldin audit #768): log-only conflicts, both sides kept; `server/roam-spots.js` regenerated on the merged tree.
- Snowfields on the peaks: frosted rock on faces and wind-scoured outcrops, blue ice in hollows, shaded drifts, and a snow line that thins over several cells of height. First try used dark stone and read as black stripes; lightened after the photo.
- Softer edges on desert gravel; fen mud nearer the sedge's colour.
- Scenery: stones along river and lake banks, twice the boulders on steep ground (desert rock in the desert), and a signpost where each of the twelve trails leaves its road.
- Verification on this tree: `npm run build` passed, `npm test` 2465/2465, `node server/scripts/smoke.mjs` ok, Casindora tests 27/27, terrain audit unchanged (7 bridge-abutment steps, 1 Falenstine border stop, 0 seam and 0 water faults). Photos reviewed: peaks (twice), marsh, Aldwater bank, Emberjaw trail start, desert, snow line. The browser core-loop check was run on the first pass's tree, not again on this one: this pass changes ground tiles, tints and scenery only, no heights or roads.
- Publish needs: Pages and a World 1 Render deploy (`src/data` and `server/roam-spots.js` changed). No edge function or database change.
## 2026-12-22 — Release: Noreldin roads, shores and borders (#768)
- Request: "Merge and publish".
- Main merged into the branch first (one log-only conflict in this file, both sides kept). On the merged branch: `npm test` 2465/2465, `npm run build` ok, `node server/scripts/smoke.mjs` ok, `node tests/quest-check.mjs` exit 0. CI `test-and-build` and `verify` passed on `f2054aa`.
- Squash-merged as `d23f66b`. Runs passed: Build and publish GitHub Pages 51015786899, World 1 production verification 51015786895.
- World 1 Render deploy `dep-dcl3qk29lscs73b6q4rg` (needed for the moved wolf post and regenerated roam spots): `/healthz` build `d23f66bfd0b8`, 0 players before and after. No database or edge function change.
- monstergate.online `version.json`: `{"build":"d23f66b"}`.
- Not checked: walking the changed places on the live site, real devices.

## 2026-12-22 — The Titan's Fold and the Emberdeep: two giant instances, their gear and rare drops

- Two new Casindora instances on the Blackrock Delve's plan (three halls, each with a side chamber and a crew behind a ward that stands while one of them lives; two keepers; a boss kept to a ring in the last hall). The Titan's Fold opens from a gate on the west side of Oneye Mesa: One-Eyed Brutes and Hurlers, Brakk the Herdmaster, Mogra the Stone-Seer, and Urgoth, the Cyclops King (six attacks, the burning gaze only below half health). The Emberdeep opens from Cindereye Camp: Cinder Thralls and Ember Casters, Skorr the Furnace Warden, Ashara the Flamecaller, and Kharzul, the Magma Lord (six attacks, three rivers of fire below half health). Kharzul is an original design in the spirit of the owner's reference picture (flame crown, black rock bands over a molten body, spiked maul), not a copy of any existing game's character.
- Six materials with models, two gate quests (Old Gorm; Ashka), bestiary entries, minimap labels, instance themes. World 1: stats, crews that return together, the four throwers on the shared ranged line, both bosses on the shared area-boss brain. No account, auth or progress system touched.
- Gear (built by a helper, merged): a forged armour set and weapons per den from its materials (12 pieces each), three rare drops from each boss and one from each mini boss (ten in all, 1% each), with models, icons and procs.
- Verified after the merge: `npm run build` ok; `npm test` 2486 pass, 0 fail (2490 pass, 0 fail after merging main at a5be27b); `npm run test:persistence` 62 pass, 0 fail; `node server/scripts/smoke.mjs` ok.
- Seen in a browser (software rendering, guest hunt, `agent-logs/giant-dens/look.mjs`): both camp gates, every hall, the wards and both boss halls drew with no page errors; pictures in `agent-logs/giant-dens/titanfold.jpg` and `emberdeep.jpg`. Boss attack poses checked on contact sheets (`models.mjs`).
- Two hunters on a local World 1 (`agent-logs/giant-dens/world1.mjs`, results in `world1-titanfold.json` and `world1-emberdeep.json`): the same giants in the same places on both screens (0 apart), the same windup and throw from a Hurler and a Caster with 7 shots seen on each screen, and the same three boss attacks with their windups on both screens. No problems reported in either den.
- Not checked: the new gear worn, forged or dropped in the running game (models were reviewed on a static stage only); a real fight through the wards from the gate to the boss by hand; the enraged attacks on screen (covered by server and data tests only); Urgoth's hearth after it was moved back; a side-by-side with an orc under the game's light at gameplay scale; phones. The den fires and wards are plain shapes beside the Delve's dressing and could take another pass.
- To release (not done, waiting for the owner): merge; World 1 deploy (server and shared data changed); apply `supabase/migrations/20261222120000_world_reward_giant_gear.sql` (until then a rare drop from these dens is refused as `invalid_gear`), then rename the file to the version `list_migrations` shows and update the three tests that read it by name (`giant-gear`, `ice-den`, `orc-drops`). Commit on branch `claude/nifty-mayer-e2xfgg`, pushed. No PR.

## 2026-12-22 — Giant instances: second visual detail round (bosses, mini bosses, both dens)

- Request: "Do another visual detail improvement round for all visuals on the bosses their armor and weapons as well as the instances them selfs".
- Bosses (`src/entities/giantModel.js`): Urgoth has a bigger head, a jewelled and riveted crown with spearheads, a tusk collar, crossed studded straps with a shield boss, a skull buckle, a spiked shield pauldron, spiked bracers and knee caps, and tusks and copper bands on his club. Kharzul has obsidian horns ringed with fire, a brow, fangs and white-hot eyes, a burning core in his chest held by obsidian claws, a ridge of spines down his back, spiked cuffs and greaves, lit and cracked rock bands, and a maul with glass spikes. The four mini bosses got their own share (harness and bracers, clay paint and tusks, core and iron cuffs, ash gorget). What burns on them is drawn untouched by the tone curve, so the fire is orange in the game and not peach.
- Dens (`src/world/wardedDen.js`, `titanFold.js`, `emberdeep.js`): every cone that stood for a rock is a flat-faced boulder or spike, every cone that stood for a fire is a fire of several tongues that flicker near the hunter and throw embers (one point cloud per den). No stalagmite stands in a doorway before a ward any more. Titan's Fold: painted standing stones with offerings, hide frames, skull totems, floor litter, richer bone heaps and loot, furs, shields and skulls on the seat, a rolled stone with painted rays and skull posts with fire bowls. Emberdeep: banded columns with rubble, ragged vents, lava pools, cracks of fire in the floor, gibbets, fuller slag falls, a toothed crucible with channels and braziers, and fire curtains of real flames under an arch with a burning skull.
- Verified: `npm run build` ok; `npm test` 2490 pass, 0 fail; `npm run test:persistence` 62 pass, 0 fail; `node server/scripts/smoke.mjs` ok. Browser look (software rendering, guest hunt, `look.mjs`) of both dens after the change: no page errors; pictures `dens-v2.jpg`, `titanfold-v2.jpg`, `emberdeep-v2.jpg`, `bosses-v2.jpg`, `cyclops-models-v2.jpg`, `cinderkin-models-v2.jpg` in `agent-logs/giant-dens/`.
- Not checked: frame rate on a phone with the added props and flickering fires; the side chambers' new props one by one; a two-hunter World 1 run after this round (nothing in `server/` or `src/data` changed in it).

## 2026-12-22 — Giant instances: gear detail pass merged, ready to release

- Request: "Yes merge and publish" (merge, World 1 deploy, database change).
- Gear art pass (built by a helper, merged): the Herdking Hide and Cindercrust Plate sets, the forged weapons of both dens, the hide mantle, and own icons for eight forged weapons. Pictures `gear-armor-v2.jpg`, `gear-weapons-v2.jpg` in `agent-logs/giant-dens/`.
- Database: the live `grant_world_reward` matched `20261219145836` exactly (md5 of the body) before the change. Applied `world_reward_giant_gear` through the MCP tool; recorded as `20261222095334`, file renamed and three tests updated. After: the live body matches the file, permissions unchanged.
- Main merged into the branch at 0e5b3b3 (one log conflict, both sides kept).
- Verified on the combined code: `npm run build` ok; `npm test` 2494 pass, 0 fail; `npm run test:persistence` 62 pass, 0 fail; `node server/scripts/smoke.mjs` ok.
- Not checked: the new gear opened in the running game's forge, bag, vault, inspect and portraits; frame rate on a phone.

## 2026-12-22 — Gate Pass payment window on phones (also character slot and mounts)

- CSS only (src/wallet/membership.css, max-width 600px or max-height 520px); no payment code changed. The Gate Pass, character slot and mount purchases share this window.
- Landscape: two columns (offer and codes left, payment right). Before, the buy button was below the fold in every state (content 547–758px in a 364px window at 844×390); now it is in view in every state. KLV, CRO, slot and mount fit without scrolling; DASH and open code boxes scroll a little under the pinned buttons.
- All phones: the token picker sits above the amount, the button row is pinned to the bottom edge, buttons were 11–36px and are 36–44px (at 360px wide the plan rows are 34px), smallest text 7–8px is now 10px, code fields use 16px text so iOS does not zoom.
- Browser: nine states (KLV quote, both code boxes open, DASH quote, DASH transaction id, CRO, price error, slot, mount, token warhorse) at 390×844, 360×640, 844×390 and 667×375 with stand-in server answers on a bare page with the game's stylesheets: no overlaps, no sideways spill, no page errors. Desktop 1280×800 measured the same before and after for the KLV, codes, CRO, error, slot and mount states.
- Checks: `npm test` 2495 pass, 0 fail; server tests 316 pass, 0 fail; build ok; smoke ok.
- Not checked: a real payment or wallet approval, a real phone, the window opened inside the running game.
### Humanoid enemies hold their weapons properly · 2026-12-22 UTC

- Branch `claude/humanoid-weapon-grips`. Asked for: go over every humanoid mob and boss, in and out of instances, and correct how they hold their weapons; orcs and elves held their blades straight down.
- Warband rig (`orc.js`, `darkRaiders.js`, `monsters.js`): the Orc Scout, Dark Elf Scout and Dark Elf Rogue had no wrist, so the blade ran on from the forearm to the floor. They now share `BLADE_GUARD`: point up and forward at rest and walking, turned at the wrist through the swing.
- Shared fighter rig (`pirates.js`, `pirateAI.js`): the resting pitch was below level. `GUARD` raises it for pirates, court elves, Blackrock dwarfs, the cyclops brute and the cinderkin with blades and mauls; the Pirate King and Dark Prince no longer trail their swords through the ground. The Herdmaster, Stone Seer and Flamecaller hold their staffs upright by the shaft (`parts.staff`); the arbalest carries his crossbow level and no longer throws it over his head as it looses. The builders stand in the same poses, so the codex and landing page match.
- Checked and left alone: Orc Warrior and Warlock, dwarf warrior, cannoneer and hunter, dark elf mage, the three hammer kings (in play; their codex pose now shoulders the weapon too), the knights, Grimthresh, the Yeti King, strawlings. Damage, timing and reach are unchanged.
- Verification: contact sheets of every humanoid at rest, walking, winding up and striking, all thirty boss-king skill poses, and codex portraits (`agent-logs/weapon-grips/sheets.mjs`; a sample in `before-after.jpg`). New `tests/weapon-grips.test.js` pins the holds. `npm test` files run in three parts: 2,498 passed, 0 failed. `npm run build` and `node server/scripts/smoke.mjs` passed. No live gameplay session. Pages needs publishing; the World 1 server is not changed.

#### Release: humanoid weapon grips · 2026-12-22 UTC
- PR #773 merged to main as `9ef68732` with `test-and-build` and `verify` green on the head.
- Pages: `build-and-publish` and `verify` passed on the merge; the published `version.json` reads `9ef6873`.
- World 1: not deployed, not needed (no server or shared data change). No edge function or database change.
- Not checked: a live fight on monstergate.online (not reachable from the work environment).

## 2026-12-22 — Release: the Titan's Fold and the Emberdeep (#771)

- Merged #771 (squash b2868d2) into main. "Build and publish GitHub Pages" and "World 1 production verification" on b2868d2: success. monstergate.online `version.json` is `{"build":"b2868d2"}`.
- World 1: Render deploy dep-dcl581a9lscs73bc6ep0 live at 10:43 UTC; `/healthz` answers ok with build b2868d27c178; startup log clean.
- Database: `20261222095334_world_reward_giant_gear` applied before the merge. No edge function changed.
- #770 (Casindora ground) reached main just before #771, so the combined main was tested before the World 1 deploy: `npm run build` ok; `npm test` 2494 pass, 0 fail; `npm run test:persistence` 62 pass, 0 fail; smoke ok. Both camp gates photographed on the new ground: standing level and clear.
- Two hunters on a local World 1 with the final branch code, both dens: no problems.
- Not checked: a signed-in hunter in the live game, a live rare drop, the new gear in the game's menus, frame rate on phones.

## 2026-12-22 — Release: the Gate Pass, character slot and mount payment window on phones (#774)
- Request: "Merge and publish".
- The first merge was refused (HTTP 405, conflict in this log after #773 landed). Main merged into the branch and all checks re-run: `npm test` 2499 pass, server tests 316 pass, build ok, smoke ok. A log-only commit (#775) was then merged in; CI `test-and-build` and `verify` passed on the final head.
- Squash-merged as `18cbdbd1`. Runs: Build and publish GitHub Pages 51040694237 success, World 1 production verification 51040694199 success.
- No World 1 Render deploy, database or edge function change (CSS only). Not checked: monstergate.online itself, a real phone, a real payment, the window opened inside the running game.

## 2026-12-22 10:33 UTC — Frozen Throne art
- Branch codex/frozen-throne-art, commit “Rework the Frozen Throne, Yeti King, snow wolves and glacier equipment”. Based on b2868d2. Art only, pending human review.
- Verified 3 focused art tests, two-client smoke and WebGL pairs for the hall, both enemies and their poses, three armor styles, accessories, all 14 weapons and rare materials. Build and full suite delegated to PR checks. No physical phone frame timing.
- Proposal after reviewing recent failures — include the expected actor animation inputs and per-pack triangle counts in future screenshot checks.

## 2026-12-22 — Release: Frozen Throne visual overhaul (#772)
- User requested merge and publication. Current main advanced after review, so main was merged into the branch with both append-only logs preserved. Pull-request and World 1 verification passed on the combined head.
- Squash-merged #772 as `b130defe`. This release-note commit triggers the GitHub Pages publication workflow. No World 1 server or database change is required because this release changes client visuals only.
- Physical phone frame timing remains untested.

## 2026-12-22 — Release: Casindora ground, water, roads and settlements (#770)
- Request: "Go over everything one more time making visual and detail improvements then merge and publish".
- PR #770 was brought up to date with main twice (log-only conflicts, both sides kept; roam spots regenerated on the merged tree). CI `test-and-build` and `verify` passed on head `86c5e6d8`. Squash-merged as `dff496f6`.
- On the merge commit: "Build and publish GitHub Pages" run 51028308529 success; "World 1 production verification" run 51028308617 success.
- Pages: `gh-pages` `fd5e57e6` has `version.json` `{"build":"601db46"}` (a later main commit that contains `dff496f6`).
- World 1: Render deploy `dep-dcl5psifngtc73a7vpa0`, started 11:20 UTC, about 2 hours after the merge (the session's worker restarted in between). Until then the live server ran the old roam spots against the new client land. `/healthz` now reports build `601db464857e`, 0 players.
- No database or edge function change.
- Not checked after release: monstergate.online itself in a browser, a real device, the browser core loop on the second pass's tree (run on the first pass only).
- Owner follow-up: AGENTS.md rule proposed in `failures.md` (run the Casindora tests first after changing lake or river shape): waiting for approval, not applied.
## 2026-12-22 — Budge Nest art
- Branch codex/budge-nest-art, commit “Detail the Budge Nest and distinguish its giant and green dragons” from 78bfb3f. Client visuals only. Added forked elder horns, cheek spurs, raised snout plates, wing markings, new shell and straw models, moss, alpine flowers and path variations.
- Compared original and revised Three.js scenes with identical lighting and cameras. Matched all 14 posts, 119 collision circles and every sampled cell height. Green 51902 triangles, Giant 56774. Both new Node tests and two-client server smoke passed. Full build and suite routed to PR CI for the complete checkout. No physical mobile timing or manual quest run. Unpublished pending review.
- Critic reviewed 12 recent failure entries including the Frozen Throne wolf cost and dwarf face obstruction. Proposal for review only: record triangle counts beside a gameplay-angle and close-up render before committing creature edits. Verify on the next creature by comparing counts and checking facial visibility in both views.

## 2026-12-22 — Giant dens' gear: third visual detail round (armor, trinkets, weapons)

- Request: "Do another round of improvement on the visuals graphics and detail for the armor / trinkets and weapons".
- Weapons, shields, trinkets, icons (`weaponsGiant.js`, `weaponsMagma.js`, `icons.js`): gold claws, glass hooks, fins, hoops, chains and drips on the cinderkin weapons; extra tusks, copper nails, amber eyes, thongs, fleece and spurs on the cyclops ones; a gold bezel and drops on the Heart, teeth and beads on the Eye, gold claws on the Signet, trim on all three shields; own icons for both two-handed mauls and both daggers.
- Armor (built by a helper, merged; `armorGiant.js`, `armorMagma.js`, `capes.js`): Herdking Hide has a skull-crown helm with a brow eye and temple tusks, bone-dome pauldrons, pelt collar and back, a tabard kilt and bone knee cops; Cindercrust Plate has a furnace-mask helm with a glass fin and horns, cleaner plates with fire only where placed, lamed pauldrons with glass shards and a designed back; the King's Mantle is three pointed hide panels with a pelt yoke and a larger eye.
- Fire and burning eyes on this gear and on a hunter wearing either set are drawn past the tone curve (`hot` on the sculpt, `HOT_WEAR` in `humanoid.js`).
- Verified: `npm run build` ok; `npm test` 2499 pass, 0 fail; `npm run test:persistence` 62 pass, 0 fail; `node server/scripts/smoke.mjs` ok. Sheets rendered with the game's builders with no page errors: `gear-armor-v3.jpg`, `gear-weapons-v3.jpg` in `agent-logs/giant-dens/`.
- Not checked: the gear in the running game (forge, bag, vault, inspect, portraits, remote hunters), the new fire colour under the game's own renderer, attack animations, cape against the new back pieces, phones.
- Not released: pushed to the branch only.

## 2026-12-22 — Release: giant den armor, trinkets and weapons, third detail round (#780)

- Merged #780 (squash 212724b9) into main. "Build and publish GitHub Pages" and "World 1 production verification" on 212724b9: success. monstergate.online `version.json` is `{"build":"212724b"}`.
- Main merged into the branch first; one conflict in `capes.js` (the Frozen Throne's cape pattern and the hide cape's edge), both kept. After it: `npm run build` ok; `npm test` 2504 pass, 0 fail; `npm run test:persistence` 62 pass, 0 fail; smoke ok.
- Seen in the running game (guest hunt, software rendering, `agent-logs/giant-dens/worn.mjs`, picture `worn-v3.jpg`): both sets with sword, shield, necklace and mantle, front and back, and the bag, character sheet and portrait. Fire is orange; no page errors. The first run set the weapon without the level requirement, so the game kept the old sword in hand; the script now puts gear on as the bag does.
- Deploys: no World 1 deploy, database or edge function change needed (client art only).
- Not checked: the forge and inspect screens, other weapons in the running game, attack animations, a second hunter's screen, phones.

## 2026-12-22 — Mage casts, ranger shots and footwork while fighting

- Branch `claude/confident-gates-ox402l`. Looks only: hit moments, release beats, fire rate, damage and speeds are unchanged, and it all sits in the shared pose code, so other hunters show it too.
- Footwork: the legs follow the way travelled (`steerLegs`, `gait` in `hunterGait.js`): hips turn part way, sidesteps reach across, backing off runs the stride in reverse. Shooting, basic casts and spells on the move now step instead of sliding. Foot slip as a share of travel, same measure before and after: sidestep 1.48 → 0.71-0.78, backing off 1.88 → 0.43, sidestep while shooting about 1.27 → 0.6. Lowest foot within 5 mm of the floor in the directions rechecked.
- Hands and weapon travel (`settleWeapon`, `settleFreeHand` in `player.js`): the largest one-frame turn of a staff or wand was 130 degrees, now about 23 (icenova with a staff 28; the wand's third step whirls the whole body and is not counted).
- Ranger: three different shots each for longbow, shortbow and crossbow (one repeated before); limbs bend, the string hums after the release, the arrow waits for the fingers.
- Mage: staff and wand chains re-timed so the strike travels; meteor, inferno, ice nova, glacier, stormcall and thunderclap (wand) no longer freeze mid-spell; raised arms float. Howl, marked prey, call wolf and venom burst likewise.
- Verified: `npm test` run in four parts 2509 pass, 0 fail; `npm run build` ok; server smoke ok. Live key-press loop as ranger and as mage (idle, walk, turn, attack, roll, skill): no page errors. `agent-logs/mage-rogue-anim/two-hunters.mjs` on a local World 1: both hunters' footwork, all three chain steps and the bow bend seen on both screens.
- Not checked: phones, a real graphics card, quests and village by hand (covered by the test suite only), every one of the 34 skills by eye after the change.
- Not released: pushed to the branch only.
## 2026-12-22 — Two-handed hammers carried by the middle of the handle

- Request: two-handed hammers were held far down the handle while just carried; hold them about halfway, as staffs are. Iteration 1.
- Cause: the one-handed mid-haft carry covered staffs, scythes and two-handed axes only, so all 37 two-handed hammers fell back to the two-fisted guard with the fist 7–20% up from the end.
- Change: `haftCarry` (weaponCombat.js) names two-handed axes and hammers, `haftSlide` (hunterArms.js) says how far each slides through the fist (axe 45%, unchanged; hammer 40% of the full length, about the middle of the bare handle since the head takes the last quarter to third). Used by the hunter in the world (and other players' hunters, which share it), the character-select camp and the menu pictures of a hunter. Menu pictures of two-handed axes now match the world too. Swings still slide the hands back to the end of the handle with both fists on it. One-handed hammers and pickaxes are unchanged.
- Checks: `npm test` 2505 pass / 0 fail, server tests 316 pass / 0 fail, `npm run build` ok, `node server/scripts/smoke.mjs` ok. weapon-rig now checks every two-handed hammer in the catalog: fist position, free hand off the haft, clear of the body and the ground, both hands back for the swing. In a browser (solo debug game) the iron hammer measured 39–40% standing and running; looked at the camp with three hammers and the menu picture.
- Not checked: two live clients side by side, a real phone.
- Follow-up (same day): menu pictures of a hunter and of an armor set now hold staffs and scythes by the middle too (`haftHold` in src/ui/catalog.js, shared with axes and hammers); the world and the camp already did. Looked at two staffs, a scythe and three sets in a browser. The new test first failed on `staff` and `scythe`, which are not real item names; it now uses real ones.
- Status: approved for merge and publish.

## 2026-12-22 — Release: two-handed hammers, staffs and scythes held by the middle (#783)

- Merged as 1c45c740. "Build and publish GitHub Pages" and "World 1 production verification" both succeeded on that commit.
- Players see: a two-handed hammer is carried in one hand at about the middle of the handle, on their own hunter, other players' hunters, at character select and in menu pictures. Menu pictures of hunters and armor sets also hold staffs, scythes and two-handed axes by the middle. Swings are unchanged.
- Deploys: no World 1 deploy, database or edge function change needed (client only).
- Not checked: two live players side by side, a real phone, the live site itself (this session's network blocks it; the two runs are the evidence).
- Then merged main (#783, long weapons held by the middle; only this log conflicted, both sides kept). After it: `npm test` in parts 2510 pass, 0 fail; build ok; smoke ok; the weapon-travel measure is unchanged.

## 2026-12-22 — Release: mage casts, ranger shots and footwork while fighting (#785)

- Merged #785 (squash a6a219f0) into main. "Build and publish GitHub Pages" and "World 1 production verification" on a6a219f0: success. monstergate.online `version.json` is `{"build":"a6a219f"}`.
- PR checks `test-and-build` and `verify`: success on 37394666. Local checks are in the entry above.
- Deploys: no World 1 deploy, database or edge function change needed for this (client pose code only; nothing under `server/`, `src/data` or `supabase/` changed).
- Not checked: the live site by playing it, phones, a real graphics card, about half of the 34 skills by eye.
## 2026-12-22 — Rare drops for the Sunless Court and the Blackrock Delve
- Request: rare drops for the bosses and mini bosses of the dark elf and dark dwarf instances, since they have no monster parts: a full armor set and a full weapon set from each boss, five rare drops from each mini boss, one for each class.
- Reading taken: each captain (Vael the Shadowguard, Gorrim the Slagmaster) drops five weapons, one per class. Each ruler (Prince Noctyr, King Black Rock) drops five weapons, one per class, and a five-piece armor set (helm, chest, arms, legs, boots) that any class may wear (it asks for Defense, not a class). 20 weapons and 10 armor pieces, found only, never forged. Each piece falls one kill in fifty (`COURT_DELVE_DROP_CHANCE` in `src/data/courtDelveGear.js`; the admin Balance tool can change it).
- Vael: Shadowguard Sabre (Warrior), Veilkeeper greatsword (Paladin), Duskwatch Bow (Ranger), Veilglass Wand (Mage), Nightglass Stiletto (Rogue). Hit effect "Veilcut".
- Gorrim: Slagmaster's Twinaxe (Warrior), Underforge Hammer (Paladin), Slagthrower crossbow (Ranger), Cinderglass Rod (Mage), Slagglass Shiv (Rogue). Hit effect "Slagburst".
- Noctyr: Twin Eclipses (Warrior), Nightfall greatsword (Paladin), Sunless Longbow (Ranger), Staff of the Black Sun (Mage), Courtblade of Noctyr (Rogue), and the Regalia of the Sunless Court (+50 health, +50 mana, +24 stamina, +8% critical chance with all five). Hit effect "Black Sun".
- Black Rock: Delvecleaver (Warrior), Black Rock's Runehammer (Paladin), Heartcoal Warbow (Ranger), Sceptre of the Delve (Mage), King's Gavel (Rogue), and the Plate of the Dark Dwarf King (+100 health, +30 mana, +20 stamina). Hit effect "Kingsfall".
- Damage sits about a fifth above the forged weapon of the same kind at the captain's and ruler's place in the level order, and at or under Volcanum's forged line. Weapon effects fire on 12% of hits, each worn piece adds 3%, as for other rare drops.
- Built: data in `src/data/courtDelveGear.js` (catalog, drop tables, sets), hit effects, 20 sculpted weapon models (`src/entities/weaponsCourt.js`, `weaponsDelve.js`), two armor painters (`armorNoctyr.js`, `armorBlackrock.js`), 20 bag icons, swing trails and slash colours for the 12 melee weapons, the World 1 reward list, and a database migration that adds the 30 ids to `grant_world_reward` (built on main's giant gear migration). Models were sculpted by four helper sessions, one file each; I reviewed every picture.
- Changed after review: the short bow's recurve eased so its string clears the grip (`tests/weapon-rig.test.js` refused it); the Court weapons' glass lifted from black to dark indigo, in two steps, because they could not be seen against the bag's dark ground; five descriptions brought in line with the models.
- Pinned lists updated in the same change: rare daggers, greatsword count (35 to 37), found hammers, the "newest reward migration" in `tests/ice-den.test.js`, `tests/orc-drops.test.js` and `tests/giant-gear.test.js`.
- Verification on the branch after merging main (`4f8e5b00`): `npm run build` passed; client tests 2198/2198 (two halves); server tests 325/325; `npm run test:persistence` 62/62; `node server/scripts/smoke.mjs` ok. New tests: `tests/court-delve-drops.test.js` (10) and `server/tests/court-delve-drops.test.js` (9: a lucky kill of each of the four pays every piece and looting grants it; a roll just over one in fifty pays none; the record store pays each id once).
- Two-client check (`agent-logs/court-delve-drops/world1.mjs`, local World 1, two browsers): both sets and all 20 weapons were drawn the same on the wearer's screen and the other hunter's, and the server's record matched; the bag and character sheet opened with the pieces; no server refusals or page errors. Each of the four hit effects, set off by one hunter's blow, was drawn on the other hunter's screen with the same counts of rings, shards, sparks and glows. Pictures of every weapon and both sets (item, in hand, each piece alone, mixed with other sets) were reviewed.
- Not checked: the swing and bow-draw animations with the new weapons by eye (the trail positions come from the models' measurements and a test); each hit effect's look beyond one small picture; a mage's robe hem under the Regalia's chest; the character-select camp; real devices; drops on the live server.
- Publish needs: Pages, a World 1 Render deploy (`src/data` and `server/persistence/rewardGear.js` changed), and the database migration applied to Supabase (applied as `20261222145749_world_reward_court_delve_gear.sql`, see the release entry). Until the migration is applied a dropped piece cannot be paid into a hunter's record on the live database, so the migration must go first.

## 2026-12-23 — Release: rare drops for the Sunless Court and the Blackrock Delve (#782)
- Request: "Merge and publish and add release note".
- Database first: `world_reward_court_delve_gear` applied to Supabase through the MCP tool. `list_migrations` recorded it as `20261222145749`; the repo file was renamed to that version and the four tests that read it by name updated, in the same pull request. Checked after applying: one migration row, `grant_world_reward` names the 30 new ids and the giant gear, and only `service_role` may call it.
- Main was merged into the branch three more times before the merge (#783 and #785 touched `player.js` and merged cleanly; the rest were log conflicts, both sides kept). On head `de62ce60`: client tests 2204/2204, `npm run build` ok, `node server/scripts/smoke.mjs` ok, CI `test-and-build` and `verify` passed. Server tests 324/325 in the run that shared the machine with the client tests and the build: `queued floods close the socket but keep the account place` failed on `joinQueue.entry(BEA)?.disconnectedAt`; `server/tests/join-queue.test.js` then passed 18/18 three times alone, and the 325 passed on the head before. Read as a timing failure under load, cause not confirmed. Persistence tests 62/62 on the head before.
- The merged head `e8aa44c2` differs from `de62ce60` by `agent-logs/progress.md` only (a release note that landed on main), so CI was not waited for again on it.
- Squash-merged as `bc6cbeaf`. Runs passed on it: Build and publish GitHub Pages 51094634180, World 1 production verification 51094633956.
- World 1 Render deploy `dep-dclhpaifngtc73ch9i10`: `/healthz` build `bc6cbeaf7d79`, 0 players before and after. The server was on `601db464857e` before it.
- monstergate.online `version.json`: `{"build":"bc6cbea"}`. No edge function imports the changed files; none redeployed.
- Not checked: a kill of a captain or ruler on the live server, the new gear on the live site by eye, real devices. The two-handed pieces (Runehammer, both staffs, both twinaxes) were pictured before #783 moved the two-handed grip to the middle of the handle; tests pass on the merged code but the new hold was not looked at with these weapons.

## 2026-12-22 — Monsters: wrists, ankles, hanging claws and leg timing

- Request: improve hands, claws, wrists, ankles and the movement of arms and legs on all monsters; claws such as the Yeti King's must hang down, not stick straight out.
- New `src/entities/limbJoints.js`: gives 55 monster types that had no foot joint one (and wrists on the humanoid ones; split legs on the budge dragons and the boar) by cutting the built limbs at the joint and closing the ends. The planted foot stays flat, the heel rises off the toes, the body rides on the standing foot, a free hand hangs and trails the arm. It all follows from the monster's shared pose, nothing random.
- Knees now fold while the leg swings through (`kneeLift`) in the pirate, area boss, Black Rock, Dark Prince, Pirate King, knight, yeti and camp rigs.
- Yetis: hands sculpted again on their own wrist, fingers and ice claws hanging; the King's axe hand is a fist round the haft. Demons: arms hang at the sides, feet flatter. Snow Yeti: its server strike now plays the claw rake (it showed no strike pose before).
- Verified: `npm run build` ok; `npm test` 2512 pass, 0 fail; `npm run test:persistence` 62 pass, 0 fail; `node server/scripts/smoke.mjs` ok. All 77 types run through idle, walk, strikes and death in Node without errors or foot jumps. Lower foot within 3% of body height of the ground on all 39 two-legged jointed rigs. Sheets (`agent-logs/monster-joints/sheets.mjs`) looked at for about 35 types; `before-after.jpg` beside it.
- Not checked: the running game (live fights, two hunters side by side, frame rate in a crowd), phones, the types not drawn (mostly recolours on the same rigs; insects and crabs unchanged).
- After merging main (#782, #785): build ok; `npm test` 2536 pass, 0 fail; `npm run test:persistence` 62 pass, 0 fail; smoke ok. Released through #788.

## 2026-12-23 — Release: monsters' wrists, ankles, hanging claws and leg timing (#788)

- Request: "Yes merge and publish".
- Squash-merged as `5bc0b1e5` after CI passed on the head `03789c01`. "Build and publish GitHub Pages" 51217180690 and "World 1 production verification" 51217180725: success. monstergate.online `version.json`: `{"build":"5bc0b1e"}`.
- World 1 stays on `bc6cbeaf7d79`: nothing under `server/`, `src/data` or `supabase/` changed since, so no Render deploy, database or edge function change was needed.
- What players see: yeti claws hang down, feet stay flat and roll off the toes, free hands hang and swing, knees bend as the leg comes forward, demons' arms hang at their sides, Snow Yetis swipe when they strike.
- Not checked: live fights on the site, two players side by side, frame rate in a crowd, phones.
## 2026-12-22 08:04 UTC — Review fixes for the dark elf art (follow-up to #754)
- #754 was merged and published by another session while this review was running, so the fixes come as their own change. #754 gives the Sunless Court's Blade, Hexer, Shadowguard and Prince their own faces, armour, skirts, greaves and swords in place of the pirates', and adds jewellery, collars and guards to Casindora's three dark elves. Models only: no stats, posts, drops, server or shared data.
- Fixes from the review: the Shadowguard's hair no longer shows through the helmet; the camp elves' collars are closed plates instead of rib-like stripes.
- Cost against main: triangles between 18% fewer and 7% more per model, up to four more draw calls each, build time no slower. Pirates and dwarfs share the rig and are unchanged.
- Verified: `npm run build`; client tests 2152 passed (one new: no hair through the helm or hood), 0 failed; server tests 310 passed, 0 failed (run before moving onto the newest main, which changed only the HUD and logs); `node server/scripts/smoke.mjs` ok. Court model sheets through every stroke of the four ranks, and the camp lineup.
- Two hunters on a local World 1 through the whole Sunless Court (`agent-logs/sunless-court/world1.mjs`): "ok: both screens agree" on the third run (also before that move). Same guards, strokes, bolts and Prince attacks on both screens, and every veil fell for both. The first two runs failed on the check's own timing (see `failures.md`).
- To release: the site only. No World 1, Supabase or migration change. Not merged or published.
