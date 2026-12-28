# Every icon on the icon checklist, repainted (2026-12-28)

Asked: "Using the icon checklist, visually improve them all."
Checklist: https://claude.ai/artifact/9WsJWrDxim74exbpTthn8Q (387 cards, all claimed before the work).

## What changed
- **One brush.** `src/ui/iconPaint.js` holds the shapes every icon is built from. A shape with an edge gets its light, shade and drop shadow by itself, so all icons share one style. It paints in a 48-unit space, so an icon can be made at any size.
- **215 skill icons** (`src/ui/skillIcons.js`, `src/ui/skillArt.js`): 128 px instead of 48, on a bevelled stone tile in the colour of the path. 104 skills that used to borrow another skill's picture have their own.
- **29 attributes and weapon masteries**, 16 skill levels, 17 buttons, 6 item icons (`src/ui/uiArt.js`): painted; the old pixel drawings and the plain emblems are gone.
- **Map marks** (`src/ui/mapSigns.js`): one set of signs for the minimap and the world map. The minimap is 300 px instead of 150. The map's legend names the new signs.
- **Class crests, Colosseum signs, Group Finder roles, pet bar, camp and options icons, the voyage ship**: redrawn. In the Colosseum, guard and ward, mend and renew, and dance and hide no longer share a sign.
- **58 mouse pointers**: drawn by `scripts/cursors.mjs`; the hot spots are unchanged.
- Beside the list: the die that suggests a name uses the new die, and on a phone the text and number keys of the spellbook no longer run out of their cards.
- Kept as they are: the four token logos (official marks) and the app icon.

`src/data/skills.js` changed in a comment only, so World 1 needs no deploy.

## Checks
- `npm run build`: passed. `node server/scripts/smoke.mjs`: passed (two clients).
- Looked at in a browser, computer and phone sizes, no page errors: camp, hot bars, touch buttons, minimap, world map far and close, talent tree, spellbook, trainer, pet page, alchemist, stats, bag. The Colosseum and Group Finder signs were looked at on a plain page with the game's own styles, not in a match or a group.
- New test `tests/icon-art.test.js`: every skill, attribute and mastery has art of its own, every painter paints without stray numbers, each Colosseum state has its own shape, all signs and pointers are there.
- Tests that pinned the old drawings now pin the new ones: potions, charselect-visuals, admin-spawn-precision, deepwell-camp, exchange, mg-hud, mg-paladin.
- Core loop in a browser: move, attack, evade, talk to Hesta Coalbright and take the quest, reach the den and move the quest on, walk into two dens. All passed, no page errors.
- `npm test`: 4,993 tests, all passed. One comment line in `src/ui/icons.js` was removed while they ran; build, icon tests and the core loop were run after it.

## Failures
- 2026-12-28, icon repaint, iteration 1. Approach: strip leftover code with a regular expression. Error: a syntax error in `uiArt.js` (`'/g, '')`). Cause: the expression left the end of a call behind. Retry: removed by hand. Outcome: fixed.
- 2026-12-28, iteration 2. Approach: load the new pictures in a page. Error: `missing ) after argument list`. Cause: a stray `00` after a path string in `mapSigns.js`, from the same kind of scripted clean-up. Retry: `node --check` on every file in `src/ui`. Outcome: fixed.
- 2026-12-28, iteration 3. Approach: related tests. Error: `game code avoids Object.hasOwn` failed. Cause: `Object.hasOwn` in `classCrest.js` and `icons.js`, which older iPhones lack. Retry: other means of asking. Outcome: fixed.
- 2026-12-28, iteration 4. Approach: look at the signs. Seen: several Colosseum signs came out muddy. Cause: the shading was measured from the corner of the icon, not from the shape. Retry: a shape now takes its light across its own size. Outcome: fixed.

Proposed, for a person to decide: after scripted edits of drawing code, run `node --check` on the files before anything else.

## Release
- Merged as #1003 (427eaec26) after `verify` and `test-and-build` passed.
- GitHub Pages published it; monstergate.online serves the new pointers, map signs and the 300 px minimap. The first look, seconds after the run ended, still got an old cached pointer; a minute later it was new.
- World 1 production verification: passed.
- No World 1 or edge function deploy: only a comment changed in `src/data`.
- Checklist: all 387 cards done, with before and after pictures (five kept as they are). Its HTML and PDF copies in Google Drive were made anew and compared with what was uploaded; the old ones went to the trash.
