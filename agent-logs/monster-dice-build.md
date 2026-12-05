# Monsters on World 1: the same particles, debris and sway on every screen (builder G)

Branch: this worktree (based on 68a50fe). Not pushed, not merged, not deployed.

## What was different before

On World 1 a monster runs on the server, and each screen draws it in `Monster.update`'s `serverAuthoritative`
branch: `applyServerAnimState` (the boss state functions `giantBudgeState`, `varkarnState`, `morrowState`,
`bellwardenState`, `velthraState`, `skyrendState`, `quagmawState`, `grimthreshState`, which play each strike's
effects), `statusFx`, `tickServerStatus`, `tickServerHop`, then `animate` (which calls the family `animate`,
`animateKnight`, `animateYeti`, `volcanumPose`) and, once dead, `deadAnim` (the family `dead`). Every particle
direction, size and colour on that path, every emitter (`if (Math.random() < dt * rate)`), the death debris and
flicker rolled the screen's own `Math.random`, so two hunters fighting one monster saw different sprays, thorns,
lightning, drips, embers, dust, bones and motes. Also:
- which side a monster falls on (`deadSide`) and the phase of its idle sway (`phase`) were rolled per screen in
  the constructor, and the sway ran on time-since-this-screen-met-it;
- poison/burn puffs left on each screen's own half-second accumulator;
- Grimthresh's crow wheel angle was integrated per screen from when the screen met him;
- (bug found by the browser check) a dead monster replayed its last strike on the corpse when the next server
  message about it arrived, because `die()` sets `state = 'dead'` and the next `applyServerState` re-applied the
  server's last state (and its `strikeFx`).

## What changed

- `server/protocol.js`: `monsterView` carries `sq`, the monster's count of state changes (`stateCount`, counted
  where every change a hunter is told passes; additive field). Every screen numbers a windup/strike/death alike.
