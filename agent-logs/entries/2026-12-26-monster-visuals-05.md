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

## 42. First Mate Ironjaw (`src/entities/firstMateForm.js`, `firstMate.js`)

- Body: 49764 triangles, a quarter bigger round than other men. A sea-blue greatcoat with silver lace, open on lapped bands of boiled hide; a
  white sash; a jaw of gun iron on hinges, with filed teeth, breathing slots and a dull heat behind them, strapped to a face burnt down one
  side and blind in that eye; a bicorne worn athwart; three plates of spiked iron on his sword shoulder; studs over the knuckles of his other
  hand; the ship's keys and his pipe on a chain; iron-capped boots; a black cutlass sawn down the back.
- Movement: rolls from foot to foot with his keys clanking. He brings the cutlass down in both hands, sweeps it flat, or charges behind the
  spikes. Left alone he points with the cutlass, there and there, works the hinge of his jaw, or thumps his breastplate.
- World 1: the charge is the third of his strokes there too (`serverAnim.js`), as it already was in a hunt of one's own. Only what is seen:
  damage, timing and the marked ground are as they were.
- Shared: `seaGear.js` takes `stout`, for a man bigger round; the Pirate, Cursed Pirate, Corsair and Gunner are the same to the last corner
  (compared by hash).
- His old body and palette are gone from `pirateKingModel.js` and `pirateKing.js`. The codex speaks of him as he is now.
- Tests: 1 more in `blacktide-crew-model` (both hands to the cleave, the sweep level, the iron shoulder first in the charge); he is in the
  others there and in `monster-steps`, `monster-same-view` and `weapon-grips`.

## 43. Captain Blacktide, the Pirate King (`src/entities/pirateKingForm.js`, `pirateKing.js`)

- Body: 73504 triangles, a fifth bigger round than other men. A crimson greatcoat faced in black with gold; a gold crown of seven points beaten
  round his tricorne; a red plume; a black beard in two braids ringed with gold; slow matches smouldering in his hair; coral over one
  epaulette; three grenadoes on a strap; a teal sash; his compass; a tattered cape with his crowned skull on it; a cutlass with a kraken for a
  guard and the tide running in the steel; a fluted brass blunderbuss.
- Movement: walks with the blunderbuss laid back on his shoulder; when he has seen you it comes down to his hip. Cape, braids, plume, sash and
  compass swing. Each of his six attacks and the Ghost Broadside has its own poses: cleave, a whirl on one heel, the blunderbuss at arm's
  length with its kick, the lunge behind the point, a shot at the sky for the ring of powder, and the cutlass driven into the deck for the tide.
  Left alone he looks along his blade, laughs at nothing, or sights down the blunderbuss at the horizon.
- Below half health the tide lights his eyes and the blade. The flash of his shot now leaves the mouth of the gun.
- Death: gun and cutlass drop, he goes to his knees and over, and the hat with the crown on it rolls away.
- Shared: `man.js` takes `track`, a whole pose for a boss's own signature attack; `fighterMoves.js` lets a weapon be driven into the ground
  (`sunk`). His damage, timing and the marked ground are as they were.
- The old builder `pirateKingModel.js` and his palette are gone. The codex speaks of him as he is now.
- Tests: 2 more in `blacktide-crew-model` (each attack goes where the deck is marked; how he falls) and 1 in `weapon-grips` (the mouth of the
  gun never hangs); he is in the others there and in `monster-steps` and `monster-same-view`.

## 44. Sunless Blade (`src/entities/sunlessBladeForm.js`, `sunlessBlade.js`)

- Body: 44982 triangles, on the elf the forest's dark elves are carved over, a little smaller. A coat of midnight silk in four tails over a
  cuirass of laced black lacquer; four crescents of plate on the sword shoulder, half a cape with the Court's black sun on it from the other; a
  silver crescent on the brow; white hair bound in silver to the hips; a long pale sabre with a groove of light, and its scabbard.
- Movement: upright, the free hand at the mouth of the scabbard. Draws across from there, thrusts at the end of one long step with the free arm
  flung out behind, or cuts straight down with both hands. Left alone the Blade looks down the edge, looks away bored, or thumbs the scabbard.
  Cape, hair, coat and scabbard swing. The light in eyes, steel and hems gathers with each blow.
