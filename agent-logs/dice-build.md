# Shared dice for hunter, skill, enchantment, gathering and world effects (builder F)

Base: 68a50fe (shared dice in `src/engine/sparkDice.js`). Area: every effect a hunter, a skill, an enchantment,
gathering or the world shows that still rolled each screen's own `Math.random`.

## What was different before

Two hunters standing together each rolled their own dice for: every skill's sparks, rune pillars, ice spikes, rock
shards, bolts and motes (`skillfx.js` `R` helper, ~80 rolls); swing edge sparks; projectile trails; buff auras;
burning/poisoned/slowed monster smoke; zones and clouds; pet pack sparks and pounce dust; enchantment auras on
weapons and armour; enchantment proc sparks (drain, dragon breath, falling star, phoenix); frost off a chilled
hunter, skid dust, wading ripples; campfire embers; the tumble of a won fish/log flying to the bag; the axe-strike
shudder of a tree; level-up sparkles; corpse glints; grit before a ceiling spike; the lake's leaping fish (each
screen picked its own fish, direction and moment); the stray `rx/rv` spin of every VFX spark made outside a
fixed effect. Steady emitters were also frame-rate dependent (`Math.random() < dt * rate`).

## What changed

- `src/engine/diceBox.js` (new): a per-module dice box (`R`, `roll`, `pick`, `use(dice, fn)`, `each(events, fn)`)
  for effect code written with a bare `R(a, b)`; outside `use` it reads a fixed named run, never `Math.random`.
- `src/systems/skillfx.js`: `R` reads the box. Each `SKILLFX.*` runs with `actorDice(caster, 'fx:<name>', p.fxSeq)`
  (or the spot's dice for the two that start at a spot: callwolf, leapImpact). `meleeSwing` runs with
  `actorDice(hunter, 'swing', attackId)`. Bursts (`holyBurst`, `iceBurst`, `zapBurst`, `voidBurst`, `toxinPuff`,
  `fireExplosion`) roll `sparkDice(x, z, kind, size)`. Steady emitters use `actorEvents` / `clockEvents`:
  projectile sparks/smoke/crackle, buff auras, cast motes, cast-hand trail sparks, whirlwind sparks, meteor sparks
  and smoke, monster burn/poison/slow. The mark and stun orbits turn on World 1's clock instead of `game.time`.
- `src/systems/skillcast.js`: each cast gets a number `p.fxSeq` (before its effects run) sent with `skill_cast`;
  avatar sparks, pet pack sparks, pounce dust, zone drops/rings and cloud motes/sparks/smoke are clock events.
- Wire (small, additive): `skill_cast` and `swing` carry `n` (0..65535). `server/world.js` `fxSeqOf` accepts only a
  whole number in range and relays it; `mmo.sendSkillCast(skill, n)`, `sendSwing({.., n})` (Player sends its
  `attackId`), `worldView` passes `msg.n` to `playRemoteSkillFx` and keeps `remote.swingN`; `remoteFx` gives the
  stand-in actor `netId = remote.id`, sets `fxSeq` from the cast and `attackId` from the swing.
- `src/systems/enchantFx.js`: aura layers are `actorEvents` per layer (density keeps a subset), the blade orbit
  angle is World 1's clock. `src/systems/enchanting.js`: drain stream, dragon breath, falling star roll the struck
  spot's dice; phoenix the hunter's.
- `src/entities/player.js`: `chillFx`, skid dust, `wadeFx` are `actorEvents` (shared by the local hunter and every
  remote figure).
- `src/world/gatherSite.js`: fish leaps are a pure function of World 1's clock and the spot's id (`fishJumpAt`):
  one leap per 7 s slot at a time, fish and direction the slot's dice choose; each spot has its own copy of the
  fish model so two spots never fight over one; a hunter walking up mid-leap sees it mid-leap. Spot shimmer runs
  on World 1's clock.
- `src/systems/gather.js`: campfire flicker by World 1's clock and the fire's spot, embers are clock events; the
  flying catch's tumble is fixed by where it was won. `src/systems/gatherFx.js`: tree shudder side and level-up
  sparkle offsets by spot dice. `src/world/volcanoSpikes.js`: falling grit is clock events per spike spot.
- `src/engine/vfx.js`: no `Math.random` fallback left; a spark made outside a fixed effect takes its spin from
  its own start (as `FX.emit` does).
- `src/entities/ambient.js`: `Fowl` (no fowl are placed today) wanders on the world clock like the cows.
- `src/main.js`: corpse glints are clock events.

## Rolls left as they are (gameplay or not seen by anyone else)

- `skillcast.js:2019` chain chance on a spell hit: gameplay, the caster's screen decides. **It changes what others
  see and is not relayed**: the chain lightning arc (`jumpLightning` → `lightningArc`) is drawn only on the
  caster's screen; other hunters see the hit but not the arc to the second foe. Needs a relayed flourish (e.g. a
  `hunter_fx` kind with the two monster ids); not done here (outside my files).
- `enchanting.js` `onEnchantHit` / `onEnchantHurt` `rand = Math.random`: proc/guard chance, the hunter's own screen
  decides and relays the result as `hunter_fx` (looks then shared).
