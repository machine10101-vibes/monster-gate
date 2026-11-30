import assert from 'node:assert/strict';
import { test } from 'node:test';

/**
 * JS mirror of public.account_progress_regressed after
 * supabase/migrations/20261130235900_account_progress_regressed_ignore_crafted.sql.
 * Crafted-item removals alone never reject.
 */
export function accountProgressRegressed(current, incoming) {
  if (!Array.isArray(current?.roster?.chars) || !Array.isArray(incoming?.roster?.chars)) return false;

  for (const oldChar of current.roster.chars) {
    const oldId = oldChar?.id;
    const oldHunt = oldChar?.hunt;
    if (oldId == null || !oldHunt || typeof oldHunt !== 'object' || Array.isArray(oldHunt)) continue;

    const newChar = incoming.roster.chars.find((c) => c && c.id === oldId);
    if (!newChar) {
      const deleted = Array.isArray(incoming.roster.deleted) ? incoming.roster.deleted : [];
      const tombstone = deleted.find((d) => d && d.id === oldId
        && Number(d.deletedAt || 0) >= Number(oldHunt.savedAt || 0));
      if (!tombstone) return true;
      continue;
    }

    const newHunt = newChar.hunt;
    if (!newHunt || typeof newHunt !== 'object' || Array.isArray(newHunt)) return true;

    const oldXp = oldHunt.xp && typeof oldHunt.xp === 'object' ? oldHunt.xp : {};
    const newXp = newHunt.xp && typeof newHunt.xp === 'object' ? newHunt.xp : {};
    let oldXpTotal = 0;
    let newXpTotal = 0;
    for (const [key, value] of Object.entries(oldXp)) {
      const oldNum = Number(value);
      if (!Number.isFinite(oldNum)) continue;
      oldXpTotal += oldNum;
      const fresh = Number(newXp[key]);
      const newNum = Number.isFinite(fresh) ? fresh : 0;
      if (newNum < oldNum) return true;
    }
    for (const value of Object.values(newXp)) {
      const n = Number(value);
      if (Number.isFinite(n)) newXpTotal += n;
    }
    if (newXpTotal + 0.05 < oldXpTotal) return true;

    const oldKills = oldHunt.kills && typeof oldHunt.kills === 'object' ? oldHunt.kills : {};
    const newKills = newHunt.kills && typeof newHunt.kills === 'object' ? newHunt.kills : {};
    for (const [key, value] of Object.entries(oldKills)) {
      const oldNum = Number(value);
      if (!Number.isFinite(oldNum)) continue;
      const fresh = Number(newKills[key]);
      const newNum = Number.isFinite(fresh) ? fresh : 0;
      if (newNum < oldNum) return true;
    }

    const oldRank = Number(oldHunt.hunter?.rank);
    const newRank = Number(newHunt.hunter?.rank);
    const oldRankN = Number.isFinite(oldRank) ? oldRank : 0;
    const newRankN = Number.isFinite(newRank) ? newRank : 0;
    if (newRankN < oldRankN) return true;

    const oldClass = oldHunt.skills?.classId ? String(oldHunt.skills.classId) : '';
    if (oldClass && String(newHunt.skills?.classId || '') !== oldClass) return true;

    const oldLearned = oldHunt.skills?.learned && typeof oldHunt.skills.learned === 'object'
      ? oldHunt.skills.learned : {};
    const newLearned = newHunt.skills?.learned && typeof newHunt.skills.learned === 'object'
      ? newHunt.skills.learned : {};
    for (const [key, value] of Object.entries(oldLearned)) {
      if (value === true && newLearned[key] !== true) return true;
    }

    const oldPortals = Array.isArray(oldHunt.portals) ? oldHunt.portals : [];
    const newPortals = Array.isArray(newHunt.portals) ? newHunt.portals : [];
    for (const id of oldPortals) {
      if (!newPortals.includes(id)) return true;
    }

    const oldDone = doneQuestCount(oldHunt);
    const newDone = doneQuestCount(newHunt);
    if (newDone < oldDone) return true;

    const oldMarks = progressMarks(oldHunt, oldDone, oldRankN);
    const newMarks = progressMarks(newHunt, newDone, newRankN);
    if (oldMarks >= 4 && newMarks * 2 <= oldMarks) return true;
  }

  return false;
}

