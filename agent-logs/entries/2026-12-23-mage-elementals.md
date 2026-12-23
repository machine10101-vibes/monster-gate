# Mage elementals: Summon Elemental

Task: a Mage skill that calls an elemental for a short time, a different one for each talent tree, with its own bar and
skills, seen the same by every hunter online.

## What it does
- `summonelemental`, taught by the Mage trainer at level 7: 30 s out, 60 s cooldown. The deepest talent tree decides who
  answers: Fire the Magma Elemental, Ice the Frost Elemental, Lightning the Storm Elemental. No points or a tie: Fire first.
- Each fights with its own basic attack and has three skills on its bar.
  - Magma: Molten Fist; Volcanic Slam, Magma Bomb, Living Furnace.
  - Frost: Ice Lance; Glacial Spikes, Crystal Prison, Whiteout.
  - Storm: Arc Bolt; Thunder Dash, Ball Lightning, Eye of the Storm.
- The companion bar shows its name, stance, three painted skill icons with cooldowns, and a line for the time left. The
  character screen has an Elemental tab for mages. The admin Content tab lists all three under Mounts & pets.
- Its mage's screen decides where it goes and what it strikes, and sends that with the hunter's act (`el`). Other screens
  run the same attacks through the same code with the same dice on the stand-in that can hurt nothing.
- Bodies are carved a few milliseconds a frame (`prepareElemental`): a mage's own ahead of time, a stranger's while the
  calling circle turns.

## Checks
- `npm run build`, `node server/scripts/smoke.mjs`, `npm run test:persistence`: passed.
- `npm test` in three parts and the server tests, with main as of #854 merged in: 2,744 passed, 0 failed. After that only the
  portrait camera, the carving budget and the bar fix below changed; the build and the related tests were run again.
- Real game as a Ranger: move, attack, roll, Call Pet and its bar, and the bar changing from pet to elemental and back.
- New `tests/elementals.test.js`; `server/tests/honest-hits.test.js` now fires every elemental attack at every number of
  talent points against World 1's hit limits.
- Real game, headless: every attack of all three photographed; bar and tab at desktop and phone size.
- Two signed-in hunters on a local World 1, one a mage and one watching: all nine skills, same kind, attack count and
  place on both screens, damage counted by the server, nothing left on either screen when it goes, no page errors.

## Failures and retries
- 2026-12-23, iteration 1, first full test run: 6 failures. `Object.hasOwn` in hunterAct.js (older iPhones lack it), two
  unguarded GLSL `pow()` bases, two pinned counts (17 mage casts in two files, 205 skills), and the hit checker's stand-in
  vfx having no scene. Root cause: new content against pinned lists, and two house rules missed. Fixed each at its source; passed on the rerun.
- 2026-12-23, iteration 2, two-hunter check: "bea sees null" and no server damage. Root cause: the test page read the wrong
  list of hunters and the server refused its long teleport ("That move was too far"). Fixed the test script; matched on the rerun.
- 2026-12-23, iteration 3: the first body of a kind took 0.5 to 0.7 s in one go. Carving is now sliced. The largest slice
  left is the magma chest, about 0.16 s in Node, once for a watcher.

- 2026-12-23, iteration 4, Ranger smoke check: after an elemental's bar the Ranger's Pounce button did not come back. Root
  cause: it was looked for among the shown buttons only. Now looked up in the bar itself; passed on the rerun.

## Release
- PR #855, squash `16406237`; GitHub checks passed. Pages run 51365413151 and World 1 production verification 51365413242:
  success. monstergate.online `version.json` reads `1640623`, and its files hold the new skill.
- World 1 deployed on Render (`dep-dclubbpksfps7394g4d0`); `/healthz` reports build `164062377a7a`. Nobody was online when it restarted.
- No database or edge function change. Not checked: phones, two real players on the live world, balance in long play.
