# 2026-12-26: Group Finder, the queue for instances

- Request: "keep making improvements on the looking for group system where players join cues and try to run instances run full checks on the actual system functions itself and make improvements on the UI".

## What was there

No Group Finder was on `main` or in the game. One was written in #474 on 2026-12-07 and closed two days later without being merged, because it no longer fitted newer work. It has been rebuilt here on today's `main`, with its faults mended:

- only hunters without a party could queue;
- it only ever made groups of one tank, one healer and two damage dealers, which hardly fill with a dozen hunters online;
- it knew 15 instances; there are 29 now;
- a hunter who joined a party while queued made the group fail, and the same hunters were offered it again without end;
- a lost connection lost the place, and the screen was not told how things stood on coming back;
- matches, the Rift, death and blocked hunters were not looked at.

## What it does now

- It is a tab of the Friends panel, where the owner had it moved the first time: Friends, Group Finder, PvP team.
- A hunter picks the roles they can take (what their class can do is offered, the rest is dimmed), the kind of group, and any of the 29 instances. The list runs from easy to hard, with the boss's picture, level, whether the boss is up or when it is back, how many wait and how many are inside. It can be searched and filtered. Choices are kept on the device.
- Quick group: two to four hunters in any roles, at once with four, else half a minute after the wait began. Full group: one tank, one healer, two damage.
- A party queues as one: the leader queues, the others get a role check, and the finder fills what is missing. A party already in one den can go on to the next.
- While waiting: how long, how many are found, what is missing. A pill at the top of the screen says so with the panel closed.
- Ready check of 40 seconds. Whoever says no or does not answer waits a minute; the others keep their place at the front. When all are ready they are one party and stand side by side inside the gate. Whoever is in that den already stays where they stand.
- A place is kept for 90 seconds through a lost connection, and through a match, the Rift or a fall. Hunters who blocked each other are never matched.

## Saves

Nothing in a hunter's save is new or changed. No migration. The queue is not kept through a restart of World 1.

## Checks

- `npm test`, in three parts at once: 3,882 passed, 0 failed (1,347 + 1,189 + 1,346). The step to one side on arrival was written while it ran; its test and the rest of `tests/group-finder.test.js` were run again after it: 12 passed.
- Then #936, #937 and #938 came to main and were merged in; the build, the smoke check and all of `npm test` were run again on everything together: 3,929 passed, 0 failed (897 + 1,108 + 983 + 941). The browser check below was run before that merge and not after it.
- `npm run build` and `node server/scripts/smoke.mjs`: passed. `npm run test:persistence` was not run: nothing that is saved was touched.
- New tests: `server/tests/group-finder.test.js` (24, every function of the queue; one plays 40 runs of 500 random acts by 14 hunters and checks after each that nobody is in two places, in a role or an instance they did not choose, or left behind), `server/tests/group-finder-world.test.js` (6, over real connections: four hunters queue and stand in the same den; World 1 lets a hunter arrive in each of the 29), `tests/group-finder.test.js` (12).
- Real browsers on a local World 1, `agent-logs/group-finder/check.mjs` (pictures beside it): Ann on a computer and Bea on a phone queue by hand, answer, and arrive in the Budge Nest as one party, seeing each other and its monsters; from there the two queue for a full group, Bea takes the role check on the phone, two stand-ins fill it, and all go to the Titan's Fold on the other continent; Ann walks out. No refusals, no page errors.
- Matching with 40 hunters waiting and groups being made: 4 ms on average, once a second.

## Failures on the way

- 2026-12-26, iteration 1, queue tests: `Cannot read properties of undefined (reading 'roles')`. A member who left the party stayed listed on the ticket. Mended; passed.
- Iteration 1, World 1 tests: `timeout waiting for welcome`. The test hunters all joined under one name and were turned away (`name_taken`). Names given; passed.
- Iteration 2, World 1 tests: `Slow down.` in place of the refusal looked for. The finder shared the limit for friend requests, so a hunter could have been kept from saying they are ready. It has its own now; passed.
- Iteration 3, timing: 59 ms a pass with 40 hunters and nobody to heal, enough to be felt by all. Groups that cannot be filled are now ruled out first: 3 ms.
- Browser check, runs 1 to 5: faults of the check itself (started before the browsers were in; counted the role cards of a hidden window; read a monster's place by the wrong name; stand-ins without a heartbeat were dropped after 30 s; a party left over from the run before). Run 6 passed.
- Seen in the pictures: the group arrived on one spot, one hunter inside the other. They now stand side by side; in a real browser each of the 29 dens has room for all four, and the way out is far enough behind them.
- Merging main: conflicts in `server/world.js` and `agent-logs/pvp-coliseums/match.mjs` (the Colosseum Cup and the finder added lines in the same places). Both sides kept.

## Release

- 2026-12-26: pull request 939, checks passed (test-and-build, verify, verify-xp-persistence), squash merged as `eb3113755c99cc2b1b60ad666708435ca43fcb30`.
- Build and publish GitHub Pages and World 1 production verification for that commit: success. The script the live play page loads (`assets/index-zPm8LJDS.js`, built from `777b0551`, the next commit on main) holds the finder.
- World 1 deployed on Render, `dep-dcnij5fb9u1s73c9u460`, live at 02:44 UTC. `/healthz` answers with build `777b055164b3`, which includes the finder. Nobody was online at the restart.
- No migration and no edge function: nothing of theirs changed.
- Not done: a queue played through on the live World 1. That needs signed-in accounts; it was played through on a local World 1 only.
