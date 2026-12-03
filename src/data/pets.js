/**
 * Ranger pets. The wolf is every ranger's first companion; the stable master in Gilantre tames the others once the
 * hunter is level enough and pays for their keep. The pet a ranger has made active answers Call Pet.
 *
 * bite: damage multiplier, hp: how much punishment it shrugs off, speed: run speed multiplier,
 * pounce: its special attack (the pet bar's button).
 */
export const PETS = {
  wolf: {
    id: 'wolf',
    name: 'Grey Wolf',
    level: 1,
    gold: 0,
    bite: 1,
    biteGap: 1,
    speed: 1,
    tough: 1,
    pounce: { name: 'Pounce', power: 1, stun: 0.5 },
    blurb: 'Loyal and quick to learn. Bites steadily and pounces on whatever you mark.',
  },
  boar: {
    id: 'boar',
    name: 'Tusked Boar',
    level: 8,
    gold: 350,
    bite: 1.15,
    biteGap: 1.25,
    speed: 0.85,
    tough: 1.6,
    pounce: { name: 'Gore', power: 1.4, stun: 0.9 },
    blurb: 'Slow, stubborn, and very hard to put down. Its gore charge knocks foes off their feet.',
  },
  cheetah: {
    id: 'cheetah',
    name: 'Plains Cheetah',
    level: 16,
    gold: 900,
    bite: 1.3,
    biteGap: 0.7,
    speed: 1.45,
    tough: 0.8,
    pounce: { name: 'Sprint Strike', power: 1.2, stun: 0.3 },
    blurb: 'The fastest thing on four legs. Fragile, but it strikes again and again before a foe can turn.',
  },
};

export const PET_ORDER = ['wolf', 'boar', 'cheetah'];

/** The ranger's pets as saved: owned kinds (the wolf always) and the active one. */
export function normalizePets(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const owned = ['wolf'];
  if (Array.isArray(src.owned)) for (const id of src.owned) if (PETS[id] && !owned.includes(id)) owned.push(id);
  const active = owned.includes(src.active) ? src.active : 'wolf';
  return { owned: PET_ORDER.filter((id) => owned.includes(id)), active };
}
