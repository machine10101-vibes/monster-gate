# The landing page's Gate on the way into an instance

Request: "When players enter the instance they should get the original game logo loading page animation and video obviously
it should be loading a lot faster but they should use the same one", then "Actually let's use the landing page loading
instead", "Because that's an actual gate".

## What changed

- Going into any of the instances, by its gate or with the Group Finder, shows the landing page's loader: the same Gate,
  red light, whirlpool and bar, "Opening the Gate" and the instance's name. Before, there was a dark page with the name, and
  only the first time.
- It is quicker than on the landing page: it stands 1.2 s, or as long as the instance takes to be made the first time, and
  fades. Its light pulses twice as fast and never goes quite dark, or a short page could show nothing. Its pictures
  (about 200 KB) are fetched when the hunt begins.
- What is said on the way in (the instance's name, its note, whose it is, the group) waits until the Gate is open.
- Nobody walks or strikes blind while it is up, and World 1 keeps whoever has just come in unnoticed and unhurt for 4 s, or
  until they strike (not again within 15 s): in 8 of the 29 instances something stands close enough to notice a hunter at the entrance.
- Not changed: crossing to the other continent, the fishing charter's voyage, doors inside Falenstine's castle, and signing
  in while inside an instance (the game's own loading page has just been shown).

New pages on the World 1 of before show the Gate too, without the 4 s; old pages on the new World 1 are as they were.

## Saves

Nothing is written or read differently. No migration.

## Checks

- New: `tests/gate-load.test.js` (2), one more in `server/tests/den-copies.test.js` (9 of 9), `tests/on-entry.test.js` brought up to date.
- `npm test`: 4,857 of 4,859, the two mended since (below), and all 679 server tests again after the last change to World 1; build, server smoke and the browser core-loop smoke passed.
- Real browsers on a local World 1, a computer and a simulated phone: in by the gate, a second time, and as a group of the
  Group Finder; no page errors. On that machine, without a graphics card, 4.3 s the first time and 2.7 s the second.
- Not checked: a real phone, a real graphics card.

Pictures: `agent-logs/gate-loading/`.

## Failures and retries (2026-12-27)

- Gate, 1: Group Finder tests. "roles count: the tank takes less" failed. Cause: the test strikes a hunter who has just
  arrived, who is now unhurt. The test ends that time first. Passed.
- Gate, 2: pictures. "not here yet". Cause: asked before the browsers were in. Asked again. Passed.
- Gate, 3: `npm test`. 2 of 4,859 failed, both in `ceiling-spikes.test.js`: the spikes fell on hunters who had just
  arrived. The tests end that time first. Passed.

## Release

Merged in #997 as `b8ec4530` on 27 December 2026 with all its checks passed. "Build and publish GitHub Pages" and
"World 1 production verification" passed on main; the site serves that build and the Gate's five pictures. World 1 was
deployed on Render at 22:30 UTC and answered with build `b8ec45308e7a` by 22:33 UTC. Not looked at on the live site with a
signed-in hunter.