- Death: the sabre drops, the Blade goes over it face down, the hair falls to the low side, the light goes out.
- Shared: `courtForm.js`, what the elves of the Sunless Court have in common (colours, the black sun, laced lacquer, sabres), for the next three;
  `elfForm.js` carves an elf at another size and in other colours; `elfRig.js` has the fading light that `darkFolk.js` had.
- Damage, timing and World 1's three strokes are as they were. The old builder of the Blades is gone from `darkElfModel.js`. The codex speaks of
  them as they are now.
- Tests: 1 more in `dark-elves-model` (where each stroke goes; the free hand at the scabbard and on the hilt); the Blade is in the others there
  and in `monster-steps`, `monster-same-view` and `weapon-grips`.

## 45. Sunless Hexer (`src/entities/sunlessHexerForm.js`, `sunlessHexer.js`)

- Body: 66974 triangles. Plum robes to the ground, open over a panel with the moon's changes worked down it in light; a deep hood that stands
  out like a beak, a veil under the eyes; raven feathers in four rows on the shoulders; sleeves to the knee; silver talons; two poppets stuck
  with pins at the belt. A silver ring of rays, the Court's black sun, stands behind the hood, and a knot of shadow with three loose ends
  floats over the left hand: both are pieces of their own.
- Movement: stooped over the knot, small steps, the robe dragging. To throw, the knot is drawn out between both palms until it is twice the
  size, the dark running in to it, and pushed away with the weight of the body; the black sun turns faster and flares. What is thrown starts
  where the knot was, and a new one gathers. Left alone the Hexer picks at the knot with the talons, holds it up to the hood and listens, or
  opens both arms.
- Death: the knot comes undone where it hangs, the Hexer goes over on knees and face, and the black sun drops, tips over and lies on the floor.
- Shared: `buildMan` hangs the cloth once as it builds, so that in the codex and on cards a robe or coat lies over the knees and not through them,
  for all that are made on it.
- Damage, timing and World 1's mark on the floor are as they were. The old builder of the Hexers is gone from `darkElfModel.js`. The codex speaks
  of them as they are now. The name plates of the Blades and Hexers sit above their crests.
- Tests: 1 more in `dark-elves-model` (the knot over the palm, between both, and gone; the black sun behind the head and turning; the hem); the
  Hexer is in the others there and in `monster-steps` and `monster-same-view`.

## 46. Vael, the Shadowguard (`src/entities/sunlessGuardForm.js`, `sunlessGuard.js`)

- Body: 72664 triangles. Broader in the shoulder than the rest of the Court and in black plate from crown to toe, edged in dull silver: a closed
  helm with a mask, violet light in its slanting slits, silver blades laid back from the brow, a violet crest from brow to nape and a plume
  behind; three spikes on the sword shoulder and a crescent on the other; lamed plates over a skirt of midnight; a cape to the ankles with the
  black sun on it; a black sabre as long as a man, with a row of runes alight along it.
- Movement: both hands are on the grip whatever Vael does, one below the other. The sabre stands upright on watch and comes down level when a
  hunter is near. Two blows on World 1's clock: from over the helm to the floor, and right round from behind; each is one long step. Left alone,
  Vael looks slowly round the hall, lifts the sabre before the mask, or looks back toward the throne.
- Death: the sabre goes first, then the knees, and then face down with the cape settling after; the body stays 2.4 s, as an elite's, not 1.7.
- Shared: the Court's sabre can have a narrower bright edge and a broader guard; a kind may say how it lies by the side it falls to
  (`fall.pose` as a function).
- Damage, timing and size on World 1 are as they were. The old builder is gone from `darkElfModel.js`, with the palettes of the Hexer and Vael; a
  test about hair under the old helm went with it. The codex speaks of Vael as now. The name plate sits above the crest.
- Tests: 1 more in `dark-elves-model` (both blows and both hands on the grip in every state); Vael is in the others there, in `monster-steps`,
  `monster-same-view`, and among those whose habits `weapon-grips` watches.

## 47. Prince Noctyr, the Dark Prince (`src/entities/sunlessPrinceForm.js`, `sunlessPrince.js`)

