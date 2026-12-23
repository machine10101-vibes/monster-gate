# The battle beetle hunters ride, with the new visuals

Task: make sure the Tusk Beetle mount has the new look of the Ironhide Hollow's beetles.

## What was found

The ridden beetle comes from the same builder as the wild one, so its shell, tusks, eyes and legs changed with PR #848. Its saddle, a plain pad and two rolls, was now the least detailed thing on it.

## What changed

- `src/entities/varkarnModel.js`: the ridden beetle is carved finer than the wild one and has tack to match: a quilted saddlecloth with gold braid, a fringe, tassels and a sun worked on each flank; a tufted leather seat with a ruby on the pommel; flaps, girths and stirrups; a bedroll behind; a bridle with bit rings, a gold brow plate and rubies.
- Every place that shows the mount (World 1 for the rider and for others, the stable, the Mount slot, the bag, the storage crate, the inspect window, the admin Content tab) builds it with `buildHorseModel('battlebeetle')`, so all of them have it.
- Speed, seat, stirrups, stride, price and drop are unchanged. Nothing in `server/` or `src/data/` changed.

Cost: 61k triangles (22.6k before #848, 39.0k after it). The bay horse costs 118k, the battle raptor 73k.
