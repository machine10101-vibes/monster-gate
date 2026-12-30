# Online play handoff

- Task online-pvp-finder on audit/online-pvp-finder-dec29
- Iteration 4 of 6
- Design and acceptance criteria are in the accompanying online-pvp-finder entry. Protect the current arena and group, deliver visible actions in order and preserve server authority.
- Implementation 5d0b48b069b2ea77bcb6a955d0ce47a8774d9c78 changes the client session, group UI, action relay and presentation. Ten regression tests are in tests/online-handoffs.test.js.
- Tester ran npm run build, node --test tests/online-handoffs.test.js, the 759-test multiplayer selection, npm run test:persistence and node server/scripts/smoke.mjs. All passed. Local multi-client and Chromium evidence is in the entry. Both browser layouts passed. Iteration 4 replaces a source formatting check with a live client assertion. All 12 tests in the affected files passed. See PR checks for the complete test suite.
- Failures and retry reasons are recorded per iteration in 2026-12-29-online-pvp-finder.md.
- Critic proposes repeating the two-character browser lifecycle trial on queue changes.
- Risk is limited to gameplay message order, cosmetic direction and session UI. Older clients can omit yaw. No schema, account, balance, payment or infrastructure changes.
- Human decision on merging this audit is outstanding. No production deployment. Release both client and World 1 and repeat with independent signed-in accounts.
