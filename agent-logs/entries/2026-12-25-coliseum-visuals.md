# 2026-12-25: The five coliseums, a second round of visuals

- Request: "Let's do another round of visual improvements on the coliseums for PVP give me before and after images".

## What changed

- **Floors** (`floor.js`, `floors.js`): painted at 16 pixels to the metre instead of 8, with the light on every stone and furrow worked into the picture. Each team's way in is a carpet with its own beast on it: a lion for Crimson, an eagle for Azure.
- **What stands on the sand** (`pieces/*.js`, `carve.js`, `stone.js`): all of it carved again with voxels of 8 to 10 cm instead of 16, on the same footprints.
- **The wall round the sand** (`walls.js`, `fittings.js`): marble panels, furnace gratings, ice with signs in it, a stone serpent, niches with the dead in them. Before, it was bare brick.
- **Gates** (`gates.js`): a ring of cut stones, a finer portcullis, a lit way out behind it, and a beast's head over each, its eyes in the team's light.
- **Banners and pennants**: the lion, the eagle and a crown in gold thread, stirring in the wind.
- **Braziers** (`lamps.js`): a different one for each coliseum.
- **Crowd** (`shell.js`): hoods, hats and helmets, three poses, pennants in the colours of the nearer gate. Gravehollow's ghosts can be made out one by one.
- **Sky** (`skyline.js`): a castle and its city, a volcano, ice peaks, a jungle temple, a dead town. Clouds are made of square blocks.
- **Where the wall is cut away for the camera** (`cutaway.js`): the cut shows stones in mortar. It was one flat colour. Banners now go whole instead of being sliced. The benches behind the camera have joints and cushions.
- **Frostfang**: its snow no longer burns out to white beside the braziers.
- The five pictures on the sign-up board (`public/coliseums/`) are taken again.

Layouts, footprints, `src/data` and `server/` are untouched. Nothing about how a match plays has changed, and World 1 needs no redeploy. No save, inventory or rating is read or written.

## Checks

- `npm run build`: passed.
- `npm test`, in four parts, on the final code: 3,582 passed, 0 failed.
- After merging main (mounts, #911): build passed; `npm test` 3,584 passed, 0 failed; persistence 62 passed; server smoke and browser smoke passed.
- `npm run test:persistence`: 62 passed, 0 failed.
- `node server/scripts/smoke.mjs`: passed (two clients, moves and chat in step).
- Browser smoke against a build (attack, evade, death, village talk, quest progress): passed.
- Real matches on a local World 1 with two browsers: every coliseum loaded and played, no console errors on either screen. In Gravehollow both browsers built the same arena, vertex for vertex.
- One 1v1 in Frostfang Rink fought to the end with the mouse: Ann the last hunter standing, stats and +20 / -20 Combat Points on both screens, Leave Arena takes the hunter out.
- Leaving an arena frees it: 8 textures before, 20 to 21 inside, 8 after, twice over.
- Drawn in a frame at the play camera, after (before): grand 964k (747k), crucible 904k (703k), frostfang 957k (789k), verdant 1,158k (1,086k), gravehollow 951k (692k) triangles, in 106 to 130 calls. Not measured on a phone.
- After merging main (Glassfall Vale, #913): `npm test` 3,609 passed, 0 failed. The vale borrows the sky; seen from nine places, it matches its release pictures, with the new clouds.
- Pictures, before and after: `agent-logs/pvp-coliseums/before-after-*.jpg`.

## Found, not changed

- In a match, a right click on an opponent opens the hunter menu and the evade is lost (`src/main.js:464`, `Targeting.rightClick`). A right click on the ground evades as it should. Seen on this branch in the Molten Crucible: `idle` with the menu open, against `roll`. The code is from #892 and is live. It is a rule of play and not a picture, so it was left for the owner to decide. The owner asked for it the same day: `2026-12-25-pvp-right-click-evade.md`.

## Failures and retries

- 2026-12-25, wall painting, iteration 1. Approach: one length of painted wall in every bay. Result: it showed through the bars of both gates. Cause: a gate's bay has a hole where the others have wall. Retry: gate bays get only the two strips beside the gate, and a painted passage behind the bars. Outcome: fixed.
- 2026-12-25, skyline, iterations 1 to 3. Approach: a picture on the inside of the sky, 1,024 pixels round. Result: castle and mountains several times too big, then streaks below them. Cause: heights chosen for an eye in the middle of the sand, while the camera often stands at the far side. Retry: 2,048 pixels round, real ground painted down to the level of the eye. Outcome: fixed.
- 2026-12-25, triangles, iteration 1. Result: 1.08 to 1.48 million drawn in a frame, against 0.69 to 1.09 million before. Cause: the braziers and towers were drawn a second time, in full, for their shadows. Retry: plain blocks cast those shadows, the hidden backs of the piers are left out, and the trees round the Verdant Ruins are coarser. Outcome: 0.91 to 1.16 million.
- 2026-12-25, braziers, iteration 1. Exact error: `TypeError: fn is not a function` at `Block.fill` (`carve.js:36`). Cause: a number passed where a function is asked for. Outcome: fixed.
- 2026-12-25, local match, iteration 1. Exact error: `TypeError: Cannot read properties of undefined (reading 'page')` (`match.mjs:135`). Cause: asked for a picture before the two browsers were up; they need about two minutes. Retry: waited for `ready`. Outcome: passed.

- 2026-12-25, last match, iterations 1 to 4. Approach: a skill, then clicks. Result: no damage. Causes: the test hunters have no class, so no skill; one of them carries a bow; and the picture tool leaves the window at 480 by 270, where the click fell outside it, then on the opponent's card. Retry: the hunter with the sword, in a window of 1280 by 720. Outcome: hits land, the fight ends as it should. The game was not at fault.
- 2026-12-25, test run, iteration 1. The last touches to the mountains were saved while the full suite was running, so its pass could not speak for the final code. Retry: the whole suite again on the final code. Outcome: 3,582 passed, 0 failed.
- 2026-12-25, merge of main (Glassfall Vale, #913), iteration 1. Result: `CONFLICT (content)` in `src/world/arenas/arena.js`. Cause: the vale borrows `skyDome(D, time)`, and here it had become `skyDome(id, D, time)` to paint a horizon per coliseum. Retry: the vale's call stands, the horizon is a last argument that may be left out. Outcome: both build.

## Reflection

- The picture stage does not cut the wall away as the game does, so it hid the ugliest part of the opening view. Look at a real match early in a visual pass.

## Release status

- Approved by the owner ("Merge publish and deploy"). Released in #915, merged as `cdac7370`. The five new board pictures were fetched from the live site and are the ones in the repo. Runs and World 1: `2026-12-25-pvp-right-click-evade.md`.
