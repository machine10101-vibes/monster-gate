# Mount detail review

- Branch codex/mount-detail, iteration 2.
- Design goal and acceptance criteria. Refine all six horses and their tack, preserving each palette, emblem, seat and animation rig. Keep riding gear light and warhorse armor layered. Leave gameplay alone.
- Implementation bcd7c9d (local). Updated horseModels.js only, including mane, tail, eyes, harness, barding and leg fittings.
- Initial visual review found a thin tail and partly hidden flank badge. Added lower locks and repositioned the badge.
- Tester to verify the production build, smoke, mount tests, motion and geometry cost.
- Cosmetic risk. Check rider placement and the added triangle count.
- Awaiting human review. No deployment.

### Verification
Independent tester passed bcd7c9d (local). Production build via npm run build -- --outDir ../qa-build succeeded with dynamic-import warnings. node --test tests/*mount*.test.js passed 31/31. node server/scripts/smoke.mjs passed local two-client movement/chat sync and health.
Compared against ../base via node ../qa-mount.mjs. All six mounts preserve scale, seat (0, 1.525, 0), stirrups, rest pose and mesh counts. Token chest/croup positions, vertex colors, geometry and index data match. Checked finite transforms and exact original motion of rig, reins and medallions for 90 frames each at idle, walk, trot, canter and gallop (0/2/4/8/13 m/s), 2,700 samples total.
Model triangles before → after. Horse 127316 → 134000 (+5.25%), Alpha 158822 → 164788 (+3.76%), Dash 182010 → 188474 (+3.55%), Solana 178654 → 185438 (+3.80%), Klever 181488 → 187736 (+3.44%), Cronos 179050 → 185590 (+3.65%). No mobile performance benchmark.
