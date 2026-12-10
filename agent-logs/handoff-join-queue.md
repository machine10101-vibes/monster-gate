# Task handoff template

- Task ID / branch: World 1 join queue / `mg-servers/join-queue` (PR #498)
- Iteration (1–6): 5 (rebase onto main after #499)
- Designer spec and acceptance criteria: FIFO join queue; hello.caps; idle kick caps; support_staff lookup; #499 create/list RPCs + resume-name; queued hunters not created until admit
- Implementer changes and commit: rebased onto `6eab852c`; `admit()` holds list/create/`protocolCreateError`/stored name; tests for queued create deferral and queued resume
- Tester commands, results and evidence: `npm test` 1651/1651; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `npm run ci:server` ok
- Failures and retry reason: queued-resume create count included Ann. Logged in `agent-logs/failures.md`.
- Critic proposal (optional): none this pass
- Risk classification: server join path; uses existing service-role client; no schema/auth secret changes
- Human approval / decision: Brandon will merge #498 with #500. Do not merge from this agent.
- Deployment status: not deployed
