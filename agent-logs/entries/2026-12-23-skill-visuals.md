# New looks for skills, attacks and the hunter's body, all five classes

- Branch claude/skill-visuals, rebased on 86fb4977 (one shared file, src/systems/skillcast.js, merged without conflict).
- Goal from the owner: go over the skills, attacks and the hunter's movement for every class, with better details and a more exciting look.
- Looks only: no damage, reach, cost, cooldown or release time changed; nothing under server/, src/data or supabase/, so World 1 needs no redeploy.
- Swings: the weapon ribbon is a curve through the blade's path instead of straight pieces, and skills made with a blade draw one too (src/engine/trail.js, player.js updateTrail).
- Marks: each class has its own mark on the ground, laid on the slope it stands on (src/engine/sigil.js).
- Fire, smoke, rings, cracks and glows redrawn in src/engine/vfx.js so they read by day as well as by night.
- Lasting zones (Consecration, the poison pool) have a drawn ground that moves on World 1's clock.
- Afterimages on the fast skills (src/engine/afterimage.js): five at most, three on medium, none on low.
- Hurl Axe throws an axe that turns end over end (src/systems/boltArt.js).
- Body: knees gather in the wind-up and the weight drives on after the release; a melee hit leans further in (player.js pose).
- Tools: agent-logs/skill-visuals/gallery.mjs (film strips), cost.mjs (draw calls, triangles, time, leftovers). New tests: tests/skill-visuals.test.js.

## Failures and causes
- Holy ground and poison pool invisible: sceneClock(game) gives NaN; it takes a time or nothing.
- skill-motion: "v.streak is not a function". Its stand-in effects lack the newer calls; called with ?. now.
- Afterimages cut holes in light shafts because they wrote depth first; drawn later now.
- hunter-human-motion: "ironsword: both feet off the floor for 7 of 78 frames". Extra knee bend on basic swings; taken out. Whirling skills also keep their height, since the bend made the feet slide (27 to 47 cm).

## Checks, on the rebased code
- vite build: passed. All tests (tests/*.js and server/tests/*.test.js): 2,790 pass, 0 fail. Smoke: ok.
- Two hunters on a local World 1 (agent-logs/remote-combat/check.mjs, run from a copy with effect density held at 1 and drawing off, first three weapons a class): 112 of 112 actions, every skill and 28 swings, drew the same kinds of effect on the watching screen; no warnings or page errors. It counts effect calls; it does not compare pictures.
- casts.mjs, all 154 casts, before and after the body change: mean foot slide 10.3 to 10.5 cm; hop, turn speed and gaze unchanged.
- Pictures of every skill and 9 melee weapons' swings by day, samples by night and on low: no shader errors. Before and after: agent-logs/skill-visuals/before-after.jpg.
- cost.mjs against main (high): fewer draw calls for four classes of five (sword 84 to 75, staff 77 to 56), dagger 39 to 41. More triangles, for a moment, where afterimages show: at most 360k in one frame (Blink); on low they are off. Nothing left in memory after two rounds of every skill.
- Not checked: a real phone or a real graphics card; everything here is drawn in software.

- After bringing in main at d1bcbf57 (187 resculpted weapons among it; player.js merged without conflict): build and smoke ok, all tests 2,807 pass, 0 fail, and the ribbons still follow the new blades of six weapon kinds.

## Release
- The owner asked for this to be merged and published on 2026-12-23. No World 1 deploy: nothing it loads changed.
- PR #871, squash `76b80957`; GitHub checks `test-and-build` and `verify` passed. Pages run 51389566614 and World 1 production verification 51389566631: success.
- Two-hunter check repeated on the code merged with main: 111 of 112 ok. The one GAP, a hammer swing, was the check counting per-frame upkeep calls (148 frames on one screen, 34 on the other); 12 repeats had identical effect calls.
- #825 (wading) reached main just before and also touches player.js, so all tests were run again on `76b80957`: 2,822 pass, 0 fail; build ok.
