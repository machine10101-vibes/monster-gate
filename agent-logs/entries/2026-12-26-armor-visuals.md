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
- Weapons and bosses still go through `meshGear` and are not changed.

## Tests

- New `tests/armor-surface.test.js` (7).
- `tests/armor-fit.test.js`, `tests/quiver.test.js`: armour keeps its vertex colours as painted (sRGB bytes), so the
  helpers that count colours convert them to light first. What they assert is unchanged.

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
