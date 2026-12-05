# Quagmaw, the Mire Hydra (round 2, monster 2 of 3) — build notes

Date: 2026-12-05. Worktree branch `worktree-agent-aeafaa3a12809c98d`, based on 37b5f1c. Mirrors Velthra.

## Failures and retries
1. 2026-12-05, task: inspect Falenstine terrain for the gate site, iteration 1. Approach: one Bash call with a
   heredoc + cd + node. Exact error: the tool refused the compound command ("too complex to verify") in the worktree.
   Root cause: worktree isolation rejects chained heredoc commands. Retry: wrote the script with the Write tool to the
   scratchpad, ran `node <script> <worktree>` alone. Outcome: worked (site at local -52,-12 in Saltmarch Hollow).
2. 2026-12-05, task: monsters.js emissive condition edit, iteration 1. Approach: python insert helper that splices a
   suffix with `a[:-len(suffix)]`. Exact error: none thrown; the `velthra || thornling` clause vanished from the line
   (`... 'tuskbeetle' ||  && !((this.type === 'quagmaw' ...`). Root cause: an empty suffix gives `a[:-0] == ''`, so
   the anchor was dropped. Retry reason: caught by reading the diff before building. Outcome: restored the Velthra
   clause and placed mine after it; re-checked the diff showed only additions.
3. 2026-12-05, task: Bogling mud-spit impact VFX, iteration 1. Approach: `vfx.ring(..., { axis: 'y' })`. Exact error:
   none at runtime yet; reading src/engine/vfx.js showed axis is either omitted (flat), 'cam', or a vector, so 'y'
   would `lookAt(NaN)`. Root cause: assumed an axis-name API. Retry: dropped the axis (flat ring). Outcome: fixed
   before it ran.
4. 2026-12-05, task: tests/quagmaw-den.test.js, iteration 1. Approach: first draft of the den test. Exact error:
   `not ok 1 ... error: 'a winding approach'` and `not ok 2 ... error: 'flooded hollows open off the boardwalk'`.
   Root cause: my test treated V.path/V.hollows (local cells) as world coordinates and measured the boardwalk only,
   not the cavern stretch to her. Retry reason: test bug, not a den bug (BFS reachability already passed). Outcome:
   measured in local cells and added the cavern leg; 8/8 pass.
5. 2026-12-05, task: full `npm test`, iteration 1. Exact error: `not ok 167 - Oakhollow's Monster Gate ...` regex
   `this\.velthraDen\]\.filter` did not match. Root cause: budge-nest.test.js pins the `dens` getter list, which
   now ends with `this.quagmawDen`. Retry: appended `this\.quagmawDen` to the regex. Outcome: 11/11 pass.

## Progress
- Baseline before changes: `npm test` 1069 pass, 0 fail.
