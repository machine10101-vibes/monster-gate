# Task handoff template

- Task ID / branch: World 1 join queue + support_staff / `mg-servers/join-queue` (PR #498)
- Iteration (1–6): 4 (iter 3: hello caps; iter 4: rebase onto main, support_staff lookup)
- Designer spec and acceptance criteria: FIFO join queue; hello.caps; no idle-kick without idle cap; MAX_CONN_PER_IP; `isStaff` from `public.support_staff` via service-role client, cache ~60s, fail closed; no `STAFF_USER_IDS`
- Implementer changes and commit: rebase onto main; `createStaffLookup`; persist adapter `isSupportStaff`; docs/env/render drop `STAFF_USER_IDS`
- Tester commands, results and evidence: `npm test` 1637/1637; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `npm run ci:server` ok
- Failures and retry reason: iter 3 supabase mock `this` in arrow maybeSingle. Logged in `agent-logs/failures.md`.
- Critic proposal (optional): none this pass
- Risk classification: server join path, staff skip, healthz; uses existing service-role client; no schema/auth secret changes
- Human approval / decision: pending. Do not merge.
- Deployment status: not deployed
