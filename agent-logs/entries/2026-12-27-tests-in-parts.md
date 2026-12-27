# 2026-12-27: The pull request tests run in three parts at once

- Why: the `Run tests` step has 25 minutes and needed 16 to 25, by the machine GitHub gives. It cut off #968 with all 4,462 tests passed
  (`2026-12-26-environment-visuals-second-look.md`). The owner approved the split on 2026-12-27.
- Change: in `verify-pr.yml` and `verify-world1.yml` the suite runs on three machines at once with Node's `--test-shard`; each test file is in exactly
  one part. The names to wait for before a merge are the same, `test-and-build` and `verify`. Each now starts after its three parts, fails if
  one of them failed, and then builds the site (and runs the persistence tests, for `verify`). They show up in a pull request's list only once the parts are
  through, so wait for them by name.
- Found on the way: Node reads options only before the file names. `npm test -- --test-force-exit` passed that flag after them, so it never did
  anything, and `npm test -- --test-shard=1/3` would run the whole suite. The flag is left out, so the tests run as they did.
- Why three: by the times of the slow run, 1 part takes 23.5 minutes, 2 take 16.2, 3 take 10.9, 4 take 11.4 and 5 take 10.1. A few long files set the pace
  (`staff-casts` alone is over 6 minutes there).
- `tests/test-parts.test.js` holds the number of parts, the files and the last check together. Four ways of breaking it were tried; each was caught.
- Not changed: `skill-xp-rollback.yml` and `save-reliability.yml`, which run only when certain save files change and have no time limit.

## Checks

- On GitHub, with part 2 made to fail on purpose (`eafc5af0`, #972): `test-and-build` and `verify` both failed, and the other parts ran to their end.
- `npm run build` and `node server/scripts/smoke.mjs`: passed.
- On `eaa25990` (#972): `test-and-build` and `verify` passed. The parts ran 1,587, 1,512 and 1,372 tests, 4,471 together with 0 failed; the last undivided run on
  `main` had 4,469, and this change adds 2. From start to the last check: 9 min 42 s.

## Release

- Pull request #972, squash-merged at 04:14 UTC on 2026-12-27 as `ecfe1179`.
- Pages: run 52055412673 passed; the live site serves that build and opens with no page errors and no missing files.
- World 1: verification run 52055412670 on `main` passed in 12 min 17 s, the first there in three parts. The slowest part took 11 min 34 s.
- No World 1 deploy, migration or edge function: nothing the game or World 1 runs has changed.
