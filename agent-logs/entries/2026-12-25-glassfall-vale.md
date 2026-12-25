# 2026-12-25 — Glassfall Vale: a five-works battlefield

- Request: a PvP battlefield with the content of a five-base resource-control battleground (two sides with a home
  base each, five capture points each with a place to rise, scoring that runs away the more is held, a faster variant,
  a mode against AI, a snow variant, a currency, two reputations with quartermasters, feats and titles), "themed for
  our game" and "our own", not a copy.
- Branch: `claude/battlefield`, from main `18f569f2`.

## What it is

Glassfall Vale is where the Ninth Gate burst and rained gateglass. Two companies fight over it: the Cinderguard
(crimson, camp Emberhold, north-west) and the Stormwake (azure, camp Wakehold, south-east). The vale has five works,
each with a standard to raise and hearthfires to rise at: the Kilns, the Saltpans, the Broken Gate on its moated isle,
Beacon Crag (six metres up, two ramps) and the Delve (five metres down, three ramps).

| Their battleground | The vale |
|---|---|
| 15 a side to 1,500 | Pitched Battle: 10 a side to 1,600 gateglass, 25 minutes at most |
| A faster rated mode with locks | Skirmish: 5 a side to 800, colours up in 4 s, works sealed 20 s after they are taken, 12 minutes at most; the only mode that pays Laurels |
| Training against AI | Drills: straight in, beside and against the companies' own soldiers at three skills; 40% pay, no win or loss |
| A winter variant | The Long Snow: nobody sees past 30 m; every Saturday and Sunday (UTC), or chosen for a drill |
| Graveyards | Hearthfires: the fallen rise in waves at the nearest fire their company holds, or in camp |
| Honor | Vale Marks |
| Conquest | Laurels |
| Two reputations | Renown with each company: Stranger, Known, Trusted, Sworn, Banner-kin |
| Quartermasters with armour, weapons, tabards | Hesk Ironbrand and Maren Tidewell beside the Colosseum board: a suit of plate, three arms and a standard (cape) each |
| Achievements, a meta, titles | 13 feats and Master of Glassfall; six titles worn under the name |

Ours alone: the Gate surges every three minutes and pays 60 gateglass to whoever holds the Broken Gate (warned 20 s
ahead); gateglass comes in at 0, 2, 4, 7, 12, 40 every two seconds for 0 to 5 works; nobody is hurt in their own camp
or may strike out of it, and the other company's camp is shut.

Main moved while this was built (#910: the Colosseum opens at level 20 and matches within tiers of ten levels,
"matches, duels and practice alike"). The vale is signed up for at the same board, so it keeps the same rule: battles
and drills open at level 20, a party musters in one tier, and each tier musters on its own clock with soldiers filling
the rest (`server/pvpField.js` `tierFor`, from `server/pvp.js`).

## Where it lives

- `src/data/battlefield.js`: the map (ground, obstacles, ways), modes, scoring, weather, standings, pay, feats, titles,
  the record. `src/data/valeGoods.js` and `valeGear.js`: the quartermasters' lists and the gear.
- `server/pvpField.js`: muster, soldiers, colours, gateglass, hearthfires, surge, pay, buying. `server/fieldPaths.js`:
  soldiers' ways. `server/pvp.js`, `pvpBrain.js`, `pvpSkills.js`: the Colosseum's match, brain and skills, taught the vale.
- `src/world/battlefield.js`: the vale drawn. `src/systems/valeBattle.js` and `src/ui/vale.js`, `vale.css`: what the
  hunter is told and shown. The Colosseum's board has a Glassfall Vale page.
- `supabase/migrations/20261225082414_world_reward_vale_gear.sql`: the grant list, restated whole, with 18 new ids.
  **Apply it when this is published, then rename the file to the version the database records.**

## Decisions worth knowing

- The record (`state.pvp.field`) is written by World 1 after a battle and merged one level down so the hunter's own
  saves do not wipe it. The client's saves carry the same record, as they carry Combat Points: an edited client save
  could change marks. Imports reset it.
