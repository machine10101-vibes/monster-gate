# 2026-12-23 — A melee skill counts as a blow of its own beside a swing

- Request: "Yes fix the swing rule then merge and publish".
- Cause: the game sent every melee hit with the number of the hunter's last swing, skills too. World 1 lets one number land once on each foe for 600 ms, so a skill close to a swing was refused ("Attack already resolved."), or took the place of the swing it was pressed during.
- Change: `Player.doAttackHit` marks the swing's own contact and `MmoClient.attackMonster` sends the number with that alone. World 1's code and its rule are unchanged: the same swing still counts once on each foe, and the per-hit and four-second limits hold as before.
- Tests: `server/tests/swing-and-skill.test.js` sends a swing and skills from the game's own code to World 1's combat code. The old code fails its first test's case live (below).
- Running game on a local World 1, a swing and then a skill, 8 times at 0, 250 and 900 ms, `LIVE=1 burst.mjs`: Warrior Cleave, Paladin Crusader Strike and Rogue Sinister Strike were refused 8 of 8 at 0 and at 250 ms before, 0 of 8 after.
- The maxed Warrior's fights again, against the toughest boss's armor: hits refused by the swing rule 474 of 1,979 before, 0 of 1,966 after; by the four-second cap 193 before, 486 after, as more hits now reach it. Damage landed went from 1,344–1,866 to 1,730–1,989 a second.
- `npm test` in two halves 1357 + 1363 = 2720 pass, 0 fail; `npm run test:persistence` 62 pass, 0 fail; build and server smoke ok.
- Site only: no World 1 deploy, database or edge function change. Hunters get it when they next load the game.
- Not checked: phones, two real players, lower-level hunters' real timing.

## Failures and retries

- 2026-12-23, live check, iteration 1. Exact error: "Monster is out of range." for 2 of the Warrior's first hits. Root cause: the check moves the hunter beside the foe a moment before the first swing, and World 1 has not heard of the move; the old code shows it as well. Outcome: a fault of the check, nothing changed.
