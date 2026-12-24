/**
 * The two great instances of Casindora, the largest there are: ten bosses in each, nine lieutenants and a lord
 * (src/data/greatBosses.js), a maze, narrow ways over water and nothing, side rooms, and something on guard in all of it.
 *
 *   Castle Hollowmere   under the lake it made, by the Drowned Road on Hollowmere's south shore
 *   The Loomdeep        under the Temple of the Vine, by the Silent Well in the western jungle
 *
 * Rows of CAS_DENS (src/data/casindoraDens.js), which says how a den is laid out. Both turn round one middle hall:
 *
 *   the way in, and the first boss or the maze and the two bosses either side of it
 *   the middle hall and its boss, whose fall opens a wing to the west and a wing to the east, two bosses in each
 *   the way north, shut until the last boss of both wings is down, the ninth boss, and the lord
 */

/** How long a hall's host waits, in seconds, once all of it is down: long enough to go round both wings. */
export const GREAT_CREW_RESPAWN = 1200;
/** How long the guards of the ways between wait. */
export const GREAT_GUARD_RESPAWN = 300;
/** How long a lord waits. */
export const GREAT_LORD_RESPAWN = 420;

/* Posts are [type, room, turn, out, host]; a host falls and returns together. */
const thrall = (room, turn, out, host) => ['courtthrall', room, turn, out, host];
const acolyte = (room, turn, out, host) => ['bloodacolyte', room, turn, out, host];
const husk = (room, turn, out, host) => ['gravehusk', room, turn, out, host];
const silkling = (room, turn, out, host) => ['silkling', room, turn, out, host];
const guard = (room, turn, out, host) => ['hiveguard', room, turn, out, host];
const caller = (room, turn, out, host) => ['mothcaller', room, turn, out, host];

