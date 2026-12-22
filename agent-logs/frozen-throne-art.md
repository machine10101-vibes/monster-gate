# Frozen Throne art handoff

- Branch codex/frozen-throne-art, iteration 3. Compare matched poses, preserve game data and use the existing orc detail as reference.
- Reworked shared visual builders and the instance scenery. No changes to combat, inventory records or den navigation.
- Ran node --test tests/frozen-throne-art.test.js and node server/scripts/smoke.mjs. Both passed. Compared WebGL renders including the orc, rake windup and howl. Setup and optimization retries are recorded in failures.md.
- Mobile rendering cost remains to be measured. Awaiting review and approval before deployment.
