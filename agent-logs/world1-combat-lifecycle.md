# Sequential Implementer / Tester handoff

- Task: World 1 attack cadence, offline damage roll parity, lethal monster hit lifecycle.
- Branch: fix/world1-combat-lifecycle (base a378834d, prior PR367).
- Iteration: 3/6.
- Acceptance: buffered weapon combos and cleaves accepted; duplicate/rate abuse rejected; server rolls offline melee variance/critical formula using server-owned weapon and strength; lethal frames invoke existing faint/town return once; build, full tests, server smoke and browser gameplay verified.
- Implementer: shared melee roll and contact timing; per-swing target dedupe; call guarded Player.die from monster_hit. No auth/storage/schema changes.
- Scope limitation: existing server has strength and equipment, not temporary client skill buffs. This fix does not invent or trust client damage/buff values.
- Tester: PASS — full 630, focused 69, persistence 41, build, server smoke and real browser gameplay. See combat-verification/results.md.
- Human decision: user explicitly authorized merge/publish/go live after verification.
- Deployment: pending, existing main auto deploy only.