- `src/entities/monsterDice.js` (new): `monsterDice(m, name, count = m.stateN)` (one moment, keyed by the
  monster's server id via `actorDice`), `monsterEvents(m, name, rate, on)` / `heldEvents(m, holder, ...)`
  (steady emitters on World 1's clock via `actorEvents`; always called so the clock keeps up; a pose not played
  for a while picks up at the present event, no catch-up burst), `monsterJitter` (flicker, fresh dice N times a
  world-second), `clockPhase` (idle sway on World 1's clock plus a phase fixed by the id).
- `src/entities/monsters.js`: `stateN` from `sq` (in `applyServerState` and the per-frame server branch);
  `adoptServerLooks()` seeds `deadSide`/`lookPhase` from the id once the monster is the world's; `phase` follows
  `clockPhase` every frame on World 1; poison/burn puffs on the world clock (damage ticks unchanged); boar paw
  dust, budge spit, dragon gather/wing motes, wraith gloom, death dissolve motes, yeti frost, slime swirl converted;
  a dead monster no longer re-applies server states (guard at the `applyServerState` call site).
- Boss and family AIs, on-path functions only: `bellwardenAI` (spray volley, drips, window blaze, spire motes,
  surge boil/foam, footfalls), `morrowgauntAI` (toll bolts, ghost stags, crown mist, mist, peat, rib/crown fire,
  death souls), `velthraAI` (thorn line/ring prisms, pollen storm, leap drift, petal ring, pollen/petals),
  `skyrendAI` (strike dice for the whole `strikeFx` incl. gale streaks; storm bolts keyed by their marked spot;
  gale grit, crest bolts, storm call, static, cloud), `quagmawAI` (sweep/ignite dice, gobbet drips and pool bubbles
  keyed by gobbet index / pool spot, sink, gas build, gas breath now on world-clock events instead of
  `ceil(dt*120)` per frame, gator breath, vents), `grimthreshAI` (slam crack, sheaf ring, pyre nova, bale spin and
  trail, reap chaff, flail embers, crow call/dive, bale embers, pyre build, chaff/ember rain; crow wheel eased onto
  World 1's clock), `varkarnAI` (hoof dust), `gloamhoundAI` (mist), `knightAI` (smoke, holy motes, gather sparks,
  emblem flicker), `pirateAI` (wisps, ghost blades, shatter bones, bone landing dust keyed by bone and bounce,
  souls, rising ghosts), `stormfledglingAI`, `strawlingAI`, `trexAI` (roar dust), `volcanumAI` (glow flicker),
  `yetiAI` (frost breath, idle/chase breath). `src/world/*Den.js`: no Math.random (nothing to change).

## Left alone (not effects, or not on the World 1 path)

All `think`/`*Think` brains and their helpers (target, attack and wander picks, cooldown `rand`, offline-only
attack effects: grandiose hazards/waves/beam/roar, sandworm spray/column, shellscuttler gobs, wolf howl, knight
strike/fire line, yeti boulders/spikes/breath strikes, volcanum spit/pour/stream, boar/dragon `airFire`/`slam`/
`tickStrikes`, raptor/tiger/scorpion/tusk/thornling/bogling/oasiscroc AI, `Spawner` spots) and the constructor's
`yaw`/`cd`/`skyCd`/`orbitDir`/`id`: they only run solo, or the server overrides them. Bellwarden geysers and
Skyrend stray lightning run only for `m.puppet` (debug), never on World 1, so no screen shows them there.
`statusFx` (src/systems/skillfx.js) is builder F's.

## Verification (real output)

- `npx vite build`: `✓ built in 1.07s` (only the usual chunk/dynamic-import warnings).
- `npm test`: `# tests 1224  # pass 1224  # fail 0`.
- `node server/scripts/smoke.mjs`: `smoke ok: two clients on :45655, move + chat in sync, /healthz ok`.
- New `tests/monster-dice.test.js` (8 tests): two `Monster`s with the same server id, each with its own different
  `Math.random` stream, fed the same server states at the same world times: Bellwarden's spray volley (particles
  and every vfx call identical), Velthra's thorns (prisms identical), a cursed pirate's death (same fall side,
  same bone velocities/spins, same particles), the idle sway phase on screens that met the monster at different
  times and frame rates, a steady emitter at 144 vs 30 fps (same events, same dice), a later state count gives
  other dice, the server's `sq` counts once per change for every hunter, a corpse does not replay its last strike.
  Run against the pre-change code the five monster tests fail (checked on an archive of HEAD).
- Two real browsers (Playwright, local World 1 + vite, Ann and Bea, deviceScaleFactor 2), Bellwarden moved next to
  them with its brain stubbed and states set on the server: spray `sq 3` on both, the 26 spray particles
  identical and in the same order on both screens (`spray emits ann 26 bea 26 identical in order true`); death:
  all 23 death-impact particles Bea drew are among Ann's (`bea in ann 23 / 23`; Ann's 4 extra are dust from
  something else on her screen). Side-by-side shots: `agent-logs/monster-dice-shots/bellwarden-spray-side-by-side.png`,
  `bellwarden-death-side-by-side.png` (Ann left, Bea right; each screen frozen once its boss was 0.15 s into the
  spray / 0.35 s into its fall, so the frames are close, not the same instant). Probe:
  `agent-logs/monster-dice-shots/probe-monster.mjs`. In software rendering the pages ran at a few frames a
  second, so steady emitters could not be compared in the browser (their windows differ by frame); they are
  covered by the unit tests.

## Not verified / still not matching

- Particle positions still use each screen's interpolated monster position (`this.x`), and `sparkDice`-keyed
  bursts round the spot to half a block: two screens a few cm apart near a boundary can still differ.
- Per-screen accumulated gait phases (`m.step`, `gaitC`, legs) and per-screen state timers (`m.t` starts when each
  screen hears the state) are not tied to the world clock: legs can be out of step between screens, and a
  strike's pose lags by each screen's latency. Not dice; left as is.
- Effects that only run in the solo brains (yeti spikes/boulders/breath, knight fire line, volcanum lava,
  sandworm sand, grandiose hazards, bellwarden geysers, skyrend strays) are not drawn on World 1 at all (the same
  absence on every screen).
- Village NPC labels and distant tree streaming differed between the two browsers in the shots (not monsters).
- `npm run test:persistence` not run (no persistence change).