function doneQuestCount(hunt) {
  const quests = hunt?.journal?.quests;
  if (!quests || typeof quests !== 'object') return 0;
  let n = 0;
  for (const row of Object.values(quests)) {
    if (row && (row.done === true || row.done === 'true')) n += 1;
  }
  return n;
}

function progressMarks(hunt, done, rank) {
  let n = 0;
  const xp = hunt?.xp;
  if (xp && typeof xp === 'object') {
    for (const value of Object.values(xp)) if (Number(value) > 0) n += 1;
  }
  const kills = hunt?.kills;
  if (kills && typeof kills === 'object') {
    for (const value of Object.values(kills)) if (Number(value) > 0) n += 1;
  }
  const learned = hunt?.skills?.learned;
  if (learned && typeof learned === 'object') {
    for (const value of Object.values(learned)) if (value === true) n += 1;
  }
  n += done;
  if (Array.isArray(hunt?.portals)) n += hunt.portals.length;
  if (rank > 0) n += 1;
  return n;
}

const copperSet = {
  knife: true,
  copperhelm: true,
  copperchest: true,
  copperarms: true,
  copperlegs: true,
  copperboots: true,
  coppershield: true,
  coppersword: true,
};

function huntSave(hunt) {
  return {
    savedAt: hunt.savedAt || 1,
    roster: {
      v: 1,
      last: 'c1',
      deleted: hunt.deleted || [],
      chars: [{
        id: 'c1',
        name: 'Arden',
        look: {},
        createdAt: 1,
        playedAt: 1,
        hunt,
      }],
    },
  };
}

test('selling 7 copper pieces while rank goes up is accepted', () => {
  const current = huntSave({
    savedAt: 100,
    xp: { mining: 5000, strength: 80 },
    hunter: { rank: 4 },
    crafted: copperSet,
    kills: { chicken: 3 },
    skills: { classId: 'warrior', learned: { fortify: true } },
    portals: ['greyrock'],
    journal: { quests: { restless: { done: true } } },
  });
  const incoming = huntSave({
    savedAt: 200,
    xp: { mining: 5017.5, strength: 80 },
    hunter: { rank: 6 },
    crafted: { knife: true },
    kills: { chicken: 3 },
    skills: { classId: 'warrior', learned: { fortify: true } },
    portals: ['greyrock'],
    journal: { quests: { restless: { done: true } } },
  });
  assert.equal(accountProgressRegressed(current, incoming), false);
});

test('an XP wipe is rejected', () => {
  const current = huntSave({
    savedAt: 100,
    xp: { mining: 5000, strength: 80 },
    hunter: { rank: 4 },
    crafted: copperSet,
  });
  const incoming = huntSave({
    savedAt: 200,
    xp: {},
    hunter: { rank: 4 },
    crafted: copperSet,
  });
  assert.equal(accountProgressRegressed(current, incoming), true);
});

test('rank going down is rejected', () => {
  const current = huntSave({ savedAt: 100, hunter: { rank: 6 }, xp: { mining: 10 } });
  const incoming = huntSave({ savedAt: 200, hunter: { rank: 4 }, xp: { mining: 10 } });
  assert.equal(accountProgressRegressed(current, incoming), true);
});

test('removing three or more crafted items alone is accepted', () => {
  const current = huntSave({
    savedAt: 100,
    xp: { mining: 17.5 },
    hunter: { rank: 4 },
    crafted: copperSet,
  });
  const incoming = huntSave({
    savedAt: 200,
    xp: { mining: 17.5 },
    hunter: { rank: 4 },
    crafted: { knife: true },
  });
  assert.equal(accountProgressRegressed(current, incoming), false);
});

test('emptying most progression markers is rejected', () => {
  const current = huntSave({
    savedAt: 100,
    xp: { mining: 5000, strength: 80, woodcutting: 40 },
    hunter: { rank: 4 },
    kills: { chicken: 8, slime: 2 },
    skills: { classId: 'warrior', learned: { fortify: true, shieldbash: true } },
    portals: ['greyrock', 'brookside'],
    journal: { quests: { restless: { done: true } } },
    crafted: copperSet,
  });
  const incoming = huntSave({
    savedAt: 200,
    xp: {},
    hunter: { rank: 0 },
    kills: {},
    skills: { classId: 'warrior', learned: { fortify: true, shieldbash: true } },
    portals: ['greyrock', 'brookside'],
    journal: { quests: { restless: { done: true } } },
    crafted: copperSet,
  });
  assert.equal(accountProgressRegressed(current, incoming), true);
});
