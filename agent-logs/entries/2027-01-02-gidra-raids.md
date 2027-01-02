# Three raids on Gidra, level 350, for ten hunters and more

Task: "add three level 350 instances to the new continent gidara make these full detailed and awesome battles in combat as well as
adventure these three instances will be for 10 or more hunters at a time and have a total of eight bosses in each with defensive mobs all
throughout".

## What was decided
Gidra is a sleeping hydra; each raid is what one of its heads is dreaming, and the last boss is the dream it has of itself.
- **The Prism Vault**, gate "The Cracked Brow" (north-west): seven halls of coloured light round a comb of crystal. Glint the Split Hound, Old
  Geodeback, the Lensbearer, Ysolune Glasswing, the Hollow Echo, Veinmaw, the Thousand-Light and **Vaelith**.
- **The Jade Court**, gate "The Cloud Stair" (north): a palace above the clouds. Old Threshold, Brother Kettle, Lady Whitefeather, Abbot Greatbell,
  the Koi Empress, General Ninefold, Grandfather Peachstone and **Oruyen**.
- **The Bone Choir**, gate "The Open Throat" (east): a drowned church of bone and coral. Barnabas Toll, Lanternjaw, Sister Veil, the Bone Cantor,
  Knuckles the Reef Boxer, the Old Nautilarch, Long Marrow and **Karthoum**.
- Bosses are level 343 to 350, one behind another, with four kinds of guard to a raid and 43 to 56 guards posted. Each hall is warded until it is clear.
- The Group Finder puts ten together (two to hold the front, two to mend, six to fight). A party may be made a raid group of up to
  twenty. A raid's monsters are made for ten; each hunter over that adds 8.5% health. Fewer than ten are let off nothing.
- Hunters cap at 99, so the gear asks for 99 and is the strongest of its kind, by about a sixth. A boss's piece drops at 8%, a master's
  at 4%, trinkets at half that.

## What was made
- Data: `raids.js`, `gidraBosses.js`, `gidraDens.js`, `gidraGear.js`, `gidraBestiary.js`, `gidraQuests.js`; rows in instances, finder tips, quest places,
  trophies, procs, specials, wards and the reward list.
- World: `prismVault`, `jadeCourt`, `boneChoir` with their land and props; three landmarks with gates; a camp behind Hydra's Landing (`gidraCamp.js`)
  with Odalys Wren, Lanying Marsh and Hob Marlow, who give the nine quests.
- Creatures: 24 bosses and 12 guards, each with a body, movement and effects of its own, on one shared movement engine (`src/entities/gidra/`).
- 27 weapons, 6 suits, 3 shields, 18 trinkets, 3 drinks, 15 class trophies, 24 on-hit effects.

## Failures
Times are UTC, 2027-01-02. Task: Gidra raids.

