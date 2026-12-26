# 2026-12-26 — Every weapon on the checklist: finer detail and surface

- Request: use the full checklist of the game's weapons (612 cards) for "a round of visual detail and resolution improvements to all of our weapons".
- Looks only. Damage, reach, recipes, drops, names, ids, grips and everything World 1 runs are unchanged. Weapons are the size in the hand that they were, to within a few centimetres.

## What changed

- **Every weapon** is drawn with a smooth surface (`src/entities/gearMesh.js`). Each corner of a sculpt slides onto the shape round it, so blades, bevels and curves are lines and not stairs. Up close there is a second layer the voxels cannot hold: brushed and scratched steel, wood fibre, leather pores, bands in horn, edges worn bright, and metal that mirrors the sky and the ground.
- **141 older models** were still in the coarse 1.5 cm voxels. `src/entities/weaponRemaster.js` reads the surface their steps stand for and cuts it again at two or three times the grain. Their designs are the same.
- **New sculpts**, 106 cards:
  - 44 instance relics (`relicArms.js`, `relicModels.js`): each blade, head, staff and bow is made of what its dungeon is made of. They used to share five shapes.
  - Nine metal daggers and nine one-handed hammers (`forgedDaggersMetal.js`, `forgedMaces.js`): a design for each metal in place of one shape in nine colours. The starting dagger and hammer follow the iron ones.
  - Nine pickaxes, nine hatchets, the smith's hammer, carving knife, shears, tinderbox, torch, stone, and the plain pick and axe (`forgedTools.js`).
  - Seven fishing tools (`fishingGear.js`): two reels, the cane rod, two nets, a lobster pot and a crab pot. The two pots used to be the same crate.
  - Distaff and spindle, loom and shuttle, tanning frame and scraper, needle, cloth and shaving knife (`src/systems/craftProps.js`): these were plain boxes.
  - Nine arrows (`src/world/arrowPartModels.js`): finer, with their own wood, thread, feather bars and painted rings for each metal.
- The pots and the tinderbox stand on their base in item pictures (`src/ui/catalog.js`); they were shown lying on their side.
- All of it is drawn through `buildHeld`, `goodsMesh` or the craft props, so the hand, belt, forge, bag, vault, character window and other hunters show the same model.

## Failures and retries

All on 2026-12-26 (UTC). The hour was not written down for each one, so only the last three carry it.

- Smooth surface, iteration 1. Approach: slide corners by the slope of the filled part. Pinholes in flat blades and saw-toothed edges. Cause: the slope is unsteady on a sheet a voxel or two thick. Retry: a softened volume for corners, and thin sheets smoothed only along their outline. Fixed.
- Close-up grain, iteration 1. Metal sparkled as the camera moved. Cause: marks finer than a pixel. Retry: each size of mark fades out by itself as it nears a pixel. Fixed.
- Glow, iteration 1. Orange glow washed out to pink. Cause: the metal glint was added to it too. Retry: a glint of its own, much weaker. Fixed.
- Remaster, iteration 1. 950 ms for a weapon. Cause: the whole box was worked through. Retry: only near the surface, with weights worked out beforehand. Fixed.
- `tests/weapon-rig.test.js`, iteration 1. "volcanumwing step 3 support gap 0.061" (limit 0.06). Cause: the smooth surface reached past the old sculpt's box. Retry: both steps keep to that box. Passed.
- `tests/metal-maces.test.js`, iteration 1. "mithril 0,0,103", "titanium 0,0,72", "dragonite is solid at 102". Cause: three-way stripes on heads that must be the same from four sides, and a finial that sat too high. Retry: four-way stripes, a deeper finial. Passed.
- `git push`, iteration 1. Rejected: the remote branch held this branch's older history. Cause: that work had been merged by pull request already. Retry: checked that #855 and #857 contain all of it, then `--force-with-lease`. Done.
- Relics, iteration 1. Bands on the staffs vanished below the grip; collars on two bows looked like pods; Blackrock's crown looked like a wall. Cause for the bands: `%` is negative below zero. Retry: a proper remainder, rings for collars, and a new crown. Fixed.
- `npm run test:shaders`, iteration 1. "SKIP shader-compile-test: no Chrome at /usr/local/bin/google-chrome". Cause: the tool looks for one path only. See Checks for how it was run.
- `tests/arrow-parts.test.js`, iteration 1. "copper_arrow has 19646 triangles" (limit 10,000). Cause: arrows now have the grain of the other weapons. Retry: the limit is 24,000 for a finished arrow and still 10,000 for loose parts. Passed.
- `tests/pickaxe-hold.test.js`, iteration 1. "every pickaxe is drawn a little bigger than its sculpt". Cause: it compared the size of one voxel. Retry: it now checks how far each tool reaches from the hand. Passed.
- `tests/monster-weapons.test.js`, iteration 1. "Expected values to be strictly deep-equal: 48, 48 / 50, 50". Cause: it required the nine metal hammers to share one shape. Retry: it now requires nine different shapes with the same reach. Passed.
- `npm test`, iteration 1. Stopped at my own limit of ten minutes, with the failure above. Cause: the suite takes longer than that on this machine, on main as well. Retry: the rest was run on its own.
- `tests/station-work.test.js`, iteration 1. "The input did not match the regular expression /kind === 'smithhammer'/". Cause: the smith's hammer moved from `humanoid.js` to `forgedTools.js`. Retry: the test looks for the sculpt itself. Passed.
- Reading all 612 pictures, iteration 1. Crossbow strings thin and broken, sparks round wands worn away. Cause: strands were measured against the thickness of a solid thing. Retry: each is measured against its own. Fixed.
- Build time, iteration 1. 178 ms for a weapon against 105 on main. Cause: 93% of the box round a weapon is empty and was worked through. Retry: only the rows that hold something. 140 ms. The geometry of 26 weapons is the same byte for byte before and after, and so are 574 meshes of worn armour and gear against main.
- 02:20, in-game pictures, iteration 1. No hunter in them. Cause: my script kept the hunter invulnerable, and the game blinks an invulnerable hunter. Retry: no invulnerability. Fixed.
- 02:47, `npm run test:shaders`, iteration 2, against a preview of the build. "TypeError: Cannot read properties of null (reading 'chars')". Cause: the tool signs in as a guest, and a production build refuses guests on purpose. Retry: the development server.
- 02:52, `npm run test:shaders`, iteration 3. "ProtocolError" as the browser closed. Cause: most likely my own 250 second limit, since the same run with more time went through. Retry: 23 minutes allowed. Passed.

