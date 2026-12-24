/**
 * The landing tour's scenes, as plain data, and the small rules about when the tour greets a visit.
 * No three.js here, so node tests can read it.
 *
 * cam: where the camera looks (x, z on the Oakhollow map), from which side (yaw), how steeply (pitch), how far
 * (dist), how high above the ground the focus sits (lift). hour is the time of day the scene is lit at.
 */
export const SCENES = [
  {
    id: 'gate', rail: 'The Gate', kicker: 'It has opened',
    title: 'Monsters are coming through the Gate.',
    text: 'A red rift stands north of Oakhollow, and everything on the far side wants out. Hunters hold the line.',
    points: ['One shared online world', 'Up to 40 hunters at once', 'Plays in your browser, phone or desktop'],
    action: 'Open the Gate',
    // From the south-east, a little higher and well back, so the whole Gate stands clear of the trees that crowd
    // the road in front of it (the old view looked straight through them from the south).
    cam: { narrow: 1.22, x: 72, z: 35, yaw: 0.8, pitch: 0.3, dist: 28, lift: 5.5, sway: 0.16 }, hour: 19.4,
  },
  {
    id: 'hunt', rail: 'Classes', kicker: 'Five ways to fight',
    title: 'Pick a class. Learn its skills.',
    text: 'Warrior, Ranger, Mage, Paladin or Rogue: each with its own weapons, resource and skill tree. Dodge, combo, cast.',
    points: ['Action combat with evades and combos', 'Dozens of skills to train', 'Talents that reshape each class'],
    chips: [['warrior', 'Warrior'], ['ranger', 'Ranger'], ['mage', 'Mage'], ['paladin', 'Paladin'], ['rogue', 'Rogue']],
    action: 'Cast a skill',
    cam: { clear: 1, narrow: 2, x: 72, z: 120, yaw: 0.15, pitch: 0.2, dist: 10, lift: 1.3, sway: 0.35 }, hour: 13,
  },
  {
    id: 'boss', rail: 'Bosses', kicker: 'Bring a party',
    title: 'Some monsters need more than one hunter.',
    text: 'Dragons that take to the air, a yeti king in his ice den, a wyrm asleep in a volcano. Each drops gear nothing else does.',
    points: ['Party up with friends', 'Boss dens with their own mechanics', 'Rare drops, capes and legendary weapons'],
    chips: [['darksycle', 'Darksycle'], ['volcanum', 'Volcanum'], ['yeti', 'Yeti King'], ['budge', 'Giant Budge']],
    action: 'Provoke the boss',
    cam: { clear: 1, x: 90, z: 116, yaw: 0.45, pitch: 0.55, dist: 27, lift: 3.4, sway: 0.25 }, hour: 18.6,
  },
  {
    id: 'gather', rail: 'Skills', kicker: 'A living economy',
    title: 'Mine it. Chop it. Catch it. Forge it.',
    text: 'Every tool is a real item you earn or smith. Better metal works faster, from copper all the way to dragonite.',
    points: ['Mining, woodcutting, fishing and smithing', 'Nine metals to smelt and forge', 'Cook what you catch'],
    chips: [['mine', 'Mine'], ['chop', 'Chop'], ['fish', 'Fish']],
    action: 'Upgrade the tool',
    cam: { x: 98, z: 66, yaw: 0.4, pitch: 0.3, dist: 9, lift: 1.2, sway: 0.3 }, hour: 8.4,
  },
  {
    id: 'armory', rail: 'Gear', kicker: 'Wear your victories',
    title: 'Hundreds of pieces. All of it shows.',
    text: 'Plate, leather and cloth for every class, capes from boss dens, and legendary blades with names of their own.',
    points: ['Every piece drawn on your hunter', 'Boss sets and smithed sets', 'Enchantments and legendary weapons'],
    chips: [['dragonite', 'Dragonite'], ['rune', 'Rune'], ['volcanum', 'Volcanum'], ['yeti', 'Yeti'], ['dusk', 'Gloomweave'], ['tide', 'Tidescale']],
    action: 'Next weapon',
    cam: { clear: 1, x: 72, z: 121, yaw: -0.9, pitch: 0.12, dist: 6.4, lift: 1.25, sway: 0.4 }, hour: 16.2,
  },
  {
    id: 'arena', rail: 'Colosseum', kicker: 'Hunter against hunter',
    title: 'Settle it in the Colosseum.',
    text: 'Sign up alone or with your team and fight other hunters in one of five coliseums, drawn at random.',
    points: ['1v1, 2v2 and 3v3 matches', 'Five coliseums, each its own ground', 'Win Combat Points and rise in rank'],
    chips: [['1v1', '1v1'], ['2v2', '2v2'], ['3v3', '3v3']],
    action: 'Sound the horn',
    // Before the Champion's statue, from inside the wall (19.7 m out), and clear of the columns as the camera sways.
    cam: { x: 446, z: 130, yaw: 0.2, pitch: 0.34, dist: 13, narrow: 1.05, lift: 1.4, sway: 0.4 }, hour: 12.5,
  },
  {
    id: 'beta', rail: 'Beta', kicker: 'The hunt begins',
    title: 'Beta is coming soon.',
    text: 'Make your account now and your hunter will be waiting when the Gate opens for everyone.',
    points: ['Plays right in your browser', 'Your progress saves to your account', 'New lands, bosses and gear on the way'],
    action: 'Light the sky',
    cam: { x: 72, z: 72, yaw: 0.6, pitch: 0.52, dist: 44, narrow: 1.1, lift: 4, sway: 0, spin: 0.045 }, hour: 19.8,
  },
];

