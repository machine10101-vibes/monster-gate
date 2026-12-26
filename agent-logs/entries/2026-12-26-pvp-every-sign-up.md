# 2026-12-26: PvP round nine, every sign-up comes to a match, and lessons

- Request: "Continue to improve on the PVP system".

## Why

- World 1's saves (totals only, read on 2026-12-26): 11 characters, 5 of them saved within the week, and not one match for Combat Points won or lost, ever. Hunters sign up, nobody else is on the list, and they give up. The ladder, the ranks and the standings were out of reach for everybody.
- Round eight made the fighting richer, with threes, guards and openings, and told of it on a page of rules. Nothing let a hunter try them one at a time.

## What changed

### Champions take the empty places

- Whoever is on a list waits 45 seconds for other hunters. After that the Colosseum's champions step into the places still empty. With nobody else of their levels online the wait is 12 seconds, and 20 seconds straight after a match with champions in it.
- Hunters come first. Two who signed up alone meet each other, each with a champion beside them, and a party stays together.
- The match is for Combat Points. A champion stands at fixed points: 1,000, 1,100 or 1,300 by how well they fight, which follows the hunters' own points. Champions win and lose nothing.
- Against champions alone nobody climbs past rank C (1,449 points), and whoever is above that already neither wins nor loses by it. From there on it takes hunters.
- The list says when champions step in. The offer says how many come, and has a third answer, "Wait for hunters", which keeps the place on the list. "Let champions take empty places in my matches" on the board turns it off for good.
- One hunter's "Not now" no longer costs the others their place on the list when they had not answered yet.
- Walking out on champions while still standing is a loss at once. Nobody is told of a match with a single hunter in it, and My battles says where champions stood in.

### Ulfgar's lessons

- Eight short lessons on the sand, on top of "How to fight": strike in threes (or from afar, with a bow or a staff), hold a guard, evade a finisher, guard at the last moment, use the opening, class skills, take a shrine, and a bout to put it together.
- Ulfgar does what the lesson is about and nothing else. World 1 counts what comes off. A card on the screen says what to do with the hunter's own keys or buttons, how often it has come off, and why it did not: too early, too late, too close, the guard broken.
- Nobody falls in a lesson, there is no sudden death and no points are at stake. In the bout he yields sooner each time he had the hunter on their knees, so everybody gets through.
- Each lesson is kept as it is learned. One can be skipped, picked by name or taken again. All eight earn the title "the Well-Schooled".
- Hunters who have not fought yet are shown the way to it on the sign-up page. They can learn while they wait on a list, and keep their place.

### Also

- Arrows are free on the sand. A match used to spend an archer's own, and with an empty quiver they could not fight. Out in the world nothing changes.
- On a phone the strip that says how the list stands is on top of the page, where it was under the fold, and the table of results fits the screen, where the points were cut off and names broke over three lines.

World 1 decides all of it (`server/pvp.js`, `server/pvpTeams.js`, `server/pvpLessons.js`, `server/pvpBrain.js`; the numbers are in `src/data/standIns.js` and `src/data/lessons.js`). It tells a page that it knows this (`pvp_fill`, `pvp_lessons` on joining). A page that meets a World 1 from before shows neither, and a page from before gets matches with champions as any other, so the site and World 1 need not change over at the same moment.

