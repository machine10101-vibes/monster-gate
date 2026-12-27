# Group Finder, round three: every instance can be finished

Task: "Continue to improve on the group finder system", asked for on 27 December 2026 after round two's release (`2026-12-27-group-finder-round-two.md`).

## Why

One hunter and three champions were played through all 29 instances on World 1's own code, with the live game's levels and health (balance version 155) and gear that fits the level. Five could not be finished in 15 minutes: Varkarn's hall, the Orrery, Hollowmere, Loomdeep and Sangrave. In the Orrery and the three others the boss was not touched. The causes:

- Foes came back faster than the group could go on. In Varkarn's hall 68 were felled of 15.
- A foe across a gap noticed the group, forgot it and noticed it again. The leading champion ran to and fro between it and the next one for good.
- The champion with the damage role dealt the least of the three wherever it carried a bow or a wand: those gain nothing by strength, and the numbers did not allow for it.

## What changed

- **What a group has felled stays down** while the group is on its way: 90 minutes at most, and until nobody of it has stirred in there for 3 minutes. Only while nobody from outside the group is in the instance; other hunters find it as it always was. The boss is never held down. Afterwards the foes come back one by one within 30 s. Monsters' levels, health and damage are as before.
- **One thing at a time.** Whatever has turned on the group is seen to before the leading champion goes on.
- **Roles that show.** Champions' damage is set by role and evened out over weapons: damage most, then the tank, then the healer. How they compare with a hunter's own weapon stays about as it was.
- **A mark for the group.** With a foe targeted, "Mark for the group" stands under its frame. Everybody in the group sees the mark over the foe's head, or at the edge of the screen with the distance, and champions go for it first. The same button takes it off.
- **Back on your feet nearby.** Whoever falls stands up where the group last stood in peace, not back at the gate. World 1 keeps the place and accepts a fallen hunter there and nowhere else in the instance.
- **The boss's great attack**, in two lines, as the group meets it. Not shown any more to a hunter who has cleared the instance three times.
- The frame says "Boss only" in place of "0 foes left".

New pages on the World 1 of before have no mark button and stand up at the gate; the pages of before go on as they did on the new World 1 (`finder_marks`, `camp`).

## Measured

One hunter who strikes at a leisurely pace and three champions; seconds to the boss's fall. Before: 24 of 29 finished. After: 29 of 29.

| Instance | Before | After |
| --- | --- | --- |
| Varkarn's hall | not in 15 min | 186 |
| The Orrery | not in 15 min | 939 |
| Hollowmere | not in 15 min | 961 |
| Loomdeep | not in 15 min | 989 |
| Sangrave | not in 15 min | 921 |
| Riddletomb (longest of the others) | 322 | 272 |
| Darksycle Cave (shortest) | 73 | 63 |

All 24 others became quicker. With the hunter as healer (6 of the harder ones) and as tank (6): all finished; three of the runs as healer had one fall. World 1's tick took 2 to 4 ms on average with a group under way.

A hunter who is the tank has the champions follow until they press "Lead on". The played-through hunter goes to the nearest foe as the crow flies, stood before a shut ward in Loomdeep and got nowhere; with "Lead on" it took 727 s.

## Saves

Nothing is written that was not written before, and nothing that is there is read differently. No migration.

## Checks

- The finder's own new tests (`server/tests/finder-way.test.js`): 6 of 6.
- Real browsers on a local World 1, a computer and a simulated phone: the mark on both screens, a fall and standing up at the resting place, the boss's tip, a run through the Budge Nest to its results. No page errors.
- `npm test`: 4,708 of 4,708. `server/finderRuns.js` got its last change (a mark only near a hunter and while the group stirs) while this ran; all checks of #989 ran on the finished commit and passed.
- `npm run test:persistence`: 62 of 62. `npm run build`, `node server/scripts/smoke.mjs` and the browser smoke of the core loop (move, attack, evade, village, quest): passed.
- Old and new versions together in browsers: queue, ready check, a group of four and a fall work both ways, with no page errors. Neither shows a mark button, and with no resting place reached the hunter stood up at the gate.
- Not checked: a signed-in group on the live site, and a real phone.

Pictures, in `agent-logs/group-finder/`: `three-mark.jpg`, `three-phone-mark.jpg`, `three-phone-tip.jpg`. The gold DEBUG plate belongs to the test page. In `three-phone-tip.jpg` the tip was held open for the picture.

## Failures

All times UTC on 27 December 2026, about when; task: this one.

- 07:34, iteration 1, finder tests. Approach: hold foes down and jump the test's clock on. `still down, round 1: false !== true`. Root cause: the jump cut the test hunter's connection; and behind it a fault: a dropped connection would have let the foes come back. The hold outlasts it now and the test keeps its connection. Retry: passed.
- 07:36, iteration 2, all 29 instances. Approach: foes stay down. Loomdeep still 18 of 84 and Sangrave 33 of 97 in 45 game minutes. Root cause: the leader's to and fro. Retry with one foe at a time: both finished.
- 07:41, iteration 3, resting place. `waitUntil timeout` in the test that has a hunter stand up there. Root cause: World 1 took a hunter back from a fall only at gates and in the village, and refused the way there as "That move was too far." It knows the resting places now. Retry: passed. Without this, whoever fell would have stayed at no health on World 1.
- 07:46, iteration 4, in the browsers: a marked foe out of sight showed nothing; on a phone the boss's tip lay over the group's frame and "Only the boss left" cut the boss's name short. Mended and looked at again.
- Read in review: a mark kept champions fighting for a group that stood idle, and sent them off alone to a far foe. They go for it only near a hunter and while the group stirs; a test holds it.

## Release

- 2026-12-27: asked for by the owner ("Merge publish and deploy once the checks pass"). PR #989; all its checks passed on `2998abb8`. Squash-merged as `7e3e803b` at about 08:15 UTC.
- #988 (only what shows is drawn) had been merged just before. On the two together the finder's own tests (87 of 87) and the browser smoke of the core loop passed before the deploy.
- Site and World 1 verification: both runs passed on `7e3e803b` by 08:28 UTC.
- World 1: started by hand on Render at 08:33 UTC (`dep-dcocqtuc6qcc73fq3sc0`), live at 08:36 UTC, build `b356a93e`. That is `7e3e803b` and the release note of #988 (#990), which was merged between the last look at main and the deploy; it changes no code. Nobody was playing.
- `/healthz` shows the new build, World 1's start is in the log without an error, and the game's code on the site holds "Mark for the group".
- No migration and no Supabase function belongs to this change.
