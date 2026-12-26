# 2026-12-26: PvP round eight, the fighting itself

- Request: "Continue to improve on the PVP combat".

## Why

A strike used to be settled the moment it was asked for. Nobody could see one coming, every weapon struck alike at one pace, and the shield key did nothing in a match. A fight was mostly who pressed first and who had more health.

## What changed for whoever fights

- A blow lands when the blade gets there, 0.12 to 0.29 seconds after the swing by weapon. An arrow or a spell lands after its flight. Until then it can be evaded, guarded against or stepped away from, and a swing stops when whoever swings it is stunned, falls or rolls.
- Melee weapons strike in threes. The third is a finisher: slower to come, worth 1.4 to 2.1 blows, and it does not miss of itself. Everybody sees it coming, and a closing ring over the attacker warns whoever it is for.
- The 14 kinds of weapon differ in weight, speed, reach and guard. Finishers: a sword gives back some guard, daggers and paired blades leave the target bleeding, a hammer slows, a greatsword sweeps, a greataxe sweeps and opens armour, a great hammer stuns, a spear drives back, a scythe sweeps and heals. Bows, crossbows, staves and wands have one beat and no finisher.
- The shield key (Shift, or the shield button on a phone) works in a match. A guard stops 45% to 60% of a blow from in front by weapon, and 15 points more with a shield. Each blow wears it down. Worn through, it breaks: 1.1 seconds of staggering and no guard for 4.5 seconds. Nothing on the ground or from the sky is guarded against.
- Raised within 0.25 seconds before a blow lands it is a perfect guard: nothing gets through, and an attacker close by staggers.
- A blow evaded or perfectly guarded leaves an opening: the next one within 2.5 seconds hits 40% harder.
- Champions use all of it: threes, finishers, guards, now and then a perfect one, and they roll out of finishers they see coming. How well depends on Easy, Even or Hard.
- On screen: a meter with the three strikes and the guard above the hotbar, a guard bar under every fighter's health, the closing ring, words and sparks for a guard, a perfect guard, a broken guard and an opening, and sounds for each. The results count guards. Whoever lost and never guarded is told of it.
- A new page on the Colosseum board, How to fight: six rules with the hunter's own keys, and what each kind of weapon does, the one in hand first.
- The same in Glassfall Vale.

World 1 decides all of it (`server/pvpStrikes.js`, `server/pvpGuard.js`; the numbers are in `src/data/arenaBlows.js`, which both sides read). It tells a page that it knows this (`pvp_craft` on joining, `craft` in the match). A page that meets a World 1 from before keeps the old pace, so the site and World 1 need not change over at the same moment.

## Balance

Measured with `server/scripts/arena-balance.mjs`: World 1's own champions fight each other on Hard, 40 pairings. Share of fights each class wins, before the round and after it:

| Level | Middle fight | Warrior | Paladin | Ranger | Rogue | Mage |
|---|---|---|---|---|---|---|
| 20 | 42 s, now 45 s | 60%, now 41% | 46%, now 54% | 54%, now 58% | 47%, now 50% | 43%, now 47% |
| 40 | 48 s, now 51 s | 54%, now 48% | 48%, now 45% | 51%, now 49% | 46%, now 53% | 51%, now 55% |
| 75 | 71 s, now 80 s | 65%, now 53% | 54%, now 59% | 54%, now 54% | 35%, now 33% | 42%, now 50% |

- 560 fights a level before; after, 560 at level 20, 480 at 40 and 240 at 75. A class's figure is good to about 4 to 5 points. Level 20 was measured before the last small lift of the dagger.
- The Rogue is still the weakest at level 75, as before the round. At the levels most hunters are, no class is far off.
- One champion with each kind of weapon in turn, on even footing: the nine melee kinds win 42% to 57%, the ranged ones 46% to 59% but for the longbow, 36%, which reaches farthest.
- To get there: seven skills hit harder (Shield Bash and Execute 1.5 to 1.65, Cleave 2 to 2.2, Sinister Strike 1.7 to 1.9, Ambush 2 to 2.2, Fan of Knives 1.9 to 2.1, Eviscerate 2 to 2.3) and a companion's bite is worth 0.2 of a blow instead of 0.26.

## Saves

Nothing in a hunter's save is new or changed. No migration. No Supabase function changed.

## Checks

