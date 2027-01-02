# Two gates on Casindora for hunters of 60 and 70: the Midnight Carnival and the Unwritten Tale

Task: "make two more instances for the continent of cassendora one level 60 and one level 70 make these extremely unique and exciting
make sure they include all the same features of all the instances."

## What was decided
- **The Midnight Carnival (60)**: gate "The Torn Tent", in the meadow south of Highmead Crossing. A fair that was given one more night sixty
  years ago and has been on it ever since. Ten halls and the Ringmaster's wagon. The Great Bolo, Dapplegrin the Runaway, Madame Ninepence,
  Tick and Tumble, and Mister Midnight the Ringmaster. Guards: Midnight Clown, Blindfold Knife-Thrower, Dancing Bear.
- **The Unwritten Tale (70)**: gate "The Open Book", in the wood south of Sylvaranth. A book whose writer went in to finish it, a chapter to
  a hall, each drawn in another hand. Nine pages and the inkwell. Sir Crease, the Blot, Vellora, Thousandfold and the Unfinished Author.
  Guards: Marginal Hare, Blotted Scribe, Jousting Snail.
- Five bosses, four warded halls and three kinds of guard each: between the two gates for young hunters (three bosses) and the two
  largest (ten). The owner named no places or themes; these are ours.
- The dens lie at (60, 1000) and (400, 1000), in the empty sea south of Noreldin.
- Both ride on the grand instances' shared systems: bosses with a great attack each, wards, private party copies, the finder and its
  tips, teleport landings, trophies, quests, catalog pages, on-hit effects, drops and forged gear.

## What was made
- Data: `midCasBosses.js`, `midCasDens.js`, `midCasGear.js`, `midCasQuests.js`, `midCasBestiary.js`; rows in instances, finder tips, quest places,
  trophies, procs, specials and wards.
- World: `carnival.js`, `carnivalLand.js`, `carnivalProps.js`, `storybook.js`, `storybookLand.js`, `storybookProps.js`; both gates' grounds in `midGates.js`. New
  liquids for dens: ink and a midnight sky.
- Sixteen creatures, 14 finished weapons and 2 forged, 6 suits (4 found, 2 forged), 2 shields, 10 trinkets, 6 parts, 2 drinks, 10 class trophies.
- Six quests: One Night Only and To Be Continued, three each.

## Failures
Times are UTC, 2027-01-02. Task: Casindora's mid gates.

| When | Iteration | What was tried | Error | Root cause | Retry and outcome |
|---|---|---|---|---|---|
| 01-02 | 1 | `quest-integrity` | a boss no quest asks for | Kill steps left out of the last quest | Added; passes |
| 01-02 | 1 | `grand-gear` | `bonus.hp` not a multiple of ten | Rule forgotten | Rounded; passes |
| 01-02 | 1 | The Ink River's plan | the east door could not be reached | The river ran across it | Narrowed and moved; every hall reached |
| 01-02 | 1 | Painted stars in both floors | blobs, not stars | The distance to a star was worked out wrongly | A distance function of its own, `star()` |
| 01-02 | 1 | Hall of Mirrors, arcade | holes in the floor under the blocks | `lowLand.js` took the blocks a den stands up for wall | Blocks count as floor there now |
| 06:38 | 1 | `mid-dens` | `dancingbear is tiered as a guard`, `joustsnail` the same | Levels 42 and 49 are over 0.6 of their den's, which counts as a named boss once the guild master sets levels | 35 and 41; passes |
| 06:38 | 1 | `mid-dens` | `ringmasterstaff can be worn at 60` | Asked for Spirit 61 | 60, and 70 for the other; passes |
| 06:35 | 1 | Picture of the Torn Tent | a gate on open sea | The land was not built yet, as on 2027-01-01 | Waited 25 s; good |
| 06:49 | 1 | `saved-place` | `carnival lies inside it`; a hunter saved in either den came back elsewhere | The dens stood at z 1810-2122, and World 1 lets nobody past 1700. A real fault: nobody could have walked in them | Moved to z 1000, south of Noreldin; passes |
| 06:49 | 1 | `instance-items` | `carnival/gallopspear craft` | A suit's later pieces ask for up to 8 smithing levels more than the boss's | The suits start 8 below the den's level; passes |
| 06:54 | 1 | `scripts/gen-roam-spots.mjs`, on a frozen copy | not done after ten minutes | The admin page plays the whole game in a frame behind its door, and started it again and again | That frame kept from loading |
| 07:00 | 1 | Two blades with writing | the letters stood mirrored on one face | One drawing for both faces | Turned on the far face; both read right |
| 07:05 | 1 | My play-through | Naeris never appeared in Sylvaranth | My check took a land tile for 128 m; it is 144, so it stood a street short of the town | The right size; passes. No fault in the game |
| 07:16 | 1 | Adding cards to the environment list | the live list had 54 cards my copy lacked, and its page asks for new cards at the end only | Another session had added Gidra since | Built on the live list, new cards at the end |
| 01-02 | 1 | Crane suit's collar | no mesh | A `NaN` in its curve | Mended; passes |
| 01-02 | 1 | Blot's scythe | point dragged in the floor; the dagger's butt 0.30 m from the hand | Held like a sword | Grips of their own; pass |
| 01-02 | 1 | The Folded Shield | four loose voxels | Gilding wider than the board | Trimmed; passes |
| 01-02 | 1 | `relicstorybookdagger` | treated as a magic book | Its id has "book" in it | Named apart; passes |
| 01-02 | 1 | `specials/unfinished.js` | `Cannot access 'show' before initialization` | A file in `specials/` imported its boss's own file, which imports it back | The special holds an empty place that the boss fills |
| 01-02 | 1 | Bolo, Tick, the clown | toes in the floor; feet left behind in a somersault; a mallet in the floor | Strides and swings borrowed from other bodies | Their own; pass |
| 07:07 | 1 | `den-monsters` | `dancingbear stands -0.012 from the ground`, and behind it `malletclown` -0.011 | The soles reach past the limit of 0.01 | Trimmed; pass |
| 07:25 | 1 | Whole suite, `casindora-character` | `0 lengths of wheat at 1375, 664` | The Torn Tent stood on one of Highmead Crossing's wheat fields. A real fault: ploughed soil showed under the canvas | The field moved 47 m east, to level ground clear of roads and posts; passes |
| 07:22 | 1 | Looking at the bear | no eyes to be seen | They lay under the brow's fur | Brought forward, larger, with a catch-light |
| 01-02 | 1 | The Ringmaster's whip | two players' screens could show its tip 2 m apart | It swung on from wherever it had been | Worked out from the time alone; the same on every screen |
| 01-02 | 1 | `monster-steps`, the bear, Dapplegrin and the Penny Seer | feet slid, or went into the floor; cards flew past their reach | Steps and throws first drawn by eye | Worked out from the ground and the reach; pass |
| 07:27 | 1 | `den-monsters` again | `strongman stands -0.016 from the ground`, the Farrows -0.011 | The same; the test stops at its first failure, so each hid the next | All sixteen measured at once and trimmed; 18 of 18 pass |
| 07:29 | 1 | Whole suite, `monster-faces` | 16 faces missing | They wait for the last model to be finished | Made with `scripts/monster-faces.mjs`; pass |
| 07:31 | 1 | Looking at the faces | the snail and Thousandfold tiny in theirs | Long noses, taken from the front | Taken from the side, near to |
| 07:37 | 1 | Whole suite, `glow-nan-guard` | `wrap the base in max(..., 0.0)`: three in `carnivalProps.js` and `storybookLand.js` | A power of a number that may be negative draws broken pixels on some cards | Wrapped; passes, and both halls draw with no shader errors |