export const HOLLOWMERE_DEN = {
  kind: 'hollowmere',
  name: 'Castle Hollowmere',
  banner: ['Under Hollowmere', 'Castle Hollowmere'],
  area: 'The Drowned Road',
  areaBanner: ['Hollowmere', 'The Drowned Road'],
  hint: 'Castle Hollowmere — Duke Valdric Corvane holds court here, where the sun has not come up in three hundred years. Ten bosses. For parties of level 96 and up. Walk into the gate to go down.',
  enterNote: 'Nine of the Duke\'s court stand between you and his throne. Each barred gate opens when the host that keeps it is down. Past the great hall, both wings must fall before the chapel doors will.',
  theme: 'cave',
  hewn: true,
  ox: 5000,
  oz: 1200,
  w: 300,
  d: 442,
  wall: 8,
  // The baths, and the moat's colour (src/world/casindoraDens.js buildFluids).
  fluid: 'gore',
  rooms: [
    { id: 'door', name: 'The Drowned Gatehouse', x: 150, z: 428, r: 8, box: [9, 8], h: 2.0, dressed: 'gatehouse' },
    { id: 'causeway', name: 'The Causeway', x: 150, z: 397, r: 15, box: [46, 15], h: 2.0, dressed: 'causeway' },
    { id: 'lychyard', name: 'The Lychyard', x: 150, z: 348, r: 24, h: 2.2, dressed: 'lychyard' },
    { id: 'crypt', name: "The Paupers' Crypt", x: 98, z: 358, r: 10, h: 2.2, dressed: 'crypt' },
    { id: 'bonehouse', name: 'The Bonehouse', x: 202, z: 358, r: 10, h: 2.2, dressed: 'crypt' },
    { id: 'maze', name: 'The Blackrose Maze', x: 150, z: 280, r: 30, box: [48, 30], h: 2.4, dressed: 'maze', maze: { cell: 6, wall: 2, seed: 31, loops: 0.45, clear: [150, 280, 8.5] } },
    { id: 'kennels', name: 'The Kennels', x: 56, z: 280, r: 20, h: 2.6, dressed: 'kennels' },
    { id: 'gallows', name: "The Headsman's Yard", x: 244, z: 280, r: 20, h: 2.6, dressed: 'gallows' },
    { id: 'hall', name: 'The Great Hall', x: 150, z: 200, r: 27, box: [27, 30], h: 3.2, dressed: 'hall' },
    { id: 'gallery', name: 'The Gallery of the Living', x: 101, z: 200, r: 10, box: [10, 20], h: 3.4, dressed: 'gallery' },
    { id: 'library', name: 'The Unread Library', x: 101, z: 154, r: 11, box: [13, 10], h: 3.6, dressed: 'library' },
    { id: 'baths', name: 'The Red Baths', x: 54, z: 194, r: 23, h: 3.6, dressed: 'baths' },
    { id: 'parapet', name: 'The Weeping Parapet', x: 54, z: 118, r: 22, h: 4.2, dressed: 'parapet' },
    { id: 'cloister', name: 'The Quiet Ward', x: 199, z: 200, r: 10, box: [10, 20], h: 3.4, dressed: 'ward' },
    { id: 'armory', name: 'The Rusted Armory', x: 199, z: 154, r: 11, box: [13, 10], h: 3.6, dressed: 'armory' },
    { id: 'infirmary', name: 'The Infirmary', x: 246, z: 194, r: 22, h: 3.6, dressed: 'infirmary' },
    { id: 'stitchery', name: 'The Stitchery', x: 246, z: 118, r: 22, h: 4.2, dressed: 'stitchery' },
    { id: 'chapel', name: 'The Drowned Chapel', x: 150, z: 116, r: 22, box: [22, 28], h: 4.4, dressed: 'chapel' },
    { id: 'throne', name: 'The Sunless Throne', x: 150, z: 40, r: 28, h: 5.2, dressed: 'throne' },
  ],
  tunnels: [
    ['door', 'causeway', 3.6], ['causeway', 'lychyard', 3.8], ['lychyard', 'crypt', 3.0], ['lychyard', 'bonehouse', 3.0], ['lychyard', 'maze', 3.8],
    ['maze', 'kennels', 3.4], ['maze', 'gallows', 3.4], ['maze', 'hall', 3.8],
    ['hall', 'gallery', 3.6], ['gallery', 'library', 3.0], ['gallery', 'baths', 3.2], ['baths', 'parapet', 3.4],
    ['hall', 'cloister', 3.6], ['cloister', 'armory', 3.0], ['cloister', 'infirmary', 3.2], ['infirmary', 'stitchery', 3.4],
    ['hall', 'chapel', 4.0], ['chapel', 'throne', 4.0],
  ],
  hollows: [
    // The moat: a causeway that doubles back on itself is all that crosses it.
    [1, 150, 397, 46, 15],
    // The Countess's baths, let into the floor round the walls of her hall.
    [2, 39.5, 181.5, 4.6], [2, 68.5, 181.5, 4.6], [2, 37.5, 205.5, 4.4], [2, 70, 206.5, 4.4],
    // Where the parapet has fallen away.
    [5, 40, 104, 4.2], [5, 69, 104, 4.2],
    // The font at the Bride's altar has not stopped running.
    [1, 134.5, 95, 3.4], [1, 165.5, 95, 3.4],
  ],
  bridges: [
    [2.7, [150, 414], [150, 405], [122, 405], [122, 389], [150, 389], [150, 380]],
    [2.0, [150, 405], [180, 405], [180, 396]],
  ],
  islands: [[122, 397, 5.6], [181, 393, 5.6], [150, 397, 0.1]],
  spawn: { x: 150, z: 422 },
  gate: { x: 150, z: 432 },
  posts: [
    // the causeway and the way in
    husk('causeway', 3.35, 1.9), thrall('causeway', 3.0, 1.7), acolyte('causeway', 0.02, 2.05), thrall('causeway', 4.7, 0.5), husk('causeway', 1.6, 0.52),
    // the Lychyard: the Gravewright and what he has dug up
    ['gravewright', 'lychyard', 4.71, 0.12, 1], husk('lychyard', 3.9, 0.55, 1), husk('lychyard', 5.5, 0.55, 1), husk('lychyard', 2.5, 0.6, 1), husk('lychyard', 0.65, 0.6, 1), acolyte('lychyard', 3.3, 0.76, 1), acolyte('lychyard', 6.1, 0.76, 1),
    husk('crypt', 2.4, 0.45), husk('crypt', 3.9, 0.45), acolyte('crypt', 3.14, 0.55), husk('bonehouse', 0.7, 0.45), husk('bonehouse', 5.5, 0.45), acolyte('bonehouse', 0, 0.55),
    // the maze: somebody round most corners
    thrall('maze', 0.3, 0.4), thrall('maze', 2.8, 0.42), thrall('maze', 3.6, 0.75), thrall('maze', 5.8, 0.75), husk('maze', 1.2, 0.72), husk('maze', 2.0, 0.76), husk('maze', 4.2, 0.72), husk('maze', 5.1, 0.76),
    acolyte('maze', 3.14, 1.15), acolyte('maze', 0.02, 1.15), husk('maze', 2.75, 1.35), husk('maze', 0.38, 1.35), thrall('maze', 3.55, 1.4), thrall('maze', 5.88, 1.4), acolyte('maze', 4.71, 0.12),
    // the Kennels and the Headsman's Yard, one host between them: both must fall to open the hall
    ['grimmaul', 'kennels', 3.14, 0.12, 2], husk('kennels', 2.2, 0.6, 2), husk('kennels', 4.1, 0.6, 2), husk('kennels', 0.9, 0.6, 2), husk('kennels', 5.4, 0.6, 2),
    ['hask', 'gallows', 0, 0.12, 2], thrall('gallows', 2.2, 0.6, 2), thrall('gallows', 4.1, 0.6, 2), thrall('gallows', 0.8, 0.6, 2), acolyte('gallows', 5.5, 0.66, 2),
    // the Great Hall
    ['sercorvin', 'hall', 4.71, 0.2, 3], thrall('hall', 2.6, 0.72, 3), thrall('hall', 0.55, 0.72, 3), thrall('hall', 3.7, 0.72, 3), thrall('hall', 5.72, 0.72, 3), acolyte('hall', 4.25, 0.9, 3), acolyte('hall', 5.18, 0.9, 3),
    // the west wing
    thrall('gallery', 1.57, 1.3), acolyte('gallery', 4.71, 1.35), husk('gallery', 4.0, 0.7), husk('library', 2.6, 0.5), acolyte('library', 5.6, 0.5), husk('library', 4.0, 0.6),
    ['countess', 'baths', 4.71, 0.1, 4], acolyte('baths', 1.57, 0.7, 4), acolyte('baths', 4.71, 0.74, 4), thrall('baths', 3.14, 0.72, 4), thrall('baths', 5.6, 0.62, 4),
    ['vorgrath', 'parapet', 4.71, 0.14, 6], thrall('parapet', 2.5, 0.64, 6), thrall('parapet', 0.64, 0.64, 6), acolyte('parapet', 3.14, 0.74, 6), acolyte('parapet', 0, 0.74, 6),
    // the east wing
    husk('cloister', 1.57, 1.3), acolyte('cloister', 4.71, 1.35), husk('cloister', 5.4, 0.7), thrall('armory', 0.5, 0.5), thrall('armory', 3.8, 0.5), thrall('armory', 5.4, 0.6),
    ['doctorthorne', 'infirmary', 4.71, 0.1, 5], husk('infirmary', 2.4, 0.62, 5), husk('infirmary', 0.75, 0.62, 5), husk('infirmary', 4.0, 0.66, 5), acolyte('infirmary', 5.4, 0.72, 5),
    ['patchwork', 'stitchery', 4.71, 0.14, 6], husk('stitchery', 2.4, 0.64, 6), husk('stitchery', 0.75, 0.64, 6), acolyte('stitchery', 3.4, 0.74, 6), husk('stitchery', 6.0, 0.7, 6),
    // the Drowned Chapel
    ['evaine', 'chapel', 4.71, 0.2, 7], acolyte('chapel', 2.4, 0.78, 7), acolyte('chapel', 0.75, 0.78, 7), thrall('chapel', 1.9, 0.95, 7), thrall('chapel', 1.24, 0.95, 7),
    // the Sunless Throne
    ['sunlessduke', 'throne', 0, 0],
  ],
  delay: GREAT_GUARD_RESPAWN,
  level: 96,
};

