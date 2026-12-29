# Monster Gate gameplay quality audit

December 29, 2026 · `audit/gameplay-quality-dec29` · review required

The audit started at ae717a1. The base advanced to 46f19f4 during testing. Its only change was the tavern release note. The work changes the client and its tests. World 1, the database schema, account access, memberships, drop rates and progression targets are unchanged.

## Findings and corrections

| Player action | What went wrong | What changed and how it was checked |
| --- | --- | --- |
| Forge and reconnect | Three spent fangs could reappear because recipe costs never entered the outgoing inventory batch. | Report each bar and monster part once. A local World 1 socket test forged a Budgefang Blade, relinquished a helm, rejoined and checked the blade, the missing helm and the exact remainder of each ingredient. |
| Sell or discard equipment and reconnect | A reward snapshot could restore a piece already removed locally while its removal was waiting to send. | Subtract outgoing gear IDs before merging the snapshot. Test a pending sale alongside a different reward. |
| Send inventory changes and gold over an interrupted connection | A thrown socket send discarded both batches, including the unsent part. | Clear each batch only after its own send returns. Throw on each send in turn and verify the first successful send is never repeated. This cannot confirm delivery of an already-sent frame. |
| Forge a two-handed weapon while carrying a sword and shield | Automatic equipping pushed a 40-slot bag to 41. | Check the resulting equipment and bag together. Keep the original set worn when the new weapon fits only in the bag. Test equipping again after freeing a slot. |
| Move equipment between storage tabs | The crate rejected its own item as a duplicate. Equipment could also be worn directly from storage. | Move the existing slot to an unlocked tab with space. Require withdrawal before equipping. Check uniqueness and full destinations. |
| Sort stored materials | A tab move could save a partially moved stack and give a second quest deposit. | Complete the transfer in memory, save once and skip the deposit event. Moving 23 of 54 shrimp preserves all 54 and yields just the original deposit. |
| Collect multiple arrow piles | After taking six arrows, Take All left the final three open places in a 99-arrow quiver unused. | Account for remaining capacity across stacks of the same type, keeping other types separate. |
| Switch arrows or remove, store, drop or lend a quiver | The arrows could overflow the bag, or an exchange could be started with nowhere for them to go. | Count the net space for the old and new stacks. Check before moving the quiver. Test a full bag, an even swap and a loan to Ashdown. |
| Drop gear on World 1 | A failed local removal could still request a drop. A refused drop returned a plain sword with both upgrades and enchantment missing. | Require a successful removal. Keep a single-use refund for that hunter with the original attributes. Test rejection, repeated callbacks, a protected knife and a change of hunter. |
| Smelt or work through a disconnect, logout or return to camp | The independent timer could finish a second bar while the hunt was held. | Cancel unfinished jobs and their poses at these boundaries. A simulated clock retains the first completed bar, cancels the next one and checks the UI has closed. |
| Change characters | The shared avatar could retain the last hunter's controls, faint state, combat effects and hunt progress. A fresh character had no saved state to overwrite those values. | Reset actions and the local hunt on exit, return from caves or rifts, and keep cooldowns per character. Start a fresh hunter at Oakhollow. Test death, motion and class effects on the shared avatar. |
| Face the Dark Prince | The lance attempted to use an undefined 3D vector constructor. Both streaks disappeared on a fully built model. | Import the constructor. The test places the real model in a scene and checks both streaks originate at its orb. |
| Play a fallback camp attack | Static analysis found an out-of-scope mage flag in a fallback windup. | Use the actual monster type. The usual dedicated model may bypass this branch. This is a defensive correction. |

## Coverage