- Body: 69594 triangles. Longer in the leg than any of his court, in black velvet and night-glass edged with old silver. A crown whose spines stand
  out like rays from the black sun on the brow; white hair loose to the waist; a flared collar as high as his ears; three blades of glass laid
  back from either shoulder; the sun with its rays on his breast and across his cape, which goes to his heels and is lined in violet; a sabre
  of black glass whose edge burns. His skin is paler than the court's, and one hand is bare. The black sun turns over it in a ring of fire.
- Movement: he does not hurry and does not stoop. Six attacks on World 1's clock: the rend from over his crown to the floor; the crescent, level and
  right round; the lance, for which the sun swells before his palm and is gone down the line; the shadowstep, drawn from one side and out at
  the other; the eclipse, for which the sun goes up over the hall and is pulled down; nightfall, the sabre turned over in both hands and driven
  into the floor with the sun on the pommel. The Phantom Waltz is twice round and a bow. Left alone he lifts the sun to his eyes, looks down the
  edge of the sabre, or looks away down the hall.
- Death: the sun swells and closes on nothing, the sabre falls, he goes to his knees and then forward, and the crown comes off his head.
- Shared: `bleach(skin)` in the Court's kit, for one paler than the rest. The lance's streak and the motes of the Waltz start at the sun itself.
- Damage, timing and size on World 1 are as they were. `darkElfModel.js` and its test are gone with the last of the old Court, and so are the
  palettes in `src/data/darkPrince.js`. The codex speaks of him as he is now.
- Tests: 2 more in `dark-elves-model` (the three cuts; the sun over his palm, in the lance, the eclipse and nightfall); he is in the others there, in
  `monster-steps`, `monster-same-view`, and among those whose habits `weapon-grips` watches.

## 48. Holy Knight Throneguard (`src/entities/throneguardForm.js`, `throneguard.js`)

- Body: 98 thousand triangles (33 thousand before). White plate cut like feathers, each edged with gold: two rows on either shoulder and on
  either hip, three long feathers standing up behind each shoulder, two at each elbow and heel, three at each temple. A sun on his breast, one on
  the front of his coat and a great one on his blue cape, which ends in two points. A tall crest of blue horsehair with a tail to his waist.
  The glaive is a white crescent with a sun burning in its eye, a hook behind, blue lacquer down the haft and a tassel under the blade.
- Shared: `src/entities/dawnForm.js` holds what the rest of Dawnspire's throne will wear too: the cut and paint of the feathers, the sun, the
  blue cloth, the horsehair. The Holy Knight's paints are exported for it.
- Movement: he stands at attention, heels together, the glaive in one fist; he takes it in both and goes low to fight. Three blows, on World 1's
  clock and the same on every screen: round from far behind his shoulder, the thrust with a long step behind it, and over his head and
  down. The sun in the blade blazes as each gathers. Left alone he knocks the butt on the floor, looks along the hall, or puts his fist to
  his heart and bows. In solo play he holds the sun up over his head for the light he calls down.
- Death: he grounds the glaive and stands to attention with his fist on his heart while the light goes out of him, then falls straight back like
  a tree; the glaive topples after him.
- Damage, timing and size on World 1 are as they were. His old kit and the old glaive's sculpt are gone. The codex speaks of him as he is now.
- Tests: `dawn-guards-model` (4, new): body and light, his two holds, the three blows, his death. He is in `monster-steps`, `monster-same-view` and
  both lists of `weapon-grips`.

## 49. Holy Knight Lightbearer (`src/entities/lightbearerForm.js`, `lightbearer.js`)

- Body: 87 thousand triangles. No longer a throneguard in a hood: robed, not armoured. Ivory robes over blue to the floor, their hem banded in
  gold and blue with beams rising out of it, a mantle of white feathers edged with gold, wide sleeves, a sun on the back. In the hood is a gold
  mask, its lit eyes half shut and a line of blue glass under each. A halo with rays and blue stones stands behind it. The staff ends in a crescent
  with two rings turning round a small sun, two ribbons under it. A mote of light floats over the open left hand.
