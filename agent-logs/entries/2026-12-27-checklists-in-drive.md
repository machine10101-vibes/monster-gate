# 2026-12-27: The visuals checklists in Google Drive, with their pictures

- Task: the owner wants the four checklists in the Monster Gate Drive as the original pages with their pictures, and kept up to date with every visual
  upgrade and new asset. The first copies, made earlier the same day, were lists of names without pictures; the owner turned them down.
- Drive now holds six pages, each as HTML and as PDF: Monster, Armor, Weapon and tool, and Environment and terrain in three parts. The HTML is the live page
  with its data, pictures and progress inside; search and the before and after window work, and saving says to use the live page. Drive shows HTML as
  code, so the PDFs are there to look at in Drive itself.
- `scripts/checklists/build.py` makes the HTML from a live page's files and progress; `pdf.mjs` tests each page and prints its PDF; `saved-page.html` is what
  stands in for the live database. The live pages' last step points here. Nothing the game or World 1 runs has changed.
- `AGENTS.md`: a rule that every visual upgrade and new asset updates its checklist and the Drive copies. The owner approved it on 2026-12-27.
- Live environment page: the small picture of the fishing supplies stall at the top was blank and now shows.
- Later the same day, at the owner's word: the eight riding mounts are on the monster checklist (158 cards), and there is a fifth checklist, for
  materials: https://claude.ai/artifact/B7ovMbwhUXG4BZfspjfRHT. It has 352 cards: 183 monster parts and 169 ores, bars, plates, logs, fish, cloth, hides, arrow
  parts, essences, potions and others. The nine arrows stay on the weapon list. The other four pages link to it, and both lists are in Drive.
- And a sixth, for icons, also at the owner's word: https://claude.ai/artifact/9WsJWrDxim74exbpTthn8Q. It has 387 cards for every icon that is drawn: skills and
  talents, buttons, crests and signs, map marks, pointers and logos. Pictures of gear, monsters and materials in the menus are photographs of their models and
  belong to the other lists. Fifteen skills have no painted art yet and say so on their cards.

## Failures

- 21:22 UTC, iteration 1, environment page built from the file list read before the stall was added: 1,153 cards instead of 1,154. Root cause: an old listing.
  Retry with a fresh listing of all four pages: 1,154 cards.
- 21:24 UTC, iteration 2, the strip of small pictures in the environment PDF was scrambled. Root cause: the script cut every tile from the shared sheet, but a
  redone tile has its own picture. Retry with each tile's own picture: right.
- 21:25 UTC, iteration 2, three uploads refused: "over Google's limit of about 7 MB for uploads through this connector". Retry with the pictures saved again as WebP
  at the same size and a lower quality, and the environment list in three parts: every file is under 6.6 MB and was accepted.

## Checks

- `pdf.mjs`: six pages, no page errors, no missing pictures, nothing loaded from outside. 150, 418, 612 and 397 + 390 + 367 = 1,154 cards; done 83, 418, 106 and 1,154.
- All 12 files read back from Drive are identical to the tested ones. The old copies are in Drive's trash.
- `npm run build`, `npm test` (4,833 passed, 0 failed) and `node server/scripts/smoke.mjs`: passed. The core loop was not played: no game file has changed.

## Release

- Pull request #998, squash-merged on 2026-12-27 as `cbb1cf47`; `test-and-build` and `verify` had passed on `435eda50`.
- Pages: run 52180117278 (build `b8ec4530`, which includes this change) passed; the live game page answers. The run for `cbb1cf47` itself was cancelled by the next merge.
- World 1: verification runs 52180105470 (`cbb1cf47`) and 52180117285 (`b8ec4530`) passed.
- No World 1 deploy, migration or edge function for this change: it touches only `AGENTS.md`, `agent-logs/` and `scripts/checklists/`.
- The icon list's line in the rule and the tool came with this note.
