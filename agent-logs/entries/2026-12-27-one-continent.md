# Only the continent the hunter is on is loaded

## Request

- Owner: "Now only load the continent the character is on" (before it: "maybe we only load the continent the character is currently on? And then load the other continent when they go there").

## Before

- Every page load made all 68 lands: Noreldin's 52 and Falenstine's 16, with their towns, woods, water, people and maps, whichever one the hunter stood on. Only the wilds of Casindora round Falenstine came in as a hunter walked.

## Change

- `World.raise(id)` (`src/world/world.js`): one pipeline per continent. A continent is made from its own data alone, in steps, and joins the world when it is whole, so it comes out the same whichever is made first. `World.build` makes one; `{ both: true }` makes both (the guild master's map).
- Which one first: the one this device's hunter was last on (`mg-continent` in the browser's storage), else Noreldin. The landing page's tour is of Noreldin.
- `src/world/crossing.js`: makes the other when the hunter goes there. By ship it is made while she is at sea, and she docks once it is ready. Any other way across (a portal, a tome, the way out of an instance, waking up) shows a page with the continent's name and how far it has come, and the hunt does not step meanwhile. Nothing of the hunter's saved place changes while they are held.
- `src/world/farMap.js`, `src/assets/far-*.webp` (300 KB together): the world map still shows both continents, the one that is not made from a picture. `src/data/farPlaces.js` and its data file hold where that one's people and landmarks stand, for the map's names and marks and for quest markers.
- `scripts/far-map.mjs` takes the pictures and the list again. Run it after changing how a continent looks from above or moving somebody.
- What stood on both continents' build and now belongs to one: Casindora's fishing spots, the open sea, portals and placed ore on ground that is not there yet, people, butterflies.

## Not included

- A continent stays loaded until the page is reloaded. After sailing there and back both are in memory, as they always were before.
- Close-up photos on the world map are only made of the continent that is loaded; the other shows its flat picture.
- The code and the shared models of both continents are still downloaded and made at load.
- `server/` and what it reads of `src/data` are unchanged.
