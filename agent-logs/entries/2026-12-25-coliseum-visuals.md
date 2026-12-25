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
- **Where the wall is cut away for the camera** (`cutaway.js`): the cut shows stones in mortar. It was one flat colour. Banners now go whole instead of being sliced.
- **Frostfang**: its snow no longer burns out to white beside the braziers.
- The five pictures on the sign-up board (`public/coliseums/`) are taken again.

Layouts, footprints, `src/data` and `server/` are untouched. Nothing about how a match plays has changed, and World 1 needs no redeploy. No save, inventory or rating is read or written.

## Checks

PENDING

## Failures and retries

- 2026-12-25, wall painting, iteration 1. Approach: one length of painted wall in every bay. Result: it showed through the bars of both gates. Cause: a gate's bay has a hole where the others have wall. Retry: gate bays get only the two strips beside the gate, and a painted passage behind the bars. Outcome: fixed.
- 2026-12-25, skyline, iterations 1 to 3. Approach: a picture on the inside of the sky, 1,024 pixels round. Result: castle and mountains several times too big, then streaks below them. Cause: heights chosen for an eye in the middle of the sand, while the camera often stands at the far side. Retry: 2,048 pixels round, real ground painted down to the level of the eye. Outcome: fixed.
- 2026-12-25, triangles, iteration 1. Result: 1.08 to 1.48 million drawn in a frame, against 0.69 to 1.09 million before. Cause: the braziers and towers were drawn a second time, in full, for their shadows. Retry: plain blocks cast those shadows, the hidden backs of the piers are left out, and the trees round the Verdant Ruins are coarser. Outcome: 0.91 to 1.16 million.
- 2026-12-25, braziers, iteration 1. Exact error: `TypeError: fn is not a function` at `Block.fill` (`carve.js:36`). Cause: a number passed where a function is asked for. Outcome: fixed.
- 2026-12-25, local match, iteration 1. Exact error: `TypeError: Cannot read properties of undefined (reading 'page')` (`match.mjs:135`). Cause: asked for a picture before the two browsers were up; they need about two minutes. Retry: waited for `ready`. Outcome: passed.

## Reflection

- The picture stage does not cut the wall away as the game does, so it hid the ugliest part of the opening view. Look at a real match early in a visual pass.

## Release status

- On branch `claude/nice-gates-cvllk8`. Not merged, not published.
