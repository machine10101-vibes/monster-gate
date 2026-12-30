# 2026-12-30: How far an attack is seen to reach, and a rule on colours

- Asked for: "Do both one and two then merge and publish". One: the colour rule proposed in `2026-12-29-monster-visuals-16.md`. Two: the test proposed in `2026-12-25-giant-budge-dragon.md`.
- Nothing a player sees or feels has changed: one line in `AGENTS.md`, one test and what it measures with.

## The rule

- `AGENTS.md`, enemy art direction: judge colours only under the game's own light, and how much darker to paint for it. The owner approved it on 2026-12-30.

## The test

- `tests/blow-reach.test.js`, with `tests/support/blowReach.js`. Every attack that strikes an area, 332 of them on 62 bosses, is shown on a hunter's screen as World 1 tells it. As it lands, no fast part of the body may go more than 1.25 m further out than the attack strikes. That counts only the ways the attack goes, no higher than 3 m, and past the ground the boss takes up when it only stands.
- The bosses and what their attacks strike are read from World 1 itself (`areaKit`, and `src/data/bossSpecials.js`), so a new boss is measured without anybody adding it.
- About 50 seconds. Two runs, split differently, gave the same number for all 332.

## What it found

Eight attacks already went too far. They are named in the test with how far, may go no further than they do, and are to come off the list as they are mended:

| Boss | Attack | Past what it strikes |
| --- | --- | --- |
| Ysmera | `skitter` | 4.8 m |
| Auronax, the Sunwound Wyrm | `tailwheel` | 3.9 m |
| Pit Tyrant | `reaping` | 3.7 m |
| Morrowgaunt | `sweep` | 3.1 m |
| Varkarn | `trunk` | 1.8 m |
| Skathrix, the Midnight Sting | `pincers` | 1.7 m |
| Brachyon, the Tide Engine | `clamp` | 1.6 m |
| Magma Lord | `lavasweep` | 1.4 m |

Not mended here: either the blow is drawn in, or World 1 strikes further, and the second changes how hard the fight is. That is for the owner to say.

## Failures and retries

Times are UTC, 2026-12-30.

- 08:49, iteration 1: the first probe did not start: `World persist must expose listFriends / requestFriend / …`. Cause: a World with no friends' store. Given `social: {}` and `persist: {}`, as `tests/battle-raptor.test.js` does.
- 08:50 to 08:52, iteration 2: 209 of 308 attacks "too far". Cause: the probe took every quick movement outside the struck ground for a blow, a dragon's own tail behind it and an arm held out to the side among them. Now only what goes past the ground the boss stands on counts, and only the ways the attack strikes.
- 08:56 to 09:00, iteration 3: with that, the test passed, and it passed again with the Giant Budge Dragon's old fault put back (her tail not coiled, `curl: 0`), which it is there to find. Cause: it looked no higher than a hunter's head, 2 m, and her tail goes round above that. A look up to 3 m finds it: 2.8 m too far with the fault, 1.1 m without.

## Checks

- The old fault put back: the test fails (`sweep goes 2.8 m past what it strikes`), and the older test of that one attack with it. The Gravewright made half as big again: it fails too. Taken out again after each.
- Were each of the 58 bosses with area attacks half as big again, 54 would be found. The Pirate King, Vaelis Twainblade, Lord Sangrave and the Dark Prince would not: their blows stay well inside what they strike.

## Release

Not released yet.
