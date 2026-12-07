// Group Finder instances. Each id is the den's kind (src/world dens), so a formed
// party can walk into that den. `landing` is the fixed gate spot the server already
// accepts (src/data/portals.js DEN_LANDINGS). Level is the suggested level, shown
// on the list; the queue does not refuse a hunter who is under it.

export const FINDER_ROLES = ['tank', 'healer', 'dps'];
export const FINDER_ROLE_LABEL = { tank: 'Tank', healer: 'Healer', dps: 'Damage' };
/** One tank, one healer, two damage dealers. A party holds four. */
export const FINDER_SLOTS = { tank: 1, healer: 1, dps: 2 };
export const FINDER_PROPOSAL_MS = 40_000;
export const FINDER_DESERTER_MS = 5 * 60_000;

export const FINDER_INSTANCES = [
  { id: 'darksycle', name: 'Darksycle Den', level: 7, landing: 'darksycle-in' },
  { id: 'budge', name: 'The Budge Nest', level: 15, landing: 'budge-in' },
  { id: 'tide', name: 'The Drowned Grotto', level: 40, landing: 'tide-in' },
  { id: 'deepmine', name: 'The Copperhold Deep Mine', level: 60, landing: 'deepmine-in' },
  { id: 'sewers', name: 'The Falenstine Sewers', level: 80, landing: 'sewers-in' },
  { id: 'deeps', name: 'The Durnhal Deeps', level: 150, landing: 'deeps-in' },
  { id: 'varkarn', name: 'The Ironhide Hollow', level: 160, landing: 'varkarn-in' },
  { id: 'morrowgaunt', name: 'The Antlered Barrow', level: 170, landing: 'morrowgaunt-in' },
  { id: 'bellwarden', name: 'The Sunken Belfry', level: 180, landing: 'belfry-in' },
  { id: 'velthra', name: 'The Briarheart Hollow', level: 180, landing: 'velthra-in' },
  { id: 'skyrend', name: 'The Thunderhold Aerie', level: 190, landing: 'skyrend-in' },
  { id: 'volcano', name: 'Volcano Den', level: 200, landing: 'volcano-in' },
  { id: 'ice', name: 'The Frozen Throne', level: 200, landing: 'ice-in' },
  { id: 'quagmaw', name: 'The Drowned Fen', level: 200, landing: 'quagmaw-in' },
  { id: 'grimthresh', name: 'The Last Sheaf', level: 210, landing: 'sheaf-in' },
];

const BY_ID = new Map(FINDER_INSTANCES.map((d) => [d.id, d]));

export function finderInstance(id) {
  return BY_ID.get(id) || null;
}

export function cleanFinderRole(role) {
  return FINDER_ROLES.includes(role) ? role : null;
}

/** Keep only real instance ids, in catalog order, with no duplicates. */
export function cleanFinderInstances(ids) {
  const want = new Set(Array.isArray(ids) ? ids : []);
  return FINDER_INSTANCES.filter((d) => want.has(d.id)).map((d) => d.id);
}

const ROLE_RANK = { tank: 0, healer: 1, dps: 2 };

/**
 * Fill one group the way a dungeon queue does. The hunter who has waited longest
 * picks the first selected instance that can also fill the other roles. The tank
 * leads. Everyone in the group listed that instance. Returns null when nobody can fill.
 */
export function matchFinderGroup(entries) {
  const list = (entries || []).filter((e) => e && e.id && cleanFinderRole(e.role) && e.instances?.length);
  const waiting = [...list].sort((a, b) => a.queuedAt - b.queuedAt || String(a.id).localeCompare(String(b.id)));
  for (const anchor of waiting) {
    for (const instance of anchor.instances) {
      const pool = list.filter((e) => e.instances.includes(instance));
      const take = (role, n) => pool
        .filter((e) => e.role === role)
        .sort((a, b) => a.queuedAt - b.queuedAt || String(a.id).localeCompare(String(b.id)))
        .slice(0, n);
      const tanks = take('tank', FINDER_SLOTS.tank);
      const healers = take('healer', FINDER_SLOTS.healer);
      const dps = take('dps', FINDER_SLOTS.dps);
      if (tanks.length < FINDER_SLOTS.tank || healers.length < FINDER_SLOTS.healer || dps.length < FINDER_SLOTS.dps) continue;
      const chosen = [...tanks, ...healers, ...dps];
      if (!chosen.some((e) => e.id === anchor.id)) continue;
      const ids = new Set(chosen.map((e) => e.id));
      if (ids.size !== chosen.length) continue;
      chosen.sort((a, b) => ROLE_RANK[a.role] - ROLE_RANK[b.role] || a.queuedAt - b.queuedAt);
      return { instance, members: chosen };
    }
  }
  return null;
}
