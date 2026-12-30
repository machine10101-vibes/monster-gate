# Monster visuals, the last five (151 to 155 of the owner's checklist)

Started 2026-12-29, on top of the fifteenth ten (`2026-12-29-monster-visuals-15.md`). These are the last three token warhorses and the
two mounts that bosses give. The same treatment for each: a new carved body, its own way of moving, and before and after pictures sent
to the owner. They finish the list.

## 151. The Solana Alpha Warhorse (`src/world/horseRegalia.js`, `horseCrests.js`, `horseMoves.js`, `horseLights.js`)

- He was the alpha in black, his plates edged green to violet, his hair black. He is a night horse now: stars in his coat, and the northern lights for hair, long and loose over both sides of his neck, green at the root to violet at the tips, and the tail with it.
- A crown: the rising sun behind his brow, a half ring on the poll with seven rays out of it, the middle one longest. His forelock parts at the horn and falls behind his eyes.
- His plate is black glass, lit from its edges; over the breast and the quarters a curtain of the lights shines up into it from the hem, in rays of uneven height.
- How he goes: his hair is long enough to lift from his neck and stream at a gallop, and the tail stands out behind him. Standing, he does what only he does (`shine`): his head up, one hoof held, his hair rising round him as he looks slowly from side to side.
- His hooves leave the token's mark behind them: three slanted bars of light, one behind another, that rise and go out.

## 152. The Klever Alpha Warhorse (the same files)

- He was the alpha in pink. He is plum dark, in plates cut like gems with a face of its own shade to each cut, from rose at the chest to violet over the quarters.
- Crystals grow through the plate: a tall one to each lame of his neck with small ones round its foot, a cluster over each quarter, three at the heel of each hoof; six-sided, lit from within, each face its own shade and the points paler.
- How he goes: he is a hot horse. His ears go back, his tail lashes, his steps are short and quick, and he kicks (`kick`): one hind hoof lashed out behind, and then his quarters thrown up and both of them.
- His hooves strike splinters of crystal, up and out from under him and down again.

## 153. The Cronos Alpha Warhorse (the same files)

- He was the alpha in navy with a honeycomb scratched on it. He is a slate roan under a standing crest of silver hair, clipped like a helmet's, that goes on over his poll in an arch between the ears.
- True navy plate beaten into honeycomb, with three six-sided shields over each quarter, dished, with a raised rim and a boss.
- How he goes: he was schooled for a court. He carries himself highest of them all, goes down on one knee and bows (`bow`), and sits back in the levade (`levade`), no higher, and holds it.
- A hexagon of light opens on the ground round each hoof.
- Bodies: 229,014, 221,672 and 210,452 triangles, and 0.045 to 0.056 ms a picture to move (Solana and Cronos measured).
- Tests: six more in `horse-moves`, 22 in all.

## 154. The Battle Raptor (`src/entities/battleRaptorForm.js`, `raptorMount.js`, `src/world/wildMount.js`)

- He was the Sickleclaw's old body in a coat of plates. The body is the new wild Sickleclaw's own now, piece for piece, so the two are one animal; what is worn is added as each piece is carved.
- River steel cut as a crocodile's back is: lames that lap from the withers to the hips, each with its keel and spines, gold round the rims; a mask with a crocodile's brow; a breastplate with a lit eye; guards on the shins; a crimson cloth, a saddle, a pair of irons.
- How it goes: the wild one's own steps, with feet that stay where they are put. It runs with its head out in front, and throws its wings wide to stop. Standing, it looks, taps its sickles, preens, shakes, calls, and spreads its wings and fans its tail as over a kill (`mantle`).
- `wildMount.js` is new: what turns any wild monster's body into one that is ridden, on the same steps and habits; saddle, stirrups and reins are found from the joints they hang on, so they go where the body goes.
- Both this and the beetle are carved a piece at a time as the horses are, so taking one out no longer stops the game while it is made.
- Body: 59,838 triangles.

