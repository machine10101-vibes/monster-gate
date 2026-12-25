# 2026-12-25 — Weapon mouse pointers

- Request: "Yes fix the weapon mouse pointers". Found while checking the release of #925 on the live site: `/play/cursors/sword-base-32.svg` answered 404.

## What was wrong

- All 58 pointer pictures are published at `/cursors/`, but the game asked for them next to its own page, `/play/cursors/`, where nothing is. Whoever held a bow, crossbow or staff got the system's plain cross in place of the drawn aiming mark. For other weapons the fallback picture was missing.
- The pointer drawn from a weapon's model clicked at a fixed spot in the picture's empty corner, 24 to 36 pixels from the nearest drawn pixel in the 11 looked at. The game targets and aims at the exact mouse point, so a click landed beside the weapon it seemed to point with.
- The picture for empty hands is 8 by 12 pixels and does not read as an arrow. Loading it again would have been worse than what players saw.

## What changed

- `src/ui/weaponCursor.js` asks for the pictures from the site's root (`BASE_URL`), as the other pictures in the game are.
- A weapon's pointer is turned to point up and to the left, cut to what is drawn, and clicks at its tip (`pointerCut`).
- Empty hands get the game's own arrow from `style.css`.
- Nothing in a save, on World 1 or in the database. Touch screens have no pointer and are as they were.

## Checks

- `npm run build`: passed.
- `tests/mg-weapon-cursor.test.js`, `tests/ranged-aim-hud.test.js`, `tests/mg-hud.test.js`: 50 passed, 0 failed. New: every pointer picture is asked for where it is published, from `/play/` and from `/`; a drawn weapon clicks at its tip.
- The built site in a browser at `/play/`, screen densities 1 and 2: the picture is asked for under `/cursors/` and answers 200.
- All 427 weapons with a drawn pointer, in a browser: each has one, at most 49 pixels a side, and the click point lies on the weapon.
- Full `npm test`: 3,716 passed, 0 failed.
- In the game at `/play/` against a local World 1, a ranger who put on nine other weapons in turn: bow, crossbow and staff show the aiming mark; two swords, hammer, scythe, spear, dagger and wand show the weapon and click on it. Empty hands, and the pointer switched off in Settings, show the game's own arrow. No page error.
- `node server/scripts/smoke.mjs`: passed.
- Core game in a browser: moving, evading, attacking, falling and coming back, and Mira's quest: passed, no page error.
- Not checked: the pointer itself on a real screen. A test browser cannot photograph it, so its picture, its click point and that it loads were checked instead. Safari and Firefox were not tried.

## Failures and retries

- 2026-12-25, new test, before the fix. Failed as meant: every picture asked for under `/play/cursors/`.
- 2026-12-25, enlarged pictures, iteration 1. Error: exit code 124, stopped after 110 seconds, and `fatal: not a git repository`. Cause: it was started outside the repository and loaded the whole game world, which the pictures do not need. Retry: an empty page that loads only the pointer's code, 4 seconds.
- 2026-12-25, enlarged pictures. The small pictures seemed cut off and their click point beside them. Cause: the check had centred them in a wider box; they are whole, with the click at the tip. Only the one for empty hands is poor.
- 2026-12-25, core-game smoke, iteration 1. Error: exit code 124. Moving, evading, attacking and falling had passed; a limit of 105 seconds ended it while it waited for the hunter to come back. Cause: the limit was too short for a software renderer. Retry: run again with more time; passed.

## Seen, not changed

- `src/wallet/cloud.js` looks for `supabase.json` next to the page in the same way. `/play/supabase.json` answers 404. The live site has those settings built in and does not ask for the file.
- `cursorUrl` in `src/ui/weaponCursor.js` is used by nothing. On the development server it makes the page load all 58 pictures as modules; the built site does not have it.

## Release

Not merged, published or deployed. No World 1 deploy needed: nothing under `server/` or `src/data` changed.
