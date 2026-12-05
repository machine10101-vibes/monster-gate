# Quagmaw, the Mire Hydra (round 2, monster 2 of 3) — build notes

Date: 2026-12-05. Worktree branch `worktree-agent-aeafaa3a12809c98d`, based on 37b5f1c. Mirrors Velthra.

## Failures and retries
1. 2026-12-05, task: inspect Falenstine terrain for the gate site, iteration 1. Approach: one Bash call with a
   heredoc + cd + node. Exact error: the tool refused the compound command ("too complex to verify") in the worktree.
   Root cause: worktree isolation rejects chained heredoc commands. Retry: wrote the script with the Write tool to the
   scratchpad, ran `node <script> <worktree>` alone. Outcome: worked (site at local -52,-12 in Saltmarch Hollow).
2. 2026-12-05, task: monsters.js emissive condition edit, iteration 1. Approach: python insert helper that splices a
   suffix with `a[:-len(suffix)]`. Exact error: none thrown; the `velthra || thornling` clause vanished from the line
   (`... 'tuskbeetle' ||  && !((this.type === 'quagmaw' ...`). Root cause: an empty suffix gives `a[:-0] == ''`, so
   the anchor was dropped. Retry reason: caught by reading the diff before building. Outcome: restored the Velthra
   clause and placed mine after it; re-checked the diff showed only additions.
3. 2026-12-05, task: Bogling mud-spit impact VFX, iteration 1. Approach: `vfx.ring(..., { axis: 'y' })`. Exact error:
   none at runtime yet; reading src/engine/vfx.js showed axis is either omitted (flat), 'cam', or a vector, so 'y'
   would `lookAt(NaN)`. Root cause: assumed an axis-name API. Retry: dropped the axis (flat ring). Outcome: fixed
   before it ran.
4. 2026-12-05, task: tests/quagmaw-den.test.js, iteration 1. Approach: first draft of the den test. Exact error:
   `not ok 1 ... error: 'a winding approach'` and `not ok 2 ... error: 'flooded hollows open off the boardwalk'`.
   Root cause: my test treated V.path/V.hollows (local cells) as world coordinates and measured the boardwalk only,
   not the cavern stretch to her. Retry reason: test bug, not a den bug (BFS reachability already passed). Outcome:
   measured in local cells and added the cavern leg; 8/8 pass.
5. 2026-12-05, task: full `npm test`, iteration 1. Exact error: `not ok 167 - Oakhollow's Monster Gate ...` regex
   `this\.velthraDen\]\.filter` did not match. Root cause: budge-nest.test.js pins the `dens` getter list, which
   now ends with `this.quagmawDen`. Retry: appended `this\.quagmawDen` to the regex. Outcome: 11/11 pass.
6. 2026-12-05, task: Playwright screenshots, iteration 1. Approach: `page.screenshot()` with the default timeout.
   Exact error: `page.screenshot: Timeout 30000ms exceeded` at shot f1. Root cause: under swiftshader an outdoor
   frame takes ~3 s and a screenshot waits for several frames (logged 27–42 s per outdoor shot). Retry: screenshot
   `timeout: 180000` plus per-shot frame/ms logging. Outcome: all outdoor and den shots captured.
7. 2026-12-05, task: Playwright screenshots, iteration 2. Approach: edited `armorQuagmaw.js` while the run was live.
   Exact error: `page.evaluate: Execution context was destroyed, most likely because of a navigation` at the rage
   section (vite logged `page reload src/entities/armorQuagmaw.js`). Root cause: vite HMR reloaded the page under
   the script. Retry reason: no source edits during a screenshot run. Outcome: re-ran (iteration 3).
8. 2026-12-05, task: screenshot review, iteration 2. Approach: boss-follow film camera at a fixed offset. Exact
   error: none thrown; e4/e6 showed only a wall of dirt voxels. Root cause: when the boss stood near the hall edge
   the offset camera sat inside the arena wall. Retry: clamp the film camera to hall radius − 5. Also a1 was inside
   a tree canopy (moved yaw/dist) and b4 sat above the den walls (lowered). Outcome: see iteration 3 shots.

## Progress
- Baseline before changes: `npm test` 1069 pass, 0 fail.
- WIP checkpoints: 4acc29a (data, den, model, AI, server kit), 7c422a8 (weapons, materials), acf79e7 (gear, armour,
  trophies, icons, catalog, quest, shared wiring, tests).
- Look fixes after reviewing screenshots: softened the Mirehide scale paint in `armorQuagmaw.js` (it read as a camo
  checker); renamed `fenAI.js` to `quagmawFenAI.js` so every new file carries the monster's name.
- Gate: Saltmarch Hollow (REGION_TILES row 1 col 0), world x 2108, z 276, yaw π/2; landing 2111.4, 276.
  Den spawn 1795, 1370; hall 1795, 1238, r 32.

## Verification (final, after the last code change)
- `npx vite build`: built OK (only the existing chunk-size / ineffective-dynamic-import warnings).
- `npm test`: 1083 tests, 1083 pass, 0 fail (baseline 1069 + 14 new: quagmaw-den 8, quagmaw-gear 6).
- `node server/scripts/smoke.mjs`: `smoke ok: two clients on :45375, move + chat in sync, /healthz ok`.
- `npm run test:persistence`: not run; no persistence code changed (only a new SQL migration file, not applied).
- Browser (Playwright, swiftshader, deviceScaleFactor 2, scratch script `shots.mjs`), runs 3 and 4:
  - Core loop: `CORE move ok, evade true attack true`.
  - Gear: Mirehide Plate worn, Jawspear held (`held: quagmawspear`), Wisp-Lantern on the neck.
  - Gate → den: `DEN quagmaw ... boglings 16 boss 1`; Boglings woke and attacked (`slamwind`, `chase`).
  - Boss states seen: chase, submergewind, submerge, recover, gaswind, gas, sweepwind, sweep, bitewind, bite; after
    dropping her below half health: bite, sweepwind, sweep, gaswind with the gator head regrowing and fire embers.
  - Page errors: `ERRORS []` in both runs. PERF at the arena: ~1.0 M triangles, 343 draw calls.
  - Screenshots in `agent-logs/quagmaw-shots/`: a1-a2 gate, b0-b4 approach + Boglings, c1-c2 arena, d1-d2 boss,
    e1-e6 mid-attack, r7-r10 enraged attacks, f1-f3 armour with the Jawspear.
  - Note: the tan wash on the boss in r10 is the game's normal shared hit flash (`takeHit`), not a Quagmaw bug.
- Not verified: quest progress and village interactions in the browser (quest data is covered by a unit test only);
  the browser run used `fenAI.js` before its rename (the rename is import-only; build and tests pass after it).
- Deployment: none. Not pushed. Live database not touched; the migration is a file only.
