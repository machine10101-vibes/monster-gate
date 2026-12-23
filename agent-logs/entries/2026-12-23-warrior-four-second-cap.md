# 2026-12-23 — The four-second damage cap, measured for a maxed Warrior

- Request: "Measure the four second damage cap for a maxed Warrior". Measured only; no game code changed.
- How: `agent-logs/hunter-motion/burst.mjs` steps the real game at 60 frames a second of its own time. A level 99 Warrior with every talent, the best melee gear, Godslayer and five Celerity holds the attack and presses a ready skill every 0.25 s for 12 s, three times for each fight and weapon. `burst-replay.mjs` plays the hits through `server/combat-loot.js`.
- The cap: 9,000 on one monster in four seconds (six times the 1,500 a hit may land). It is reached in every fight measured, with and without Avatar of Rage.
- Worst four seconds against the armor of the toughest boss (level 440, 45%), dealt / with each hit held to 1,500: Kharzul's maul 24,939 / 16,275, with Avatar 34,663 / 20,056; Magma hammer 15,512 / 13,028, with Avatar 24,805 / 17,196; Grim Dual 16,890 / 16,399, with Avatar 18,828 / 18,824. A weakened foe with a Ranger's mark: up to 46,879 / 26,785.
- For scale: the toughest boss (Grimthresh) has 9,000 health, so the cap is a whole boss in four seconds. With no limits at all these fights would take 2.1 to 6.4 s.
- Found: the "one hit per swing" rule costs more hits than the cap. A melee skill carries the number of the last swing, and `applyClientHit` refuses a second melee hit with the same number on the same monster for 600 ms ("Attack already resolved."). Of 1,979 hits at that armor it refused 474 (319 of 581 skill hits, 155 of 676 swings); the cap refused 193. A skill pressed while a swing winds up takes that swing's place.
- Confirmed live on a local World 1: Cleave 250 ms after a swing was refused 8 times of 8; 900 ms after, 0 of 8. It does not depend on level, so it should reach every melee class; only the Warrior was measured.
- Not checked: the live world, other classes, a real hunter's timing.
