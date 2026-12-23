# 2026-12-23 — Arrows back from bodies, checked with crossbows

- Request: "check the arrows back with a crossbow". A check only: no game code changed.
- Two signed-in browsers on a local World 1 server, on main `a8aa39ca`: the Scalebound crossbow (`budgecrossbow`, with the punch-through talent) and the pistol-style `buccaneergun`.
- Every arrow spent was counted by the server (4 of 4 for each hunter). A bolt that went through two slimes hurt both and counted once, for the first.
- Each hunter found only their own arrows and took them: 4 shot, 2 back; 5 shot, 2 back. World 1 paid them within 0.4 s. A reconnect left the count at 37. No page errors.
- By data, 16 of the 17 crossbows shoot arrows; `grandcrossbow` fires water bolts, uses no arrows and gives none back.
- Failures on the way, all in the check script: the talent was set in the wrong field (`learned`, not `weapons`), and two runs were too slow to read the count after looting (`36 -> 36`). Drawing was turned off between pictures and the count waited for; server payouts were recorded to be sure.
- Not checked: the live site, a real device.
- Status: log only, on `claude/confident-gates-ox402l`, not merged.
