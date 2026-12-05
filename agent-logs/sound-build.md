# Sound of other hunters on World 1 (builder H)

## Before
- Another hunter's figure (`RemoteHunter.body`, `src/entities/remote.js` `figureGame`) and the stand-in game that plays
  their swing/skill/flourish effects (`src/net/remoteFx.js` `remoteFxGame`) both had `audio: QUIET`: their swings,
  contact hits, shots, skill casts, chop/mine/fish/light/cook strokes, steps, drinks, rolls, blows taken or blocked,
  bolts, fury, rare/enchant procs and arrivals made no sound on anyone else's screen.
- Monster blows told by World 1 (`Monster.playServerHitFx`, from `monster_state` / `combat_result`) played `hit()` at
  full volume on every screen however far away (they run outside the monster loop that sets `audio.quiet`), and the
  striker heard each of their own blows twice (their contact-frame `hit(family)` plus the server's `hit()`).
  A monster's fall told by the server (`die()` → `pop()`) was also full volume anywhere.
- The local hunter hit by a World 1 monster (`monster_hit` in `src/net/mmo.js`) heard nothing (only `Player.hurt`, which
  World 1 does not call, plays `audio.hurt()`), while other screens now hear the cry from the `hurt` flourish.

## Change
- `src/engine/audio.js`: `voiceOf(base, gain)` (a voice that plays the very same Audio8 calls, each volume × gain,
  silent at 0, never louder than 1, with its own throttle clock and its own `heard` record) and `heardAgo()`.
  `Audio8` keeps `heard.hit` when `hit()` plays. No existing caller changed.
- `src/net/hunterSound.js` (new): `hearGain` (full within 3, eased out to 0 at 30), `listenerOf` (this screen's hunter,
  else camera), `gainAt`, `voiceAt`, `hunterVoice(game, remote)` (one voice per other hunter, shared by figure and
  stand-in game), `monsterVoice`, `blowHeard(game, attackerId)`.
- `src/entities/remote.js`: figure audio = the hunter's voice (steps via `Player.stride`, drink via `grantDrink`);
  `startSwing` plays `swing(family)` as `Player.beginAttack` does (the first swing, started by the pose stream a moment
  before the world tells it, is heard once); roll → `evade()`, fall → `hurt()` (as `onPlayerDeath`), arrival → `portal()`.
- `src/net/remoteFx.js`: stand-in game audio = the hunter's voice, so every skill effect's own `game.audio.tone` and the
  rare procs sound; contact frame plays `hit(family)` when the same reach test as `Player.doAttackHit` finds a monster
  (`swingReaches`, new in `src/entities/weaponCombat.js`, now also used by `doAttackHit`), shots play `release(family)`;
  flourishes `hurt` → `hurt()`/`block()`, `bolt` → `bolt()`, `fury` → `fury()`.
- `src/systems/gatherFx.js`: `gatherSound(audio, ev)` holds the stroke sounds that were inline in `gather.js`
  (mine, chop, light, netDip, land, bite, cooked, burnt, lit); `gather.js` calls it with its own audio (same notes),
  `tickRemoteGather` with the hunter's voice when the stroke effect plays, `onGatherFx('cook')` likewise, and
  `syncFires` plays `lit` from a freshly caught fire someone else lit.
- `src/entities/monsters.js` (small additive edits, none on G's Math.random lines): `playServerHitFx(attackerId)` plays
  its hit from the monster's voice by distance, and not at all when the striker's contact sound already played
  (`blowHeard`, 700 ms); `applyServerState` passes `state.attacker_id`, `worldView.applyCombatResult` passes own id;
  `die()` pops from the monster's voice.
- `src/net/mmo.js` `monster_hit`: the hit hunter hears `audio.hurt()` (same as Player.hurt and as others now hear it).
- UI sounds (select, coin, quest/level-up jingle, toasts, portal attune) stay local.

## Verification
- `npm test`: 1225/1225 pass (incl. new `tests/hunter-sound.test.js`, 9 tests: falloff/cutoff, voice scaling and own
  throttle, swing = Player.beginAttack's notes × gain at 2/8/20 and silent at 31, first swing not doubled, contact hit
  once and server hit not doubled for the striker or the watcher, unclaimed blow heard once from the monster, chop =
  Gathering.chopStrike's notes × gain and silent at 35, war cry = the caster's notes × gain, roll/drink/hurt/block/fury/
  bolt each once, footsteps quieter and not throttling the hunter's own, monster fall by distance).
  `tests/mmo-online-vis.test.js` patterns updated for the new `playServerHitFx(attackerId)` signature.
- `npx vite build`: ok. `node server/scripts/smoke.mjs`: `smoke ok: two clients ... move + chat in sync, /healthz ok`.
- Two browsers on a local World 1 (`agent-logs/sound-shots/sound-probe.mjs`, log `probe.log`): Bea 5.43 from Ann.
  Ann's swing: Ann 2 notes `noise(0.16,0.14,2600)`, `tone(320,...,0.05)`; Bea 2 notes, same calls at ×0.83
  (0.116, 0.0414) = hearGain(5.43). Ann's chop (real chop session): Ann 4 notes / 2 strokes, Bea 4 notes / 2 strokes,
  same calls at ×0.83. Bea moved 40 away, Ann swings: Ann 2 notes, Bea 0. Screenshots `sound-shots/{swing,chop}-{own,other}.png`
  (deviceScaleFactor 2; sound is the subject, the pictures only show the scene).

## Not verified / not matching
- Monster windups and strikes on World 1 (server path) play no sound on ANY screen (the per-type AI sounds only run in
  the offline AI path). It is the same for everyone, but silent; giving them sounds needs per-type sound design.
- The level-up jingle (`audio.quest()`) stays local as a UI cue; others see the burst but hear nothing.
- Eating food (not a drink) is not in the act: other screens neither see the heal burst nor hear the crunch.
- Footstep pitch is rolled from each screen's own Math.random (audio only, as on the hunter's own screen).
- Delayed sounds inside a skill (meteor landing) are placed by where the caster stands when they play, not the impact.
- A ranged shot's hit: the shooter hears `hit()` when their projectile lands; watchers hear the server's `hit()` from
  the monster (same sound, network-late). A skill's damage: everyone hears the server's `hit()`.
- Not checked in a browser: skill casts, drinks, rolls, flourishes, monster blows (unit tests only). Real audio output
  was not listened to (the probe counts Audio8 calls). `npm run test:persistence` not run (no persistence change).
