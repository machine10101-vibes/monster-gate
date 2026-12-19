# Mage and rogue animation pass (2026-12-19)

Evidence for the review of every mage and rogue skill and the basic three-step chain: arms and elbows, legs and knees, torso lean and tilt, hands and feet.

## Tools

- `poses.mjs` plays each skill and chain in the real game with the loop held, one frame at a time, and writes a contact sheet per move: a front three-quarter row and a right side row. It also writes per-frame joint, foot and weapon numbers. Usage: `node agent-logs/mage-rogue-anim/poses.mjs <tag> <mage|rogue> [skill,skill|all|none] [held,held|all]`. `FRAMES="skill:held:u,..."` gives close-ups instead.
- `live.mjs` plays the core loop with real key presses and the game loop running: idle, walk, turn, stop, attack chain, roll, first skill. It reports the lower foot against the terrain in every phase. Usage: `node agent-logs/mage-rogue-anim/live.mjs <mage|rogue> [outDir]`.
- Both serve the tree with HMR off and no file watcher (`team-workflow.md`, "Long browser checks"). Run one at a time.

## compare/

Ten moves, main above and this branch below, captioned with what changed:

- Mage: fireball, flamewave, meteor and the chain with the dark staff; thunderclap with the wand.
- Rogue: vanish, stealth, ambush and kidney shot with the dagger; the chain with the sword.

The full sheet sets (74 moves before, after, and an intermediate feet-only pass) were made locally and not committed, to keep the repo small.

## Numbers

All values are the worst frame of each move, in centimetres.

- "Main" is `origin/main` at `0288c430`.
- Main's run did not record the weapon. Those two columns therefore show an intermediate pass with only the feet fixed. The feet fix lifts the body, which is what exposed weapons under the floor and shafts through the body.
- "Fist in chest" is how deep a fist's centre is inside the torso box.
- "Shaft/blade in body" is how deep the held weapon's long axis is inside the torso box, less 3 cm.
- What is left, and why it was accepted:
  - Staff moves keep a 2–6 cm "fist in chest": the left fist holding the shaft in front of the chest.
  - A staff foot 0.4–2.7 cm "under floor" is the butt of the staff resting on the ground.
  - The sword chain's backhand passes its blade 5 cm into the box. That chain is shared with warriors and paladins.

Live check, lower foot against the terrain (`live.mjs`, rogue; the mage run gives the same):

| Phase | main | this branch |
|---|---|---|
| walk | -5.8 | -0.4 |
| turn | -8.6 | -0.3 |
| attack chain | -8.3 | -1.0 |
| skill | +0.1 | -0.1 |

Gait stepped at 60 fps in node, lower foot (the same with no weapon, a dagger or a staff):

| Speed | main | this branch |
|---|---|---|
| walk 1.41 | -5.7 | -0.3 |
| jog 2.35 | -7.5 | -0.6 |
| run 4.7 | -10.1 | -0.5 |
| sprint 6.2 | -9.4 | -0.4 |

### Mage (54 moves)

