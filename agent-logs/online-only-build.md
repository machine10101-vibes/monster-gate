# Online-only build (World 1) — progress and failure log

Task: remove offline play as something a player can reach. Owner's instruction: "let's just get rid
of the offline play all together. Anything we do should always depend on the online server and all
of our adjustments should always make sure that all players are seeing the exact same thing."

Branch: `worktree-agent-a14f365dcdc41030b`, started from `8a43afe`
(`claude/hunter-enchantment-system-dmd2ji`, fast-forwarded). Not pushed, no PR, no deployment, no
live database or Render access used.

## What changed

- Title: "Play as Guest" removed. World picker: "Solo — Offline" removed. Hunter camp world menu:
  "Solo — Offline" removed (lists World 1 only). Settings: "Switch world: World 1 / Solo" is now
  "World: World 1". World 1 sign-in window: "Play solo" is now "Leave hunt". Login-queue window:
  "Play offline" is now "Leave hunt".
- `Game.requireWorldOne()` is the single gate in `enterWorld()` and `start()`: World 1 or sign-in
  (or "World 1 is not open on this build"). It marks the URL `?mmo=1` and `start()` mounts the
  World 1 client, so a plain URL or a remembered `offline` mode goes online.
- `src/net/worldHold.js` (new): while World 1 is not connected the game loop does not call
  `step()`; the world is still drawn behind a card with "Reconnect now" and "Leave hunt", and every
  game window is inert. The hold lifts by itself when the socket is back.
- `lastWorldMode()` reads a stored `offline` as `online`; `rememberWorldMode()` writes `online`
  only; a stale `offline` join marker is dropped. Old browser data is not rewritten or deleted.
- Boot no longer strips `?mmo=1` and remembers `offline` for a signed-out visitor.
- Developer-only: `window.__game.playAsGuest()` works only when `import.meta.env.DEV === true`
  (vite dev server). `?debug=1`, `?mock=1`, `?mockwake=` are dev-server only too, because each of
  them drives a hunt without World 1. The production bundle has `DEV:!1` baked in.
- Friends / party backend is always the World 1 one in production (it used to be picked from the
  boot URL, so a hunter who entered from a plain URL got the offline friends list).
- Not touched: auth, payments, Gate Pass membership rules, saves, cloud sync, local save data,
  monster AI / combat code, server code, `src/entities/remote.js`, `src/net/remoteFx.js`,
  `server/world.js`, `server/protocol.js`. `src/net/worldView.js` was edited only in its
  login-queue / sign-in window code and its two copy constants.

## Iterations

### Iteration 1 — 2026-12-05 (UTC)

Approach: edit worldPlay.js, main.js, index.html, charselect.js, hud.js, worldView.js, mmo.js; add
worldHold.js; then run the suite before touching any test, to see exactly which tests asserted the
old behaviour.

Result: `npm test` 1086 run, 1076 pass, **10 fail** (expected: these asserted solo / guest play).

| Test | Exact error | Root cause | Action |
|---|---|---|---|
| mg-no-guest-entry: "login screen offers local guest play" | `did not match /id="btn-guest"/` | asserted the removed button | rewritten as the online-only suite (8 tests) |
| mg-no-guest-entry: "offline solo mode remains available" | `did not match /id="pick-solo"/` | asserted the removed world | rewritten |
| mg-no-guest-entry: "guest entry stays offline and uses separate local roster" | `did not match /if \(this.wallet\?\.kind === 'guest' && isWorldOnline\(location.search\)\) return/` | the guard now also requires the dev server | rewritten to assert the new guard |
| mg-hud MG-UI-26 | `did not match /Guest or sign in, pick a hunter upright/` | touch hint copy changed to "Sign in, pick a hunter upright" | assertion updated |
| mg-sys "MG-UI title" | `did not match /id="btn-guest"[^>]*>Play as Guest/i` | removed button | now asserts it is absent and that the guest wallet sits behind the dev check |
| mg-theme "MG-UI panels" | same regex | removed button | now asserts it is absent |
| mg-world-play (file) | `SyntaxError: ... does not provide an export named 'WORLD_GUEST_NOTE'` | solo exports removed | imports and assertions rewritten to the online-only behaviour |
| world-view (file) | `does not provide an export named 'AUTH_SOLO_BTN'` | "Play solo" constant removed | assertions rewritten (Leave hunt, no playOffline) |
| mg-character-creation-settings "return-to-character-selection" | `expected to not match /signOut\(/` | **my change, not the test's intent**: the test slices from the first `returnToCharacterSelect()` text, and two new callers above the method made the slice swallow `signOut` | test now slices from the method definition; behaviour unchanged |
| world1-combat "one faulty monster ..." | `did not match /try \{\s*this\.step\(dt, rawMs \/ 1000\);\s*\} catch/` | the loop's step call is now gated by the hold | regex updated to require the gated call inside the same try/catch |

