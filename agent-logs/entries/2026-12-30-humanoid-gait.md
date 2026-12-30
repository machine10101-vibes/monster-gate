# Humanoid monsters: walking, running and jumping from the waist down

Base 08bc3638, branch ccr-d039e19a-ie5asf. All times UTC, 2026-12-30.

Asked for: on the humanoid mobs and bosses of the monsters checklist only, better movement from the waist down. Their walk, run and jump looked odd.

## What was wrong

Measured with a new rig, `agent-logs/humanoid-gait/gait.mjs` (`MODE=list | measure | trace | sheet`; `ROOT=` shoots another checkout for before and after). 150 monster types build; 94 are fighters on the shared rig (`man.js` → `fighterMoves.js` → `footfall.js`), and 90 of those stand on two legs with their knees before them and no toes.

- At the pace they hunt at they did a long, low lunge-walk: hips about 14 % of the leg lower than standing, knees bent up to 125° in the swing, one foot always down. Nothing ran.
- Off the floor (a boss's leap, a knock-up) the legs hung stiff and straight.

## What changed

`src/entities/footfall.js`, only for legs that are `upright` (two, knees forward, no toes; the flag is worked out in `giveFeet`):

- `W.jog` says how far it has broken into a run (Froude 0.3–0.8). `W.run`, which the authored run stances and arm swings go by, is as it was.
- `manGait`: how long a foot stays down, where it lands, how high and how early it is picked up. Walking is as authored; running, each foot is down for less than half its turn, so it is in the air between them, and the heel is picked up behind.
- A foot the leg can no longer reach has pushed off and leaves the floor, so the hips need not drop to keep it there (the drop is capped at 8.5 % of reach on its way, 20 % before).
- `offFloor`, `leaping`, `inAir`: with the hips above what the legs can reach and moving up or down, the knees come up on the way up and both legs reach for the floor on the way down. A pose that bends the knees itself is left alone, and so is anything that hangs in the air all the time (`W.floats`).

`src/entities/fighterMoves.js`: on its way an upright fighter stands a fifth out of its stance crouch, and its hip rise follows `jog`.

Beasts, birds, toed fighters (grimmaul, vorgrath, moonbound, belfryfiend) and everything not on this rig are unchanged.

New test `tests/humanoid-gait.test.js` (15): the flag, stroll, run (flight, heel lift, hips up) and jump for six kinds, and a floater left alone.

Two pinned numbers moved, both for the intended change, each with a comment in the test:
- `tests/monster-steps.test.js` quillmarrow floor allowance 0.20 → 0.23 m: the last link of his smoker's chain hangs 0.218 m into the floor at a run (0.188 m before).
- `tests/greater-demon-model.test.js` chain ends on the floor at 3.4 m/s for more than 55 % of frames, was 60 %: 143 of 240 now, 155 before; he is no longer crouched and is off the ground between steps.

## Failures and retries

- 13:20, iteration 1. Approach: lowered the `W.run` threshold for upright legs, less crouch for every fighter, anything with hips above leg reach counted as airborne. Full suite: 12 failures in 11 model files, all passing on base (124/124). Exact errors: dark-dwarves "running: his left hand is 0.10 m off the haft"; blood-acolyte "chase: sleeveL hangs at -0.597"; cyclops "herdmaster at 3.4 m/s: it slid 0.308 m while he went 2.38 m"; hellcaller "one hoof up after the other: 0.4559,0.4562"; lanternmaiden "3.2: 2.91 m across"; mothcaller "chase: down is -0.848"; belfryfiend "handL: -0.087, idle at 4, 0: 0.10"; brannoch "1.2: his boots clear the floor by -0.111"; cinderkin "chase: 0.0999 m from its head, 0.289 from its body"; evaine (2) "behind her … 4.68 m"; grimmaul "handR is down for 15 of 144". Root cause: `W.run` also blends in the authored run stances and arm swings, so every upper body changed; the crouch change reached non-upright fighters; floaters lost their body drop. Retry: keep `W.run`, add `W.jog` for feet and hips only; crouch change only for upright; airborne only with vertical motion. Outcome: 2 left.
- 14:05, iteration 2. hellcaller "one hoof up after the other: 0.4559,0.4562" and evaine "behind her … 3.68 m". Root cause: the new step shape also applied to authored steps on the spot (a dance); Evaine never has her feet down and was still read as leaping. Retry: new shape only while going; `W.floats` for those whose idle is already airborne. Outcome: both pass.
- 14:15, iteration 3. monster-steps: "it runs: a planted foot slides at 0.84–1.71 m/s" for nine kinds. Root cause: with the smaller hip drop, a planted foot behind was out of the leg's reach and got dragged. Retry: such a foot pushes off and is picked up. Outcome: then "it steps as it runs: 1" for five big bosses (feet picked up the moment they landed in front); fixed by only letting go a foot that is behind. Passes.
- 14:55, iteration 4. Full suite: greater-demon chains (above), patchwork "hoof 0.9998, foot 1.031", tomb-jackal "2.656 m to the neck, and 2.577". Root cause: I had halved the walking foot lift, which flattened Patchwork's hoof-against-foot difference, and standing 45 % out of the crouch undid the jackal's low stalk. Retry: walking lift as authored (×1), stand 20 % out of the crouch. Outcome: both pass; the demon's number moved as noted.

## Checks

- `npm run build`: passed (existing bundle warnings).
- `node server/scripts/smoke.mjs`: "smoke ok: two clients on :35235, move + chat in sync, /healthz ok".
- `npm test` (three shards, on the final code): 6042 passed, 0 failed (2064 + 2283 + 1695).
- `npm run test:persistence`: not run; nothing saved or loaded is touched.
- By eye: contact sheets before and after for pirate, orc warrior, holy knight, dark elf scout, cyclops king (`pirate-before-after.jpg`, `orc-knight-before-after.jpg` beside the rig). These are drawn by the game's own Monster class in a browser. Not checked in a live World 1 fight.

## Checklist and release

PR #1044. Monsters checklist: 88 humanoid cards got one more sentence in their note, "Legs: new walk, run and jump (#1044)."; status, pictures and dates untouched. Evaine and the Blood Abbess are on the same rig but float, so they move as before and their cards were left alone. Humanoid-looking monsters that are not on the shared fighter rig (lesser demon, snow yeti, wraith, bell warden and others) were not changed.

Drive copies of the monsters checklist: not refreshed in this task. No picture or status changed, only that sentence, and a refresh means pulling every file of the page again; the copies will carry it at their next refresh.

Released 2026-12-30. PR #1044 passed all checks on head 58524349 and was squash-merged at about 16:35 UTC as fcdf552b. "Build and publish GitHub Pages" passed for that commit; at 16:47 UTC https://monstergate.online/version.json gave build 04d9ed5, the next commit on main (#1043, merged by another session), which contains fcdf552b. Client only: no World 1 deploy was triggered for this change and nothing under `supabase/` changed. World 1 /healthz answered ok on build 04d9ed5df8f2 (deployed for #1043, not by this task). "World 1 production verification" for fcdf552b was still running when this was written.

Proposal for review only: tests that pin an exact margin on a shared rig (chain on the floor 60 % of frames, hem 0.20 m) could state the base value in a comment, so the next rig change can tell an intended shift from a break.
