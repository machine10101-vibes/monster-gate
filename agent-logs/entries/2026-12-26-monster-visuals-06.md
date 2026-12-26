# Monster visuals, the sixth ten (51 to 60 of the owner's checklist)

Started 2026-12-26. Branch `claude/monster-visuals-06-179828486111617`, on top of the fifth ten (`2026-12-26-monster-visuals-05.md`). The
same treatment for each: a new carved body, its own way of moving, a pose for each blow, for being hurt and for dying, and before and
after pictures sent to the owner. They go live once all ten are done.

## 51. The Holy Juggernaut (`src/entities/juggernautForm.js`, `juggernaut.js`)

- Body: 128704 triangles; there is one of him. A walking castle in courses of white marble: a crenellated gorget, a rose window in an azure
  arch on his breast, a bastion with lancet windows on either shoulder and a blue-roofed spire behind each, forearms like towers and shins like
  fluted columns; a helm with a cross of light for a visor and gold walls for a crown; a rose window with twenty rays behind it, turning slowly;
  suns on the plates over his thighs; the banner of Dawnspire and two smaller ones down his back. Dawnbreaker is a chapel on a haft.
- Movement: he stands with the maul on its foot at his right side, clear of his face, and takes it in both hands to fight. Each of World 1's six
  attacks and Heaven's Hammer has its own poses: Judgment from over his crown to the floor, Dawnsweep level right round him, the Crusade
  behind his forearm with the maul trailing, Smite held to the light and levelled at the mark, Consecrate with the foot of the maul driven into
  the floor, Dawnfall down on one knee behind it. Left alone he looks down either side of the hall, bows with his fist on the window in his breast,
  lifts his face to the light, or weighs the maul in both hands. Banners swing; his skirts heap up when he goes down.
- His windows brighten as a blow gathers. Damage, timing, size and the marked ground are as they were.
- Death: down on one knee beside the planted maul, fist on his breast, he bows; the spires fall, then the sun from behind his head, then the maul;
  and the light goes up out of him.
- The old builder is gone from `throneLordModels.js`, which is now the Shadow King's alone; he is the same to the last corner (compared by hash).
  A staff planted beside one who kneels is now set down exactly, whatever his size (`throneguard.js`). The codex speaks of him as he is now.
- Tests: `holy-juggernaut-model` (6, new); he is in `monster-steps` and `monster-same-view`, and in `boss-specials` by his own poses.

## 52. The Demon Knight Throneguard (`src/entities/hellguardForm.js`, `hellguard.js`; `hellForm.js` is Hellspire's shared kit)

- Body: 102580 triangles (65916 before); there are eleven in the halls, no more than four or five in one. A bull in black iron: a bull's helm with
  ringed horns, a ring in the nose, fire in the eyes and a mane; a furnace behind iron ribs in his breastplate; two tusks on either
  shoulder; saw-edged vambraces; hooves shod in iron; a torn tabard, and a horned skull burnt into a blood-red cape. A bull's skull is bolted
  to his shield, and his cleaver is sawn along the back, its edge glowing. As tall as he was.
- Movement: he stands square with the edge of the cleaver before him, paws the ground, tosses his horns and looks along the hall; he runs low behind
  shield and horns. Three blows where he had one: a hew right across from far behind him, a rip upward from the floor, and a toss of
  the horns with the shield thrown wide. His charge and his hellfire have poses of their own. The fire in him draws like a bellows and roars as a
  blow gathers. Damage, timing and size are as they were.
- Death: the fire roars up and goes out as he drops to both knees and his horns sink; shield and cleaver fall, he goes over on his face, and the helm
  breaks off and rolls. What rises from him is fire, not Dawnspire's light (`knightAI.js`).
- The old builder is gone from `throneGuards.js`; the Hellcaster, Malgrath and the Shadow King are the same to the last corner (compared by hash).
  The codex speaks of him as he is now.
- Tests: `hell-guards-model` (4, new); he is in `weapon-grips`, `monster-steps` and `monster-same-view`. `limb-joints` takes the Hellcaster for its example
  of the old rig in his place.

## Failures and retries

- 2026-12-26 11:45, 51, iteration 1, first pictures. Exact error: "TypeError: rig.hold is not a function". Root cause: the new body under the old
  lord's animation, which holds a weapon another way. Retry: his own animation wired in first. Outcome: pictures taken.
- 2026-12-26 11:46, 51, iteration 1, pictures. Black holes round the panes of the breast window. Root cause: the glass was cut deeper than the paint
  under it reaches. Retry: cut half as deep. Outcome: reads as glass.