## 155. The Battle Beetle (`src/entities/battleBeetleForm.js`, `beetleMount.js`, `tuskBeetle.js`)

- He was the Tusk Beetle's old body with bands on. The body is the new wild Tusk Beetle's own now.
- He is ridden on his shield, between the horns: a saddle on a midnight-blue cloth worked with suns. Enamel bands with rubies go round the wing cases, gold tips the tusks and horns, and a lamp hangs from each horn and swings.
- How he goes: on two sets of three feet, one set down while the other goes. Past a trot the wing cases open behind the rider and the wings carry him, half flying, his feet only touching. Standing, he looks about, smells, cleans his face with a foreleg, digs, shakes, and rears his horns to boast.
- `footfall.js` can now be told how fast a body comes down after a foot that is out of reach (`sinks`), and how many of more than four feet may be off the ground at once (`aloft`); both are as they were for every monster that does not ask.
- Body: 86,084 triangles.
- Tests: `wild-mounts` is new and rides both about as the game does (the seat, the stirrups, the feet, the habits, nothing that jumps); `mount-pictures` is new and holds that no mount is cut off at the edge of its picture, on its card in the stable or in the menus.
- The words for all five in the stable and the codex say what they look like now.

## Failures

(Times are UTC.)

- 2026-12-29 19:14 to 19:19, 151, iterations 1 to 3. Approach: his hair and crown carved for the first time, seen without a browser, then his tests. Exact failures: the mane was buried under the plates of the neck, the forelock lay as a sausage over the brow, the plates of the legs were too bright, all seen; `solana: blades down the crinet` (`token-mounts`). Root cause: hair laid on the neck and not on what covers it; the lock's points were level with one another; the lights went all the way down; the test expects something lit on every token horse and did not know a crown. Retry: laid over the plates, points that fall, lights only from 90 cm up; the test looks for the rays on his head. Outcome: all pass.
- 2026-12-29 19:19 to 19:22, 152, iterations 1 to 4. Approach: his crystals, then his habits and tests. Exact failures: `TypeError` in the pose, as he had something over his quarters and nothing that moved it; crystals like feathers and plates like cloth, seen; a kick that hardly left the ground, seen; `a pair of them, over its back (1.79)`. Root cause: `manner.wing` was missing; edges drawn on faces too small for them; one hoof and no quarters; the test asked for a height, and he is not tall. Retry: a manner of his own; no edges, faces that contrast, 23 cm to a facet; both hooves and the quarters; 1.7. Outcome: all pass.
- 2026-12-29 19:23 to 19:28, 153, iterations 1 to 5. Approach: his honeycomb, then the bow and the levade, and his tests. Exact failures, one after another: noise on the narrow plates of the neck, seen; `a knee near the ground (0.54)`; `cronos: in its own colours`; `nothing of it is in the ground (-0.560)`, then `(-0.055)`; `and nothing jumps (2.91)`. Root cause: hexagons wider than the plate; not low enough; two of the mark's three blues in the ring; the test measured the reins, which nobody had laid; the hoof reached further than the leg; an angle that went round past half a turn. Retry: plain neck; a deeper bow; all three; only what hangs from the trunk; 0.42 m; the angle taken the short way (that fix went out with 150). Outcome: 22 of 22.
- 2026-12-29 19:41 to 19:45, 154, iterations 1 to 3. Approach: the raptor under a saddle for the first time, and its tests. Exact failures: its thigh rose above the saddle at a run, seen; `the saddle moves 0.095 m in a frame at most`; `SyntaxError: Unexpected token '}'` in `sickle-raptor-model.test.js`. Root cause: the body was carried too low; it came down at once for a foot that was out of reach; lines left over from my own rewrite of that test. Retry: carried lower only as much as it runs, and a longer step; it comes down by degrees (`sinks`); the lines taken out. Outcome: all pass.
- 2026-12-29 19:49 to 19:53, 155, iterations 1 to 4. Approach: the beetle under a saddle, and its tests. Exact failures: `Cannot read properties of undefined (reading 'rotation')` (`battle-beetle`, which read the old legs); `battlebeetle at 7.5: no foot slides (0.108 m in a frame)`; `joint 13 turns 0.51 in a frame`; knees that jumped up to 0.8 m in a frame when it stopped short, found by measuring; `59 frames with some of each`. Root cause: the rule that keeps three of six feet down held feet that were already behind it; the hip was turned to where the next step would be, and turned over as the foot passed under it; the last was the test, which asked for a walk at a trot. Retry: all six may be up once its wings carry it; its hips turn to where each foot is; a walk. A new test holds that no knee or foot of either mount goes more than 0.45 m in a frame. That also found the raptor's knee snapping shut at a run (0.66 m): its feet skim lower there. Outcome: all pass, no foot slides at any pace.
- 2026-12-29 19:33 to 19:58, 152 and 153, one more each. Approach: their first stills in the game's own light. Exact failures, seen: Klever's plates were the colour of salmon, and Cronos's blue was all but Dash's. Root cause: that light bleaches what is pale to begin with. Retry: a deeper magenta; a true navy, and greyer cloth. Outcome: rose to violet, and navy, in the studio and in the town.
- 2026-12-29 20:08 to 20:11, 155, iteration 5. Approach: the five on the stable's cards and in the menus' pictures. Exact failure, seen: a tusk of the beetle was cut off at the edge of its card, and a hind foot in the menus. Root cause: it stands wider than the old one, and both pictures were framed for that. Retry: the camera stands further off for it, in both. Outcome: whole, and a test holds it for every mount.

