# World 1 combat-stat audit — 2026-12-04

- World 1 monster strikes used Defense XP but ignored equipped armor. Colosseum used a fixed weapon bonus and counted armor slots.
- Normal and special monster hits now use catalog armor and Defense as in solo, from the selected hunter's saved loadout. Two-handed weapons do not gain shield defense.
- Colosseum basic strikes use the weapon's actual damage scaled for the arena, melee Strength, Attack accuracy, and the target's actual armor and Defense. Existing range and cooldowns are unchanged.
- No change to save schemas, loot, terrain, or crafting. No live player records used.
- Verified production build, all 952 tests, and the two-client World 1 smoke check.
- Branch creation retry: the initial ref update returned HTTP 422 (reference does not exist). Use branch creation for a new ref.
- Publishing is pending exact-commit approval and CI.
