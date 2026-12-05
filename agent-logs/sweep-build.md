# World 1 same view: the sweep (everything outside gathering and combat flourishes)

Builder notes, 2026-12-05. Branch: worktree of `claude/hunter-enchantment-system-dmd2ji` from `c58ca1a`.
Owner rule: every hunter must see exactly what every other hunter sees. Gathering, fishing, fires and level-up
effects (builder A) and combat flourishes, enchant auras and procs, rare procs, hit/block effects, buffs,
class-skill visuals and pets (builder B) are not in this sweep.

## The list

Question asked of each thing: would another player standing beside me see this exactly the same?

Status: **matched already** (was already shared before this sweep), **fixed** (changed here), **not fixed** (with why).

### The sky and the world's own clock

| What | Before | Status |
| --- | --- | --- |
| Hour of the day (sun, moon, night, fog colour, sky) | Each browser ran its own clock from 10:12 at page load (`sky.hour += rawDt / 50`), so two hunters side by side could be at noon and midnight | **fixed**: `src/world/worldClock.js`; the server sends `world_ms` in `welcome` and every `pong`; the hour is `worldHour()` |
| "Skip +3h" button in Settings | Let anyone move their own sun | **fixed**: removed |
| Cloud shadows drifting over the ground | Drift ran on each browser's play time | **fixed**: `cloudClock()` (world seconds, wrapped hourly so the shader numbers stay small; the wrap happens at the same moment for everyone) |
| Water ripples, gate and portal glows, torch halos, windmill sails | Ran on each browser's play time (windmill from its own accumulated angle) | **fixed**: `world.update(dt, sceneClock())`, windmill angle from that clock |
| Night lights (village torches brighten at night) | Followed the per-browser hour | **fixed** with the hour |
| Snow and ash weather amount | Same for everyone at the same place (zone-based) | **matched already** (the individual flakes are random particles on each screen: **not fixed**, not meaningful to share) |

### Monsters (World 1 must run every monster on screen)

| What | Before | Status |
| --- | --- | --- |
| Chickens (12 meadow nests by the gate and village, 8 in Mara's pen) | Every browser kept its own flock (`Spawner.fillChickens` ran online too), wandering and fleeing by its own dice; killing one only killed it on your screen, and its loot was rolled locally | **fixed**: World 1 runs every hen (`src/data/chickens.js`, `server/content.js`, `server/world.js tickChicken`: run from the nearest hunter within 3.6, peck, potter within 5 of the nest or inside the pen, never strike). The browser keeps no flock online. Kills pay from the server (a coin or two and the feather table, 3 XP) |
| A field monster whose World 1 twin is dead or out of sight | `Spawner.populate` puts slimes, boars, wraiths and a dragon at the fixed field spots at load; on World 1 those the server matched became the world's, but any it did not match (its twin was dead, or beyond the hunter's area) stayed a private monster only that hunter could see, fight and loot | **fixed**: `MmoClient.dropLocalOnlyMonsters()` drops every monster World 1 does not run once the first snapshot has arrived (a dying one finishes its fall; debug spawns are kept) |
| Darksycle cave dragon | The cave stocked its own dragon on entry even on World 1 (only the gate dens checked for the server) | **fixed**: `stockDen` stocks nothing on World 1 |
| Region and jungle/desert monsters | Already culled on World 1 (`LOCAL_ONLY_ONLINE`) | **matched already** (absent for everyone) |
| Server monsters: position, state, hit, death, respawn | Server-authoritative (`applyServerState`, the server brain, `monster_state`) | **matched already** |
| Corpses and their loot | Server corpses (`corpse`, `corpse_update`, `corpse_gone`) | **matched already**; local corpses can no longer appear on World 1 (no local monsters) |
| Rift waves and chest | Server-owned run | **matched already** |
| Volcanum's and the Yeti King's ceiling spikes | Rolled and dropped by each fighting hunter's own browser, aimed at that hunter only; another hunter in the chamber sees none of them | **not fixed**: the volleys hurt the hunter, so they need to be run by World 1 (one volley for the chamber, damage to whoever stands in a circle). Too large for this sweep; flagged |

### Village life

