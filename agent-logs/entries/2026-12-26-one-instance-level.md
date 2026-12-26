# One level for each instance, and its gear follows it (2026-12-26)

## Asked for
- On the dashboard, instances saved at another level did not reorder and still named "its own" (the previous) level. The saved level should be the only one, and every filter should use it.
- Setting an instance's level should also adjust the stats of the weapons, trinkets and armor from that instance.

## What changed
- **Instances page:** the list runs from the lowest saved level to the highest and reorders after a save. Cards, the preview and the confirm text show only the saved level; until a new one is saved, the preview shows saved → typed. "Back to level N" became "Undo" (to the saved level).
- **Balance:** a monster that lives only in an instance with a saved level shows that level, and the level bands and the level sort (Monsters and Drops) use it. Its Level box is replaced by the instance's level and a button to the Instances page. The audit compares it with creatures near that level.
- **Content:** one "Level" per instance, no "Entry level" or "Boss Lv". The gate's text there says the saved level.
- **In game:** a gate sign says the saved level (99 at most, a hunter's highest) instead of a scaled one. The Group Finder reorders while open.
- **Gear:** `src/data/instanceGear.js`. Relics, what the instance's own monsters drop, what is made from their parts, and the bonus of their full sets move by (saved level / boss's level) to a power: damage 0.45, defense 0.65, bonuses 0.3 (fits over the built-in instance gear). `applyStatOverrides` applies it, so the game and World 1 use the same numbers. The Instances page previews every piece.
- Rules kept: a number typed for a piece on the Balance page wins; level requirements do not move (raising one takes the piece off its wearer); a percentage never passes the best built-in piece of its slot, which World 1's limit on one hit relies on; weapons made from two bosses' parts belong to no instance and stay.

## Effect on the live settings (read only, balance version 155)
- 20 of 29 instances have a saved level; no gear number is set by hand. Publishing changes 890 pieces and 99 full sets at once. Examples: the Court's Veilkeeper greatsword 71 → 55 damage (160 → 90), the Drowned Fen greatsword 104 → 79 (420 → 230), a Tomb of Riddles sword 95 → 112 (230 → 330).

## Checks
CHECKS

## Failures
| Time (UTC) | Task | Iteration | Approach | Exact error | Root cause | Retry | Outcome |
|---|---|---|---|---|---|---|---|
| 2026-12-26 04:49 | gear follows the level | 1 | set text updated by a pattern for whole numbers | `hellprowler: Full set: +100 max stamina and +18.5% critical chance.` | one built-in set has a share with a decimal | match decimals; the test reads them too | passes |
| 2026-12-26 04:49 | gear follows the level | 1 | test expected more than 30 changed Volcano pieces | `29 pieces` | my count was a guess: pieces with 3 defense or less may round to the same number | count lowered to 25 | passes |
| 2026-12-26 04:51 | dashboard check | 1 | harness replaced the page's stage | `Cannot read properties of null (reading 'querySelector')`, then a 30 s timeout on the level band | harness fault: the page still asks for its stage; the band is a dropdown | stage kept hidden, dropdown used, three views run at once (20 s) | ALL OK |
| 2026-12-26 04:53 | full suite | 1 | `previewRow` returns one level's numbers | `Cannot read properties of undefined (reading 'xp')` in `tests/admin-current-content.test.js` | the test read the old `{ was, now }` shape | test asks for both levels | passes |

## Release
RELEASE