No test was skipped or deleted. Retry reason: tests needed rewriting to the new behaviour.

### Iteration 2 — 2026-12-05 (UTC)

Approach: rewrite the assertions above; add tests for no guest/solo entry, the production path,
remembered `offline`, signed-out, and the hold.

Failure: 2 of my new tests failed on first run.
- `production path ...`: `Expected values to be strictly equal: 2 !== 1` — I counted every
  `playAsGuest(` in main.js, and the method's own doc comment mentions it. Root cause: a careless
  assertion. Fixed to assert that nothing in the page calls it (`this.playAsGuest(` or a listener).
- `a lost connection holds the hunt ...`: `'Back to title' !== 'Leave hunt'` — the rename of the
  button constant had been part of a shell command the sandbox refused, so it never ran. Root
  cause: I did not re-check after the refusal. Re-applied; the button really lands on the hunter
  camp, so "Leave hunt" is the honest label.

Outcome: `npm test` 1139 run, 1139 pass, 0 fail.

Finding during this iteration (not a failure): World 1 itself still words its auth refusal
"Sign in to hunt online. Guests stay solo." (`server/auth.js:210`, `server/world.js:475`). Those
files are auth / off-limits for this task, so the client now strips that sentence before showing
it (`authCopy()` in worldView.js) and still recognises the refusal. The server string should be
changed by whoever owns the server.

### Iteration 3 — browser checks, 2026-12-05 (UTC)

Scripts: `agent-logs/online-only-shots/check-prod.mjs` and `check-dev.mjs` (Playwright, Chromium,
SwiftShader). World 1 in these checks is a local in-memory server from
`server/tests/lib/helpers.js`; nothing live was contacted.

Failures while building the checks:

1. `check-dev.mjs online`, first run — `FAIL held: progress (XP, gold, bag, kills, quests) is
   byte-identical`; diff printed on the second run: `progress.xp: {} -> {"stamina":4.5}`.
   Root cause: the check itself called `player.tryAttack()` from the page console during the
   hold, and a swing grants Stamina XP at once. That is an internal method, not a player input:
   the mouse and keys are read inside `step()`, which the hold does not run, and the HUD's touch
   buttons are inert. Retry: the check now plays through the hold with real input only (W held,
   mouse clicks, Space, Z, V, 1, 2, F, B, M, I, E, Enter, Escape). Outcome: byte-identical, PASS.
   Honest limit: code that calls game methods directly (a console, a script) is not stopped by
   the hold; a player's inputs are.
2. `check-dev.mjs account`, first run — `FAIL no session token: start() opens sign-in and no hunt
   starts {"started":false,"title":true,"form":false,...}`. Root cause: my harness keeps a fake
   signed-in email wallet while removing the token, and the existing `openAccount()` hides the
   form whenever a wallet is signed in (the title then shows "Signed in as ..." and Sign out).
   That is unchanged account code and a state the real app does not produce (signing out clears
   the wallet with the token). Retry: the check asserts what matters (no hunt, title screens up,
   URL not marked); the real signed-out visitor is covered by check-prod.mjs. Outcome: PASS.
3. Final `npm test` after a late edit — 1 fail: `Character Select World 1 entry sets the MMO URL
   flag before starting the hunt` (`entry.indexOf('onlineSearch(search)') <
   entry.indexOf('await this.enterWorld(char)')` false). Root cause: my developer-guest branch at
   the top of `enterWorldOneHunt` put an `await this.enterWorld(char)` before the URL mark.
   Fix: that branch returns the call directly. Outcome: 1139 / 1139.

## Verification (all run on the final code)

