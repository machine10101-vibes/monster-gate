# 2026-12-27: Group Finder, every queue becomes a group

- Request: "Now let's move to the LFG looking for group system and make sure it's just as good as the pvp. Prayer should be able to select which instances they want select their role either healer damage or tank and join a queue". ("Prayer" read as "players".)

## Why

- The finder let a hunter choose instances and roles already. With few hunters online a queue mostly led nowhere: a quick group needed a second hunter, a full one needed four with a tank and a healer.
- A role was only a word on the sign-up. Once inside nothing told the group apart from a party that had walked in, and nobody was told how it had gone.
- A heal on another hunter never reached them, so a healer could not do their work at all (see "Two older faults").

## What changed

### Joining

- The panel asks three things, in order: your role (tank, healer, damage; what your class cannot do is off, with the reason), the kind of group, the instances (one or many, by name, level or quest). The button at the foot says what you are about to do: "Tank · 5 instances", "Join the queue".
- "Always a group" is the default: whoever waits leaves within half a minute, and champions take the places no hunter came for. "Hunters only" and "Full group of hunters" are as before.
- Bosses a hunter's own quests ask for carry a mark, and one press shows only those.
- At the gate of an instance a small notice offers its queue. It stays away while something is targeted or a panel is open.
- A hunter who queues for an instance where a group with champions is under way takes the place of one of them.

### In the instance

- The champions are the ones from the Colosseum (Ulfgar, Cassia and the rest), at the hunters' level. The tank goes first and holds the monsters, the healer mends who is hurt, the others strike what the group strikes. "Lead on" and "Stay with me" tell them which way.
- Roles count. A tank draws four times the anger and takes a fifth less damage, a healer mends a quarter more. This holds in a group of the finder, for hunters and champions alike.
- A frame shows the group: role, health, who is down or away, the boss, the foes left, the time. On a phone on its side it is a row of faces.
- When the boss falls everybody reads what each of them did (damage, healing, damage taken, falls) and can go on to the next group from there.
- Who falls stands up inside the gate while the group is still fighting. Who walks out or loses the connection is offered the way back.

### Two older faults, found on the way

- A heal aimed at another hunter named them by the id their figure has on the healer's screen (`wv:...`), which World 1 does not know. The healer saw "+22" and nobody was healed. The id is put right in `src/net/mmo.js`.
- World 1 left out how much health a hunter has at most in its updates, so every other hunter's frame showed them as full, and heals were sized for the wrong total. It is sent now (`server/protocol.js`).

### Rewards

- Experience and gold are split as if the champions took their share, so a group with champions earns no more than one of hunters. Loot goes to the hunters alone.

## Saves

- No save, inventory or table is changed, and there is no migration. A group and what it did are kept in World 1's memory only.

## How the champions find their way

- `scripts/gen-den-floors.mjs` writes `server/den-floors.js`: where one can stand and how high, for all 29 instances, taken from the same code that builds them in the page. `tests/den-floors.test.js` builds them again and compares, so an instance that is changed without running the script fails the tests.

## Checks

