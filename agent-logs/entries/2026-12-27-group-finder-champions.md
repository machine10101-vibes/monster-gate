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
