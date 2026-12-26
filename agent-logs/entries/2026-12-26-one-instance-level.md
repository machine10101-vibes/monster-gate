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
- `npm run build`: passes. `node server/scripts/smoke.mjs`: passes.
- Full suite on the final code (main with #946 and #947 merged): 517 files, 4,038 tests, 0 failures.
- `node agent-logs/instance-levels/dashboard.mjs` (real browser, the admin service answered locally; computer and phone): ALL OK. Pictures beside it.
- `node agent-logs/instance-levels/check.mjs` (two hunters on a local World 1, with #947 merged): ALL OK. The Frozen Throne at level 60 takes the king's axe from 88 to 43 damage and the relic from 30 to 19 health on both screens and on World 1, and both come back at 300. Movement, a kill and its XP ran in it. Not run again after #946 (PvP) was merged.
- Persistence tests not run: nothing saved for a hunter changes. Quests and village visits were not played by hand; their tests are in the suite.

## Failures
| Time (UTC) | Task | Iteration | Approach | Exact error | Root cause | Retry | Outcome |
|---|---|---|---|---|---|---|---|
| 2026-12-26 04:49 | gear follows the level | 1 | set text updated by a pattern for whole numbers | `hellprowler: Full set: +100 max stamina and +18.5% critical chance.` | one built-in set has a share with a decimal | match decimals; the test reads them too | passes |
| 2026-12-26 04:49 | gear follows the level | 1 | test expected more than 30 changed Volcano pieces | `29 pieces` | my count was a guess: pieces with 3 defense or less may round to the same number | count lowered to 25 | passes |
| 2026-12-26 04:51 | dashboard check | 1 | harness replaced the page's stage | `Cannot read properties of null (reading 'querySelector')`, then a 30 s timeout on the level band | harness fault: the page still asks for its stage; the band is a dropdown | stage kept hidden, dropdown used, three views run at once (20 s) | ALL OK |
| 2026-12-26 04:53 | full suite | 1 | `previewRow` returns one level's numbers | `Cannot read properties of undefined (reading 'xp')` in `tests/admin-current-content.test.js` | the test read the old `{ was, now }` shape | test asks for both levels | passes |
| 2026-12-26 04:58 | two-hunter check | 1 | swing every 0.7 s until the wolf is dead | `combat: Monster is not alive.` | harness fault: under load a second swing was sent before the first had landed | wait up to 4 s for each blow | ALL OK |
| 2026-12-26 05:00 | two-hunter check | 2 | capped at 115 s | no output | loading the game twice takes longer than that here | run in the background without the cap | ALL OK |
| 2026-12-26 05:02 | full suite, main (#947) merged | 2 | build, smoke and browser check ran beside it | `join-queue.test.js`: `The expression evaluated to a falsy value: assert.ok(srv.world.joinQueue.entry(BEA)?.disconnectedAt)` | timing: it reads the server the moment a socket closes; the queue is not touched here | alone, 3 times | passes each time |
| 2026-12-26 05:10 | full suite, main (#947) merged | 2 | Balance reads the instance's level first | `stat-overrides.test.js`: `The input did not match the regular expression /const levelOf = ...` | the test pins the text of the old rule | test pins the new rule | passes |
| 2026-12-26 05:18 | same test | 3 | new title for it | `test failed` (the file did not load) | an apostrophe ended the quoted title | reworded | passes |

Proposed improvement (needs approval, nothing changed): in AGENTS.md, ask for a grep of `tests/` for the names of functions being changed, not only for pinned lists of content. Two of these failures were tests that pin a function's text or shape.

## Release
Released 2026-12-26 at the owner's word ("Yes merge and publish and add release note").

- #950 squash-merged as `44b14ebe`. Its merge is exactly the code the full suite ran on. PR checks `test-and-build` and `verify` passed.
- Website: Pages run 51907030079 passed. `monstergate.online/version.json` answered build `6c14d5e` afterwards, which holds this change and #948 (Group Finder calls), merged in between by another session.
- World 1: production verification run 51907030040 passed for `44b14ebe`. Render deploy `dep-dcnlvdkipgvc73d06ovg` live at 06:35 UTC; `/healthz` answers build `6c14d5ee5158`. It ran `df88b692` before, so this deploy also brought #946, #947 and #948 to World 1.
- With #948 in: instance level, Group Finder, Balance and Content tests run again on `6c14d5ee`, 91 pass, 0 failures. The full suite was not run here on that commit.
- Supabase: nothing to deploy, no function or migration changed.
- Not checked: the live Instances page and live gear numbers from a signed-in account.
