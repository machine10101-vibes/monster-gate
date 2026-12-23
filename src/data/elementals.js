/**
 * The Mage's elementals. Summon Elemental calls one for a short while; which one answers follows the talent tree the
 * mage has put the most points in: Fire, Ice or Lightning. Each has a basic attack it uses on its own and three skills
 * of its own on the elemental bar.
 *
 * Every attack here: dur how long its body is busy (s), beats the moments in it where something happens (s), range how
 * far off it may stand from its foe, power damage before the mage's own spell damage and talents, cd seconds between uses.
 */
export const ELEMENTALS = {
  magma: {
    id: 'magma',
    path: 'fire',
    name: 'Magma Elemental',
    color: '#ff6a2a',
    speed: 7.6,
    blurb: 'Basalt plates around a molten heart. It wades in and breaks things.',
    basic: { id: 'moltenfist', name: 'Molten Fist', desc: 'A burning punch.', dur: 0.8, beats: [0.36], range: 1.5, gap: 1.15, power: 5, burn: 3 },
    skills: [
      { id: 'volcanicslam', name: 'Volcanic Slam', desc: 'Leaps onto its foe and splits the ground. Stuns and burns everything it lands on.', cd: 9, dur: 1.25, beats: [0.28, 0.74], range: 10, power: 11, radius: 3, stun: 0.8, burn: 4 },
      { id: 'magmabomb', name: 'Magma Bomb', desc: 'Tears a boulder out of the ground and hurls it. It bursts and leaves a pool of lava for 4 seconds.', cd: 11, dur: 1.3, beats: [0.3, 0.68], range: 13, power: 10, radius: 2.5, burn: 4, pool: 4, dps: 2 },
      { id: 'livingfurnace', name: 'Living Furnace', desc: 'Its heart blazes for 6 seconds. It punches twice as fast and burns every foe close to it.', cd: 20, dur: 1.1, beats: [0.42], range: 99, self: true, power: 6, radius: 3.2, burn: 4, buff: 6, dps: 2 },
    ],
  },
  frost: {
    id: 'frost',
    path: 'ice',
    name: 'Frost Elemental',
    color: '#8fd4ff',
    speed: 7.2,
    blurb: 'A crowned sentinel of living ice. It keeps its distance and stops foes where they stand.',
    basic: { id: 'icelance', name: 'Ice Lance', desc: 'A thrown shard that slows.', dur: 0.85, beats: [0.4], range: 9, gap: 1.35, power: 5, slow: 1.6, flight: 24 },
    skills: [
      { id: 'glacialspikes', name: 'Glacial Spikes', desc: 'Drives its lance into the ground. A line of ice spikes tears through every foe in the way.', cd: 8, dur: 1.15, beats: [0.46], range: 10, power: 11, width: 1.3, reach: 11, slow: 3 },
      { id: 'crystalprison', name: 'Crystal Prison', desc: 'Locks its foe in a block of ice for 2 seconds, then shatters it.', cd: 14, dur: 1.05, beats: [0.5], range: 11, power: 12, stun: 2.1, radius: 1.8 },
      { id: 'whiteout', name: 'Whiteout', desc: 'A blizzard howls around its foe for 5 seconds, hurting and slowing all inside.', cd: 18, dur: 1.2, beats: [0.55], range: 11, power: 4, radius: 3.4, storm: 5, dps: 3 },
    ],
  },
  storm: {
    id: 'storm',
    path: 'lightning',
    name: 'Storm Elemental',
    color: '#8fe8ff',
    speed: 8.6,
    blurb: 'A thunderhead with fists. Quick, restless, and never in one place for long.',
    basic: { id: 'arcbolt', name: 'Arc Bolt', desc: 'Lightning that leaps on to a second foe.', dur: 0.62, beats: [0.28], range: 8.5, gap: 1.0, power: 4, jump: 4.5 },
    skills: [
      { id: 'thunderdash', name: 'Thunder Dash', desc: 'Becomes lightning, strikes through every foe in its path and stuns them.', cd: 8, dur: 0.95, beats: [0.24, 0.42], range: 10, power: 11, width: 1.2, stun: 0.7 },
      { id: 'balllightning', name: 'Ball Lightning', desc: 'Looses a slow orb that shocks everything near it for 3 seconds.', cd: 11, dur: 1.0, beats: [0.46], range: 11, power: 3, radius: 2.8, orb: 3 },
      { id: 'eyeofthestorm', name: 'Eye of the Storm', desc: 'Five bolts fall from the sky, one after another, on the foes around it.', cd: 18, dur: 1.75, beats: [0.4, 0.6, 0.8, 1.0, 1.2], range: 11, power: 9, radius: 9, stun: 0.4 },
    ],
  },
};

export const ELEMENTAL_ORDER = ['magma', 'frost', 'storm'];
const BY_PATH = Object.fromEntries(Object.values(ELEMENTALS).map((e) => [e.path, e.id]));

/** An elemental's attack by number: 0 its basic attack, 1 to 3 its skills. */
export function elementalAttack(kind, n) {
  const e = ELEMENTALS[kind];
  return (n === 0 ? e?.basic : e?.skills[n - 1]) || null;
}

/** Points a hunter has in each of a class's talent trees: { fire: 5, ice: 0, lightning: 2 }. */
export function pathPoints(cls, learned) {
  const out = {};
  for (const path of cls?.paths || []) out[path.id] = path.skills.reduce((n, s) => n + (Number(learned?.[s.id]) || 0) * (s.cost || 1), 0);
  return out;
}

/** The elemental that answers a mage: the one of their deepest talent tree. A tie, or no points yet, goes to the first tree. */
export function elementalOf(cls, learned) {
  const points = pathPoints(cls, learned);
  let best = null;
  for (const path of cls?.paths || []) if (BY_PATH[path.id] && (best === null || points[path.id] > points[best])) best = path.id;
  return BY_PATH[best] || 'magma';
}
