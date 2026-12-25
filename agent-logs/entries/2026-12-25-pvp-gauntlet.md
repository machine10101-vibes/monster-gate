# 2026-12-25: PvP round five, the Gauntlet and coming back to a match

- Request: "Continue to improve on the PVP system".

## Why these two

World 1 had 11 hunters, 5 of them there in the last 7 days, and no ranked match had ever been finished (counted 2026-12-25, totals only). Most of the time there is nobody to fight. So this round adds something to compete in alone, and stops a short loss of connection from losing the matches that do happen.

## The Gauntlet

- Ten champions, one after another, alone. The first bout lost ends the run. The card (who, where, in what order) is drawn from the week, so everybody on World 1 meets the same ten until Monday.
- Three easy bouts, four even, three hard, with the champions' health going from 0.7 to 1.1 of a hunter's of the same level. Every bout starts in full health.
- A run waits 30 minutes between bouts. Leaving a bout loses it.
- No Combat Points are won or lost. Kept with the hunter: this week's best, best ever, tries, weeks cleared, and the title worn.
- Standings has a board for this week's runs: bouts won, then time.
- Five titles, worn under the name where everybody reads them: the Sand-Tested (five bouts in a run), Gauntlet-Breaker (all ten), the Unrelenting (all ten in three weeks), the Duelist (ten 1v1 wins for points), Last One Standing (25 wins for points). One title at a time, counted together with Glassfall Vale's.
- In the match the bar at the top says "Bout 2 of 10"; the results show the run and a button for the next champion.

## Coming back to a match

- Before: a lost connection was a lost match at once.
- Now the place is kept for 45 seconds. The hunter's figure stays where it was and can be hit; it does not fight. Their health, cooldowns, effects and numbers go on, so there is nothing to gain by pulling the plug.
- Back in time (the same page, or the page loaded again): the same match, in the same place, with the health World 1 says. If the match ended meanwhile, its result is shown. Too late: the match is lost, as before.
- The others read "lost their connection" and the seconds left, then "is back".
- The one window for a lost connection (`src/net/worldHold.js`) says "nothing is gained or lost while you wait", which is not true in a match. There it now says that the fight goes on and how long the place is kept.
- Glassfall Vale keeps places in the same way.

## Saves

`state.pvp.gauntlet` is new and is filled in with an empty record for hunters who have none. Nothing already saved is changed, and imported saves bring none of it. No migration.

## Checks

- `npm test`, in four parts at once: 3,646 passed, 0 failed (992 + 864 + 693 + 1,097). `npm run test:persistence`: 62 passed. `npm run build` and `node server/scripts/smoke.mjs` passed.
- New tests: `server/tests/pvp-gauntlet.test.js` (11), `server/tests/pvp-rejoin.test.js` (6), `tests/coliseum-gauntlet.test.js` (8), and the saved shape in `server/persistence/tests/pvp-rating.test.js`.
- How hard it is, with simulated hunters of level 20 and 60 over four weeks' cards (`server/scripts/gauntlet-climb.mjs`): one who plays like an easy champion wins about 2 bouts, like an even one about 5, like a hard one about 8, and beats all ten in one run out of five, in 6 to 9 minutes of fighting.
- The new query for the standings: the address it makes was read, and the same filter was run on the live database, reading counts only.
- Real browsers on a local World 1, desktop and phone (pictures in `agent-logs/pvp-gauntlet/`):
  - the Gauntlet page with no run, a run under way, a best this week, and titles earned and not;
  - a bout, its results after a win and after a loss, "Fight Saskia" straight into bout 2, the standings;
  - with the keys: walking, four strikes that landed on World 1, an evade of 2.6 m;
  - a title put on by one hunter read under their name by another;
  - the line cut for 14 and 30 seconds in a bout and in a 1v1: same match, same place, health as World 1 had it (193 before, 84 after, struck while away); the other hunter read "lost their connection", the seconds, and "is back";
  - the page loaded again in the middle of a 1v1: back in the match, and it knew where home was. The place was held longer than 45 seconds for this one, as a page takes two minutes to load on the machine used.
- No console errors, bar the one under failures that was fixed.
- Not checked: real players, and a real network going down (the socket was closed by the page).

## Failures and retries

- 2026-12-25, World 1 side, iteration 1. Approach: a script that made the edits to `server/pvp.js`. Result: the file was unchanged. Cause: the script checked its replacements and never saved. Retry: saved, and looked at the diff.
- 2026-12-25, Gauntlet tests, iteration 1. Error: `w.pvp.judge is not a function`. Cause: the test called something that does not exist. Retry: bouts are settled with a real blow.
- 2026-12-25, Gauntlet tests, iteration 2. Error: standings rows not where the test looked. Cause: the message takes `board`, not `mode`. Retry: passed.
- 2026-12-25, reading through. `server/persistence/api.js` dropped the week on its way to the database, so a board after a restart would have mixed weeks. Fixed, and the test that goes over the wire uses it.
- 2026-12-25, rejoin tests, iteration 1. Result: 4 of 6 failed. Causes, all in the tests: sudden death taken to be within 180 s (it is 240 s), a result field called `winner_team` (it is `winner`), a message called `pvp_match_accept` (it is `pvp_confirm`), and too short a wait for the results to close (they stay 90 s). Retry: passed.
- 2026-12-25, first browser check. Error: `titleById is not defined` as soon as another hunter came into view. Cause: one use of the old lookup left in `src/net/worldView.js`; no test went through it. Fixed; the new test reads every title through `normalizePlayer`.
- 2026-12-25, connection lost in a browser. Result: two windows on top of each other, one of them saying that nothing is lost while you wait. Cause: the game already has a window for this. Retry: took mine out and gave the existing one the match's own words.
- 2026-12-25, page loaded again in a match, iterations 1 and 2. Errors: a name used twice in the check script, then `Cannot read properties of null (reading 'chars')`. Cause: the script opened the page with the online flag set, which skips the guest hunter. Retry: the first address; passed.
- 2026-12-25, a lost bout in a browser, iteration 1. Result: no bout started. Cause: the page loaded again had made a level 1 hunter on World 1, which said so. Retry: level set; passed.
- 2026-12-25, strikes and evades with the keys, iteration 1. Result: nothing happened, the hunter stood idle. Cause: the check pressed K for the evade (it is Space), which opened the talent tree, and an open panel takes the keys. Retry: panel closed, Space pressed; strikes landed and the hunter rolled.

## Release

- Approved by the owner on 2026-12-25 ("Yes merge publish and deploy").
- Browser smoke on the released code (move, attack, evade, death and rising again, village, quest progress): passed.
- PR #921, all checks passed (`test-and-build`, `verify`, `verify-xp-persistence`), merged 2026-12-25 10:46 UTC as `6fc559e`.
- GitHub Pages run 51772825544: passed. The live page's script and styles hold the Gauntlet and the new connection window.
- World 1 on Render: deploy `dep-dcn4jjss728c73d6mdp0` live 10:49 UTC with nobody online; `/healthz` reports build `6fc559e89f39`, and the log shows a clean start.
- World 1 production verification 51772825610: still running when this line was written.
- No migration, no Supabase function changed. No bout or lost connection was played on the live site: it needs a signed-in hunter.