| What | Before | Status |
| --- | --- | --- |
| Roaming villagers (Gilantre citizens, Mara and Wend, the jungle villagers) | Walked to spots picked by each browser's dice; stopped when *this* hunter came within 5 | **fixed**: each leg is a fixed pick from the villager's seed and the world clock (`NPC.roamAt`), by a straight clear path or by way of home; the same spot on every screen. They no longer stop for one hunter (that would need the world to remember who stood there); they stand about half of each 12 s leg |
| Villagers turning to look at you | Every villager faced whoever's screen it was (so each hunter saw them face themselves) | **fixed**: they face the nearest hunter, local or not (`nearestHunter`), and only when standing |
| The smith's hammering arm, the guild clerk's wave | Paced by this hunter's distance | **fixed**: by the nearest hunter's distance |
| Cows in the Wend pen | Random grazing per browser | **fixed**: `graze()` on the world clock and a fixed seed |
| Butterflies | Random start per browser | **fixed**: `graze()` on the world clock and a fixed seed |
| `Fowl` class (ambient hens) | Never created (the list is empty) | n/a |
| Village chimney smoke, ambient particles | Random particles | **not fixed**: particle-level, not meaningful to share |
| Storage crate lid | Opens only on the screen of the hunter using it | **not fixed**: small; would need a relayed "crate open" event |

### Hunters

