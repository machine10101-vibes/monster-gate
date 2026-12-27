# A lost connection keeps the party seat, and pictures come back after the browser loses its graphics

- Request: "Currently having issues on the game when in world 1 playing with. A friend both our screens went black at different times and then the items on the hot bar are not visible anymore. Also my friends was gone for a second came back and was no longer in the party. Fix these issues and merge and publish".
- Branch `claude/laughing-albattani-x91vml`.

## 1. Gone for a second, back, and out of the party

- Reproduced on a local World 1 with two browsers: Ann and Bea in a party, Bea's socket closed, her game reconnected by itself and resumed, and both screens showed no party.
- Cause (read in the code and reproduced): `World.drop` called `social.onLeave`, which took the hunter out of the party at once, though World 1 holds a resume slot for 60 s and the hunter's id stays the same.
- Second way to lose a party, also real: parties live in World 1's memory, so every restart (each release is one) forgot all of them. World 1 went live twice on 2026-12-27 (00:58 and 01:30 UTC).
- Which of the two the owner's friend met is unknown: World 1 does not log joins and leaves.
- Change (`server/party.js`, `server/social.js`, `server/world.js`, `server/protocol.js`, `src/net/mmo.js`):
  - A hunter whose connection drops keeps their seat for 120 s (`AWAY_TTL_MS`). The others still see them, by name and face, marked offline. A leader stays leader. Back inside that time, they are in the party as before.
  - After 120 s away they are taken out as if they had left (the oldest remaining member leads, a party under two ends).
  - Leaving (`leave`), being kicked, or being sent off for idling gives the seat up at once, as before. The same account signing in on another tab keeps the party.
  - After a World 1 restart: each game names its party in `hello` (`party`). For 10 minutes after the start, hunters who name the same party and each other are put back in one party, with the leader and loot rule they had. Nobody is put in a party their own game did not name, a hunter already in a party is left there, and one who then leaves or is kicked is not brought back.
- Group Finder and the Colosseum already pass over a party with a member who is not in the world; they do so for the 120 s too. Loot goes only to members in the world, as before.
- `server/PROTOCOL.md` and `docs/SOCIAL_SPEC.md` say the new rules.

## 2. Black screen, then an empty hot bar

