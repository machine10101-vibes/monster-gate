# Bellwarden, the Drowned Belfry: build log (monster 3 of 3)

Task: add the boss Bellwarden (`bellwarden`), its minion Shellscuttler (`shellscuttler`) and the den The Sunken Belfry (`belfry`, origin 1900/800, 90 x 180, level 85). Mirrors Varkarn (cebfa04, 3eb6b74, 1847796).

## Progress
- Data and den: src/data/bellwarden.js (palette, 5 skills shared by solo, server and telegraphs), src/data/bellwardenDen.js, src/world/bellwardenDen.js (winding tide tunnel, 4 grottos with tide pools, wrecks, kelp, the drowned church arena with broken pillars and pews, sea arch, lights, exit gate).
- Monsters: bellwardenModel.js, bellwardenAI.js (sideways scuttle, lunges, crush/sweep/toll/surge/spray with telegraphs, VFX and shake; enrage below half health: windows blaze, bell tolls between attacks, geysers), shellscuttlerAI.js (pinch and brine spit, lantern/helmet/jar shells), belfryAI.js family.
- Server: STATS, posts, zoneAt, HEAVY loot, BELLWARDEN_KIT on the shared area-boss brain (tickBellwarden).
- Outer gate on Greywatch Strand at world (2564, 330), Falenstine city-local (404, 42), with a wreck, rocks and light; portals belfry-in / belfry-out.
- Gear: 7 materials with models, 11 weapons (+ generated two-handed hammer with its own model), shield, hymnal, plate/leather/cloth sets (armorBellwarden.js, rendered on the hunter), trophies, icons.
- Rare drops: bellwardenclaw (greatsword) and bellwardenknell (necklace), 1% each, Tidetoll proc with FIRE visuals, World 1 migration 20261204133000.
- Quest 'belfry' (The Drowned Belfry) from Mira after 'ironhide', level 85.
- Tests: bellwarden-den.test.js, bellwarden-gear.test.js; shared tests updated (budge-nest, dens, monster-armor, monster-trophies, monster-weapons, ice-den newest migration).

## Failures and retries
| Time (UTC) | Task | Iter | Approach | Exact error | Root cause | Retry reason | Outcome |
|---|---|---|---|---|---|---|---|
| 2026-12-04 | weaponModels wiring | 1 | patch anchors copied from cebfa04 | anchor not found (heavyMonsterHammer, varkhammer_twohand) | those builders moved to twoHammersBoss.js since Varkarn | anchors stale | added builders at current anchors |
| 2026-12-04 | shellscuttler AI | 1 | `m.id % 2` for side | NaN side | monster id is a string | wrong type | use m.crabSide |
| 2026-12-04 | tests | 1 | npm test | monster-weapons: `bellhammer_twohand` has no model | catalog auto-generates `_twohand` hammers, models are per monster | missing builder | bellTwoHammer in weaponsBell.js |
| 2026-12-04 | tests | 1 | npm test | monster-armor: varkarncloth vs bellwardencloth helm 6 voxels, arm 39 voxels apart | both hoods/sleeves built from the same shell helpers | silhouette too close | bell peak, kelp lappets and fronds |
| 2026-12-04 | tests | 2 | npm test | weapon-rig: `bellwardenclaw: support grip is in front of the chest` | weaponFamily keyed on held name; 'bellwardenclaw' resolved to 'tool', not 'heavy' | wrong family | weaponCombat: held === 'bellwardenclaw' is heavy, next to volcanumwing |
| 2026-12-04 | den test | 1 | near wall closed | row 179 open | entry hall reaches the edge behind the exit gate (same as Varkarn) | test too strict | assert openings only behind the gate |
| 2026-12-04 | screenshots | 1-3 | fixed wall-clock waits | gate/hunter missing or occluded in shots | swiftshader renders a few frames/s; respawn invuln flicker hid the hunter; camera framing | bad captures | wait for rendered frames, clear invuln, reframe |

Similar-failure review: two failures came from anchors/assumptions copied from the Varkarn commits that have since moved. Proposed improvement (needs human approval): note in the brief template that shared builders (two-handed hammers) now live in twoHammersBoss.js and that held-name families must be checked in weaponCombat.js.

## Verification evidence
- `npm ci`: ok, 0 vulnerabilities.
- `npm test`: 988 tests, 988 pass, 0 fail.
- `npx vite build`: exit 0.
- `node server/scripts/smoke.mjs`: "smoke ok: two clients, move + chat in sync, /healthz ok".
- Playwright (chromium, swiftshader, deviceScaleFactor 2): booted as guest, teleported to the gate, walked through it into the den (realm cave, 16 belfry monsters), boss reached spraywind/spray, tollwind/toll, surgewind/surge, sweepwind/sweep, crushwind/crush and a lunge across runs; zero page errors. Shots in agent-logs/bellwarden-shots/: a-outer-gate, b-den-approach, c-boss-close, d-boss-attack, d2-boss-enraged, e-armor-raredrop.
- Not verified: enrage geysers and the bell toll between attacks were not captured in a screenshot (enrage forced at 40% hp showed only chase/crushwind in 7 s); World 1 geysers are cosmetic (the server runs only the five skills); the Supabase migration was not applied to a database.

## Commit and deployment
Committed on the worktree branch; not pushed, not deployed.