- `data/gathering.js:634, 666`: ore strike and fish pick defaults (gameplay; World 1 decides online).
- `gather.js`: 486, 489, 508, 626, 871, 916, 972 (chop/light/rare/burn/fish chances: gameplay, checked by World 1
  online); 953, 980 (fishing wait: the hunter's own timing); 386, 406, 490, 627, 917, 982 (HUD toasts only the
  hunter reads); 684 fire rotation (rolled once by the lighter and relayed as `rot`, so already the same).
- `main.js` (21 left): 3270/3273 projectile damage and crit, 4345 hit chance (gameplay); 3324-3331 offline loot
  rolls and the heart coin (only for monsters World 1 does not run); 3648-3650 `dropCoin`, 3660-3661 `dropBlade`,
  3696-3701 `dropStack`, 3715-3716 `dropGear` toss directions (local pickups: offline bag drops; online drops go
  through World 1 ground items with no randomness); 5812-5814 camera shake (each hunter's own camera).
- Login / character creation / offline-only: none of the 22 `main.js` sites is in login or character creation.

## Gaps still not matching (stated plainly)

1. Chain lightning arc not shown to others (above).
2. On World 1 a full bag spills a catch as a local stack (`gather.js` `bagGood` → `dropStack`): only the gatherer
   sees it (not randomness; it is not a World 1 ground item).
3. Spot-keyed one-off effects (`sparkDice`, half-block cells) take the spot as each screen has it: a projectile's
   end point or a figure's interpolated position can fall in the next half-block cell on another screen, and then
   the burst rolls different dice. Actor-keyed effects (skills, swings, auras, frost, statuses) do not have this.
4. A steady emitter's first event: the first frame a screen runs an emitter gives the event of that moment, so a
   screen that starts it a frame later can differ by that one event. Later events are the same.
5. The Fury flourish (`hunter_fx` 'fury') uses the hunter's last cast number; a watcher who missed that cast rolls
   other dice for it.
6. Lower graphics settings keep a subset of the same particles (by design of `clockEvents`), not all of them.
7. Not converted, no randomness but a per-screen clock: Iron Citadel / Divine Protection orbits start from each
   screen's cast moment (`game.time - t0`); the fallback simple wolf (only when the pet model fails to build)
   wags by `game.time`.

## Verification

- `npx vite build`: ok.
- `npm test`: 1226/1226 pass (1216 before + 9 in `tests/shared-dice-fx.test.js` + 1 in
  `server/tests/hunter-actions.test.js`; three older tests updated: two source-text checks for the new
  `playRemoteSkillFx(..., msg.n)` call and the enchant-aura test now runs a second of World 1's clock).
- `node server/scripts/smoke.mjs`: `smoke ok: two clients ... move + chat in sync, /healthz ok`.
- New two-screen tests (`tests/shared-dice-fx.test.js`): caster's screen vs watcher's screen give identical draw
  calls for icenova, earthquake, thunderclap, flamewave, glacier, bloodstorm and warcry including 40 frames of their
  lasting effects; a swing; monster statuses at 144 vs 30 fps; enchant aura at 60 vs 45 fps (and differs for
  another hunter); a spell's trail at 120 vs 40 fps; a fire explosion; a chilled hunter at 60 vs 25 fps; a level-up;
  fish leaps at 60 vs 20 fps over 40 s (same fish, place and splashes; a screen joining at 17 s matches from then).
- Server test: `n` relayed on `skill_cast` and `swing`, junk dropped.
- Browser: see "Two-browser check" below.
- `npm run test:persistence`: not run (no persistence code touched).
- Not checked by hand in a browser: movement, attack, evade, quest progress, village (no gameplay code changed;
  covered by the unit/server suites only).

## Two-browser check (fish leaps)

Probe: `agent-logs/dice-shots/fishprobe.mjs` (copy of the shared probe; local World 1 + vite on a strict port 4467,
two signed-in clients Ann and Bea, deviceScaleFactor 2). Both hunters stand by the lake's trout spot
(`fish_lake_2`), the camera is fixed on it on both screens, the probe finds the next World 1 second the spot's fish
is halfway through a leap and holds each screen's clock there (as each screen reckons World 1 time).

- Run 1 (`fish-leap-1-*`): `FISH A {"k":256638138,"pos":[52.061,1.3,101.417],"yaw":1.939,"roll":-0.009}
  B {"k":256638138,"pos":[52.061,1.3,101.417],"yaw":1.939,"roll":-0.009}`.
- Run 2 (`fish-leap-2-*`): `k 256638170, pos [52.078,1.3,101.408], yaw 1.982, roll -0.015` on both; the spot
  shimmer clock `uTime 2394.6935398578644` on both.
- Pixels: in the fish's box 104 / 103 differing pixels (>30 of 255) of 78,200, i.e. the same fish in the same
  pose. The spot-shimmer area differs (988 and 4,678 px): in run 2 Ann's shot also holds the white splash puffs.
  Splash particles fly on each screen's frame time, which the probe cannot hold (only the world clock is held), so
  the two shots catch them at different moments; the shimmer uniform was equal on both, and I did not find what
  else makes the shimmer bands differ between the two shots. Not explained: stated, not claimed as matching.
- An earlier run (iteration 3 in failures.md) lost the fish on both screens after the first sample because World 1
  put the debug-moved hunters back at spawn (out of the 26 m view range) and a pong re-sync moved the held clock;
  the probe now keeps the hunter by the lake and holds the clock against re-syncs. One run crashed the page
  (`Target crashed`, memory: other builders' browsers were running); the retry passed.
