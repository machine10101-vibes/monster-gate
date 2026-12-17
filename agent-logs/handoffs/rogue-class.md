# Rogue class — task list and shared contract

Owner request (2026-12-17): a fifth class, the Rogue. Close-quarters, high damage, leather armor, short stealth,
double damage from behind, three specs (damage, speed, stealth), one-handed daggers, swords and maces, and daggers
for every metal and every monster line.

## Shared contract (ids every work package uses)

- Class id `rogue`, name "Rogue", resource `stamina`, colour `#a98bff`. Defined in `src/data/skills.js`.
- Paths: `assassin` (damage), `swiftblade` (speed), `shadow` (stealth).
- Class passive: Backstab (melee ×2 from behind).
- Trainer skills, in level order: `stealth` 1, `sinisterstrike` 2, `gouge` 3, `ambush` 5, `evasion` 6,
  `kidneyshot` 8, `shadowstep` 10, `fanofknives` 12, `cripplingpoison` 14, `sprint` 16, `eviscerate` 19,
  `smokebomb` 22, `bladeflurry` 25, `vanish` 28.
- Capstones: `deathmark` (assassin), `thousandcuts` (swiftblade), `shadowdance` (shadow).
- Trainer NPC ids: `otr_rogue` (Oakhollow), `gtr_rogue` (Gilantre), `ftr_rogue` (Falenstine).
- Daggers: catalog weapon type `wtype: 'dagger'`, one-handed (`style: 'swordshield'`, so a shield or an empty off
  hand both work). Metal ids `<metal>dagger`; monster ids `<line prefix>dagger`; starter `footpaddagger`.
- Starter leather: `footpadjerkin`, `footpadbracers`, `footpadleggings`, `footpadboots` (set `footpad`).
- Weapon masteries: `daggers` (wtype dagger), `blades` (wtype onesword), `maces` (wtype hammer).

## Everything that has to change

1. **Class data** — `src/data/skills.js`: class, 14 trainer skills, three 9-talent paths, attributes, masteries.
2. **Skill effects** — `src/systems/skillcast.js`: a handler per active skill and capstone, passives in `skillMods`,
   cooldown cuts, stamina costs.
3. **Stealth** — `src/entities/player.js` (timers, faded figure, breaks on a blow given or taken),
   `src/entities/monsters.js` (hidden hunters are not seen), `src/net/hunterAct.js` (other screens see the same
   faded figure), `server/world.js` (monsters World 1 steers itself ignore hidden hunters).
4. **Backstab** — `src/main.js` `strikeMonster` and the swing in `player.js`; `server/damageCheck.js` bounds.
5. **Daggers** — `src/data/metals.js`, `src/data/catalog.js`, new `src/entities/daggers.js`,
   `src/entities/weaponModels.js`, `src/entities/weaponCombat.js`, forge / market / tooltips that list weapon types.
6. **Starter kit and body** — `src/data/catalog.js` (starter armor and weapon), `src/entities/armorStarter.js`,
   `src/entities/hunterReal.js` (class body), character select preview.
7. **Leather armor** — leather sets read "Ranger, Rogue".
8. **Trainers** — Oakhollow (`src/world/trainerCamps.js`, `src/entities/ambient.js`), Gilantre
   (`src/world/gilantre.js`), Falenstine (`src/data/falenstineFolk.js`).
9. **Class quests** — `src/data/oakTrainerQuests.js`, `src/data/classQuests.js`, `src/data/classLate/*`.
10. **Skill art** — icons (`src/ui/skillIcons.js`), cast poses (`src/entities/skillPoses.js`), effects
    (`src/systems/skillfx.js`).
11. **Class lists** — `server/protocol.js`, `src/net/worldView.js`, `src/entities/remote.js`,
    `server/persistence/adapters/supabase.js`, the `create_character` database function (new migration),
    `src/admin/balanceAudit.js`, ledger labels.
12. **Words on screen** — class picker, skill tree intro, Oakhollow guide line, landing page and site copy,
    `index.html`, docs.
13. **Tests** — class lists, skill trees, casts, daggers, quests, starter kit, server.
14. **Verify** — unit tests, server tests, persistence tests, build, smoke, two clients on a local World 1.
