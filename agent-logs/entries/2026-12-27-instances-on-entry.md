# Instances load when a hunter enters them

## Request

- Owner: "I don't want any instances loading until you enter them."

## Before

- Every page load made 18 instances and the rift, whether or not anybody went in: the ground of all of them, and the full land and props of eight (Grimthresh, Blacktide Cove, Quagmaw, Skyrend, Sobekar, the charter, the Sunless Court, the Deep Mine's ore). About 8.4 s of 47 s of world building and about 145 MB of geometry in the software test browser.
- The Darksycle Dragon was put in its den at load in solo play.

## Change

- `src/world/denCards.js`: what the open world knows of an instance before anybody goes in (name, where its map lies, its gate, what is said there). Each instance's own file spreads its card into what it returns, so nothing is written twice.
- `src/world/onEntry.js`: `onEntry(world, card, make)` holds the card and makes the instance the first time it is shown or its ground is asked for. It is the same object with the same `group` before and after.
- All 18 lairs, throne halls, the charter and the rift go through it. Casindora's twelve and the keep were made on entry already; the Deep Mine's ore rocks now are too. World 1 still knows the ore and the charter's fishing spots from the start.
- `src/ui/entering.js`: the first time through a gate, a dark page with the instance's name covers the wait. Casindora's gates have it too.
- Once made, an instance stays ready until the page is reloaded.

## Not included

- The instances' code is still downloaded with the game (roughly a tenth of it), and so is the code of their monsters. Only that code's work waits for entry.
- `server/` and `src/data` are unchanged.

