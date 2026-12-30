# Party, finder and arena audit

Base c39512f, audit/party-and-arena-dec30. All times UTC. No production writes during checks. The social contract is a four-person hunting party with one leader, Colosseum brackets of 1v1, 2v2 or 3v3, indivisible parties for team events and server-timed role and ready answers.

## Failures before changes

2026-12-30 10:29, iteration 1. Baseline 587 passed. Reproduced these gaps with new tests, including real sockets. Retry the exact failed assertions after correcting the following causes.

- Three simultaneous invitations gave 2 members instead of 4. Invitations without the new party ID stayed solo after the first acceptance. Promotion did not expire an old invitation (missing expected exception). A disconnected host could leave a non-null ghost party. The invite card expired before start + 55,000 ms on a device whose clock differed from World 1.
- LFG kept Ann as leader instead of Bea after promotion. A role answer after expiry gave queued, queued instead of idle, idle. A final ready answer between expiry and tick sent all four to a den, bypassing the timeout. A new block at that stage still allowed a party to form. Validate on input as well as on the clock.
- The arena accepted both a fallen teammate and a second queue over a practice proposal (two missing expected exceptions). Solo team tickets survived joining a party and a broken-up party could enter Glassfall Vale. The signup screen still allowed an offline member (true instead of false). Refresh the roster at signup, while waiting and at confirmation.

## Retry and review

2026-12-30 10:32–10:35 UTC, iteration 2. Server and invite-card fixes passed 12/13. The team menu still returned true instead of false because it checked size and leadership only. Added the shared teammate check to competitive signup, practice and the character sheet. The rerun passed 13/13 and all 600 focused checks at this point. Browser checks covered a fourth hunter, keeping a name while teammates move, transferring leadership, submitting both confirmations and changing characters without leaving stale UI. Both touch emulation and desktop passed with simulated frames.

2026-12-30 10:35 UTC, iteration 3. Changing a party after one confirmation and before a rival replied produced a falsy assertion on !w.p(id).pvpProposalId. The server waited until the next tick or final reply. Check every reply with the same roster, activity and health checks as the clock, preserving the unrelated side. Retried the exact scenario successfully. All 14 new regressions passed.

The production build passed with the existing bundle warnings. Persistence passed 63/63. Two-client server smoke passed movement, chat and health. Local WebSocket clients verified an early exit from 2v2, late results during 1v1, four hunters reaching a single shared den with the correct roles and six hunters in 3v3. After reconnect, the returning hunter retained the team and match. All five peers received the swing.

Implementation commit d4a1448a36ef9838212cb7ebb288226575ba6223, identical tree to local f4d0816. See the PR for the full suite and final checks. No live accounts used, no changes to persistence, ratings or loot rules. Approval pending before merge or deployment.

Critic reviewed the recent online play, gameplay, visual and streaming failure records. Proposal for review only — pair each successful queue test with a change of leader, roster or availability between the penultimate reply and the server tick. Assert the players, original queue position and resulting seats, including the unaffected side. The server cases here cover timing and ownership gaps that the baseline did not exercise. No workflow rules changed.

2026-12-30 10:38 UTC. Final targeted run passed 601/601 with no skips, cancellations or failures.

## Follow-up on the full suite

- 10:40 UTC, iteration 3 client trials. Five immediate party actions returned code rate, “Slow down.” The limit is four per second. With 3.2 seconds before promotion the real clients completed invitations, loot acknowledgment, promotion, kick, team formation and confirmation, with each premade trio intact on a separate side. Retain the limiter.
- 10:41 UTC, iteration 3 touch trial. “locator.tap: Timeout 30000ms exceeded” waiting for the evade control to stabilize under software rendering. The active button passed a center hit test. Direct browser taps triggered roll and attack, and the continuation passed faint, respawn, Mira dialogue, crafting, character switching, the merchant purchase and the remaining assertions with an empty error list. The original runner retained the failed exit code, so rerun the full sequence with coordinate taps.
- 10:46 UTC, iteration 4. World 1 part 2 failed “a fainted hunter cannot accept a Colosseum ready check” with “Error: waitUntil timeout”. Reproduced locally. Early team release prevented entry correctly but returned without the expected pvp_confirm error. Restore that response after releasing the invalid team. The retry passed the original socket test and all 29 mechanics-pass-6, Colosseum and field cases. Full checks rerun on the PR. No release.

## Finder load check

10:51 UTC, iteration 5. Expanded local suite, 624 of 625 passed. A queue of 100 with nobody healing failed “AssertionError [ERR_ASSERTION]: 128 ms” against 100 ms while a browser was also running. Each potential group leader caused the same role availability check per instance. Reuse those answers within a single matchGroup invocation only. Keep all quick groups, social exclusions, party order and queue order unchanged. New case covers arrival, changing instances and leaving. At 10:55 all 67 finder checks passed including the unchanged time limit. Fifteen alternating runs on the same machine measured 20.627 ms median CPU before and 0.319 ms after. Deep comparison against c39512f gave identical outcomes in 2,000 seeded queue scenarios including 1,646 matches.

10:54 UTC, iteration 5 browser follow-up. “locator.tap: Timeout 90000ms exceeded” on .faint-skip. The hunter had automatically returned to idle before the automation tapped Return now. The prior touch trial confirmed manual return. Check automatic return and restored health in the final full pass without racing the two paths. See PR checks for the final verification commit.
