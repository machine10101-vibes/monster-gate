# 2026-12-26: PvP round nine, every sign-up comes to a match, and lessons

- Request: "Continue to improve on the PVP system".

## Why

- World 1's saves (totals only, read on 2026-12-26): 11 characters, 5 of them saved within the week, and not one match for Combat Points won or lost, ever. With so few about, whoever signs up finds nobody else on the list. The ladder, the ranks and the standings were out of reach for everybody.
- Round eight made the fighting richer, with threes, guards and openings, and told of it on a page of rules. Nothing let a hunter try them one at a time.

## What changed

### Champions take the empty places

- Whoever is on a list waits 45 seconds for other hunters. After that the Colosseum's champions step into the places still empty. With nobody else of their levels online the wait is 12 seconds, and 20 seconds straight after a match with champions in it.
- Hunters come first. Two who signed up alone meet each other, each with a champion beside them, and a party stays together.
- The match is for Combat Points. A champion stands at fixed points: 1,000, 1,100 or 1,300 by how well they fight, which follows the hunters' own points. Champions win and lose nothing.
- Against champions alone nobody climbs past rank C (1,449 points), and whoever is above that already neither wins nor loses by it. From there on it takes hunters.
- The list says when champions step in. The offer says how many come, and has a third answer, "Wait for hunters", which keeps the place on the list. "Let champions take empty places in my matches" on the board turns it off for good.
- One hunter's "Not now" no longer costs the others their place on the list when they had not answered yet.
- Walking out on champions while still standing is a loss at once. Nobody is told of a match with a single hunter in it, and My battles says where champions stood in.

### Ulfgar's lessons

- Eight short lessons on the sand, on top of "How to fight": strike in threes (or from afar, with a bow or a staff), hold a guard, evade a finisher, guard at the last moment, use the opening, class skills, take a shrine, and a bout to put it together.
- Ulfgar does what the lesson is about and nothing else. World 1 counts what comes off. A card on the screen says what to do with the hunter's own keys or buttons, how often it has come off, and why it did not: too early, too late, too close, the guard broken.
- Nobody falls in a lesson, there is no sudden death and no points are at stake. In the bout he yields sooner each time he had the hunter on their knees, so everybody gets through.
- Each lesson is kept as it is learned. One can be skipped, picked by name or taken again. All eight earn the title "the Well-Schooled".
- Hunters who have not fought yet are shown the way to it on the sign-up page. They can learn while they wait on a list, and keep their place.

### Also

- Arrows are free on the sand. A match used to spend an archer's own, and with an empty quiver they could not fight. Out in the world nothing changes.
- On a phone the strip that says how the list stands is on top of the page, where it was under the fold, and the table of results fits the screen, where the points were cut off and names broke over three lines.

World 1 decides all of it (`server/pvp.js`, `server/pvpTeams.js`, `server/pvpLessons.js`, `server/pvpBrain.js`; the numbers are in `src/data/standIns.js` and `src/data/lessons.js`). It tells a page that it knows this (`pvp_fill`, `pvp_lessons` on joining). A page that meets a World 1 from before shows neither, and a page from before gets matches with champions as any other, so the site and World 1 need not change over at the same moment.

## Saves

One new record inside a hunter's PvP record: which lessons they have learned (`pvp.lessons`, written on its own like the Gauntlet's and the Cup's). Hunters without it count as having learned none. Nothing else in a save is new or changed, no inventory is touched, no migration, no Supabase function changed.

## Checks