| Move / held | Foot sink, main | Foot sink, now | Fist in chest, main | now | Weapon under floor, feet fixed only | now | Shaft/blade in body, feet fixed only | now |
|---|---|---|---|---|---|---|---|---|
| fireball/wand | -1.6 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| frostbolt/wand | -3.5 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| spark/wand | -2.4 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| flamewave/wand | -6.9 | 0 | 1.4 | 1.4 | 0 | 0 | 0.0 | 0.0 |
| icenova/wand | -4.2 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| chainlightning/wand | -1.6 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| blink/wand | -9.9 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| meteor/wand | -8.8 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| glacier/wand | -3.8 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| thunderclap/wand | -17.3 | 0 | 0.7 | 0.0 | -35.3 | 0 | 3.6 | 0.0 |
| inferno/wand | -2.4 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| blizzard/wand | -3.3 | -0.1 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| stormcall/wand | -1.8 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| arcanemissiles/wand | -2.8 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| cataclysm/wand | -9.6 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| absolutezero/wand | -13.1 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| tempest/wand | -13.1 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| chain/wand | -7.0 | 0 | 4.1 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| fireball/tome | -3.6 | 0 | 0.8 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| frostbolt/tome | -4.4 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| spark/tome | -3.4 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| flamewave/tome | -7.1 | -0.1 | 2.1 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| icenova/tome | -4.1 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| chainlightning/tome | -2.0 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| blink/tome | -9.5 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| meteor/tome | -6.6 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| glacier/tome | -2.4 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| thunderclap/tome | -16.2 | 0 | 0.7 | 0.0 | -8.1 | 0 | 0.0 | 0.0 |
| inferno/tome | -1.3 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| blizzard/tome | -2.7 | -0.2 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| stormcall/tome | -2.4 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| arcanemissiles/tome | -3.1 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| cataclysm/tome | -10.7 | -0.1 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| absolutezero/tome | -17.2 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| tempest/tome | -16.2 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| chain/tome | -6.6 | 0 | 4.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| fireball/darkstaff | -4.1 | 0 | 9.4 | 5.3 | -0.5 | -0.5 | 14.2 | 0.0 |
| frostbolt/darkstaff | -1.5 | 0 | 9.8 | 1.9 | 0 | 0 | 13.3 | 0.0 |
| spark/darkstaff | -1.5 | 0 | 9.0 | 4.6 | 0 | 0 | 12.8 | 0.0 |
| flamewave/darkstaff | -8.3 | 0 | 11.2 | 0.0 | 0 | 0 | 13.5 | 0.0 |
| icenova/darkstaff | -11.8 | 0 | 8.8 | 0.2 | -0.9 | -0.9 | 10.5 | 0.0 |
| chainlightning/darkstaff | -4.4 | 0 | 10.8 | 4.4 | 0 | 0 | 13.3 | 0.0 |
| blink/darkstaff | -10.1 | 0 | 6.1 | 5.2 | -0.4 | -0.4 | 0.0 | 0.0 |
| meteor/darkstaff | -8.0 | 0 | 5.0 | 5.0 | 0 | 0 | 14.0 | 0.0 |
| glacier/darkstaff | -14.3 | 0 | 5.9 | 6.0 | -1.3 | -1.3 | 0.0 | 0.0 |
| thunderclap/darkstaff | -15.1 | -0.1 | 3.7 | 4.0 | -2.7 | -2.7 | 0.0 | 0.0 |
| inferno/darkstaff | 0 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| blizzard/darkstaff | -1.8 | -0.1 | 5.6 | 0.0 | 0 | 0 | 10.2 | 0.0 |
| stormcall/darkstaff | 0 | 0 | 3.2 | 2.9 | 0 | 0 | 14.1 | 0.0 |
| arcanemissiles/darkstaff | -2.0 | 0 | 10.6 | 5.0 | 0 | 0 | 13.8 | 0.0 |
| cataclysm/darkstaff | -8.5 | 0 | 6.9 | 3.4 | 0 | 0 | 14.6 | 0.0 |
| absolutezero/darkstaff | -14.5 | 0 | 6.1 | 4.1 | -2.4 | -2.3 | 14.2 | 0.0 |
| tempest/darkstaff | -15.5 | 0 | 4.2 | 4.2 | -2.5 | -2.5 | 6.9 | 0.0 |
| chain/darkstaff | -10.7 | 0 | 4.7 | 4.8 | 0 | 0 | 14.7 | 0.0 |

### Rogue (20 moves)

| Move / held | Foot sink, main | Foot sink, now | Fist in chest, main | now | Weapon under floor, feet fixed only | now | Shaft/blade in body, feet fixed only | now |
|---|---|---|---|---|---|---|---|---|
| stealth/irondagger | -16.3 | 0 | 10.3 | 0.9 | 0 | 0 | 0.0 | 0.0 |
| sinisterstrike/irondagger | -10.1 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| gouge/irondagger | -9.1 | 0 | 6.9 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| ambush/irondagger | -14.7 | 0 | 0.0 | 0.0 | -28.7 | 0 | 0.0 | 0.1 |
| evasion/irondagger | -12.2 | -1.5 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| kidneyshot/irondagger | -15.2 | 0 | 13.9 | 0.0 | 0 | 0 | 7.2 | 1.8 |
| shadowstep/irondagger | -16.7 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| fanofknives/irondagger | -8.4 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| cripplingpoison/irondagger | -4.8 | 0 | 6.4 | 1.6 | 0 | 0 | 13.4 | 1.3 |
| sprint/irondagger | -12.9 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| eviscerate/irondagger | -5.0 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| smokebomb/irondagger | -11.3 | 0 | 5.0 | 0.0 | 0 | 0 | 0.3 | 0.0 |
| bladeflurry/irondagger | -11.9 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| vanish/irondagger | -22.3 | 0 | 12.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| deathmark/irondagger | -17.5 | 0 | 0.0 | 0.0 | -31.1 | 0 | 0.6 | 0.4 |
| thousandcuts/irondagger | -11.6 | 0 | 0.0 | 0.0 | 0 | 0 | 0.0 | 0.0 |
| shadowdance/irondagger | -20.5 | 0 | 6.7 | 1.3 | 0 | 0 | 0.0 | 0.0 |
| chain/irondagger | -11.9 | -0.9 | 8.4 | 0.0 | 0 | 0 | 2.9 | 2.9 |
| chain/ironsword | -9.6 | -1.0 | 8.2 | 0.2 | -23.1 | 0 | 5.4 | 5.4 |
| chain/irononehammer | -13.2 | -1.1 | 0.0 | 0.0 | -7.9 | 0 | 2.3 | 2.3 |
