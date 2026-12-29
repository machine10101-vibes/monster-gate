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

## Checks

CHECKS

## Checklists

- Environment: card `gilantre-tavern` is claimed. It is marked done, and the Drive copies are made again, once this is live.

## Reflection

- One improvement to propose, for the owner to decide: say in `AGENTS.md` that a prop with a checklist card is moved, never removed, when something new takes its place.

## Release status

- Not released. World 1 needs a deploy with it (`server/` and `src/data` changed).