- `npm test`, 530 files, four batches side by side, on the final code together with `main` up to #960: 4,263 passed, 0 failed. It took ten and a half minutes; one file, `tests/staff-casts.test.js`, takes about three of them.
- `npm run build`, `node server/scripts/smoke.mjs`: passed on the final code. `npm run test:persistence`: 62 passed.
- The core game in a real browser: walking, evading, striking, falling and coming back, and Mira's quest in the village. Passed.
- New tests: `server/tests/pvp-standins.test.js` (12), `server/tests/pvp-lessons.test.js` (9), `tests/coliseum-lessons.test.js` (9), one in `server/tests/pvp-rejoin.test.js` (a lesson outlives a lost connection).
- Real browsers on a local World 1, a desktop and a phone on its side (pictures in `agent-logs/pvp-sign-ups/`):
  - two hunters alone on the 2v2 list: the countdown, the offer, and one match with a champion each, the same on both screens; results +16 and -16, champions no points;
  - one hunter alone on the 1v1 list: "Wait for hunters" keeps the place and champions do not ask again; signed up anew, a match with a champion; walking out of it is a loss at once (1,000 to 984) and My battles says "Champions stood in";
  - all eight lessons, played through by a script that presses the hunter's keys, in 2:55, with the title; on the phone, with a bow, as far as the bout;
  - lessons while on the 1v1 list: the place is kept and champions do not call meanwhile;
  - a call that comes in during a lesson lies clear of the lesson's card, the ring and the buttons;
  - a new page on the World 1 from before the round, and a page from before on the new World 1: sign-up and matches work both ways.
  - on the code together with `main`'s change to taps (#960): a tap still marks the opponent on the sand, on both screens.
- No errors in the console in any of these.
- Not checked: real players against each other, a real phone, how long a beginner takes over the lessons.

## Failures and retries

- 2026-12-26, the last lesson with a bow, iteration 1. Result: about 109 seconds to wear Ulfgar down. Cause: he yielded at 40% of his health however the bout went. Retry: he yields 15% sooner after each time the hunter goes down.
- 2026-12-26, a lesson with a bow, iteration 1. Result: the archer stopped shooting. Cause: the match had spent their arrows and the quiver was empty. Retry: shots on the sand cost none; the quiver still held 99 after the lessons.
- 2026-12-26, `tests/coliseum-lessons.test.js`, iteration 1. Error: `document is not defined`. Cause: the results draw a portrait. Retry: the test has a stand-in for the page; passed.
- 2026-12-26, class skills lesson, iteration 1. Result: it never came off. Cause: the check's hunters had learned no skills. Retry: with skills, passed. A hunter without any is not given that lesson.
- 2026-12-26 16:04 to 16:10 UTC, pictures. A call lay over the lesson's card on the phone. With that moved, the card itself was seen to cover the ring that gives a finisher away, on both screens, and three lessons tell the hunter to watch that ring. The card now stands at the side, under the hunter's own health.
- 2026-12-26, `server/tests/pvp-rejoin.test.js`, new test, iteration 1. Error: expected `threes`, got `bout`. Cause: the test had the order wrong, the lessons go on from the one asked for. Retry: corrected; passed.
- 2026-12-26 16:14 UTC, whole suite: stopped by me when `main` had moved on (#960), merged and started afresh.

## Release

- 2026-12-26: asked for by the owner ("Merge and publish"). PR #962. Its checks passed on `2e0e478e` (`verify`, `test-and-build`, `verify-xp-persistence`). Squash-merged as `6e398bc4` at 16:55 UTC.
- Site: published at 16:56 UTC (Pages run 51978708889). The live game's code was fetched at 00:59 UTC on 2026-12-27 and holds "Wait for hunters", the lessons page, "Champions stood in" and the title.
- World 1 production verification passed on the merge commit (run 51978708861, done 17:20 UTC).
- World 1: this session stood still for about eight hours between the merge and its deploy (its worker process was restarted). Until then the new page met the old World 1 and showed none of the new parts, as it is made to (checked before the merge). World 1 was deployed by hand (`dep-dco64lkipgvc73eebdsg`) with nobody online, live at 00:58 UTC on 2026-12-27. `/healthz` shows build `6e398bc48195`, and its log shows a clean start.
- No migration and no Supabase function belongs to this change.
- Not checked on the live site: a signed-in match or lesson.
