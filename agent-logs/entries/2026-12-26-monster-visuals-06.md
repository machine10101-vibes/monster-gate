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

## Release

Not released yet.
