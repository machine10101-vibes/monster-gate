# 2026-12-24 — A large variety of fishing holes off Windward Haven's piers

- Request: "The fishing camp docks at the top right of narendo need to have a large variety of fishing holes available from them even if you have the higher level fishing holes". Read as Windward Haven on Noreldin: every level of fishing there, the high holes included, with the low ones still open to a high-level hunter.

## Before
- The three piers had no hole at all. Lobster, king crab, grouper, giant eel and jellyfish came only from the paid charter.

## Added
- Twenty holes, eleven kinds, levels 1 to 48 (`src/data/windwardFishing.js`, read by the game and World 1): shrimp, bait fish, salmon, tuna, grouper, stingray, lobster, tiger shark, king crab, giant eel, jellyfish. Small fish by the shore, heavier ones further out, the biggest off each head.
- One kind to a hole. A hole with several kinds picks among all that a hunter's level allows, so a high level could not choose the small fish.
- Sea turtle and giant squid stay with the charter, so the fare still buys something. Sturgeon, pike, trout and pike minnow are left out: fresh water or ice, and the ice quest is about the ice.
- Captain Mera, Merrow's lobster line, the Fishing page and the admin catalog say so.

## Found and fixed
- Pirate Shore: its ten holes were numbered by how many holes had been laid before them. Since Casindora's were laid first, the game asked World 1 for `fish_sea_36` to `fish_sea_45`, and World 1 has `fish_sea_0` to `fish_sea_9`: it answers "No such node.", so catches there were refused. They carry their own names now.
- The prompt said "Needs a ocean fishing reel".

## Checks
- `tests/windward-fishing.test.js` (new): variety, open water clear of the hulls, clear stands, and that the game and World 1 agree on every hole there and at Pirate Shore. `server/tests/world.test.js`: a high-level hunter lands all eleven kinds from World 1.
- In the running game: walked to all twenty stands, each offers its own hole; prompts read at level 1 and level 60; a cast with a rod and with a net.

## Not checked
- Two hunters fishing side by side on screen, phones and tablets, the live site.

## Release status
- `npm test` 2944 of 2944 pass; build, `node server/scripts/smoke.mjs` and `node tests/quest-check.mjs` pass.
- Pushed to `claude/gifted-ptolemy-eb2tua`. Not merged, not published. World 1 needs a deploy with it: the holes are in `server/content.js` too.
