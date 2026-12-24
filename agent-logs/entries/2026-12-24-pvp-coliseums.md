# 2026-12-24 — PvP: five coliseums, team sign-up, battle results

- Request: sign up for 1v1, 2v2 or 3v3; each match in one of five coliseums drawn at random, each with its own layout, obstacles and look; battle stats at the end with a way to leave; the team with the last living hunter wins and gets combat points towards its rank.

## What changed

- Layouts (`src/data/arenas.js`), read by World 1 and by every screen: Gilantre Grand Coliseum, The Molten Crucible, Frostfang Rink, The Verdant Ruins, Gravehollow. Walls and columns stop steps and strikes, low cover stops steps only, lava, water and graves are walked round. Every one is fair by a half turn, so neither gate is the better one.
- World 1 (`server/pvp.js`, `server/pvpTeams.js`): draws the coliseum, puts hunters who sign up alone or with one friend into even teams, keeps parties together, holds both teams at their gates for 9 seconds, keeps hunters out of the stone, and ends the match when one team has nobody standing. After 4 minutes everyone starts losing health until it is decided.
- Combat Points (`src/data/combatPoints.js`) are the rating there already was, under the asked-for name, so nobody's rank or record moved. A winner always gains at least 8. A loser still loses points, as before. Walking out on a team that fights on is a loss even if the team wins.
- On screen: the sign-up board at Gilantre, a waiting pill anywhere in the world, the ready check, the draw of the coliseum, both teams' health and a kill feed, team rings and name colours, a camera that follows a teammate after a fall, and the results: kills, assists, damage, taken, hits, evades, time survived, points and MVP. Leave Arena is always in sight, and goes by itself after 90 seconds.
- The coliseums (`src/world/arenas/`): voxel stands, crowds, gates, fires, a sky of their own. Only the one a match is fought in is built, and it is taken down after. The near stands are cut down for the camera with the throne halls' cutaway (`src/world/cutaway.js`), which learned to drop flames and people whole.
- Fixed on the way: closing the browser in a match saved the arena as where the hunter stood, with the arena's health. It now saves where they were before it.
- The landing page's Colosseum scene uses the Grand Coliseum.

## Checks

- On the final code with main merged in (7eae505): `npm test` in four parts 687 + 767 + 815 + 866 = 3,135 pass, 0 fail; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `npm run test:persistence` 62 pass; browser smoke of move, attack, evade, faint and return, village talk and quest step ok.
- The browser smoke was cut off by its own 100-second limit the first time, before it had reported anything; run again with longer, it passed.

- Played on a local World 1 with two real browsers and four stand-in hunters (`agent-logs/pvp-coliseums/match.mjs`): 1v1, 2v2 and 3v3; all five coliseums; sign-up, a ready check nobody answered (the ready ones went back to the front of the list), the countdown, blade and bow, a fall and watching a teammate, victory and defeat, leaving in the middle, going home to the same spot with full health. No page errors. One browser was an emulated iPhone 13.
- Weight: a coliseum draws 0.9 to 1.3 million triangles in 110 to 144 calls at Low, the town of Gilantre 3.7 to 4.5 million in about 500. Raising and lowering them in turn leaves the count of geometries level.
- Not checked: a real phone or graphics card, two real players over the internet.

## Failures and retries

- 2026-12-24 06:02 UTC, iteration 1, start of a match. Approach: the camera lowered to see the far gate. Error: in a 3v3 the gatehouse and the crowd hid the whole team. Root cause: the camera stands out over the near stands. Retry: the throne halls' cutaway for the stands. Outcome: fixed for stone.
- 06:20, iteration 2, The Verdant Ruins. Error: leaves filled the screen. Root cause: trees rooted in the stands were drawn with the uncut material. Retry: everything scattered round the ring takes the cut material. Outcome: fixed.
- 06:05, results of a 3v3 at 1280×720. Error: Leave Arena was cut off at the foot of the screen. Retry: only the table scrolls. Outcome: fixed, and laid side by side on phones.
- 06:12, "Look round the arena". Error: no button to bring the results back. Root cause: the footer was shown only to the fallen. Outcome: fixed.
- 06:35, `npm test`: 3 of 2,972 failed. `combat-stats`: a comment had come between two methods the test cuts the source by. `den-sight`: a line between the den's update and its exit gate, then `EISDIR: illegal operation on a directory, read`, as the test read every entry of `src/world/` as a file. `glow-nan-guard`: an unguarded `pow(h, ...)` in the new sky. Outcome: lines moved, the pow guarded, the test reads only `.js` files.
- `tests/mmo-client.test.js` expected the whole sign-up board to open when a match is found. The ready check is a card of its own now, so the test asks for that.
- Earlier, on the server and the art: a symmetry test failed on a rounding edge (grid offset), a thin fence was missed by the step check (finer samples), old PvP tests changed for team sign-up and the countdown, `Duplicated export 'clump'` (it was exported already).

- 07:00 UTC, second match in a row. Error: the last match's falls were still listed when the next one began. Root cause: the new match cleared the feed's mark (`dataset.h`) but not the feed, so `put()` thought it was already empty. Retry: only `put()` writes the mark, with a test. Outcome: fixed, seen empty on screen in a second match.
- The first sign-ups after each restart of the local world ran out: the browsers draw about a frame a second here and answered the ready check too late. The hunters who did answer went back to the front of the list, as they should.

## Release

- Released on 2026-12-24 in #892, squash merge 305dc73, together with round two (`2026-12-24-pvp-duels-standings.md`). The checks on the pull request passed: `test-and-build`, `verify`, `verify-xp-persistence`; Supabase Preview was skipped, as there is no migration.
- Site: "Build and publish GitHub Pages" passed, and `version.json` reads 305dc73. The live code has the duels, the call-outs and all five coliseums, and their pictures load.
- World 1: "World 1 production verification" passed. Render deploy dep-dcmg43p42hec73egiro0 went live at 11:31 UTC with nobody online; `/healthz` reads 305dc73bd9b1 and the log shows no errors.
- No migration and no edge function changed. The standings query was run read-only against the live database: 11 hunters, none with a match yet, so the standings start empty.
- Not checked live: a match between two signed-in hunters.
