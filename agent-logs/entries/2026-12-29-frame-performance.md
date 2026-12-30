# Monster Gate frame performance

Task perf/hud-stream-poses. Pacific date 2026-12-29. Times below are UTC on 2026-12-30. Base 83ed7cc34667497c7c06cb27cdfb229da694cd44. Implementation d8ae346c8ad45fda53b1405fbf827746ac3e8757.

## Acceptance and implementation

Keep the High preset, all simulation steps, the reveal distances and budgets, and visible animation and shadow quality. Avoid writing the same HUD controls each frame. Check only a padded region of parked scenery between movement or view-distance changes. Keep underfoot objects immediate and preserve distance ordering and ties. Skip the final render traversal of animated body parts only when a conservative bound cannot enter the view or cast into it. Keep off-screen gameplay, poses, skill timers and networking running. Leave mounts and larger or unusually shaped monsters on their existing path.

## Reproductions and retries

- 05:17:30, iteration 1. Fetching main returned "SSL certificate problem: self-signed certificate in certificate chain". Git needed this environment's proxy CA. Supplied the configured CA to Git for this fetch and verified the current main commit.
- 05:22:59, iteration 1. Chromium crowd fixture raised "TypeError: Cannot read properties of undefined (reading 'removePlate')" from Monster.poseFrame. The standalone fixture omitted the HUD hook for off-screen monsters. Added a no-op removePlate to the isolated harness. At 05:23:26 the two-view pixel comparison passed.
- 05:24:26, iteration 1. Separate High boots yielded slightly different game-update medians (12.3 and 12.9 ms) despite cheaper HUD and streaming work. Startup state and active render load varied. For iteration 2 avoid copying the continent on small streaming batches, restore the original stable order of deferred rows and compare the two implementations in one loaded game.
- 05:27:19, iteration 2. A separate two-client test written for the open multiplayer PR #1034 failed the swing direction assertion "0 !== 1.2". At 05:28:15 the unchanged base reproduced it. The performance branch does not include the new action direction messages. At 05:28:22 the identical probe loading #1034's six changed runtime modules alongside this work passed reciprocal movement, swings, casts, chat, distance isolation and reconnect. No network behavior changed here.

## Measurements and tests

Chromium with software WebGL, High, 960 × 600, 3072 shadow map, 150 world-unit stream radius, village start (72, 72.5). The 05:27 paired run alternated the original and updated HUD and streaming methods on the same running game and compared median times. The route replay used the loaded world's 19,234 parked rows and recorded object IDs instead of uploading scenery to the GPU.

| Work | Original | Updated |
| --- | ---: | ---: |
| DOM mutations in 60 unchanged full HUD refreshes | 2,040 | 0 |
| HUD per refresh | 0.0592 ms | 0.0076 ms |
| Stationary reveal call | 0.7775 ms | 0.0050 ms |
| Moving reveal call | 0.7867 ms | 0.0739 ms |
| Game step plus stationary streaming | 15.9 ms | 13.7 ms |
| Final world-matrix pass on 12 characters, 10 behind camera | 0.0656 ms | 0.0133 ms |

- 11 alternating batches per version for HUD (500 calls), stationary (120) and moving (180) work. Route frame i used x + 0.26i, z + 4 sin(i/45) with budget 18. Same 604 rows revealed in the same order. For the combined game step, 15 alternating batches per version, ten steps at 1/60 simulation time per batch and the median of batch medians. CPU only. Device FPS depends on GPU, hardware and scene.
- Separate WebGL comparison with six remote hunters and six boars. With shadows enabled, a forward view and a turn toward the crowd had zero differing RGBA bytes between full and optimized rendering. Timed matrix work separately with 13 alternating batches of 90 scene traversals each. The five desktop and five touch skill controls also went from 2,400 mutation records in 60 steady refreshes to zero in an isolated trial.
- Six new regression tests passed. A 145-case focused run passed, as did npm run build, all 63 persistence checks and node server/scripts/smoke.mjs. Full verification and browser status tracked in the PR. No deployment.

## Review

Reviewed recent failure records for the preceding monster and mount passes. Proposed improvement for approval only: alternate old and new code on identical geometry, clock steps and input traces before reporting a performance change. Check repeated runs and frame pixel differences. The two separate boots above show why scene matching matters.

## Iteration 3

- At 05:29:42 and 05:32:00 UTC, desktop and touch-layout Chromium at High passed cooldown and lock transitions, movement, dodge, combat, respawn, Mira, village purchases and switching hunters. Touch emulation at 896 × 414 also showed a median game step plus stationary streaming cost of 18.0 to 14.1 ms with the same 586 rows in order. The paired runs were faster in 12/15 desktop and 13/15 touch batches.
- At 05:37:09 UTC, PR tests part 3 failed "a working login screen clears the boot failure marker before gameplay" at tests/quality.test.js:68. The required source pattern is this.renderer.render(this.scene, this.camera) before clearBoot(). The renderer call had moved into the rig helper. Tests for the tour glow pass and WorldHold also expect the main loop to call the renderer. Kept all three tests intact, moved the render call back to the main loop inside a guarded callback, bypassed culling on the tour and added a test for it.
- At 05:37:54 UTC all 60 targeted tests, the build and server smoke passed including the three renderer contracts. At 05:38:10 the repeated 12-character WebGL test still matched both views exactly and measured 0.0733 to 0.0133 ms for matrix propagation. Code 8af83652a45c1b210627763741ca59c9943b9246. Final workflow status in PR #1035.