/** Seconds a scene holds before the tour moves on by itself, and how long a visitor's touch pauses that. */
export const AUTO_ADVANCE_S = 16;
export const IDLE_RESUME_S = 24;
/** Longest the red flash that covers a far cut may stay up, in tour seconds, before it is lifted anyway. */
export const VEIL_MAX_S = 3;

/**
 * One frame of the tour's auto-advance. hold is how long the scene has been shown, idle how long since the visitor
 * touched anything, veiled whether the red flash of a far cut is up and veilFor for how long.
 * Returns the new hold, whether to move on to the next scene now, and whether to lift a flash left up too long.
 * The hold restarts the moment the tour moves on: a far cut lands 380 ms later, and a hold still full until then
 * asked for the next scene again every frame, which restarted the cut each time so the red flash never lifted.
 */
export function tourTick({ hold, idle, step, reduced = false, veiled = false, veilFor = 0 }) {
  const liftVeil = !!veiled && veilFor > VEIL_MAX_S;
  const covered = !!veiled && !liftVeil;
  let h = Number(hold) || 0;
  if (!reduced && idle > 1.5 && !covered) h += step;
  if (idle < 1.5 && h > AUTO_ADVANCE_S - 3) h = Math.max(0, AUTO_ADVANCE_S - IDLE_RESUME_S);
  const advance = h >= AUTO_ADVANCE_S && !covered;
  return { hold: advance ? 0 : h, advance, liftVeil };
}

export function wrapIndex(i, n) {
  return ((Math.trunc(Number(i) || 0) % n) + n) % n;
}

/** A scene by its 1-based number or its id (the ?scene= debug jump); null for anything else. */
export function sceneIndex(v) {
  if (v == null || v === '') return null;
  const byId = SCENES.findIndex((s) => s.id === v);
  if (byId >= 0) return byId;
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= SCENES.length ? n - 1 : null;
}

/**
 * Whether the tour opens on this load. It is the landing page's hero, shown in a frame of the game
 * (/play/?embed=tour); the game's own page goes straight to the login card. ?tour=1 or ?scene=N open it there
 * too, for review.
 */
export function shouldShowShowcase({ search = '', embedded = false } = {}) {
  const q = new URLSearchParams(String(search).replace(/^\?/, ''));
  if (q.get('tour') === '0') return false;
  return !!embedded || q.get('tour') === '1' || q.has('scene');
}