| When | Iteration | What was tried | Error | Root cause | Retry and outcome |
|---|---|---|---|---|---|
| 01-02 | 1 | Raid test of `copy.inside` | `Cannot read properties of undefined (reading 'since')` | The test put in hunters who did not exist | Real ones; passes |
| 01-02 | 1 | Raid test server | hung, then `name_invalid` | A limited sign-in stub; digits in names | A stub of its own; names of letters |
| 01-02 | 1 | `gidra-bodies` | `f.TYPES.map is not a function` | TYPES is a Set | Spread; passes |
| 01-02 | 1 | `gidra-bodies` | the worm 1.18 m under the floor; the sentry's glaive in it | Poses first drawn by eye | Raised; pass |
| 01-02 | 1 | Studio pictures | `TypeError ... reading 'name' at new Monster` | Bodies not made yet | The studio can show one on its own |
| 01-02 | 1 | Pictures of the Prism Vault | drops of light drawn as lava | It borrowed the lava look | A liquid of its own, `prism` |
| 01-02 | 1 | Pictures of the Jade Court | colours of the mats the wrong way round; rails missing; a cloud sheet in stripes | A sign; a list where one model belongs; the wrong level of noise | Fixed; good |
| 01-02 | 1 | Pictures of the Bone Choir | brown discs on the walls; organ notes too small | Table coral grows flat; too many beats to a wall | Left off walls; fewer beats |
| 01-02 | 1 | Gate models | `TypeError: G.build is not a function` | The glow part is a `Joiner`, which has none | `pieces(B, G)`; builds |
| 01-02 | 1 | Gate pictures | `Terminated`, twice | One run for three gates while three test runs shared the machine | One gate to a run; passes |
| 10:20 | 1 | `quest-integrity` | `a spoken line is over 60 words`; `some quest hunts shardling` | One long speech; six guards no quest asked for | Split; six steps added; passes |
| 10:55 | 1 | `gidra-raids` | `prismvault is in the Group Finder: undefined !== 350` | My test read a field the finder's rows do not have | Reads the boss; passes |
| 10:35 | 1 | `gen-den-floors` | `Terminated` after 110 s | Three helpers' renders on the same machine | In the background, 38 instances; done |
| 10:43 | 1 | `honest-hits` | `orcblade (melee, weapon 11) at 2 points, Strength 1: 195 (Hit is too strong.)`, five classes | Six new trinkets and the sixth-tier class trophies gave more damage and criticals than any worn before, and World 1's limit on a hit is measured with the best | The pieces brought under the old best (health, mana and stamina instead); the limit left as it is; passes, and a test now holds them there |
| 10:43 | 1 | `monster-blows` | `liondog.attack debris (2).3.speed: NaN and NaN` | Its bite handed `scatter` its arguments in another order | Put right; no other body does it; passes |
| 10:47 | 1 | Reading the instance-level rule | With the guild master's levels on, as they are in the live game, every raid boss but the last came out at level 298 with a guard's health | `scaleToInstance` knows one boss to an instance | A raid keeps the ranks and numbers it was made with and moves with its level; a test holds it |
| 10:52 | 1 | Worked out how long each fight would last | A boss would have fallen to ten hunters in a few seconds, and its blows took 6 to 10% of a hunter | Health and blows were set beside instances for four | Bosses have about 27 times the health, the masters 32, guards 10 to 12; blows are twice as heavy; pay per kill goes with it. Rehearsed on World 1 by `agent-logs/gidra-raids/clear.mjs` |
| 10:54 | 2 | `clear.mjs prismvault` with nine stand-in hunters | 342 s for one boss | Stand-ins fight at a part of a hunter's strength | In a raid their blows count for more (`RAID_STAND_IN`) |
| 10:58 | 1 | Full tests: `blow-reach` | `pearlroll goes 1.3 m past what it strikes`, `riverbreath` 2.3 m, `chainsweep` 2.4 m | The finished bodies reach further than the numbers first written | The three strike as far as they are seen to; passes |
| 10:58 | 1 | Full tests: `daggers`, `monster-weapons` | Three daggers and three hammers not in the lists; daggers 2.05 m and not 2.0 | New gear | Lists and daggers brought into line; what is left waits for the models |
| 11:10 | 1 | `clear.mjs`, the masters | The hunter at the front was never hurt | The rehearsal had them at a height of 0, and the floor there is five metres up: World 1 rightly let the blows pass over | The rehearsal stands them on the floor; blows land |
| 11:14 | 1 | Full tests: `grand-bosses` | `armL.rotationx=NaN` from 3.7 s after a fall, on most of the 24 | A body that has gone to nothing (scale 0) was still posed, and a hand cannot be placed in it | `dies()` in `puppet.js` leaves it alone once it is gone; passes |
| 11:20 | 1 | The same | `howlprism strikes (0.21)`, `stingingtrain winds up (0.31)`, `thinthreads strikes (0.34)` of the 0.35 asked | Three moves with too little in them | The moves made stronger. The other bounds (60,000 triangles at least, five attacks, feet on the floor) now know a raid's leaner bodies, its masters' six attacks and those who float |
| 11:24 | 1 | Full tests: `glow-nan-guard` | `denCraft.js:741: pow(0.5 + 0.5 * cos(...` | An unguarded power in the gate's rainbow | Guarded; passes |
| 11:26 | 1 | Full tests: `health-scaling` | `bottledlight`: 90% and "at least 120" | The three raid flasks said one thing and healed another | 90% of health, as they say; passes |
| 11:28 | 1 | Full tests: `instance-progression` | `prismvault HP in boss HP 18389 !== 180` | It asks that all last bosses have one health | A raid's master is asked to grow with its level, and not to be as weak as the others; passes |
| 11:32 | 1 | Full tests: `group-finder` | `a hundred waiting hunters`: 340 ms of 100 | A raid was mustered from every hunter in turn even when nobody waiting heals | Asked first whether the roles are there at all, as for a party; passes |
