# Monster visuals, the fourth ten (31 to 40 of the owner's checklist)

Started 2026-12-26. Branch `claude/monster-visuals-04-179825342522687`, from the third ten (`2026-12-25-monster-visuals-03.md`). The
same treatment for each: a new carved body, its own way of moving, a pose for each blow, for being hurt and for dying, and before and
after pictures sent to the owner. They go live once all ten are done.

## 31. Dark Dwarf Hunter

- Body: `src/entities/darkDwarfHunterForm.js` over the shared dwarf; 78,448 triangles. He wears the bear he killed: its jaws are his hood,
  its paws are tied on his chest and its hide hangs down his back. Green wool and leather under it, fur leggings, a jaw trap, a knife and a
  quiver, a dark beard bound in green, one eye lit and the other behind a brass glass. His crossbow is a stag's antlers on a stock of oak.
- Movement: `src/entities/darkDwarfHunter.js`. World 1 picks one of two shots: from his cheek, or down on one knee. The string and the bolt
  are pieces of their own: the string leaps forward, his left hand goes out for it, hauls it back and another bolt is on it. Left alone he
  reads the ground with his fingers, tries the wind or looks along the bow. World 1's shot, its damage and its timing are as they were.
- Death: onto his knees and his face, the bear's hide over him, the crossbow beside him.
- He was the last on the old raiders' body: `src/entities/darkRaiders.js` is gone, and so are the parts of the orcs' movement in
  `monsters.js` that only the dark folk used. The orcs move as they did.
- Tests: 1 more in `dark-dwarves-model` (both shots, the string and the hand that draws it), and he is in the others there; he is in
  `monster-steps` and `monster-same-view`, and out of the tests of the old rig (`dark-elf-art`, `dwarf-visuals`, `orc-warband`).

## 32. Greater Demon

- Body: `src/entities/greaterDemonForm.js`; about 55,000 triangles and his chains. A hunched blood-red hulk, half grown over with black
  rock that glows in the cracks, with a split down his breast and the fire showing through. Great ringed horns, a brass nose ring, the
  stumps of wings, cloven hooves, a tail with a knot of rock on it, a girdle of skulls, and hot runes on his shackles.
- Movement: `src/entities/greaterDemon.js`. World 1 picks one of four blows: both fists from over his head, the chain on either wrist
  swung round at the length of his arm, or a hoof lifted and stamped. He bellows with his arms wide when he sees a hunter, and left alone
  he paws the rock, jerks at his shackles, beats his breast or sniffs the air. World 1's blow, its damage and its timing are as they were.
- Death: onto his knees and his face; the chains go slack, the fire goes out and he burns away.
- `src/entities/demonModel.js` keeps only his size and the demons' colours; the old sculpt is gone.
- Chains (`chainHang.js`), the Lesser Demon's too: every link now lies on the ground under it, where before all lay at the height under
  the wrist, and links on the ground slowly come to lie the same way on every screen.
- Tests: `greater-demon-model` (8 new), and he is in `monster-steps` and `monster-same-view`. The old rig's tests came out of `demons`.

## 33. Lava Budge Dragon

- Body: `src/entities/lavaBudgeForm.js`; 87,482 triangles in 66 pieces. The Budge Dragon as the volcano left it: crimson scales with
  molten veins, slabs of black crust over its back, charred leaf blades with glowing ribs, a burnt frill, three smoking chimneys, a
  bull's horns with hot tips, a tusked under-hung jaw, ragged wings with an ember hem and a lava clot at the end of its tail.
- Movement: `src/entities/lavaBudge.js` over the dragons' own (`dragonMoves.js`). World 1 picks one of four blows: a bite with the horns
  first, the tail, both forefeet, or a gout of flame. Left alone it shakes off embers, noses the ground or lets off steam. World 1's blow,
  its damage and its timing are as they were.
- `dragonMoves.js` and `dragonBlow.js`: a dragon may have its own list of blows, its own landing and its own habits.
- Death: down on its belly, its fire going out, and it goes to cinders.
- The old budge rig is gone (`src/entities/budgeModel.js`); every budge dragon is on the dragons' rig now.
- Tests: `budge-model` (9) and `budge-nest-art` (2) rewritten for the new body, and it is in `great-dragons` and `monster-same-view`.

## 34. Giant Snow Wolf

