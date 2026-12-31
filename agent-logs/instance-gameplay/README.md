# Monster Gate · 31-instance equipment and combat audit

**World 1 balance version 157 · 837 spawn positions · 33 relic sources · 1,219 items · 114 armor sets**

Prepared four-player parties won all 310 boss trials and defeated every individual spawn in separate fights. Using only non-instance equipment led to 279 wins. Castle Sangrave, the Hellmaw, the Antlered Barrow and the Loomdeep still favor a party that has earned earlier gear. The toughest nearby groups of up to three guards were defeated in 310 of 310 trials in each of two target orders.

This pass compares the [original 29-instance fixes](original-29.md) plus the two new instances from #1051 against the same rules with the item changes below. Both runs use the updated test loadouts. The earlier report records the original difficulty, payout and matchmaking defects.

## Equipment changes

- **12 first-clear locks removed.** The Rimewake’s Ice-Breaker now takes Smithing and Strength 20, two Banded Tusks, six Rimebound Iron and three iron bars. The Dry Cistern’s Sluice Key takes Smithing and Strength 30, three Mortared Shells, six Copper Viper Scales and three steel bars. Each recipe passed a real inventory spend and equip check. Their ten class relics retain their power and drop rates, with authored skill gates capped at 20 or 30. Later dashboard level edits still preserve a hunter’s existing equipment.
- **Armor now matters beyond 13 defense.** All 114 complete core sets had reached 50% reduction. A point above 13 now adds 0.08 percentage points against monsters, up to 58%. Current examples include Jarl armor at 50.24%, Noctyr at 52.24%, Darksycle at 55.44% and Volcanum at 56.32%. Smaller hits can round to the same integer. This applies to overworld monsters too. The combined protection limit remains 72% and arena armor stays capped at 50%.
- **38 relic weapons** save one stamina per basic attack, following the longbow precedent. Base damage and attack times are unchanged. The catalog shows stamina cost and equipped armor readouts show fractional percentages.
- **Sources checked.** Required monster parts and found gear are present on local loot tables. The tests roll relics at actual boss positions and check stat and recipe gates at each recommendation. Other crafting goods still have to be gathered. The test checks availability, not how quickly a player can farm a set.

## Class results

Ten attempts per class per instance, 310 per column. The first column uses basic attacks without potions or talent ranks. The remaining columns include passive training and up to five large potions. The last pair allows earlier class weapons and accessories, including rare finds. That is an optimistic estimate of what collecting gear can do.

| Class | Basic after | Standard before | Standard after | Earlier drops before | Earlier drops after |
|---|---:|---:|---:|---:|---:|
| Warrior | 79 | 310 | 310 | 310 | 310 |
| Ranger | 0 | 220 | 233 | 301 | 309 |
| Mage | 0 | 226 | 258 | 310 | 310 |
| Paladin | 29 | 310 | 310 | 310 | 310 |
| Rogue | 82 | 310 | 310 | 310 | 310 |

Rangers and Mages depend more on equipment in this basic-attack test. With prior loot, the Ranger lost once at Volcanum and the other classes won every supplied fight. The simulation omits kiting and active class abilities. Raising all ranged damage based on these results could make equipped builds too strong.

## Combat by instance

Party and solo wins are out of ten. Entry parties have no instance equipment. Prepared parties and standard solo builds can use earlier armor drops and crafted weapons. The two solo columns show Ranger / Mage wins. Time and HP lost are means for a prepared party fighting the final target. HP lost counts damage through healing.

