# Volcanum's and the Yeti King's ceiling spikes, run by World 1

Builder notes, 2026-12-05. Worktree branched from `c58ca1a`, merged up to `c0e8cca` before starting.
Owner rule: every hunter must see exactly what every other hunter sees.

## What was different before

`src/world/volcanoSpikes.js` `updateCeilingSpikes` (one caller: `src/main.js` game loop) ran the whole thing in each
fighting hunter's own browser:

- the volley timer, the count, the targets (`spikeTargets`, `Math.random`), each spike's turn and size were rolled
  per browser, aimed at that browser's own hunter only;
- the hit was judged per browser (`P.hurt(9, ...)` on the local hunter only).

So two hunters fighting Volcanum (or the Yeti King) together each saw a different volley around themselves, saw
none of the other's, and were hurt only by their own. A hunter watching from the cave mouth saw nothing. The spike
damage was also the one boss hit that never went through World 1's health.

## What it is now

- **Shared data** `src/data/ceilingSpikes.js` (new): the constants (moved from the client file, re-exported there),
  the two dens (`CEILING_DENS`: lord, chamber, floor), open ground from the den's own floor plan (`ceilingGround`),
  `volleyTargets` (one spike ahead of each hunter in the chamber, then the rest scattered around them in turn, never
  within 4 of the lord, spaced 2.6 apart), `rollVolley` (count, positions, delays, turn, size), `underSpike` (the
  hit test), `packVolley` / `cleanVolley` (the wire form and the receiver's check).
- **Floor plans moved** `src/data/denPlans.js` (new): `planVolcanoDen`, `planIceDen` and their noise helpers moved
  verbatim from `src/world/volcanoDen.js` / `src/world/iceDen.js` (which import and re-export them, so every existing
  import still works). They were pure already; they had to leave `src/world/` because the server image copies only
  `src/data` (and `src/world/*` imports three.js).
- **Server** `server/world.js` `tickCeilingSpikes(t)` (called from `tick()` after the monster brains): for each
  living Volcanum / Yeti King, the hunters alive within 34 of it and inside its chamber; their heading is measured from
  their own positions every quarter second. First volley 3 s after a hunter is in, then every 7–10 s (4.5–6.5 s below
  half health), 3–4 spikes (5–6 enraged), plus one per extra hunter in the chamber (at most 8). The volley is sent as
  `ceiling_spikes` `{ id, den, at, s: [[x, z, delay, rot, scale]...] }` to every hunter whose area holds the lord.
  Each spike is judged when it shatters (`at + (delay + 1.4) s`): every living hunter inside its circle (1.8) and not
  above the floor + 2.5 (mid-leap) is hurt once through the existing `hurtByMonster` (armour, Defense, `monster_hit`,
  party/HP notices), with `kx`, `kz`, `kn` so the struck hunter is knocked back from the spike. Spikes already falling
  still land if the lord dies. Nobody in the chamber: no volley, the timer waits.
- `hurtByMonster(monster, target, damage, t, from = null)`: optional `from` adds the knock-back fields; every other
  caller is unchanged.
- **Client** `src/world/volcanoSpikes.js`: no dice and no damage left. `showCeilingVolley(game, msg)` (new) checks the
  message (`cleanVolley`), and if this hunter is in that den, adds the told spikes with the told turn and size, timed
  from `at` on the world clock (`worldMs()`, `src/world/worldClock.js`) so a screen that hears late catches up instead
  of landing them later than everyone else; the roar plays from the lord as this screen shows him. `updateCeilingSpikes`
  only moves spikes (the same warning circle, grit, fall, shatter and crumble code as before).
- `src/net/mmo.js`: `ceiling_spikes` → `showCeilingVolley`; `monster_hit` with `kx/kz/kn` bursts from the spike and
  sets the hunter's knock-back (`knockFrom`, bounded to 20). The hurt burst already goes to other screens through
  `hurtFx` → `hunter_fx`; the knock-back is seen by others through the hunter's position.
- `server/PROTOCOL.md`: `ceiling_spikes` and the `monster_hit` knock fields.

Solo leftovers removed: the local `callDown`, the per-den cooldown/velocity bookkeeping, the local `spikeTargets`
roll and the local `P.hurt`. `spikeTargets` is still exported (now from the shared file) for the den tests.

## Verification (this worktree, after the last source change)

- `npm test`: `# tests 1183`, `# pass 1183`, `# fail 0` (exit 0).
- `npx vite build`: `✓ built in 1.33s` (only the existing INEFFECTIVE_DYNAMIC_IMPORT warnings).
- `node server/scripts/smoke.mjs`: `smoke ok: two clients on :37931, move + chat in sync, /healthz ok`.
- New server tests `server/tests/ceiling-spikes.test.js` (5): two hunters in Volcanum's chamber are sent the same
  volley, byte for byte, one volley not one each, first spike on each hunter; a hunter under a spike gets exactly one
  `monster_hit` from Volcanum with the spike's knock-back and loses health on World 1, while a hunter who stepped clear
  of every circle gets none and keeps full health; the warning circle alone hurts no one; mid-leap is not hurt; a
  hunter outside the chamber still sees the volley but no extra spike is rolled for them; no hunter in the chamber, no
  volley for 25 s; the Yeti King the same way (each standing hunter caught once); enraged volleys are bigger.
- New client tests `tests/ceiling-spikes-client.test.js` (5): two screens told the same volley draw the same spikes
  (place, turn, size, timing, warning circles, impacts) and never call `hurt`; a screen that hears 0.5 s late lands
  them at the same world moment; a stale volley draws nothing; outside the den nothing, leaving clears; with no volley
  told nothing is ever rolled locally; bad messages refused; through `MmoClient.onFrame`, a volley is drawn and a
  spike's `monster_hit` knocks the hunter straight away from the spike (a plain bite does not).
- `tests/volcano-spikes.test.js` updated: the source checks for local `P.hurt` / rolling were turned into checks that
  they are gone and that the server runs `tickCeilingSpikes`.
- `npm run test:persistence`: not run (no persistence code changed; damage goes through the existing path).

### Two real browsers (Playwright, local World 1 + vite dev on this worktree, `?debug=1` guest entry)

Probe: `/tmp/claude-0/s/183195263864/scratchpad/spk/probe.mjs volcano|ice` (scratch, not committed). Both hunters go
in through the den's own `enterCave` (lands on the den's portal landing, which World 1 accepts), are then placed on the
floor of the chamber on their screen and in their World 1 session at the same spot (the debug teleport would be refused
as too far), the lord is held still server-side (`stunUntil`) so only the spikes hurt, and both hunters' World 1 health
is kept at 5000 (fresh guests have 20). Each page records every `ceiling_spikes` frame it receives. 480x300 at
deviceScaleFactor 2, fixed identical camera, HUD hidden.

