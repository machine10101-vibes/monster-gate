# 2026-12-24 — Every monster's attacks redrawn, and a new attack for each instance boss

- Request: "I want you to improve on every single monsters attacks and skill animation renders making them more realistic and visually detailed then I want you to give each instance boss monster a new skill / attack and animation for it. I want before and after images".
- Role: gameplay and visuals, one agent.

## Every attack (88 monster types, 178 attacks before)

- `src/entities/blow.js`: one clock for a blow. World 1 hurts a hunter the moment the windup ends; the weapon, the ribbon behind it and the mark it leaves now all meet there. Before, most weapons arrived after the damage.
- `src/entities/strokes.js`: a stroke starts in the hips and the back, then shoulder, elbow, wrist. Several ordinary monsters have two or three strokes, picked with the dice every screen shares.
- `src/entities/strikeFx.js`, `impactFx.js`, `src/engine/vfx.js`: a ribbon off the real edge of the weapon, claws or tail; cracked ground, rubble that bounces and lies, dust, embers. The windup's light no longer hides the monster it is on.
- `src/entities/dragonBlow.js`: bite, tail lash and wing slam for the Darksycle Dragon and Volcanum, whose World 1 attack was one lean.
- Main gained dragon wings with an elbow and a wrist (#886) while this was being made. The dragons' strokes and the four dragon bosses' new attacks bend them too: the tips drag behind the arm on the way down (`dragonBlow.js`, `bossSpecialPoses.js`).
- Shots (pistol, cannon, bow, crossbow, thrown spells and stones): the light builds at the real muzzle, hand or staff head up to the moment it goes off; then flame or string snap, smoke, recoil through weapon, arms and body, and a braced stance. The cannon and the dwarf bow used to kick a tenth of a second before their shot.
- Damage, reach and timing of the attacks that were there: not changed.

## The new attacks (22 instance bosses)

- `src/data/bossSpecials.js` says what each is; `server/world.js` (`tickBossSpecial`) runs it; `server/protocol.js` sends `sp` (where the boss stood, faced and aimed, and which cast) so that every screen lays the same marks.
- First one 7 to 10 seconds into a fight, then every 15 to 20 seconds, 11 to 15 below half health. Each mark is judged at its own moment; one attack hurts a hunter once; a stun in the windup breaks it off.
- Screen side: `src/entities/bossMarks.js` (marks), `bossSpecials.js` (clock), `bossSpecialPoses.js` (movement), `bossSpecialFx.js` (effects).
- Belly Flop (Giant Budge Dragon), Crystal Cage (Darksycle Dragon), Lava Spouts (Volcanum), Avalanche (Yeti King), Tidal Breach (Grandiose), Death Roll (Sobekar), Ghost Broadside (Captain Blacktide), Phantom Waltz (Prince Noctyr), Homing Hammer (Black Rock), Tantrum (Urgoth), Core Burst (Kharzul), Hellfall (Malzagoth), Wheel of the Sun (Ankharet), Heaven's Hammer (Holy Juggernaut), Bladestorm (Shadow King), Rain of Spines (Varkarn), The Pale Hunt (Morrowgaunt), Drowned Bells (Bellwarden), Crossing Scythes (Velthra), Feather Volley (Skyrend), Three Breaths (Quagmaw), Harvest Moon (Grimthresh).
- The landing page's boss scene shows them too (`src/landing/showcase.js`).
- The Deeps, the Sewers and the Deepmine have no boss: their strongest is an ordinary Gate Wraith or Tusk Beetle. They got part one only.

## Found on the way

- Quagmaw's bog pools, Skyrend's storm marks, Grimthresh's bale in flight and Morrowgaunt's ghosts stayed in the world, frozen, when the boss left a hunter's screen in the middle of them. They now go with it (`gone` in each brain, called by `Monster.dispose`).
- In Grimthresh's barn the painted floor hid the warning circles on the ground, so an attack marked there came without a warning. One circle photographed on that floor with the old and the new depth offset: hidden, then in plain sight (`src/engine/fx.js`).
- The ghost blade behind the cursed pirates and the drowned deckhands faded on the screen's own frame clock. It now runs on the game's.

## Failures and retries

All on 2026-12-24 (UTC), times to the nearest few minutes. Times before 04:20 were not noted.

- Film stage, iteration 1. 70 to 96 s for 9 strips. Cause: a dev server and a game start per run. Retry: one dev server left running, a blank stage page. All 236 strips now take about 70 s.
- Film stage, iteration 2. Every strip blank. Cause: a new method `pose()` hid the field `m.pose`, so joints became NaN. Retry: renamed `poseFrame`.
- Shader comment. A backtick in it ended the template string. Retry: taken out.
- Edit script. Stopped at a marker that was not there, leaving `spray` and `geyser` declared twice. Retry: markers checked first.
- `tests/server-anim.test.js`, iteration 1. It pinned the old body of `applyServerAnimState`. Retry: pattern updated.
- `server/tests/boss-specials.test.js`, iteration 1. Hung past 120 s. Cause: a failed login (user 'bob' does not exist) left a socket open. Retry: cleanup registered first, user 'bea'.
- 04:20, `tests/boss-specials.test.js`, iteration 1. Five bosses "differed" by a hair between two screens. Cause: the hand's own sway. Retry: compared to within 0.12 m. The clock case failed because the stub never synced World 1's clock; it does now.
- 04:25, full run, iteration 1. 4 failed: volcanum "never used lavaspouts" (the test hunter led it out of its ring; it now stays near), an unguarded `pow` in a shader, a landing-page pattern, and a compare on model ids. All mended.
- 04:30 to 04:45, warning circle in the barn, four tries. The picture showed no circle either way. Causes: out of view, then photo mode hid it, and the main loop puts photo mode back every frame. Fifth try, photo mode off in the game itself: clear answer.
- 04:50, gun and bow shots, iteration 1. The flash came above the shot. Cause: taken from the muzzle after the kick. Retry: the muzzle is remembered from the frame before. Same pass: streaks went level while spells flew down, and the throne casters gathered light in the wrong hand. Both mended.
- 04:55, before pictures, iteration 1. Green pools and dark patches in other monsters' old strips. Cause: Quagmaw and Skyrend, filmed earlier on the same page, left them there (the bug above). Retry: the old version filmed again, those four alone, a page per attack.
- 05:00, `tests/monster-blows.test.js`, iteration 1. 66 of 92 failed. Cause: the test compared model ids; and two pirates needed `requestAnimationFrame` (the ghost blade above). It also took 109 s, writing whole models out as text. Now 92 of 92 in 29 s.
- After putting this on top of #886, dragons in their dens, iteration 1. No Darksycle Dragon in his own den. Cause: the filming tool puts away every monster but the one it films, and he was still put away when his turn came. Retry: the tool brings the boss back first. Iteration 2: heads out of the picture when they reared. Retry: camera further off (`BACK`). Good.

## Checks

- Every file of `npm test`, client and server, in two halves side by side, on top of main as of #887: 3,086 passed, 0 failed. `npm run test:persistence`: 62 passed. `npm run build` and `node server/scripts/smoke.mjs`: passed.
- New: `tests/monster-blows.test.js` (92 monster types: each attack moves the body, shows where it lands, matches on two screens, ends where it began), `tests/boss-specials.test.js` (29) and `server/tests/boss-specials.test.js` (25).
- Film (`agent-logs/monster-attacks`): 178 old attacks before and after, 236 strips after with the extra strokes and the new attacks, 0 problems. All 22 new attacks in the game itself in their own dens: no page errors, nothing left over. The six dragons were filmed again, before and after, on main's new models, and the four dragon bosses in their rebuilt dens.
- Cost to draw a monster's frame on that machine: 0.051 ms on average before, 0.073 ms after; dearest 0.22 ms before, 0.26 ms after.
- `npm run test:shaders` skipped itself (needs puppeteer-core). The shaders did compile in the in-game film without an error.
- Movement, quests and the village: covered by the tests and the smoke script only, not played by hand.

## Not checked

- Not on a real graphics card, phone or iPad: all film is Chromium with software drawing.
- Not against the live World 1. The new attacks were run on a local World 1 in the tests, and on screen in each boss's own den with the server's messages played in by hand.
- Whether the new attacks are too hard or too easy with real groups.

## Reflection

- Three of the failures above were a tool looking at the wrong thing (photo mode, leftovers from another monster, model ids), not the game. Proposed improvement (needs approval): before judging a before/after pair, take one frame of the empty stage at the start and end of the run and stop if they differ.

## Release

- PR #889 squash-merged on 2026-12-24 as `7eae5059`, once `test-and-build` and `verify` passed. #888 (the cooking rotisserie) reached main in between; it shares no file with this. The two together were tested first: 3,102 passed, 0 failed, build and smoke passed.
- Site: `Build and publish GitHub Pages` passed; `version.json` on monstergate.online reads `7eae505`, and the live `/play/` files hold the new boss attacks.
- World 1: deployed after the site (Render `dep-dcmc6alckfvc73ekukag`), with nobody playing; `/healthz` reads build `7eae50590f2a`.
- Database and edge functions: not touched.
- Still not seen on the live World 1: a boss using its new attack in a real fight.
