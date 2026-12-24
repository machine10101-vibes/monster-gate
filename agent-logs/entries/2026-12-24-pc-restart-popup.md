# 2026-12-24 — The "Monster Gate restarted" pop-up never comes up on a computer

- Report, with a photo: "Why am I still seeing this message on my PC even though I'm not having any graphics or memory issues". Third report of it on the owner's PC; #729 and #738 (2026-12-20) each fixed one cause.
- Cause: the game keeps a mark in the tab while it runs and erases it when the page is left. A mark found at the next start was read as "ran out of memory". Closing the whole browser, or shutting the PC down, with the game on screen does not tell the page it is being left. The browser then brings the tab back with the mark still in it.
- Shown in real Chromium on the game's own page: open the game, close the browser, open it again with its tabs restored. Old code: pop-up. New code: none.
- Not known for certain: which of these happened on the owner's PC. World 1's log had no note from a Windows PC. Real iPad restarts are in the log (2026-12-19, ten of them, 2 to 75 seconds after the last mark).

## Change

- `src/systems/playRun.js`: on a computer such an end is named `closed`, not `crash`, and Low graphics are not offered. A computer does not reload a tab that ran out of memory by itself, as an iPad does, so the mark proves nothing there.
- `src/main.js`: tells the check whether this is a computer; drops an offer left unanswered from an older build on a computer; the `low-offer` note now carries the cause. World 1 takes one note every two seconds, so the `play-restart` note right behind it was always lost.
- Phones and tablets are as they were. Graphics are still only changed by the player's own tap.
- Given up: a PC player whose tab really does crash is no longer offered Low graphics. They can pick it in Settings.

## Failures and retries

All on 2026-12-24 (UTC).

- 01:53, crash case of a throwaway test page, iteration 1. "Target crashed" from `page.waitForFunction`. Cause: Playwright cannot use a tab again after crashing it. Not retried: the iPad notes in World 1's log show what a real crash looks like. So a real tab crash on a PC was not reproduced.
- 01:54, old code beside new, iteration 1. "'…/old' already exists", then `ERR_MODULE_NOT_FOUND` for vite. Cause: a folder of that name was left from earlier work. Retry under another name: passed.
- 01:55, `check.mjs`, iteration 1. Stopped at its time limit after five of seven cases, all right. Cause: seven software-drawn game starts one after another. Retry: split into `ends` and `copies`; the last two passed.

## Checks

- `tests/play-run.test.js`: 9 of 9, one of them new.
- `npm test` files, client and server, in two halves side by side: 2,918 passed, 0 failed. `npm run test:persistence`: 62 passed. `npm run build` and `node server/scripts/smoke.mjs`: passed.
- `agent-logs/restart-prompt/restore.mjs`, the browser closed and reopened on the real page: pop-up on the old code, none on the new.
- `agent-logs/restart-prompt/check.mjs`, 7 of 7. iPad: offered after an end on screen and for a copied mark whose page is gone; not after a hidden end, with no mark, or (once the first tab answers) in a duplicated tab. Computer: not after an end on screen, and an old unanswered offer is dropped.
- Not checked: Windows itself, and a real iPad (emulated in Chromium). Movement, attack, evade, quests and the village were not played: none of their code changed.

## Reflection

- Third fix of one false alarm, each for the cause at hand. Proposed improvement (needs approval): when a message guesses at a cause, first list the ordinary events that leave the same sign and try them in a real browser.

## Release

- Merged on 2026-12-24 at the owner's word. PR #883 squash-merged as `6aca5fa8` once `test-and-build`, `verify` and `verify-xp-persistence` passed.
- Site: `Build and publish GitHub Pages` passed. `version.json` on monstergate.online reads `6aca5fa` since 02:18 UTC, and the live `index-DG_CeZqx.js` holds the new rule.
- World 1: no deploy needed, none of the files it runs changed. `/healthz` answers `ok`, build `1e1def19dcd5`.
- Database and edge functions: not touched.
