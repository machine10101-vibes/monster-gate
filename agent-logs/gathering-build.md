# Gathering, skilling and their world props: same view on every screen (builder A)

Branch base: c58ca1a. Area: everything a hunter does while gathering or skilling that shows in the world.

## What was different before (found by reading all of `src/systems/gather.js`)

Only the body was replicated (act state `gather`, `gAnim`, held tool). Everything below was on the gatherer's screen only:

| Moment | Before, gatherer's own screen | Before, other screens |
| --- | --- | --- |
| Fishing line and float (`this.bobber`/`this.line`, `drawLine` each frame) | drawn | nothing (`fl` reserved, never produced) |
| Rod: float lands, nibble ring, bite splash | played | nothing |
| Net: splash in, splash out | played | nothing |
| Pick strike: sparks, chips, flash, rock flinch | played | nothing |
| Axe strike: chips, sparks, tree shudder | **not played on World 1 either** (the online branch returned before the effects) | nothing |
| Tinder spark when lighting | played | nothing |
| A catch / ore / logs: splash or break burst and shockwave, prize flying to the hunter, rare bonus | on World 1 only a fish flew; no burst, no ore or logs flying | nothing |
| Campfire lit by Firemaking (`gather.fires`: logs, flame, light, smoke, burn-out) | drawn | **no fire at all**; another hunter could not cook on it either |
| Cooking: puff over the fire, fish flying to the cook | played | nothing |
| Level-up burst and rings (`Gathering.levelUp`) | played for locally trained skills; for World 1 gather XP only a banner (raw id, e.g. "mining 5") | nothing |

## What changed

- `src/systems/gatherFx.js` (new): the one copy of each looks-only piece, used by the local hunter and by every other hunter's figure:
  `FishingLine` (float + line drawing), `rodTip`, `lineShape(gAnim)` (how far out, how far under, from the stroke), `strokeEvents(prev, cur)` (the effect moments of a stroke: `mine`, `chop`, `light`, `netDip`, `netLift`, `land`, `nibble`, `bite`), `playGatherFx` (the effects of each moment, copied from gather.js unchanged), `gotFx` (catch / ore / tree-down flourish), `levelUpFx`, `nodeByServerId`, `struckNode`, and `tickRemoteGather` / `dropRemoteGather` (per frame for another hunter).
