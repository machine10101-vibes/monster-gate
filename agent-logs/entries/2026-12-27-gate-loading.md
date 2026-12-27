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
  until they strike: in 8 of the 29 instances something stands close enough to notice a hunter at the entrance.
- Not changed: crossing to the other continent, the fishing charter's voyage, doors inside Falenstine's castle, and signing
  in while inside an instance (the game's own loading page has just been shown).

New pages on the World 1 of before show the Gate too, without the 4 s; old pages on the new World 1 are as they were.

## Saves

Nothing is written or read differently. No migration.

## Failures and retries (2026-12-27)

- Gate, 1: Group Finder tests. "roles count: the tank takes less" failed. Cause: the test strikes a hunter who has just
  arrived, who is now unhurt. The test ends that time first. Passed.
- Gate, 2: pictures. "not here yet". Cause: asked before the browsers were in. Asked again. Passed.

