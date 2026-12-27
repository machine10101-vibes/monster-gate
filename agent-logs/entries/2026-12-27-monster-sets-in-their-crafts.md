# 2026-12-27: Every monster's leather and cloth set shows in its craft menu

- Request: "The monster armor that is hide should show up in the leather working graft section. There was original 3 sets of monster armor made for each monster plate leather and cloth. The leather set needs to be in the leather working craft menu and the cloth version needs to be in the weaving skill menu under tailer."
- Found: the leather and cloth sets were already made in those two menus (2026-12-25), but both menus opened on "All I can craft", which hides every piece above the hunter's level. Leatherworking and Weaving are new skills, so most hunters saw next to nothing there but a card reading "N more". The first monster leather opens at level 8, the first monster cloth at 8.

## What changed

- Leatherworking's Craft tab and Weaving's Tailor tab open on everything. A piece above the hunter's level is shown locked, with the level it needs. The other choices are still there.
- Pieces stand set by set, each set under its name with its monster, its levels and how many are made (`src/ui/craftSets.js`). Sets with something to make now come first, then those in reach, then those to come from the nearest level up, then the finished ones.
- The filters say "Monster leather sets", "Monster leather, rogue (Stalker)", "Monster hide capes" and "Monster cloth sets".
- Pieces cut from hide that were still forged moved to Leatherworking (`HIDE_CRAFTED` in `src/data/catalog.js`): the six capes (Timberwolf Cloak, Budgehide, Gloomwing, Rimefur, Cinderwing, Abyssal Tide) and the five worn pieces of the Cyclops King's Herdking Hide. Same level number, now in Leatherworking; leather and plates in place of bars; Leatherworking experience. Stats, looks and pieces already made are untouched.
- Left at the forge: the Herdking shield (stone), and the plate sets that take some hide among their parts (Mirehide Plate, Ironhide Plate, Tyrant Plate and so on). Those are the monsters' plate.
- No new sets: a few monsters never had all three. The pirates have plate and a rogue set, the cursed pirates cloth and a rogue set, and some great bosses only one or two.

## Failures and retries

None.

## Checks

- `npm run build` and `node server/scripts/smoke.mjs`: passed.
- The crafting, leather, weaving and cape tests: 35, none failed; two are new in `tests/three-crafts.test.js`. The full suite runs on the pull request.
- `node agent-logs/three-crafts/menus.mjs` (the game's own menus in a real browser, computer and phone on its side): no problems. A brand-new hunter sees the monster sets in both menus; pictures `pc-new-*.jpg`, `phone-new-*.jpg` and `pc-capes.jpg` beside it.
- Not checked: a real phone, a signed-in hunter on the live site.

## Release

Not released. Waiting for the owner. Publishing needs the site and World 1 (Render), because `src/data` changed. No Supabase function or migration changed.
