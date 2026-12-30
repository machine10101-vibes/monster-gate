# Monster Gate online play, PvP and Looking for Group

Task online-pvp-finder, 2026-12-29 Pacific. All times below are UTC on 2026-12-30. Base a6320eb0012950382d967c863e7f61459019711a. Code 5d0b48b069b2ea77bcb6a955d0ce47a8774d9c78.

## Acceptance

An old arena can update a record without affecting a new fight. One hunter owns the finder UI and a clear counts once. When an action arrives before a movement tick, every eligible observer has its actor. Observers see the turn the caster made. Existing area, match, instance, damage and progression rules stay in force.

## Failures and retries

- 04:23:53 · iteration 1 · baseline. The existing 660 checks passed. All eight new cases in tests/online-handoffs.test.js failed.
  - Old match end gave 1 exit instead of 0. Stale arena frames gave [0, true, 20, 40] instead of [17, false, 10, 2] for HP, defeat, opponent HP and x. The client treated messages from an earlier match as current. Filter events by match ID and preserve the old score notification.
  - Ready response threw "socket closed" after the open check. Catch a failed send and let the matching panel report the connection problem.
  - Replayed group credit gave 8 instead of 7. The welcome already contained that mark. Count a new clear only when the instance count advances.
  - The last hunter's report r1 survived instead of null. A delayed guide replaced tide with budge. Clear old session state and check the requested instance.
  - "caster must be visible before the first swing" failed with two sockets. The action relay ran before the observer's first delta. Send a first visible pose under the existing area rules.
  - Direction was 0 instead of 1.25 on the 3D character. Older buffered movement overrode action aim. Send normalized cosmetic aim and hold it through the interpolation delay.
- 04:24:52 · iteration 1 · 7/8 after those changes. Expected a null notice, got "You are not connected to World 1." The test double had no open socket for the welcome subscription. The real client has one at welcome.
- 04:25:00 · iteration 2 · supplied a connected test socket and repeated the checks. All eight and the expanded set of 757 passed.
- 04:27:00 · iteration 2 · six-client trial. "assert.ok(group.every(h=>h.s().denCopy))" failed. The first copy deliberately has a null ID. At 04:27:31 checked the actual shared copy and all four occupants with normal monsters and nodes instead. Passed without a gameplay change.
- 04:30:21 · iteration 3 · Chromium UI trial after disposal gave [1,1,"ready",0,2] instead of [0,0,"idle",0,0] for overlay, listener, state, PvP panel and role buttons. The second character had two overlays and four buttons and sent no finder_confirm. The overlay subscription and interval, frame and controls outside the overlay had no owner at shutdown. Dispose all of them with the client and cancel pending callbacks. Desktop and touch-layout trials each sent pvp_confirm and finder_confirm for both characters. Each disposal left zero overlays, listeners, arena panels, role buttons and run frames. The finder was idle.

## Verification at iteration 3

- Production client build passed. The server smoke passed movement, chat and health with two clients. All 63 persistence tests passed.
- 759 focused tests passed with zero failures or skips, including ten new regression cases. Coverage includes arenas and spectators, reconnects, skills, queues, parties, group runs and revives, remote actions, social features, trade, gathering and loot.
- Local two-client World 1 sessions exercised movement and rendered character state in both directions, swings, chat, leaving and returning to view, remote removal and reconnect without duplicates. All 86 active skills produced a matching event, visible actor, cast timer and correct facing across the five classes. Observer HP stayed unchanged. The appearance of individual particles remains a visual check.
- Six local sockets exercised an early 2v2 exit into a new duel followed by late results, then four players joined one Orrery run as tank, healer and two damage dealers. In a separate 3v3 all five peers received the disconnect, rejoin and subsequent swing. The returning hunter kept the same team and match.
- Full-suite results and extended Chromium checks are tracked in the pull request. No writes to production, account changes or deployment. Both the website and World 1 require release for all fixes.

## Review

Reviewed the recent failure history. The focused checks missed ordering and cleanup across two consecutive sessions. Proposed improvement for approval only: run the same two-character browser trial on future queue changes and verify one confirmation per character and zero surviving controls. Verify by running once against a6320eb and once against this change.

## Iteration 4 and browser verification

- 04:34:48 and 04:36:24 UTC. Desktop and touch Chromium passed movement, evade, attack, death and respawn, Mira quest progression, village interactions and character change with no page exceptions. At 04:36:56 two separate WebGL pages on the local test server showed each other moving, swinging and casting Spark and Warcry. The rendered figures moved in opposite directions and their attack and cast frames changed.
- 04:44:46 UTC. Both PR and World 1 test part 2 failed "Attack nearest uses bow range, and a later result does not move a hunter who already left" at tests/mechanics-pass-7.test.js:57. Exact failure was "The input did not match the regular expression /if \(wasIn\) this\.game\?\.leavePvpArenaFromServer\?\.\(msg\)/". The source check expected a single line while the new guard protects the entire block. The bow and sword reach assertions passed. Replaced the two source matches with simulated leave and final score frames, checking one exit, cleared match and both notifications. At 04:45:14 all 12 cases in the two affected files passed. No change to gameplay in this retry. Rerun both complete workflows on PR #1034.
