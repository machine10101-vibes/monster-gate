# Budge Nest art handoff
- Task and branch: Budge Nest visuals on codex/budge-nest-art, iteration 2.
- Design: distinguish the elder from all 13 guards from above and at ground level. Keep combat and routing unchanged.
- Implementation: “Detail the Budge Nest and distinguish its giant and green dragons” updates the two dragon finishes and nest scenery. Green models are shared wherever the species appears.
- Verification: node --test tests/budge-nest-art.test.js and node server/scripts/smoke.mjs passed. Browser comparisons and visual retry recorded in the progress and failure logs. Check branch CI for npm test and npm run build before merging.
- Risk: visual only, extra egg geometry. Physical phone performance unmeasured.
- Decision: awaiting human merge and publish approval. No deployment.