## Checklists
- 161 cards added and claimed ("doing"): 16 monsters, 26 armor, 18 weapons, 8 materials, 93 environment. Icons: nothing new on that list,
  which has no item icons drawn from models. To be marked done, and the Google Drive copies made again, once this is live.

## Checks
- Whole suite, in parts: game tests 5,926 pass and 4 failed (Highmead's field, two about faces not yet made, the shaders' `pow()`); all four were put right
  and their files pass (10, 1, 3 and 4). Server tests 750 of 750. Persistence 63 of 63. The tests nearest the last edits were run again after them:
  `den-monsters` 18, `grand-bosses` 150, `boss-specials` 42, `monster-steps` 417, `monster-blows` 186, `monster-same-view` 186, `mid-dens` 10.
- `npm run build`: passes. `node server/scripts/smoke.mjs`: two clients, move and chat in sync, healthy.
- In the game, for both gates: move, attack, evade, the quest giver found in the village and the quest taken, the visit to the gate counted, in, about, and out again; no
  errors on the page.
- Looked at: every hall of both with its monsters, both gates' grounds, all sixteen monsters' sheets, portraits and specials, the scribe's ink in flight, every piece of gear.
- Not seen: a whole fight to the death by a party in World 1. The tests cover its parts.

## Known, and left
- The Carousel-horse suit draws about 411,000 triangles, the most of any suit; Dapplegrin 104,000, the Blot 112,000 and Thousandfold 102,000, each
  one of a kind in its hall.
- The dark quilting shows at the back of the Foldplate's legs in a deep step.
- The foot of the Penny Seer's staff dips 4 mm into the ground as a hunter walks.
- The Jousting Snail's plume is pressed flat as it draws into its shell.

## Proposed (needs the owner's yes)
- Three tasks running, the same lists caught new dens late. A line in `AGENTS.md` naming the tests to run first when an instance or its gear is added:
  `admin-content`, `balance-rescale`, `casindora-settlements`, `grand-gear`, `quest-integrity`, `den-floors`, `monster-blows`, and in `server/tests`
  `honest-hits`, `saved-place` and `instance-items`.

## Release status
- The owner asked to merge and publish. PR #1065 merged to main on 2027-01-02 as `d2247433` after all six test jobs passed.
- The migration had been applied first, as `20270102085728` (the live function's text has the same md5 as the repo file's).
- Pages run 53277537021 passed. monstergate.online/play/ serves build `d224743`, and its scripts hold both gates and their bosses.
- World 1 production verification run 53277537054 passed. World 1 was deployed on Render (`dep-dcsc7mgm7kps73bq9720`); `/healthz` answers with build `d22474337129`.
- No edge function changed.
- Checklists: the 161 new cards (16 monsters, 26 armor, 18 weapons, 8 materials, 93 environment) are marked done. The icon list had nothing new.
- Google Drive: new copies of the monster, armor, weapon, material and environment lists, web page and PDF, 18 files. Each was downloaded again and matched its sha256 before the old copies went to the trash.
- Still not tried: a full party's boss fight in live World 1.
