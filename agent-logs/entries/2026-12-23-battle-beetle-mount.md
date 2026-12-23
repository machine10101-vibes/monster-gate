# The battle beetle hunters ride, with the new visuals

Task: make sure the Tusk Beetle mount has the new look of the Ironhide Hollow's beetles.

## What was found

The ridden beetle comes from the same builder as the wild one, so its shell, tusks, eyes and legs changed with PR #848. Its saddle, a plain pad and two rolls, was now the least detailed thing on it.

## What changed

- `src/entities/varkarnModel.js`: the ridden beetle is carved finer than the wild one and has tack to match: a quilted saddlecloth with gold braid, a fringe, tassels and a sun worked on each flank; a tufted leather seat with a ruby on the pommel; flaps, girths and stirrups; a bedroll behind; a bridle with bit rings, a gold brow plate and rubies.
- Every place that shows the mount (World 1 for the rider and for others, the stable, the Mount slot, the bag, the storage crate, the inspect window, the admin Content tab) builds it with `buildHorseModel('battlebeetle')`, so all of them have it.
- Speed, seat, stirrups, stride, price and drop are unchanged. Nothing in `server/` or `src/data/` changed.

Cost: 61k triangles (22.6k before #848, 39.0k after it). The bay horse costs 118k, the battle raptor 73k.

## Checks

- Ridden in the game on the road by the riding stable, old beside new: `agent-logs/den-monsters/battle-beetle.jpg`, taken with `mount.mjs`. The hunter's seat, legs and reins fall where they did; the seat is within 0.03 m of the old height. The menus' picture shows the new one.
- The 333 tests that touch the monsters, mounts and their parts: pass. `tests/den-monsters.test.js` now allows the ridden beetle 70k triangles.
- Full `npm test`, build and smoke: pass (see Release).

Not checked: a second player watching the rider on World 1 (it builds the same model), and frame rate on a real graphics card.

## Failures and retries

- 2026-12-23, mount pictures, iteration 1. Attempt: mount in the starting town and photograph. Error: `mounted: null`, a hunter on foot. Cause: not traced; the game put the rider down again at the start point. Retry: stand on the road by the stable and hold the rider up for the pictures. Outcome: mounted in every view.
- 2026-12-23, mount, iteration 2. Attempt: finer body under the old budget. Error: my own test's limit of 50,000 triangles. Cause: the limit was set for the coarser one. Retry: 70,000, still well under a riding horse. Outcome: passes.

## Reflection

PR #848 changed the mount but was finished with only its saddle height measured. A look at the mount being ridden belongs with any change to a model that is also ridden.

## Release

PR #851, merged to `main` as `3fb0ef70` on 2026-12-23. `test-and-build` and `verify` passed before the merge.

- Full `npm test` before the merge: 2,717 tests, 0 failures. Build and server smoke check: pass.
- GitHub Pages: the run for `3fb0ef70` passed `verify` and `build-and-publish`; `https://monstergate.online/version.json` showed build `3fb0ef7` at 13:40 UTC.
- Client only: no World 1 deploy, migration or edge function was needed.
