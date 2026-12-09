# Task handoff template

- Task ID / branch: MG-SEC-11 (data side) / `mg-dev2/char-create-rpc`
- Iteration (1–6): 1
- Designer spec and acceptance criteria: Server-side `create_character` RPC, slot + unique name + reserved words, service_role only, no production apply, no `server/` edits, document World 1 cutover.
- Implementer changes and commit: migration + docs/character-api.md + reserved names in client/edge + tests; `server/` not edited
- Tester commands, results and evidence: `npm test` 1534/1534 pass; `npm run build` ok; `npm run test:persistence` 41/41 pass. Smoke not run (no core-loop change). Migration not applied.
- Failures and retry reason:
- Critic proposal (optional):
- Risk classification: persistence / security / database schema — human approval required; do not merge; do not apply migration
- Human approval / decision: pending
- Deployment status: not applied, not deployed