export const LOOMDEEP_DEN = {
  kind: 'loomdeep',
  name: 'The Loomdeep',
  banner: ['Under the Silent Well', 'The Loomdeep'],
  area: 'The Silent Well',
  areaBanner: ['The Vine Jungle', 'The Silent Well'],
  hint: 'The Loomdeep — under the Temple of the Vine, Ysmera, the Loom-Mother, is still weaving. Ten bosses. For parties of level 98 and up. Walk into the gate to go down.',
  enterNote: 'Nine of the brood keep the ways down to the Loom. Each curtain of silk parts when the host behind it is down. Past the Weaver\'s Span, both wings must fall before the way north opens.',
  theme: 'cave',
  ox: 5400,
  oz: 1200,
  w: 330,
  d: 430,
  wall: 8,
  fluid: 'ichor',
  rooms: [
    { id: 'door', name: 'The Foot of the Well', x: 165, z: 418, r: 7, h: 5.4, dressed: 'well' },
    { id: 'rootway', name: 'The Rootway', x: 165, z: 388, r: 14, h: 5.0, dressed: 'rootway' },
    { id: 'nursery', name: 'The Nursery', x: 116, z: 393, r: 10, h: 4.9, dressed: 'nursery' },
    { id: 'sporebed', name: 'The Sporebed', x: 214, z: 393, r: 10, h: 4.9, dressed: 'sporebed' },
    { id: 'warrens', name: 'The Silk Warrens', x: 165, z: 334, r: 27, box: [45, 27], h: 4.4, dressed: 'warrens', maze: { cell: 6, wall: 2.2, seed: 47, loops: 0.5, wander: 3.4, clear: [165, 334, 7.5] } },
    { id: 'amberpit', name: 'The Amber Pit', x: 66, z: 334, r: 21, h: 4.0, dressed: 'amber' },
    { id: 'reapinghall', name: 'The Reaping Hall', x: 264, z: 334, r: 21, h: 4.0, dressed: 'reaping' },
    { id: 'span', name: "The Weaver's Span", x: 165, z: 260, r: 36, h: 3.6, dressed: 'span' },
    { id: 'apiary', name: 'The Apiary', x: 62, z: 260, r: 22, h: 3.4, dressed: 'apiary' },
    { id: 'honeyvault', name: 'The Honey Vault', x: 108, z: 210, r: 10, h: 3.2, dressed: 'combs' },
    { id: 'combs', name: 'The Paper Combs', x: 62, z: 178, r: 22, h: 3.0, dressed: 'combs' },
    { id: 'grotto', name: 'The Gloaming Grotto', x: 268, z: 260, r: 22, h: 3.4, dressed: 'grotto' },
    { id: 'moulthall', name: 'The Hall of Moults', x: 222, z: 210, r: 10, h: 3.2, dressed: 'moults' },
    { id: 'larder', name: 'The Larder', x: 268, z: 178, r: 22, h: 3.0, dressed: 'larder' },
    { id: 'tangle', name: 'The Hundred Ways', x: 165, z: 172, r: 23, h: 2.8, dressed: 'tangle' },
    { id: 'cloister', name: 'The Silk Cloister', x: 165, z: 108, r: 20, h: 2.4, dressed: 'cloister' },
    { id: 'webcells', name: "The Sisters' Cells", x: 114, z: 112, r: 10, h: 2.4, dressed: 'cells' },
    { id: 'spindles', name: 'The Spindle Room', x: 216, z: 112, r: 10, h: 2.4, dressed: 'spindles' },
    { id: 'loom', name: 'The Loom', x: 165, z: 40, r: 31, h: 1.8, dressed: 'loom' },
  ],
  tunnels: [
    ['door', 'rootway', 3.6], ['rootway', 'nursery', 3.0], ['rootway', 'sporebed', 3.0], ['rootway', 'warrens', 3.8],
    ['warrens', 'amberpit', 3.4], ['warrens', 'reapinghall', 3.4], ['warrens', 'span', 3.8],
    ['span', 'apiary', 3.4], ['apiary', 'combs', 3.4], ['apiary', 'honeyvault', 2.8],
    ['span', 'grotto', 3.4], ['grotto', 'larder', 3.4], ['grotto', 'moulthall', 2.8],
    ['span', 'tangle', 3.8], ['tangle', 'cloister', 3.6], ['cloister', 'webcells', 3.0], ['cloister', 'spindles', 3.0], ['cloister', 'loom', 4.0],
  ],
  hollows: [
    // The Span: a floor of silk in the middle of a drop, and four ropes of it to the walls.
    [5, 165, 260, 32.5],
    // What the Beekeeper's hives have run into, and what is left in the Larder.
    [2, 48, 247, 4.0], [2, 77, 273, 4.0],
    [2, 253, 166, 4.4], [2, 283, 166, 4.4], [2, 254, 192, 4.2], [2, 283, 191, 4.2],
    [1, 255, 247, 4.6], [1, 282, 272, 4.6],
    [5, 150, 160, 3.4], [5, 181, 161, 3.4], [5, 149, 185, 3.2], [5, 182, 184, 3.2],
  ],
  bridges: [
    [2.4, [165, 296], [170, 288], [161, 282], [165, 274]],
    [2.2, [129, 260], [137, 265], [143, 256], [150, 260]],
    [2.2, [201, 260], [193, 255], [187, 264], [180, 260]],
    [2.4, [165, 224], [160, 232], [169, 238], [165, 246]],
  ],
  islands: [[165, 260, 18]],
  spawn: { x: 165, z: 412 },
  gate: { x: 165, z: 421.6 },
  posts: [
    // the way in
    silkling('rootway', 3.9, 0.45), silkling('rootway', 5.5, 0.45), guard('rootway', 4.71, 0.3), silkling('nursery', 2.4, 0.45), silkling('nursery', 3.9, 0.45), silkling('nursery', 3.14, 0.55), guard('sporebed', 0.6, 0.45), caller('sporebed', 5.6, 0.5), silkling('sporebed', 0, 0.3),
    // the warrens
    silkling('warrens', 0.3, 0.42), silkling('warrens', 2.8, 0.42), silkling('warrens', 3.6, 0.75), silkling('warrens', 5.8, 0.75), guard('warrens', 1.2, 0.72), guard('warrens', 2.0, 0.76), silkling('warrens', 4.2, 0.72), silkling('warrens', 5.1, 0.76),
    caller('warrens', 3.14, 1.15), caller('warrens', 0.02, 1.15), guard('warrens', 2.75, 1.35), guard('warrens', 0.38, 1.35), silkling('warrens', 3.55, 1.4), silkling('warrens', 5.88, 1.4), guard('warrens', 4.71, 0.12),
    // the Amber Pit and the Reaping Hall, one host between them
    ['khezzik', 'amberpit', 3.14, 0.12, 1], silkling('amberpit', 2.2, 0.62, 1), silkling('amberpit', 4.1, 0.62, 1), guard('amberpit', 0.9, 0.62, 1), guard('amberpit', 5.4, 0.62, 1),
    ['siccara', 'reapinghall', 0, 0.12, 1], guard('reapinghall', 2.2, 0.62, 1), guard('reapinghall', 4.1, 0.62, 1), silkling('reapinghall', 0.8, 0.62, 1), caller('reapinghall', 5.5, 0.66, 1),
    // the Weaver's Span
    ['brannoch', 'span', 4.71, 0.06, 2], guard('span', 2.4, 0.38, 2), guard('span', 0.74, 0.38, 2), silkling('span', 3.9, 0.38, 2), silkling('span', 5.5, 0.38, 2), caller('span', 3.9, 0.96, 2), caller('span', 5.5, 0.96, 2),
    // the west wing
    silkling('honeyvault', 2.4, 0.45), guard('honeyvault', 4.0, 0.45), silkling('honeyvault', 5.6, 0.45),
    ['quillmarrow', 'apiary', 4.71, 0.1, 3], guard('apiary', 2.6, 0.66, 3), guard('apiary', 5.5, 0.66, 3), silkling('apiary', 1.4, 0.66, 3), caller('apiary', 4.0, 0.72, 3),
    ['vesskir', 'combs', 4.71, 0.14, 5], guard('combs', 2.4, 0.64, 5), guard('combs', 0.75, 0.64, 5), silkling('combs', 3.3, 0.7, 5), silkling('combs', 6.1, 0.7, 5),
    // the east wing
    silkling('moulthall', 0.6, 0.45), silkling('moulthall', 5.5, 0.45), caller('moulthall', 3.6, 0.5),
    ['lumivane', 'grotto', 4.71, 0.1, 4], caller('grotto', 2.5, 0.68, 4), caller('grotto', 5.4, 0.68, 4), silkling('grotto', 1.5, 0.66, 4), silkling('grotto', 3.9, 0.7, 4),
    ['omm', 'larder', 4.71, 0.12, 5], silkling('larder', 1.57, 0.66, 5), silkling('larder', 3.14, 0.7, 5), silkling('larder', 0, 0.7, 5), caller('larder', 4.71, 0.74, 5),
    // the Hundred Ways
    ['skolath', 'tangle', 4.71, 0.12, 6], silkling('tangle', 3.14, 0.7, 6), silkling('tangle', 0, 0.7, 6), guard('tangle', 1.9, 0.72, 6), guard('tangle', 1.2, 0.72, 6),
    // the Silk Cloister
    silkling('webcells', 2.4, 0.45), silkling('webcells', 4.0, 0.45), caller('webcells', 3.14, 0.55), guard('spindles', 0.6, 0.45), guard('spindles', 5.6, 0.45), caller('spindles', 0, 0.55),
    ['oletha', 'cloister', 4.71, 0.14, 7], caller('cloister', 2.4, 0.7, 7), caller('cloister', 0.75, 0.7, 7), silkling('cloister', 3.7, 0.7, 7), silkling('cloister', 5.7, 0.7, 7),
    // the Loom
    ['ysmera', 'loom', 0, 0],
  ],
  delay: GREAT_GUARD_RESPAWN,
  level: 98,
};
