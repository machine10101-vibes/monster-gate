# 2026-12-23 — Released: eight skills grow with talent points (#856)

- PR #856, squash `00664e19`; GitHub checks passed. Main had gained Summon Elemental (#855) meanwhile, so the two were merged and tested together first: `npm test` 1288 + 1459 = 2747 pass, 0 fail; `npm run test:persistence` 62 pass; build and server smoke ok.
- Site: Pages run 51368116847 and World 1 production verification 51368116699 succeeded; monstergate.online serves `651b660`, which holds this change, and its game files carry the power of all eight skills.
- World 1: deploy `dep-dclulcrl550s73c29feg` live 15:39 UTC, healthz build `651b66054fad`, nobody on at the time. A second deploy of the same commit, `dep-dclulnje8u6c7390qaig`, had been asked for alongside it and followed.
- No database or edge function change. Not checked: phones, two real players on the live world.
