# Task handoff template

- Task ID / branch: MG-SEC-11 World 1 character RPC / `mg-servers/character-rpc`
- Iteration (1–6): 1
- Designer spec and acceptance criteria: Switch World 1 create/list from direct `characters` inserts/selects to `create_character` / `list_characters` RPCs (PR #491). Map `slot_limit` | `name_taken` | `name_invalid` to protocol errors. Keep saves/updates. Minimal `world.js`. Tests with RPC mocked. `npm test` and `npm run ci:server`. PR against main, do not merge.
- Implementer changes and commit: World 1 create/list via RPCs; protocol error mapping; tests
- Tester commands, results and evidence: `npm test` 1616/1616, `npm run test:persistence` 48/48, `npm run ci:server` ok
- Failures and retry reason:
- Critic proposal (optional):
- Risk classification: player persistence / auth / security (human approval before merge)
- Human approval / decision: pending
- Deployment status: not deployed; no production writes
