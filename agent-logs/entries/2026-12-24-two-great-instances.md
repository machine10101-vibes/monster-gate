# Castle Hollowmere and the Loomdeep: the two great instances of Casindora

Task (owner): "I want to make two new instances on the second continent these will be the largest instances yet a total of nine mini bosses and one main boss per instance each boss will need item drops weapon drops armor drops and trinket drops as a rule of thumb humanoid bosses will not drop parts to make armor with they will just drop an entire set of armor and weapons customize to resemble the boss / instance they dropped from. And as usual monster bosses and mini bosses will drop parts that can make a full set of armor or a full set of weapons these instances should be highly detailed intricate somewhat difficult to maneuver and defended by mobs all throughout. Each box should have five different attacks/skills and animations to match them and be able to damage multiple players at once. Create the lower and quest lines behind these instances as well as place the monster gay appropriately"

Read as: both on Casindora; "each box" is each boss, "lower" is lore, "monster gay" is Monster Gate.

## What was built

| | Castle Hollowmere | The Loomdeep |
|---|---|---|
| Gate | the end of the Drowned Road, south shore of Hollowmere | the Silent Well, Temple of the Vine |
| Level | 96 | 98 |
| Size | 300 by 442, 19 halls, 88 monsters, 8 wards | 330 by 430, 19 halls, 84 monsters, 8 wards |
| Lord | Duke Valdric Corvane, the Sunless Duke | Ysmera, the Loom-Mother |
| Mini bosses | Mortimer Vane, Grimmaul, Hask, Ser Corvin, Countess Isaura, Vorgrath, Doctor Thorne, Old Patchwork, Lady Evaine | Khezzik, Siccara, Brannoch, Quill Marrow, Vess-Kir, Lumivane, Omm, Skolath, Oletha |
| Guards | Court Thrall, Blood Acolyte, Gravehusk | Silkling, Hive Guard, Moth-Caller |
| Quest line | The Sunless Duke, five quests | The Loom-Mother, five quests |