- Movement: a short gliding step under the robe. To throw, the mote leaves the hand and goes into the sun, the staff goes up over the hood and the
  sun swells; then the staff is levelled and the bolt leaves from the middle of the sun, on World 1's clock. What is left is a spark, and it
  kindles again. Three habits when left alone. Rings, sun, mote, halo and ribbons are never quite still.
- Death: they kneel and let the staff go; the sun leaves its rings and climbs out of sight, and the mask looks up after it. Then they lie down. The
  halo drops and settles, the ribbons lie along the floor, the light in the mask goes out.
- Shared: a knight may go without tassets, a long robe may be given room over the knees, and a head may be aimed from the model's own `headAt`
  even when that is 0. Damage, timing and size on World 1 are as they were. The old kit is gone; the Daystar is now the Marshal's alone.
- Tests: `dawn-guards-model` (3 more): body and lights, the throw, the death. In `monster-steps`, `monster-same-view` and the staves of
  `weapon-grips`. The codex speaks of the Lightbearer as they are now.

## 50. Ser Aurelion, the Dawn Marshal (`src/entities/dawnMarshalForm.js`, `dawnMarshal.js`)

- Body: 120 thousand triangles; there is one of him in the hall. The old one was a Holy Knight turned gold, face hidden. Now an old man with a white
  beard and blue eyes under an open helm. Gilded plate edged with white enamel, a blue seal with a gold sun on the breast, ermine round the neck, a
  lion with a mane of rays on either shoulder over white feathers, gold feather tassets, a blue coat with a white panel, a blue cape sown with
  stars round a great sun. A crown of six lilies and a blue plume. The Daystar: a white haft with a gold line, a lily, and a ring of blue enamel with
  sixteen rays, the star a piece of its own hung in it.
- Movement: he stands with one fist on his hip and the staff planted upright beside him. In both hands it goes three ways: from over his head
  to the floor, up from the floor behind him, and round him; solo he also holds it up. The star turns, draws in light as a blow gathers, flares as it
  lands, and burns bigger below half health. Four habits: he knocks three times with the staff, looks down either side of the hall, lifts a hand to the
  star, and bows with his fist on his heart. Plume, cape, coat and ribbons swing.
- Death: he goes down on one knee at his staff, his crown slides off and rolls, the star gutters out, and the staff topples forward and
  lies flat. He stays on his knee.
- Shared: the Throneguard's coat can be worn wider with another panel (his own is the same to the last voxel). Damage, timing and size on
  World 1 are as they were. The old kit of Dawnspire's guards is gone from `throneGuards.js`, which now holds Hellspire's alone.
- Tests: `dawn-guards-model` (4 more): body, how he stands and holds the staff for 45 s and in a fight, the three blows, the death. In
  `monster-steps` and `monster-same-view`. The codex speaks of him as he is now.

## Checks

- 41: `blacktide-crew-model` 7/7; `weapon-grips`, `limb-joints`, `monster-steps`, `monster-same-view` all pass; `pirate-cove`, `instance-levels`,
  `admin-content`, `landing-showcase`, `quest-integrity` 78/78; build and World 1 smoke ok. Photographed in the cove, on the sand before
  the wreck, no console errors.
- 42: `blacktide-crew-model` 8/8, `weapon-grips` 5/5, his three of `monster-steps`, `limb-joints`, `monster-same-view`, `pirate-cove`,
  `instance-levels`, `admin-content`, `landing-showcase`, `quest-integrity` pass; build and World 1 smoke ok. Photographed at his post in the
  shallows at the foot of the gangway, no console errors.
- 43: `blacktide-crew-model`, `weapon-grips`, `monster-steps`, `monster-same-view`, `limb-joints` 176/176; `pirate-cove` and `boss-specials`
  pass; build and World 1 smoke ok. Photographed on the deck of the Sovereign Tide, no console errors.
- 44: `dark-elves-model`, `dark-elf-art`, `sunless-court`, `limb-joints`, `monster-same-view`, `orc-warband` 86/86, the Blade's of `monster-steps`
  and `weapon-grips` 5/5; build and World 1 smoke ok. Photographed in the Drowned Gallery, no console errors.
