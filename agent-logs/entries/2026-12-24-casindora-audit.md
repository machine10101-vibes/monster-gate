# 2026-12-24 — Casindora: visual audit, fixes, and a round of improvements

Task (verbatim): "I want you to do a visual audit of the continent casindora. Look for any discrepancies in the
environment terrain or terrain assets and fix them. Once you fixed all issues with the terrain environment and
environment and terrain blending then I want you to do a round of visual improvements on the terrain the
environment and environment assets. Give me before and after images."

## How the audit was done

Tools written for it, kept in `agent-logs/casindora-audit/`:

- `gen.mjs` builds all 145 streamed tiles and the 16 lands of Falenstine's country headless (7 s) into a cache.
- `atlas.mjs`, `scan.mjs` read the cache as one 2880 x 1440 raster and list holes, seams, spikes, sand on sheer
  drops, road and water faults, ruled shores and ruled lines between two grounds.
- `look.mjs`, `views.mjs` photograph the game itself (Chromium, the real client) from any list of views: 120 tiles
  straight down and 240 views at walking height, before and after, from the same places.
- `props.mjs`, `propscan.mjs` record every prop the planting puts down on 114 tiles (about 86,000) with the height
  of the drawn ground under it, and list what floats, is sunk, stands in water or on a road.
- `stand.mjs` compares the height things stand at with the drawn ground at 4,000 points a tile.

## Discrepancies found and fixed

1. **Everything on rolling ground stood half a cell to one side of the ground as drawn.** Rolling land is drawn
   through corner heights (the mean of the four cells round each corner); `world.landHeight` and the planting's own
   copy of it read the cells as if their heights lay at whole-number positions. On a slope that put hunters,
   monsters and props up to several blocks off the ground: 1,286 props floated (rocks up to 13 blocks in the air at
   cliff edges) and 290 were sunk. Fixed with `rolledCorners`/`rolledHeight` in `src/world/terrain.js`, used by
   `world.landHeight` and `casindoraDress.js`. After: 147 flagged as floating and 23 as sunk, of which the named
   ones are lilies on water, decks, the gate spheres and the Buried Sphinx (meant to be so) and a handful on canyon
   walls. `stand.mjs` on tile 8,2: points within 0.1 of the drawn ground 2,098 of 4,000 before, 3,819 after; points
   a block or more off 178 before, 0 after.
2. **The big-leaf jungle plant hung a third of a block in the air** (one of four models: its thin stalk foot was
   averaged away at drawn size). It has a crown at its foot now. 383 plants.
3. **Beach sand on clifftops, up mountain sides and up the walls of Skymere Tarn**, drawn as sheer sandy steps.
   A clifftop and a slope above beach height are the land's own ground; a lake's strand stops where the bank
   climbs. About 6,400 cells; sand at the top of a sheer drop went from 1,814 cells to 60.
4. **River-bank mud and sand ran up rock walls in streaks** where a river runs in a gorge: the bank strip is the
   low bank only.
5. **Rock slivers standing out of beaches.** A coast was either cliff or beach, switched on one line, so the
   ground jumped from clifftop to sand in one cell and left walls a few cells thick and up to 14 blocks high
   (tile 7,0) and eight one-cell spikes. Cliff and beach now run into each other along the shore. 12,164 cells
   changed height, all on rocky coasts; the scan finds no spikes.
