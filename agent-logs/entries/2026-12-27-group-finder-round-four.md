# Group Finder, round four: every role has something to do

Task: "Continue to improve on the group finder system", asked for on 27 December 2026 after round three's release (`2026-12-27-group-finder-round-three.md`).

## Why

A role was a number in the background: a tank's blows weighed more, a healer's prayers mended more. Nobody could see whom the foes were after, a healer had to tap a face before every prayer, and a fallen hunter could only be waited for.

## What changed

- **A skill for each role**, whatever the class, beside the hunter's own five (key O, which can be changed in the settings; a round button on a phone). It glows when it would help.
  - Tank, *Challenge*: every foe that fights the group within 16 m turns on the tank and stays on them for 5 s. Again after 20 s.
  - Healer, *Circle of Light*: mends a quarter of everybody's health within 18 m, and gets the fallen up. Again after 35 s.
  - Damage, *Weak Spot*: the group's blows do 15% more to one foe for 8 s. Again after 30 s.
- **Helping up.** Whoever stands beside a fallen hunter or champion for 3 s gets them up where they lie, a hunter with 40% of their health. A sign shows where they are and how far along it is. Where no hunter is near, a champion goes to the fallen hunter. Those who fall wait 20 s in place of 10 while somebody of the group stands, and their card says who is on the way. "Return now" works as before.
- **Whom the foes are after.** The frame shows how many are on each of the group, and marks a hunted healer or damage dealer in red.
- **Prayers find who needs them.** With no hunter targeted, a healer's Lay on Hands goes to whoever of the group in reach is worst off, the healer included. A targeted hunter still comes first.
- World 1 does all of it and tells everybody near, in the group or not, so all see the same light and rings. How to use the skill is said on the way in and in the group's tab.

Champions use no role skills, and monsters are as they were.

New pages on the World 1 of before show none of this; pages of before on the new World 1 are never stood up by it and get up at the resting place, as they did (`finder_roles`, `finder_up`, `finder_stand`).

## Saves

Nothing is written that was not written before, and nothing that is there is read differently. No migration.