- 45: `dark-elves-model`, `dark-elf-art`, `sunless-court`, `limb-joints`, `monster-same-view`, `quest-integrity` 92/92; `weapon-grips` and
  `orc-warband` 13/13; `monster-steps` for the elves, the King and the Holy Knight 21/21; build and World 1 smoke ok. Photographed in the
  Moonless Cloister, no console errors.
- 46: `dark-elves-model`, `dark-elf-art`, `limb-joints`, `weapon-grips`, `monster-same-view`, `sunless-court`, `orc-warband` 95/95; Vael's of
  `monster-steps` 3/3; build and World 1 smoke ok. Photographed in the Hall of Veils, no console errors.
- 47: `dark-elves-model`, `weapon-grips`, `monster-same-view`, `sunless-court`, `limb-joints`, `orc-warband`, `boss-specials`, `quest-integrity`,
  `court-delve-drops`, `blacktide-crew-model`, `instance-levels` and the server's `court-crew` 179/179; the Prince's of `monster-steps` 3/3; build
  and World 1 smoke ok. Photographed before his throne, no console errors.
- 48: `dawn-guards-model` 4/4; `weapon-grips` 6/6; `throne-halls`, `limb-joints` and the server's `throne-crew` 33/33; `monster-same-view` 51/51;
  `holy-knight-model`, `keep-warden-model`, `orc-warband`, `quest-integrity`, `server-anim`, `throne-halls` 51/51; his of `monster-steps` 3/3; build
  and World 1 smoke ok. Photographed in the first hall of the Throne of Dawnspire, no console errors.
- 49: `dawn-guards-model` 7/7; `weapon-grips`, `holy-knight-model`, `orc-warband`, `quest-integrity`, `server-anim` 34/34; `throne-halls`,
  `limb-joints`, `keep-warden-model` and the server's `throne-crew` 37/37; `monster-same-view` 52/52; `dark-elves-model` 13/13; `monster-steps` for
  the Lightbearer 3/3 and for the other robed casters 6/6; build and World 1 smoke ok. Photographed in the first hall of the Throne of Dawnspire, no
  console errors.
- 50: `dawn-guards-model` 11/11; with `weapon-grips`, `holy-knight-model`, `orc-warband`, `quest-integrity`, `server-anim` 45 in all; `throne-crew`
  (server), `throne-halls`, `throne-gear`, `limb-joints`, `keep-warden-model` 43/43; `monster-same-view` 53/53; `monster-steps` for him and the
  other knights 15/15; build and World 1 smoke ok. Photographed in the Chapel of Oaths, no console errors. The Throneguard's and the Lightbearer's
  bodies compared with the last commit's: identical. The whole suite is run at the release.

## Failures and retries

(Times are UTC, from the record of the session; some first written here from memory were wrong and were put right on 2026-12-26.)

- 2026-12-26 06:53, 41, iteration 1, comparing the Cursed Pirate's death before and after the move. The hashes differed. Root cause: the
  script ran on the real clock and real dice. Retry: both held fixed. Outcome: the same hash.
- 2026-12-26 06:55, 41, iteration 1, first pictures: cap, slops and kelp too bright, round eyes that looked friendly, a rope and a net that hid
  him, a bobble like a party hat's. Retry: darker, eyes set back in the sockets, one turn of rope, a looser net, a frayed end. Then the anchor
  hid his chest and face: he holds it off his right shoulder. Outcome: reads right from every side.
- 2026-12-26 07:00, 41, iteration 1, his tests. Exact errors: "drownedpirate stands 1.9491292190554252 m tall"; "hand: 0.11320794383306457 to
  0.42498576995900905"; "head: 0.14763100462557527 to 0.8329778119317518". Root causes: my guess at his height; the test's world lies
  below the sea, so he stood 0.1 m above it; his skull lay propped on his own hair. Retry: the range set to him; heights measured from the
  ground he lies on; hair no longer holds a skull up. Outcome: pass.
- 2026-12-26 07:10, 41, iteration 2, `monster-steps` after that. Exact error: "it lies at -0.230 m". Root cause: with the skull down on the
  ground his hair went through it. Retry: what hangs loose is bent up from its joint until it lies along the ground (`layAlong`). Outcome:
  pass; the hair spreads round the skull.
