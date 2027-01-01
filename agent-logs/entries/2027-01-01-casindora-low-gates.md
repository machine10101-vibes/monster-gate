# Two gates for younger hunters on Casindora: the Undercap (25) and the Squibworks (35)

Task: "build two entire new low level monster Gates both on the cassendora continent."

## What was decided
- Levels 25 and 35: they fall between and after Noreldin's 20 and 30, so a young hunter has a gate every five levels across both
  continents. The owner named no levels or places; these are ours.
- Built to the plan of the Rimewake and the Dry Cistern: three bosses each (two before the master), two warded halls, two kinds of
  guard at about half their boss's level, an evening's run for a small party.
- **The Undercap**: gate "The Hollow Stump", in the wood east of Thalindel (1900.8, 197.6). Puffgut the Bellows Toad, Amanita the
  Veiled Bride, Grandfather Bolete the Reeve of Mossbury. Guards: Capling, Glowgill. The den lies at (2640, 820).
- **The Squibworks**: gate "The Powder Door", south of Copperhold's road (2851.2, 189.4). Kegtusk the Powder Boar, Madam Squib the
  Rocketeer, Bangbottle. Guards: Squib Sapper, Squib Gunner. The den lies at (2380, 820).
- Both ride on the grand instances' shared boss system, warded dens, private party copies, finder and teleport landings.

## What was made
- Data: `lowCasBosses.js`, `lowCasDens.js`, `lowCasGear.js`, `lowCasQuests.js`, `lowCasBestiary.js`, joined on to the `low*.js` tables; rows in
  instances, finder tips, quest places, trophies, procs and wards.
- World: `undercap.js`, `undercapLand.js`, `undercapProps.js`, `squibworks.js`, `squibworksLand.js`, `squibworksProps.js`, `glyphs.js` (a whole
  alphabet for painted boards) and both gates' ground in `gateLandmarks.js`.
- Four quests: Market Day and Short Fuses, two each.
- Six on-hit effects: `src/systems/lowCasProcs.js`.

## Checks
Run on this branch, at d3b8e02b3.
- `npm run build`: passes. `node server/scripts/smoke.mjs`: two clients, passes.
- Whole suite: first full run 6400 of 6404 (the four are below, all mended); after the mending 6404 of 6404, none skipped.
- Play-through in a browser on a frozen copy (HMR off): move, attack, evade, each quest given and moved on, and walking in, about and out at
  both gates. No page errors.
- Looked at in the game: both gates, every court of both dens with their crews, the boss attacks' marks. Creatures, suits and weapons
  were looked at beside an orc in the studio. Not looked at in the game: the six on-hit effects (a studio stub only), and the suits in motion.
- `npm run test:persistence`: 63 of 63.
- `supabase/migrations/20270101131059_world_reward_low_casindora.sql` adds the 38 new rewards. Applied live 2027-01-01 13:10 UTC on the owner's
  "Merge and publish": put on to the end of the live list only after its hash matched the last migration's, and the result's hash is this file's.

