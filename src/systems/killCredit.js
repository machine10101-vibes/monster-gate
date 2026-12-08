/**
 * A shared monster's death is told to everyone who can see it. The quest and the bounty
 * belong to the hunter who struck the last blow, and to the party standing with them.
 * A fainted hunter takes neither.
 */
export function killCreditsHunter({ selfId, partyMemberIds = [], attackerId, dead = false, serverKill = false }) {
  if (dead) return false;
  if (!serverKill) return true;
  if (!selfId || !attackerId) return false;
  if (attackerId === selfId) return true;
  const party = partyMemberIds || [];
  return party.includes(selfId) && party.includes(attackerId);
}
