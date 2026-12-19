# Remote combat check (2026-12-19)

Question: when online, does every hunter who can see another hunter also see that hunter's swings, arrows, spells,
skill effects and animations?

How: `check.mjs` starts a local World 1 and the game's dev server (a frozen copy of the tree, HMR off), signs in two
hunters, Annfx (caster) and Beafx (watcher), 6 m apart beside a boar that cannot die or hurt. For each class it swings
each listed weapon twice and casts every skill. It counts the effect calls (vfx, projectiles, hunter states) on Ann's
screen and on Bea's copy of Ann, and lists the swing, skill and flourish messages Bea received. `ok` = Bea got the
message and drew the same kinds of effect; `GAP` = a kind of effect drawn on Ann's screen but not on Bea's.

`late-zone.mjs`: Ann (paladin) lays Consecration while Bea is 140 m away (walked there under the 16 m/s speed cap,
so World 1 has her out of sight), then Bea walks in while it still burns.

Results:
- Mage: 14 staffs and wands, 2 swings each, all ok (projectiles 1/1); 17 skills ok. Output read in the session, not saved.
- Warrior, paladin: `run-warrior-paladin.txt`. All skills ok; swings ok except one paladin greatsword swing in a
  loaded run, not reproduced in 12/12 repeats.
- Ranger, rogue: `run-ranger-rogue.txt`. 7 bows and crossbows ok (volcbow#0 one GAP: a few puffs fewer, projectile
  1/1); all skills ok. Venom Burst was run separately after poisoning the boar (see below).
- Late arrival, main (`late-zone-main.json`, `late-consecration-main.png`): Bea sees Ann but no Consecration. 3 FAILED.
- Late arrival, branch (`late-zone-branch.json`, `late-consecration-branch.png`): Bea sees the zone, holy, at Ann's
  spot, time left 1.3 s vs Ann's 1.2 s, and it goes when Ann's goes. All passed.
- Venom Burst, branch: burst drawn on Bea's screen; boar poison 0 on both screens afterwards.
