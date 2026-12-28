# 2026-12-28: The new weapons and armor show everywhere in the game

- Request: "Picture all the latest weapon upgrades and armor upgrades are reflecting in game". Read as: make sure the latest looks (weapons #947, armor #951) show wherever gear is drawn, with pictures.
- Looks only. No item, stat, drop, save or World 1 rule is changed.

## What was found

- Live site build `427eaec2` and World 1 build `11b2cea9` both hold #947 and #951.
- All 1,693 weapons and pieces of armor build, and all are drawn with the new surfaces. All 578 weapon models carry the new grain. The hunter, other hunters, the character screen, portraits and every menu use the same two builders, and no old picture is kept from one visit to the next.
- Four places did not show it:
  1. Armor lying on the ground was a dark or white gem. The weapon beside it was its real model.
  2. The Exchange drew its item pictures with the blocky filter (`image-rendering: pixelated`), left over from the old art.
  3. Item pictures are drawn 192 pixels wide and handed out at 40 to 96, so a phone, which packs two or three pixels into each, showed them blurred.
  4. On a phone the turning 3D view in the Forge's detail card had shrunk to no height, so the piece could not be seen there.

## What changed

- `groundArmorMesh` in `src/world/groundItemModel.js`, `dressDrops` in `src/main.js`: armor on the ground is the piece itself, sized by slot. The gem stands for it until it is built, one piece at a time. The last ten pieces are kept, so one that comes back into view is there at once.
- `sharp` in `src/ui/catalog.js`: a picture has a pixel for each of the screen's, up to the 192 it is drawn with, and is made small with the good filter. `src/style.css` gives it its size on the page, so no layout moves. Used by every menu, the hotbar, loot window, loot feed, portraits and character screen.
- `src/style.css`: the Exchange shows pictures smooth, and `.cf-view` keeps its height. On a sideways phone the Forge's turning view stands beside the words, as at the Smithy, so the Forge button is in sight under them.
- Cost: the first of a kind on the ground takes about 50 to 300 ms to build on the test machine. A copy after that is quick.

## Failures and retries

- 2026-12-28 02:05, audit of all gear, iteration 1. "Cannot read properties of undefined (reading 'traverse')" for every piece. Cause: my script read the wrong field of `buildSubject`. Retry: read `spin`. 1,693 of 1,693 built.
- 2026-12-28 02:15, in-game pictures, iteration 1. The Forge was not in its picture. Cause: the game closes the Forge when the hunter is far from the anvil. Retry: the panel is given another name after it opens. Shown.
- 2026-12-28 02:43, in-game pictures, iteration 2. With its height back, the turning view filled the sideways phone's Forge card and pushed the words out of it. Cause: the card stacks the view over the words. Retry: the two stand side by side. Picture, words and button all show on the All, Arrowheads, Plates and Upgrade tabs.
- 2026-12-28 02:43, in-game pictures, iteration 2. The hunter held a plain blade with the greatsword on the back. Cause: my script wrote the weapon into the save of a level 1 hunter, and the game rightly refused to draw a level 48 sword. Retry: levels set, and the game's own Equip used. One weapon, in the hand and on the hotbar. Not a game bug.
- 2026-12-28 02:28, git. The first push went to `claude/gear-upgrades-everywhere-1798423676`, not the branch this session was given. Cause: I made a branch by an older habit. Retry: the same commit pushed to `ccr-d039e19a-ie5asf`, whose old commits had all been merged in #512. The extra branch is still on GitHub until the owner says to delete it.

## Checks

- All 596 test files, 4,998 tests: passed, 0 failed. This ran before the Forge card was laid side by side. After that the 40 test files that read the style sheet ran again: 374 passed, 0 failed.
- New `tests/gear-everywhere.test.js`: 5 tests passed.
- `npm run build`: passed, again after the last change.
- `node server/scripts/smoke.mjs`: "smoke ok: two clients, move + chat in sync, /healthz ok".
- Browser, the real game as a dev guest, computer (1280 x 720) and sideways phone (844 x 390): hunter, another hunter, six pieces on the ground, bag, Forge, Exchange, character screen and inspect. No page errors. Every gem became its piece. Upright phone (390 x 844): the four Forge tabs.
- Fighting, quests and the village were not played by hand: nothing in them is changed. Saves are not touched, so `test:persistence` was not run.
- Not tried on a real phone.

- Known and left: armor on the ground shows the bit of body it is modelled on (a face in a helm, legs in boots), as its bag picture does. The body is part of the armor models.
- Pictures: `agent-logs/gear-everywhere/`.

## Checklists

- No card applies: no weapon or armor model's own look changed, and no card stands for gear on the ground. Every weapon and armor card is already done. The Drive copies did not need a refresh.

## Reflection

- One improvement to propose, for the owner to decide: a new look for gear could be checked on the ground, in the Exchange and on a sideways phone before it is called done. All four gaps found here were in one of those places or on a phone.

## Release status

- Released. #1005 was merged as `033b8e49` on 28 December 2026 with all its checks passed.
- Seven newer commits had reached main after those checks, one of them in `src/main.js`. The 233 test files that read the files changed here were run on the two together before the merge: 1,908 passed, 0 failed. Three of them (armor-fit, staff-casts, weapon-rig) first stopped at the 100 seconds my script allowed, with no verdict. Run again with more time, they passed.
- "Build and publish GitHub Pages" and "World 1 production verification" passed on main. The site serves build `033b8e4`, and the game page's own files hold the ground armor, the sharp pictures and the Forge layout.
- World 1 did not need a deploy: nothing under `server/` or `src/data` changed. No edge function changed.
- Not looked at on the live site with a signed-in hunter, or on a real phone.
