# Fishing holes show their text on a click

- Request: "Currently most fishing spots as you walk up to them show a text information we need to make it so all of them have that however they don't show it until the player actually clicks the fishing hole".
- Before: the text came up by itself, only from a hole's own standing place, and never for a fished-out hole.
- Change (`src/systems/fishFeel.js`, `src/systems/gather.js`, `src/main.js`, `src/systems/targeting.js`):
  - No hole shows text on walking up. A left click or a tap on any hole within 14 m shows it: lakes, rivers, ice, sea, Windward Haven, Casindora, Captain Mera's charter, and holes placed by the guild master.
  - It says what bites or what is missing, as before. New: "walk to the edge" when the hunter stands too far to fish, and "Fished out · back soon" for a resting hole.
  - It goes when the hunter starts fishing, clicks another hole, or walks off (17 m).
  - F still fishes a hole in reach without a click. With a hole clicked, F fishes that one.
  - A click that reads a hole is not a swing, unless the hunter is fighting a target. A monster, hunter or townsperson in front of the hole is still picked first.
- Unchanged: the text while fishing ("Waiting on trout").
- Browser check: `agent-logs/fishing-spot-info/check.mjs`, output `check.txt`, picture `fish_river_1.png`.

## Failures
- 2026-12-26, iteration 1, browser check at 480x300. Exact error: "FAIL fish_lake_0: the click shows its text" with no plate text, for every hole. Root cause not pinned down: the clicks picked the right hole, and the tiny window crowds the HUD over the middle of the screen, where labels are hidden. Retry reason: a normal 1000x640 window, and report why a label is hidden. Outcome: all 14 checks passed.
- 2026-12-26, iteration 2, full `npm test`. Exact error: `tests/cooking-window.test.js` "The input did not match the regular expression /t\.kind === 'fire'\) return 'Campfire..." (4010/4011). Root cause: the edit to `label()` dropped the campfire line's condition. Retry reason: condition put back, test untouched. Outcome: 4011/4011.
- 2026-12-26, iteration 3, full `npm test` stopped at 570 s (exit 124). Root cause: the time limit set on the command. Retry reason: run in the background without that limit. Outcome: passed.

## Checks
- `npm run build` ok; `npm test` 4011/4011 (includes the server tests); smoke ok; quest-check exit 0.
- The browser check ran before the campfire line was put back; that line does not touch fishing.
- Not checked: a real phone or iPad, live World 1.

## Release status
- On branch `claude/fishing-spot-info-1798260430`. Not merged, not published. No `server/`, `src/data` or `supabase/functions/` changes.
