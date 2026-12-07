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
  { id: 'deeps', name: 'The Durnhal Deeps', level: 150, landing: 'deeps-in' },
  { id: 'sewers', name: 'The Falenstine Sewers', level: 80, landing: 'sewers-in' },
  { id: 'deepmine', name: 'The Copperhold Deep Mine', level: 60, landing: 'deepmine-in' },
  { id: 'volcano', name: 'Volcano Den', level: 200, landing: 'volcano-in' },
  { id: 'ice', name: 'The Frozen Throne', level: 200, landing: 'ice-in' },
  { id: 'varkarn', name: 'The Ironhide Hollow', level: 160, landing: 'varkarn-in' },
  { id: 'morrowgaunt', name: 'The Antlered Barrow', level: 170, landing: 'morrowgaunt-in' },
  { id: 'bellwarden', name: 'The Sunken Belfry', level: 180, landing: 'belfry-in' },
  { id: 'velthra', name: 'The Briarheart Hollow', level: 180, landing: 'velthra-in' },
  { id: 'skyrend', name: 'The Thunderhold Aerie', level: 190, landing: 'skyrend-in' },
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

/**
 * Fill one group the way a dungeon queue does: the tank who has waited longest
 * picks the first selected instance that also has a healer and two damage dealers.
 * Everyone in the group listed that instance. Returns null when nobody can fill.
 */
export function matchFinderGroup(entries) {
  const list = (entries || []).filter((e) => e && cleanFinderRole(e.role) && e.instances?.length);
  const tanks = list.filter((e) => e.role === 'tank').sort((a, b) => a.queuedAt - b.queuedAt);
  for (const tank of tanks) {
    for (const instance of tank.instances) {
      const healers = list.filter((e) => e.role === 'healer' && e.instances.includes(instance))
        .sort((a, b) => a.queuedAt - b.queuedAt);
      const dps = list.filter((e) => e.role === 'dps' && e.instances.includes(instance))
        .sort((a, b) => a.queuedAt - b.queuedAt);
      if (healers.length < FINDER_SLOTS.healer || dps.length < FINDER_SLOTS.dps) continue;
      const chosen = [
        tank,
        ...healers.slice(0, FINDER_SLOTS.healer),
        ...dps.slice(0, FINDER_SLOTS.dps),
      ];
      const ids = new Set(chosen.map((e) => e.id));
      if (ids.size !== chosen.length) continue;
      return { instance, members: chosen };
    }
  }
  return null;
}
