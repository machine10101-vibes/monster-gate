# World 1 combat verification — 2026-11-29

Sequential Implementer -> Tester, iteration 3, base a378834d.

| Check | Observed result |
|---|---|
| npm test | 630 passed, 0 failed, 0 skipped; exit 0 |
| Focused combat/math/client/world integration | 69 passed, 0 failed; exit 0 |
| npm run test:persistence | 41 passed, 0 failed; exit 0 |
| npm run build | Exit 0; existing ineffective dynamic import warnings only |
| node server/scripts/smoke.mjs | Two clients, movement/chat sync and /healthz pass |
| Local Chromium headless-shell gameplay | Boot/render, keyboard movement, attack, evade, duplicate lethal frames -> one faint/town return, Mira dialogue/quest step pass; zero page errors |
| git diff --check | Pass |

Browser observed movement from [72,3,73] to [71.8895,3,72.6192]. Attack state with ID 1; evade state roll. After monster_hit hp=0, actual Player.die/Game.onPlayerDeath timer returned to approximately [72,3,73], HP 20/20 and faint overlay hidden. Mira dialogue advanced restless to step 1 with two journal pages. The separate WebSocket integration proves server accepts HP 20 and position (72,73) after 2800ms, with enemies left at the death location.

Reproduction: set PUPPETEER_MODULE to the installed Puppeteer ES module, then run node tools/combat-browser-smoke.mjs. It uses a disposable local guest profile and local Vite server, not production credentials. Local visual review confirmed rendered town/player/HUD; screenshots are captured by the harness.

Boundary: browser smoke is local guest gameplay with real client handling of an injected authoritative lethal frame; server tests use real WebSockets and mock authentication. This is not a claim of authenticated production multiplayer play. Release verification must separately confirm deployed client build/assets and Render commit.

Reflection proposal (not applied to rules): require t.after server cleanup and explicit injected combat RNG in network damage fixtures, and wait for observable gameplay changes rather than fixed wall-clock sleeps in software-rendered smoke tests. Evidence: deterministic-roll fixture and one-second input timing failures recorded in failures.md. Verify by running both suites repeatedly without hanging servers.
