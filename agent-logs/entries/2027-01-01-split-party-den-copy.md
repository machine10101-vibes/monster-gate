# Split-party re-enter: felled boss stays down

- Task ID / branch: `cursor/split-party-den-copy-2149`, from `2575e358` (main).
- Iteration: 2.
- Designer spec: a 4-player party clears a den and kills the boss. One hunter leaves (`party_leave` / `finder_leave`), exits, and re-enters within KEEP_MS while the others stay inside. They must not get a live boss or a finder board that offers a free re-kill. A new copy is allowed (former mates keep theirs); its kills stay done, as waiting would.

## Cause

`known()` will not put a hunter into a copy somebody else still occupies. Walk-in already made a new copy from what they held (`make(inst, last)` / `take()`), so the boss on that copy was already dead. `outlook()` asked `known()` only, got nothing, and reported the boss as up. Group Finder ranks and the board treated that as a free kill.

## Change

`server/denCopies.js` `outlook()`: when there is no copy they can walk into, use the felled boss on a copy they still hold. `known()`, `settle()` and `reserve()` are unchanged.

## Failures

- Timestamp: 2027-01-01, iteration 1. Task: split-party den copy. Attempted approach: assert server `boss.dead` after leave / out / re-enter. Exact error: none; that path already cloned the dead boss. Root cause: the live-boss report was `outlook()` while they were outside. Retry reason: pin the board (`up`, `backAt`) and the nest snapshot. Outcome: that assertion failed (`true !== false`) before the outlook fix, and passes after it.

## Checks

- `node --test --test-name-pattern 'whoever leaves a party' server/tests/den-copies.test.js`: pass (the new case).
- `node --test server/tests/*.test.js`: 740 pass, 0 fail (includes den-copies, finder-runs, party, instance tests).
- `npm run build`: pass.
- `node server/scripts/smoke.mjs`: pass (two clients, move, chat, `/healthz`).
- Persistence, browser core-loop and live World 1: not run; no save, auth or client movement code changed.
- Deployment: none. Do not merge.

## Critic

Recent failures are merge-conflict log files and test setup, not this path. No rule change proposed.

## Status

Committed for review. Awaiting human approval. Not merged, not deployed.
