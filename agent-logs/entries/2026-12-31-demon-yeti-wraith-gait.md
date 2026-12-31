# Lesser demon, snow yeti and wraith: movement from the waist down

Base be0131cf, branch ccr-d039e19a-ie5asf. 2026-12-31, times UTC. Follows `2026-12-30-humanoid-gait.md` (#1044); asked to do the same for these three, which are not on the shared fighter rig.

## What each one is

Looked at with `agent-logs/humanoid-gait/gait.mjs` (new `GAITS=leap`: the state a monster's own brain puts it in for a leap).

- **Gate Wraith**: has no legs and no walk rig (`model.walk` is undefined); it floats. Nothing from the waist down to change. Not changed.
- **Lesser demon**: two legs on a hock with toes, so it was left out of the humanoid rule. It already ran with both feet off the ground (14 % of the time at 3.6 m/s) but 13 % of its leg lower than it stands, and in the air its legs hung.
- **Snow yeti**: four "legs" (it goes on its knuckles). At 3 m/s on legs 3.2 m long it should walk, and does (Froude 0.28). Its ground gait is right for its size and is unchanged. In its leap its legs hung straight.

## What changed

- `src/entities/footfall.js`: `giveFeet` takes `man` (walks and runs as a man does, for one the two-legs-no-toes rule does not catch) and `tuck` (which legs are drawn up off the floor, where it is not a man). `inAir` has its own angles for a leg on a hock and leaves the hock alone.
- `src/entities/lesserDemon.js`: `man: true`; running, it stands 28 % out of its crouch.
- `src/entities/snowYeti.js`: `tuck: [2, 3]`, its hind legs.
- `tests/humanoid-gait.test.js`: two more tests (17 in all).
- `agent-logs/humanoid-gait/gait.mjs`: `GAITS=leap`. Before and after: `agent-logs/humanoid-gait/demon-yeti-before-after.jpg`.

## Failures

- 00:30, iteration 1. Approach: `man: true` for the demon with the humanoid in-air angles. Outcome by eye: legs still hung in the air. Root cause: `inAir` skips a knee the pose has already bent past 0.85 rad, and a leg on a hock always is. Retry: own angles for toed legs, no skip. Outcome: tucks.
- 00:50, iteration 2. New test: "its hips are 0.130 of its leg under where it stands". Root cause: the demon's own RUN stance crouches 3 voxels against 1.6 standing; the shared rule does not reach its own pose code. Retry: stand 28 % out of the crouch at a run in `poseLesserDemon`. Outcome: passes at under 0.11.

## Checks

`npm test` in three shards on the final code: 6055 passed, 0 failed (2118 + 2227 + 1710). `npm run build` passed. `node server/scripts/smoke.mjs`: smoke ok. `npm run test:persistence` not run: nothing saved or loaded is touched. Judged by eye on contact sheets drawn by the game's Monster class in a browser; not in a live World 1 fight.

## Checklist and release

PR #1050. Monsters checklist: the lesser demon's and the snow yeti's cards got one more sentence in their note; status, pictures and dates untouched. The wraith's card is untouched. Drive copies not refreshed: no picture or status changed.

Released 2026-12-31. PR #1050 passed all checks on head 74757588 and was squash-merged as b9a7c12f. "Build and publish GitHub Pages" passed for that commit and https://monstergate.online/version.json gave build b9a7c12 at 10:31 UTC. Client only: no World 1 deploy was triggered and nothing under `supabase/` changed. "World 1 production verification" for b9a7c12f was still running when this was written.
