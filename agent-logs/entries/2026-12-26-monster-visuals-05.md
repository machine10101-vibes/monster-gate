# Monster visuals, the fifth ten (41 to 50 of the owner's checklist)

Started 2026-12-26. Branch `claude/monster-visuals-05-179826766113453`, on top of the fourth ten (`2026-12-26-monster-visuals-04.md`). The
same treatment for each: a new carved body, its own way of moving, a pose for each blow, for being hurt and for dying, and before and
after pictures sent to the owner. They go live once all ten are done.

## 41. Drowned Deckhand (`src/entities/drownedPirateForm.js`, `drownedPirate.js`)

- Body: 52798 triangles. A common sailor's bones: a striped jersey torn open over the ribs, sailcloth slops, one shoe and one bare foot, a
  knitted cap with a starfish on it, kelp for hair and beard, coral on one shoulder, barnacles on the other, a torn net with its corks round
  his hips and a green lantern that still burns at his belt.
- Weapon: the ship's small anchor in both hands, with five links of its chain, in place of the cutlass every pirate had. World 1's two
  blows, their damage and their timing are as they were.
- Movement: brings it over his head and down so that a fluke bites the ground, or right round him at the height of the ribs; the chain comes
  after. Left alone he brings up seawater, looks into his empty hand, or his head lolls over. Hair, cap end, net and lantern swing; he drips.
- Death: the anchor drops first, he comes apart after it, and the lantern is the last light to go out.
- Shared: what grows on the drowned is now `seaGrowth.js` and how bones come apart is `boneMan.js`, both moved out of the Cursed Pirate, who
  is the same to the last corner and falls the same (compared by hash). `boneFall.js` lets hair give way under a skull that lies down.
- His old body and palette are gone from `pirateKingModel.js` and `pirateKing.js`. The codex and the cove's quest speak of him as he is now.
- Tests: 2 more in `blacktide-crew-model` (both hands on the shank through both blows and where the anchor goes; how he comes apart); he is in
  the others there and in `monster-steps`, `monster-same-view` and `weapon-grips`.

## Checks

- 41: `blacktide-crew-model` 7/7; `weapon-grips`, `limb-joints`, `monster-steps`, `monster-same-view` all pass; `pirate-cove`, `instance-levels`,
  `admin-content`, `landing-showcase`, `quest-integrity` 78/78; build and World 1 smoke ok. Photographed in the cove, on the sand before
  the wreck, no console errors.

## Failures and retries

- 2026-12-26 06:35, 41, iteration 1, comparing the Cursed Pirate's death before and after the move. The hashes differed. Root cause: the
  script ran on the real clock and real dice. Retry: both held fixed. Outcome: the same hash.
- 2026-12-26 06:40, 41, iteration 1, first pictures: cap, slops and kelp too bright, round eyes that looked friendly, a rope and a net that hid
  him, a bobble like a party hat's. Retry: darker, eyes set back in the sockets, one turn of rope, a looser net, a frayed end. Then the anchor
  hid his chest and face: he holds it off his right shoulder. Outcome: reads right from every side.
- 2026-12-26 06:55, 41, iteration 1, his tests. Exact errors: "drownedpirate stands 1.9491292190554252 m tall"; "hand: 0.11320794383306457 to
  0.42498576995900905"; "head: 0.14763100462557527 to 0.8329778119317518". Root causes: my guess at his height; the test's world lies
  below the sea, so he stood 0.1 m above it; his skull lay propped on his own hair. Retry: the range set to him; heights measured from the
  ground he lies on; hair no longer holds a skull up. Outcome: pass.
- 2026-12-26 07:14, 41, iteration 2, `monster-steps` after that. Exact error: "it lies at -0.230 m". Root cause: with the skull down on the
  ground his hair went through it. Retry: what hangs loose is bent up from its joint until it lies along the ground (`layAlong`). Outcome:
  pass; the hair spreads round the skull.

## Release

Not released yet.
