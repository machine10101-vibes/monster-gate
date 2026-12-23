# 2026-12-23 — The Ironhide Hollow, the Titan's Fold and the Emberdeep rebuilt

- Request: "do the same visual upgrading for the Ironhide hollow the Titans fold and the ember deep instances then merge and publish all", with before and after images.
- Looks only. Floor plans, arrival points, guards, wards, bosses, drops and everything World 1 runs are unchanged. All of it comes from fixed seeds, and what moves runs on World 1's clock, so every screen shows the same den.
- The Ironhide Hollow (`src/world/varkarnDen.js`, `hollowProps.js`): sandstone in beds, wind ripples, falling sand, amber with a vein that beats from the vault, egg clutches, burrow mouths with eyes in them, tusk arches, shed wing cases, wind-cut pillars and sunlight through the vault's roof.
- The Titan's Fold (`titanFold.js`, `foldProps.js`): the flock asleep in straw behind tree-trunk hurdles, bone heaps and a great rib cage, meat racks and cook-pots, standing stones cut with the eye, painted walls, an eye painted across the Rockery's floor, a hoard, the King's seat, a hearth with an ox on the spit, and rolled stones with the eye on both faces.
- The Emberdeep (`emberdeep.js`, `emberProps.js`): basalt columns with fire in their joints, a floor of plates with fire showing between them, slag falls, pools of fire, brimstone, a garden of black glass trees, anvils, gibbets, the Crucible with seven split stones, fire running out from it in rings, and curtains of flame between horns.
- Shared: `denCraft.js` (shelved rock, stone painted with every lamp's light, the skin of markings, fire, sparks, lava, water, falling sand) and `denStone.js` (voxel stonework, also used by the Darksycle Den, whose shapes are unchanged by checksum). `wardedDen.js` now frames only the Fold and the Emberdeep. The lakes, pools and lava of every Casindora den move now (`casindoraDens.js`).
- New tests: `tests/den-looks.test.js` (12): each den is dressed only when a hunter goes in; every guard, the boss and the gate can be walked to past the props; guards have room to stand; two builds are identical; each ward shuts and opens.
- The way through each ward: horned or fire-ringed posts stand at the mouth of each way, where a hunter sees them from the hall.
- Distance: stretches of the Fold and the Emberdeep that lie wholly past the end of the fog are not drawn, measured from the camera the way the fog is.

## Failures and retries

- 2026-12-23, Ironhide Hollow, iteration 1. Rock faces came out slate grey. Cause: DIRT wall tiles become STONE below the third course. Retry: PATH tiles tinted to sandstone. Fixed.
- 2026-12-23, Titan's Fold, iteration 1. Straw floor looked like decking, footprints like raised black boxes. Cause: the farmland tile's furrows; prints stood above the floor in near-black. Retry: PATH tile with straw drawn over it; prints sunk level and lightened. Fixed.
- 2026-12-23, Emberdeep, iteration 1. Ash heaps had square corners, thorns floated beside the ward horns, and a gateway arch did not step out of the camera's way. Causes: heaps filled their box; thorns ignored the horn's curve; the arch was a child of the ward's frame, so its sight line was worked out in the wrong place. Retry: cut by radius, follow the curve, place the arch in the den itself. Fixed.
- 2026-12-23, `tests/den-looks.test.js`, iteration 1. 1 of 11 failed: "its stone has its markings". Cause: the Hollow's mesh was named `varkarn-veins`, not `varkarn-skin`. Renamed. Passed.
- 2026-12-23, gateways, iteration 2. In the pictures the posts beside each ward could not be seen. Cause: they were placed from the ward's nominal width, but the tunnel is only 6 to 8 m wide there, so they stood inside the rock. Retry: find where the way opens into the hall and stand them there, before the other props are set out. Fixed; every guard can still be reached.
- 2026-12-23, leaving out far props, iteration 1 (found on review, before any release). The cut-off was measured from the hunter with 12 m allowed for the camera, but the free camera stands up to 40 m back, so props could have vanished in plain sight. Retry: measure depth from the camera, as the fog does. New test looks from four cameras, one at 38 m. Passed.
- 2026-12-23, full suite, iteration 1. 2 of 2,700-odd failed. (a) `glow-nan-guard`: "wrap the base in max(..., 0.0) or clamp(..., 0.0, 1.0): src/world/denCraft.js:391: pow(1.0 - d, ...)". Cause: a new halo shader without the guard. Fixed in the shader. (b) `gaps-sync`: "varkarnDen runs its bits on the clock". Cause: the test looked for the old per-frame dust, which the Hollow no longer has; its dust is now a function of World 1's clock in the shader. The test now asks for the clock in the rebuilt dens, and that none of their files has dice or a clock of its own. Both passed on the retry.

## Checks

- `npm run build`: passed. `node server/scripts/smoke.mjs`: passed. `npm run test:persistence`: 62 of 62.
- Full `npm test`, run in four parts: every test passes after the two fixes above.
- Walked through a ward in a browser in the Fold and the Emberdeep: held while its crew stood, through once they fell. No console errors.
- Every guard, both bosses and every gate can be walked to: 21,201 of 21,306 floor spots reachable in the Fold, 21,150 of 21,308 in the Emberdeep; the rest are under props.
- Cost of the heaviest view: the Fold's third hall 474 draw calls and 1.9 M triangles, the Emberdeep's first hall 593 and 1.5 M, Varkarn's vault 317 and 1.1 M.
- Before and after pictures of 25 views: `agent-logs/den-looks/*-before-after.jpg`, taken with `agent-logs/den-looks/look.mjs`.
- Not checked: phones, a real graphics card, a full fight by hand, two signed-in hunters in one den on World 1.

## Reflection

- The full suite found a real shader fault that the targeted tests did not. Run it before the pictures are taken, not after.
- Proposed, not applied (needs approval): add to `AGENTS.md` "Run at most two software-rendered browsers at once, with no more than three views each, and not beside the test suite."

## Release

- 2026-12-23: PR #843 (with the Darksycle Den) squash-merged as `1d7ce221` once `test-and-build` and `verify` passed.
- World 1: Render deploy `dep-dclrv86q1p3s73c7ljhg` live at 12:35 UTC. `/healthz` answers `ok`, build `1d7ce2213be9`.
- Site: `build-and-publish` and `verify` passed; `version.json` on `gh-pages` reads `1d7ce22`, the same build as World 1.
- No database, edge function or package change.