| Instance | Hunter / boss | Entry | Prepared | Seconds | Party HP lost before → after | Standard solo | Earlier drops solo |
|---|---:|---:|---:|---:|---:|---:|---:|
| The Rimewake | 20 / 20 | 10 | 10 | 11.4 | 469.3 → 469.3 | 10 / 10 | 10 / 10 |
| The Dry Cistern | 30 / 30 | 10 | 10 | 10.2 | 498.5 → 491.9 | 10 / 10 | 10 / 10 |
| The Falenstine Sewers | 40 / 40 | 10 | 10 | 7.6 | 184.8 → 179.7 | 10 / 10 | 10 / 10 |
| The Budge Nest | 50 / 50 | 10 | 10 | 13.4 | 838.1 → 829.6 | 10 / 10 | 10 / 10 |
| Blacktide Cove | 70 / 70 | 10 | 10 | 8.9 | 526.7 → 522.7 | 10 / 10 | 10 / 10 |
| The Sunless Court | 90 / 90 | 10 | 10 | 16.1 | 1023.7 → 1012.6 | 10 / 10 | 10 / 10 |
| The Copperhold Deep Mine | 90 / 90 | 10 | 10 | 8.2 | 184 → 180 | 10 / 10 | 10 / 10 |
| The Durnhal Deeps | 90 / 90 | 10 | 10 | 8.2 | 184 → 180 | 10 / 10 | 10 / 10 |
| The Throne of Dawnspire | 99 / 100 | 10 | 10 | 8.5 | 709.3 → 679 | 10 / 10 | 10 / 10 |
| The Throne of Hellspire | 99 / 100 | 10 | 10 | 8.5 | 697.8 → 665.6 | 10 / 10 | 10 / 10 |
| The Primeval Basin | 99 / 120 | 10 | 10 | 20.4 | 1453.1 → 1368.4 | 10 / 10 | 10 / 10 |
| The Frozen Throne | 99 / 160 | 10 | 10 | 17.8 | 563.6 → 524.4 | 10 / 8 | 10 / 10 |
| The Drowned Grotto | 99 / 180 | 10 | 10 | 20.8 | 797.4 → 742.8 | 10 / 0 | 10 / 10 |
| The Blackrock Delve | 99 / 180 | 10 | 10 | 32.1 | 3171.6 → 2967.4 | 10 / 1 | 10 / 10 |
| The Titan's Fold | 99 / 200 | 10 | 10 | 32.9 | 3019 → 2761.2 | 10 / 10 | 10 / 10 |
| The Emberdeep | 99 / 220 | 10 | 10 | 33.2 | 3230.2 → 2920.5 | 10 / 10 | 10 / 10 |
| The Drowned Fen | 99 / 230 | 10 | 10 | 27.5 | 1953 → 1749.5 | 10 / 10 | 10 / 10 |
| The Ironhide Hollow | 99 / 240 | 10 | 10 | 29.7 | 2341.4 → 2102 | 0 / 10 | 10 / 10 |
| The Hellmaw | 99 / 245 | 1 | 10 | 37 | 4213.3 → 3769.8 | 10 / 10 | 10 / 10 |
| Darksycle Cave | 99 / 250 | 10 | 10 | 23.2 | 1079.7 → 954.4 | 1 / 0 | 10 / 10 |
| The Briarheart Hollow | 99 / 250 | 10 | 10 | 31.2 | 1904.8 → 1682.3 | 10 / 10 | 10 / 10 |
| The Last Sheaf | 99 / 250 | 10 | 10 | 32.2 | 2487.5 → 2210.4 | 10 / 10 | 10 / 10 |
| The Sunken Belfry | 99 / 260 | 10 | 10 | 32.6 | 2382.6 → 2115.2 | 10 / 10 | 10 / 10 |
| Castle Sangrave | 99 / 280 | 0 | 10 | 43.6 | 4654.5 → 4109.2 | 10 / 10 | 10 / 10 |
| Castle Hollowmere | 99 / 290 | 10 | 10 | 37.6 | 3075.1 → 2714 | 6 / 10 | 10 / 10 |
| Volcano Den | 99 / 300 | 10 | 10 | 30.2 | 1551.1 → 1363.3 | 0 / 0 | 9 / 10 |
| The Antlered Barrow | 99 / 300 | 2 | 10 | 41.3 | 3951.3 → 3465.8 | 1 / 9 | 10 / 10 |
| The Thunderhold Aerie | 99 / 300 | 10 | 10 | 40.2 | 3202.7 → 2805.6 | 2 / 10 | 10 / 10 |
| The Loomdeep | 99 / 300 | 6 | 10 | 40.8 | 3726.1 → 3291.6 | 3 / 10 | 10 / 10 |
| The Tomb of Riddles | 99 / 330 | 10 | 10 | 45 | 3958.1 → 3445.9 | 0 / 10 | 10 / 10 |
| The Starfall Orrery | 99 / 330 | 10 | 10 | 48.3 | 3924.6 → 3428.8 | 0 / 0 | 10 / 10 |

## Rewards by instance

XP includes the configured double rate, before party bonuses or splitting. The boss column covers one eligible final kill. Totals count one kill at every spawn, including the final target. The initial pass set bosses to twice ordinary pay and elite guards to 1.5 times. This pass keeps those payouts and each boss’s five mutually exclusive 1% class rolls unchanged.

