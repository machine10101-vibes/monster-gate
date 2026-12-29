# Monster Gate gameplay audit • December 29, 2026

Branch `audit/gameplay-actions-dec29` starts at `87c05d9`. The release check found that same build on monstergate.online and a healthy World 1 server. This pass concentrates on the boundaries between touch controls, menus, character changes and World 1 transactions. The previous inventory and combat fixes are included in the regression checks.

## Findings and changes

| Player action | Observed failure | Change |
| --- | --- | --- |
| Swipe vertically with the follow camera | A 180-pixel swipe selected the object under the finger. | Both axes count toward tap distance. The camera still tilts only in free mode. |
| Use multiple fingers or switch away mid-press | A different finger or a release after blur could talk or cast. An unrelated release could also end an attack or shield. | Track the pointer that started the action. Clear that ownership on cancellation, loss of capture or blur. |
| Use a dropdown or edit text | Enter, Space and arrow keys also reached the attack, evade and movement bindings. | Let selects and editable text handle their keys. Ordinary gameplay shortcuts still work. |
| Switch characters during a hire | A delayed success charged the next hunter 500 gold. A stale response could clear a newer request's busy flag. | Associate the receipt with the active request and the character key. Invalidate earlier requests on welcome. |
| Switch characters during an equipment loan | A refusal cleared an unrelated pending loan and returned the wrong weapon. | Settle only the pending exchange that originated the request. A reconnect still resolves a lost answer against the server roster. |
| Lend or drop worn gear | A refusal left a hunter unarmed, could award an equip objective for undoing a drop, or could remove a newly equipped shield. | Remember when a loan was worn. Restore it only into an available compatible slot, retaining upgrades without new quest credit. |
| Receive Exchange or ground drop replies after changing hunters | A late Exchange success could be applied to the wrong purse. Rejected drops could place goods, materials or potion counts on the wrong hunter. | Check the character key. Treat a stale Exchange result as unresolved. Ignore ground callbacks for other characters. Closing just the panel still permits settlement. |
| Fill the last slot while a World 1 drop is pending | A definite refusal used ordinary pickup limits and silently discarded the return. | Restore the original goods or parts once. A timeout does not refund. A forced return may temporarily put a bag above capacity. Ordinary pickups still obey the cap and the hunter can free space. |
| Spend supplies | Invalid counts could create stock or corrupt the outgoing batch in a direct function call. | Reject negative, zero, fractional, nonfinite and nonnumeric counts before spending. No normal UI route to invalid counts was established. |

## Test evidence

- All 11 new cases in `tests/action-ownership.test.js` passed. The broader targeted run passed 241 tests including those 11, the previous transition regressions, input, skills, crafting, NPCs, loot, reconnects and the Exchange.
- The production client built. Existing import metadata and dynamic import warnings remain. All 63 persistence tests passed. The local smoke test synchronized movement and chat across two clients and passed the health check.
- The catalog sweep seeded the required resources, skills and patterns for each piece. All 1,172 recipes consumed the expected materials, all 529 found pieces could be granted, all 1,701 equipment cases and 1,683 storage cases passed. The 16-skill progression report completed. It estimates rates and does not simulate a whole playthrough.
- A separate in-memory World 1 WebSocket session hired Gunnhild. A server refusal restored the equipped +3 iron sword. Successful lending removed it from the player's bag and server record, then retrieval preserved the upgrade. No real account or purchase was used.
- Frozen local client in Chromium on desktop (960×600) and emulated touch (896×414), low graphics, normal guest saves. Both runs passed keyboard or touch movement, evade, attack, duplicate lethal frames, return to town at full HP, Mira dialogue and quest progress, interrupted jobs, leaving and rejoining, a fresh Mage and return to the original hunter, and a rejected +2 Sharpness sword drop. Both also passed the tap and shield ownership probes, canceled cast, vertical swipe, dropdown Space, delayed potion refusal across character keys, material refund and timeout. Zero page exceptions. Edge cases used injected input events and simulated replies.

## Reproduction and retries

All times are UTC, December 29, 2026, on this gameplay audit. The first seven failures are the pre-fix run of `node --test tests/action-ownership.test.js` at 13:52:18. Each was repeated after correcting the cause to check the same condition. All seven passed in the first focused rerun, then again with four additional cases.

| Iteration and check | Exact result before the fix | Cause and retry |
| --- | --- | --- |
| 1 • vertical swipe | `1 !== 0` | Follow mode ignored vertical displacement. Count it and verify one deliberate tap still works. |
| 1 • button ownership | `true !== false` | An unrelated release could trigger Talk. Require the owning pointer and check blur, normal release and the other actions. |
| 1 • form input | `2 !== 0` | A dropdown received the gameplay bindings as well. Exclude form editing and recheck ordinary Space. |
| 1 • refused weapon | `null` instead of `'steelsword'` | The loan omitted its worn state. Retain it and check quest credit and upgrade preservation. |
| 1 • hire | `500 !== 1000` | The old receipt debited the active hunter. Bind it to the original request and confirm the new hire alone costs gold. |
| 1 • pending loan | `undefined` instead of `{ give: { id: 'ironsword' }, slot: 'weapon', hire: 'gunnhild' }` | One refusal settled the wrong loan. Retest with a second pending exchange. |
| 1 • Exchange | `{ ok: true, gold: 100 }` instead of `{ ok: false, code: 'market_unknown' }` | The receipt had no character check. Verify the ordinary receipt and changed-character result separately. |
| 2 • 13:55:59 socket setup | `true !== false` on a loan away from the tavern | The distance check applies to hiring. Loans can be made away from the tavern. At 13:56:12 the test used the server's busy condition for an actual refusal. It passed the refusal, then the successful transfer and retrieval. No distance rule was changed. |

## How to repeat

Run `node --test tests/action-ownership.test.js tests/gameplay-transitions.test.js tests/tavern.test.js tests/market-request.test.js tests/mg-input.test.js`, then `npm test`, `npm run test:persistence`, `node server/scripts/smoke.mjs`, `node tools/progression-audit.mjs` and `npm run build` with dependencies installed. Repeat the browser steps on a frozen client without hot reload. Use a fresh guest per viewport. Send two lethal hit frames, check one faint, speak to Mira after returning, interrupt a smelt, leave and restore the hunter, then switch to a new Mage and back. Inject refusals and a timeout without making any real trades.

## Review and release

- Code commit `70914d007c5df14580a600de29e34a7a7e4241f0`, tree `505a6e3ed5e57a905b89a08d1ef92cbbaf237073`. The review commit adds the log and handoff. The full suite, World 1 verification and XP checks are reported in the pull request against its exact head.
- Risk centers on client inventory, the optional worn flag on a pending loan and action handling. Live authenticated two-player sessions, real transactions and physical devices were outside this check. The change does not modify World 1, the database, authentication, pricing, drop rates or balance.
- The recent failure review included stale state, timing assumptions, randomly chosen inputs and competing browser workloads. Proposed improvement for review: add a delayed-reply fixture that changes hunters before delivering each success or refusal. Verify both characters and the new request's busy state, using the hire and Exchange tests as examples. No workflow rule changed.
- Submitted for review. No merge or publication in this pass.
