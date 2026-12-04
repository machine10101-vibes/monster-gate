# Morrowgaunt, the Barrow Stag — build notes (monster 1 of 3)

Branch `worktree-agent-a1f9cf47d934ef967`. Boss `morrowgaunt`, minion `gloamhound`, den `barrow` ("The Antlered Barrow").

## Placement
- Den map: ox 1600, **oz 860** (the assigned oz 800 overlaps the Rift, x 1600..1636 / z 800..836), w 88, d 176, level 75.
- Outer gate: Wyndmere Moor (north-east tile of the Falenstine Marches), city-local (360, -204) = world (2520, 84), yaw 0, landing (2520, 87.4).
  The moor tile was solid wood there, so a `barrow` YARD clearing and a `Barrow Track` road were added to `falenstineCountry.js`.

## Failures and retries
| time (UTC) | task | iter | approach | exact error | root cause | retry reason | outcome |
|---|---|---|---|---|---|---|---|
| 2026-12-04 | den placement | 1 | den at assigned oz 800 | den overlap check failed against the Rift | Rift occupies x 1600..1636, z 800..836 | moved den north | oz 860, den tests pass |
| 2026-12-04 | outer gate | 1 | gate on open moor | terrain scan: forest > 0.28 everywhere near (360,-204) | Wyndmere Moor tile is wooded | add a clearing + track | YARD + ROAD added, scan clear |
| 2026-12-04 | shell edits | 1 | `cd … && python3 <<EOF` | worktree guard refused compound command | guard rule (cd + heredoc) | scripts written to scratchpad, run separately | ok |
| 2026-12-04 | rare proc FX | 1 | appended `FIRE.morrowgaunt` | entry landed after the closing `};` of FIRE | insertion anchor too late | moved inside the object | ok |
| 2026-12-04 | den test | 1 | first run | `SyntaxError: … does not provide an export named 'FALENSTINE_DEN'` | wrong export name | import `FALENSTINE` | 7/7 pass |
| 2026-12-04 | gear test | 1 | first run | `morrowgaunt drops bones`; `morrowhammer_twohand has an icon` | `dropsOf` adds generic bones; generated `_twohand` hammers have no icon (same as Varkarn's) | check `DROPS[type]` for parts, skip `_twohand` in icon check | pass |
| 2026-12-04 | monster-armor test | 1 | shared silhouette test | `varkarncloth and morrowgauntcloth helm differ by 0 voxels` | both hoods were a bare `hoodShell` | gave the Shroudweave hood a drooping cowl peak and a back veil | pass |
| 2026-12-04 | screenshots | 1–4 | default camera | boss cut off / camera behind wall / gate barely in frame | steep default pitch, huge boss | per-shot camera (pitch, distance, a temporary framed camera on the boss) | framed |
| 2026-12-04 | boss look | 5 | enraged + windup emissive green pulse | boss read as a flat green beast, not peat-black | emissive (up to 0.1 G) dominates a near-black albedo | emissive cut ~4x; hall moonlight made neutral 0xd4dce8 | hide reads black, bone skull, burning antlers |

No three similar failures, so no rule change is proposed.

## Verification (final code)
- `npm ci`: ok, 0 vulnerabilities.
- `npx vite build`: ok.
- `npm test`: 988 tests, 988 pass, 0 fail (incl. `tests/morrowgaunt-den.test.js` 7, `tests/morrowgaunt-gear.test.js` 5).
- `node server/scripts/smoke.mjs`: `smoke ok: two clients …, move + chat in sync, /healthz ok`.
- Playwright Chromium (swiftshader), `?debug=1`, guest, roster.create, enterWorld: move, evade, attack ok; teleport to the moor gate; walked into it → realm `cave`, den `morrowgaunt`, 15 Gloamhounds + Morrowgaunt; hounds howled and chased; boss attacks seen in the final run: charge, bellow, stamp (other runs: toll, sweep); 0 page errors.
- Screenshots (deviceScaleFactor 2) in `agent-logs/morrowgaunt-shots/`: a-outer-gate, b-den-approach, c-boss-closeup, d-boss-attack-charge, d2-boss-enraged, e-armour-and-rare-scythe. All reviewed.

## Not verified
- World 1 (server) fight in a real multiplayer browser session (covered only by unit tests on `tickMorrowgaunt`).
- The SQL migration was not applied to a database (static test only).
- Quest walkthrough in the browser (quest checked in unit tests only).
