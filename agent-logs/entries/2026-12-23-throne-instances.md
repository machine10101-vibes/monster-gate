# 2026-12-23 — The Throne of Dawnspire and the Throne of Hellspire

- Request: "make two new instances on the continent of norendil one will be for the holy juggernaut the leader of the holy nights and one will be for the Shadow King leader of the demon knights Beach monster gate will be inside their respective Castle / fortress where the holy night and demon night spawn. These instances will represent their thrones and should resemble the inside of the castle and the fortress with holy nights protecting the holy Juggernaut and demon knights protecting the Shadow King make unique trinkets cakes and weapons for rare drops for both instances". Read as: "each monster gate", "capes", "knights".
- The Throne of Dawnspire (`dawnthrone`, level 30): the gate stands in Dawnspire's courtyard, by the fountain. The Hall of Banners, the Blue Cloister, the Chapel of Oaths (Ser Aurelion, the Dawn Marshal), then the Holy Juggernaut before his throne.
- The Throne of Hellspire (`hellthrone`, level 35): the gate stands in Hellspire's courtyard. The Hall of Fangs, the Pit of Chains, the War Forge (Malgrath, the Hell Marshal), then the Shadow King.
- 18 knights guard each lord. The ward out of a hall falls when all of its company has fallen, and World 1 runs all of it, so every hunter sees the same.
- New monsters: Throneguard and Lightbearer, Throneguard and Hellcaster, the two marshals and the two lords. The Juggernaut has six attacks and the Shadow King seven, all their own.
- Rare drops, 1 in 100 each. Dawnspire: Dawnbreaker (maul), Mantle of the White Castle, Star of the Oath, Signet of Dawnspire, Aurelion's Daystar (staff, from the marshal). Hellspire: Duskreaver (greatsword), Shroud of the Shadow King, Heart of the Eclipse, the King's Black Band, Malgrath's Fang (dagger, from the marshal). Each lord also drops five class trophies, as the lord of every other instance does.
- Two quests, "The Holy Juggernaut" and "The Shadow King", given by Mira.
- New files: `src/data/throneHalls.js`, `throneLords.js`, `throneGear.js`; `src/entities/throneAI.js`, `throneLordAI.js`, `throneGuards.js`, `throneLordModels.js`, `weaponsThrone.js`, `throneTrinkets.js`, `capesThrone.js`; `src/world/throneHall.js`, `throneProps.js`, `cutaway.js`; `src/ui/iconsThrone.js`.
- `cutaway.js`: walls and arches between the camera and the hunter are cut down to waist height, on that screen only. It is used by the two throne halls and nothing else.
- Also fixed: the older Holy and Demon Knights sank further at the knees with every frame of an attack. They now bend to the depth they were drawn for.

## Failures and retries

All on 2026-12-23, task "the two throne instances". Each was found by a check and fixed before anything was committed.

- Models, iteration 1. The Hellcaster's coal turned white. Cause: the knights' glow pulse overwrote its colour. Retry: materials marked as the piece's own are skipped. Fixed.
- Models, iteration 1. Weapon heads sank through the floor at the end of a blow, and knees folded almost to the ground. Cause: the crouch was added to the legs again every frame. Retry: the crouch is part of the pose the legs move toward, and heavy weapons have raise and slam poses of their own. Fixed; the older Holy and Demon Knights had the same fault and are fixed too.
- Model pictures, iteration 1 and 2. Rendering took 88 to 117 s. Retry with one bundle failed twice: `Invalid key: Expected never but received "define"`, then `Failed to resolve module specifier "three"`. Cause: rolldown takes `transform: { define }`, and three needs `resolve.alias`. Fixed.
- Halls, iteration 1. Up to 1.2 M triangles in one hall piece. Retry: merge flat faces and drop hidden ones. Fixed.
- Names, iteration 1. "Nightfall" was already an item and a skill effect. The sword is Duskreaver and its effect Lightless.
- Full suite, iteration 1. 14 of 2,734 failed: lists that pin dens, daggers, greatswords and landings, and quest levels for the new monsters. One was a real fault: the greatsword's hilt was too short for the second hand. Hilt lengthened, lists updated. Passed.
- Floor plans, iteration 1. A few floor cells behind the Dawn throne were sealed off. Retry: only floor that can be walked to from the entry is floor. Fixed.
- In the game, iteration 1. The courtyards were bare. Cause: the check had switched off the loop that streams the world. The check now streams it itself.
- In the game, iteration 2. Dawnspire's whole keep was gone, with its collider. Cause: the clearing round a monster gate removes any prop that reaches into it, and the gate stands 13.5 m from the middle of the keep. Retry: the courtyard's own pieces are registered as gate dressing. Fixed, and the check now fails if a gate takes a large piece away.
- In the game, iteration 3. Coming through a ward, the archway behind the hunter filled the screen. Retry: `cutaway.js`. Fixed, with tests.
- Menus, iteration 1. The menu check hung (`Terminated` after 200 s) and codex pages had no model in their pictures. Cause: the world behind the menus was still being drawn in software, so the page fell behind. Retry: the world stands still while the menus are looked at, and the check waits for the model. Passed.
- Merge with main. Conflicts in `src/ui/catalog.js` and `tests/daggers.test.js`; both changes kept.

## Checks

On the merged tree unless it says otherwise:

- `npm run build`: passed. `npm test`, run in two parts: 2,864 of 2,864. `node server/scripts/smoke.mjs`: passed. `npm run test:persistence`: 62 of 62.
- New tests: `tests/throne-halls.test.js`, `tests/throne-gear.test.js`, `tests/cutaway.test.js`, `server/tests/throne-crew.test.js`.
- `agent-logs/throne-instances/ingame.mjs` (the running game, one guest): both gates can be walked to from outside, nothing is taken from either courtyard, all six wards hold and fall, in and out of both. No page errors. 0.9 to 2.6 M triangles in the halls.
- `agent-logs/throne-instances/world1.mjs` (two hunters on a local World 1): both keeps passed before the merge. Both screens showed the same knights in the same places, the same blows and bolts, the same attacks of each lord in the same order, and the same wards. No step was refused by the server. Hellspire was run again after the merge and passed; Dawnspire was not: of the server, the merge changed only the limits on a hunter's blows (`server/damageCheck.js`).
- `agent-logs/throne-instances/ui.mjs`: the ten pieces in the bag, the gear sheet and the codex, on the hunter and at the character select; the eight monsters and their portraits.
- The admin catalogue lists both instances, the eight monsters and the ten pieces.
- `npm run test:shaders` was skipped by the script itself (`no Chrome at /usr/local/bin/google-chrome`). The browser checks above report shader errors and found none.
- Not checked: phones, a real graphics card, a full fight by hand, the live World 1.

## Reflection

- The gate clearing removed a castle without a word. A test that asks what each gate took away would have found it at once; the in-game check does so for these two gates only.

## Release

- Database: the migration was applied on 2026-12-23 as `20261223173054` and its file renamed to match. The live function was the same as the last recorded version before it, and is the same as the file after it.
- PR #877 squash-merged as `e4049de6` once `test-and-build`, `verify` and `verify-xp-persistence` passed.
- Site: `Build and publish GitHub Pages` passed; `version.json` on monstergate.online reads `e4049de`.
- World 1: Render deploy `dep-dcm0f6l9fdbs73fot03g` live at 17:42 UTC. `/healthz` answers `ok`, build `e4049de6afea`.
- No edge function: none of their files changed, and `statBounds.js` takes an instance by any id.
