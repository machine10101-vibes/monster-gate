# Instances load when a hunter enters them

## Request

- Owner: "I don't want any instances loading until you enter them."

## Before

- Every page load made 18 instances and the rift, whether or not anybody went in: the ground of all of them, and the full land and props of eight (Grimthresh, Blacktide Cove, Quagmaw, Skyrend, Sobekar, the charter, the Sunless Court, the Deep Mine's ore). About 8.4 s of 47 s of world building and about 145 MB of geometry in the software test browser.
- The Darksycle Dragon was put in its den at load in solo play.

## Change

- `src/world/denCards.js`: what the open world knows of an instance before anybody goes in (name, where its map lies, its gate, what is said there). Each instance's own file spreads its card into what it returns, so nothing is written twice.
- `src/world/onEntry.js`: `onEntry(world, card, make)` holds the card and makes the instance the first time it is shown or its ground is asked for. It is the same object with the same `group` before and after.
- All 18 lairs, throne halls, the charter and the rift go through it. Casindora's twelve and the keep were made on entry already; the Deep Mine's ore rocks now are too. World 1 still knows the ore and the charter's fishing spots from the start.
- `src/ui/entering.js`: the first time through a gate, a dark page with the instance's name covers the wait. Casindora's gates have it too.
- Once made, an instance stays ready until the page is reloaded.

## Not included

- The instances' code is still downloaded with the game (roughly a tenth of it), and so is the code of their monsters. Only that code's work waits for entry.
- `server/` and `src/data` are unchanged.


## Checks

- `npm run build`: ok. `node server/scripts/smoke.mjs`: ok.
- Whole test suite, in three parts, on the commit before the last fix: 4540 of 4541 passed. The one that failed, "the floors World 1 keeps are those of the instances as they are built", passed after the fix, and every check of the pull request passed on the merged commit `f9382ae2`.
- The open world before and after, in a browser: the same colliders, trees, ore, fishing spots, lights, gates and people.
- Each instance opened in a browser: ground, props, map and ore whole, the hunter on its floor. Two hunters on a local World 1 went into the same instance and saw each other there.
- Not checked: a real phone, a real graphics card, the live site in a browser, a page reloaded while inside an instance.

## Failures

- 2026-12-27, iteration 1, `npm test`: 17 tests failed. Root cause: they read the source for the old way instances were built. Outcome: they now read the new one, and pass.
- 2026-12-27, iteration 1, pull request run on `7664245b` and the local run: "the floors World 1 keeps are those of the instances as they are built". Root cause: `scripts/den-world.mjs` asked for floors of instances that were not open yet. Outcome: it opens them first; passed.

## Release: #980

- Merged as `2807e4d5` on 2026-12-27 at 06:06 UTC, every check of the pull request green.
- Pages run 52066725949: success (06:07 UTC). World 1 production verification run 52066726044: success (06:21 UTC).
- No Render deploy: `server/` and what it reads of `src/data` did not change.
- Not checked live: the site itself in a browser.
