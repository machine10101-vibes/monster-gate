# Quagmaw's death splash

## Goal

When Quagmaw fell, her splash, the mud, the wave and the shake never showed. The owner asked for it to be fixed, merged and published.

## Cause

#889 changed her fall from `g.fx.shockwave` to the shared `shock` (`src/entities/impactFx.js`) and did not import it in `src/entities/quagmawAI.js`. The error was swallowed by `safe`, and everything after that line was skipped with it: the splash and mud, the shake, and the fen's light growing calm.

## What changed

- `src/entities/quagmawAI.js`: `shock` is imported.
- The first pictures with the import alone still showed almost nothing: the splash began inside her body, at the floor under the black water. It now starts at the water's surface and is thrown out past her, with eight of the waves she comes up with.
- `tests/fen-art.test.js`: her fall draws its ring, dust and debris, shakes once and calms the fen, and nothing flies before she lands. It fails without the import.

## Checks

- A search of `src` and `server` for undefined names (oxlint, `no-undef`) finds no other.
- Two hunters on a local World 1 (a copy of `great-instances/world1.mjs`, not kept): both screens draw the ring, the crack, the dust and the debris, shake and calm the fen once each, about 1.7 s after the killing blow. The same check on main draws none of them. The splash, mud and waves were seen in a picture taken a moment after she lands.

## Release status

- Asked for by the owner on 2026-12-24. Merged to main as `173865cd` (#902) after `test-and-build` and `verify` passed.
- Pages run 51617502468 published `173865cd`. On main, together with #901, the build and Quagmaw's tests pass.
- Client only: no server file, shared data, migration or edge function changed, so World 1 was not redeployed for it.
- Not done: seeing her fall on the live game.
