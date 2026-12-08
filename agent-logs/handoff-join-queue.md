# Task handoff template

- Task ID / branch: World 1 join queue / `mg-servers/join-queue`
- Iteration (1–6): 2 (iteration 1: helper + throttle test fixes)
- Designer spec and acceptance criteria: server-side player cap with FIFO join queue; env-tunable; staff bypass; idle kick; protocol + mmo.js hooks; no UI
- Implementer changes and commit: `server/queue.js` plus a thin `world.js` surface; PROTOCOL.md; `src/net/mmo.js` events
- Tester commands, results and evidence: `npm test` 1623/1623; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `npm run ci:server` ok
- Failures and retry reason: `startWorld` dropped `verifyMembership`; `lastStatusAt: 0` skipped the throttle. Logged in `agent-logs/failures.md`.
- Critic proposal (optional): none
- Risk classification: server join path and healthz; no persistence/schema/auth secret changes; membership check order unchanged (still `identify()` before enqueue)
- Human approval / decision: pending. Do not merge.
- Deployment status: not deployed
