# World 1 logout location — 2026-12-04

The account save and the World 1 spawn position were separate. Logout waited for the account save but not World 1's database write. A fresh login could also return the old row once the final write had left the queue but had not committed. Reproduced that race over real WebSockets by delaying a disposable character's final database write.

World 1 now confirms its accepted location before the browser logs out, and the read barrier waits for an in-progress write. Normal World 1 shutdown drains final character positions before closing the queue. Existing movement validation is unchanged: the client's coordinates only detect a stale position. No schema changes, migrations, authentication configuration changes, or access to production characters.

Regression checks cover the rejoin race, logging out at the Exchange and returning there in a new World process, and stale-location or database failure. Also verified the actual server entry point under SIGTERM with isolated persistence.

During verification an immediate second test request hit the intentional per-session save limit; the regression test now advances its clock. The first full suite also showed that the position-checkpoint capability did not belong in the existing social feature array; it is now advertised separately on welcome. Release awaits approved commit and CI.
