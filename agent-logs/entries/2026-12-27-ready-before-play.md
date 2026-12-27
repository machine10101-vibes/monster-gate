# Ready before play: effects made ahead, a steady number of lamps, a quicker match of World 1's nodes

## Request
"Now do the stutter and World 1 update fixes": prepare visual effects while the game loads instead of in the middle of a hunt, and stop searching all of World 1's trees, rocks and fishing spots one by one on every update.

## Before
- The graphics card makes a program for each kind of surface the first time it is drawn, and the picture stands still meanwhile. Nothing was made ahead. Every compile and link was also asked for its outcome at once, which makes the card finish it on the spot.
- Every lit material is made for the exact number of point lights in the scene. A campfire, a gate or a new continent changed that number, so everything lit was made again. Each lit pixel also worked through every lamp of the world, 24 to 40 of them, near or not.
- three.js throws a program away when the last effect that used it ends, so the next cast could stutter again.
- `syncAuthoritativeNodes` searched World 1's list from the start, up to twice, for each of the hundreds of nodes of the world.

## Change
- `src/engine/lamps.js`: every point light of the world is made by `lamp()`. Before each picture only those that can light something in it are on, and dark ones fill the number up to 8. A lamp gives nothing past its reach, so the picture is the same. Should more than 8 ever be near, the number grows by 4 and stays.
- `src/engine/shaderWatch.js`: `prepare` makes the programs of whatever the scene holds, `keep` holds on to them, and the outcome of a compile is asked for only when somebody reads it. Used at the end of loading, behind the page of an instance entered for the first time, and after a continent is made. It waits 8 s at most, 3 s at an instance's door.
- `src/engine/rehearsal.js`: every active skill and pet is played once on a stage nobody sees, a little per frame, while the hunter signs in. It runs the skills' own code through the looks-only stand-in of another hunter, with silent sound and nothing told to World 1.
- `src/net/mmo.js`: World 1's nodes are put in lists by id and by kind once per update and looked up there. Same matches in the same order.

## Not included
- The mage's elementals (their models take half a second to make, too much for everyone) are still made ready at the first summon, and so is the faded look of a hunter in stealth.
- Monsters of a kind not yet in the scene may still bring a program of their own.

## Checks
- Old and new way drawn at one frozen moment in a real browser (software drawing, High, 640 x 360), pixel by pixel: 0 pixels different in Oakhollow at noon, by its gates at night, at eye level, in the Noreldin woods at night, in The Antlered Barrow, and beside a campfire with a spell's flash, in the barrow and outside it on Casindora. Lamps worked through per pixel: 24 to 40 before, 8 now.
- Programs first made during play in the same browser: casting the skills one after another, 36 over the first 90 skills of the list before the rehearsal (passive ones, which draw nothing, among them) and 6 over the first 73 active ones with it, 4 of those from an elemental. A campfire, nightfall and leaving a den: none. Entering a den: 6, behind its page.
- The rehearsal takes 0.7 s in all in Node, a few ms per frame; the longest single act (the first pet) took 0.2 s.
- Matching 31 nodes with 212 of the world: 0.24 ms before (the search alone), 0.017 ms now (the whole update).
- New tests: `tests/lamps.test.js`, `tests/shader-watch.test.js`, `tests/rehearsal.test.js`, `tests/node-lookup.test.js` (200 crowded random worlds against the old search). `tests/shader-compile.test.js` reads the same two questions to the card in their new file.
- Whole suite on the merged code: every client test and all 664 server tests pass, run in parts; the pull request's own checks ran them again. `npm run build`: ok. `node server/scripts/smoke.mjs`: ok.
- The last in-game check on `30493fa2`: 0 pixels different in town, at night and in a den but for the flames; The Antlered Barrow entered for the first time made 25 programs behind its page (3.6 s in the slow test browser) and none after; no shader error.
- Not measured: the length of the stutters, on a real phone or graphics card or in the test browser, whose own frames are too slow and uneven to tell.

## Failures
- 2026-12-27, iteration 1, the rehearsal in the browser: "Cannot redefine property: audio". Root cause: the stand-in game's sound cannot be replaced in place. Outcome: the stand-in is wrapped instead; the game had gone on without the rehearsal as meant.
- 2026-12-27, iteration 2, the rehearsal in the browser: some skills still made programs in play. Root cause: three.js forgets a shader's source with its last material and numbers it anew. Outcome: one spare material of every source is kept.
- 2026-12-27, a comparison by a campfire differed in 128,278 pixels. Root cause: the check lit the fire without a burn time, so its light was not a number, which spoiled the old picture; the game always gives one. Outcome: with a burn time, 0 pixels.

## Release: #992

- Merged as `50a66f5e` on 2026-12-27 at 08:57 UTC, every check of the pull request green on `30493fa2`, `verify-xp-persistence` included.
- Pages run 52084682724: success (08:58 UTC). https://monstergate.online/version.json says `50a66f5`; the live game was opened in a browser on the new files and loads to its title without an error of its own.
- World 1 production verification run 52084682728: still running when this was written.
- No Render deploy: `server/` and what it reads of `src/data` did not change.
- Not checked live: signing in and hunting on the live site, a real phone, a real graphics card.
