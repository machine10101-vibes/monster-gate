# Task handoff template

- Task ID / branch: World 1 join queue + legacy caps / `mg-servers/join-queue` (PR #498)
- Iteration (1–6): 3 (iter 1 helper/throttle; iter 2 IP-cap collect timing; iter 3 hello caps + idle fallback)
- Designer spec and acceptance criteria: FIFO join queue at WORLD_MAX_PLAYERS; old clients still get zone_full while queued; hello.caps ['queue','idle']; no idle-kick without idle cap unless IDLE_KICK_LEGACY_MS; MAX_CONN_PER_IP; one spot per account including grace
- Implementer changes and commit: `server/queue.js` idleKickLegacyMs + conn tracker; world.js warnLegacyQueue + caps; src/net/mmo.js HELLO_CAPS; PROTOCOL.md
- Tester commands, results and evidence: `npm test` 1631/1631; `npm run build` ok; `node server/scripts/smoke.mjs` ok; `npm run ci:server` ok
- Failures and retry reason: iter 2 IP-cap collect-after-open timeout. Logged in `agent-logs/failures.md`.
- Critic proposal (optional): none this pass
- Risk classification: server join path, idle kick, healthz; no persistence/schema/auth secret changes; membership check order unchanged
- Human approval / decision: pending. Do not merge.
- Deployment status: not deployed
