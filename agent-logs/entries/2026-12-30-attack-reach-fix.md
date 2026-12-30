# 2026-12-30: The eight attacks that were seen to reach too far

- Asked for: "Fix the eight attacks that reach too far", the eight that `tests/blow-reach.test.js` listed (`2026-12-30-attack-reach.md`).
- Each blow was drawn in. What World 1 strikes, how hard and when has not changed, so no fight is harder or easier. Only the poses of these eight attacks changed, in `src/entities/`.
- The list of exceptions is gone from the test. These eight are now held to more than the others: they stay in through the whole swing, from just before it lands to the end of the strike, not only as it lands.

## How far past what it strikes, the whole swing

| Boss | Attack | Before | After | What changed |
| --- | --- | --- | --- | --- |
| Ysmera | `skitter` | 4.9 m | 0.0 m | She scuttles through with her scythes raised beside her face, not held out ahead |
| Auronax, the Sunwound Wyrm | `tailwheel` | 4.0 m | 0.9 m | His tail stays curled through the wheel, and is lifted over behind him as it changes sides |
| Malzagoth, the Pit Tyrant | `reaping` | 4.2 m | 0.3 m | Elbow bent, the sword drawn up behind him and brought down into a lower, closer sweep |
| Morrowgaunt | `sweep` | 4.8 m | 0.9 m | He leans back as he sweeps, and tosses his crown up sooner |
| Varkarn | `trunk` | 1.9 m | 0.9 m | He sits back into the turn with his head tucked and his trunk curled |
| Skathrix, the Midnight Sting | `pincers` | 2.2 m | 0.2 m | Claws flung as wide as before, and lifted: they come down on the ground in front from above |
| Brachyon, the Tide Engine | `clamp` | 1.6 m | 1.0 m | The same, a little |
| Kharzul, the Magma Lord | `lavasweep` | 2.5 m | 1.1 m | The maul drawn up higher, and brought down closer in |

![The ground each sweeps, before and after](../attack-reach/drawn-in.png)

![The moves, before and after](../attack-reach/poses.png)

## Failures and retries

Times are UTC, 2026-12-30.

- Before 09:52, iteration 1: Skathrix's and Brachyon's claws shut sooner passed the test, and still went by the sides just before they landed. Cause: the test looks at the moment of landing. The whole swing was measured from then on, and the test now does so for these eight.
- Before 09:52, iteration 2: every trial for Varkarn and Morrowgaunt failed with `N of …`, a text not found. Cause: `src/data/` has files of the same names. The longer path was given.
- 10:00, iteration 3: the Pit Tyrant's first new swing measured well, and seen from above his hand and sword went through his own body at the end of it. Cause: nothing kept the hand in front of him. Searched again with the hand held where it was before and the blade off the floor.
- About 10:02, iteration 4: his sword and the Magma Lord's maul still went 2.4 and 2.7 m out to the side as the swing began. Both are now drawn up higher first.
- About 10:05, iteration 5: Ysmera's scythes, folded in, hid her face. Raised beside it instead.

- 10:19, iteration 6: the first whole run of the suite failed at test 3567, `its shears go as wide as they will, and shut across each other before it, twice` (`tests/midnightsting-model.test.js`): `4.6 m from point to point`, where it asks for over 11. `tests/tidecrab-model.test.js` asks the same of Brachyon, and failed with `7.1 m apart`, where it asks for over 8. Cause: both claws had been narrowed, and the bosses' own model tests had not been run before the whole suite. Retried with the claws as wide as they were and lifted out of the way: the two tests are unchanged and pass. That run was stopped, and the whole suite started again. Next time a boss's pose changes, its own model test comes first.

## Seen, and not changed

The other 300 area attacks of these 58 bosses were measured through their whole swing as well. All pass the test, which looks at them as they land. 24 go more than 1.25 m past at some other moment, 22 of them by 1.3 to 2.8 m, more than half of those in a charge or a leap. The two that show more are no limb of anybody's: the nails that fly off after the Patchwork's `galvanic` (14.0 m), and Evaine's fish in `weddingmarch` (6.0 m).

## Checks

- `tests/blow-reach.test.js`: 65 of 65. The new test, run on the old poses, names all eight.
- The bosses' own tests (models, dens, gear, grips): 277 of 277.
- Each of the eight was filmed before and after and looked at; the Pit Tyrant also from the front and from above, Ysmera, the Magma Lord, Skathrix and Brachyon from the front.
- `npm run build` and `node server/scripts/smoke.mjs`: passed. The whole suite: 6,012 of 6,012 (10:27 to 10:45 UTC), on main at `c39512f1`.
- The core loop was not played by hand: no movement, attack, quest or village code changed.

## Release

- The owner said "Merge and publish". Main had moved to `1a246953` (#1039, party and arena), so it was merged in and everything run again: build and smoke passed, whole suite 6,027 of 6,027 (12:27 to 12:53 UTC, 2026-12-30).
- Merged as #1040, `1a084a4f`, with all pull request checks passed.
- Live: "Build and publish GitHub Pages" (52754200356) and "World 1 production verification" (52754200392) both passed.
- World 1 was not deployed for this: only animations and a test changed. No migration, no edge function.
