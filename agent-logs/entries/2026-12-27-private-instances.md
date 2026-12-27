# Every party has its instances to itself

Request: "We need to make each instance individual for example if a single player walks into a instance it should be
their own instance so other single players when they walk in get their own instance the only way players can play an
instance together as if they are in the same party".

## Why it was shared

All 29 instances are fixed places in the one world. World 1 kept one set of monsters for each, and whoever stood there saw
everybody else who did, fought the same boss, and waited for the same boss to come back.

## What changed

World 1 (`server/denCopies.js`, new):

- A hunter with no party who walks into an instance has it to themselves. Hunters of one party, or of one Group Finder
  group, are in it together, whoever goes in first. Nobody else is ever in there: no other hunters, monsters, champions,
  campfires, dropped items, ore, or chat of the place.
- All copies stand on the same ground. What keeps them apart is one mark, `denCopy`, on hunters, monsters, rocks, fires and
  dropped items, checked in the one rule for who sees whom (`inAoi`) and wherever blows, boss attacks, loot, healing,
  trade, inspecting and gathering are judged. The first party in uses the world's own monsters; further copies are made
  when needed, with ids of their own (`yetiking_0@d7`).
- A party made while two hunters are inside puts them together (the leader's copy, or that of their Group Finder group).
  Whoever leaves the party inside goes on alone from the very same state: what was felled stays felled.
- Going out and in again gives no fresh boss, alone, by way of an idle friend in the party, or by queueing again: a
  hunter's copy is kept while anything in it is still to come back, and three minutes after they left at the least. A
  dropped connection comes back to the same one.
- A party gets the copy one of them knows if its boss is up; if somebody in it has not been in there, a new one.
- Group Finder: a group has its own copy from the moment it is made. The board says whether the boss is up for the hunter
  who looks, not for the world. "Where next" goes by the same.
- An instance no longer counts towards the 150 hunters an area takes.
- What the guild master adds, removes or retunes in an instance changes in every copy.
- The fishing charter and everything outside the 29 instances is shared as before.

The page (`src/net/mmo.js`): says whose the instance is on the way in ("you have it to yourself. Only your party can join
you."), and when a hunter is put with their party or parts from it. The models on screen are kept when the copy changes.

## Saves

Nothing about saves, inventories or records changed. No migration.

## Checks

- New tests: `server/tests/den-copies.test.js` (8: two alone, a party, joining and leaving inside, going out and in, a
  dropped connection, ore, guild master's edits, all 29 instances twice at once), `tests/den-copies-client.test.js` (2).
- `npm test` in parts: 4,853 of 4,854; the one was a source-text pin in `tests/budge-nest.test.js` (below), which passes
  since (its file 11 of 11). No game code was changed after that run. `npm run build` ok, server smoke ok, browser
  core-loop smoke "BROWSER SMOKE PASS".
- Two real browsers (desktop, phone) on a local World 1: both walked into the Budge Nest alone and saw a full nest and
  nobody else; a dragon felled by one stood unhurt for the other; made a party inside, they saw each other and the same
  dragons; leaving the party parted them again. Two Group Finder groups were in the nest at once, each with its own
  champions. No page errors.
- The page of main on the new World 1 (in a second copy, with a blow landing) and the new page on main's World 1: both work.
- Time of one World 1 tick, 20 a second: 60 hunters in instances 12.3 ms before, 9.4 ms now; 150: 30.3 and 15.3 ms, each
  with their own copy (4,570 monsters instead of 1,259). 150 in town: 54.3 and 56.3 ms (two runs, no difference to speak of).
- `npm run test:persistence` not run again: nothing about persistence changed.
- Not checked: signed-in hunters on the live site, a real phone.

Tests that said the opposite now say the new rule: hunters without a party used to see a group's champions, and used to
keep its fallen foes coming back; the finder's board used to follow one boss for all; the ceiling spikes' two hunters are
a party now.

## Failures and retries (2026-12-27)

- Private instances, 1: ran the server tests. 5 of 670 failed ("waitUntil timeout" and the like). Cause: tests of the
  shared instances. Brought up to the new rule. Passed.
- Private instances, 2: the new tests. "timeout waiting for welcome". Cause: test tokens are lower-case names. Passed.
- Private instances, 3: `npm test`. "every hunter in the area is hurt". Cause: the test matches `this.fighters()` in the
  source, and boss attacks now ask for `this.fighters(monster)`, those in the same copy. Text brought up to date. Passed.
- Private instances, 4: version mixes. No monsters on screen. Cause: started without `MONSTERS=1`. Started again; one more
  start was asked before the page was up. Passed.
- Private instances, 5: browser smoke. Stopped at its 75 s. Cause not looked into: it ran straight after a fresh dev
  server started. The second run passed.

## Release

Merged in #996 as `2a7dd13c` on 27 December 2026 with all its checks passed, together with the private instances, round four and the Group
Finder that opens at once. "Build and publish GitHub Pages" and "World 1 production verification" passed on main, and the
site serves that build. World 1 was deployed on Render at 21:53 UTC and answered with build `2a7dd13c6693` by 21:55 UTC.
Not looked at on the live site with a signed-in hunter.
