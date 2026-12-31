# 2026-12-30: The rest of the attacks that were seen to reach too far

- Asked for: "Draw in the other 22 attacks as well", the ones that `2026-12-30-attack-reach-fix.md` listed as seen and not changed. They stayed inside what they strike as they landed, and strayed past it at some other moment of the swing.
- Measured again there were 24: two that had sat on the 1.25 m line crossed it this time. (A swing measures 0.2 m more or less from one time to the next, with how the body happens to be breathing.) All 24 are drawn in.
- Five more that were close to the line were trimmed as well, so that none of them crosses it on another day.
- What World 1 strikes, how hard and when has not changed, so no fight is harder or easier. Only animations in `src/entities/` changed.
- `tests/blow-reach.test.js` now holds every area attack of every boss to 1.25 m through the whole swing, not only as it lands. The short list of eight that were held to it is gone.

## How far past what it strikes, the whole swing

| Monster | Attack | Before | After | What changed |
| --- | --- | --- | --- | --- |
| velthra | `impale` | 2.8 m | 0.8 m | Leans in less behind the scythe, the other one kept folded |
| shadowking | `shadowstep` | 2.7 m | 0.9 m | Draws further back, and thrusts from there |
| giantbudgedragon | `sweep` | 2.5 m | 0.8 m | His tail curls round him as it stops |
| midnightsting | `underfloor` | 2.4 m | 0.7 m | Comes up with both claws ahead, not flung out |
| stararcher | `vault` | 2.3 m | 1.0 m | Holds the bow in to her through the somersault |
| greatsphinx | `pounce` | 2.3 m | 0.9 m | Lands further back over its hind legs |
| magmalord | `surge` | 2.2 m | 0.4 m | Left arm held closer before him |
| sobekar | `tail` | 2.1 m | 0.6 m | The tail stays curled until he has turned |
| sobekar | `snap` | 1.9 m | 0.9 m | Neck out less far |
| vorgrath | `stonefall` | 1.8 m | 0.5 m | Wings land swept back and higher |
| undyinglord | `throughmist` | 1.7 m | 0.5 m | Comes out of the bats lower, cape half open |
| cyclopsking | `clubsweep` | 1.7 m | 0.9 m | The club starts closer in |
| cyclopsking | `charge` | 1.7 m | 0.8 m | Elbows in |
| sobekar | `rush` | 1.6 m | 0.7 m | Runs a little further back on his feet |
| twainblade | `passing` | 1.6 m | 1.0 m | The two finish with their swords forward, not out sideways |
| quagmaw | `submerge` | 1.5 m | 0.9 m | The crocodile head comes up less far forward |
| bellwarden | `crush` | 1.5 m | 0.7 m | Right claw kept in line |
| undyinglord | `letthemout` | 1.4 m | 0.5 m | The bats are gone by the end of their lanes |
| tidecrab | `scuttle` | 1.4 m | 0.7 m | Goes straighter |
| grimthresh | `reap` | 1.4 m | 0.7 m | The scythe starts closer in |
| khezzik | `tailwheel` | 1.4 m | 0.8 m | Body further forward, so the tail behind is too |
| midnightsting | `tailsweep` | 1.3 m | 0.7 m | The same |
| headsman | `dragblock` | 1.3 m | 1.1 m | The block stops at the last of its three ways |
| bellwarden | `surge` | 1.3 m | 0.5 m | Starts further back |

Trimmed for room: magmalord `lavasweep` (1.1 to 1.4 m, now 0.9), velthra `leap` (1.3, now 0.6), twainblade `bladetoss` (1.2, now 0.5), countess `mirrorstep` (1.2, now 0.9), sunlessduke `batstorm` (1.1 to 1.3, now 0.6).

![Six of the moves, before and after](../attack-reach/poses-rest.jpg)

## Let be

- The nails that fly off after the Patchwork's `galvanic` (14 m), and the ghost fish of Evaine's `weddingmarch` (6 m): loose things, no limb of anybody's. The test names both, with the reason, and holds them only as they land.
- Signature attacks (`src/data/bossSpecials.js`) fall in many places at many times, and are measured as each blow falls, as before.

## Failures and retries

Times are UTC, 2026-12-30.

- About 13:52, iteration 1: the first trials for six attacks failed with `N of …`, a text not found. Cause: `src/data/` has files of the same names, the same mistake as in the last task. The longer path was given.
- 14:03, iteration 2: the bosses' own tests: 1,087 of 1,094. Seven said the new pose was wrong, and were right in six: the Magma Lord and the Undying Lord went 0.5 m into the floor, the Cyclops King's club 0.4 m, the Shadow King's sword was not level, the Twainblade left no room between them, and the Headsman's block had been pulled in when it was only going too far round. All six poses were done again until their own tests passed.
- The seventh, `tests/velthra-model.test.js`, asked that her scythe be over 7 m out. That figure was the overreach itself: she lunges 7 m, and what she strikes ends 5 m from where that leaves her. It now asks for over 5.5 m, and still that it is 2 m past the other scythe.
- About 14:09, iteration 3: the new test failed on magmalord `lavasweep` (1.4 m) and on Volcanum's signature `lavaspouts` (1.3 m). The first was trimmed. The second was the test's mistake: it looked at a signature attack between its blows.

## Checks

- `tests/blow-reach.test.js`: 65 of 65. On the poses from before both tasks it fails for 23 bosses, and names 23 of the 24 here: `surge` of the bellwarden measured 1.2 m on that run, just under the line.
- `npm run build` and `node server/scripts/smoke.mjs`: passed. The whole suite: 6,027 of 6,027 (14:20 to 14:44 UTC), on main at `08bc3638`.
- All 29 were filmed before and after and looked at.
- The core loop was not played by hand: no movement, attack, quest or village code changed.

## Release

- The owner said "Merge and publish". Main moved three times meanwhile, and was merged in each time:
  - #1042 and #1044 (humanoid gait): build and smoke passed, whole suite 6,043 of 6,043 (23:04 to 23:24 UTC, 2026-12-30).
  - #1043 (the sewers, and a new boss, Gnawmaw, whose attacks pass the reach test too): build and smoke passed, whole suite 6,050 of 6,050 (23:27 to 23:48 UTC).
  - #1046, one line of a log: the build and the log tests were run again here, and the whole suite by the pull request's checks.
- Merged as #1045, `5699c269`, with all pull request checks passed.
- Live: "Build and publish GitHub Pages" (52867285929) and "World 1 production verification" (52867285951) both passed.
- World 1 was not deployed for this: only animations and tests changed. No migration, no edge function.