6. **The stream out of Skymere Tarn started a block below the tarn** with no fall between (it was given a source
   height and took the tarn's bed for its ground). It leaves at the tarn's level now.
7. **Falenstine's woods stopped on a ruled line** ten cells inside the country's border, and their density had a
   step on a ruled north-south line. They thin out raggedly toward the border and the step is a ramp.
8. **Every camp and village in a wood was a ruled square clearing** (on the ground, and on the map, which draws
   tree cover). The wood stands back on a ragged, round-cornered line, the same one for the planting and the
   ground.

Looked at and found not to be faults: sea round Falenstine city in no-fog overhead shots (ground beyond fog range
is hidden; a camera artefact), "road under water" and "step on a road" (bridges and the Kingstair), the road at
the country line in tile 10,6 (it carries on inside the country), pale shapes under the sea in 11,6 and 14,9
(shoals), height steps on tile lines (terraces and cliffs that happen to lie there; the land is one function of
position), level steps at river mouths and in tiles 9,2 and 12,3 (waterfalls).

## Improvements, after the fixes

- **Relief on the ground**: hollows, gullies and the feet of cliffs lie in a little shade, crests and terrace
  lips catch the light.
- **Open ground is no longer one flat colour**: patches of dry and lush grass, damp and dry sand with wind
  ripples, blown and settled snow, coarse and fine ash and rock.
- **Biomes fray into each other** over a few cells instead of meeting on one clean outline.
- **Meadow flowers grow in drifts** of up to four.
- **Cacti rebuilt**: a trunk that swells and closes in a dome, arms at their own heights and bearings turning up
  through an elbow, deeper ribs with spines on the crests, and two new kinds (a single-armed one and a barrel
  cactus with its young). They are the same models on the first continent's deserts.

## Verification (all run on the final tree, 2026-12-24)

- `npm test` (run as two halves): 1,577 + 1,822 passed, 0 failed. The first run had 2 failures, both the fishing
  spot on the Skymere stream (`fish_cas_13`), which stores the water's height: the stream's level there rose from
  16.15 to 17.2 with fix 6. Its stored water and bank heights were updated (`src/data/casindoraFishing.js`) and
  the run repeated clean.
- After rebasing onto main at cf9f727a (#897, two new Casindora instances from another session; no conflicts) the
  roam spots were regenerated once more (4 lines differ) and everything was run again on the merged tree:
  `npm test` 1,694 + 1,825 passed, 0 failed; persistence 62 passed; build passed; server smoke ok.
- `npm run test:persistence`: 62 passed, 0 failed.
- `npm run build`: passed.
- `node server/scripts/smoke.mjs`: "smoke ok: two clients on :42023, move + chat in sync, /healthz ok".
- New `tests/casindora-ground-audit.test.js` (5 tests): standing height on the drawn corners and diagonal, no sand
  on sheer drops and no one-cell spikes on four coast tiles, the Skymere stream leaving at the tarn's level, a
  clearing's ragged edge, the cactus models.
- In the game (Chromium, the real client): 14 tiles straight down and 23 views at walking height re-photographed
  from the same places as the before set; the tarn's outflow, the two-step fall below it, clearings and cacti
  looked at close up. Hunter stood and walked on the ground in every view; no page errors.
- Monster posts: none of the 141 on Casindora had the ground under it change height, none is newly under water.
- Not run: a manual play-through of attack, evade, quest progress and village interactions. Nothing in this change
  touches them (ground heights, ground colour, planting, two plant models, one river's level, one fishing spot's
  stored heights).

Before and after sheets: `agent-logs/casindora-audit/ba-top-1.jpg`, `ba-top-2.jpg`, `ba-ground-1.jpg`,
`ba-ground-2.jpg`.

## Release status

Released 2026-12-24 on the owner's word ("Merge publish and deploy").

- PR #899 squash-merged as `b7e09173`. `test-and-build` and `verify` passed; no review comments.
- Site: "Build and publish GitHub Pages" run 51611133844 passed; `version.json` served `b7e0917`.
- World 1: Render deploy `dep-dcmjdurrjlhs73c3k9k0`; `/healthz` reports build `690b2794f56a`, 0 players at the
  time. Main had moved by then to `690b2794` (#900, another session's release note), which contains this change.
- "World 1 production verification" run 51611133921 (`b7e09173`) passed; the runs for `690b2794` passed too.
- Live files checked: the tarn stream (`from: skymere`), the fishing spot's new height and the new cactus colour
  are in the published bundle (by then build `690b279`).
- No Supabase change.
- Not run: a manual play-through on the live game.

## Monster roam spots

The coast changed shape and clearings changed their tree line, so `server/roam-spots.js` was regenerated
(`node scripts/gen-roam-spots.mjs`): 380 posts, 2,172 spots (2,166 before), 31 posts changed. World 1 needs a
deploy when this is released.

## Failures and retries

- 2026-12-24, iteration 1 (standing height). Approach: fix `world.landHeight` only. Result: `propscan` still showed
  1,286 floating props. Root cause: `casindoraDress.js` had its own copy of the old height reading (`yAt`). Retry:
  point it at `rolledHeight`. Outcome: 530, then 147 after the big-leaf model was fixed.
- 2026-12-24, iteration 1 (square clearings). Approach: ragged planting margin only. Result: the clearing was
  still a ruled square from above. Root cause: the square was the tree-cover mask of the ground (`forest = 0` on
  the pad's rectangle), not only the trees. Retry: the same ragged line in `surface()`. Outcome: fixed.
- 2026-12-24. `props.mjs` started in the background (`setsid ... &`) hung with an empty log for over eight
  minutes; root cause unknown. Stopped it (my own process) and ran it in the foreground: 136 s.
- 2026-12-24. Straight-down views taken in the same run as fogged views, or at the default 1280x720, came out
  black or stretched. Root cause for black: unknown. Workaround: straight-down views in a run of their own with
  `SIZE=900x900`.

## Proposed improvement (needs approval)

Add to AGENTS.md under Constraints: "When a land's ground is drawn through corner heights (`data.smooth`), read
heights with `world.heightAt` / `rolledHeight`; do not interpolate `data.H` yourself." The planting's private copy
of the height reading is what kept props floating after the first fix.
