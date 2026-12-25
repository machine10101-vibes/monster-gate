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
- No console errors.
- `npm run build`: passed. `npm test`: running when this was committed; the result is under Release status.

## Failures and retries

- 2026-12-25, match check, iteration 1. Approach: one click, read the hunter's state after 150 ms. Result: `idle`, nobody under the cursor. Cause: the camera was still moving to its place. Retry: sampled the state every 15 ms, but the page was too busy to sample. Then counted evades and measured the distance rolled. Outcome: passed.

## Release status

- Approved by the owner ("Merge publish and deploy the right-click fix too"). Released together with the coliseum visuals in #915.
