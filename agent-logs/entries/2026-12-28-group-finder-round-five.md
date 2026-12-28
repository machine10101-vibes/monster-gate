# Group Finder, round five: faults found and mended

Task: "Continue to improve on the group finder system looking for issues with current functionality and fixing it", asked for on 28 December 2026 (UTC).

## How they were found

The whole of the finder was read again, on World 1 and in the game, and a test was written for each thing that looked wrong before anything was changed. Nine of the ten tests on World 1 failed on the code as it was (`server/tests/finder-mends.test.js`). The tenth, a party offered a place in the group one of its own is in, turned out to be no fault and stays as a guard. The two about the choices kept in the browser were found by reading.

## What was wrong, and is mended

1. **"Hunters only" got champions.** Whoever chose it could be put with a hunter who wanted champions, or into a group under way that had some. Short of four hunters the two kinds are now kept apart. Four go together whatever they chose, as nobody is missing.
2. **A friend could not be in the group.** Whoever was invited to the party of a hunter on their way, and walked in after them, stood in the same instance with no role, no frame and no part in the results. They are now one of the group as they come in, in a free role of their class or in a champion's place. Who leaves the group after that is not put back.
3. **A place that could not be taken.** A group whose party had somebody else in it was offered to hunters who queued. The party could not be made, and they were out of the queue for nothing. Such a group is no longer offered.
4. **Joining nobody.** A group whose only hunter was away from the keys, or outside, was offered too. Not any more.
5. **Stuck in a party of strangers.** A hunter who joined a group under way stayed in its party after leaving the group, and so did one who was away too long. Neither could queue without the other's leader. They part now, as those who began a group together did.
6. **Votes that did not count.** One vote is enough for a hunter who is away, but a vote cast before they went idle did nothing. Votes are now counted again every second.
7. **Left behind on the floor.** Whoever fell with the boss was not waited for when the others chose where to go next. They now have the same twenty seconds as everybody.
8. **Voted out, and back.** Who was voted out could join the same group again once it had gone on to its next instance.
9. **Instances that did not grow with the hunter.** Choosing a role also stored the instances offered at that level as if they had been picked, so later ones never came to be chosen. Only what was really picked is stored now, and lists stored by mistake are recognised.
10. **One list for every account.** Two accounts on one device shared their choices. Each has its own now, and starts from what was there.

Also: a hunter who joins takes a free place before a champion has to go, and whoever answers a call goes with the hunter who called, whichever kind of group that one waits for.

## Saves

Nothing on World 1's side is stored differently. In the browser the choices of the panel are kept per account (`mg-group-finder:<account>`); the old entry is read and left as it is. No migration.

## Changed expectations

Two tests had a hunter who asked for no champions join a group that has them (`finder-runs`, `finder-records`). They now ask for champions.

## Failures and retries

- 2026-12-28, tests, iteration 1: three tests ended in "timeout waiting for welcome". Cause: the test server does not take the name "bob". Another name was used, and they then failed or passed for their own reasons.
- 2026-12-28, tests, iteration 1: a test seemed to hang. Cause: the script that ran them only knew one of the test runner's two output formats; the test had passed. The script was mended.
- 2026-12-28, `finder-records` test 3, "waitUntil timeout": the changed expectation above.
- 2026-12-28, browsers: "not here yet" from every call. Cause: the script read the word "ready" from the run before. Waited for the new one.
- 2026-12-28, browsers: the friend who came in was told of their own coming. The notice now goes to the others only.
- 2026-12-28, browser smoke, iteration 1: no verdict, stopped after 75 s. Cause: the time given was too short. Run again with more, it passed.

## Checks

- `npm test`: 5,001 of 5,001, before #1003 (the new icons) was merged in. After it: the finder's tests, the build, `node server/scripts/smoke.mjs` and the browser smoke of the core loop (move, evade, attack, fall and rise, village and quest) passed.
- `npm run test:persistence`: 62 of 62, run here before the merge. (This entry first said that it runs on the pull request; that check only runs when certain save files change.)
- Not run: a mix of old and new pages, as no message changed. Not looked at: a real phone, or a signed-in hunter on the live site.
- Two real browsers on a local World 1 (Ann on a computer, Bea on a phone's screen): Ann goes in with champions, Bea is invited, walks in and is one of the group on both screens. No page errors. Pictures: `agent-logs/group-finder-five/`.

## Release

Merged in #1004 as `3601ab0b` on 28 December 2026 with all its checks passed. "Build and publish GitHub Pages" and "World 1 production verification" passed on main, and the site serves that build. World 1 was deployed on Render at 03:17 UTC and answered with build `3601ab0b4946` by 03:19 UTC, with no errors in its log. Not looked at on the live site with a signed-in hunter.
