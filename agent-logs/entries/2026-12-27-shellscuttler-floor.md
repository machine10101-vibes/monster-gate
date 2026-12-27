# The Shellscuttler no longer sinks its shell into the floor when it snaps

- Request: "fix the crab monster claw test". `tests/shellscuttler-model.test.js` failed now and then ("shellscuttler_1: blow 0 goes -0.07 m into the floor"), last on PR #967, which had not touched the crab.
- Branch `claude/shellscuttler-claw`, from main `851d6a05`.

## Cause
- Not the claw, and not only the test: the crab in the diver's helmet really sank 7 cm into the ground just after about one snap in ninety.
- Its shudder as it winds up goes by World 1's clock. Now and then that leaves one foot planted far behind as it lunges, and `settleFeet` (`src/entities/footfall.js`) brings the whole body down 11 cm so the leg can reach. The helmet hangs too low for that.

## Change
- `src/entities/shellscuttler.js`: `give: 0.4` for its feet, the setting `giveFeet` has for one so low that it would be on the ground. Nothing else about it changes: damage, timing, reach and size are as they were.
- A new test sets the clock itself and goes through 160 moments, some of them the unlucky ones. It fails every time without the change (-0.073 m) and passes with it.

## Checks
- About 1,400 snaps in the helmet after the change: never below the points of its nails (-0.002 m). Its feet land where they did in every blow; at a scuttle, within 1 cm of before.
- Its own test file and the related monster tests: 76, none failed. The full suite: see Release.
- Not checked: by eye in the game.

## Failures
- 2026-12-27, looking for the cause, iterations 1 to 3. First thought to be the claw, then the air hose that trails from the helmet; measured, neither goes below the floor. The third measurement, of the whole model, found the body coming down.

## Release
- 2026-12-27: asked for by the owner ("merge and publish the crab fix"). The full suite 4,470/4,470 and the build passed on the branch; on PR #970 `test-and-build` and `verify` passed at the first run. Squash-merged as `843b78d8` at 04:06 UTC.
- Site: published at 04:07 UTC (Pages run 52054549982). The live `monsters` file holds the change.
- The World 1 production verification passed on the merge commit (run 52054549993, 04:31 UTC).
- World 1 was not deployed: only `src/entities` changed, which it does not run. No migration and no Supabase function.
- Not checked: by eye in the game.
