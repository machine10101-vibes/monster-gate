# The Group Finder opens at once

Task: "The group finder take a while to load after I click it find out why and fix it", asked for on 27 December 2026.

## Why it was slow

The tab shows the face of every instance's boss. To draw a face the game built that monster's whole model first, and it did all 29 before the window appeared, with the game standing still. Only the first opening after loading the game: afterwards the pictures were kept.

In the test browser, which is much slower than a real graphics card at drawing but not at building: 15.9 s for the first opening, 4 ms for the second. Taken apart: about 14.2 s to build the models (up to 1.1 s for one), 2.3 s to draw them.

## What changed

- The faces of everybody who lives in an instance, 122 of them, are ready-made pictures (`public/faces`, 677 KB together, 5 or 6 KB each, fetched only when shown). They are taken with the same camera and light as before.
- The same pictures serve wherever such a monster's face is shown: the instance guide, the ready check, the results, the target's frame and the plates over monsters. A monster without one is drawn as before, and so is one whose picture cannot be fetched.
- `node scripts/monster-faces.mjs` makes them, only those whose model changed. `tests/monster-faces.test.js` and `tests/monster-faces-2.test.js` build every model and say when a picture is out of date, so a new look for a monster cannot leave an old face behind. The two take about 34 s side by side.

## Measured, on a freshly loaded page

| | Before | After |
| --- | --- | --- |
| First opening | 15.9 s | 5 ms |
| All 29 faces there | with it | 0.4 s |
| First instance guide | not measured | 8 ms |

## Saves

Nothing is written or read differently. No migration.

## Checks

- Real browser on a local World 1: the times above, all 29 pictures shown, no page errors.
- `npm test`, with #994 merged in: 4,845 of 4,846; the one is told of below. After its fix, on the finished code: 4,846 of 4,846.
- `npm run build`, `node server/scripts/smoke.mjs` and the browser smoke of the core loop: passed.
- #994 remade ten monsters while this was under way: the script made those ten pictures anew and no other.
- Not checked: the time on the owner's own device.

## Failures

- 27 December 2026, about 20:15 UTC, this task, iteration 1, `npm test`: `not ok 7 - game code avoids Object.hasOwn and bare crypto.randomUUID, which older iPhones lack`. Approach: look a face up in the list with `Object.hasOwn`. Root cause: iPhones before iOS 15.4 do not have it, and every monster's portrait would have failed there. Retry with `hasOwnProperty`: passed.

## Release

Merged in #996 as `2a7dd13c` on 27 December 2026 with all its checks passed, together with the private instances, round four and the Group
Finder that opens at once. "Build and publish GitHub Pages" and "World 1 production verification" passed on main, and the
site serves that build. World 1 was deployed on Render at 21:53 UTC and answered with build `2a7dd13c6693` by 21:55 UTC.
Not looked at on the live site with a signed-in hunter.