- Every boss has five attacks (the lords seven, one only in a rage), each with its own stroke of the body and its own effect on the floor, marked before it lands. All of them strike every hunter in their area.
- Ten bosses are people. They leave finished pieces: a suit, five weapons (one for each class) and a trinket; the Duke three trinkets. Ten are monsters. They always leave their own parts, which a smith makes into a suit (two of Ysmera's) and five weapons, and their trinkets drop whole. Chances: 5% a piece of armour, 3% a weapon, 3% a trinket.
- In all: 100 weapons, 21 suits, 24 trinkets, 21 new materials (`src/data/greatGear.js`), 20 effects on hit (`src/systems/greatProcs.js`), 10 class trophies, 26 bestiary pages.
- Halls branch: in the castle both wings must fall before the chapel opens; in the hive the way of honey and the way of moths. There are bridges, pits, a maze and pools.
- Server side: bosses on the shared brain (`tickAreaBoss`), wards, drops, wear and equip checks, reward list. Ground marks, strikes and effects are drawn from World 1's own words and with shared dice, so every hunter sees the same.

### Fixed on the way

- Saved places. A hunter who left the game anywhere on the south-east of Casindora or in any of its instances was saved at z 900 at most, off the map (`WORLD_BOUNDS` in `server/persistence/schema.js` stopped short of the instances). This was already so for the older instances. The bounds now hold the whole map, and a hunter already saved in the wrong place comes back at the entrance of the instance they were in line with (`lostInstance` in `server/content.js`).

## Cost

Triangles of each monster: the twenty bosses 47k (Omm) to 136k (the Duke), the guards 23k to 42k. Beside those already live: Great Sphinx 159k, Pit Tyrant 165k, Cinder Thrall 56k, Orc Warrior 38k.

Whole views at high quality: Hollowmere 178 to 721 draw calls and 0.68 to 1.96 million triangles over four views; the Loomdeep 249 to 747 calls and 0.71 to 1.99 million over four.

## Checks

All on the branch with main at `86a74a50` (#888 to #891) merged in.

- Every test on the final source: 3,250 pass, 0 fail (83 runs, two at a time). `npm run build` passes, `node server/scripts/smoke.mjs` answers "smoke ok", `npm run test:persistence` 62 pass.
- Shaders of every instance compiled in a browser (`agent-logs/den-looks/shaders.mjs`): 13 instances, no failures (Hollowmere 14 shaders, the Loomdeep 12).
- New tests: `tests/great-instances.test.js` (12), `server/tests/great-instances.test.js` (21), `tests/great-bosses-screen.test.js` (24), `server/tests/saved-place.test.js` (3).
- Two hunters on a local World 1 (`agent-logs/great-instances/world1.mjs`), side by side against each of the twenty bosses and a caster: every monster 0 apart on the two screens, the same attacks shown on both, blows landed on both hunters by every boss (3 to 8 times each in 14 s), the same number of thrown bolts on both. In the Loomdeep's first hall six monsters were reported missing, twice. World 1 had told neither hunter of them: that host holds two halls 200 apart and the check stood between them, beyond the 96 a hunter sees. It now stands in one hall; no problems.
- Two hunters on a local World 1 in all the gear: 21 suits with their trinkets, 20 hit effects and all 100 weapons (fifty pairs, in three slices) are the same on both screens, no errors.
- Menus, looked at: character sheet, bag, storage crate, inspect window and the forge at an anvil. The forge lists the new recipes to a smith of the right level. Its small pictures are drawn one a frame, after those still waiting from the list before, so on software rendering they take 20 to 30 s to fill; counted, all of them do (Khezzik 9 of 9, the older Ankharet 21 of 21).
- Films of all 104 attacks as World 1 plays them (`agent-logs/monster-attacks/film.mjs`), looked at one by one.
- The suits and weapons in the character-select camp (`agent-logs/great-instances/camp.mjs`), the weapons held and struck with (`gear.mjs`).
- Older instances, because their shared code changed: halls and boss rooms of the Titanfold, Emberdeep, Hellmaw and Tomb look as before; the Blackrock Delve photographed on the old code and the new, the same. The Hellmaw's and the Tomb's suits in the camp, capes included.

## Failures and retries (all 2026-12-24, UTC)

- 07:47 to 08:06, greatswords, iteration 1. Attempt: photograph the twenty new greatswords in the hand. Error: blades 4.3 m long. Cause: `done({ size })` in the forge is the size of a fine voxel, not of a coarse one. Retry: 0.00702. Outcome: tips at 1.63 to 1.77 m, as the older greatswords.
- 07:47 to 08:06, loose pieces. Error: the Headsman's sword had no hilt (7,628 voxels gone), and bees, spines and pommels were missing from other weapons. Cause: `tidy` drops whatever touches nothing, and these parts did not touch the blade. Retry: a tang through the guard, parts fastened, and `tidy` now records the largest piece it drops. Outcome: 120 voxels at most.
- 08:06, `tests/weapon-rig.test.js`. Error: `gravewrightsword: support grip is in front of the chest`. Cause: another hunter's screen knows a weapon by its id alone, and the new greatswords were not on the two-handed list. Retry: `GREAT_GREATSWORDS`. Outcome: 3 pass.
- 08:06, same test. Error: `olethamaul step 3 support gap 0.060`. Cause: butts too long. Retry: shorter. Outcome: 0.057 at most.
- 08:06, `tests/daggers.test.js`. Error: new daggers with a reach and timing of their own. Cause: every dagger in the game keeps one rhythm. Retry: the even feel for all. Outcome: 9 pass.
- 08:06, honest hits. Error: World 1 refused honest blows with the new weapons. Cause: `server/damageCheck.js` allows no more than the strongest gear there was. Retry: limits raised to the new strongest. Outcome: passes for every class.
- 08:11, one of my own new tests went in with a limit on the length of the lore that was too strict. Corrected in the next commit.
- 08:20, two hunters on World 1, iteration 1. Error: `gravehusk_9 is drawn 5.5 from where World 1 has it`. Cause: the check looked while the guard was still walking back to its post. Retry: look again until it stands. Outcome: 0 apart.
- 08:24, merging main (#888 to #891). Five files conflicted (`server/world.js`, `vfx.js`, `areaBossAI.js`, `monsters.js`, `pirateAI.js`). Both sides were kept. My nine new strokes and ten many-legged bodies were moved to main's blow clock (`strokes.js`), so the weapon arrives with the damage.
- 08:26, `tests/monster-blows.test.js` (new on main), iteration 1. Error: `something shows as it lands` for six bosses, and `easeOut is not defined`. Causes: main no longer imported `easeOut` where the leap needs it; and a real fault of mine from the start: on World 1 none of the twenty bosses drew its marks or its strikes, because the function was exported as `grandBossState` and the game calls `serverState`. My server tests could not see it, and my pictures had been taken with the solo brain. Retry: right name. Outcome: 26 of 26, and `tests/great-bosses-screen.test.js` now checks every attack's marks and strike on a World 1 hunter's screen.
- 08:32 to 08:36, main's film tool (`agent-logs/monster-attacks/film.mjs`), all 104 attacks of the twenty bosses and six guards. No errors, but the pictures showed: beams burnt to white; Khezzik's sting left standing in the air as it struck; no ribbon behind the bare hands of Grimmaul, Vorgrath, Patchwork and the Gravehusks, because the hands are carved with the forearm and the ribbon was asked of the empty hand joint; powder smoke from the priests' and moth-callers' spells; a thrust's light starting where the head had been; the centipede's ribbon behind its feelers. All mended and filmed again. The new test also asks for a ribbon.
- 08:55 to 09:36, two hunters in every weapon, iteration 1. Error: no result; the run was cut off by my own limit of 900 s, with nothing printed. Cause: fifty pairs at about 20 s each on software rendering, reported only at the end. Retry: `PAIRS=` slices that print each pair. Outcome: see Checks.
- 09:55, the character sheet in the Duke's suit, iteration 1. Error: no figure and no ring icon in the picture. Cause: taken after 5 s, before the software renderer had drawn them. Retry: 20 s. Outcome: both there.

## Reflection

The missing marks went unseen for hours because each check looked at one half: the server, or the solo screen. Proposed improvement (needs approval): a new boss counts as checked only once a test drives its screen with World 1's messages.

## After main's PvP release (#892) was merged in

No conflicts. The coliseums stand at x 1720 and these halls from x 4200, so the new arena collision never meets them. On the merged source: 3,308 tests pass, 0 fail; build, smoke and persistence (62) pass; two hunters met the first hall and the lord of each instance again.

## Fitted in beside #894 (the Starfall Orrery and Castle Sangrave)

Another session had answered the same request with two instances of its own, and its reward list was live by 11:48 UTC. The owner chose to keep all four ("Yes, keep all four, then merge, publish and redeploy"). Theirs were left as they are; mine moved out of the way.

- Names. Both sides had used `GRAND_*`, `grand*` files and a boss called the headsman. Everything here is now `GREAT_*` / `great*`, Hask's things are `hask*`, and five names that both sides had thought of were changed here ("The Chopping Block", "The Signature", "The Gibbet", "The Axe Falls", "Patchwork Hide").
- Ground. Both had been put at x 4190 to 4900. Hollowmere is now at x 5000 and the Loomdeep at x 5400; the world's edge is x 5800 in `server/protocol.js` and `server/persistence/schema.js`.
- Two fields meant different things on each side and now have a name each: floors that fall away are `hollows` here (`pits` are theirs), and room light by kind of room is `kindMoods` here (`moods` by room id is theirs). Hollowmere's pools are `gore`, so they keep their own look beside Sangrave's `blood`.
- 60 files conflicted. Both sides were kept in each. The floor plan of every den was then compared cell by cell with that of the branch it came from: all twelve are the same.
- One reward list. Each migration states the whole list, so the later one wins: this one now holds theirs and mine, and a test checks that it takes nothing out of 20261224114856.

Failures while fitting in:

- `tests/grand-bosses.test.js`, iteration 1. Error: `its feet are 0.27 from the floor` for #894's Winder. Cause: moving the shared body helper into `src/entities/giantRig.js`, its finer meshing for #894's six guards was left behind. Retry: moved with it. Outcome: 70 pass.
- `tests/great-instances.test.js`, iteration 1. Error: `larger than orrery`. Cause: these were no longer larger than every other instance, only than every older one. The test says so now.
- GitHub's `test-and-build` on #897, iteration 1. Error: `The action 'Run tests' has timed out after 15 minutes`; no test had failed. Cause: 3,540 tests now, and `tests/staff-casts.test.js` alone, which swings every staff in the game, takes 221 s there. Retry: the limit is 25 minutes (it was raised to 15 in #884 in the same way).
- `strikeFx.js`: both sides had added a `moon`; one is kept.

## Not checked

- Frame rate on a real phone or graphics card: only software rendering is available here. Triangle counts are under Cost.
- A whole instance played from the gate to its lord by a party. The bosses, wards, drops and quests are each tested, and each fight was met by two hunters who were set down in the hall.
- How hard the fights are for real hunters at levels 96 to 98.

Last checks, on the code as merged with #895 and #896:

- The whole suite, about 3,560 tests: none failed. The build, the server smoke and `tests/quest-check.mjs` passed.
- Two hunters on a local World 1 (`world1.mjs`), run just before #895 was merged in: the guards and the lord of all four instances, with two more bosses each in the Orrery and Sangrave. The same monsters, moves and places on both screens, no problems.
- Two hunters in #894's gear (`HALLS=grand`), across the same merge: all 17 suits, the hit effects, and 24 pairs of weapons agree on both screens.

## Release status

- Approved by the owner on 2026-12-24 (all four instances kept). Merged to main as `cf9f727a` (#897) after `test-and-build` and `verify` passed.
- Database: `20261224130506_world_reward_great_instances_gear` is live, holds #894's list and this gear, and only the server may call it.
- Pages and the World 1 production verification both passed on `cf9f727a`; the published files hold all four instances.
- World 1 redeployed by hand on Render (`dep-dcmj12qvcj2c739lgus0`), with nobody online. Live at 14:50 UTC; `/healthz` ok, no errors in the start log.
- Not done: a signed-in hunt on the live game. The live address could not be opened from the session that released this.
