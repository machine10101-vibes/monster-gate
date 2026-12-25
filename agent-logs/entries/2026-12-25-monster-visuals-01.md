# Monster visuals checklist, monsters 1 to 10

The owner's list of all 149 monsters, taken from the top: each gets a body and a way of moving of its own, as the
Darksycle Dragon, Volcanum and the Giant Budge Dragon did. Merged and published after every ten (the owner, 25 December).
Branch `claude/monster-visuals-179820205124035`, on top of the Giant Budge Dragon's, which goes out with it.

## Shared by all of them
- `src/entities/footfall.js`: planted feet for two legs or four. A foot that is down stays exactly where it is until its
  turn to step; the stride comes from how fast the monster is going and how long its legs are; the body comes down as far
  as the legs need. While it stands or strikes, the pose still says where the feet belong. In the air and in death the
  legs are the pose's own.
- `agent-logs/monster-visuals/studio.mjs`: any monster in a studio, stills and contact sheets of every state World 1 sends,
  the codex card, the checklist's picture, and a probe of sliding feet and of anything under the floor.
- `tests/monster-steps.test.js`: the same probe as tests, a row for each monster that is done.

## 1. Chicken
- `src/entities/henForm.js`, `src/entities/hen.js`: a Light Sussex hen carved in eleven pieces (was one block of 2,120
  triangles): lapped feathers, black laced hackle, black fan of a tail, folding wings, beak, comb and wattles, scaled
  shanks and clawed toes. 22,150 triangles.
- Walks with her head held still over the ground and thrown forward for each step; looks about in jerks; pecks, and every
  other time scratches the ground with one foot first; flees with her neck out and her wings beating; falls on her side.
- The unused meadow fowl of `ambient.js` has the same body and walk; the old block model is gone.