- Body: `src/entities/snowWolfForm.js`; about 85,000 triangles in 30 pieces. A wolf the size of a horse, half claimed by the glacier:
  a hump of shoulder and a mane in frozen locks, blades of ice on its spine and shoulders, icicles on its jaw and heels, forelegs cased
  in ice, sabre fangs, a slate cape over snow-white fur, and an old cut over a blind left eye.
- Movement: `src/entities/snowWolf.js`. World 1 picks one of four blows: it bites and shakes, rears up and comes down with both
  forepaws so that the ice cracks, rakes with its right paw, or hooks up on its fangs from below. Left alone it lies down and keeps
  watch, howls frost, digs, reads the ground or shakes off snow. World 1's blow, its damage and its timing are as they were.
- `src/entities/wolfRig.js`: how a wolf goes, taken out of `timberWolf.js` so that both use it. The Timberfang Wolf looks and goes as it
  did, but for its legs, which now keep their bend as it starts to fall.
- Death: its forelegs go, it rolls over on its side and goes to snow.
- The old wolf body and its movement are gone (`src/entities/wolfModel.js`, and that part of `wolfAI.js`; the pack's brain is untouched).
- Tests: `snow-wolf-model` (6 new), and it is in `monster-steps` and `monster-same-view`.

## 35. Yeti King (`src/entities/yetiKingForm.js`, `yetiKing.js`)

- He has a body of his own, carved like the Snow Yeti's: a throne of ice crystals grown out of his back with two hunters' swords and a
  spear shaft frozen in it, a wolf's skull and pelt on one shoulder and three laps of blue scale on the other, a plaited beard, a scarred
  bare belly under crossed straps, two helms at his belt, gold-bound bracers, blue skirts with a white hem, and a tall crown. The axe in
  his fist is carved from the voxels of the one he drops. 219,316 triangles (the old one: 362 thousand).
- He walks upright and heavy, with planted feet. Four blows on World 1's count: he hews with both hands on the haft, reaps, pounds with his
  bare fist, and reaps back. The Avalanche, the roar, and the landing tour's leap, throw and breath have poses of their own. He roars as he
  catches sight of a hunter and once more at half health. Left alone he strokes his beard, looks his axe over, beats his breast, or
  scratches his belly. Killed, he goes to his knees leaning on the axe, then onto his face, and his crown rolls off.
- `footfall.js`: a big monster takes more steps as it turns, so that no foot stands while the body goes far round over it. His foot slid at
  3.37 m/s as he turned; now 0.01.
- `fighterMoves.js`: an axe that is let down to the ground swings over it, not through it. `studio.mjs` films a boss's own attack (`special`).
- The old King's animation in `yetiAI.js` is gone (the brain stays), and the special's old joint offsets are a shudder now. Codex and
  portrait framed for him. Portraits can name the part they are of (`parts.bust`).
- Tests: `yeti-king-model` (7 new); he is in `monster-steps`, `monster-same-view` and `weapon-grips`.

## 36. Grandiose (`src/entities/grandioseForm.js`, `grandioseMoves.js`, `finSail.js`)

- He has a carved body: a neck of six bones that stands up out of the lake, a back of eleven, storm-blue scales in saddles over sea-blue
  flanks, broad pearl plates from chin to tail, a line of lamps down each side, a crown of branching mother-of-pearl with lit points, fangs,
  gill plates, two webbed wings and two clawed hands. 154,462 triangles in 53 pieces.
- His fins are drawn afresh each frame (`finSail.js`): a sail from his horns to his tail, a fluke, cheek fins that open like a hood, a
  beard, hip fins, and feelers that stream after his snout.
- His neck is laid along a curve from his shoulders to wherever the pose puts his skull, so a bite closes on a place. His tail comes round
  after him the way he went, and his back rises and dips through the surface.
- Four blows on World 1's count: he rears and bites, sweeps his crown from left to right, heaves out of the water and falls flat, and pours
  the lake out of his throat. For the Tidal Breach he goes down with his fluke in the air and the whole front of him leaps out. He roars as
  he catches sight of a hunter and once at half health. Left alone he drinks and blows it out, noses along his flank, yawns, or slaps the
  lake with his fluke. Killed, he throws up his head, goes over like a tree, and sinks with his lamps guttering out.
- `studio.mjs`: `WATER=0.6` floods the floor, for what swims. His name plate is higher, clear of the crown. He is off the old jointed-rig
  list, and the old model's 465 lines of joints and eight small wings are gone.
- Tests: `grandiose-model` (9 new); he is in `monster-same-view`; `dragon-wings` and `den-monsters` know his new wings and files.
- PR #761 (another agent's, open) also redraws Grandiose. It was read for ideas and not touched; merging it would now conflict with this.

## 37. Sickleclaw Raptor (`src/entities/sickleRaptorForm.js`, `sickleRaptor.js`, `quills.js`)

- Body: carved again. Russet plumage barred in black, laid feather by feather, over a cream breast; a long bare dark skull with a yellow eye
  under a hard brow; scaled shanks; a pale, hooked claw held up off the ground on each foot. 64,426 triangles, 44 separate feathers among them drawn in two
  goes (the old one: 69,892), 2.2 m tall with its crest up and 4 m long.
- Feathers that open and shut (`quills.js`, new, for any bird): twelve flight feathers on each arm, a fan of eleven at the end of its tail and
  a crest of nine teal plumes. The wings fold along its sides; the feathers trail behind each beat.
- Movement: its feet are planted; its head ticks from one thing to the next and is held still between, and is thrown forward and held with
  each step as it walks; low and long as it runs. Its crest stands up when it is roused and lies along its neck at a run. It preens, shakes
  itself out, calls, and taps a claw on the stones.
- Three blows on World 1, where there was one: a spring with both feet before it, a rake with one foot while it hops on the other with its
  wings beating, and a darting bite that worries at what it caught. World 1 deals the same blow in the same time as before.
- It screams as it catches sight of someone and once more at half health. Struck down, it goes over with its wings beating and lies on its
  feathers, which bend along the floor.
- The Battle Raptor a hunter rides was built from the old body: its joints and gait moved to `raptorMount.js` unchanged (worst difference
  from before 1.1e-16).

## 38. Sobekar (`src/entities/sobekarForm.js`, `sobekar.js`)

- Body: carved again as a river spinosaur. A long narrow head with a rosette of fangs at the end of the snout, a hard brow over a slit yellow
  eye and an orange crest; river green barred in black over a tan belly, a flushed throat, two rows of dark scutes down his back; long arms
  with a great hooked claw on each hand. 106,126 triangles, 8.3 m tall and 20.5 m long.
- A living sail: nineteen spines with the skin drawn between them, five eyes painted on it whole across the spines. It opens when he is
  roused, folds as he rushes and rolls, leans into a turn, and glows as before when he rages. The paddle of his tail and its keel are made the same way.
- Movement: his feet are planted; his arms bend so that the claws rest on the ground and never go through it; the neck sways and the throat
  fills. He noses along the water, scents, and shows his sail. He cries out at first sight of someone.
- A pose of his own for each blow World 1 gives him: snap, rake, tail sweep, rush, torrent, quake, roar, and the death roll, in which he
  now turns over on the floor and not half under it. World 1 deals the same blows at the same times.
- Struck down he rears, topples on his side and lies there with the sail laid along the ground.
- His portrait is taken from the side of his face, near enough to fill the frame (`src/ui/catalog.js`, `parts.bustYaw`).

## 39. Blacktide Corsair (`src/entities/corsairForm.js`, `corsair.js`)

- Body: carved again over the kit's man, and no longer the Pirate in other colours. A red scarf over black locks bound in brass, a band of
  pitch across amber eyes, a pointed beard; a black coat hanging open on a bare chest with one sleeve torn off and a lacquered pauldron over
  the other; sharks' teeth on a cord, two knives on a strap, a red sash, tattooed sword arm, tall boots, an empty scabbard. His scimitar is
  curved, with the tide etched down it.
- Movement: loose and quiet until he is on someone, then low and side on with the scimitar cocked by his head and his free hand out before him.
  Three habits between fights: he turns the blade over in the light, cracks his neck, wipes the edge on his arm. Sash, scarf and scabbard swing.
- A pose for each blow World 1 gives him: the side cut from across his chest, the chop over his shoulder, the low lunge. Struck he reels;
  struck down he goes to his knees, pitches on his face, and the scimitar lands beside him.

## 40. Blacktide Gunner (`src/entities/gunnerForm.js`, `gunner.js`)

- Body: carved again as a marksman. A slouch hat pinned up on the side he aims along with two gull's feathers in it, a brass glass over that
  eye, a black kerchief; a powder grey coat edged in brass, five flasks of powder across his chest, a second pistol, a pouch of balls, a
  powder horn. A long flintlock in his left fist and the rammer in his right (he carried a cutlass he never used).
- Movement: he lays the pistol down the line with a straight arm before he fires, it throws his hand up, and then he loads it again: the
  rammer goes down the barrel, in line with it, twice, and comes out. The ball leaves from the mouth of the barrel. World 1's timing is as it was.
  Habits: he follows a gull with his sights, blows out the pan, pushes his hat up with the rammer.
- Struck down he falls on his back, the pistol and rammer land beside him and his hat goes on without him.
- `src/entities/man.js`: a kind of man may now add to his stance before a blow is laid on it (`after`); the Gunner's loading uses it.
- Open pull request #862 redraws the same crew and their cove another way. It was not touched; these two were rebuilt from what is live.

## Checks

- by 2026-12-26 03:06, Dark Dwarf Hunter: `dark-dwarves-model`, `orc-warband`, `dwarf-visuals`, `dark-elf-art`, `limb-joints`, `server-anim`,
  `monster-blows`, `monster-dice` 192 pass; `monster-steps`, `monster-same-view`, `weapon-grips`, `catalog*` 117 pass; 0 fail. No part of
  him goes under the ground in either shot or in death. Pictures beside an orc and films looked at.
- by 2026-12-26 03:44, Greater Demon: `greater-demon-model`, `lesser-demon-model`, `demons`, `monster-steps`, `monster-same-view` 137 pass; then the
  whole suite with both of them in it: 4,016 tests pass, 0 fail. Dips under the ground measured in every shot; pictures and films looked at.
- 2026-12-26 04:03, Lava Budge Dragon: the whole suite with it: 4,032 tests pass, 0 fail. No difference between two screens; the lowest part
  of it in any blow is 0.05 m under the ground. Pictures beside an orc, in the codex and as a portrait, and films, looked at.
- 2026-12-26 04:13, Giant Snow Wolf: `snow-wolf-model`, `timber-wolf`, `frozen-throne-art`, `monster-steps`, `monster-same-view`, `ice-den` 148
  pass, 0 fail; two screens differ by 0.01 m. Pictures beside an orc, in the codex and as a portrait, films of every blow and habit, and the
  Timberfang Wolf's leap, looked at.
- 2026-12-26 04:27, the whole suite with the Giant Snow Wolf in it: 4,041 tests pass, 0 fail.
- 2026-12-26 04:42, Yeti King: every `*-model` test, `monster-steps`, `monster-same-view`, `weapon-grips`, `frozen-throne-art`, `ice-den`,
  `limb-joints`, `boss-specials`, `landing*`, `catalog*`, `admin-content` 325 pass, 0 fail; before the last tuning, `server/tests/boss-specials`
  and `weapon-rig` passed too. The whole suite has not been run with him in it yet. Pictures beside an orc, in the codex and as a portrait,
  and films of every blow, habit, the special and the tour's moves, looked at.
- The whole suite with the Yeti King in it (commit 34959daf): 4,051 tests, 4,050 pass, 1 fail (`weapon-grips`, below). After the repair
  `weapon-grips` passes, and his axe never points less than 0.45 forward in six kings watched for 90 s each. The whole suite has not been
  run again since.
- by 2026-12-26 05:37, Grandiose: `grandiose-*`, `den-*`, `dragon-wings`, `boss-specials` (both), `limb-joints`, `monster-*`, `landing*`,
  `catalog*`, `admin-content*`, `tide-den`, `instance-life`, `server-anim*`, `weapon-grips` 531 pass, 0 fail. Every blow was played on a
  stand-in screen and its water effects ran without an error. Pictures beside an orc, in the codex and as a portrait, and films of every
  blow, habit, the special, his death and the tour's moves, looked at. Not looked at inside the grotto itself.
- 2026-12-26 05:50, the whole suite with Grandiose in it (commit e1cf56fd): 4,059 tests, 4,058 pass, 1 fail (`budge-model`, an older test
  that passes or fails by chance; below, repaired).
- 2026-12-26 05:55, Sickleclaw Raptor: `sickle-raptor-model`, `monster-steps`, `monster-same-view` 138 pass; `sobekar-*`, `battle-raptor`,
  `mount-gear`, `token-mounts`, `limb-joints`, `budge-model`, `weapon-grips`, `den-*`, `instance-life`, `landing*`, `admin-content`,
  `server-anim`, the other `monster-*` 365 pass; 0 fail. Pictures beside an orc, in the codex and as a portrait, and films of every blow,
  habit, being struck and its death, looked at. Its teeth were made smaller after those runs. Not looked at inside the den itself.
- 2026-12-26 06:10, the whole suite with the Sickleclaw Raptor in it (commit 518be5ab): 4,071 tests pass, 0 fail.
- 2026-12-26 06:20, Sobekar: `sobekar-*`, `boss-specials`, `battle-raptor`, `sickle-raptor-model` 70 pass; `monster-steps` and
  `monster-same-view` for every beast on the same rig (Sobekar, the T-Rex, the raptors) 16 pass; `admin-content`, `server-anim`, `limb-joints`,
  `instance-life`, `landing-showcase`, `landing-guard`, `den*` 121 pass; 0 fail. Pictures beside an orc, in the codex and as a portrait, and
  films of every blow, the death roll and his death, looked at.
- by 2026-12-26 06:22, looked at in the game itself, in their dens (guest hunt, `agent-logs/den-looks/look.mjs`, which now knows Sobekar's): the
  raptors at their nests, Sobekar in the flooded basin, Grandiose in the grotto. No console errors.
- 2026-12-26 06:35, the whole suite with Sobekar in it (commit b5a203d2): 4,086 tests pass, 0 fail.
- 2026-12-26 06:45, Blacktide Corsair and Gunner: `blacktide-crew-model`, `weapon-grips`, `limb-joints`, `pirate-cove*` 31 pass;
  `monster-steps`, `monster-same-view` 142 pass; `admin-content*`, `server-anim*`, `landing*`, `instance-levels` 82 pass; 0 fail. Pictures
  beside an orc, in the codex and as a portrait, films of every blow, being struck and their deaths looked at, and both seen at their posts
  in Blacktide Cove in the game itself (`look.mjs`, which now knows it): no console errors. The Corsair's coat and skin were made a shade
  lighter after those runs, since he sank into the dark there.

## Failures and retries

(Times in this section were written from memory and are approximate. Where one was later than the commit that holds it, it was
changed on 2026-12-26 to "by" that commit's time.)

- 2026-12-26 02:56, 31, iteration 1, his new tests. Exact errors: "and he is on his knee for it: 1.2510865435798995,0.41905056560172954,
  0.9177676447791328,0.35738805914280297"; "darkdwarfhunter: nothing of him goes into it: -0.24652377793515556". Root causes: his foot was
  not far enough back for the knee to come down; on his back he lay on his quiver, which went into the ground. Retry: the foot back and the
  hips lower; he falls on his face, so that the bear's hide lies over him. Outcome: all pass.
- 2026-12-26 03:05, 31, iteration 1, first pictures: the bear's muzzle and teeth hid his face, and dead his hide stood out behind him like a
  board. Root causes: the bear's head sat too low and too far forward; the hide was held at the angle it hangs at on a man who stands.
  Retry: the head higher and further back with shorter teeth, his eye larger, the hide let down onto his legs. Outcome: both read right.
- 2026-12-26 02:50, 32, iteration 1, first film of his fourth blow. Exact error: "page.evaluate: TypeError: undefined is not iterable
  (cannot read property Symbol(Symbol.iterator))". Root cause: `studio.mjs` knew only three blows. Retry: it films four. Outcome: filmed.
- 2026-12-26 03:12, 32, iteration 1, his new tests. Exact errors: "chase 2: its end drags: 0 of 240"; "greaterdemon: a part of it is
  0.30 m from where the other screen has it (it is 7.8 m)"; "footR 0.45798604249783403"; "its tail lies along it: 1.3079532441693453".
  Root causes: on a slope the whole chain lay at the height of the ground under the wrist; a chain on the ground stayed where chance had
  put it, which differs between screens; the test measured his ankle, which rises when he tilts a hoof that is still on the ground; the
  tail lies over his legs, a little higher than the test allowed. Retry: each link has its own ground and creeps to the same place on every
  screen; the test measures the hoof, and allows the tail 1.45 m (he is 5.5 m long). Outcome: all pass, 0.08 m between screens.
- 2026-12-26 03:05, 33, iteration 1, first run. Exact error: "ReferenceError: floor is not defined" (`dragonMoves.js`). Root cause: `floor`
  was not among the names taken from Math. Retry: added. Outcome: runs.
- 2026-12-26 03:10, 33, iteration 1, first pictures: the hide was too busy and the crust was lost in it; the chimneys stood behind the wings
  and their throats were black. Root causes: too many veins and a wide range of colour; short chimneys; the carver leaves what is deep
  inside a shape unpainted. Retry: fewer veins, a black of its own for the crust, taller chimneys with their throats cut out of them.
  Outcome: all read right.
- 2026-12-26 03:25, 33, iteration 2, its tests. Exact errors: "80 pieces"; "and first 0.06 m down"; "1 puffs"; "out of its mouth:
  0.09,0.02,2.87"; "all of him is down: 0.66". Root causes: every glowing piece is drawn a second time; the forefeet landed a little late;
  the test stood World 1's clock still; its jaws were on the ground as it spat; the limit was for a grown dragon. Retry: no glow on the
  small limb pieces (66 now), the test's clock runs, the head higher for the spit, the limit by its size. Outcome: all pass.
- 2026-12-26 03:35, 33, iteration 2, parts under the ground: its jaw 0.23 m in the slam and 0.11 m in the spit. Root cause: the poses were
  written for a longer neck. Retry: the head higher in both. Outcome: 0.05 m at most.
- 2026-12-26 03:40, 33, iteration 2, codex picture. Exact error: "page.evaluate: SyntaxError: Unexpected identifier 's'". Root cause: an
  apostrophe in a single-quoted description. Retry: reworded. Outcome: loads.
- 2026-12-26 04:07, 34, iteration 1, `timber-wolf` and `monster-steps`. Exact error: "undefined is not iterable (cannot read property
  Symbol(Symbol.iterator))". Root cause: the shared rig reads where a wolf's feet stand from its frame, and the Timberfang's had none.
  Retry: added. Outcome: pass.
- 2026-12-26 04:09, 34, iteration 1, parts under the ground: hind toes 0.28 m in the blows, 0.35 m as it fell. Root causes: long claws hang
  down as the foot is carried; its hind legs straightened at once as it fell. Retry: toes hang less; its legs start from how they stood.
  Outcome: 0.13 m at most, for an instant as it leaps.
- 2026-12-26 04:11, 34, iteration 2, its tests. Exact errors: "windup: -0.200 m"; "from 1.23 up to 2.69"; "from its mouth"; "2 !== 1".
  Root causes: its tail brushed the ground as it crouched; the limit was too high; the test took the ice it digs up for its breath; a
  plume of dust from its feet was counted as a crack. Retry: the tail hangs higher with shorter icicles; the test tells the two apart by
  colour and counts cracks. Outcome: all pass.
- 2026-12-26 04:22, 35, iteration 1, first run. Exact error: "The requested module '/src/entities/yetiKing.js' does not provide an export named
  'buildYetiKingModel'". Root cause: `yeti.js` still asked for the old builder. Retry: it passes on the new one. Outcome: runs.
- 2026-12-26 04:28, 35, iteration 1, his hands: the free one was 0.45 to 0.9 m off the haft in the hew. Root cause: poses set by eye. Retry:
  the arms worked out from where the haft is; that run also wrote one pose over another, which was put back. Outcome: 0.02 m.
- 2026-12-26 04:29, 35, iteration 1, first film of his death: the camera was inside him. Root cause: the new animation did not set his size,
  so he was measured small and died large. Retry: it does. Outcome: filmed.
- 2026-12-26 04:32, 35, iteration 2, parts under the ground: hem 1.28 m, fist 1.27 m, axe 1.81 m as he fell, skull 1.61 m (he is 15.5 m tall).
  Root causes: the skirts hung their full length in a crouch; the fist reached too low; the axe swung down through the floor; he lay too
  low for his belly. Retry: the skirts gather, the fist stops at the floor, the axe is kept over it, he lies higher. Outcome: 0.38 m at
  most in a blow; the fingers of one hand go 1.2 m in for an instant as he falls.
- 2026-12-26 04:38, 35, iteration 2, tests. Exact errors: "it turns: a planted foot slides at 0.67 m/s" (Snow Yeti); "it lies at -0.655 m";
  "c.marks is not iterable". Root causes: the new rule for turning was too strict and hurried the Snow Yeti's feet; he still lay too low;
  the test made up the special by hand. Retry: the rule eased, he lies higher, the test has World 1 begin it. Outcome: all pass.
- 2026-12-26, 35, iteration 3, the whole suite. Exact error: "yetiking idle: up 0.94, forward 0.35" (`weapon-grips`, the rule that a carried
  weapon points up and forward). Root cause: as he turns his axe over to look at its edges he drew it back against his chest; the test
  meets that habit only by chance, so it had passed before. Retry: he holds it further from him in that habit, and he is in the test that
  watches the idle habits for 45 s. Outcome: passes.
- 2026-12-26 04:58, 36, iteration 1, first pictures: his neck stood like a pillar and his wings hid under the water. Root cause: it left his
  shoulders straight up, with no slack for a curve. Retry: it leaves forward and swings back. Outcome: an S, wings in sight.
- 2026-12-26 05:00, 36, iteration 1, film of the special. Exact error: "TypeError: object is not iterable (cannot read property
  Symbol(Symbol.iterator))" (`bossSpecialPoses.js`). Root cause: it still moved the old model's pairs of wings. Retry: his own moves carry
  the special, the shared pose only lifts and tips him. Outcome: filmed.
- 2026-12-26 05:02, 36, iteration 1, the tour's roar, jet and breach did nothing. Root cause: he answered "no blow" before looking at them.
  Retry: World 1's blow first, then the tour's states. Outcome: all play.
- 2026-12-26 05:05, 36, iteration 2, tests. Exact errors: "grandiose: 203720 triangles, budget 155k"; "grandiose: 0.09555069822413635"
  (`dragon-wings`, his wings as he dies); "grandiose: a part of it is 4.59 m from where the other screen has it (it is 31.9 m)". Root causes:
  carved finer than needed; his wings stayed stiff in death; which habit he took up came from a number each screen makes for itself, and
  each counted his swimming wave for itself. Retry: a coarser carving, limp wings, the shared number and World 1's clock. Outcome: pass.
- 2026-12-26 05:08, 36, iteration 2, film of his death: his tail dived and came up again apart from him. Root cause: his roll was handed down
  his back, so its bends turned downward. Retry: each bone is turned the way it lies in the water. Outcome: he lies along the surface.
- 2026-12-26 05:35, whole suite at e1cf56fd. Exact error: "not ok 816 - it bites with its horns first: down under the chin, and up through
  it", "and first 0.05 m down" (`budge-model`). Root cause: the test measured the dip against where the Giant Budge Dragon's head was at one
  instant of standing, and its head is never still (1.73 to 1.77 m); the dip came out between 0.049 and 0.092 m against a limit of 0.05.
  Retry 1: against its mean height as it stands: it failed every time, since the mean is lower than that instant. Retry 2: against another
  one that only stands, moment by moment, on the same clock: the dip is then 0.037 to 0.068 m over 25 starts, so the limit is 0.03. Outcome:
  passes three times in three.
- 2026-12-26 05:20, 37, iteration 1, first pictures: a tiny figure in the codex; folded wings lost inside its thighs; teeth and brow too big;
  legs short under a heavy breast. Root causes: the feathers claimed a box of 4 m each way; the arm lay too close; proportions. Retry: the
  box is worked out from where the feathers are; the arm held out from its side; longer legs, a shallower keel, smaller teeth. Outcome: reads right.
- 2026-12-26 05:52, 37, iteration 2, its tests. Exact errors: "idle: -0.149 m"; "shut, 1.86 m from tip to tip"; "it stands on one and strikes
  with the other: 0.88, 0.36 m"; "raised 0.35 m". Root causes: `monster-steps` measured the one feather at the origin, not where each is
  drawn; the test looked at its wings in the middle of a habit; the foot it stands on hops as World 1 steps it into the blow; the test
  measured the plume's height and not its angle. Retry: the tests look at each feather where it lies, wait for the wings to shut, allow the
  hop, and read the angle. Outcome: pass.
- 2026-12-26 05:54, 37, iteration 2. Exact error: "it lies at -0.360 m". Root cause: the feathers under it as it lies on its side went through
  the floor. Retry: a feather that would is bent along it. Outcome: pass, no tip lower than 0.02 m under the floor.
- 2026-12-26 06:00, 38, iteration 1, first run. His head vanished: its joint was not a number. Root cause: a shake read the time of a blow
  when there was no blow. Retry: 0 when there is none; a test now checks that every joint is a number. Outcome: fixed.
- 2026-12-26 06:00, 38, iteration 1, his tests. Exact errors: "come down 7.0 m ahead, 1.3 m off the ground"; "he turns over -0.0 times";
  "the sail -2.21 m off the floor". Root causes: measured a frame before the blow landed; the test read the wrong joint for the roll; dead, the
  sail stood straight out into the floor. Retry: measured as it lands, the right joint, fins are bent along the ground. Outcome: pass.
- 2026-12-26 06:02, 38, iteration 2, `monster-steps`. Exact errors: "wander: -1.390 m"; "it lies at -1.664 m"; "it lies at -0.548 m". Root
  causes: his snout went through the floor as he nosed the water; dead, tail, arm and leg under him went through it, and the rig drew in the
  leg on top and not the one under him. Retry: a gentler stoop, the tail droops less, the right leg is drawn in. Outcome: pass, all of
  him above the ground.
- 2026-12-26 06:05, 38, iteration 1, first pictures: squat, a low sail, brows like ears, eyes on the sail broken at each spine. Root causes:
  short legs; short spines; the brow plates stood up; each spine was painted on its own and the skin dipped too far between them. Retry: 3
  units taller on longer legs, taller spines, brows laid flat, plain spines over whole painted eyes. Outcome: reads right.
- 2026-12-26 06:24, 39, iteration 1, first pictures: a cluttered chest, a coat that read navy, the sash showing through the coat, a row of
  white dots for eyes. Root causes: necklace, three knives, strap and tattoo all in one place; blue in the darkest colours; the sash carved
  proud of the coat behind; the eyes painted in the wrong place on a narrower face. Retry: two knives, no tattoo on the chest, neutral
  blacks, the sash tucked under the coat, eyes moved. Outcome: reads right.
- 2026-12-26 06:24, 40, iteration 1, first pictures: the brim stood off the crown like a pipe, a mustard kerchief read as a beard. Retry: the brim
  lies against the crown; the kerchief is black with a mustard edge. Outcome: reads right.
- 2026-12-26 06:20, 39 and 40, iteration 1, their tests. Exact errors: "flat: 1.38…2.26"; "the ball starts at the muzzle"; the rammer 0.28 m
  off the bore. Root causes: the blade stood up as he drew it back; the test compared the ball with the muzzle a frame after the kick; held
  upright, the muzzle was out of reach of his right arm. Retry: the draw worked out from where the blade should point; the muzzle a frame
  before the shot; the pistol held slantwise across his belt. Outcome: pass.
- 2026-12-26 06:41, 39, iteration 2, `weapon-grips`. Exact errors: "corsair chase: up 0.25, forward 0.87"; "corsair m1 at 1.1 s: up 0.42,
  forward 0.39". Root cause: his guard sank to 0.11 up as he walked, and two habits turned the blade aside. Retry: a higher guard, the habits
  turned less; every stance measured for 45 s in six pirates. Outcome: never less than 0.35 up or 0.47 forward; pass.

## Release

- Approval: the owner's standing word for this list, "merge and publish after every 10".
- Merged main into the branch (`a4cd65de`); the whole suite there: 4,148 pass, 0 fail; build and World 1 smoke ok.
- PR #953: `test-and-build` and `verify` passed (Supabase Preview skipped, no migration). Squash-merged as `ae893454`, 2026-12-26 07:10 UTC.
- Site: "Build and publish GitHub Pages" succeeded at 07:11 UTC. "World 1 production verification" succeeded at 07:28 UTC.
- World 1: deployed on Render because `src/data/catalog.js` and `src/data/pirateKing.js` changed (`dep-dcnmo9mk1f9s739emi9g`, main at
  `6d2db273`, which holds `ae893454`); live at 07:28 UTC, `/healthz` ok with build `6d2db273d39c`. Nobody was online.
- No migration and no edge function in this release.
- The owner's checklist: all ten marked done, with their new pictures.
- Left alone: PR #761 (Grandiose's grotto) and PR #862 (Blacktide Cove and its crew) are other people's work, still open, and overlap with
  Grandiose, the Corsair and the Gunner as they are now.
