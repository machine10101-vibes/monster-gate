# 2026-12-26 — Armour visuals: sharper, finer, and drawn from what it is made of

- Request: "Using the below HTML for tracking your visual detail and resolution detail upgrade for every piece of armor in
  the game check it off as you complete it. Keep the general design just improve on the sharpness resolution and in-depth
  detail" (the "Armor visuals checklist" page: 418 cards, 177 suits and 241 single pieces).
- Branch: `claude/keen-carson-jbv6v4`, from main `df88b69`.

## What changed

Client only. No server, database, save, item or balance change. No armour was repainted: colours, emblems and shapes are
the ones each painter or sculptor already made.

- **Armour is drawn from its painting** (`src/entities/armorSurface.js`, `armorShader.js`). The voxel painting of a piece
  is kept as a small 3D texture. The mesh lies on the smoothed surface of the piece, and every pixel looks up the cells
  round it, so an edge between two colours is a clean line at any distance instead of a stair of 15 mm cubes. Rims,
  grooves, rivets and stitches are drawn where the painting has them.
- **Each material has a grain** (`armorFinish.js`): plate, hammered plate, mail, leather, cloth, fur, scale, horn, ice,
  wood, shell, feather, gem and stone. `madeOf` says what each set or piece is made of; a stalker suit follows the suit
  it was made from.
- **Sculpted pieces** (shields, books, capes, quivers, rings, necklaces, relics, fine suits, trophies) take the same path
  through `meshArmor`. Small ones are cut two or three times finer first (`armorRecut.js`).
- `src/entities/armorFit.js`: a fitted voxel knows which painted one it came from. `WORN` smoothing 0.5 to 0.9.
- `src/entities/trophySeat.js`: finds the voxel of a face by the index the mesher recorded.
- `src/ui/catalog.js`: menu pictures of single pieces use the same path as the worn piece.
- Capes, quivers, shields, books and necklaces last meshed are kept and copied (12 at most, `pieceFor`).
- `src/entities/grand/suitRig.js`: the eleven bosses who wear a suit from the catalogue wear it as hunters do now.
- Weapons, and bosses with bodies of their own, still go through `meshGear` and are not changed.
- Along a flat side or a straight edge of a sculpt one long face stands for many (`joined`): the shape is the same.

## Measurements

