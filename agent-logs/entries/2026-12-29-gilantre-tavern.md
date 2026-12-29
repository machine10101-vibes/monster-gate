# 2026-12-29: The Fourth Chair, a tavern in Gilantre with hunters for hire

- Request: a tavern in Gilantre where players hire NPC hunters to fill their party for instance runs. One of each class. They level up and can be given gear by whoever hired them. They are added to the party through the Group Finder. They belong to the hunter and not to the account. Added while the work was under way: players must be able to walk in and see them.

## What it does

- **The tavern** stands inside the west gate, north of the road: "The Fourth Chair". A hunter walks in, the roof lifts off, and Peg Marrable keeps the bar. The five hunters for hire stand along the back wall under their class banners.
- **The five**: Gunnhild (warrior), Merewen (paladin), Ashdown (ranger), Ottoline (mage), Thornby (rogue). Each has a hunter's own body and wears real armor and a real weapon from the game. Whoever hired one sees them in what they were given.
- **Hiring** costs 500 gold, once, for good. They start at half their hunter's level and learn up to four times as fast while behind.
- **Gear**: F on one of them, or on Peg, opens the menu. Weapon, armor, shield, spell book, quiver, cape, necklace and ring slots, by class. A piece leaves the bag and can be taken back at any time. A piece asks the same level of them as it does of a hunter. Upgrades count. An enchantment stays on the piece but does nothing for them. What nobody has given them they bring themselves, and that cannot be taken.
- **Group Finder**: a "Hired hunters" row, one press each, with a Gear button. They hold real places. A hunter and three hired ones go at once. In the instance they earn the XP share a hunter would. They leave with whoever hired them.
- **One set for each hunter**: World 1 keeps them in the character's own record (`state.hires`). Another hunter of the same account starts with nobody hired.

## How

