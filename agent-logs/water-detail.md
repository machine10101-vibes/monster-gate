# Water rendering review · 2026-12-23 UTC

Based on 6d8425b6. Visual change only. Review branch, no production deployment.

- 10:08 · First pass. The thin waterline and melee follow-through source checks failed. The foam check pinned reversed smoothstep arguments, and the scratch snapshot had an older animation assertion. Used current main tests and checked the same falloff with ascending edges.
- 10:11 · Full npm test in the partial local snapshot reported landing class kit, paladin class count, bow rig and surf lace failures. The first three mixed older tests or dependencies with newer sources. Rechecked with matching files from main. The surf check used the old line and roll expressions. Updated it to require a narrow contact line and broken wash and roll. Full suite not certified.
- 10:12 · Verification copy initially lacked supabase/functions/_shared/support.js and newer world modules including windwardModels.js. Restored missing dependencies from the workspace and pinned main and rebuilt successfully.
- 10:13 · 146 tests passed in ten focused suites including all four cases above. Server smoke passed with two clients and health check. All 14 old and 14 revised fragment programs compiled with a GLES staging harness. Matched cameras for coast, dusk, river, cascade and voyage. Reduced highlight width after checking glare. No live mobile GPU or interactive gameplay check.

For future water changes, compare identical camera, sun, clock and shore attributes at two sun elevations. Keep source assertions aligned with both the contact line and broken outer foam.
