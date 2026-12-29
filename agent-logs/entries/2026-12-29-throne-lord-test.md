# 2026-12-29: The throne lords' test no longer depends on chance

- Request: "Yes make the Shadow King test predictable". It had failed once on main after #1021, on "nightfall once he is badly hurt".
- Only `server/tests/throne-crew.test.js` changes. The game and World 1 are as they were.

## What changed

- The test of the two throne lords now gives `Math.random` a fixed run of rolls (`t.mock.method`, put back by itself when the test ends). Both lords fight the same fight every time.
- Before, each attack was picked by chance and the test waited 90 seconds of game time for one of them. About once in 4,400 runs it did not come up.
- The tests of the Dark Prince and Black Rock were read too. They only ask for two different attacks, and a boss never picks the same one twice running, so chance cannot fail them.

## Failures and retries

- 2026-12-29, first version, iteration 1. No test failed, but the fights were not all the same: hundreds of slightly different ones in 6,000. Cause: the rolls were fixed just before the fight, and World 1 is already ticking while the hunter joins, so some had been used by then. Retry: they are fixed at the start of the test. All the same.

## Checks

- The changed test, repeated 2,800 times for each lord, four at once on a busy machine: 5,600 passed, 0 failed, one and the same fight for each lord.
- With the enraged attack broken on purpose, it fails for both lords. It still finds the fault it is there for.
- The whole file: 8 passed, 0 failed.
- `npm run build`: passed. `node server/scripts/smoke.mjs`: "smoke ok".
- The full suite was not run here, as no other file changes. The pull request's checks ran it, and all passed.

## Release status

- Released. #1023 was merged as `5ecea147` on 29 December 2026 (UTC) with all its checks passed.
- "Build and publish GitHub Pages" and "World 1 production verification" passed on main. The site serves build `9cc33f7`, a later commit that has this one in it.
- World 1 did not need a deploy: only a test and this log changed. It still runs `ae717a16`, which has the tavern.