## Known and left
- Both suits have 385-395k triangles worn (the last two gates' 350-368k). Madam Squib has just over the 60k of the model rule.
- Bolete's shins dip up to 0.09 m into the floor (0.18 m in his plain attack). The Kegmaul's support grip has 2 mm to spare of its 60.

## Failures
Times are UTC, 2027-01-01. Task: Casindora's low gates.

| When | Iteration | What was tried | Error | Root cause | Retry and outcome |
|---|---|---|---|---|---|
| 01-01 | 1 | Painted boards | most letters missing | `houseKit`'s `FONT` has only the letters of its own signs | `glyphs.js`, the whole alphabet; good |
| 01-01 | 1-2 | Furnishing both dens | big pieces (marks wall, trough, benches) never appeared | `h.claim` refuses a spot too near a wall or another piece and says nothing | A scratch script lists every refusal; insets and places mended |
| 01-01 | 1 | Glow on the gantry desk and kettles | lit buttons and flames at the piece's middle | A joinery frame turns its solid parts only; glow parts need one of their own | Given their own |
| 01-01 | 1 | The two gate landmarks | lost behind the gate | The rune gate is 12 m wide and 10.5 m high | Stump 1.7 times, powder door 1.6 times the size; good |
| 11:33 | 1 | `scripts/gen-roam-spots.mjs`, on a frozen copy | `page.evaluate: Execution context was destroyed, most likely because of a navigation` | Vite found a new package part-way and reloaded the page | Own cache and a wait before the work |
| 11:37 | 1 | `casindora-settlements` | `undercap overlaps 1990,800,2290,1100` | The den at x 2110 lay over the last 20 m of Castle Falenstine's interior (1990-2130), whose place is in `falenstine.js`, not among the dens | Den moved to x 2640; passes |
| 01-01 | 1 | Two test batches with a limit of 100-110 s | no output at all | Four cores under several test runs at once | Run again without a limit; pass |
| 01-01 | 1 | The moot's roots | hooks standing free of the wall | Carved from the wall's face, not behind it | Start inside the wall; good |
| 01-01 | 1 | Kegtusk, Bangbottle, Puffgut, Bolete | feet slid 1.77 m/s; a knee 0.23 m into the floor; floated 0.17-0.5 m; belly in the floor and a heel that differed between screens | Strides and crouches borrowed from other bodies | Stride, crouch and leg reach of their own; pass |
| 01-01 | 1 | Bangbottle's mortars | crash | Two caches of pieces shared a key | Keyed by form as well |
| 01-01 | 1 | Squib Sapper | called effects that do not exist | Names guessed | Real ones used |
| 01-01 | 1 | `greatswords` | `70 is not 72` | Two new two-handers missing from its list | Added; passes |
| 01-01 | 1 | `weapon-rig` | `kegmaul step 3 support gap 0.077` | Haft too long for the off hand | Shortened; 0.058 of 0.060 |
| 01-01 | 1 | `staff-casts` | `boletestaff flamewave: the staff stays above the ground (-0.01)`; `bangbottlestaff` -0.0165 | Wide feet on a tilted staff | Narrower; pass |
| 01-01 | 1 | `armor-fit` | timed out at 115 s | Loaded machine | Alone it passes |
| 12:07 | 2 | Whole suite, `monster-blows` | `madamsquib.skyrockets: something shows as it lands` | Her strike walked `marks`, which a boss's `rain` does not get, and nothing says so | Asks the kit for the spots, as the other rains do; passes. A real fault: her rockets never burst |
| 12:07 | 2 | Whole suite, `honest-hits` | `budgespear (melee, weapon 15) at 2 points, Strength 1: 260 (Hit is too strong.)`, and a Rogue's the same | The Bangbottle suit was the first with melee damage for its whole set, which World 1's limits leave out: honest hits would have been refused | +3% critical chance instead; passes |
| 12:07 | 2 | Whole suite, `saved-place` | `with no instance in line, in Oakhollow` gave (2450, 900, cave) | The test's empty spot is inside the Squibworks now | Another empty spot, x 2280; passes |
| 12:20 | 1 | Picture of the Hollow Stump | a gate on open sea | At twice the size without a graphics card the game ran under a second of its time in 25 s, so the land was not built yet | Waited for the land; good |

## Checklists
- 104 cards added and claimed ("doing"): 10 monsters, 18 armor, 14 weapons, 6 materials, 56 environment. Icons: nothing new
  on that list, which has no item icons drawn from models. All marked done once live. Google Drive: nine saved pages and their PDFs (18 files)
  uploaded, downloaded again and compared by hash, the 14 older copies put in the trash. The armor list no longer fits one file of the size
  Drive takes, so `scripts/checklists/build.py` splits any list by its sections now: armor in 2, environment in 4, with better pictures.

## Proposed, not done
- A line in AGENTS.md naming the tests to run first when an instance or gear is added: `admin-content`, `balance-rescale`,
  `casindora-settlements`, `grand-gear`, `quest-integrity`, `den-floors`, and, after today, `monster-blows` and `honest-hits`. It needs the
  owner's yes.

## Release status
- PR #1058 merged 2027-01-01 13:31 UTC, merge commit d0a662c91. `verify` and `test-and-build` passed.
- "Build and publish GitHub Pages" (run 53145379759) and "World 1 production verification" (run 53145379748) passed.
- Rewards applied to the live database as `20270101131059`.
- World 1 deployed on Render at 3d27a1bec, which is this and #1059 (another session's den fix, its own verification passed first);
  `/healthz` shows build 3d27a1beca7e. Nobody was playing when it changed over.
- No Supabase edge function changed.
