# 2026-12-25: Colosseum from level 20, in tiers of ten levels

- Request: "We need to make it so players need to be level 20 to join pvp also we need to make tiers for every 10 levels so 20-30 then 30-40 all the way up".

## What it does

- `src/data/pvpTiers.js` holds the one rule both sides read: level 20 opens the Colosseum, then eight tiers: 20–29, 30–39, 40–49, 50–59, 60–69, 70–79, 80–89 and 90–99 (99 is the highest hunter level).
- World 1 enforces it (`server/pvp.js`, `server/pvpCalls.js`). Below 20 there is no sign-up, no practice and no duel, sent or received. The refusal says which level it has for the hunter.
- Sign-up lists match only within a tier, for 1v1, 2v2 and 3v3. The "waiting" count, the count on the list and the calls to arms are the hunter's own tier's.
- A tier is fixed when a hunter signs up. A level gained on the list does not move them off it.
- The board shows the eight tiers with the hunter's own lit, and why a hunter below 20 cannot press a button. The PvP tab, the Practice page, the hunter menu, the inspect window and the landing page follow.
- No migration. No edge function changed. No save, rating or record touched.

## Choices made

- "20-30 then 30-40" shares its edges. Level 30 is in 30–39, so nobody is in two tiers.
- Practice and friendly duels need level 20 but have no tiers: champions take the hunter's own level, and a duel is by consent and for no points.
- A party must be in one tier to sign up. Placing it by its highest member would put a level 22 among level 40s.
- Combat Points, ranks and the standings stay one ladder across tiers.

## Checks

- Colosseum, client and landing tests, new `server/tests/pvp-tiers.test.js` included: 209 passed, none failed.
- `npm test` in four parts: 3,578 passed, none failed.
- `npm run build`, `npm run test:persistence` and `node server/scripts/smoke.mjs` passed.
- Local World 1 with a real browser and two stand-in hunters (`agent-logs/pvp-coliseums/match.mjs`, which now gives everybody real levels). At level 19 the sign-up and practice buttons were shut and World 1 refused a sign-up sent past them. At 24 the hunter was matched with a level 29 and not with a level 34 who had been waiting longer. The match started and ended, and the hunter was back in the village. No page errors.
- The board looked at on a desktop size and a phone size, and the PvP tab on a desktop size.
- Not looked at in a browser: a party's sign-up, 2v2 and 3v3. Server tests cover them.

## Failures and retries

- 2026-12-25 07:12 UTC, World 1 deploy, iteration 1. Deploy `dep-dcn1enjtqb8s73bk0ik0` stood at "Cloning from https://github.com/machine10101-vibes/monster-gate" with no further line and no error for over 20 minutes; the one before took under two in all. Root cause: Render's download of the repository from GitHub hung, and was only dropped at 08:14 ("fetch-pack: unexpected disconnect while reading sideband packet", "fatal: early EOF"). Why the connection hung is not known. Retried because nothing had failed in the code: the same commit deployed again at 07:32 (`dep-dcn1o97t1lnc73ab7v0g`), which was queued behind it. Outcome: Render tried the clone again by itself at 08:14, and the first deploy was live a minute and a half later. The queued one then put the same commit out once more. The earlier World 1 ran throughout, with nobody online.

## Reflection

- Test hunters in most server tests have no levels. `levelOf` can be given to the runtime (`pvpLevelOf` to a test world), so older tests keep their exact damage numbers, and `server/tests/pvp-tiers.test.js` runs with the real levels.

## Release status

- Approved by the owner ("Merge and publish and deploy"). #910 squash merged to main as `791f9b25` on 2026-12-25 after `test-and-build` and `verify` passed.
- Published: the Pages run (51740123965) and World 1 production verification (51740124022) passed. `monstergate.online/version.json` answers `791f9b2`, and the live game files carry the tiers.
- World 1 redeployed on Render at that commit: live 08:15 UTC (`dep-dcn1enjtqb8s73bk0ik0`), then again by the queued retry (`dep-dcn1o97t1lnc73ab7v0g`). `/healthz` answers build `791f9b25ab12`; the startup log shows no errors. The site was out about an hour and a half before World 1; in between World 1 did not hold the level rule.
- No migration and no edge function changed.
- Not checked on the live game: a sign-up, as that needs a signed-in hunter.
