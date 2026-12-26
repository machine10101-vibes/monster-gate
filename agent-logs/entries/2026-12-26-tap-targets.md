# A tap works on everything a hunter can target or use

- Request: "Make sure the tap to Target doesn't just work on fishing holes it should work on everything else targetable in the game as well".
- Same branch as `2026-12-26-fishing-spot-info.md`.
- Before, on a touch screen:
  - A tap targeted monsters, hunters and townsfolk, and nothing else (plus fishing holes, new on this branch).
  - Portals, storage crates, forges, anvils, the Colosseum board and slain bodies answered a mouse only.
  - Rocks, trees, sheep, the market and alchemy stalls, rift chests and campfires answered neither; only F or the hand button.
  - In the joystick's corner (lower left) no tap counted at all.
- Change (`src/systems/tapTargets.js` new; `gather.js`, `main.js`, `input.js`):
  - A tap on a portal, crate, forge, anvil, board, stall, chest, campfire or slain body opens it. Out of reach (within 16 m) it says to move closer.
  - A tap on a rock, tree or sheep within 14 m names it and says what it needs or that it is spent. F and the hand button then work that one when it is in reach, even with another nearer.
  - Creatures come first, and a living monster wins on a near miss. Then bodies, places, things to gather.
  - A short press in the joystick's corner is a tap. A cancelled press is not. A tap is timed by the screen's own clock, not by when a slow frame gets to it.
  - The late click Safari can send after a tap is dropped when that tap opened a window, so it cannot press a button in it.
  - Mouse: the stalls, chests and campfires now answer a left click too, outside a fight. A click on a rock or tree names it and still swings.
- Not included: the rift's way out (F only, nothing drawn there to tap), and the vale's standards (they have their own button).

## Checks
- `tests/tap-targets.test.js`, 10 tests. `tests/cooking-window.test.js`: one source pin moved to the restructured campfire line; `tests/fishing-spot-info.test.js` follows the renamed fields.
- Browser, real touch events on a local World 1: `agent-logs/tap-targets/check.mjs`, output `check.txt`, picture `rock.png`: all 14 checks passed. The joystick corner was skipped there (no view put a townsperson in it); the unit test covers it.
- Browser, fishing holes again after this change: `agent-logs/fishing-spot-info/check.txt`, all 14 passed.
- Not checked: a real phone or iPad, live World 1.

## Failures
- 2026-12-26, iteration 1, touch check. Exact error: "FAIL Waygate: in the world". Root cause: the Waygate is no longer placed in the world. Outcome: taken out of the check.
- 2026-12-26, iteration 2, touch check. Exact error: "FAIL rock: a tap from 7 m away names it", with nothing picked; it had passed one run earlier. Root cause: most likely the check aimed while the camera was still moving. Measured afterwards: the target drifted up to 28 px after the fixed wait. Tap timing was measured too and was not it. Retry reason: wait until the view is still. Outcome: passed in every run since.
- 2026-12-26, iteration 3, touch check cut off at 280 s, four times (exit 124). Root cause: the page draws in software. Retry reason: skip drawing except for the picture, and keep three monsters. Outcome: whole run in 174 s, all passed.

## Release: #960 (this and the fishing hole text)
- Owner said "Merge and publish".
- With main merged in (`71272e18`): `npm run build` ok, `npm test` 4232/4232, smoke ok, quest-check exit 0. The browser checks ran before that merge, which brought only the fifth ten monsters (#958).
- PR #960: `test-and-build`, `verify` and `verify-xp-persistence` passed. Squash-merged as `b44ad548`.
- On main: "Build and publish GitHub Pages" run 51972768079 and "World 1 production verification" run 51972768073 passed.
- gh-pages `88d94bfa`: the game entry `assets/index-D2UPwi5Z.js` has the fishing hole text and the tap code. World 1 `/healthz` 200.
- No changes under `server/`, `src/data` or `supabase/`: no World 1 Render deploy and no edge function redeploy needed.
- Not checked live: monstergate.online on a real phone or iPad.