- The catalog sweep used a fresh, eligible hunter for each of 1,701 gear entries. It checked 1,172 recipes for exact costs, second-craft rejection and reconciliation, plus 529 found pieces. All 1,701 equipped and came off. All 1,683 entries accepted by storage moved across tabs, refused equipping from the crate and came back out. This exercises item rules with requirements met, not each acquisition path in the field.
- `node tools/progression-audit.mjs` modeled all 16 skills against the existing level 99 target. No balance adjustment was indicated.
- `node tools/terrain-audit.mjs` examined 151 lands. No mismatched ground or water seams appeared. All 16 candidate road steps in seven clusters passed the runtime walking check at 1, 0.5 and 0.25 unit increments. Five bank clusters, four path ends and the road connectivity report are map review leads. The check does not prove all paths between objectives are traversable. No map edits were made.
- The local production build completed with existing chunk-size and import warnings. 222 targeted checks and 63 persistence tests passed. A local World 1 server passed its two-client movement, chat and health smoke check.
- Development guests and local test data only. No live saves, hosted Supabase writes, real wallets or payments were used. Hardware devices, real network outages and all combinations of party, quest and world state remain outside this verification.

## Failure and retry record

All times are UTC on December 29, 2026. The implementation iterations below are separate from setup retries.

| Time | Work and iteration | Attempt and evidence | Cause, next step and result |
| --- | --- | --- | --- |
| 11:35–11:36 | Setup | Git proxy checkout returned certificate errors and HTTP 401, 400 or 404. | The proxy route did not provide the checkout. Used the verified public repository over HTTPS, with the supplied CA. |
| 11:40 | Inventory and combat, 1 | Initial regression run failed 9 inventory checks. Observed 3 instead of 0 fangs, 41 instead of 40 slots, gear move 0 instead of 1, two store events, last arrow pile 0 instead of 3, quiver removal true instead of false, ammo result undefined, missing pending spend and incorrect gear reconciliation. The lance emitted 0 instead of 2 streaks. | Missing spend and equipment checks, non-atomic tab moves, miscounted arrows and undefined THREE. Corrected the paths above. 101 related tests passed on rerun. |
| 11:44 | Browser setup, 1 | System Chromium failed with `/usr/lib/chromium/chromium: not found`. A separate server process gave `net::ERR_CONNECTION_REFUSED`. First cold start returned HTTP 504 for trystero and noble imports. | Used a packaged headless Chromium, served and drove it in one isolated shell, warmed dependencies and prebundled the imports. |
| 11:45–11:50 | Browser setup, 1 | Font HTTP 403, then `page.waitForFunction: Timeout 240000ms exceeded` and a renderer crash. | Vite excluded symlinked dependencies. Allowed the frozen server to read those directories and logged world-loading stages. The font errors stopped. The exact cause of the crash was unknown. |
| 11:50 | Timed activities, 2 | The controlled reconnect test produced `2 !== 1` completed bars. | Queues were independent of simulation steps. Cancel on hold and hunter exit, then clear shared avatar state. 151 focused tests passed. |
| 11:54 | Browser setup, 2 | `page.waitForFunction: Target crashed` after Raising the mountains while the full suite was running. | Available memory fell below 1 GiB. Resource pressure was suspected. Separate the full run from the next browser pass. |
| 11:55 | Gear returns, 3 | A simulated refusal returned `true undefined undefined` for ownership, upgrade and enchantment. Dropping a loaded quiver moved a bag from 40 to 41. | A fresh gear grant discarded attributes, and a forced removal skipped the arrows. Added a reversible drop and a shared unloading check. 200 focused tests passed. |
| 11:56–12:02 | Broad tests, 3 | `npm test` reported 5,591 passes, one failure, no skips. `tests/skill-matter-fx.test.js` ended with `'test failed'` after 288 s, before reporting its four tests. | Root cause unconfirmed. Reran that file with a smaller JS heap to isolate the output. All four comparisons passed unchanged in 317 s, including paired caster/observer visuals. |
| 12:02–12:05 | Desktop browser, 3 | Frozen Chromium run reached a rendered world. The camp save assertion expected quest step 1 and read 0. | The debug query enables `freezeSaves(true)` and `sessionOnly`. The probe confirmed the flag and absence of a local hunter save. Use a normal development guest without the query for persistence. No change to the intentional debug safeguard. |
| 12:10–12:12 | Mount integration, 4 | Both GitHub shards numbered 3 failed the mount wiring assertion in `tests/mounts.test.js`. A separate local run produced 21 passes and the same failure, `every hunter who enters the world is given the account's mounts`. The checks API did not allow annotation lookup (HTTP 400), so the failed workflow logs were used. | New-character initialization was inserted between two calls the contract expects to stay together. Restored the original rebind and sync sequence before setting the new spawn. No evidence of a missing paid mount. Kept the assertion unchanged. All 222 targeted checks, the build, persistence, catalog sweep and server smoke passed on the correction. |