- `npm test`, in four parts at once, on the final code together with `main` up to #943: 4,030 passed, 0 failed (986 + 1,112 + 876 + 1,056). `main` has only had log text since (#944, #945).
- `npm run build`, `node server/scripts/smoke.mjs`: passed on the final code. `npm run test:persistence`: 62 passed (nothing it covers was changed).
- The core game in a real browser: walking, evading, striking, falling and coming back, and Mira's quest in the village. Passed.
- New tests: `server/tests/pvp-combat.test.js` (12), `tests/arena-combat.test.js` (10), two in `server/tests/pvp-champions.test.js`, one in `server/tests/pvp-rejoin.test.js`. The older PvP tests wait for a blow to land (`server/tests/lib/strikes.js`). `tests/mechanics-pass-7.test.js` runs the archer's shot instead of reading the source for it.
- Real browsers on a local World 1, a desktop and a phone on its side (pictures in `agent-logs/pvp-combat/`):
  - swings, finishers and their warning reach both screens together and in the same order;
  - an arrow is seen to arrive within about 60 ms of its hit at 4, 7 and 11 metres;
  - with a real keyboard and mouse: Shift raises the guard and lowers it, the left button strikes in threes, Space rolls, the right button rolls while standing, while guarding and after a strike;
  - a guard wears down, breaks, and comes back; a perfect guard against a finisher, on both screens;
  - whole practice matches against Saskia and Brida, and a skirmish in the vale;
  - a watcher reads the guards as they stand and sees them break; a hunter who loses the line is back in 2.1 seconds with the guard as worn as it was;
  - the meter, the rings and the pointers keep clear of the names, the shrine notice and the companion's bar (the bar was put there by the check, no companion was out).
- No errors in the console in any of these.
- Not checked: real players against each other, a real phone, the sounds by ear.

## Failures and retries

- 2026-12-26 02:50 UTC, champions, iteration 1. Error: `Cannot read properties of null (reading 'reach')` in `server/pvpBrain.js`. Cause: the new field for the weapon had the name of the field for a champion's path. Retry: renamed; passed.
- 2026-12-26 02:56 UTC, World 1 tests, iteration 1. Error in `server/tests/pvp-field.test.js`: `'Dunstan is in the other camp'`, `'Isolde is in the other camp'`. Cause: a spear drove soldiers into the enemy's camp, where nobody may go. Retry: no blow, step or leap carries anybody in; passed four times out of four. In the same run two tests failed that pinned the moment of a blow (`pvp.test.js`, `pvp-gauntlet.test.js`): corrected.
- 2026-12-26 03:09 UTC, client tests, iteration 1. Error: `m.c.ready is not a function` (`tests/arena-cast.test.js`), and `server/tests/mechanics-pass-7.test.js` struck before the blow had landed. Cause: both pinned the old way. Retry: corrected; passed.
- 2026-12-26, found while writing the tests. A guard held down since before it broke came up again by itself and could count as perfect. Fixed: the page says that the key was down already. A push let a hunter cross a wall for 0.6 seconds, as a blink may. Fixed: a push has its own rule. The page looked for a refusal by the wrong name (`pvp_wait` for `pvp_cooldown`), so its count of three could run ahead. Fixed.
- 2026-12-26, pictures, looked at one by one: the ring covered the name on a phone, a ring stood under the shrine's notice, the meter showed over "Rotate your device", the tabs wrapped on a desktop, a pointer to an opponent lay over the meter. All fixed.
- 2026-12-26 03:36 UTC, arrows. Result: World 1's hit came 78 to 121 ms after the arrow was seen to arrive. Cause: one speed for every shot, counted from the middle of one hunter to the middle of the other. Retry: each weapon's own speed, from its tip to the body; within about 60 ms.
- 2026-12-26 03:46 UTC, the whole suite, iteration 1: 4,026 of 4,028 passed. Errors: `the arrow is drawn after the arena accepts the shot` and `Attack nearest uses bow range` in `tests/mechanics-pass-7.test.js`. Cause: both looked for the old words in the source. The rule they stand for holds. Retry: they run the code now; passed.
- 2026-12-26, balance, final measurement, iteration 1. Result: the Ranger won 73% at level 20. Cause: champions guarded most blows of a slow weapon, and most arrows, which halves their pace, though they were meant to guess at them now and then; and they swung or cast over their own decision to guard a finisher, so they guarded about one strike in twenty. Retries: 2, trims to bows (a staff then beat a bow in a Ranger's hands, so they were taken back); 3, the companion's bite; 4, champions keep to their guard and leave light blows and arrows alone. Result: see Balance.
- 2026-12-26 03:55 UTC, core game check, iteration 1: stopped by my own limit of 118 seconds while the game loaded. Retry with more time: passed.
- 2026-12-26 04:40 UTC, checks on PR #946, iteration 1. Error: `test-and-build` failed on one test of 4,030, `driven back, a hunter may take that one long step, and no longer one, and not through a wall`: "no obstacle thin enough to jump". The other two checks passed on the same commit. Cause: World 1 draws one of five coliseums for a match, and one of them has nothing thin enough for what the new test looked for; it failed 5 of 36 times here. The game's code was not at fault. Retry: the test names its coliseum and tries all five, and it was seen to fail when a push is let through walls; the fights of champions in the tests now draw their coliseum and shrines from the test's own dice.

## Release

- Not released. On branch `claude/nice-gates-cvllk8`, awaiting the owner's word.
- Needs the site published and World 1 redeployed. Either may come first: a page that meets the old World 1 fights as before, and an old page can fight on the new World 1, though without a guard, with the numbers a moment late, and with some strikes of a slow weapon refused for being too early. Reloading the page ends that.
