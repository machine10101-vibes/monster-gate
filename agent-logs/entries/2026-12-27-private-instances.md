# Every party has its instances to itself

Request: "We need to make each instance individual for example if a single player walks into a instance it should be
their own instance so other single players when they walk in get their own instance the only way players can play an
instance together as if they are in the same party".

## Why it was shared

All 29 instances are fixed places in the one world. World 1 kept one set of monsters for each, and whoever stood there saw
everybody else who did, fought the same boss, and waited for the same boss to come back.

## What changed

World 1 (`server/denCopies.js`, new):

- A hunter with no party who walks into an instance has it to themselves. Hunters of one party, or of one Group Finder
  group, are in it together, whoever goes in first. Nobody else is ever in there: no other hunters, monsters, champions,
  campfires, dropped items, ore, or chat of the place.
- All copies stand on the same ground. What keeps them apart is one mark, `denCopy`, on hunters, monsters, rocks, fires and
  dropped items, checked in the one rule for who sees whom (`inAoi`) and wherever blows, boss attacks, loot, healing,
  trade, inspecting and gathering are judged. The first party in uses the world's own monsters; further copies are made
  when needed, with ids of their own (`yetiking_0@d7`).
- A party made while two hunters are inside puts them together (the leader's copy, or that of their Group Finder group).
  Whoever leaves the party inside goes on alone from the very same state: what was felled stays felled.
- Going out and in again gives no fresh boss, alone, by way of an idle friend in the party, or by queueing again: a
  hunter's copy is kept while anything in it is still to come back, and three minutes after they left at the least. A
  dropped connection comes back to the same one.
- A party gets the copy one of them knows if its boss is up; if somebody in it has not been in there, a new one.
- Group Finder: a group has its own copy from the moment it is made. The board says whether the boss is up for the hunter
  who looks, not for the world. "Where next" goes by the same.
- An instance no longer counts towards the 150 hunters an area takes.
- What the guild master adds, removes or retunes in an instance changes in every copy.
- The fishing charter and everything outside the 29 instances is shared as before.

The page (`src/net/mmo.js`): says whose the instance is on the way in ("you have it to yourself. Only your party can join
you."), and when a hunter is put with their party or parts from it. The models on screen are kept when the copy changes.

## Saves

Nothing about saves, inventories or records changed. No migration.

