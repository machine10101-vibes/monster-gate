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
    cam: { clear: 1, spread: 0.45, narrow: 1.3, x: 72, z: 40, yaw: 0.3, pitch: 0.24, dist: 22, lift: 2.2, sway: 0.3 }, hour: 19.4,
  },
  {
    id: 'hunt', rail: 'Classes', kicker: 'Four ways to fight',
    title: 'Pick a class. Learn its skills.',
    text: 'Warrior, Ranger, Mage or Paladin: each with its own weapons, resource and skill tree. Dodge, combo, cast.',
    points: ['Action combat with evades and combos', 'Dozens of skills to train', 'Talents that reshape each class'],
    chips: [['warrior', 'Warrior'], ['ranger', 'Ranger'], ['mage', 'Mage'], ['paladin', 'Paladin']],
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
    cam: { clear: 1, x: 90, z: 116, yaw: 0.45, pitch: 0.5, dist: 23, lift: 2.6, sway: 0.25 }, hour: 18.6,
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
    text: 'Sign up alone or with your team and fight other hunters in the ring at Gilantre.',
    points: ['1v1, 2v2 and 3v3 brackets', 'Sign up at the Colosseum board', 'Fight alone or beside your friends'],
    chips: [['1v1', '1v1'], ['2v2', '2v2'], ['3v3', '3v3']],
    action: 'Sound the horn',
    cam: { x: 446, z: 130, yaw: 0.2, pitch: 0.3, dist: 20, narrow: 1.3, lift: 1.4, sway: 0.5 }, hour: 12.5,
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

/** Links that mean "take me to sign-in": the tour steps aside for them. */
const DEEP_PARAMS = ['reset', 'handoff', 'code', 'token', 'token_hash', 'type', 'error', 'error_code', 'world', 'tour'];

/**
 * Whether the tour greets this visit. Not after the visitor already entered in this tab, not on #login, and not
 * on a link that carries sign-in or recovery state (a password reset, a wallet handoff, an auth error).
 */
export function shouldShowShowcase({ search = '', hash = '', seen = false } = {}) {
  const q = new URLSearchParams(String(search).replace(/^\?/, ''));
  if (q.get('tour') === '1' || q.has('scene')) return true;
  if (seen) return false;
  const h = String(hash || '');
  if (/^#login\b/.test(h) || /access_token=|refresh_token=|error=|type=recovery/.test(h)) return false;
  return !DEEP_PARAMS.some((k) => q.has(k));
}