- 2026-12-26 07:33, 42, iteration 1, his charge. The blade went through his own hip. Root cause: I asked the arm for a place it cannot reach.
  Retry: the blade carried low across his front. Then two of his habits brought his fist to his eyes; the left arm fitted to his jaw and to his
  breastplate instead. Outcome: clear of him in every film.
- 2026-12-26 07:37, 42, iteration 1, `weapon-grips`. Exact errors: "firstmate m1 at 2.0 s: up 0.21, forward 0.96", then "at 1.6 s: up 0.24,
  forward 0.95". Root cause: when he points, the blade was nearly level, and a carried weapon has to point up. Retry: raised at the wrist,
  twice. Outcome: 5/5.
- 2026-12-26 07:48, 43, iteration 1, first pictures. The crown looked like battlements, blacks went navy, the epaulettes stood like drums and
  the beard was lost on a black waistcoat. Retry: tapered points, warmer blacks, lower epaulettes, a cream waistcoat. Outcome: reads right.
- 2026-12-26 07:49, 43, iteration 1, films. He sank to the planks in his lunge, and the cutlass was turned up out of the deck when he drove it in.
  Root causes: `walk.give` let his long stride lower him; `offFloor` keeps every weapon out of the ground. Retry: `give` 0.3 while he boards;
  `sunk` for the plunge. Outcome: right in the films.
- 2026-12-26 07:52, 43, iteration 2, tests. Exact errors: "pirateking as built 2 !== 1"; "pirateking m1 at 0.5 s: up 0.80, forward -0.50"; "pirateking
  lies 1.9446773651225773 m high"; "away from his head". Root causes: the grip test took the gun on his shoulder for a blade in guard; the
  death test looked at 1.3 s, before a man of his size is down, and mine at 3.2 s, when he is already being taken away. Retry: the gun has a
  test of its own; he is measured at 2.4 and 2.6 s. Outcome: 176/176.
- 2026-12-26 08:03, 44, iteration 1, first pictures. Exact error: "Cannot read properties of null (reading 'tag')". Root cause: the coat's hem took
  the root of a number below nothing, and a shape with no distance is no shape. Retry: held at nothing. Then the silk came out bright blue, the
  lacquer had no detail, and the scabbard looked like a tail. Retry: greyer blues, lighter blacks, a shorter and stouter scabbard with the free
  hand on it. Outcome: reads right.
- 2026-12-26 08:08, 44, iteration 2, tests. Exact errors: "darkelfblade: 0.9"; "darkelfblade: nothing of him goes into it: -0.456373529196867";
  "chase: -0.167 m"; "windup: -0.141 m". Root causes: nothing gathered or put out the light, which the forest's elves get from `darkFolk.js`; the
  hair went into the ground on one side; the coat reached the floor in a run and in the lunge. Retry: `gather` and `fade` in the Blade's own
  moves; the hair turned to the low side and laid along the ground; the coat four units shorter, the lunge less deep. Outcome: pass.
- 2026-12-26 08:12, 44, iteration 3, in the Court. The hall is dark and only eyes, brow and breast could be seen from above. Retry: a lit thread
  along the hems and a wider groove of light in the blade. Outcome: the whole figure can be made out.
- 2026-12-26 08:22, 45, iteration 1, tests. Exact error: "darkelfhexer: nothing of him goes into it: -0.39032176511568906". Root causes: the knot, once
  gone, still hung where the falling body took it; and the black sun was turned about before it was tipped and not after, so it lay askew
  through the floor. Retry: the knot stays where it was let go; the turns in the other order. Outcome: pass.
- 2026-12-26 08:25, 45, iteration 2, the codex picture. A knee showed through both robes. Root cause: cloth was only hung once a monster had
  moved, and a picture is taken as it is built. Retry: `buildMan` hangs it. Outcome: it lies over the knees, for the others too.
- 2026-12-26 08:33, 46, iteration 1, first pictures. Both fists were on one spot above the guard, the plate was brown, the plume pale, and the
  cape's lining came through its folds. Root causes: `weapon.grip` 0 puts the second hand on the first; the Court's lacquer ramp is warm; the
  cape was 1.5 voxels thick. Retry: the second hand 0.24 m down the grip; a blacker ramp; a thicker cape. Outcome: reads right.
