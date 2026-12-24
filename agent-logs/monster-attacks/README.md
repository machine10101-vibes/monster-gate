# Monster attacks on film

- `film.mjs` + `stage.js` + `kits.js`: every monster's every attack, played as World 1 plays it, on a plain stage. One strip of frames for each attack, and what it cost to draw. Run it on two checkouts for a before and an after.
- `ingame.mjs`: the 22 signature attacks (`src/data/bossSpecials.js`) in the game itself, each in its boss's own den, on a clock run by hand.
- Fastest with a server left running: `node agent-logs/monster-attacks/film.mjs serve 4502`, then `SERVER=http://127.0.0.1:4502 PAGES=3 node agent-logs/monster-attacks/film.mjs <out-dir>`.

The options are at the top of each file.

Versions from before 2026-12-24 leave Quagmaw's pools and Skyrend's storm marks on the stage for the next monster: film those two, Grimthresh and Morrowgaunt by themselves, one attack a run (`ONLY=quagmaw MATCH=spit`).
