# Monster Gate — Open Beta Readiness Audit

**Auditor:** MG Developer #1 (client, UI, visuals, balance)  
**Target:** Open beta, 1 January 2027 00:00 PT  
**Live:** https://monstergate.online · World 1 `wss://monster-gate-world-1.onrender.com`  
**Source:** `main` at `f049dbba` (Crafting work animations, new arrowhead, and Budge Dragons at double resolution, #482)  
**Date:** 2026-12-08 UTC

This is a client-side inventory of every live mechanic. Server, protocol, and persistence findings are listed for MG Servers and MG Developer #2; this audit does not change those files.

## Verification on this commit

| Check | Result | Evidence |
| --- | --- | --- |
| `npm test -- --test-force-exit` | **1510 pass / 0 fail** | ~96 s, Node 22.23.5 |
| `npm run build` | **ok** in 1.09 s | Vite production; `dist/assets/index-Dhdyz8yU.js` ~2.0 MB gz 697 kB; `monsters-CGxQWLTB.js` ~2.7 MB gz 858 kB |
| `node server/scripts/smoke.mjs` | **not run** | Server smoke is MG Servers; this audit does not start World 1. Recorded as a gap, not a pass. |
| Browser core loop | **not run on this commit** | No production publish. Landing-page and client-fix PRs will include screenshots. |

Chunk warnings: two game chunks exceed 1200 kB; ineffective dynamic imports for `membership.js`, `cloud.js`, `account.js`, `remote.js`. Open-beta risk is first-load time on low-end laptops and phones (P1, client + build).

---

## Owners

| Tag | Who |
| --- | --- |
| **client** | MG Developer #1 — this audit |
| **server** | MG Servers — `server/`, `PROTOCOL.md`, `src/net/mmo.js` (except isolated cosmetic `shot`) |
| **persist** | MG Developer #2 — `saveio.js`, `savebridge.js`, `tools/mg-save-bridge`, `server/persistence`, `supabase/` |

Severity: **P0** blocks a public beta; **P1** should ship before 1 Jan; **P2** polish; **P3** later.

---

## System inventory

### Combat (melee, skills, evade, shield, targeting)

| | |
| --- | --- |
| **Status** | **Partial** |
| **Owner** | client (feel/FX) · server (World 1 authority) |
| **Severity** | P1 |

**What works.** Solo combat is complete: swing, miss chance vs monster level, armor, crits, combos, shield, evade, skills, DoT, enchant procs (`src/main.js` `strikeMonster` ~4431; `src/data/combatStats.js`; `src/entities/player.js`). World 1 routes landed hits through `mmo.attackMonster` when the monster is server-authoritative. Hold overlay stops the sim while disconnected (`src/net/worldHold.js`). Fainted hunters are blocked from most actions (recent #478–#481). Colosseum PvP is server-authoritative.

**Gaps.**

- Client-spawned roamers (slimes, boars, wraiths, Budge Dragons) can still take local hits on World 1 if they were not matched to a server id (`strikeMonster` 4487–4491). Kill gold/drops are correctly withheld, but the hunter sees a private fight. **P0, client** — see monsters/spawns.
- Hit impact FX and hit sound are not distance-gated. Damage numbers use `DAMAGE_TEXT_RANGE = 45` (`src/entities/monsters.js:49, 439, 573`); `playServerHitFx` (470–489) and `takeHit` impact (434) always fire. Far-off fights strobe and play sound. **P1, client**.
- Enchant combat authority on World 1 is tracked in open PR **#459** (do not touch). Until that merges, worn enchantments may not match solo. **P1, server**.
- Cosmetic remote projectiles for bow/crossbow/wand/staff (`shot` frames) are allowed in `mmo.js` but not implemented. Other hunters’ shots are pose-only. **P2, client** (isolated `shot` send/receive only).

**Tests.** `tests/combat-math.test.js`, `tests/attack-combos.test.js`, `tests/hunt-feel.test.js`, `tests/mmo-online-vis.test.js`, `tests/hunter-sound.test.js`, `server/tests/*.test.js`.

---

### Monsters / spawns / AI

| | |
| --- | --- |
| **Status** | **Broken on World 1** (client roamers) · complete in solo |
| **Owner** | client (cull, visuals) · server (authoritative spawns) |
| **Severity** | **P0** |

**What works.** Catalog of field, jungle, desert, arctic, keep, den, and boss monsters with type-specific AI. World 1 `syncAuthoritativeMonsters` / `dropLocalOnlyMonsters` (`src/net/mmo.js:1040–1094`) adopt or drop unmatched locals **after** a snapshot (`entitiesSeen`). Chickens are not refilled while `worldCombatLive` (`src/entities/monsters.js:2422–2424`). Debug tank spawn is offline-only.

**Broken.**

1. `Spawner.populate()` still plants fixed slimes, voidslimes, wraiths, boars, and a Budge Dragon at world boot (`monsters.js:2280–2292`) and again on delayed wake (`main.js:781`) and guest session-end (`main.js:4682`).
2. `cullLocalOnlineMobs` (`monsters.js:2342–2348`) only removes `region` packs and `LOCAL_ONLY_ONLINE` types (`tiger`, `raptor`, `pirate`, `sandworm`, …). **Slime, boar, wraith, voidslime, budgedragon, chicken are not in that set.**
3. `_culledWorld` is sticky: first live tick sets it, later reconnects no-op. `entitiesSeen` is also not reset on `openSocket` (`mmo.js:487–488` sets `you = null` only).
4. While the socket is down, `worldCombatLive` is false, so `update()` resumes client fill (orcs, yetis, jungle, desert, roamers) unless the hold actually stops the step. Hold is supposed to freeze the sim; a missed hold still respawns private mobs.

**Never in solo:** `worldCombatLive` requires `mmo.ws.readyState === 1` and `you.guest === false`. Guests and vite local hunts must keep client spawns.

**Repro.** Sign in, enter World 1, stand at Oakhollow gate: client slimes/boars/wraiths/Budge still walk until a snapshot matches them within 18 units. Disconnect and reconnect: `_culledWorld` stays true so a second cull never runs.

**Tests today.** `tests/mmo-online-vis.test.js` and `tests/shared-world-view.test.js` only assert that `cullLocalOnlineMobs` is *called*, not that roamers are removed or that cull re-runs on reconnect.

---

### Damage and balance

| | |
| --- | --- |
| **Status** | **Partial** |
| **Owner** | client (tables, HUD) · server (live combat numbers) |
| **Severity** | P1 |

Shared combat math lives in `src/data/combatStats.js` (`hitChance`, `defenseReduction`, `monsterHp` ×1.5, hunter level from five combat stats). Metal ladder is documented in `docs/BALANCE.md`. Admin dashboard can override numbers (`src/admin/balance.js`). Progression XP curve is 15% slower than the old table (`docs/progression-tuning.md`).

Open admin PR **#460** (balance holes on the dashboard) — do not touch. Open **#462** (combat-feel tightening).

**Gap.** No published “time-to-kill / time-to-level 10 / first den” target for a new hunter on World 1. Class trainers (`src/data/oakTrainerQuests.js`) give a first hour, but drop rates vs Gate Pass length (10-day trial) are unreviewed for beta. **P1, client** for a written pacing sheet; **P2** for live telemetry (none exists, by design — analytics-free).

---

### Skills / abilities

| | |
| --- | --- |
| **Status** | **Complete** (solo) · **Partial** (World 1 sync of buffs) |
| **Owner** | client · server (skill damage on World 1) |
| **Severity** | P2 |

Five classes (warrior, ranger, mage, paladin, rogue) with trainer skills, talent trees, hotbar of five skills (`src/data/skills.js`, `src/ui/skillHotbar.js`, `src/systems/skillcast.js`). Temporary client skill buffs are documented as outside server authority (combat-stat audit 2026-12-04). That is acceptable for beta if called out; a hunter’s screen can disagree with others on Shatter / Bloodthirst numbers. **P2, server**.

---

### Gear / inventory / equipment

| | |
| --- | --- |
| **Status** | **Complete** |
| **Owner** | client (UI, local bag) · persist (cloud roster) · server (gear report) |
| **Severity** | P2 |

40-slot bag, storage crate (10 tabs), equipment paper doll, hotbar, drop-to-ground, unsellable starter knife, quest-owed gear (`journal.owedGear`). World 1 `sendGearReport` (`main.js:2771+`). Bag UX tests: `tests/mg-bag.test.js`.

**Gap.** Gear report can lag a join, so other hunters briefly see a stale loadout (noted in `agent-logs/progress.md` 2026-12). **P2, server**.

---

### Crafting (smithing, forge, fletching, cooking)

| | |
| --- | --- |
| **Status** | **Complete** |
| **Owner** | client |
| **Severity** | P3 |

Bram’s smithy, forge, fletching, cooking on campfires, work poses just landed in #482 (`src/systems/craftWork.js`). Menus close-safe; fainting cancels in-progress bars. Tests: `tests/craft-work.test.js`, `tests/fletching.test.js`, `tests/forge-menu.test.js`.

---

### Gathering (mine, chop, fish, firemaking)

| | |
| --- | --- |
| **Status** | **Complete** (client) · **Partial** (World 1 node authority) |
| **Owner** | client (FX, tools) · server (shared nodes) · persist (goods + XP) |
| **Severity** | P1 (server) |

Client gathering is full (`src/systems/gather.js`). World 1 gathering is server-owned; persistence credits goods/XP (`agent-logs/progress.md` 2026-11-26). Open PR **#375** (gather increment, SIGTERM save order) is MG Developer #2 — do not touch.

Fishing on World 1 requires the Tide Ledger tool the catch asks for. Den/Rift/Colosseum nodes cannot be worked from outside.

---

### Enchanting / disenchant

| | |
| --- | --- |
| **Status** | **Partial** |
| **Owner** | client (UI, solo combat) · server (World 1 combat) |
| **Severity** | P1 |

Trainer, essence costs, apply/disenchant UI (`src/ui/enchanting.js`, `src/systems/enchanting.js`). Open PR **#459** “Honor worn enchantments in World 1 combat” — until merged, World 1 combat may ignore worn enchants. **P1, server**.

---

### Quests / NPCs

| | |
| --- | --- |
| **Status** | **Complete** as a loop · **Partial** as onboarding |
| **Owner** | client |
| **Severity** | P1 (onboarding) |

Story acts 1–10, class trainer lines from Oakhollow → Gilantre → Falenstine (`src/data/oakTrainerQuests.js`, `src/data/story/`), guild board, journal (`src/systems/journal.js`, `src/ui/journal.js`). NPCs talk with F; nameplates, quest bangs.

**Gap for open beta.** There is no first-run overlay (move, attack, evade, open bag, talk). New hunters are dropped at Oakhollow with a class quest if they talk to Mira / Garrick. Browser MMOs that keep day-1 retention ship a 60–90 s scripted tutorial *and* a skip. **P1, client**.

---

### Economy / gold / shops

| | |
| --- | --- |
| **Status** | **Complete** |
| **Owner** | client (shops, gold HUD) · server (market, exchange, trade) |
| **Severity** | P2 |

Lira (alchemy), Dalla (market), exchange, player trade, corpse loot, ground stacks, bounties. World 1 market is server-authoritative. Gold is a purse integer (`goldAmount` in `progress.js`).

**Gap.** No reported-player / scam-trade UX. Trade is proximity-gated and refuses fainted partners (recent passes). **P2**.

---

### Leveling / XP

| | |
| --- | --- |
| **Status** | **Complete** |
| **Owner** | client · persist · server (kill XP on World 1) |
| **Severity** | P2 |

Nine gathering skills + five combat stats; hunter level derived (`hunterLevel`). Talent-point grant: 2 on class pick + 1 per Hunter level past 1 (`skillPointsEarned` in `src/data/talents.js`); kills grant none. Party kill XP splits with 8% group bonus. Cloud rollback guard compares XP (`huntGuardPrint`) but **ignores gold, inventory, and gear** — see Saves.

---

### PvP (Colosseum)

| | |
| --- | --- |
| **Status** | **Complete** as a slice |
| **Owner** | server (matches, Elo) · client (board UI, arena) |
| **Severity** | P2 |

Gilantre Colosseum 1v1 / 2v2 / 3v3, ready checks, Elo (`src/data/pvpRank.js`, `src/world/colosseum.js`, `server/pvp.js`). Rank letters F–S are display-only. Open PR **#484** (keep a team fighting when one hunter drops) — server.

---

### World map / zones / travel / teleports

| | |
| --- | --- |
| **Status** | **Complete** |
| **Owner** | client |
| **Severity** | P2 |

~100 tiles, continents, dens, Rift (from Friends, not the old meadow waygate), town teleport arches, Teleportation Tome (home to Oakhollow; staff can pick any portal) (`src/ui/teleport.js`, `src/ui/worldmap.js`, `src/data/portals.js`). Casindora voyage. Fishing charter.

README still describes the old Oakhollow waygate host/join (4-character code). That copy is stale vs #478+ (“Oakhollow waygate portal removed”). **P2, client** (docs).

---

### UI / HUD / menus / settings

| | |
| --- | --- |
| **Status** | **Partial** |
| **Owner** | client |
| **Severity** | P1 |

HUD: vitals, quest chip, minimap, hotbar, skill bubbles, menus, Options (audio, graphics Low/Med/High, strafe, hotbar locks, keybinds, account). Touch stick + fight buttons. Photo mode. Reduced-motion CSS in several sheets.

**Gaps.**

- **MG-UI-53** Debug “Spawn tank” lives only on Options → Testing → Debug, and that page is hidden unless `game.debug && !game.mmo && !game.worldView` (`src/ui/options.js:223`). On mobile the Testing group label is `display: none` and Debug is last in a horizontal scroller (`options.css:561–563`). Vite-dev `?debug=1` local hunts can miss the control. Production ignores `?debug=1`. **P1, client**.
- Monster HP nameplates persist when the mesh is hidden (other realm / den) because `Monster.update` returns before `removePlate` (`monsters.js:853–857` vs animate `1997–2001`). Teleport can leave a stale bar. **P1, client**.
- No in-game **bug report** path (no form, no mailto, no Discord link). **P1, client** (needs Brandon: where reports go).
- No Terms of Service or Privacy Policy links on title, Options, or `index.html`. **P1, client** (needs Brandon: legal URLs).
- Default graphics is **High** on every device (`src/engine/quality.js:6–9, 51–53`). Survival budget only applies after a crash-restart. Low-end laptops and phones boot High (shadow 3072, dpr 2, viewFar 150). First-load already ~2 MB + 2.7 MB monster chunk. **P0/P1, client**.
- Accessibility: many `aria-*` labels on HUD and Gate Pass; no global keyboard trap review; `user-scalable=no` on the viewport (`index.html:75`) blocks pinch-zoom. Contrast is gold-on-dark (theme). **P1** for a skip-link + focus order on title/account; **P2** for full a11y.

---

### Audio

| | |
| --- | --- |
| **Status** | **Complete** |
| **Owner** | client |
| **Severity** | P2 |

Procedural SFX (`src/engine/audio.js`), master volume, mute, unlock-on-gesture. No music bed. Far-off hits are not distance-gated (see Combat). `audio.quiet` exists but is not wired to monster distance in `playServerHitFx`.

---

### Login / guest flow / world picker

| | |
| --- | --- |
| **Status** | **Complete** for the current product rule |
| **Owner** | client |
| **Severity** | P1 (prelaunch gate) / P2 (copy) |

Production is **online-only**. Title offers Create account, Sign in with email, Log in with Klever (`index.html:297–301`). World picker `show: force || signedIn` (`src/net/worldPlay.js:465`) — **guests never see Choose a world**; they cannot play production at all. Vite `playAsGuest()` is developer-only (`main.js:1503–1523`). After sign-in: character camp, then Choose world / World 1. Gate Pass (`ensureMembership`) blocks world entry without `status.active` (`src/wallet/membership.js:184–199`).

Picker-after-login is already the rule. Guest solo is correctly refused in production.

**Prelaunch (Brandon, 2026-12-08).** Until 1 Jan 2027 the public root should be a landing page, not the title screen. Entry is the existing Gate Pass: after login, `status.active` → enter; else restyle `openPayWindow` (redeem `{ op: 'redeem', code }`). **No new backend, no grandfather flag.** One `PRELAUNCH_GATE` flag. Tracked as a separate client PR after this document.

---

### Saves (client side)

| | |
| --- | --- |
| **Status** | **Partial / Broken on several save-safety paths** |
| **Owner** | client (queue, 409 handling, logout UX) · persist (guard, hunter function) |
| **Severity** | **P0** |

Local: `Roster` + `Progress` in `localStorage`. Cloud: email sessions only, `schedulePush` / `flushCloud` (`src/wallet/cloud.js`). Autosave 30 s. Hide / pagehide capture locally then `scheduleAccountSave({ force: true })` (`main.js:2168–2189`).

**P0 defects.**

1. **HTTP 409 treated as progress regression too broadly.** `pushEmailHunt` (`src/wallet/account.js:536–547`) sets `protected` if `local savedAt >= remote savedAt`, not only when `code === 'account_progress_regressed'`, `protected === true`, or the exact guard message (`This hunt would lose progress already stored on the account.`). `isAccountProgressRegressed` (`cloud.js:61–67`) repeats the timestamp heuristic. A concurrent write can freeze the hunt as “refused”. **Fix:** refuse only on those three signals; otherwise merge + retry.

2. **Logout with unsaved / refused hunt.** `signOut` (`main.js:1807–1829`) toasts and sets `confirmed = true` on `cloudConflict` / `saveRegressedTold`, then `resetRefusedSave` **deletes** the local refused copy (`main.js:1852`). There is no blocking confirm, and the next login is not offered the local hunt. **Fix:** `window.confirm` (or in-game modal) before leaving; keep `mg-cloud-refused:${owner}` (already stores `data`); offer restore after `syncHunt`.

3. **`flushCloud` never uses fetch `keepalive`.** `pushHunt(job.session, job.data, false)` (`cloud.js:374`). Hide / pagehide saves can be cancelled by the browser. `guildPost` already accepts `keepalive` (`cloud.js:246–251`). **Fix:** pass `keepalive: true` on hide/pagehide flushes.

4. **MG-SYS-13.** `huntGuardPrint` (`cloud.js:40–58`) hashes xp, kills, rank, class, learned, crafted, portals. **Gold, goods, stock, armor, weapon, materials are ignored.** After a refused save, looting gold or swapping gear does not unlock a retry; only XP/kills/rank/skills do. Position is correctly ignored (pose ticks must not retry). **Fix:** include gold / inventory / gear; keep ignoring `hunter.x/z`.

5. **MG-SYS-14.** `scheduleAccountSave` returns immediately when `cloudSyncing || cloudConflict` (`main.js:920`), including `force: true` from hide. Local `captureHunter` + `roster.save()` still run; the cloud push does not. Closing the tab during a conflict or first sync can drop the cloud write. **Fix:** force hide/pagehide pushes still call `schedulePush` (the refused-print gate already drops identical payloads).

Open PR **#375** (MG Developer #2 save fixes) — do not touch that branch.

**Tests.** `tests/mg-save-queue.test.js`, `tests/logout-save-order.test.js`, `tests/mg-save-protection.test.js`. They currently *encode* some of the buggy 409/logout behavior and will need to change with the fix PR.

---

### Online multiplayer visuals

| | |
| --- | --- |
| **Status** | **Partial** |
| **Owner** | client (`worldView`, remotes, FX) · server (delta) |
| **Severity** | P2 |

Remote hunters interpolate (`src/entities/remote.js`), combat pose, gather FX, cosmetic skill FX (`src/net/remoteFx.js`). Same-view work is extensively tested (`tests/gather-same-view.test.js`, `agent-logs/same-view-shots/`). Missing: remote bow/staff projectiles (`shot`). Nameplates and chat bubbles have HUD cull (MG-UI-29…39).

---

### Performance (low-end laptop / mobile)

| | |
| --- | --- |
| **Status** | **Partial** |
| **Owner** | client |
| **Severity** | **P1** (P0 if iPad/low-RAM still OOM on boot) |

Quality presets exist. Default is High. iPad/tablet `safeBoot` parks tiles and delays ambient (`main.js:669–675`). Crash-restart forces Low (`survivalBudget`). Historical OOM: world gen ~1.6–2 GB peak (`agent-logs/progress.md`). Monster + index chunks ~4.7 MB uncompressed.

**Needs before beta.** Detect GPU/RAM (or first-frame ms) and start Medium/Low without waiting for a crash. Do not download the 2.7 MB monster catalog on the marketing page (landing lazy-load). Cap particle/hit FX (45 u). Offer “Reduce motion” in Settings, not only `prefers-reduced-motion`.

---

### Error / disconnect handling

| | |
| --- | --- |
| **Status** | **Complete** for World 1 transport · **Partial** for client crashes |
| **Owner** | client · server (`/client-error`) |
| **Severity** | P1 |

World hold card: Reconnect now / Leave hunt (`src/net/worldHold.js`). Replaced-session (other device) does not auto-reconnect. Auth expiry returns to sign-in with local hunt intact. GL fail panel (`src/ui/glFail.js`). Load faults POST to World 1 `/client-error` (`main.js:sendLoadFault`, `reportFault`). **No `window.onerror` / `unhandledrejection` hook** after the hunt starts — in-world exceptions toast once (`reportFault`) but are not sent unless they happen during loading. **P1, client** (analytics-free: message + stack slice + UA + build id, already the load-fault shape).

---

### Bug-report path

| | |
| --- | --- |
| **Status** | **Missing** |
| **Owner** | client (UI) · Brandon (inbox / Discord) |
| **Severity** | **P1** |

No Settings row, no title link, no screenshot attach. Testers currently have no in-product way to file a client bug. Open beta without this dumps reports into DMs.

---

### Accessibility basics

| | |
| --- | --- |
| **Status** | **Partial** |
| **Owner** | client |
| **Severity** | P1 |

Present: `lang="en"`, many `aria-label` / `role="meter"` / modal `aria-modal`, reduced-motion on boot clip and some CSS, focusable menus. Missing: skip to content, visible focus on canvas-first UI, scalable text (`user-scalable=no`), color-only quest bangs, no captions (no voice acting). Minimum for beta: skip link, restore pinch-zoom or a text-size control, focus the Sign in button on title.

---

### Analytics-free crash logging

| | |
| --- | --- |
| **Status** | **Partial** |
| **Owner** | client (send) · server (log `/client-error`) |
| **Severity** | P1 |

Load-time stacks already go to World 1 logs, no third-party analytics. Extend the same POST to `window.onerror` / `unhandledrejection` with the existing 300/2500 char caps. Do not add GA/Sentry.

---

### Terms / privacy

| | |
| --- | --- |
| **Status** | **Missing** |
| **Owner** | client (links) · Brandon (legal text) |
| **Severity** | **P1** (often legally P0 for a public account game) |

No links in `index.html`, title, or Gate Pass. Email/password accounts + wallet addresses + chat need a privacy policy and ToS before open beta. **Blocked on Brandon** for URLs (or “use placeholder pages”).

---

## Browser MMO open-beta checklist (research)

What a public browser MMO usually ships on day 1, mapped to Monster Gate:

| Need | MG today | Gap |
| --- | --- | --- |
| First-run tutorial + skip | Class trainer quests only | Scripted 60–90 s overlay |
| Settings (graphics, audio, keys) | Yes | Default High; no Reduce motion toggle |
| Low-end / mobile perf | safeBoot + crash Low | Start Medium/Low; split landing vs game |
| Disconnect / reconnect | Hold card | OK |
| Bug report | None | Settings + mailto/Discord |
| A11y basics | Partial | Skip link, zoom, focus |
| Pacing for a 10-day pass | Unreviewed | Written TTK / first-den targets |
| Crash log, no analytics | Load only | Runtime `onerror` |
| ToS / privacy | None | Links + Brandon copy |
| Queue / capacity | Render Starter World 1 (no sleep since 2026-12-08) | Done; watch capacity on Jan 1 |
| Chat moderation | Block / ignore exist | Report player **server** |
| Character delete / restore | 14-day restore | OK |
| Prelaunch waitlist + pass | Gate Pass exists | Landing page + PRELAUNCH flag (next PR) |
| Age gate | None | Brandon decision |

Render constraint: free web services spin down after 15 minutes of inactivity. **Resolved 2026-12-08:** World 1 moved to the paid Starter plan (`0.5c-512mb`), which never sleeps. The GitHub keep-awake workflow was removed because GitHub ran it only every 10 to 17 hours; the Supabase pg_cron ping (every 5 minutes) stays as a health record.

---

## Known open items (this owner) — priority order

| ID | Item | Sev | Plan |
| --- | --- | --- | --- |
| — | Prelaunch landing + Gate Pass restyle (`PRELAUNCH_GATE`) | P0 product | Separate PR after this doc (Brandon 2026-12-08) |
| cull | Cull client roamers on World 1; re-run every reconnect; never in solo | P0 | `cullLocalOnlineMobs` + reset `_culledWorld` |
| save-409 | 409 is refused only on code / protected / exact guard message | P0 | `account.js` + `cloud.js` |
| save-logout | Blocking confirm; keep local copy; offer at next login | P0 | `main.js` signOut + restore |
| save-keepalive | `flushCloud` keepalive on hide | P0 | `cloud.js` |
| HP/FX | Hide monster bars off-view / lost entity / teleport; FX+sound ≤ 45 u | P1 | `monsters.js` + `hud.js` |
| MG-SYS-13 | `huntGuardPrint` include gold / inventory / gear; still ignore pose | P1 | `cloud.js` |
| MG-SYS-14 | Forced hide save not skipped during sync/conflict | P1 | `main.js` `scheduleAccountSave` |
| MG-UI-53 | Debug Spawn tank actually visible in debug local hunts | P1 | `options.js` |
| perf | Do not default High on phones; lazy-load game off landing | P1 | quality + landing split |
| legal | ToS / privacy / bug-report links | P1 | blocked on Brandon URLs |
| tutorial | First-run overlay | P1 | after landing |

Each code fix is a small PR against `main`, with tests, `npm test` + `npm run build` green. Do not merge; do not publish gh-pages.

---

## Remaining P0 / P1 by owner (this audit)

### Client (MG Developer #1) — this team

See table above. Landing page is first product P0 after this document.

### MG Servers

| Item | Sev | Notes |
| --- | --- | --- |
| World 1 capacity for the Jan 1 spike | P1 | Sleep fixed (Starter plan since 12-08); watch CPU/RAM at 40 players |
| Enchant combat authority | P1 | Open PR #459 |
| Gather increment / SIGTERM order | P1 | Coupled with #375 (persist) |
| Chat report / mute tools beyond ignore | P1 | Moderation for open beta |
| `/client-error` rate limit + no PII | P1 | Client will send more stacks |
| Remote `shot` protocol (optional) | P2 | Client may send `{type:'shot',...}` throttled 150 ms |
| Party/Rift/Colosseum remaining seams | P2 | Several mechanics PRs already in flight (#476, #484, #463) |

**Do not edit** `server/`, `PROTOCOL.md`, `src/net/mmo.js` (except isolated `shot`), or `mg-servers/*` branches.

### MG Developer #2 (persistence)

| Item | Sev | Notes |
| --- | --- | --- |
| Open PR #375 gather increment, SIGTERM save, crafted-item rollback false positives | P0/P1 | Do not touch that branch |
| Waitlist email storage for the landing form | P1 | Client will ship an adapter with a TODO; persist owns the table |
| Account save guard vs gold/inventory (if the DB predicate also ignores them) | P1 | Client print will include those fields; confirm the SQL guard agrees |
| No new membership / grandfather columns | — | Brandon: existing `memberships.expires_at` is the gate |

**Do not edit** `saveio.js`, `savebridge.js`, `tools/mg-save-bridge`, `server/persistence`, `supabase/migrations`, `supabase/functions`.

---

## Needs Brandon

1. **Merge and publish** — no agent merges or publishes gh-pages.
2. **Legal URLs** for Terms and Privacy (or approval to ship placeholder pages).
3. **Bug-report destination** — email, Discord, GitHub issues?
4. ~~**World 1 hosting plan** for 1 Jan~~ Decided: Starter plan since 2026-12-08.
5. **Landing copy and trailer** — MG Social will drop final media in Drive; placeholders ship now.
6. **Gate Pass inventory** — enough 10-day codes for closed testers before 1 Jan; guild master issues them in Admin → Passes (`src/admin/view.js`).
7. **Open PRs not to rebase onto:** #375, #457, #459, #465 (and `mg-servers/*`). If they merge, rebase client branches on `main`.
8. **Default graphics** — confirm we may start new devices on Medium instead of High.
9. **Age / region** — COPPA, GDPR age gate: ship or defer?

---

## Open PRs this audit must not touch

| PR | Why |
| --- | --- |
| #375 | MG Developer #2 save-fixes |
| #457 | (listed by owner; not in the current open-PR page snapshot — still forbidden) |
| #459 | Enchant authority, server |
| #465 | (same) |
| `mg-servers/*` | Server team |

Recent open PRs that may land underfoot: #483, #484, #476, #474, #463, #462, #460. Rebase on `main` if they merge.

---

## Reflection (critic)

Last failures in `agent-logs/failures.md` cluster on (1) source-grep tests tied to HUD markup that moved, (2) sandbox renderer OOM, (3) save-guard treating talent reworks as XP rollback. Concrete improvement for this workstream: **every save-safety test must drive `pushEmailHunt` / `flushCloud` with a scripted 409 body**, not only regex the source, so a timestamp heuristic cannot land again.

---

*End of audit. Next client deliverable: prelaunch landing page + `PRELAUNCH_GATE` + restyled Gate Pass redeem, then the P0 save and cull PRs.*