- `src/data/hirelings.js`: who they are, what they may wear, levels, prices, the tavern's place. Shared by the game and World 1.
- `server/hirelings.js`: `hire_take`, `hire_gear`, `hire_state` (`server/PROTOCOL.md`). The price and the piece go in one write of the record, in line with the Exchange and trades.
- `server/finderRuns.js`, `finderChampions.js`, `pvpChampions.js`, `groupFinder.js`, `src/data/groupFinder.js`: hired hunters are the group's champions with a record, a place and an owner of their own.
- `src/world/tavernHall.js` and `tavern.js` (the building), `src/entities/hireling.js` (the hunters in it), `src/systems/hirelings.js` (the player's side), `src/ui/tavern.js`, `tavern.css` and `finderHires.js` (the menus).
- A piece on its way is kept in the hunt until World 1 has said how it ended (`hirePending`). A lost connection neither loses it nor doubles it.
- To make room, one plain house with no door was taken away. The fountain, a birdbath, a notice board and the guard Osta moved a few steps. `node scripts/far-map.mjs` was run again for the world map.
- No migration is needed: the record is JSON and keeps the new key. No edge function changed.

## Failures and retries

- 2026-12-29, World 1 rules, iteration 1, `server/tests/hirelings.test.js`: import error and "name_invalid". Cause: my test took `xpForLevel` from the wrong file and made a character that joining makes by itself. Retry: both corrected.
- 2026-12-29, World 1 rules, iteration 2: "Slow down." on the second request. Cause: hiring used the limit meant for friend requests. Retry: it uses the Group Finder's. Passed.
- 2026-12-29, Group Finder choices, iteration 1, `tests/group-finder.test.js`: "Expected values to be strictly deep-equal", one more key `hires: []`. Cause: the choices now hold the hired. Retry: the test expects it.
- 2026-12-29, look at the menu, iteration 1: the faces of the five were black. Cause: their looks are stored as numbers of colours, and the portrait wants colours. Retry: they go through the same step as other hunters' looks. Fixed.
- 2026-12-29, look at the tavern, iteration 1: Gunnhild and Merewen wore the same plate. Retry: Merewen wears holy plate from level 22.
- 2026-12-29, XP on the screen, iteration 1: XP rose in World 1 but not in the menu until a level was made. Cause: only a level was told. Retry: it is told whenever it is written, every four seconds at most. The first test of that said "waitUntil timeout", because the level before it had already been written at once. Corrected and passed.
- 2026-12-29, making room, iteration 1: a birdbath had been taken away that has a card on the environment checklist. Retry: it stands by the garden arch, and a test holds it and the other moved pieces to their places.
- 2026-12-29 10:53, checks on main after the merge, iteration 1, `server/tests/throne-crew.test.js`: "nightfall once he is badly hurt" (1 failed, 1,631 passed). Cause: the Shadow King picks his attacks by chance, and the test waits 90 seconds of his fight for one of them. It was repeated on the commit before the tavern and failed there in the same way, once in 4,400 tries. With the tavern it failed once in 800. Not caused by this change, and no fault in the game. Retry: only the failed job was run again. The test is left as it is.

## Checks

- Full test suite, one file at a time: 641 files, 5,594 tests, 0 failed. `grand-bosses`, `monster-blows`, `monster-steps` and `skill-matter-fx` went over the 100 seconds each file was given beside the others. Each passed on its own with more time (541 tests, counted above).
- New tests: `server/tests/hirelings.test.js` (8: price, gear out and back, what they may wear, a group of four, gear locked while they are out, XP, two hunters of one account), `tests/tavern.test.js` (7), and one more in `tests/mg-gilantre.test.js`.
- `npm run build`: passed.
- `npm run test:persistence`: 63 passed, 0 failed.
- `node server/scripts/smoke.mjs`: "smoke ok: two clients, move + chat in sync, /healthz ok".
- Browser, two hunters on a local World 1, a computer (1280 x 720) and an iPhone 13 held sideways:
  - Ann walked in with the W key. The roof lifted off, and all five hunters and Peg stood there. Bea was seen at the bar.
  - Hiring took 500 gold each. A Tyrant helm and a Tyrant Cuirass +2 went from Ann's bag to Gunnhild and were seen on Gunnhild. They were refused while Gunnhild's level was too low.
  - Each hunter saw their own hires in the menu.
  - Ann and three hired ones: the ready check came at once, and all four went into the Budge Nest. The hired ones fought and each earned XP.
  - Ann and Bea in a party with two hired ones: both saw them in the instance. The one left at home earned nothing. When Ann left the group they left too, and champions took the places for Bea.
  - Moving, attacking and evading worked in the instance.
- Not checked: a real phone, a signed-in account on the live site, and quests by hand (nothing in them is changed).
- Pictures: `agent-logs/gilantre-tavern/`.

## Checklists

- Environment: card `gilantre-tavern` is added with its picture and marked done. The Drive copies were made again with `scripts/checklists`: three pages and three PDFs, 1,155 cards, every picture there. Each was downloaded and is the same file. The copies from 27 December are in the Drive trash.

## Reflection

- To propose, for the owner to decide: say in `AGENTS.md` that a prop with a checklist card is moved, never removed, when something new takes its place.
- Another: give the boss tests of `throne-crew.test.js` a fixed run of dice, so that chance cannot fail them.

## Release status

- Released. #1021 was merged as `ae717a16` on 29 December 2026 (UTC) with all its checks passed. Nothing else had reached main in between.
- "Build and publish GitHub Pages" passed. The site serves build `ae717a1`, and the game page's own files hold the hire menu.
- World 1 was deployed to `ae717a16` on Render (`dep-dcpp3rjtqb8s73bhvth0`, live at 10:58 UTC). `/healthz` answers with that build.
- No migration and no edge function changed.
- "World 1 production verification" on main failed once, on the chance failure above. The failed job was run again and passed.
- Not looked at on the live site with a signed-in hunter, or on a real phone.
