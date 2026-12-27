# The fishing charter sails home, and a fishing supplies stall at Windward Haven

- Request: "We need to fix the fishing charter where right now players can go out on the charter but there's no way for them to come back also we need to add a fishing supplies person to the cold ridge town where players can buy all fishing equipment needed for all levels".
- Branch `claude/charter-return-tackle-shop`, from main `fc8f3cb`.

## Why nobody could come back
- Captain Mera was aboard, and World 1 took the return crossing. F never reached her: it tried fishing first, and every spot of deck in her talking range is also in reach of a fishing station. Measured in the running game before the change: 36 of 36 places round her fished or named a missing tool.
- The Teleportation Tome was no way out either. World 1 refused every step off the boat, so the hunter was in town on their own screen and still at sea on everyone else's, and back aboard at the next sign-in.

## Change
- `src/systems/gather.js` `yieldsTo`, `src/main.js` `tryTalk`: whichever is nearer answers F, the person or the thing to gather. This holds everywhere, not only aboard. Work under way and a hole the hunter clicked keep F.
- Captain Mera's plate says "F · sail home" aboard and "F · book a charter" ashore, only while F does that.
- `server/world.js` `move`: a hunter seen on deck may leave by Tome, or by standing up in Oakhollow after a faint. Steps sent from the docks before the crossing ended do not count as leaving.
- `src/net/worldView.js`: no steps are sent during a crossing. World 1 refused them, with a message in chat.
- Marlo Finch, Fishing Supplies, by the portal in Windward Haven (Coldridge), with a stall. The window lists all seven fishing tools, what each catches and the level. Stock and prices: `src/data/fishingTackle.js`; window: `src/ui/tackleShop.js`; model: `buildTackleStall` in `src/world/windwardModels.js`.
- World 1 sells (`tackle_buy`): the price and the tool go in one save, once. The tool then joins the hunter's Tools tab and is saved to the account.
- The Tide Ledger still gives the same tools for free.
- Four tool descriptions named the wrong fish (the pole claimed sturgeon, tuna and tiger shark). They now match what World 1 asks for.

## Checks
- `tests/fishing-tackle.test.js` (new, 4), `tests/windward-portal-vault.test.js` (1 new), `server/tests/fishing-charter.test.js` (2 new).
- Browser, real keys on a local World 1: `agent-logs/charter-return/check.mjs`. `trip.txt` out and home, `offshore.txt` signing in while aboard and sailing home, `shop.txt` buying two tools and leaving by Tome: all passed. Pictures `aboard.png`, `stall.png`, `shop.png`, `shop-phone.png`.
- `npm test` 4368/4368. One line (saving a purchase to the account at once) and its assertion were added while it ran; the files that cover it, the build and the shop browser check were run again after: all passed.
- `npm run test:persistence` 62/62, `npm run build` ok, smoke ok, `node tests/quest-check.mjs` exit 0.
- Not checked: live World 1, a real phone (the phone picture is a narrow window without touch).

## Failures
- 2026-12-27, iteration 1, browser check. Exact error: "page.waitForFunction: Timeout 60000ms exceeded" after booking. Root cause: the check's synthetic click; the reply buttons listen for a pointer press. Retry reason: real mouse clicks. Outcome: passed.
- 2026-12-27, iteration 2, browser check. Exact error: "Talk to Captain Mera to board the charter." Root cause: the check moved the hunter in World 1 while a step from Oakhollow was on its way. Retry reason: move on screen first. Outcome: passed.
- 2026-12-27, iteration 2, picture. The stall was not drawn. Root cause: its own cleared ground (`clearGateGrounds`) took it out, collider too. Fix: `markGateDressing`, with a test. Outcome: drawn and solid.
- 2026-12-27, iteration 3, full tests. Exact error: "not ok 229 - game code avoids Object.hasOwn and bare crypto.randomUUID, which older iPhones lack". Root cause: `Object.hasOwn` in `fishingTackle.js`. Outcome: replaced, passed.
- 2026-12-27, iteration 3, full tests in three parts at once: "not ok 94 - forty hunters, half of them waiting, are gone through quickly", and all three parts cut off at 580 s (exit 124). Root cause: three suites on four cores starved each other. Outcome: that file passed alone; the suite was run again on its own.
- 2026-12-27 02:57 UTC, merge, iteration 1. Error: PR #967 "mergeable_state: dirty" after #966 redrew every model. Cause: both changed `models.js` and `windwardModels.js`. Fix: #966's files taken whole, and the stall made again with its kit (`quayKit.js`, `villageProps.js` `buildStall` 'bare'). One assertion counted several meshes; the new kit welds them into one, so it asks for a mesh with something in it.
- 2026-12-27 02:59 UTC, shop browser check after the merge, iteration 1: exit 124 with no line printed. Cause: run beside the tests and a build, the software-drawn game (51 s to load alone) starved. Retry: alone. Outcome: all passed.

## Release
- Not merged. It needs the client and World 1 (`server/`, `src/data`) together. No Supabase change.