| What | Before | Status |
| --- | --- | --- |
| Body, hair, skin, beard, tunic, class kit, voxel detail (`hd: true`) | Every other hunter is a real `Player` built with the same `buildHumanoid({ hd: true, style: 'real', kit })` as the local one (c58ca1a) | **matched already** |
| Long hair | The remote look key left out `hairLen`, so a change between short and long hair would not rebuild the figure | **fixed**: `hairLen` in the key |
| Armour sets, capes, necklaces, shields, books, weapon, sheath | `gear_report` + `show` looks (c58ca1a) | **matched already** (rings and quivers are not drawn on any hunter, local included) |
| Torch carried | `act.tc` lights the figure's own torch light | **matched already** |
| Food, potions and tools in the hand | `act.hk` / `act.sip` | **matched already** |
| Jumping, falling, leaping, knock-back | `act.vy`, `act.lp`, pose stream | **matched already** |
| Wading | Worked out from the ground under the figure, as for the local hunter | **matched already** |
| Death fall and lying dead | `act.s === 'dead'` | **matched already** |
| Travel by waygate, teleport tome, ship (`travelTo`) | On other screens the hunter streaked across the map for a tenth of a second, then ran in place for a moment; the arrival flash the traveller saw was not shown | **fixed**: `SnapshotBuffer.sample` steps (no streak) when a hunter moves more than 16 between two poses; the figure arrives standing; the act carries a journey count (`wp`) and, for 0.8 s after arriving, a just-arrived mark (`wn`, so a hunter who arrives from out of sight still flashes on the screen they appear on); other screens play the same `Player.arriveFx()` |
| Entering/leaving a den, rift, colosseum; respawn at Oakhollow | Same streak | **fixed** (the step); none of these has an arrival flash on the hunter's own screen, so none is shown |
| Name plates and chat bubbles | Others' plates show name and their chat bubble; your own chat shows as a bubble over you | **matched already** (HUD, not the world) |
| Emotes, sitting, swimming, climbing, mounts | Do not exist in the game | n/a |
| Logout | The hunter leaves everyone's screen when the session ends | **matched already** |
| PvP colosseum | Only the match's fighters share the arena zone (`inAoi`); a fighter's death is the act's dead state | **matched already**; there are no spectators. A PvP hit sets the target's health with no hurt flush on either screen (same on both; hit effects are builder B's) |

### Things on the ground

| What | Before | Status |
| --- | --- | --- |
| Items dropped from the bag, hearts | Drawn and kept only by the dropping browser | **not fixed**: sharing them needs a server ground-item list (who may pick up, how long it stays, no duplication), which touches progress and economy; flagged as the next piece of work. Hearts only came from local monsters, which no longer exist on World 1 |
| Gathering nodes, trees | Server nodes (builder A's area) | **matched already** / builder A |

## What changed (files)

- `src/world/worldClock.js` (new): the world clock (`syncWorldClock`, `worldHour`, `cloudClock`, `sceneClock`, `worldSeconds`).
- `server/world.js`: `world_ms` in `welcome` and `pong`; `tickChicken`; passive monsters pay 3 XP and 1–2 gold.
- `server/content.js`: `STATS.chicken`, 20 hens in `createMonsters`, `pen` carried on the monster.
- `src/data/chickens.js` (new): the nests, Mara's pen, `penBounds`/`penSpots` (shared by `src/world/ring.js`).
- `src/net/mmo.js`: reads the world clock; `dropLocalOnlyMonsters`, `localOnlyMonster`, `entitiesSeen`.
- `src/entities/monsters.js`: nests from the data file; no local flock on World 1.
- `src/world/cave.js`: no den stock on World 1.
- `src/entities/ambient.js`: villagers, cows, butterflies on the world clock; `nearestHunter`, `graze`, `hash01`.
- `src/main.js`: the sky hour, clouds, scene clock and village life read the world clock; `travelTo` counts the journey.
- `src/world/world.js`: windmill angle from the clock.
- `src/ui/hud.js`: Skip +3h removed.
- `src/net/hunterAct.js` (additive): `WARP_JUMP`, act fields `wp` and `wn`, `onWarp` hook.
- `src/net/worldView.js` (small): the buffer steps across a jump.
- `src/entities/remote.js` (small): arrive standing after a jump, `onWarp` → `arriveFx`, `hairLen` in the look key.
- `src/entities/player.js` (additive): `arriveFx()`.
- `server/PROTOCOL.md`: `world_ms`.
- Tests: `tests/shared-world-view.test.js`, `server/tests/shared-world.test.js` (new); `tests/server-anim.test.js` (hens never attack); `server/tests/corpse-loot.test.js` (a hen's worth).

## Verification

Run on this worktree after the last source change.

- `npm test`: `# tests 1160`, `# pass 1160`, `# fail 0` (exit 0). New: `tests/shared-world-view.test.js` (9),
  `server/tests/shared-world.test.js` (4), one case in `server/tests/corpse-loot.test.js` (a hen pays 1–2 gold, 3 XP,
  leaves a body with feathers). The first full run had one failure in my own new hen test (dice-dependent; fixed and
  logged in `agent-logs/failures.md`, iteration 5).
- `npx vite build`: `✓ built in 1.19s` (only the existing INEFFECTIVE_DYNAMIC_IMPORT warning).
- `node server/scripts/smoke.mjs`: `smoke ok: two clients on :41759, move + chat in sync, /healthz ok`.
- `npm run test:persistence`: not run; no persistence code changed (hen rewards go through the existing grant path).

### Two real browsers (Playwright, local World 1, vite dev server, `?debug=1` guest entry)

Ann's browser clock was set 4 minutes fast, Bea's 1 minute slow, as real players' clocks are. Viewport 480x300 at
deviceScaleFactor 2 (larger viewports were killed by the sandbox's memory limit while builder A's probe ran; logged).

| Check | Ann | Bea |
| --- | --- | --- |
| Sky hour (browser clocks 5 min apart) | 8.243 | 8.255 (the two reads were taken ~0.6 s apart on a slow software renderer; 1 game hour = 50 s) |
| Sky hour, 30 s later | 8.899 | 8.882 |
| Hens by the gate (12, by server id) | chicken_0 … chicken_11, all server-run | the same 12 ids, same states, positions within 0.2 |
| Monsters World 1 does not run | none | none |
| Roaming villagers (Mara, Wend, Thrain, Elwynn, Gwyneth, Leafmask forager) | e.g. Mara (-59.14, 183.81) | Mara (-59.14, 183.81); walkers within about 1 unit (the reads were not at the same instant) |
| Wend cows, 3 s later | (-35.76, 262.99) (-24.2, 258.85) (-23.49, 263.38) (-21.85, 261.6) | (-35.76, 262.99) (-24.19, 258.84) (-23.49, 263.38) (-21.85, 261.6) |
| Mara's pen nests (world vs `chickenPosts()`) | same: true | |
| Ann goes to Glimmerfrost, then back to the town return (72, 73) | | while away: Ann not on Bea's screen; on return: one arrival flash at (72, 4.2, 73), Ann first seen at (72, 73), no in-between position (0 of the samples) |

Screenshots (`agent-logs/sweep-shots/`, Ann's and Bea's view of the same fixed camera, side by side):
`hens-ann.png` / `hens-bea.png` (the same hens in the same spots by Tobin's farm), `cows-ann.png` / `cows-bea.png`
(the Wend pen, same cows, same dusk sky), `travel-ann.png` / `travel-bea.png` (the moment Ann lands beside Bea; same
night sky, same lit windows), `arrived-ann.png` / `arrived-bea.png` (1.5 s later).

Things seen in the shots that are not world differences: the "That move was too far." banner in the cows shots is the
probe's own debug teleport being refused by World 1 (both clients); the open chat panel in the hens and cows shots;
in `arrived-bea.png` Ann's name plate is hidden because at 480 px wide it touches Bea's own health frame and the HUD
hides plates under its panels (`hud-occluded`; Bea's plate on Ann's screen sat 6 px further right and showed). The
well looks see-through on Ann's screen because the camera fades things between it and the local hunter.

**Not verified:** at normal frame rates on real hardware; a full day turn of the sky (only a minute of it); the
roaming villagers' walk across a whole leg side by side; the arrival flash after a den or rift (none exists on the
traveller's own screen either); the live World 1 server (not deployed).
