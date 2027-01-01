# Phone button layout: attack in the corner, bubbles in a fan (2027-01-01)

## Task
Owner, with a screenshot of a phone on its side: "The button layout on mobile still doesn't seem ideal I think we
could put the attack button all the way bottom right and then place those other bubble buttons in a better
pattern. I want before and afters".

## What changed
- **Attack button**: on a phone on its side it now sits in the bottom right corner (6px from both edges). Before it
  sat left of the menu buttons and 90px up.
- **Bubbles**: two rings round the attack button, in every touch layout. Inner ring: evade to the left, shield
  above, the horse between them. Outer ring: skills 1 to 5 in order from the left round to the top. Talk sits on
  the diagonal just outside them.
- **Menu buttons**: on a phone on its side the eight buttons move out of the corner into two rows of four right
  under the minimap (`Hud.hangMenuUnderMinimap` measures where the map ends).
- **Minimap**: moves to the top of the screen on a phone on its side; sound and full screen sit beside it instead
  of above it. Without this the map, the menu and the fan do not fit on a 360px-high phone.
- iPhone SE width: the hotbar slides a further 22px left so skill 1 clears it.
- Tablets keep the menu column on the right edge with the new fan beside it. Phones in portrait show "Rotate your
  device", so there is no portrait layout to change.
- Files: `src/ui/hunterHud.css`, `src/ui/hudLayout.js`, `src/ui/hud.js`, `src/ui/theme.css` (fan scale on short
  phones 0.82 to 0.8), `tests/mg-hud-layout.test.js`.
- Pictures: `agent-logs/touch-layout/android-land-before-after.jpg`, `iphone-land-before-after.jpg`; the rig is
  `agent-logs/touch-layout/shots.mjs <out dir>`.

## Failures
- 2027-01-01, iteration 1. Approach: menu in two rows under the minimap, minimap left where it was (46px down,
  under sound and full screen). Exact result: on the 863x360 Android reference the menu ended at y=234 and the fan
  began at y=200, a 34px overlap (found with `hudRects` before shooting that size; the 915x412 shot had looked
  fine). Root cause: I tuned on a taller phone than the one the HUD is built around. Retry: moved the minimap to
  the top and the two small buttons beside it. Outcome: 8px clear at 863x360, 6px at 900x340.
- 2027-01-01, iteration 2. Exact result: iPhone SE (568x320) skill 1 at x 440-469 over the hotbar's end at x 450.
  Root cause: the fan is wider than the old cluster and now shares the hotbar's row. Retry: hotbar 22px further
  left under 600px wide. Outcome: hotbar ends at 428, 12px clear.

## Checks
- Real boxes measured in Chromium (touch, dev guest) at 915x412, 863x360, 734x343, 667x375, 568x320: no bubble
  touches the menu, the minimap or the hotbar; tablet 1180x820 keeps its column.
- Taps at 863x360: every bubble, menu button and the two small buttons is the top element at its middle; tapping
  attack took the hunter from `idle` to `attack`; evade moved it 1.11; bag, map and settings opened from their
  new places.
- `npm test`: 6258 passed, 0 failed. `npm run build`: passed. `node server/scripts/smoke.mjs`: "smoke ok: two
  clients on :38787, move + chat in sync, /healthz ok".
- Not run: `npm run test:persistence` (nothing persistent touched). Not checked on a real phone or in a live World 1
  fight; the target frame beside the moved sound and full screen buttons was not shot with a target selected (by
  the numbers it clears them from 734px wide up, and on narrower phones the two buttons stack to stay clear).

## Tests changed that pinned the old layout
`tests/mg-hud-layout.test.js`: MG-UI-52 (two columns to two rows of four under the map), the collision test's
bubble gap (now vertical on a phone on its side), MG-UI-17 (attack in the corner). Added: the two rings, and the
stack from 863x360 down to an iPhone SE.

## Release
Released 2027-01-01. PR #1060 passed all checks on head 3e8dc948 and was squash-merged as 960a6b7e. "Build and publish GitHub Pages" passed for that commit and https://monstergate.online/version.json gave build 960a6b7 at 15:57 UTC. Client only: no World 1 deploy was triggered and nothing under `supabase/` changed. "World 1 production verification" for 960a6b7e was still running when this was written.
