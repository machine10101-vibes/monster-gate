/**
 * Raids: the instances made for ten hunters or more at a time. They are Gidra's three (src/data/gidraDens.js), and what sets them apart from every
 * other instance is here, for the client and the World 1 server alike.
 *
 *   A party holds four. Its leader can make a raid group of it, which holds RAID_MAX, and go back to a party once four or fewer are left.
 *   The Group Finder sends ten into a raid: two who hold the front, two who mend and six who bring it down.
 *   A raid's bosses are made for ten. Each hunter over that adds to their health, as they are found at the start of a fight.
 */
export const RAID_IDS = ['prismvault', 'jadecourt', 'bonechoir'];
const IDS = new Set(RAID_IDS);
export const isRaid = (id) => IDS.has(id);

export const RAID_MAX = 20;
export const RAID_SIZE = 10;
export const RAID_SLOTS = { tank: 2, healer: 2, dps: 6 };

/** How much health a raid's monsters have with so many hunters in there, against what their rows say. Fewer than ten are let off nothing. */
export const RAID_MORE = 0.085;
export const raidHealth = (hunters) => 1 + RAID_MORE * Math.max(0, Math.min(RAID_MAX, Math.floor(hunters) || 0) - RAID_SIZE);
/** A raid's bosses are measured on what ten hunters do with all they have learned, which a champion of the Group Finder does not have: in there each blow of theirs counts for so many. */
export const RAID_STAND_IN = 6;