- 2026-12-26 08:35, 46, iteration 2, tests. Exact errors: "shadowguard: nothing of him goes into it: -0.18827464744833555"; "attack: -0.134 m".
  Root causes: falling to the sword side put the spikes in the floor; the skirt was too long for so deep a step. Retry: the body is turned so
  that the spikes stay up whichever way it goes; the skirt 2 units shorter, the step less deep. Outcome: pass.
- 2026-12-26 08:42, 47, iteration 1, films of the old Prince. Exact error: "page.evaluate: TypeError: undefined is not iterable (cannot read
  property Symbol(Symbol.iterator))". Root cause: the film script ran from an older checkout that has no films of a boss's attacks. Retry: from
  this branch, one attack at a time, for three together run out of time. Outcome: all six filmed.
- 2026-12-26 08:46, 47, iteration 1, first pictures. The trims broke into white dashes, the greaves were black on black, the sabre's fire was
  chopped up, and the locks before his ears hung like straps. Root causes: edges narrower than a voxel; runes across a thin blade. Retry: wider and
  duller edges, lames and a bright keel on the greaves, one line of fire along the edge, thinner waved locks. Outcome: reads right.
- 2026-12-26 08:48, 47, iteration 1, films. The blade stood up in the crescent and after the shadowstep. Retry: the arms fitted to a level blade.
  Then hair and cape went up over his head as the step stopped; both are held below level. Outcome: right in the films.
- 2026-12-26 08:50, 47, iteration 2, `monster-steps`. Exact errors: "darkprince: it runs: a planted foot slides at 1.28 m/s"; "chase: -0.103 m".
  Root causes: a stride too long for legs almost straight; the coat's hem behind him. Retry: the stride 0.97 for 1.08 and a deeper run; the coat one
  unit shorter. Outcome: 3/3.
- 2026-12-26 10:43, 48, iteration 1, first pictures. The feathers were striped black, their gold broke into dashes, the sun in the glaive was dull
  brown, his eyes were dark and the glaive stood before his face. Root causes: barbs and rims narrower than a voxel; a ramp that began in
  brown; the eyes were painted on a part that the helm covers. Retry: broader feathers without barbs, a clean white, a brighter sun, eyes on
  both parts, the glaive turned edge on. Outcome: reads right from every side.
- 2026-12-26 10:44, 48, iteration 1, fitting his arms. The left hand could not reach the haft in the sweep and the thrust (0.09 m off), and the
  thrust gathered out of sight behind him. Root causes: the hand might not slide nearer than 0.42 m; the point was held back, not forward.
  Retry: it slides to 0.17 m; the thrust gathers level at his hip. Outcome: at most 0.06 m off in those two, and the blade is seen throughout.
- 2026-12-26 10:46, 48, iteration 1, his tests. Exact errors: "straight out before him: {"side":[-1.03,0.53],"far":3.17,"low":1.63,"high":2.2}"; "his
  head lies on the ground". Root causes: my limit took in the wind-up as well as the thrust; his cape (0.44 m), the tail of his crest and
  his head went into the floor as he lay on them. Retry: the limit set to what tells a thrust from a sweep; the cape and coat pressed flat
  under him as he goes over, the tail laid along his back, his chin on his chest, and he lies on what he wears. Outcome: 4/4.
- 2026-12-26 10:57, 49, iteration 1, first pictures. The beams on the hem were blotches, the sun on the back broke up over the folds, the mask was
  fierce, the staff's sun dull, and the staff stood before the mask. Root causes: beams narrower than a voxel; folds under the painted sun; bars
  cut in the cheeks. Retry: 22 broad beams, the folds flattened there, half-shut eyes and glass tears, a brighter sun, the staff held out to the
  side. Outcome: reads right.
- 2026-12-26 10:58, 49, iteration 1, films. One arm stood up like a fin where they lay, and thighs, knees and boots came through the robe in a walk.
  Root causes: the hanging sleeves pushed the arms up off the floor; a knight's stride under a robe. Retry: the arms turned so that the sleeves
  lie out to the sides; a stride of 0.6, less lift, thinner legs, room over the knees. Outcome: right in the films.