- Reproduced by killing the browser's graphics process (Chromium, `Browser.crashGpuProcess`): the 3D view went black, came back 1 to 2.5 s later, and the hot bar's items, the potion pictures, both portraits, the skill pictures and the minimap stayed blank. `agent-logs/graphics-loss-party-seat/unfixed-after.jpg`.
- What happens there: the browser gives three.js a new WebGL context, so the 3D view returns. It also wipes every 2D canvas on the page and off it, and nothing painted them again. The painted textures of the world (the Colosseum sign, arena floors, the block atlas) are canvases too and went blank.
- The cause on the owner's and the friend's devices is unknown. No `/client-error` line from their visit is in World 1's log. This reproduction shows one thing that gives exactly what they described, not that it is what their devices did. Two devices both losing graphics in one session may point at the game using too much graphics memory; the report below is there to find out.
- Change:
  - `src/engine/graphicsLoss.js` (new): hears graphics coming back (the game canvas, the off-screen renderer, any 2D canvas on the page), then puts back the pixels of every kept canvas and tells every painter. The painted world textures that are still canvases (the Colosseum sign, the block atlas, the glow of effects, the battlefield's grain) and den maps are kept (`keepPainted`, `keepCanvas`).
  - `Game.repaintPictures` (`src/main.js`): hot bar built again, portraits, skill pictures, pet bar, minimap and world map, and an open bag, gear, forge, catalog, crafting, stats or map window.
  - `src/ui/catalog.js`: a renderer that has lost its graphics is replaced. Chromium, after the restart, hands out blank copies of a restored canvas (`drawImage`, `toDataURL`, `createImageBitmap`) though `readPixels` shows the picture. The pet and horse portrait renderers do the same (`trainer.js`, `ridingStable.js`). Nothing drawn without graphics is cached.
  - `src/world/world.js`: the finished map picture is kept (`mapBase`, 26 MB), so painting the map again takes 0.1 to 0.2 s where working it out again took 4 to 5 s.
  - One line to World 1's log per loss, the first three of a visit (`gl-lost`): how long, whether it came back, how many pictures were painted and how long each part took, what was loaded when it went (geometries, textures, triangles), the graphics card, memory, zone, build.
- Not done: windows other than those listed are not opened again. Item pictures in one that is open at that moment (storage, the smithy, cooking and the like) stay blank until it is opened again; skill pictures are painted again wherever they are.

## Checks

- `npm run build`: ok.
- `npm test`: 4383 of 4383 passed (1120 s), run before the last three small edits (skill icons with an emblem repaint whole; a flag reset moved; a docs sentence). After those: build ok, and the 524 tests that read `world.js` or `graphicsLoss.js` plus the 2416 that read any touched client file passed.
- New: `server/tests/party-seat.test.js` (6), `server/tests/party-reunite.test.js` (7), `tests/graphicsLoss.test.js` (9). `server/tests/social.test.js`: the disconnect case now waits out the seat.
- `node server/scripts/smoke.mjs`: "smoke ok: two clients on :43595, move + chat in sync, /healthz ok".
- `npm run test:persistence`: not run. No persistence code changed.
- After merging main (`ecfe1179`, seven commits, among them the environment redraw #966 and the Group Finder change #969): four files conflicted (`arenas/paint.js`, `battlefield.js`, `grimthreshDen.js`, `throneHall.js`). Main's versions were taken: main had already turned the arena, throne hall and Grimthresh textures into data textures, which a loss of graphics does not wipe. One painted texture is left there, the battlefield's ground grain, and it is kept as before. On the merged tree: build ok, all 658 server tests, the 2728 tests that read a touched client file, and the smoke test passed. The whole of `npm test` was not run again on the merged tree here; the pull request's own run does that.
- Two browsers on a local World 1, frozen copy of this tree, HMR off (`agent-logs/pvp-coliseums/match.mjs`), output `agent-logs/graphics-loss-party-seat/check.txt`:
  - Socket cut by the server: Ann saw "Bea: offline", same leader; Bea was back 13 s later (the page draws in software, so its clock is slow) and both screens showed the party of two. One party on the server throughout.
  - Server made to forget the party, both sockets cut: both came back into one party, same leader.
  - Graphics process killed: on both screens every count of painted pixels after was the same as before (hot bar slots, portraits, skill pictures, minimap, 68 of 68 land pictures, both painted world textures). `fixed-before.jpg`, `fixed-after.jpg`. The report line reached the log.
  - Time frozen while painting again, here: 1.8 to 4.5 s, of which the map 0.1 to 0.2 s and the rest the new renderer compiling its shaders in software. Not measured on a real graphics card.
- Not checked: a real phone, a real graphics card, Safari or Firefox, the live site.

## Failures

- 2026-12-27, iteration 1, `party-seat.test.js` and `social.test.js`. Exact error: "waitUntil timeout" (2 tests). Root cause: the tests moved the clock 120 s and ran a whole world tick, which also dropped every hunter as silent. Retry reason: run only the social tick. Outcome: passed.
- 2026-12-27, iteration 1, browser check start. Exact error: "ERR_MODULE_NOT_FOUND ... node_modules/vite/dist/node/index.js". Root cause: the frozen copy left out every folder named `dist`. Retry reason: leave out only the top one. Outcome: started.
- 2026-12-27, iteration 1, browser check. A hunter away showed to the others as "Hunter". Root cause: the party list took the name from the live session. Outcome: the seat keeps name and face; tested.
- 2026-12-27, iteration 1, graphics check. Hot bar weapon and portraits blank after the repaint, `readPixels` 1804 lit pixels on the renderer's canvas, 0 on every copy of it. Root cause: Chromium hands out blank copies of a WebGL canvas whose context was restored; a new context copies correctly. Why it does so is unknown. Retry reason: replace the renderer after a loss. Outcome: passed.
- 2026-12-27, iterations 1 to 3, graphics check. Repaint froze the page 6 to 8 s, then 4 to 5 s. Root cause: the map raster (5 s), then the far continent's coast (3.3 s, profiled: `mapNoise`). Retry reason: keep the finished picture. Outcome: map 0.1 to 0.2 s.
- 2026-12-27, iteration 3, graphics check. Probe 12 s after the kill found weapon and portraits blank on one screen, skill pictures unpainted on the other; 13 s later all were right. Root cause: the browser lost the new renderer's context a second time and gave it back later; each return triggers another repaint. Retry reason: also ask for a repaint 3.5 s after a picture is drawn without graphics, up to five times, in case the browser never says they are back. Outcome: final state right on both screens (4 passes each).
- 2026-12-27, `npm test` in the foreground. Cut off at 600 s by the tool's limit. Retry reason: none needed, it went on in the background. Outcome: 4383 of 4383.

## Release: #976

- Merged as `3665f2ba` on 2026-12-27 at 05:02 UTC. Every check of the pull request passed on `ad7e750a`, `verify-xp-persistence` included.
- GitHub Pages: run 52060238991 passed. World 1 production verification: run 52060239021 passed.
- World 1: deploy `dep-dco9svfb9u1s73e914a0` of `3665f2ba` is live since 05:15 UTC.
- Not checked live: monstergate.online and World 1 cannot be reached from the session that made this. Nobody has yet lost their graphics or their connection on the live game with this build as far as the log shows, so the `gl-lost` line is still to be read.
