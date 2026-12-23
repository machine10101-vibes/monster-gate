# 2026-12-23 — Meteor and Glacier grow with talent points

- Request: "Make Meteor and Glacier get stronger with talent points too".
- Cause: their damage, 24 and 11, stood in the casting code, past the rule that adds 5% a talent point to a skill's `power`.
- Change: both have a `power` in `src/data/skills.js` and strike with it. With no points spent they hit as before. Immolate still adds a flat 6 to Meteor.
- Meteor is now a Mage's hardest hit. On World 1's strictest reckoning (best gear, a frozen foe, an ally's mark) it goes from 469 to 1,661 at 63 points and Glacier from 173 to 721. World 1's Mage limit was refitted for it (`STRONGEST` in `server/damageCheck.js`).
- Tests: `tests/chain-lightning.test.js` casts both at 0 to 63 points; `server/tests/honest-hits.test.js` holds the new limit over every Mage hit and what it sets off.
- Running game, `foe-casts.mjs mage`, all 66 checks pass: with the weakest wand and the rest at its best World 1 took Meteor 357 and Glacier 150.
- `npm test` in two halves 1458 + 1277 = 2735 pass, 0 fail; `npm run test:persistence` 62 pass, 0 fail; build and server smoke ok.
- Found, not changed: Thunderclap (Mage), Earthquake and Bloodstorm (Warrior), Howl, Snipe and Plague Arrow (Ranger) also have their damage in the code and do not grow.
- Needs a World 1 deploy, for the limit. No database or edge function change. Not released.
- Not checked: phones, two real players.

## Failures and retries

- 2026-12-23, iteration 1. Exact error: "ninegates (spell, weapon 11) at 13 points, Strength 1: 420 (Hit is too strong.)". Root cause: what a stronger Meteor sets off passed the Mage limit. Outcome: limit refitted.
- 2026-12-23, iteration 2. Exact error: "game.hitstop is not a function". Root cause: the test's stand-in game had none. Outcome: added.
- 2026-12-23, running game, iteration 1. Exact errors: "stormcall: the other hunter sees the same cast 0 frames", "5 differ", "struck foes are stunned on the other screen 0". Root cause: most likely the machine was overloaded, as the full suite ran beside it. Outcome: 66 of 66 pass run alone.
