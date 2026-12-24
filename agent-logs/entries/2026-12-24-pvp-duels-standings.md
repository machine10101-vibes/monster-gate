# 2026-12-24 — PvP round two: duels, calls to arms, standings, clearer fights, and the player HUD

- Request: "Continue to improve on the PVP system and player UI and UE". Follows `2026-12-24-pvp-coliseums.md`, on the same branch.
- Where it starts from: of the 11 hunters on World 1 none has fought a ranked match. So getting a fight came first.

## What changed

- Getting a fight (`server/pvpCalls.js`): challenge a hunter to a friendly duel from their menu, their target frame or the inspect window, for no points; a call to arms to hunters in the world when somebody waits for a match, with a switch for each; sign up from the PvP tab anywhere instead of only at the board; "Fight again" (or "Rematch") on the results.
- Standings and "My battles" on the Colosseum board, for Combat Points and for 1v1, 2v2 and 3v3 (`server/pvpStandings.js`, `src/data/pvpLog.js`). A hunter's last battles ride in the PvP log they already have, so no table changed.
- In a fight: arrows to opponents off the screen, spread so names never lie on one another; gold arrowheads round the one a strike will go for; the evade's wait on the ring, the bar and the touch button; "First blood", "Double kill", "You are the last of Crimson"; a red edge at low health; a choice of whom to watch after a fall, with the fighting buttons put away; potions and skills dimmed where they do nothing; the chat folded.
- PvP tab redrawn: sign-up first, rank bar the same as the board's, last battles.
- Player HUD on phones: the tutorial strip and both notices are slim and leave the hunter in sight; the map's label no longer cuts "Oakhollow" short; "Tap" instead of "Hover or click".
- The cut face of the stands is lit as stone. In Gravehollow it was close to black.
- Bugs that were live already, fixed on the way:
  - Right-clicking a hunter opened no menu.
  - Opened from a nameplate, the menu sent World 1 an id it does not know (`wv:u_…`), so Inspect said "That hunter is not around" and Trade failed. Follow from the chat list failed the other way round. All of them name a hunter through `worldId` now.
  - On a touch screen a thumb on a Colosseum card, the tutorial or the loot window also steered or clicked the world behind it.

## Pictures

`agent-logs/pvp-duels/`: a first fall in a 3v3, watching a teammate, a call to arms, standings, battles and results on a phone, the inspect window, the cut stands in Gravehollow. The yellow DEBUG button belongs to the test page only.

## Checks

- On the committed code (c85866c, up to date with main at 86a74a5): `npm test` in four parts 934 + 766 + 641 + 819 = 3,160 pass, 0 fail; `npm run build` ok; `npm run test:persistence` 62 pass; `node server/scripts/smoke.mjs` ok; browser smoke of move, attack, evade, faint and return, village talk and quest step ok.
- On a local World 1 with two browsers, one an emulated iPhone 13 on its side, and four stand-in hunters: a duel by challenge and a rematch; a ranked 1v1 and "Fight again"; two and more falls in a 3v3 with the call-outs; stepping between teammates by button and by their bar; the evade's wait on the touch button; all five coliseums; standings, battles and results; the call card with a window open and closed; Inspect, Trade, Party and Follow from a nameplate. No page errors.
- Not checked: a real phone or graphics card, two real players over the internet, "Double kill" on screen (covered by a test only).

## Failures and retries

- 2026-12-24, iteration 1, challenge from the menu. Error: `social.blocked is not a function` in the local World 1. Root cause: written against `server/social-world.js`, which the live server does not use, and the test's stand-in world had the same method, so the test passed. Retry: `unwelcome()` on the live `server/social.js` and a test through `startWorld` with real sockets. Outcome: fixed.
- Iteration 1, player menu in the browser test. Error: only the offline menu showed. Root cause: the harness page starts without World 1 and joins later. Retry: the harness attaches the social session again after joining. Outcome: fixed in the harness.
- `coliseum-client` test: it pinned the one file that may write `dataset.h`, and the UI is now five files. Outcome: the test covers all five.
- Iteration 2, arrows. Error: a name covered its arrow's tip, and two opponents in one direction lay on top of each other under the health bars. Retry: the arrow goes round the name, and `spread()` sets names side by side. Outcome: fixed, with a test.
- Iteration 2, call-out. Error: "First blood" was printed over the arrows. Outcome: the arrows fade while something is called out.
- Iteration 3, inspect. Error: the window did not open, "That hunter is not around." Root cause: the `wv:` id above. Outcome: fixed, and Trade, Party, Follow and Inspect each pressed from a nameplate.
- A wrong coliseum name (`sunscour`) in a picture script drew the Crucible a second time. The fifth, `grand`, was seen after.

## Release

- Released on 2026-12-24 in #892, squash merge 305dc73, together with the five coliseums (`2026-12-24-pvp-coliseums.md`). The checks on the pull request passed: `test-and-build`, `verify`, `verify-xp-persistence`; Supabase Preview was skipped, as there is no migration.
- Site: "Build and publish GitHub Pages" passed, and `version.json` reads 305dc73. The live code has the duels, the call-outs and all five coliseums, and their pictures load.
- World 1: "World 1 production verification" passed. Render deploy dep-dcmg43p42hec73egiro0 went live at 11:31 UTC with nobody online; `/healthz` reads 305dc73bd9b1 and the log shows no errors.
- No migration and no edge function changed. The standings query was run read-only against the live database: 11 hunters, none with a match yet, so the standings start empty.
- Not checked live: a match between two signed-in hunters.
