# World 1 gaps build (builder C), 2026-12-05

Owner's rule: World 1 is online-only and every hunter must see exactly what every other hunter sees. This build closes
the gaps left in `combat-build.md` and `sweep-build.md`. Based on c0e8cca.

## 1. Items dropped from the bag: a ground list World 1 keeps

**Before:** `dropBagItem` laid the stack on this screen only (`dropStack`/`dropGear`), took it out of the local bag
and let this screen pick it up again. Nobody else saw it, a late arrival never saw it, and it was not tied to World 1's
record.

**Now:** `server/ground.js` (`WorldGround`), shared rules in `src/data/groundItems.js`.
- `ground_drop` is checked (`cleanGroundDrop`: known items, whole numbers, gear one at a time, at most 999), capped
  (30 per hunter, 800 in the world) and rate limited (3/s, burst 8). For a signed-in hunter the stack is spent from
  World 1's record **inside `market.serial`**, the chain Exchange and spends use; `server/trade.js` now runs its swaps
  through the same chain, so a drop cannot race a trade. The client cannot mint: what is shared is what the record held.
- Every hunter in view gets `ground_item` (with `age`, so the toss, bob and turn line up); hunters walking up later get it
  from the per-observer `groundSeen` set; it leaves view with `ground_gone {away}`.
- `ground_take`: range 4.5, 1.5 s sit for anyone but the dropper, `item.taking` guard, then paid with `grantOnce` under
  reward id `ground:<id>` — unique, so one stack is paid once, to one hunter (the same path World 1 loot uses).
  Two hunters reaching at once: exactly one gets it (tested). Stacks crumble after 3 minutes.
- What World 1 cannot vouch for (guests, potions it keeps no count of, more than the record held, gear outside the
  grant list) is **shown to everyone** but only its dropper can take it, and only what the record gave up is paid back.
- Reload: the bag change is a market spend (`applyMarket`), so a reload restores from World 1's record (the stack is
  gone from it); picking up pays it back through `grantOnce`. No path pays twice.