| | main | this branch |
|---|---|---|
| all 418 cards, triangles on average | 115,500 | 114,400 |
| build a hunter in steel, with shield, with cape (third build) | 281 / 285 / 316 ms | 273 / 252 / 266 ms |
| the heaviest suited boss (maskedcount; the test allows 470,000) | 456,000 (459,000 since #947) | 466,000 |

A pixel of armour costs more to draw than before, since it reads its painting; from afar (a cell smaller than a pixel) it
reads only an average. This was drawn with a software renderer, so frame rate on a real graphics card is NOT measured.

## Tests and checks

- New `tests/armor-surface.test.js` (9).
- `tests/armor-fit.test.js`, `tests/quiver.test.js`: armour keeps its vertex colours as painted (sRGB bytes), so the
  helpers that count colours convert them to light first. What they assert is unchanged.
- `tests/grand-gear.test.js`: "no sleeve shows through the bracers" measures along the sides of every face, not only at
  its corners.
- `npm test` on `b1a038d`, with main merged in: 4039 tests, 4039 pass. Earlier runs are under failures 10, 12 and 15.
- `npm run build` passes. `node server/scripts/smoke.mjs` passes. No persistence code was touched.
- `npm run test:shaders` SKIPPED itself: it needs Chrome at a fixed path and puppeteer. In its place all 418 cards, 11
  bosses and the running game were drawn in Chromium with no shader or page error.
- In the running game (guest, Chromium): character screen, standing, running, attack, evade, hurt flash, stealth, portrait
  and bag, close up and from the play camera. 13 changes of suit left the counts of geometries and textures as they were.
- All 418 cards were looked at beside their old pictures.
- Other hunters standing beside the player (`RemoteHunter`, placed by script), the forge and the inspect window: right, with
  no errors. Not checked: two real clients signed in together, and frame rate on a real graphics card.

## Failures

All on 2026-12-26, task "armour visuals".

1. Contours in the mesh (one colour field per vertex). Lumpy, clay-like faces and damaged features. Cause: the mesh is too
   coarse to carry a line. Retry: draw the lines in the fragment shader. Dropped.
2. Shader lookup by cube face. Ragged, shingled slopes and stray thin lines. Cause: the face of the cube a slope came
   from changes from cell to cell. Retry: choose the side from the smoothed surface, take derivatives before choosing.
   Fixed.
3. Sculpts with the shader on plain voxel faces: outlines still blocky. Retry: a flat atlas mesher on a doubled sculpt;
   450k triangles and 2.3 s for little gain, dropped. Retry: smoothed surface, as for the suits. Fixed.
4. Glowing parts washed out. Cause: sRGB bytes read as linear. Fixed (`LIGHT` table).
5. Thin diagonal lines broke when a sculpt was cut again, and shield emblems had jagged edges. Cause: a majority vote
   between cells, and grooves baked into the cut. Fixed: thin lines are favoured, the shader draws the grooves.
6. `TypeError: move is not a function` (trophySeat.js) for darksyceset, grandioseset, velthraset, budgeleather and
   others. Cause: merged and smoothed faces no longer lie on a voxel. Fixed: `userData.of`.
7. Necklace cords, ring prongs and lantern cages came out thinner than before. Cause: smoothing shrinks a thing two or
   three voxels thick. Fixed: `plump`. Its first version also swelled the rims of slabs; it now leaves them alone.
8. First run of the new tests, 3 of 7 failed. Two asserted more than the shape promises (the rounded ends of a line, a
   range too narrow) and one built the low-detail figure. The range one led to the `plump` correction in 7.
9. `tests/armor-fit.test.js` "a set that paints no belt is worn with the brown belt the class wears" (`platinum`). Cause:
   the test read the new sRGB colours as linear. Fixed in the helper.
10. First full run, stopped at 3460 tests with 3 failures, all real:
    - `glow-nan-guard`: `src/entities/armorShader.js:149: pow((c + 0.055) / 1.055, ...)`. Fixed with `max(..., 0.0)`.
    - `grand-bosses`: starwright `483082 triangles`, maskedcount `487042 triangles`, over 470,000. Cause: bosses wear the
      hunters' suits, and rounded edges were cut cell by cell. Loosening what counts as flat was tried at five settings and
      saved too little. Retry: one long face along a straight edge. Fixed; capes went from 115,000 to 52,000.
11. Found while looking into 10: `suitRig.js` gave every part of a boss its own plain material, which would have read the
    new colours wrongly and washed them out. No test covered it. Fixed, with a test.
12. Second full run, 2 failures in `grand-gear`: farshotset `the sleeve stands 1.1 out of the bracer`, vaneset `0.1`.
    Cause: the test looked at corners only, and a long face has none in its middle. Fixed in the test.
13. Dark specks on the edge of the Wolf Cape. Cause: on a slope leaning equally to two sides, each pixel picked one by
    rounding error. Fixed: a face's own side wins a tie, and the painting is read just inside the surface.
14. The picture script failed once with `net::ERR_UNSAFE_PORT` (a port browsers refuse). Scratch tool only; run again.

15. Main moved on meanwhile (#944 to #949) and was merged in with no text conflicts. Full run on the combination: 4039
    tests, 1 failure, `grand-bosses` maskedcount `472536 triangles`: his finer sword from #947 and his finer suit together
    pass 470,000. Edges a thirtieth of a voxel apart now count as alike (was a hundredth). 466,000. All 418 cards were
    drawn again and compared with the pictures on the checklist: at most 0.02% of a picture's pixels differ to the eye.

## Release status

- Client only: no file under `server/`, `src/data/` or `supabase/` changed. World 1 was not deployed, and there is no
  migration and no edge function.
- 2026-12-26: main merged in twice (#944 to #949, then #948 and #950), no text conflicts.
- Pull request 951, checks passed (test-and-build, verify), squash merged as `9dfc673735a8a3f9a2a0b36eaf65c725c763b8ec`.
- Build and publish GitHub Pages for that commit: success. `monstergate.online/version.json` answers `9dfc673`. The live
  scripts hold the armour shader, and the live front page draws with no page or shader error.
- World 1 production verification for that commit: success (client, live server and persistence tests, and the production
  build). World 1 answers `/healthz`.
- Checklist: all 418 cards are "done", with their new pictures and this pull request's number.
