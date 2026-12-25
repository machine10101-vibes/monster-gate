# 2026-12-25: A right click on an opponent evades in a match

- Request: "Fix the right-click evade bug in PvP matches".

## The fault

A right click is the evade. Out in the world, a right click on a hunter opens their menu (trade, inspect, follow) and the click is used up. Matches in the Colosseum followed the same rule, so a right click that landed on the opponent opened a menu over the fight and there was no evade. Here since the coliseums came in (#892). Found while checking the coliseum visuals (#915).

## What changed

- `src/systems/coliseum.js`: `inBattle`, true from the gate to the result for as long as the hunter stands.
- `src/systems/targeting.js`: while `inBattle`, a right click opens no menu and does not change the target, so it goes on to be the evade. Both cameras come through here.
- Unchanged: the menu out in the world, for a fallen hunter who is watching, and once the result is in. A left click still picks whom to strike. Phones have no right click.

No save, inventory or rating is read or written. `server/` and `src/data` are untouched: World 1 needs no redeploy.

## Checks

- New test in `tests/coliseum-client.test.js`: failed on the old code, passes with the fix.
- A real 1v1 on a local World 1 with two browsers, right clicks with the mouse: three on the opponent and one on the ground, each gave one evade, the hunter rolled 0.8 to 2.0 m, no menu. One more on the opponent with the free camera: rolled, no menu.
- After leaving the match, a right click on the same hunter in Oakhollow opened the menu.
- In Glassfall Vale (#913), in a Skirmish drill on a local World 1, with the mouse: on an enemy (twice), on a teammate, on the ground, on an enemy with the free camera, and on an enemy after falling and rising again. Each gave one evade and a roll of 1.7 to 2.1 m, no menu, the same as the Space key beside the enemy. While fallen, a right click selects the teammate and does not evade.
- No console errors in either.
- On the code that was merged (with #913 in it): `npm run build` passed, `npm test` 3,609 passed and 0 failed, persistence 62 passed, server smoke and browser smoke passed. With #914 and #916 merged in as well: build and 53 related tests passed.

## Failures and retries

- 2026-12-25, match check, iteration 1. Approach: one click, read the hunter's state after 150 ms. Result: `idle`, nobody under the cursor. Cause: the camera was still moving to its place. Retry: sampled the state every 15 ms, but the page was too busy to sample. Then counted evades and measured the distance rolled. Outcome: passed.

- 2026-12-25, Glassfall Vale check, iteration 1. Result: evades asked for, but no roll beside three enemies, and two clicks on a teammate that hit nothing. Causes: the soldier was let fight and had the hunter staggered, seen in the picture; and the teammate was not on the screen yet. Retry: soldiers who stand still, a wait until the target is in view, and Space as a control. Outcome: passed.
- World 1's own champions and soldiers have no hunter menu (`src/social/ui.js`), so a click on one shows none whether or not the hunter is fighting. The menu itself was seen to open between two real hunters.

## Release status

- Approved by the owner ("Merge publish and deploy the right-click fix too", then "Merge publish and deploy once the Vale test passes").
- #915 squash merged to main as `cdac7370` on 2026-12-25 at 09:24 UTC, after `test-and-build` and `verify` passed on `0ec17e2` and the Vale check above passed.
- Published: the Pages run (51762564484) passed. `monstergate.online/version.json` answers `cdac737`, and the live game files under `/play/` carry the change.
- World 1 production verification (51762564464): passed, 09:24:46 to 09:41:35 UTC.
- World 1 not redeployed: nothing in `server/`, `src/data` or what the server reads from `src/` changed. `/healthz` answers build `c27b34ff61c1`, the Glassfall Vale release (#913), which is the newest that touches the server.
- No migration and no edge function changed.
- Not checked on the live game: a match, as that needs signed-in hunters.
