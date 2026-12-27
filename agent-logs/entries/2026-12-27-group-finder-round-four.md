# Group Finder, round four: every role has something to do

Task: "Continue to improve on the group finder system", asked for on 27 December 2026 after round three's release (`2026-12-27-group-finder-round-three.md`).

## Why

A role was a number in the background: a tank's blows weighed more, a healer's prayers mended more. Nobody could see whom the foes were after, a healer had to tap a face before every prayer, and a fallen hunter could only be waited for.

## What changed

- **A skill for each role**, whatever the class, beside the hunter's own five (key O, which can be changed in the settings; a round button on a phone). It glows when it would help.
  - Tank, *Challenge*: every foe that fights the group within 16 m turns on the tank and stays on them for 5 s. Again after 20 s.
  - Healer, *Circle of Light*: mends a quarter of everybody's health within 18 m, and gets the fallen up. Again after 35 s.
  - Damage, *Weak Spot*: the group's blows do 15% more to one foe for 8 s. Again after 30 s.
- **Helping up.** Whoever stands beside a fallen hunter or champion for 3 s gets them up where they lie, a hunter with 40% of their health. A sign shows where they are and how far along it is. Where no hunter is near, a champion goes to the fallen hunter. Those who fall wait 20 s in place of 10 while somebody of the group stands, and their card says who is on the way. "Return now" works as before.
- **Whom the foes are after.** The frame shows how many are on each of the group, and marks a hunted healer or damage dealer in red.
- **Prayers find who needs them.** With no hunter targeted, a healer's Lay on Hands goes to whoever of the group in reach is worst off, the healer included. A targeted hunter still comes first.
- World 1 does all of it and tells everybody near, in the group or not, so all see the same light and rings. How to use the skill is said on the way in and in the group's tab.

Champions use no role skills, and monsters are as they were.

New pages on the World 1 of before show none of this; pages of before on the new World 1 are never stood up by it and get up at the resting place, as they did (`finder_roles`, `finder_up`, `finder_stand`).

## Saves

Nothing is written that was not written before, and nothing that is there is read differently. No migration.

## Measured

One hunter who strikes at a leisurely pace and three champions, on World 1's own code. Before: the hunter falls and is up at the resting place after 11.6 s. After: 21.6 s to wait, or helped up by a champion. No role skill used in either.

| Instance, hunter's level | Before | After |
| --- | --- | --- |
| Budge Nest, 3 | 465 s, 13 falls | 314 s, 6 falls |
| Budge Nest, 4 | 389 s, 9 falls | 343 s, 8 falls |
| Budge Nest, 5 | 315 s, 5 falls | 290 s, 4 falls |
| Budge Nest, 6 | 293 s, 4 falls | 266 s, 3 falls |
| Budge Nest, 8 | 237 s, 1 fall | 225 s, 1 fall |
| Darksycle Cave, 78 | 69 s | 69 s |
| Sewers, 1 | 85 s | 85 s |

Every fall was mended by a champion. Twelve instances with the hunter ten levels too low were played through as well; all were finished.

## Checks

- New tests: `server/tests/finder-roles.test.js` (6) and three in `tests/group-finder.test.js`.
- Real browsers on a local World 1, a computer as tank and a simulated phone as healer, in the Budge Nest: the three skills from the key and from the button, with their countdowns; helping up by a hunter and by a champion; the fallen hunter's card; the counts in the frame. No button outside a group. No page errors.
- Old and new versions together in browsers, both ways: queue, ready check, a group of four, a fall and standing up at the resting place; no button, no page errors.
- `npm run test:persistence`: 62 of 62. `npm run build`, `node server/scripts/smoke.mjs` and the browser smoke of the core loop (attack, a fall and coming back, village, quest): passed.
- `npm test`: 4,741 of 4,741, on the finished code with #992 merged in. The build, the server smoke and the browser smoke were run again on it too and passed.
- Not checked: a signed-in group on the live site, a real phone, and the skills in the later instances' fights in a browser.

Pictures, in `agent-logs/group-finder/`: `four-help-up.jpg`, `four-challenge.jpg`, `four-phone-circle.jpg`, `four-phone-fallen.jpg` (its line now begins "Your group can help you up"), `four-phone-weak-spot.jpg`. The gold DEBUG plate belongs to the test page.

## Failures

All on 27 December 2026; task: this one. Times are UTC and about when.

- Before 09:00, iteration 1, `tests/keybinds.test.js`. Approach: O as the role key. "only changes from the defaults are saved" failed. Root cause: the test used O as its example of a free key. Retry with F8 in the test: 7 of 7.
- Before 09:00, iteration 1, browser. Approach: wait for the fallen hunter's card. It did not appear. Root cause: in the slow test browser the hunter had been helped up before the fall had played out. Retry with the helpers kept away: it appeared.
- 09:10, iteration 2, read in review: World 1 took a fallen hunter's answer for only 5 s. A phone that had been asleep would have stood on its own screen and lain on World 1. The offer now holds until they are up; the test answers 20 s late.
- After 09:15, iteration 3, browser smoke: `Failed to fetch dynamically imported module: .../src/systems/saveio.js`. Root cause: it was run against the built page and needs the development server. Retry: passed.
- After 09:15, iteration 3, phone: the count lay behind the portrait, and the tab said the skill's name twice. Mended and looked at again.

## Release

Merged in #996 as `2a7dd13c` on 27 December 2026 with all its checks passed, together with the private instances, round four and the Group
Finder that opens at once. "Build and publish GitHub Pages" and "World 1 production verification" passed on main, and the
site serves that build. World 1 was deployed on Render at 21:53 UTC and answered with build `2a7dd13c6693` by 21:55 UTC.
Not looked at on the live site with a signed-in hunter.
