# Combat flourishes, enchantments, buffs and pets: the same on every screen (builder B)

Base: `c58ca1a` (swings, skill casts and the body animation were already mirrored).
Pattern throughout: the sender captures from the same state its own screen draws, the server checks it (looks only, no gameplay authority), relays it to the hunters nearby, and the receiver runs the SAME drawing function on the hunter's figure or the looks-only stand-in game (`remoteFxGame`).

## What was different before
| Area | Before (on another hunter's screen) | Now |
|---|---|---|
| Enchant aura | nothing; `tickEnchantAura` only ran for yourself | worn enchant ids ride on `gear_report` (`ench: {w, a[]}`), checked against `src/data/enchanting.js` on the server, carried in the player view/patch; the figure runs `tickEnchantAura` through `auraGame(remote)` |
| On-hit enchant procs | not seen | `onEnchantHit` sends `{k:'ench'}`; receiver runs the new shared `enchantProcFx` |
| Guards when hit | not seen | `onEnchantHurt` sends `{k:'guard'}`; receiver runs the shared `fireGuard` |
| Regeneration sparks, Phoenix rebirth | not seen | `regenFx` / `phoenixFx` split out and replayed from `{k:'regen'}` / `{k:'phoenix'}` |
| Rare-drop procs | not seen | `fireRareProc` sends `{k:'rare', a, m?, p}`; receiver calls `fireRareProc(stand-in, a, foe, 1)` (looks only: the stand-in's monsters are ghosts whose `afflict`/strike do nothing) |
| Hit reactions | the struck hunter's impact/burst only on their own screen; a World 1 `monster_hit` drew no burst even on your own screen | `Player.hurtFx` (shared by `hurt()` and the World 1 `monster_hit` path) sends `{k:'hurt', p, b?}`; receiver runs `hurtFx` on the figure. On monsters: poison/burn you put on a server monster is told (`{k:'afflict'}`) and shown by `showAffliction` (no damage on other screens; only your own timers deal DoT); a fresh server hit turns the monster toward its attacker on every screen (`faceBlowFrom`) |
| Buffs / lasting skills | only the cast burst; timers such as warcryT/packT/titanT were 0 on the figure, so the per-frame glows never drew | the act carries `bf` (13 buff timers, `BUFFS` in hunterAct.js); the stand-in's player gets them every frame, with a 0.8 s grace after a told cast. `skill_cast` relays now carry the caster's talents (`tal`) so talent-dependent looks match |
| relaySkillCast dropping real casts | one shared bucket could drop a second real cast after a network stall | per-skill bucket sized from the skill's own cooldown (`max(0.2, cd*0.42*0.8)` refill, burst 3); test proves two real casts arriving together both pass and spam is still cut |
| Pets | not drawn | the act carries `pe` (kind, x/y/z, yaw, speed, attack, pouncing, bite and pounce counters), blended like the body; the receiver summons the same pet model as a puppet (no AI) and `posePet` drives it with the owner's pose, bites and pounces. A pet already out when you arrive appears on the first move |
| Death/respawn, drinks | death already mirrored by the state; drinks showed the sip but never the burst | the figure calls `grantDrink()` (cosmetic on a figure) when its sip passes 0.3 s, so potion/food bursts play |
| Projectiles | remote shots used a generic shot and never homed | `Player.shotOf` builds the shot for both sides (same speed, kind, pierce); `pierce` rides on the swing relay; remote/cosmetic shots home at monsters like the owner's; Bolt and bare-handed Fury are told (`{k:'bolt', w: yaw}`, `{k:'fury'}`) |

Server side (`server/world.js`): `hunter_fx` is accepted only from an authed hunter, cleaned by the shared `cleanHunterFx` (unknown kinds, unknown proc/guard/rare ids, extra fields and points more than 40 m from the hunter are dropped), rate-bounded (16/s, burst 32), relayed with `caster_id` to observers only (never back to the sender).

## Files
- New: `src/net/hunterFx.js`, `tests/remote-flourish.test.js` (10 tests), `server/tests/hunter-fx.test.js` (3 tests).
- Changed (additive): `src/net/hunterAct.js`, `src/net/remoteFx.js`, `src/net/worldView.js`, `src/net/mmo.js`, `server/world.js`, `server/protocol.js`, `src/entities/remote.js`, `src/entities/player.js`, `src/entities/monsters.js`, `src/systems/enchanting.js`, `src/systems/rareProcs.js`, `src/systems/skillcast.js`, `src/main.js`.

## Verification (run in this worktree)
- `npm test`: 1159/1159 pass (baseline before this work: 1146/1146).
- `npx vite build`: exit 0, built in 1.91 s.
- `node server/scripts/smoke.mjs`: `smoke ok: two clients on :45413, move + chat in sync, /healthz ok`.
- Two-browser probe (local World 1, vite dev, `?debug=1`, `playAsGuest()`, deviceScaleFactor 2), zero page errors in both runs:
  - Bea sees Ann's enchantments `{w:'dragonfire', a:['thorns','regeneration']}` and 4 talents.
  - Pet: Bea's boar follows Ann's boar's path (for example own `(73.17, 72.29, yaw -1.99)` is drawn on Bea's screen as the same pose a few frames later), kind `boar`, puppet, visible.
  - Buffs (focused probe): Pack Tactics own 4.85 / other 4.9; War Cry own 4.85 / other 4.9.
  - The sandbox renders the headless pages at about 1.5 fps (3 frames in 2 s measured), so the observer trails by seconds and short bursts are hard to catch in a still.

## Screenshots (`agent-logs/combat-shots/`, `<name>-own.png` = Ann's screen, `<name>-other.png` = Bea's view of Ann)
`aura`, `pet`, `packtactics`, `enchant-proc`, `rare-proc`, `hurt`, `fury`.
- aura, pet, packtactics: the Dragonfire aura embers, the armour aura and the boar are drawn on both screens.
- enchant-proc, rare-proc, fury: these short bursts are not clearly visible in either still, because at 1.5 fps the frame was taken after the burst ended. The same functions are proven called with the same arguments by `tests/remote-flourish.test.js`, but no still shows them side by side.
- hurt-other: Ann is missing because the invulnerability blink (driven by the mirrored `invuln` timer) was in its hidden phase on Bea's frame. This is the same blink, shifted by latency.

## Still not matching / not verified
1. **Guards and Phoenix never fire in World 1, on any screen (pre-existing gameplay gap):** World 1 monster blows arrive as `monster_hit`, which bypasses `Player.hurt`, so `onEnchantHurt` and `phoenixRebirth` do not run. They are mirrored when they do fire (offline/test paths), but not in World 1. Fixing that is a gameplay change and was left alone.
2. **A hunter who arrives mid-buff** sees the per-frame buff glows but not the SKILLFX aura particles that were started at cast time (for example the War Cry / Pack ring).
3. **Pet leg cycle phase** uses each screen's own clock, so the step phase can differ (position, yaw, speed and attacks match).
4. **Effect origins on remote figures** use the figure's interpolated position, about 120–220 ms behind the owner.
5. **A skill that needs a foe the observer does not have** (no ghost for that server id) falls back to a pseudo-foe at the told point or to the plain flare.
6. **Not run:** `npm run test:persistence` (no persistence code changed). A real gameplay manual check (move/attack/evade/quest/village) beyond the probe was not done, and a live-site check was not done.
7. **Dockerfiles** copy only `src/data`, while the server now also imports `src/net/hunterFx.js` (already the case for `src/net/hunterAct.js`). This is pre-existing; Render builds from the full repo.
