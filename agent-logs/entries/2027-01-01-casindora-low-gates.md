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

## Checklists

## Release status
- Not merged, not deployed, no live database change.