## Checks

- The whole suite, 2026-12-29 23:54 to 2026-12-30 00:18 UTC, on the tree of the pull request: 5,911 passed, 0 failed; `npm run build` and `node server/scripts/smoke.mjs` exit 0. That tree did not have #1029 (gathering and potion quests) in it, which another session merged while the tests ran. The two change no file in common, and the suite passed again on main after the merge, with both (00:18 to 00:29 UTC).
- All 122 baked faces are as their bodies are built. The wild Sickleclaw and Tusk Beetle are voxel for voxel as they were.
- Seen in the studio beside an orc, before and after, standing and at every pace; and in the game itself: ridden beside another hunter, at a gallop, on the stable's cards and in the menus.

## Release

- Pull request #1032, squash-merged to main as `a6320eb0` at 00:18 UTC on 2026-12-30; its checks had all passed. Both runs that followed passed: "Build and publish GitHub Pages" and "World 1 production verification".
- World 1 was deployed by hand at 04:19 UTC (Render `dep-dcq8cknlot8c73fg8a2g`), because there is new text in shared data. `/healthz` answered with build `a6320eb00129` by 04:21 UTC. That was four hours after the merge: the machine this session runs on was restarted again just as the deploy was to be started. Nothing in `server/` had changed, and what it uses of the shared data differs only in words.
- The Monster visuals checklist: the five are marked done, with their new pictures (04:19 to 04:22 UTC; the beetle's was taken again, as the first had a hind foot cut off). All 158 are done.
- Not done: the checklist's copies in Google Drive. This session has no tools for the Drive connector, so they do not show the work of these last lists. They can be refreshed with `scripts/checklists/build.py` and `pdf.mjs` from a session that has them.
- Not touched: #761 (the owner's, open) and #862.

## Reflection

The latest failures looked over (149 to 155). One came back five times: colours that were right without a browser were bleached by the game's own light (149, 150, 152, 153, and the leg plates of 151).
Proposed for the art direction in `AGENTS.md`, for the owner to accept or not; it is not applied: "Judge colours only under the game's light (the studio or the game itself). Paint cloth and plate at a little over half the brightness you want, and coats a third darker."
