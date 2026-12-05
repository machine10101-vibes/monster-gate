# Grimthresh, the Wicker Harvester: build log

Task: monster 3 of 3 (round 2). Boss `grimthresh` (level 440, hp 6000, dmg 19), minion `strawling` (level 210,
hp 720), den "The Last Sheaf" (`sheaf`, origin 1900/1200, 90 x 180, level 100), outer gate in Hollin Fields.
Branch: `worktree-agent-a0369ba9c2e1dd5eb`.

## Progress

- 2026-12-05: Step 0 done. The baseline `npm test` passed 1069 of 1069.
- Data files written:
  - `src/data/grimthresh.js`: the palette and seven skills (reap, slam, flail, crows, bale, sheaves, and pyre, which
    is enraged only), with the pick and hit tests.
  - `src/data/grimthreshDen.js`: the den layout and the outer gate at Falenstine local (258, -90), which is world
    (2418, 198), facing south.
- Models written in `src/entities/grimthreshModel.js`:
  - The boss is 143k tris, between Velthra's 83k and Varkarn's 165k.
  - Strawling, perched and flying crows, and a thrown bale.
- AI written:
  - `grimthreshAI.js`: solo brain, World 1 state hook, poses and VFX.
  - `strawlingAI.js`: a slash plus a burning-straw throw, and the pack wakes together.
  - The family is registered in mobFamilies.
- Den builder written in `src/world/grimthreshDen.js`, along with the outer barn ruin (`placeTitheBarn`).
- Shared hooks added:
  - fx.js: a new `ring` telegraph shape (outer radius w, inner radius l). Circles and lines are unchanged.
  - monsters.js, serverAnim.js, world.js, portals.js, main.js and hud.js.
  - Falenstine country data: a `sheaf` yard and Tithe Lane.
  - Server: content.js, world.js (tickGrimthresh) and combat-loot.js (HEAVY).
- `npx vite build` passes after the den and server wiring.

## Failures and retries

(none yet)