- Client: `dropToWorld` (optimistic, restored only on a `ground_*` refusal), `onGroundItem`/`onGroundGone`/
  `onGroundTaken`, `updateGroundPickup` (place by `groundToss` + `sceneClock()`; no magnet toward one's own hunter).
- **Database:** `supabase/migrations/20261205210000_world_reward_ground_items.sql` lets `grant_world_reward` pay any
  catalogue gear id for a `ground:` reward id. **Written, NOT applied.** After applying it set `GROUND_GEAR_GRANTS=1`
  on the world server; until then only boss-drop gear (the existing grant list) is shared, other gear stays its
  dropper's and is not spent. The memory adapter got a `grantOnce` that mirrors the SQL (local play and tests).

## 2. Storage crate lid

**Before:** the lid opened only on the screen of the hunter using the crate.
**Now:** act `sc: 1` while the crate panel is open (`crateInUse`); every screen opens the lid (and plays the dust
puff) when any hunter within 4.8 has `sc`; both crates (town and Falenstine) animate.

## 3. Snow, ash, chimney smoke and other ambient particles

**Before:** every screen rolled its own dice (`Math.random`) for flakes, puffs, sparks, motes, den bits and rain.
**Now:** `src/world/ambientClock.js` (seeded hash, mulberry32, `clockPuffs`, `seededBurst`/`seededEmit`, `ClockBits`).
- Snow and ash: closed-form flakes on a world-anchored lattice in World 1's time (`place(i, T, cam...)`), wrapped round
  the camera: two cameras see the same flake in the same place.
- Village chimney smoke, the alchemist's bubbles, forge sparks and smoke: puff k leaves at world time k/rate with dice
  seeded by place and k; a late screen starts each puff already `age` seconds along.
- Fireflies/motes (`fx.makeMotes`), tide-falls spray, torch flicker: fixed seeds, World 1 clock.
- Den particles (velthra, morrowgaunt, quagmaw, varkarn, skyrend, grimthresh, budge nest, bellwarden, ice cave,
  volcano, including ice mist and volcano smoke): `ClockBits` — each bit's life is a fixed length, each life's start is
  fixed dice for (bit, life), and the bit moves in fixed 1/60 s steps from the start of its life, so every screen,
  whatever its frame rate or arrival time, computes the same path. Bellwarden ripples: fixed by where the drip lands.
  Skyrend rain is closed-form in World 1's time; its lightning strikes at a fixed moment of each 6 s slot on a fixed rod.

## 4. PvP hits

**Before:** `pvp_hit` changed the struck hunter's health only; no flush, no burst.
**Now:** the struck hunter's client sets `hurtT` (the act carries it to every screen) and calls `player.hurtFx` from
the attacker's side, which relays act `h` like a monster's blow.

## 5. Pet leg cycle

**Before:** each screen ran the pet's legs from its own clock (combat-build: "pet leg phase differs").
**Now:** the owner integrates a stride phase (`petStride`) and sends it as `pe[10]`; other screens draw that phase
(blended forward across the turn). Older clients (10 elements) still pass and integrate locally.

## 6. Late arrival mid-buff

**Before:** the War Cry / Pack Tactics ring and aura were made only at cast time, so a hunter who came into view later
saw nothing.
**Now:** `keepBuffAuras` (skillfx) makes the lasting aura for whatever buff timer is running and no aura is drawn;
`tickRemoteFx` calls it for every figure, so the rest of the buff is shown.

## 7. Mana Shield and Phase on World 1

**Before:** guards were drawn (hunter_fx) but World 1's monster damage ignored them.
**Now:** a `hunter_fx` guard also feeds `claimGuard`: only barrier/phase, only if worn (`gear_report.ench`), only within
1.5 s of a monster's blow, and limited by a credit that grows only by the worn chance on each blow (at most 2 banked).
Barrier: up to 30% less monster damage for 3 s (armour + barrier capped at 72%). Phase: no monster damage for its time
(at most 1.5 s).

## Verification

- `npx vite build`: ✓ built (after fixing a name clash, see failures.md iteration 5).
- `npm test`: `# tests 1189 # pass 1189 # fail 0` (two existing tests updated for shapes this build changed on purpose:
  loot-feed count 7→10, shared pet pose gains the stride element).
- `npm run test:persistence` (dependencies installed with `npm ci` in `server/persistence`): 41/41.
- `node server/scripts/smoke.mjs`: `smoke ok: two clients on :38741, move + chat in sync, /healthz ok`.
- New tests: `server/tests/ground-items.test.js` (4), `server/tests/guard-authority.test.js` (3),
  `tests/gaps-sync.test.js` (9).
- Two-browser probe: see below.

Two-browser probe run 4 (`scratchpad/gaps/probe.mjs`, two SwiftShader clients at about 1.5 fps under load, raw output):
- Ground: both screens hold the same stack `g7801d320d883478399a3` at (72, 73.9), same phase 0.1554, same clock
  (offset from wall -0.001 / -0.002 s), shared. Bea walked onto it: Bea bag 3, Bea record 3, Ann record 2, 0 stacks
  left on both screens. **Verified.**
- Snow: flakes 0-4 at the same world time are identical on both screens to 3 decimals. **Verified.**
- Crate: open on A then on B one sample later (A open/B not yet; after A closed, B still open, A closed) — the lid
  follows with the act's delay; both open and close were seen on B. Timing only, not a mismatch in state.
- Pet: A's own stride 3.37, B received `pe[10]` = 1.6 (sampled at different moments); the probe did not read B's drawn
  stride (wrong field path), so leg agreement on screen is **not verified** by the probe (covered by unit tests).
- Late War Cry: B received `bf.wc` 7.7 after arriving late; the probe's read of B's remote aura returned false
  (field path in the probe may be wrong) — **not verified** in the browser; covered by a unit test only.
- PvP (injected `pvp_hit`): B's own hurtT 0.3; A's read of B's flush returned 0 — **not verified** in the browser.


## Not matching / not verified (stated plainly)

- Ground stacks live in World 1's memory: a server restart clears them (the record already gave them up, as with a stack
  that crumbles). Gear outside the boss-drop list is shared only after the migration is applied and
  `GROUND_GEAR_GRANTS=1` is set.
- Short-lived combat bursts (`fx.burst` from hits, skills, deaths) still roll their own dice per screen: same place and
  colour, not the same sparks. Volcanum's and the Yeti King's ceiling spikes (`volcanoSpikes.js`, combat area) and
  the fishing jumps in `gatherSite.js` (builder A's area) still use `Math.random`.
- The login-screen camp (`camp.js`) was left alone (not World 1).
- Particles from the shared `fx` pool can be dropped differently on a busy screen (pool cap), and the forge/alchemy
  level-of-detail gates depend on each hunter's distance.
- A den bit that dips under the floor is hidden at the first frame it is seen there, so on screens with different frame
  times it can vanish one frame apart.
- No manual check on monstergate.online (not deployed).
