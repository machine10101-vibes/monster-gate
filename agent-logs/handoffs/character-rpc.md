# Task handoff template

- Task ID / branch: MG-SEC-11 World 1 character RPC / `mg-servers/character-rpc` (PR #499)
- Iteration (1–6): 2
- Designer spec and acceptance criteria: Hold merge of #499. Resume-name spoofing: always reject slot_limit/name_taken/name_invalid even with a resume token; resume display name from slot/DB row never hello.name; never write session.name onto characters.name. Tests for resume+reserved, resume+taken, resume keeps stored name, save never writes a client-chosen name. Push same branch, wait for test-and-build + verify, then squash-merge #499 and poll /healthz.
- Implementer changes and commit: hello catch always maps create errors; resume matches slot.charId / stored name and does not create from hello.name; session.name from row/slot; persistStateFromSession omits name; adapters and api.write ignore name on save
- Tester commands, results and evidence: `npm test` 1622/1622, `npm run test:persistence` 49/49, `npm run build` ok, `node server/scripts/smoke.mjs` ok
- Failures and retry reason:
- Critic proposal (optional):
- Risk classification: player persistence / auth / security
- Human approval / decision: merge #499 after this fix and green CI (Brandon)
- Deployment status: not deployed until squash-merge of #499