- The plate and the standards are the companies' own colours on the game's plate and cape builders. The six arms are
  drawn on forms the game has (Volcanum's fire-forged ones, the Grandiose's tide-forged ones) with their own names,
  numbers and requirements; no new weapon models were made.
- All 18 pieces are bound (`bound: true`): they cannot be traded or listed.
- A purchase takes the marks, saves, then grants the piece; if the grant fails the marks are put back and saved.
- Soldiers are the Colosseum's champions under a `soldier` flag, with orders handed out every few seconds from the
  state of the works.

## Failures and retries

- Iteration 1, map symmetry test: ground heights differed between a point and its mirror. Root cause: ramps and the
  Delve were written by hand for each side. Fixed by building one half and folding it with `fold(p) = {x: -p.z, z: -p.x}`.
- Iteration 1, causeways: the four causeways sat on the moat's quarters, not across them. Root cause: angle off by π/4.
  Fixed; the test walks each causeway.
- Iteration 1, walkable test: a 0.83 m step beside the Delve's west ramp could be walked over. Root cause: the pit wall
  stopped short of the ramp's shoulder. Wall lengthened; test added.
- Iteration 1, rise spots: two hearthfires put the risen inside an obstacle; a `fieldStart` pose faced out of the camp.
  Root cause: spots written before the props. Moved; the test rises a fighter at every fire and in both camps.
- Names and bounds: "Skywatch" was already a place in the game, so the crag is Beacon Crag; the vale was moved to
  z −716…−524 after its first place overlapped ground the client uses.
- 2026-12-25, iteration 1, soldiers-only battle: the score crawled and nobody left their camp's end. Root cause
  (`server/fieldPaths.js`): joining the waypoint graph and skipping ahead both used the 26 m straight-walk test, so a
  fighter far from any node was sent back to one behind them. Fixed by separating the line test from the walk test and
  letting graph joins reach 62 m. Retried: five soldiers-only battles all reach the goal (312 to 720 s of battle).
- Iteration 1, `npm run test:persistence`: 61 of 62. Root cause: `pvp-rating.test.js` pinned the exact shape of
  `state.pvp`. Test updated to expect `field` and to check an import cannot forge it. Passed.
- Iteration 1, first browser run: the board did not show. Root cause: the check opened it away from the sign in
  Gilantre without saying so, and the game closes it when the hunter is not near. Check fixed (`away: true`).
- Iteration 1, HUD: the tally overlapped the hunter's frame at 1120 px and the map sat under the sound buttons.
  Narrowed and moved; checked again in a picture.
- Iteration 1, gear tests: three tests failed (`great-instances`, `instance-relics` twice). Root cause: they pin
  the grant list to "everything a monster drops" and expect every granted piece to be tradeable; the vale's pieces
  are sold and bound. `great-instances` now compares its own migration with the one before it; `instance-relics`
  expects drops plus the vale's list and leaves the vale's bound pieces out of the tradeable check
  (`tests/vale-gear.test.js` checks they are bound). Passed.
- Iteration 1, `tests/vale-gear.test.js`: wrong import (`getArmorSet`; it is `painterFor`), and `tradeable` returns
  undefined, not false, for a bound piece. Test fixed. Passed.

- Iteration 1, two-client check: the title Ann wore did not reach Bea's screen. Root cause: hunters near by are told
  through `quantizedPlayer`, which did not carry `title` (only `playerView` did). Added; a test compares the patch.
- Iteration 2, two-client check: `ReferenceError: titleById is not defined` on every frame of the client, and no
  hunter was drawn. Root cause: my edit put the import inside the comment at the top of `src/net/worldView.js`; the
  build passes because the name is only looked up when a view carries a title, which the first run never did. Import
  put with the others. Retried: passed.
- Iteration 2, two-client check: "Bea does not see Ann where she is". Root cause in the check, not the game: Bea, a
  level 1 hunter standing at the other company's home works, was felled and rose in her own camp 170 m away, out of
  sight. The check now keeps both on their feet while the screens are compared.