- `tests/den-floors.test.js` (all 29 floors as the page builds them), `server/tests/finder-runs.test.js` (12 tests: champions fill the places, threat, guard and mending by role, splitting of rewards, joining a group under way, falling, leaving, coming back, results), `tests/group-finder.test.js` (20), `tests/mmo-client.test.js` (the heal's id).
- One hunter with three champions, simulated on World 1 with the balance the game ships with: the Sewers at level 3 in 55 to 98 s, the Budge Nest at 5 in 94 s, the ice den at 55 in about 75 s, the Tide at 60 in about 100 s, Pirate Cove at 50 in 176 s, Blackrock at 65 in 215 s, Titan's Fold at 75 in 257 s, Hellmaw at 95 in 260 s, the Orrery at 95 in 890 s. The three great dens (Hollowmere, Sangrave, Loomdeep, some 90 monsters each) went on steadily and were not done after 16 minutes. The Budge Nest at level 1 was not done after 6 minutes, and the ice den at level 25 (meant for 55) wiped the group: too low is still too low.
- World 1's time per tick with a group in an instance: 2.2 to 3.6 ms on average, 25 to 85 ms at worst.
- Real browsers on a local World 1, Ann on a computer and Bea on a phone, each seeing the other and the same champions: queue, ready check, fight, results, next group; Bea joining Ann's group under way in a champion's place; falling and standing up at the gate; walking out and "Return"; a lost connection; leaving; a Paladin healing a champion (425 to 610 of 610); the notice at a gate.
- `agent-logs/group-finder/check.mjs`, brought up to date, passes: two hunters as a quick group, a full group of four across the sea, notices to free hunters.
- A page from before this change on the new World 1, and this page on a World 1 from before it: both queue, are offered a group and go in, without an error. The new page offers no champions there.
- `npm test` on the final code: 4,381 tests, all passed. `npm run test:persistence`: 62 passed (nothing there is changed). `npm run build`: done. `node server/scripts/smoke.mjs`: passed. Browser smoke of the core loop (start, move, evade, attack, falling and standing up): passed.
- With `main` as of #967 merged in (all environment pieces redrawn, the charter): the floors still match, `npm test` 4,489 of 4,489, build, server smoke and the browser smoke again.
- Not checked: a signed-in group on the live site, and a real phone (the phone is a browser made to act as one).
- Pictures: `agent-logs/group-finder/champions-*.jpg`.

## Failures and retries

- 2026-12-27, iteration 1, champions stopped in the Sewers, Tide, Blackrock, Pirate Cove and the great dens. Cause: the search for the way gave up too early, only four foes were looked at, and the ones that hold a ward shut were not put first. One search over the whole floor finds the next foe now, ward-holders and the boss first.
- Same day, iteration 2, ticks of up to 219 ms. Cause: the same searches, run one by one on plain objects. Typed arrays and one search for all brought the worst to 85 ms.
- Same day, iteration 3, champions caught on corners when ticks came slowly, and a boss passed over for good. Cause: steps too long for the corridor, and a foe once given up was never tried again. Long ticks are walked in short steps, and what was passed over is tried again after 45 s.
- 2026-12-27 02:25 UTC, the browser harness stopped with "Cannot read properties of undefined (reading 'page')". Cause: a command sent before that hunter's page was open. It answers "not here yet" now.
- 2026-12-27 02:31 UTC, a heal on a champion mended 0. Cause: the two older faults above. Fixed, and seen to work in the browser.
- 2026-12-27 02:41 UTC, two versions tried at the same time: the second page never opened. Cause: both used the same cache of dependencies. Run one after the other they passed.
- 2026-12-27 02:56 UTC, `npm test`: 5 of 4,381 failed. Two ran a boss on a stand-in for World 1 that had no groups (`fighters()` allows for that now), three pinned source text that this change reworded (Budge Nest, champions in the friends menu, the cap on heals) and were brought up to date.
- 2026-12-27 03:00 UTC, the finder's browser check: "never happened: both see their group". Cause: the check read the visible text of a frame that shows only faces on a small screen. It reads the names themselves now.

## Release

- 2026-12-27: asked for by the owner ("Yes merge publish and deploy"). PR #969. Its checks passed on `1bb83cf0` (`verify`, `test-and-build`, `verify-xp-persistence`).
- 04:06 UTC, first try at the merge refused: "Base branch was modified. Review and try the merge again." (HTTP 405). Cause: #970 (one line in the Shellscuttler's model, and its test) was merged in the same moment. Retry: both together built and passed 296 tests of what they touch. Squash-merged as `a3dab6d9` at 04:07 UTC.
- Site: published at 04:08 UTC (Pages run 52054712228). The live game's code was fetched at 04:13 UTC and holds "Always a group", "Hunters only", "Lead on" and "Stay with me".
- World 1: Render is set to deploy by itself on a merge, but no deploy had started four minutes later, so it was started by hand at 04:11 UTC (`dep-dco8vv5ckfvc73fv6cj0`). Live at 04:13 UTC; `/healthz` shows build `a3dab6d979fe`, and the log up to 04:28 UTC holds no error.
- World 1 production verification passed on the merge commit (run 52054712165, done 04:28 UTC).
- No migration and no Supabase function belongs to this change.
- Not checked on the live site: a signed-in group.
- 04:29 UTC, this note's own pull request (#974), iteration 1: `tests (part 2 of 3)` failed on "forty hunters, half of them waiting, are gone through quickly" with "167 ms" (limit 150). The finder is no slower than before the change (31 ms by the clock, old and new, on an idle machine). Cause: the test read a clock on the wall while other test files ran on the same machine; since #972 others run beside it. With 14 busy programs next to it, it failed here 7 times out of 8, at 156 to 214 ms. Retry: it counts processor time now (`tests/support/work.js`), with the same limit, and so does the test of a hundred hunters. 65 to 68 ms idle, 66 to 74 ms with the 14 programs, 12 passes out of 12.