| Check | Volcanum (Ann 1026,838 / Bea 1036,838) | Yeti King (Ann 1127,842 / Bea 1137,842) |
| --- | --- | --- |
| Volleys heard while both were in, identical frame on both pages | 2 of 2 | 2 of 2 |
| Spikes drawn for the shared volleys (x, z, turn, size) | the same 9 on both screens; `t` 0.15–0.19 s apart = the gap between reading page A and page B | the same 9 on both screens; `t` 0.10–0.11 s apart, same reason |
| First spike of each volley | on Ann (1026, 838), second on Bea (1036, 838) | on Ann, second on Bea |
| Hits judged by World 1 | one per hunter per volley, from the spike on them: Ann, Bea, Ann, Bea | Ann, Bea, Ann, Bea |
| Solo-volley spikes rolled by a browser | none (no `Math.random` volley left in the client) | none |

Ann's screen also shows the volley World 1 rolled when only she was in the chamber (Bea was still loading); Bea was not in
the den then, so she does not draw it. That is correct (a hunter outside the den has no den to draw it in).

Screenshots, `agent-logs/spikes-shots/` (`-ann` = Ann's screen, `-bea` = Bea's, `-side-by-side` = both):
`volcano-warn-*` (the warning circles of one volley on both screens), `volcano-fall-*` (the same stalactites standing
in the same places after the shatter), `ice-warn-*`, `ice-fall-*` (the same for the icicles). In `volcano-warn` and
`ice-warn` Ann's screen also has the spikes of the earlier Ann-only volley, and Ann's page was read about 0.1 s after
Bea's, so a spike can be a little further down on one.

## Not verified / not matching

1. **Rolling does not dodge a spike on World 1.** The old browser-run spike skipped a hunter mid-roll (`Player.hurt`
   ignores `invuln` / roll); World 1 judges by position only, as for every other World 1 monster blow (Volcanum's bite,
   the area bosses, Quagmaw's mire), and it does not trust the act for gameplay. Dodging means leaving the circle.
   Same for a raised shield: `monster_hit` does not block (pre-existing for all World 1 blows).
2. **Knock-back on other screens** is seen only through the hunter's replicated position (no separate effect), as for
   any knock-back.
3. **Timing** is aligned on the world clock (`worldMs`), so it is as good as that clock's sync (half the best ping
   round trip). A hunter whose browser hears a volley late sees it from where it is by then; one who arrives in the
   chamber mid-volley sees only the next one.
4. **The spike's height check** uses the den floor (`VOLCANO_DEN.floor` / `ICE_DEN.floor`), not the exact ground under
   the spike; open ground in both chambers is within 0.45 of the floor (shore, lake ice, dais), measured from the den
   builders.
5. Earlier probe runs that went wrong (another builder's vite on the same port; a fresh 20-health guest killed by the
   spikes before the probe's health guard started) are in `agent-logs/failures.md`, iterations 2 and 3.
6. **Not run:** `npm run test:persistence` (no persistence code changed); a real-hardware frame-rate check; the live
   World 1 server (not deployed). A full fight (hunters moving, attacking, the lord attacking) with the spikes falling
   was not run in the browsers: the probe held the lord still and the hunters standing.