- `src/systems/gather.js`: every effect above now calls the shared function at the same moment as before; `drawLine` draws through `FishingLine` with `lineShape(gAnim)`; `shareLine()` returns the fished water spot `[x, y, z]` for the act; axe-strike effects now play on World 1 too; `showGot`, `cookFx`, `onGathered`, `onGatherFx`, `syncFires`, `removeFire`; `spawnFire(x, y, z, tree, opts)` takes server id, remaining life, age and log rotation; the six-fire cap counts only the hunter's own fires; flyers can fly to another hunter (`flyGood(..., to)`); the level-up burst is told to World 1.
- `src/net/hunterAct.js`: `fl` is now 3 numbers (the water spot); the line itself (out / under) is derived from the replicated stroke `g` by the same `lineShape`.
- `src/entities/remote.js`: `tickRemoteGather(this.game, this)` after `tickRemoteFx`; `dropRemoteGather` on dispose (3 lines).
- `src/net/mmo.js`: `gathered` and `gather_fx` handlers, `hunterFigure(id)`, `sendGatherFx`, `lightFire`; `entities.fires` kept from snapshots and deltas and handed to `gather.syncFires`.
- `server/world.js`:
  - `gathered` (new, from the server's own authoritative gather success): sent to the gatherer and every hunter in AOI with node, kind, node type, reward id and rare bonus. Both the gatherer and the watchers play the flourish and the prize flight from this one message.
  - `gather_fx` relay (`lvl` with a LEVEL_SKILLS id, `cook` with a GOODS id + burnt flag); per-kind gap (150 ms / 900 ms); never echoed; looks only.
  - Campfires: `fire_light` (tree must exist, within 4 of the lighter, 0.9 s gap, at most 6 per hunter and 300 in all); kept in `world.fires` with `until = lit + burn time`; sent as `entities.fires` in snapshots and AOI deltas (sent when a fire comes into view, removed when it leaves view or burns out), so late comers see it part burnt. Looks only: cooking stays the cook's own.
- `src/main.js`: a level-up from World 1 gather XP goes through `gather.levelUp` (banner, toast, burst seen by others) instead of a bare banner.

Design choices: continuous things ride the act (stroke `g`, spot `fl`); one-off moments are either derived from the replicated stroke crossing its contact frame (strikes, splashes, sparks: no new message) or come from the server (`gathered`, authoritative) or a small validated relay (`gather_fx`); persistent props (fires) are server state with AOI and expiry.

Product note: since every hunter now sees every campfire, any hunter can cook on a fire someone else lit (cooking already only needed "a fire beside you" and stays client-side).

## Verification

See the end of this file for the probe output. Unit and server tests: `tests/gather-same-view.test.js` (9), `server/tests/gather-fx.test.js` (4).

### Commands (final tree)
- `npx vite build`: ok (504 modules).
- `npm test`: 1159/1159 pass, including `tests/gather-same-view.test.js` (9 cases: replicated chop/mine strokes land once each on the other screen within 0.2 s of the hunter's own; stroke moments; line shape; `fl` through `cleanAct`; another hunter's line drawn by the same code from their rod tip (point-for-point equal to the local drawing of the same pose) to the same float; their pick sparks and rock flinch; their axe chips and tree shudder; campfire sync, own-fire matching, left-view and burnt-out removal; prize flying to the right hunter, level-up rings) and `server/tests/gather-fx.test.js` (4 cases: fire kept for everyone and late comers, part burnt, removed everywhere at burn-out; refusals for range, wood, rate, six-per-hunter; `gather_fx` relay and drops; `gathered` to gatherer and watcher).
- `node server/scripts/smoke.mjs`: `smoke ok: two clients ..., move + chat in sync, /healthz ok`.
- `npm run test:persistence`: not run (no persistence code changed).

### Two real browsers (Playwright, local World 1 + vite, SwiftShader, deviceScaleFactor 2)
Probe: `/tmp/claude-0/s/183195263864/scratchpad/gatherA/probe.mjs` (scratch, not committed). Ann does the work through the real `Gathering` code (`begin`, `light`, `cook`, `levelUp`); Bea (and Cal) watch. Effect counts are the world effects each screen played within 9 units of the spot.

- Fishing (rod, lake spot `fish_lake_2`): Bea saw Ann's line out and the float on the same spot (`LINE own [51.9, 0.41, 101] other [51.9, 0.39, 101]`; the y difference is the float's bob and the ~0.1 s replication delay). Splash effects: own `ring 14, burst 20`, other `ring 13, burst 23` (the lake's own random fish jumps also land in this count). The catch: on Bea's screen the trout flew to Ann (`fishing-bite.png`).
- Mining (copper): own and other identical: `burst 6, sparks 2, flash 2, shockwave 1` (two strikes and the ore).
- Woodcutting (birch): identical: `burst 3, sparks 1, shockwave 1`.
- Campfire: `FIRES own [{"id":"fire1","x":56.2,"z":77.2,"rot":0.45,"life":63.9,"mine":true}] other [{"id":"fire1","x":56.2,"z":77.2,"rot":0.45,"life":63.9,"mine":false}]` (same place, same log rotation, same time left). Cal, far off when it was lit, walked up 16 s later and saw `{"id":"fire1","x":56.2,"z":77.2,"rot":0.45,"life":58.9}`. It went out on every screen at the same moment (World 1's clock).
- Cooking: `COOKS own [["cooked_shrimp",false,"self",56.2,77.2]] other [["cooked_shrimp",false,"other",56.2,77.2]]`: the same puff over the same fire and the fish flying to Ann on both screens.
- Level-up: identical `burst 7, vring 2` on both screens.

Screenshots (own screen left, other screen right): `agent-logs/gathering-shots/` `fishing-line.png`, `fishing-bite.png`, `mining-strike.png`, `mining-ore.png`, `chop-strike.png`, `campfire.png`, `campfire-walked-up.png` (Ann left, late comer Cal right), `fire-out.png` (the fire gone on both at once; Ann's own figure already stood up, Bea's copy a frame behind), `level-up.png` (the burst had faded by the time the slow software screenshot was taken; the counts above show it played on both).

Failures on the way (probe bugs and a renderer crash): `agent-logs/failures.md`.

## Not matching, or not verified

- Particles are the same effect, not the same particles: bursts and sparks pick random directions on each screen, as every effect in the game does; the axe's tree shudder picks its side at random; a fire's sparks and smoke are random per screen.
- Sounds: other hunters' gathering sounds are not played (other hunters' figures are silent everywhere, by the existing design of `figureGame`). Camera shake stays with the gatherer, as it should.
- Another hunter's strokes show about 0.1-0.2 s later than on their own screen (the pose buffer delay), like the rest of their body.
- If World 1 refuses a fire (more than six of one hunter's at once, more than 300 in all, or lit too fast) the lighter's screen still shows it and nobody else does. The client already caps a hunter at six, so this should not happen in play.
- Any hunter can now cook on any fire they see (product change, see above).
- Net fishing and the tinder spark were checked by unit tests only, not in a browser. Ice and sea spots not checked in a browser.
- Lake fish jumps (`updateGatherSites`) are random per screen; they are ambient world life, not something a hunter does (outside this area; flag for the sweep).
- Seen in `level-up.png`, not in this area: Ann's sword arm was lowered on her own screen and raised forward on Bea's at the same moment (hand/idle-arm state). Flagged for builder B/C.
- Not checked on real hardware or at normal frame rates.