| Instance | Posts | Boss XP / gold | All XP / gold | Items | Above recommended stats before → after |
|---|---:|---:|---:|---:|---:|
| The Rimewake | 15 | 576 / 200 | 3,106 / 1,081 | 20 | 6 → 0 |
| The Dry Cistern | 14 | 864 / 300 | 4,418 / 1,535 | 20 | 6 → 0 |
| The Falenstine Sewers | 17 | 1,152 / 400 | 6,208 / 2,160 | 5 | 0 → 0 |
| The Budge Nest | 14 | 1,440 / 500 | 4,820 / 1,670 | 5 | 0 → 0 |
| Blacktide Cove | 26 | 2,016 / 700 | 14,038 / 4,875 | 5 | 0 → 0 |
| The Sunless Court | 21 | 2,592 / 900 | 14,377 / 4,988 | 20 | 0 → 0 |
| The Copperhold Deep Mine | 12 | 2,592 / 900 | 10,304 / 3,580 | 5 | 0 → 0 |
| The Durnhal Deeps | 21 | 2,592 / 900 | 18,864 / 6,550 | 5 | 0 → 0 |
| The Throne of Dawnspire | 19 | 2,880 / 1,000 | 15,051 / 5,223 | 10 | 0 → 0 |
| The Throne of Hellspire | 19 | 2,880 / 1,000 | 14,702 / 5,108 | 10 | 0 → 0 |
| The Primeval Basin | 16 | 3,456 / 1,200 | 15,336 / 5,325 | 44 | 0 → 0 |
| The Frozen Throne | 15 | 4,608 / 1,600 | 15,892 / 5,520 | 6 | 0 → 0 |
| The Drowned Grotto | 8 | 5,184 / 1,800 | 15,166 / 5,265 | 43 | 0 → 0 |
| The Blackrock Delve | 24 | 5,184 / 1,800 | 30,700 / 10,663 | 20 | 0 → 0 |
| The Titan's Fold | 24 | 5,760 / 2,000 | 36,288 / 12,603 | 27 | 0 → 0 |
| The Emberdeep | 24 | 6,336 / 2,200 | 40,320 / 14,003 | 27 | 0 → 0 |
| The Drowned Fen | 17 | 6,624 / 2,300 | 31,968 / 11,100 | 42 | 0 → 0 |
| The Ironhide Hollow | 15 | 6,912 / 2,400 | 23,852 / 8,280 | 42 | 0 → 0 |
| The Hellmaw | 24 | 7,056 / 2,450 | 42,832 / 14,875 | 37 | 0 → 0 |
| Darksycle Cave | 6 | 7,200 / 2,500 | 13,540 / 4,700 | 41 | 0 → 0 |
| The Briarheart Hollow | 17 | 7,200 / 2,500 | 34,400 / 11,940 | 42 | 0 → 0 |
| The Last Sheaf | 16 | 7,200 / 2,500 | 32,910 / 11,425 | 42 | 0 → 0 |
| The Sunken Belfry | 16 | 7,488 / 2,600 | 34,068 / 11,825 | 42 | 0 → 0 |
| Castle Sangrave | 97 | 8,064 / 2,800 | 195,022 / 67,717 | 100 | 0 → 0 |
| Castle Hollowmere | 88 | 8,352 / 2,900 | 185,457 / 64,394 | 132 | 0 → 0 |
| Volcano Den | 16 | 8,640 / 3,000 | 31,980 / 11,100 | 43 | 0 → 0 |
| The Antlered Barrow | 16 | 8,640 / 3,000 | 39,300 / 13,650 | 42 | 0 → 0 |
| The Thunderhold Aerie | 18 | 8,640 / 3,000 | 43,660 / 15,155 | 42 | 0 → 0 |
| The Loomdeep | 84 | 8,640 / 3,000 | 182,204 / 63,277 | 157 | 0 → 0 |
| The Tomb of Riddles | 24 | 9,504 / 3,300 | 58,378 / 20,270 | 37 | 0 → 0 |
| The Starfall Orrery | 94 | 9,504 / 3,300 | 224,124 / 77,812 | 106 | 0 → 0 |

## Reproduction and limits

Run `node scripts/audit-instance-gameplay.mjs` on Node 22 or later. JSON output includes weapon and accessory IDs, wins, isolated combat duration, rewards and loot. The comparison used the same script on both revisions. Run `node --test server/tests/instance-items.test.js server/tests/instance-gameplay.test.js` for equipment, source and payout assertions.

- Use the Finder level, capped at 99, for combat skills, Spirit, Smithing and Fletching. Validate equipment with the server gates and a normalized Progress save. Check an actual arrow draw and assume enough ammunition. Choose metal armor by defense and health. Exclude items from the current tier and above.
- The prepared party includes a Warrior tank, Paladin healer, Ranger and Mage. It uses role bonuses, healer group recovery, basic attacks, stamina recovery and rolls against telegraphed attacks. Solo fights use five classes. Party fights omit potions and purchased talents.
- Each scenario starts fresh and times out after five minutes. The runner models player attacks and feeds them through the in-memory World 1 strike path, monster AI, incoming damage and kill resolution. This does not cover continuous dungeon runs, travel, latency, real player behavior, skill rotations or production accounts. A perfect simulated party score is evidence of clearability only.
