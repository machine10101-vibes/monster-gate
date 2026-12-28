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
- `src/style.css`: the Exchange shows pictures smooth, and `.cf-view` keeps its height.

## Failures and retries

- 2026-12-28 02:05, audit of all gear, iteration 1. "Cannot read properties of undefined (reading 'traverse')" for every piece. Cause: my script read the wrong field of `buildSubject`. Retry: read `spin`. 1,693 of 1,693 built.
- 2026-12-28 02:15, in-game pictures, iteration 1. The Forge was not in its picture. Cause: the game closes the Forge when the hunter is far from the anvil. Retry: the panel is given another name after it opens. Shown.
