# 2026-12-23 — Arrow shafts stack to 500 in the vault; old piles join up

- Request: "arrow shafts also stack up to 500 per slot in the players vault and feathers stack up to 1,000 per slot in the player's vault then merge and publish".
- Shafts of every wood now stack to 500 in the vault (`storageStackMax` in `src/systems/stacks.js`); 20 in the bag as before.
- Feathers have stacked to 1000 since #828, but piles of 99 already in a vault stayed apart until dragged together. When a vault loads, piles of feathers, arrowheads and shafts on the same tab now join into the first one, up to the limit (`joinRaisedStacks` in `src/systems/progress.js`). Other items stay where they were put.
- Checks, with main `3ee6a12` merged in: 2675 tests and 62 persistence tests pass, 0 fail; build and server smoke ok. In the game: 12 piles of 99 feathers loaded as 1000 and 188, 6 piles of 99 shafts as 500 and 94, seen in the vault at desktop and phone width, no page errors.
- Failure, iteration 1: `Identifier 'STORAGE_MAX_STACK' has already been declared`. Root cause: it was imported already. Outcome: the extra line removed.
- Not checked: a real device, the live site signed in.
- Server: World 1 does not use these files, and its stack cap is 99,999, so no World 1, database or edge function change is needed.
- Release: squash-merged as `eb5dd23` (#842), CI passed. Main had gained only the dashboard change #838 and a release note since the checks. Pages run 51332593669 passed and monstergate.online serves build eb5dd23, with the pile joining found in its scripts. No World 1, database or edge function deploy was needed.