| Check | Result |
|---|---|
| `npx vite build` | exit 0. Bundle has `playAsGuest(){return!a0()||...` with `a0` reading `{...DEV:!1,MODE:"production",PROD:!0...}` |
| `npm test` | 1139 tests, 1139 pass, 0 fail, 0 skipped (baseline before the change: 1134 pass) |
| `node server/scripts/smoke.mjs` | `smoke ok: two clients on :33943, move + chat in sync, /healthz ok` |
| `npm run test:persistence` | not run: persistence code is not touched by this change |
| (a) production build, `vite preview` | 11 / 11 PASS: title has only Create an account / Sign in with email / Log in with Klever; no guest or solo control or copy in the DOM; `window.__game.playAsGuest()` returns false and changes nothing; a guest session forced into `g.wallet` cannot `enterWorld()` or `start()`; a remembered `offline` mode starts nothing; signed out on `?mmo=1` stays on sign-in with the URL intact; `?debug=1&mock=1&mockwake=5&unlock=1` do nothing; 0 page errors |
| (b) dev server + local World 1 | 13 / 13 PASS: joined (`worldView.status` online, pill online); server closed -> card "Connection lost / Reconnecting to World 1. Your hunt is held ..." with Reconnect now and Leave hunt; for 9 s of real input the game clock (1.404 -> 1.404), hunter position, monsters and the whole progress blob did not change; HUD and panels inert; server restarted on the same port -> hold lifted and the game stepped again; server closed again -> Leave hunt -> hunter camp; 0 page errors |
| (b2) account path through `start()` (harness wallet, see limit below) | 4 / 4 PASS: no token -> no hunt, title screens; with token, a plain URL plus remembered `offline` became `?...&mmo=1`, held until World 1 answered, then online as a non-guest; 0 page errors |
| (c) dev entry | 6 / 6 PASS: `?debug=1` + `playAsGuest()` under the vite dev server starts a local hunt, not held; walked 72,72.5 -> 71.29,70.31; one attack swing; 0 page errors |

Screenshots (deviceScaleFactor 2) in `agent-logs/online-only-shots/`:
`prod-title-signed-out.png`, `prod-signin-form.png`, `dev-online-joined.png`,
`dev-online-held.png`, `dev-online-resumed.png`, `dev-online-left.png`,
`dev-account-no-token-signin.png`, `dev-account-joined.png`, `dev-local-hunt.png`.

## Not verified

- The real sign-in -> Gate Pass -> hunter camp -> World 1 path in a browser. Supabase and the
  membership service are not reachable from this sandbox, so (b2) swaps in an email wallet with the
  membership gate already passed and binds the character by hand; `start()` onward is the real
  code. `enterWorld()`'s own call to `requireWorldOne()` is covered by unit assertions and by the
  production "forced guest" check, not by a real signed-in browser run.
- The production friends / party backend change (always the World 1 backend) was not exercised in
  a browser: the dev server keeps the URL-based choice so local hunts keep the offline list.
- Phones / touch layout of the hold card (checked at 640x360 and by CSS only).
- Nothing was deployed; the live World 1 was not contacted.

## Open points for the owner

1. People who only ever played as a guest: their saves stay in browser storage untouched, but no
   screen reads them any more. They need an account, and nothing imports a guest save into one.
2. World 1 needs the Gate Pass (`ensureMembership` runs before every entry, unchanged), so the
   whole game now sits behind sign-in plus the paid pass. There is no free way to try it.
3. A build without `MG_WORLD_URL` / `VITE_WORLD_URL` cannot enter the world at all ("World 1 is
   not open on this build").
4. If World 1 is down, nobody plays. The hold is the only screen until it is back.
5. World 1 still sends "Sign in to hunt online. Guests stay solo." (`server/auth.js`,
   `server/world.js`). The client hides the second sentence; the server text should be changed.
6. `?debug=1`, `?mock=1`, `?mockwake=` no longer work on the live site (dev server only).
7. "Leave hunt" on the hold card goes to the hunter camp (hunter saved as held). From the camp,
   Back signs out to the title.

## Reflection (proposal, not applied)

Three of this task's failures were tests that slice `src/main.js` by the first occurrence of a
method name (`indexOf('returnToCharacterSelect()')`, `indexOf('async enterWorldOneHunt')`), which
break when a new caller or branch is added above. Proposal: such tests should slice from the
method definition (`'  name() {'`). Needs human approval before it becomes a rule.
