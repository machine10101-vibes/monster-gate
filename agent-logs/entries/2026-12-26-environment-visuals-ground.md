# Environment visuals, pass 3: ground, water, lava, weather and sky

2026-12-26. The third batch of the *Environment and terrain visuals checklist*: 37 ground and cliff cards and 18 water,
weather and sky cards.

## What changed

- **Ground.** All 28 ground sheets are painted again at twice the detail (256 texels over 8 m) on a new painting bench,
  `src/engine/slate.js` and `src/engine/groundPaint.js`: blades and clover in the turf, set cobbles, cut flagstones,
  boot prints on the paths, wind ripples in sand and snow, cracked ice, plates of crust on lava, rock that breaks along
  joints on the cliffs. Each sheet is brought to the average colour and height the old one had (`SHEET_MEAN`), so the
  lands' tints and the borders between lands are as they were. The shader samples them smoothly and sharpens the edges,
  in place of hard squares.
- **Boards at the land borders.** Along the row of cells at a land's edge every sloping cell had an upright wall standing
  out of it. The border row now follows the rule the inside of a land has.
- **Sky.** Clouds are heaps of blocks standing on a floor overhead, worked out from one shared plan, lit from the sun's
  side, grey beneath and warm at dawn and dusk. High streaks above them, a round sun and a cratered moon, stars of three
  sizes with a river of stars. The sky is drawn after everything solid, so only the part that is seen costs anything.
- **Water.** Wavelets, foam that breaks into lace, waves that run in to the shore, a net of light on shallow beds, white
  crests on the open sea only. Falls are ropes of water that break up on the way down, with foam running out from the
  foot, and go dark at night. Rivers carry the same detail downstream.
- **Casindora's far sea** drops out of the way under a built tile. It showed as blue scraps beside river banks, and hid
  the river beds.
- **Snow and ash** have shapes and fall round the hunter, not round the camera, which left almost none in view.
- **Start-up painting** (ground, clouds, water detail) runs in a worker beside the building of the world
  (`src/engine/paintShop.js`), and on the spot where there is no worker or it fails. The world waits for it before it
  opens. Everything is seeded and moves on World 1's clock, so all players see the same.

## Checks

- `npm run build`: pass. `node server/scripts/smoke.mjs`: pass (two clients in sync).
- Full test run on a frozen copy (three shards): 3,937 pass, 2 fail (`noreldin-environment` surf wording, `glow-nan-guard`
  powers). Both were put right, and every test file that reads the changed code (57 files, 519 tests) was run again on the
  final code: all pass.
- Core loop in a browser on the final code: move, attack, evade, a quest taken from the assayer of Copperhold and moved on,
  the gates of the two great instances entered: all pass, no page errors.
- New tests: `tests/start-up-painting.test.js` (same clouds and water for everyone, a ray never strides over a cloud,
  the wind's loop closes, painting without a worker and with a broken one); in `tests/ground-look.test.js`, no boards at a
  land's border and the far sea out from under a built tile. The border test fails on the old code, as it should.
- Looked at in the game on both continents by day, dusk, night, in snow and in ash; the page's error log stayed empty.
- Persistence is not touched, so `test:persistence` was not run.

## Failures and retries

- 2026-12-26, sampling the sheets, iteration 1. Smooth filtering alone went soft; iteration 2 sharpened by 2.0 and left
  teeth on thin cracks. Root cause: the step was narrower than a texel's slope. Outcome: 1.5.
- 2026-12-26, frost sheet. Snow turned green because each colour channel was balanced by itself. Outcome: mixed sheets are
  balanced evenly (`even`).
- 2026-12-26, foam, iteration 1. It read as cracked mud: one size of bubble at one scale. Outcome: two scales multiplied,
  finer, and thinner cover.
- 2026-12-26, snowfall. New flakes did not show in pictures. Root cause: the box of flakes hung round the camera, high over
  the hunter, so 14 of 900 were on screen (it was so before this pass too). Outcome: centred between camera and hunter.
- 2026-12-26, `tests/visual-world.test.js`, 3 failures: `/puffs \* hz/`, `/1\.0 - smoothstep\(0\.04, 0\.48, d\)/` (twice)
  and `/p\.y \* 1\.7/`. Root cause: the tests quote shader lines that this pass rewrote. Outcome: they quote the new lines
  for the same behaviour (clouds are in the sky shader and fade into the haze; the solid foam line is thin).
- 2026-12-26, photo harness: two cameras started on one port. Root cause: a restart was put in the background and
  started again before it was up. Outcome: waited for the first.

- 2026-12-26, `tests/glow-nan-guard.test.js`: powers of values that could be negative in `sky.js` and `world.js`. Root
  cause: written without the project's guard. Outcome: wrapped in `max(..., 0.0)`; `smoothstep` calls with their edges the
  wrong way round (undefined in GLSL) were turned as well.

## Release

Live since 2026-12-27 with #966 (`ad5c427a`). The release is written up in `2026-12-26-environment-visuals-second-look.md`.