- Iteration 3, two-client check: one hunter did not come online within 120 s. Root cause: two software-rendered
  browsers loading at once; one hunter alone came online in 99 s with no error. Wait raised to 240 s. Passed.

- Merge of main `791f9b25` (#910, level tiers): conflicts in `server/pvp.js` (two lines side by side: kept both) and
  `src/ui/coliseum.js` (the board's tab rule: kept the vale's tab and the level gate). No markers left
  (`git diff --name-only --diff-filter=U` empty). Every check below was run again after the merge.

- Iteration 4, two-client check after the merge: "Bea should read Ann's title". Root cause in the check: it read the
  nameplate 1.5 s after the title was set, and the name is drawn again on the frame after World 1's next word of Ann,
  which took 3.3 s on two software-rendered browsers. The check now waits for it. Passed (the rest of that run had
  already agreed: works, tally, fighters, each other, result).
- Seen in a picture: "The Kilns is ours". The call-outs now agree with the works they name (a test lists them).

## Checks

| Check | Result |
|---|---|
| `npm run build` | passes |
| Every test file (`tests/*.js`, `server/tests`, `server/persistence/tests`), in parallel groups, after the merge of main | 3,663 pass, 0 fail (11 min). Run before the call-out wording fix; `tests/battlefield-data.test.js`, `tests/vale-gear.test.js`, `server/tests/pvp-field.test.js` (24) and the build were run after it |
| `npm run test:persistence` | 62 pass |
| `node server/scripts/smoke.mjs` | `smoke ok: two clients … move + chat in sync, /healthz ok` |
| `node tests/quest-check.mjs` | exit 0 |
| Soldiers-only battles (five, both modes, three skills) | every one reaches the goal; 0.24 to 0.71 ms a tick on average |
| One hunter, a drill in clear weather and in the Long Snow (`agent-logs/glassfall-vale/drill.mjs`) | board, reveal, the vale from nine places, colours raised, works taken, results and pay; no error on the page |
| Two hunters of level 34 on a local World 1 (`agent-logs/glassfall-vale/world1.mjs`), after the merge | both muster in tier 30; 0 problems once the title check waited: both quartermasters stand by the board; a purchase takes 40 marks and the piece is in the save; Bea reads Ann's title; each fights for the company asked for; both see Ann raising; works and tally the same on both screens three times running; fighters within 0.14 m; each sees the other where World 1 has them; the same result on both; Laurels for the winner only; the record is saved |

Pictures: `agent-logs/glassfall-vale/`.

## Not done here

- The migration was applied to the database at publish and recorded as `20261225082414`; the file was renamed to
  match and the tests that name it updated. The live function body is the file's, byte for byte (same md5).
- The six arms use weapon models the game already has, under their own names; the plate and the standards are in
  company colours.
- A hunter's vale record is saved the way Combat Points are, and has the same exposure to a client that writes its
  own save.
- No ESLint config in the repo, so no lint run.


## Release

- Approved by the owner ("Yes, merge and publish, apply the migration and redeploy World 1"). #913 squash merged to
  main as `c27b34ff` on 2026-12-25 after `test-and-build`, `verify` and `verify-xp-persistence` passed on the commit
  merged with main (`e22ba762`, which also took in #911 and #912 with no conflict). The whole suite on that commit
  here: 3,666 pass, 0 fail.
- Database: migration `world_reward_vale_gear` applied before the merge and recorded as `20261225082414`. Checked
  after: it is the latest migration, the live function body has the file's md5, and only `service_role` may run it.
- Published: the Pages run (51759716061) passed.
- World 1 redeployed on Render at `c27b34ff`: `dep-dcn32lrtqb8s73bp67a0`, live at 09:05 UTC, under two minutes. The
  startup log shows "monster-gate world v1 on :10000" and no error. The repo's World 1 production verification run
  (51759716082) passed after it.
- No edge function changed.
- Not checked on the live game: a muster, a drill or a purchase, as each needs a signed-in hunter of level 20 or
  more. World 1's own `/healthz` and the live site are not reachable from this session's network; the verification
  run reaches them.