## Checks

- Merged with main (#937, #938) first; no conflicts. Everything below ran on the merged tree.
- `npm test`: 3,887 of 3,887 pass, server tests included.
- `npm run build`: passes.
- `node server/scripts/smoke.mjs`: "smoke ok: two clients, move + chat in sync, /healthz ok".
- `npm run test:shaders`: "ok 53 spots compiled and linked".
- `npm run test:persistence`: not run. Nothing that is saved was changed.
- In the running game, looked at and with no page or shader errors: 16 weapons and tools held, and 13 of them again from behind; six swung, from a dagger to a two-handed hammer; a shortbow, longbow and crossbow drawn and shot; mining, chopping, casting two rods, dipping a net and a pot; all seven kinds of handwork from two sides; the bag, character window and catalog. The gathering strokes were driven by hand at a real rock and fishing spot, not through a whole session with a catch.
- Movement, evade, quest progress and village: no code of theirs was touched. They were covered by `npm test` and not played through by hand.
- Other hunters are drawn by the same `Player` figure and `buildHeld`, which the tests cover. Two players were not put side by side for this change.
- All 612 before and after pictures were read as pairs.
- Cost, in this container: 140 ms to build a weapon the first time it is seen (107 ms on main), then kept. 45,400 triangles on average (40,200 on main), 125,500 at most (123,600).

## Pictures

Before on the left, after on the right.

- `agent-logs/weapon-art/14-relics.jpg`: the 44 instance relics.
- `agent-logs/weapon-art/15-metal-daggers-hammers.jpg`: metal daggers and one-handed hammers.
- `agent-logs/weapon-art/16-tools-arrows.jpg`: pickaxes, hatchets, fishing gear, hand tools, craft tools and arrows.
- `agent-logs/weapon-art/17-in-the-game.jpg`: held in the game, and all the handwork.

## Reflection

- Four tests pinned how the old models were made (a voxel's size, one shared shape, a line in `humanoid.js`) and not what a player sees. They now check reach, difference and size.
- Suggestion, not applied: note in AGENTS.md that `npm run test:shaders` needs the development server, a `CHROME` path and about five minutes, because without them it prints "SKIP" and exits as if it had passed. This needs the owner's approval.

## Release

- Client only. The names sent between players are the same, so World 1 needs no deploy.
- 2026-12-26: merged with main again (#939 to #945: the group finder, the new hunter shape, ten more monsters). One conflict, in the import lines of `src/entities/humanoid.js`; both sides kept. The whole suite was run again on that code: 4,005 of 4,005 pass. Weapons were looked at in the hands of the new hunter shape.
- Pull request 947, checks passed (test-and-build, verify), squash merged as `f2bb15b5932c95b33cdf9539fc446d1050256a21`.
- Build and publish GitHub Pages for that commit: success. The live play page answers with build `f2bb15b`, and its scripts hold the new code.
- World 1 production verification for that commit: success (client, live server and persistence tests, and the production build).
- World 1 not deployed: no file under `server/`, `src/data/` or `supabase/` changed. No migration and no edge function.
- Checklist: the 106 new sculpts are "done" with their new pictures, and their cards name the files the models are in now. The other 506 had their surface or grain redone, not their design; their cards are as they were, "to do" with the old picture, until the owner says how to count them.