- 2026-12-26 11:49, 51, iteration 1, the fitted poses. The head of the maul turned over between the gathering and the landing of four blows. Root
  cause: the fitting tool took either side of the head for its face. Retry: fitted with the side that is up. Outcome: the face lands.
- 2026-12-26 11:51, 51, iteration 2, habits. The first sheet showed another monster. Root cause: the script does not take a relative path for its
  picture, and an old one was read. Retry: the whole path. Outcome: his own; and they showed the maul hiding his face, so it is now held further out.
- 2026-12-26 11:52, 51, iteration 2, his tests. Exact errors: "m1 at 2.7 s: its foot is at -0.17667208089166708"; "down on one knee". Root causes: his arm
  drifts as he breathes and the maul could not slide in his fist; my limit was more than his short legs can give. Retry: it slides 0.16 m; the limit
  0.5 m. Outcome: the foot stays on the floor.
- 2026-12-26 11:57, 51, iteration 3, films of his death. The maul stood before his face, and the sun fell through his back. Root cause: both hands on a maul
  before him, and too little push. Retry: he kneels beside it, fist on his breast; the sun is thrown clear. Outcome: right in the films.
- 2026-12-26 11:58, 51, iteration 3, his tests. Exact errors: "the head of it is 1.6435236243476594 m to his right"; "halo lies on the floor:
  0.909311700297097 1.3854267072205495". Root causes: the test looked while he was lifting the maul to weigh it; the sun, falling from 5 m on its
  rim, needs 1.1 s. Retry: looked at only while it stands; the pieces let go sooner. Outcome: 6/6.
- 2026-12-26 11:59, 51, iteration 4, `monster-steps`. Exact errors: "it runs: a planted foot slides at 0.78 m/s"; "windup: -0.528 m". Root causes: a full
  stride is more than legs under such a bulk reach; his skirts hang nearly to the floor and went into it in a crouch. Retry: a stride of 0.92; the
  skirts gather to the height of his hips. Outcome: pass.
- 2026-12-26 12:04, 51, iteration 5, `monster-steps`. Exact error: "it lies 6.40 m high". Root cause: the maul stayed standing beside him. Retry: his fist
  opens at the end and it goes over. Outcome: pass.

- 2026-12-26 15:37, 52, iteration 1, first pictures. The fire in his breast could not be seen, the red rims were coral and everywhere, his face was
  sunk between his shoulders. Root cause: gaps between the ribs under a voxel wide; reds come out lighter than painted; the neck too low. Retry: three
  thinner ribs over a deeper hole, darker red and bright iron on most rims, the neck up and forward. Outcome: all three read.
- 2026-12-26 15:38, 52, iteration 1, the fitted poses. Two gathering poses were written into the blows that follow them. Root cause: the fitting tool needs
  the name of a pose that is shared. Retry: named, and fitted again. Outcome: every pose within 6 cm of its mark.
- 2026-12-26 15:39, 52, iteration 1, films. He turned his back in the hew. Root cause: his waist and hips both turned too far. Retry: a quarter less of
  each. Outcome: he hews across with his face to the front.
- 2026-12-26 15:40, 52, iteration 2, his tests. Exact errors: "he is on his knees: 1.399793511391274 to 1.7297500000000001"; "it lies at -0.216 m";
  "his horns go down, forward and up". Root causes: the height of his hips was added twice, so he knelt in the air; his hands went into the floor
  as he fell; my limit on the horns was 7 cm too low. Retry: added once; his arms lie along the floor; the limit 2.8 m. Outcome: the first still failed.
- 2026-12-26 15:41, 52, iteration 3, his tests. Exact error: "he is on his knees: 1.399793511391274 to 1.141100158588888". Root cause: the test
  measured his hips, which drop little on legs so short; his knees were on the floor. Retry: the test measures knees and feet. Outcome: pass.
- 2026-12-26 15:42, 52, iteration 4, `weapon-grips`. Exact error: "demonthroneguard as built: up -0.54, forward 0.81". Root cause: he stood with the
  point of the cleaver low and ran with it behind him, and a blade is carried up and forward here. Retry: both holds changed to the rule.
  Outcome: 58/58 in that group.

## Checks

- 52, 2026-12-26 15:44: four groups 58/58, 59/59, 55/55, 6/6; `npm run build` passes. The full suite and the smoke check are due with the ten.

## Release

Not released yet.
