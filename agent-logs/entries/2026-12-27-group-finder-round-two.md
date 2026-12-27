# Group Finder, round two: a guide, records, going on together

Task: "Continue to improve on the group finder system", asked for on 27 December 2026 after round one's release (`2026-12-27-group-finder-champions.md`).

## Why

Round one made sure that everybody gets a group. What it left open: a hunter could not find out what they were queueing for, nothing remained of a run once its card was closed, a group that worked well broke up at every boss, and a group that lost a hunter was a hunter short.

## What changed

- **A guide to every instance.** "Guide" beside each row (`src/ui/finderGuide.js`): the boss, its great attack and what to do about it (`src/data/bossTips.js`), who lives there and how many as World 1 has them, the whole pieces the boss can leave with their chance, the hunter's own record, the best times, and a button that finds a group for that one instance.
- **Records.** World 1 counts every instance a hunter clears with a group, with their best time (`src/data/finderRecord.js`). It stands on the row, in the guide and on the results card. A time counts only for those who were there from the first step, and only when the group itself did 70% of the boss's health. It counts for the best times of an instance only while nobody in the group was more than 15 levels above it. "Most cleared" lists who has cleared the most different instances (`server/finderBoard.js`; saved records are read once a minute at most).
- **Going on together.** With the boss down, the results card offers up to three more instances: what they queued for first, then what suits the lowest of them, bosses that are up before others. One press each; the group leaves when all have chosen, or 20 s after the first, to where most want to go, with the same roles and champions and without queueing. Who has not answered stays behind and is told; so does whoever has queued for something else.
- **Groups that hold up.** In a group with champions, a champion takes the place of a hunter who leaves. A group of hunters alone can call champions when it is short. A hunter can be voted out by two of the others, or by one alone when they have lost the connection, are somewhere else or have done nothing for a minute. Between two hunters who are both there, nobody can be sent out. Whoever was sent out cannot join that same group again.
- **Wards.** While a ward is shut the frame says how many still hold it, in place of all the foes left.

An old page on the new World 1 and a new page on an old World 1 each go on as before: the new buttons are there only where World 1 says it knows them (`finder_records`).

## Saves

One new part, `state.pvp.groups`, beside the Colosseum's records, where no page writes. Empty until a hunter clears something. Nothing that is there already is read differently, changed or taken out, and no migration is needed. A save brought in from a page brings no records with it.

## Checks

- `npm test`: 4,530 of 4,530, with main as of `3665f2ba` merged in. After it came two small tidy-ups in `server/finderRuns.js` and `server/world.js` (an ending group calls no champions in; a comment moved); the finder's own tests ran again on them, 80 of 80. Main's next two commits bring log entries only.
- `npm run test:persistence`: 62 of 62. `npm run build` and `node server/scripts/smoke.mjs`: passed.
- Browser smoke of the core loop (move, attack, evade, fall, village, quest): passed.
- Real browsers on a local World 1, Ann on a computer and Bea on a simulated phone: a run through Blacktide Cove with two champions, the vote and the way on to the Budge Nest, who stayed behind, the guide and the board, an idle hunter sent out, champions called. The monsters were thinned and the boss weakened for it, so no run at full strength was played.
- The page as released on the new World 1, and the new page on World 1 as released: queue, ready check and setting off work, with no page errors. On the old World 1 the Guide and Most cleared buttons stay away. A finished result with the new fields was handed to the old page's handler without an error; its card was not looked at.
- Not checked: a signed-in group on the live site, and a real phone.

Pictures, in `agent-logs/group-finder/`: `two-list.jpg`, `two-phone-guide.jpg` (taken before "Fastest groups" became "Best times"), `two-phone-board.jpg`, `two-phone-report.jpg`, `two-controls.jpg`.

## Failures

All times UTC on 27 December 2026; task: this one.

- 04:56, iteration 1. Four new tests failed: `Expected values to be strictly equal: + undefined - true` in `fell()`. Cause: the tests felled a boss with one blow, and one blow does only so much. They strike until it is down now. Passed.
- 04:57, iteration 2. "who has not answered is left behind after a while, and told": `waitUntil timeout`, not every time. A fault of the game's: the group that stayed behind was told that it was over, and then heard of the old group once more, so their frame came back. The old group is ended first now. Passed four times out of four at once.
- 05:02, iteration 3. `velthra would have hit them` in the test that walks through each tip. The tip was right; the test stood where her cuts do not reach. It stands where they cross now. Passed.
- In the browsers: the gear pictures of the guide stayed empty (they are drawn only when asked to), its small lines were hidden on phones, the boss's name was cut off in the phone's frame, and the results card was too tall for a phone. All mended and looked at again.
- In the browsers: whoever stayed behind was still in a party with the others and could not queue alone. They leave a party that the finder made now; a test holds it.
- Read in review: a hunter who had queued for something else could still have been carried off by the vote. They are not waited for and cannot vote now; a test holds it.

## Release

Asked for by the owner on 27 December 2026: merge, publish and deploy once the checks pass. The site and World 1; no Supabase function and no migration. What happened is in the release note that follows.
