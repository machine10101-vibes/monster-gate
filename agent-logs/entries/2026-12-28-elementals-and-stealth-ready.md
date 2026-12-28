# The mage's elementals and a rogue's stealth, ready before they are seen

## Request
"Now fix the mage elemental and stealth stutters too": the two things `2026-12-27-ready-before-play.md` left out.

## Before
- The first elemental of a kind on a screen, its mage's or anyone's, was carved on the game's own thread: about half a second of work, cut in slices, of which the longest held a frame for 28 to 145 ms. Then the graphics card made 4 to 9 programs while it took shape and attacked.
- A hidden hunter wears a see-through copy of every material they have on. The copies, and their programs, were made at the moment of slipping away, on every screen that saw it.

## Change
- `src/world/elementalShop.js` and `elementalWorker.js`: elementals are carved in a worker, beside the game, and their shapes handed over whole. A worker that will not start, fails or is quiet for 6 s is done without: the carving then goes on in slices as before.
- `src/engine/rehearsal.js`: the elementals take shape, make each of their attacks and go on the rehearsal's stage, on their real joints and in their real materials but with one chip in place of the carving. At its end all three are sent to the worker. Not on Low, where 8 MB each has better use: there each is sent for when a mage who can call it, or a call on any screen, needs it.
- `src/entities/player.js`: `readyShades` looks a rogue in plain sight over once a second, on every screen, and has the see-through copies of what is new on them made ready. The copies are the ones `veil` puts on.

## Not included
- Monsters of a kind not yet in the scene may still bring a program of their own.
- A rogue who hides within about a second of coming into sight or changing gear may still bring one.
- A mage who calls an elemental within the first second or two of a hunt, before the worker has brought it, still waits for it to be carved on the spot.

## Checks
- In a real browser (software drawing, Low), after the rehearsal: the first elemental of each kind, taking shape and making all four attacks, made 17 programs before and none now.
- The same browser, once the rehearsal was over: a first stealth made 2 programs before; none now, with a blade, daggers, a sword, a bow and a dagger in turn.
- The worker brought all three kinds in 2.6 s in the running game; the longest frame meanwhile was 242 ms, against 204 ms with nothing going on (this browser's own frames are that slow).
- The shapes from the worker are byte for byte those carved here (`tests/elemental-shop.test.js`), so every screen shows the same elemental.
- New tests: `tests/elemental-shop.test.js`, `tests/stealth-ready.test.js`, and one in `tests/rehearsal.test.js` that holds the rehearsed elementals to the materials of the real ones.
- `npm run build`: ok; the worker is a file of 163 kB of its own, fetched once the rehearsal is over.
- Whole suite in four parts: 4,996 of 4,997 tests pass. The one is `tests/shellscuttler-model.test.js`, see Failures. `node server/scripts/smoke.mjs`: ok.
- Not measured: the length of the stutters on a real phone or graphics card.

## Failures
- 2026-12-28, the first check of stealth still showed two programs. Root cause: the check's hunter was no rogue, and only rogues are made ready. Outcome: checked as a rogue, none.
- 2026-12-28, one check made a program (MeshLambert) in the moment of a stealth with a bow. Root cause: it was run while the rehearsal still had 14 acts to go, whose programs were counted with it. Outcome: run again after the rehearsal, none.
- 2026-12-28, whole suite, iteration 1: "shellscuttler_2 goes -0.06 m into the floor as it hides" (`tests/shellscuttler-model.test.js`). Root cause: not this change. The monster's pose has chance in it, and now and then it dips 2 mm past the test's limit: the same steps on `main` without this change (`316c8e46`) did so in 3 of 1,176 tries. Outcome: passes when run again; the test and the monster are left as they are.

## Release: #1009

- Merged as `23be1a43` on 2026-12-28 at 04:37 UTC, every check of the pull request green on `5b7517b0`, `verify-xp-persistence` included.
- Pages run 52225480591: success (04:38 UTC). https://monstergate.online/version.json says `23be1a4`; the live game was opened in a browser and loads to its title without an error of its own. The worker's file is served, and the live one carved a magma elemental when asked.
- World 1 production verification run 52225480599: still running when this was written.
- No Render deploy: `server/` and `src/data` did not change.
- Not checked live: signing in, calling an elemental and hiding on the live site; a real phone; a real graphics card.