## Browser checks

The game ran from a frozen copy of the tested source on the development server with reloads disabled. Chromium used software WebGL, the Low graphics preset and the game's lighter startup path. These are functional tests. They do not measure frame rates on player hardware.

- Desktop at 960 × 600 registered W, Space and J as movement, evade and attack. Two simulated lethal server messages produced a faint and a full-health automatic return to Oakhollow at (72, 73). Mira's dialogue advanced The Restless Gate to step 1 with two journal pages.
- A separate 896 × 414 touch session without debug flags started a Paladin with the Squire Hammer in hand and in the hotbar. Touch drag, evade, attack and Return now worked. The world reported 20/20 HP back at Oakhollow. Mira's dialogue advanced and remained at step 1 after leaving and re-entering the hunt.
- On a connection hold and again on entering camp, the interrupted station job performed zero completions and kept all three ore. A fresh Mage started at (72, 72.5), with no shield, War Cry, test cooldown, hunt rank or quest kills from the Paladin. Reselecting the Paladin restored (70.6, 71.5), the test cooldown, rank 4 and four kills. No uncaught page errors were recorded in the touch run.
- The desktop run without debug flags also passed the save and character-switch checks with zero page errors. A simulated `ground_busy` response returned an iron sword with its +2 upgrade and Sharpness enchantment intact. A subsequent drop attempt for the protected knife sent no request.
- These browser passes used 85943e6. The subsequent adjustment moves only the account mount lookup, which returns immediately for guests. The unchanged account mount test and other focused checks were rerun after that adjustment.
- Inputs used real browser events. The harness created local characters, positioned the hunter at Mira, advanced dialogue, supplied the lethal frames and invoked the hold directly. A separate socket check exercised an actual local World 1 disconnect and rejoin.

## How to repeat the checks

- Run `npm ci`, `npm ci --prefix server/persistence`, `npm run build`, `npm test`, `npm run test:persistence` and `node server/scripts/smoke.mjs`.
- The original full run started before the edits were complete. It includes the new lance test. It excludes the later hold test and the new transitions file. The targeted run covers those and all changed test files on the final code. Across the three logs, matching repeated test names and their counts gives 5,609 passing cases, including 14 additional cases in the focused run. That is a combined result across runs. The 63 persistence tests are separate.
- To reproduce the isolated repeat, run `node --max-old-space-size=1400 --test tests/skill-matter-fx.test.js`.
- The focused run used the following command from the repository root in Bash.

```bash
node --test --test-concurrency=2 tests/{gameplay-transitions,mg-smithing-queue,bones-spirit,world-hold-spinner,quiver,tavern,ranger-beta-fixes,sunless-court,orc-warband,mmo-client,storage-tabs,worn-gear-bag,arrow-recovery,reconnect-bag,legend-swords,mg-input,mg-bag,precious-metals,mount-gear,mounts,mechanics-pass-6,gaps-sync,enchanting}.test.js
```

## Review and release

The implementation is on [PR #1024](https://github.com/machine10101-vibes/monster-gate/pull/1024) at `48a54a512c989766a6e7108f0f2672edfac668f6`. The local tree matched the uploaded tree. The follow-up commit records the audit and handoff only. Review is pending. No merge or production deployment was performed.

After reviewing recent task failures, I recommend a dedicated serial browser job. Freeze the development build, prebundle its dependencies, wait for the game to signal it is ready, then interrupt one timed job and switch between two hunters. Record the last loading stage, resource use and an assertion for each hunter's inventory. The setup retries and extra smelted bar above provide reproducible acceptance cases. No workflow or policy change is included.
