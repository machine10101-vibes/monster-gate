# 2026-12-25: PvP round seven, even footing and the Colosseum Cup

- Request: "Continue to improve on the PVP system".

## Why these two

World 1's records (read only) had 11 hunters, 2 of them level 20 or more, no ranked match ever fought and one Gauntlet run that week. Two things kept hunters apart: a friend of another level was no fair fight, and there was never a moment when several hunters looked at the Colosseum at once. This round gives any two hunters of level 20 or more a fair fight, and gives everybody a time to be there.

## Even footing

- Whoever challenges another hunter chooses the terms: "Even footing" or "Own strength". The one who is challenged reads the terms before they answer.
- On even footing levels and gear are set aside: both have 410 health, the spirit and stamina of level 40, and hit and stand as hard. Skills above the level of the youngest hunter in the match are dimmed and refused; the great skills count as level 30.
- World 1 weighs every blow. The hunter's own health, spirit and stamina are back as they leave the sand.
- No Combat Points, as in every duel.

## The Colosseum Cup

- A knockout, one against one, on the hour and at half past. Up to 16 hunters; a bracket of 8 or 16, and World 1's champions take the empty places, so one hunter is enough.
- It is fought on even footing, and the final in the Grand Coliseum. Champions grow harder by the round.
- A new page on the Colosseum board, Cup: the time until the next, who is in it, the bracket as it fills, and the hunter's own record. A hunter who signs up goes where they like and is called half a minute before; whoever does not answer loses the place to a champion.
- Free hunters are told once, three minutes before, that somebody has signed up. "Stop telling me" ends it, with the other calls.
- Between rounds the results say whom the hunter meets and when. Whoever is out can watch the rest from there and is taken along to the next round.
- The winner is named to every hunter who is online. Two titles, the Cupbearer (one Cup won) and Keeper of the Cup (five), a Cups board in the standings, and "The Cup" in the last battles.

## For the owner to know

- The Cup asks level 20 like the rest of the Colosseum, but does not keep to the tiers of ten levels: levels are set aside in it and it moves no Combat Points. Ranked matches keep to the tiers as before. `hall.admit` in `server/pvpCup.js` is the place to change that.
- The Cup gives no gold and no items.
- Names put down for a Cup, and a Cup that is on, are kept in World 1's memory: a restart loses them.

## Saves

Nothing that is in a save is changed. A hunter who fights in a Cup gets one new optional record, `state.pvp.cup` (Cups fought, rounds won, finals, Cups won), and that battle's line in the last battles is marked as the Cup's. No migration.

## Balance

Champions against champions on even footing, a hunter who fights like an "easy", "even" or "hard" champion, bracket of 8 (`server/scripts/arena-balance.mjs` was used for the hall):

- With the last champion at 90% health: easy 53% / 3% / 0% of quarter-finals, semi-finals and finals won, even 98% / 64% / 4%, hard 100% / 99% / 67%.
- The last champion was put to 80% health. Finals won then, at skill caps of 25, 45 and 80: easy 0%, 0%, 0%; even 15%, 5%, 8%; hard 80%, 75%, 88%.

## Checks

- All of `npm test`, in four parts at once, on the finished code: 3,813 passed, 0 failed (1,152 + 823 + 945 + 893).
- `main` moved twice before the merge. With the rebuilt monsters (#934): 3,879 passed, 0 failed, `npm run test:persistence` 62 passed. With the hunter's new body and movement (#936) as well: 3,887 passed, 0 failed (1,014 + 937 + 1,034 + 902), and the build, the smoke run and the core game in a browser passed again. Only `src/entities/player.js` was changed by both sides, in different places.
- `npm run build` passed on the finished code. `npm run test:persistence` (62 passed, 0 failed) and `node server/scripts/smoke.mjs` passed before three last small changes to the page (who even footing is for, a colour, a test); nothing on World 1 or in the saves changed after them.
- The core game in a real browser: walking, evading, striking, falling and coming back, and Mira's quest in the village. Passed.
- New tests: `server/tests/pvp-even.test.js`, `server/tests/pvp-cup.test.js`, `tests/coliseum-cup.test.js`.
- Real browsers on a local World 1 with a Cup every few minutes, desktop and phone (pictures in `agent-logs/pvp-cup/`):
  - a duel on even footing between level 22 and level 71: 410 health each, and 230 and 720 again afterwards;
  - whole Cups with two hunters: signing up, the call, the rounds, the results between them, the final lost and the final won, the title worn, the standings;
  - out in the first round, then watching from the results, and taken along to the semi-final;
  - the page, the bracket, the notices and the terms of a duel on a phone. No errors in the pages' consoles.
- Blows that ended those matches were struck by script on World 1's side, so the pictures of results show 1 damage.
- Not checked: real players, a real phone, a signed-in match on the live site, a bracket of 16 in a browser (World 1's tests cover it).

## Failures and retries

- 2026-12-25, World 1 tests, iteration 1. Error: the even-footing test over the wire used the `hello` helper in a way it does not take. Cause: the test. Retry: rewritten; passed.
- 2026-12-25, Cup tests, iteration 1. Result: the call came at the wrong moment in a test with a shorter call. Cause: the test read the usual length. Retry: corrected; passed.
- 2026-12-25, client tests, iteration 1. Errors: `tests/coliseum-record.test.js` pinned a line of the notices that had changed, and the new tests had no page to draw signs on. Retry: test brought up to date, stand-in added; passed.
- 2026-12-25, whole Cup in two browsers. Results and fixes:
  - a hunter who had fallen could not go and watch: World 1 answered "Get back on your feet first.", as it read the health of the lost match. It reads the health they go home with now. The same check would have put out a winner who fell with their last blow; a test covers both.
  - the Cup's page on a phone was one column of single words. It has its own layout below 760 pixels and on low screens.
  - the title a won Cup brings was missing from the results: World 1 names it just before the results, and the page kept it only if they were there already. It takes either order now, with a test for both.
  - the page said "The Cup that is on" over a bracket whose final was decided. It says "The last Cup" and who won.
  - whoever watched a match on even footing was shown its 410 health as their own. Only the fighters get it now.
  - the winner's level could hardly be read on gold. Darker.
- 2026-12-25, watching on even footing, iteration 1 of the check. Result: the page still showed 410 of 410 health after the fix. Cause: the page server of the test ignores changed files, so a page that was loaded again got the old `src/main.js`. Retry: test server started afresh; 230 of 230.
- 2026-12-25, playing a Cup by script, iteration 1. Error: "Something stands in the way." and the script ran out of time. Cause: the script's blow was struck across a wall. Retry: it tries again from the next spot; the Cup was won.
- 2026-12-25, balance of the final, iteration 1. Result: no output in 100 seconds. Cause: twenty times the fights that were needed. Retry: fewer fights, the final alone; done in 36 seconds.

## Release

- 2026-12-26: asked for by the owner ("Yes merge publish and deploy"). PR #937, its checks passed, squash-merged as `50a97093` at 01:32 UTC.
- Site: published at 01:33 UTC, and again at 01:42 with #938. The live page's code was fetched and holds the Cup and even footing.
- World 1: started anew by hand with nobody online, live at 02:26 UTC. `/healthz` shows build `52040c9441d5`, which is #937 with the release note of #938 on top.
- No migration and no Supabase function belongs to this change.
- Not checked on the live site: a signed-in duel or Cup.
