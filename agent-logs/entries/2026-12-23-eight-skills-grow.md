# 2026-12-23 — Eight skills grow with talent points

- Requests: "Make Meteor and Glacier get stronger with talent points too", then "Yes fix those six skills too then merge and publish".
- Cause: the damage of Meteor, Glacier and Thunderclap (Mage), Earthquake and Bloodstorm (Warrior), Howl, Snipe and Plague Arrow (Ranger) stood in the casting code, past the rule that adds 5% a talent point to a skill's `power`.
- Change: each strikes with a `power` from `src/data/skills.js`. With no points spent they hit as before. Fury raises Bloodstorm by the same share at every number of points. Immolate still adds a flat 6 to Meteor.
- World 1's limits refitted (`STRONGEST` in `server/damageCheck.js`): the Mage's skills, as Meteor is now the class's hardest hit (469 to 1,661 at 63 points on the strictest reckoning), and the start of the Warrior's, for Bloodstorm (723 at 19 points). The Ranger's had room already.
- Tests: `tests/chain-lightning.test.js` casts all eight at 0 to 63 points and holds that no skill deals damage that talent points cannot raise; three of its tests fail on the old code. `server/tests/honest-hits.test.js` holds the limits over every class's hits.
- Running game, `foe-casts.mjs`, all checks pass (mage 67, warrior 12, ranger 55). With the weakest weapon and the rest at its best World 1 took Meteor 357, Glacier 150, Thunderclap 176, Bloodstorm 932, Earthquake 723, Howl 102, Plague Arrow 159 and Snipe 437.
- `npm test` in two halves 1458 + 1279 = 2737 pass, 0 fail; `npm run test:persistence` 62 pass, 0 fail; build and server smoke ok.
- Left as it is: the poison of Plague Arrow and Poison Volley and the burn of Fireball and Meteor are fixed amounts a second.
- Needs a World 1 deploy, for the limits. No database or edge function change.
- Not checked: phones, two real players.

## Failures and retries

- 2026-12-23, Meteor and Glacier, iteration 1. Exact error: "ninegates (spell, weapon 11) at 13 points, Strength 1: 420 (Hit is too strong.)". Root cause: what a stronger Meteor sets off passed the Mage limit. Outcome: limit refitted.
- 2026-12-23, iteration 2. Exact error: "game.hitstop is not a function". Root cause: the test's stand-in game had none. Outcome: added.
- 2026-12-23, running game, iteration 1. Exact errors: "stormcall: the other hunter sees the same cast 0 frames", "5 differ", "struck foes are stunned on the other screen 0". Root cause: most likely the machine was overloaded, as the full suite ran beside it. Outcome: all pass run alone.
- 2026-12-23, six skills, iteration 1. Exact error: "bloodstorm (melee, weapon 10) at 19 points, Strength 1: 723 (Hit is too strong.)". Root cause: the Warrior limit began too low for it. Outcome: limit refitted.
- 2026-12-23, six skills, iteration 2. Exact errors: "Cannot read properties of undefined (reading 'set')", "p.moveBy is not a function". Root cause: the test's stand-in hunter lacked what Disengage and Blink use, and had no Fury for Warrior skills. Outcome: added.
