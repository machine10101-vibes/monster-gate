# Group Finder: a call to hunters who could join

Task: a notice like the Colosseum's when somebody is looking for a group. Asked for on 26 December 2026, after the finder's release (`2026-12-26-group-finder.md`).

## What it does

- World 1 (`server/groupFinder.js` `callOut`) tells hunters who are free of a group they could join: within level, a role that is still missing (for a full group), room for their whole party when they lead one, nobody blocked. Nobody is named.
- Not told: guests, the fallen, anyone in a queue, a match, the Rift or at sea, anyone with the finder open, anyone who just left the queue, anyone who turned the notices off.
- At most one notice in 45 s, and one in 3 minutes for the same waiting hunter. That goes by the hunter, so leaving the queue and joining again calls nobody anew.
- The notice (`src/ui/groupFinder.js`) stays 15 s: Join, Not now, Stop telling me. It goes when the group does, waits behind the Colosseum's notices, and stays away from open windows and from hunters in their first steps. Join queues for just that group and leaves the choices in the panel as they were.
- "Tell me when hunters are looking for a group" in the finder's tab turns them on and off. Kept in the browser, like the Colosseum's.
- Whoever waits reads how many other hunters have been told.

## A fault found in the released finder, mended here

"Within reach" compared the hunter's level (99 at most) with the boss's (up to 440). A hunter of level 99 was within reach of 5 of 29 instances on the built-in numbers. It decided the "My level" filter and which instances are chosen at first, and it would have kept the notices from most dens. Instances now go by the level their gate's sign says (`finderLevel`, `src/data/groupFinder.js`): the one the guild master saved, 99 at most (#950), else the gate's own. The panel, the ready check and the notice show that level too.
Five gates name no level, so until one is saved theirs are a choice: sewers 3, Darksycle Cave 7, Volcano Den and Frozen Throne 55, Deep Mine as the Deeps.

## Checks

- `npm test`: 4,020 passed, 0 failed (952 + 981 + 989 + 1,098, in four parts at once), on main as of `f2bb15b5`.
- `npm run build` and `node server/scripts/smoke.mjs`: passed.
- `node agent-logs/group-finder/check.mjs` with `PART=calls`, in real browsers (Ann on a computer, Bea on a phone, two stand-ins) on a local World 1: all steps passed. After it came main's `f2bb15b5` (weapon art) and the change that makes two hunters waiting for one group a single call; the browser check was not run again, the tests were.
- `npm run test:persistence`: not run. Nothing that is saved is touched.

## Failures

All times UTC on 26 December 2026; task: this one.

- 04:20, iteration 1. Two of the finder's own tests failed (`6 !== 5` frames; a missing notice). Cause: a hunter who had just left a party was called straight back to it, and one with the board open was called under it. Both are now left alone, and the first test looks for the notice in any frame. Outcome: passed.
- 04:22, iteration 2. `0 !== 1` in three new tests. Cause: the tests' "strong" hunters were of level 99, out of reach of the high dens. Taken for a fault of the tests at the time; at iteration 4 it proved to be the fault above. Outcome: mended there.
- 04:28 to 04:33, iteration 3. The browser check failed five times for faults of its own: begun before the games had loaded; ended by its time limit; `never happened: Bea is told` (a new hunter is still in the first steps, and is rightly not told); the notice ran out while its picture was taken; a line break inside a quoted string. Retried with each put right. Outcome: passed.
- 04:35, iteration 4. The notice said level 50 where the built-in data said 15. The page had the guild master's levels. It showed that the levels World 1 kept for calls would go stale when they are changed, so they are now worked out for each round, and led to the reach fault. Outcome: mended, with tests for both.
- 04:39, iteration 5. The notice took a third of a phone held sideways. Made two short lines beside the buttons. Outcome: see the picture `phone-call-side.jpg`.
- 04:47, iteration 6. Read through again: two hunters waiting for the same full group were called out one after the other, as if they were two groups. Mended, with a test. The suite then running was stopped and begun anew.
- 06:08, release. Pull request 948 had passed its checks when #950 made it conflict (`src/ui/groupFinder.js`). #950 also changed what a gate says of a saved level, from a scaled one to the level itself, so the finder's rule was changed to match, not only the lines merged. The 73 tests of both, the build and the smoke check passed; the whole suite was left to the pull request's checks.

## Release

Live. Times UTC on 26 December 2026.
- Pull request 948 was squash-merged at 06:27 as `6c14d5ee`, after its checks (the whole suite included) passed on the merged code.
- After main was merged in, `PART=calls` was run again. It failed once (`inside: false`) because it measured the notice while that was still sliding in; the check now waits for it. Run again: all steps passed.
- Site: "Build and publish GitHub Pages" succeeded for `6c14d5ee`.
- World 1: `/healthz` answers with build `6c14d5ee5158`. It went live at 06:35 by a deploy that this session did not start (`dep-dcnlvdkipgvc73d06ovg`); this session's own (`dep-dcnm6v68bjmc73ftq4u0`, live 06:51) put the same code there again, with nobody online. "World 1 production verification" succeeded.
- These deploys also brought World 1 what was on main before it: #946 (PvP combat) and #950 (one level for each instance).
- The notice was not tried on the live server.