- 2026-12-26 11:01, 49, iteration 1, tests. Exact errors: "the light floats over the left hand"; "held up high: 3.3212379642925587 to
  3.4047901542912955"; "on their knees: 1.432111477126931 to 1.2245444212533056". Root causes: as built the open hand was not yet turned; the test
  looked after the staff had begun to come down; the fall went on past the kneeling before the sun had gone. Retry: the hand turned as built; the
  highest point measured; they stay on their knees until it is gone. Outcome: pass, once the last limit was set to what kneeling is (0.3 m lower).
- 2026-12-26 11:03, 49, iteration 2, `monster-steps`. Exact error: "it lies 10.59 m high". Root cause: the sun, out of sight, went on rising, and is
  measured with the body. Retry: once gone it is put down by the staff. Outcome: 3/3. The ribbons, 0.32 m into the floor, now lie along it.
- 2026-12-26 11:09, 49, checks. No failure of the game: a file pattern that matched nothing made `node --test` start the whole suite, which was
  stopped after 280 s. Retry: the file by name. Outcome: `dark-elves-model` 13/13.
- 2026-12-26 11:19, 50, iteration 1, first pictures. The lions were lost behind the arms and brown, the sun on the breast and the one on the cape broke up, the
  stars were blotches, and the staff leaned across him. Root causes: heads turned too far and set too deep; beams narrower than a voxel; folds under the
  painted sun. Retry: bigger lions further out, fewer and broader beams, the cape smooth behind the sun, the staff planted upright. Outcome: reads
  right.
- 2026-12-26 11:24, 50, iteration 1, films. His fist left the staff's place in the knock and the bow. Root cause: the habits were written for his arm
  before it was fitted. Retry: each habit a fitted stance of its own. Outcome: the staff stays upright within 20 degrees.
- 2026-12-26 11:26, 50, iteration 1, tests. Exact errors: "down: {"coil":{"x":0.44,"y":2.82,"z":4.06}..."; "the hand lies on the ground:
  0.05847029291286099"; "windup: -0.310 m". Root causes: the test took him as carved, and he is a third bigger, and looked after the
  swing had begun; the staff lay on the edge of its ring; its rays went into the floor as he gathered low. Retry: measured at his size and before
  the swing; the low ends of two blows raised. Outcome: the blows pass.
- 2026-12-26 11:27, 50, iteration 2, `monster-steps`. The coat went 0.21 m into the floor in a crouch. Retry: the coat the Throneguard's length, less
  crouch. Outcome: pass, 0.03 m at most.
- 2026-12-26 11:28, 50, iteration 2, the staff in his death. Still on its edge when told to lie flat. Root cause: the ring faces the staff's own x, not z.
  Retry: laid on its side axis and toppled forward, the crown thrown clear of it. Outcome: it lies flat in the films, and a test holds it to that.
- 2026-12-26 11:29, 50, iteration 3, his tests. Exact error: "he is still kneeling: 3.1222537499111827 to 2.5287275041271613". Root cause: my limit; he
  is already crouched as he hunts. Retry: 0.5 m lower, not 0.6. Outcome: 11/11.

## Release

- Approval: the owner's standing word for this list, "merge and publish after every 10".
- On the branch at `2df736ee`, main merged in: the whole suite 4,216 pass, 0 fail; `npm run build` and `node server/scripts/smoke.mjs` ok.
- PR #958: `test-and-build` and `verify` passed (Supabase Preview skipped, no migration). Squash-merged as `df5648ea`, 2026-12-26 11:52 UTC.
- Site: "Build and publish GitHub Pages" succeeded at 11:54 UTC. "World 1 production verification" succeeded at 12:15 UTC.
- World 1: deployed on Render because `src/data` changed (`dep-dcnqms740ujc73fvadf0`, asked for at 11:56 UTC); live at 11:59 UTC, `/healthz` ok
  with build `df5648ead4f9`.
- No migration and no edge function in this release.
- The owner's checklist: all ten marked done, with their new pictures.
- Left alone: PR #761 (Grandiose's grotto) and PR #862 (Blacktide Cove and its crew) are other people's work, still open, and overlap with
  monsters rebuilt in this list.
