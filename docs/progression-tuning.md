# Progression and mining-site tuning

## Shared skill curve

Every skill uses the shared XP threshold table in `src/data/gathering.js` (the classic curve, +15%): each level needs about 10% more XP than the one before, and 99 needs about 15 million XP.

## One pace for every skill (2026-12 rebalance)

The XP a player earns per hour should grow with level more slowly than the XP a level needs, so every level takes a little longer than the last, and every skill should take about as long as every other.

The reference pace: an efficient player's XP per hour grows by `PACE_GROWTH` (3.5%) a level, scaled so that 99 takes `TARGET_HOURS_99` (200) hours. On that pace a skill reaches 10 in about 20 minutes, 30 in 2 hours, 50 in 8, 70 in 30, 90 in 112 and 99 in 200.

`node tools/progression-audit.mjs` works out, from the game's own data (XP awards, swing and cast times, success chances, node respawns, unlock levels), how many hours each skill takes against that target. `--calibrate` prints the XP each resource would need to sit on the pace. `tests/skill-progression.test.js` keeps every skill within 10% of the target at 99, within the target's band at each milestone, and with every ten levels slower than the ten before.

How each skill gets there:

- **Gathering** (Mining, Woodcutting, Fishing): each rock, tree and fish pays the pace at its unlock level, so moving up to the next resource keeps the XP/hour climbing. Fishing counts the wait for a taken spot to come back; Mining counts a four-rock seam sharing out its respawns.
- **Crafting** (Cooking, Firemaking, Smithing, Fletching): costed for a player who gathers their own materials, so a fish caught and cooked trains Cooking about as fast as it trains Fishing. Bars pay for every ore and coal they take, which is why the coal-heavy high bars and their arrows pay much more than before. Crafting with bought materials is several times faster; the audit prints by how much.
- **Enchanting**: its formulas are scaled by `ENCHANT_XP_SCALE` in `src/data/enchanting.js`.
- **Weaving**: costed as the whole chain. Each bolt of cloth is two fleeces shorn, two skeins spun and one bolt woven, and each step pays (`spinXp` and `weaveXp` in `src/data/weaving.js` follow the fleece's XP). The six sheep are the ladder. Furs and tailoring are extra: their pelts come from hunting, and one bolt of fur pays a little under the pace for the time its two pelts take.
- **Leatherworking**: costed as hunting the two hides a piece of leather takes and tanning them (`HIDE_KILLS` in the audit says which beast and how long a kill). The seven hides are the ladder. Crafting armor from the leather is extra.
- **Agility, Stamina, Spirit**: there is no resource ladder, so the awards in `src/data/skillXp.js` grow with the player's own level in the skill (`paceScale`). Spirit is costed at a bone every 10 seconds (weak monsters killed for bones), so farming weak monsters is never ahead of the pace.
- **Combat** (Attack, Strength, Defense): kill XP is 7.2 per monster level (was 18; `killXp` in `src/data/skillXp.js`), costed at a 30-second kill of an on-level monster and trained one stat at a time. Combat XP still grows in a straight line with monster level, so its early levels run a little ahead of the pace and the target is met at 99. Real kill times from beta play are the thing to check this against.

Existing saved XP is kept; levels are recalculated against the same shared thresholds, so nobody loses a level.

## Ore seams

Mineable nodes are placed in irregular groups rather than evenly spaced rings. Greyrock uses a copper seam cluster plus a separate iron node; Deepwell groups each ore type into close pairs; Cinderfall and Glimmerfrost each use compact three-node seams. This keeps nodes close enough to read as natural deposits while retaining room to approach and mine them.
