/**
 * Where people live on Gidra: its cities, towns, villages and camps, the war camps of those who would rather nobody did,
 * and the roads between them. Read by the ground (src/world/gidraTerrain.js), the town plans (src/world/gidraTownPlan.js),
 * the maps and World 1's posts.
 *
 * A settlement is a round of level ground at (u, v) in tiles, `r` cells across from its middle. Within it, places are in
 * cells from the middle, x east and z south; a building's turn is in degrees, 0 with its door to the south, 90 to the east.
 *   square   [x, z, r] paved round
 *   lanes    its own streets: { pts } a line, { ring: r } a round, { arc: [r, from, to] } part of one; `half` is half its
 *            width, `row: false` keeps houses off it. The roads that come in are streets as well.
 *   set      what stands at a given place: [model, which, x, z, turn, size]
 *   round    things set round the square facing in: [model, [which...], radius, first angle]; they shift off the roads
 *   gateway  [model, which, distance]: one over each road that comes in
 *   fence    [model, which, distance, length of one]: a wall of them, open where a road comes in
 *   homes    the houses that line the streets: [[model, how many kinds]...]; `houses` is the most there are
 *   yards    what stands by the doors
 * Angles count from the south toward the east.
 */
export const GID_SETTLEMENTS = [
  /* ------------------------------------------------ cities ------------------------------------------------ */
  {
    id: 'rosamere', name: 'Rosamere', kind: 'city', u: 7.2, v: 7.27, r: 46, style: 'rose', pave: 'flag',
    square: [0, 0, 13],
    lanes: [{ arc: [30, 8, 160], half: 2 }, { arc: [30, 196, 336], half: 2 }, { pts: [[2, -11], [6, -20], [8, -26]], half: 2.6, row: false }, { pts: [[6, 9], [13, 24], [20, 38]], half: 1.9 }],
    set: [['rosePagoda', 0, 9, -31.5, 0], ['koi', 5, 0, 0, 0], ['koi', 3, -20, -6, 0], ['koi', 3, 20.5, 12, 0], ['trays', 0, 17.6, -15, 30], ['board', 0, 9, 7.6, -130]],
    round: [['stall', ['cloth', 'fruit', 'pots', 'bread', 'gems', 'fish'], 11.6, 32], ['seat', [0, 0, 0, 0], 7.3, 45]],
    gateway: ['petalGate', 0, 41],
    homes: [['blossomHouse', 4]], houses: 30,
    yards: [['bed', 'flowers'], ['bed', 'tea'], ['trays', 0], ['goods', 'pots'], ['bed', 'flowers'], ['seat', 0]],
  },
  {
    id: 'asharra', name: 'Asharra', kind: 'city', u: 10.32, v: 7.18, r: 47, style: 'sun', pave: 'sand',
    square: [0, 0, 14],
    lanes: [{ arc: [31, -215, 110], half: 2 }, { pts: [[0, 0], [2, 20], [0, 42]], half: 2.2 }, { pts: [[0, 0], [-16, -12], [-30, -28]], half: 1.9 }],
    set: [['lionHall', 0, 19, -25, -38], ['sunPillar', 0, 0, 0, 0], ['well', 0, -6, -5, 60], ['wagon', 0, -4, 10, 200], ['granary', 0, -14, 19.4, 40], ['granary', 0, -18, 17.6, 60], ['granary', 0, -11, 22.6, 20]],
    round: [['stall', ['fruit', 'cloth', 'pots', 'gems', 'bread', 'fruit', 'cloth', 'fish'], 13, 20]],
    gateway: ['banner', 0, 42],
    homes: [['mudHouse', 3]], houses: 30,
    yards: [['goods', 'pots'], ['rack', 'dyed'], ['rack', 'maize'], ['granary', 0], ['bed', 'crops'], ['goods', 'bales']],
  },
  {
    id: 'landing', name: 'Hydra\'s Landing', kind: 'city', u: 9.16, v: 7.46, r: 36, style: 'port', pave: 'cobble',
    square: [0, 0, 10],
    lanes: [{ arc: [22.5, 96, 200], half: 1.9 }, { arc: [22.5, 214, 300], half: 1.9 }, { pts: [[0, 0], [-10, -6], [-32, -12]], half: 2 }, { pts: [[0, 0], [3, -12], [1, -34]], half: 2 }, { pts: [[2, 4], [9, 10], [13, 12]], half: 1.8, row: false }, { pts: [[13, 12], [20, 18], [22, 26]], half: 1.7 }],
    set: [['ninthLight', 0, 11, 18.5, -20], ['well', 0, 0, 0, 20], ['wagon', 1, -7.4, 0.5, 100], ['board', 0, 2.6, 7.2, 200], ['goods', 'barrels', 4.4, 14, 30], ['goods', 'bales', 4, 17, 100], ['T.fishRack', 0, -1, 26, 20], ['T.fishRack', 0, 3, 29, 20]],
    round: [['stall', ['fish', 'fruit', 'cloth', 'bread'], 9.8, 60]],
    gateway: ['banner', 0, 32],
    homes: [['harbourHouse', 3]], houses: 21,
    yards: [['goods', 'barrels'], ['goods', 'bales'], ['bed', 'flowers'], ['seat', 0], ['goods', 'logs']],
  },
  /* ------------------------------------------------ towns ------------------------------------------------ */
  {
    id: 'heartwatch', name: 'Heartwatch', kind: 'town', u: 9.77, v: 4.92, r: 33, style: 'heart', pave: 'flag',
    square: [0, 0, 8.5],
    lanes: [{ arc: [21.5, 46, 150], half: 1.9 }, { arc: [21.5, 205, 330], half: 1.9 }, { pts: [[0, 0], [-10, 2], [-22, 2]], half: 2 }, { pts: [[0, 0], [10, -3], [21, -4]], half: 2 }],
    set: [['heartKeep', 0, 5, -22, -10], ['well', 0, 0, 0, 40], ['board', 0, -2.4, 6.6, 160]],
    round: [['stall', ['bread', 'cloth', 'gems'], 8.3, 115]],
    gateway: ['banner', 0, 29],
    homes: [['heartHouse', 3]], houses: 17,
    yards: [['goods', 'logs'], ['bed', 'flowers'], ['goods', 'barrels'], ['seat', 0], ['rack', 'skins']],
  },
  {
    id: 'maplehearth', name: 'Maplehearth', kind: 'town', u: 5.12, v: 4.62, r: 33, style: 'maple', pave: 'path',
    square: [0, 0, 8],
    lanes: [{ arc: [21.5, 70, 172], half: 1.9 }, { arc: [21.5, 236, 400], half: 1.9 }, { pts: [[0, 0], [-10, 2], [-22, 0]], half: 2 }, { pts: [[0, 0], [9, -4], [21, -7]], half: 2 }],
    set: [['longLodge', 0, -15.5, -15, 42], ['hearth', 0, 0, 0, 0], ['goods', 'logs', -6.4, 5, 30], ['board', 0, 7.4, 0.4, -100]],
    round: [['stall', ['bread', 'fruit', 'cloth'], 8, 50]],
    gateway: ['banner', 0, 29],
    homes: [['mapleHouse', 3]], houses: 17,
    yards: [['goods', 'logs'], ['rack', 'skins'], ['goods', 'barrels'], ['bed', 'flowers'], ['goods', 'logs']],
  },
  {
    id: 'jadestep', name: 'Jadestep', kind: 'town', u: 7.36, v: 4.06, r: 32, style: 'jade', pave: 'flag',
    square: [0, 0, 8],
    lanes: [{ arc: [21, 88, 140], half: 1.8 }, { arc: [21, 176, 300], half: 1.8 }, { arc: [21, 330, 430], half: 1.8 }],
    set: [['jadeTower', 0, 13, -14, -42], ['koi', 3, 0, 0, 0], ['bed', 'tea', -3, 12.6, 10], ['bed', 'tea', 1, 12, 10], ['bed', 'tea', -2, 15, 10], ['bed', 'tea', 2, 14.4, 10], ['board', 0, 0, 6.8, 180]],
    round: [['stall', ['bread', 'cloth', 'pots'], 7.9, 60], ['seat', [0, 0, 0], 4.9, 30]],
    gateway: ['petalGate', 1, 28],
    homes: [['jadeHouse', 3]], houses: 14,
    yards: [['bed', 'tea'], ['trays', 0], ['bed', 'flowers'], ['goods', 'pots'], ['bed', 'tea']],
  },
  {
    id: 'opaline', name: 'Opaline Baths', kind: 'town', u: 7.17, v: 1.95, r: 31, style: 'opal', pave: 'flag',
    square: [0, 2, 8.5],
    lanes: [{ arc: [20, 24, 118], half: 1.8 }, { arc: [20, 242, 338], half: 1.8 }, { pts: [[0, 2], [-11, 1], [-21, -3]], half: 2 }, { pts: [[0, 2], [11, 0], [21, -3]], half: 2 }],
    set: [['opalDome', 0, 0, -17, 0], ['koi', 3, 0, 2, 0], ['koi', 3, -12.5, -11, 0], ['koi', 3, 12.5, -11, 0], ['board', 0, -1, 9.6, 180]],
    round: [['stall', ['cloth', 'gems'], 8.4, 75], ['seat', [0, 0, 0, 0], 5, 45]],
    gateway: ['banner', 0, 27],
    homes: [['domeHouse', 3]], houses: 17,
    yards: [['bed', 'flowers'], ['seat', 0], ['rack', 'dyed'], ['goods', 'pots']],
  },
  {
    id: 'capstead', name: 'Capstead', kind: 'town', u: 9.67, v: 3.93, r: 31, style: 'cap', pave: 'path',
    square: [0, 0, 7.5],
    lanes: [{ arc: [20, 54, 112], half: 1.7 }, { arc: [20, 166, 296], half: 1.7 }, { pts: [[0, 0], [7, 9], [10, 28]], half: 1.7 }, { pts: [[0, 0], [1, -11], [-3, -28]], half: 1.7 }],
    set: [['capHouse', 1, 16, 3, -80, 1.75], ['hearth', 0, 0, 0, 0], ['bed', 'caps', -2, 12, 20], ['bed', 'caps', 2, 13, 20], ['bed', 'caps', -3, 14.6, 20], ['bed', 'caps', 1, 15.6, 20], ['board', 0, 0, 6.6, 180]],
    round: [['stall', ['pots', 'gems', 'bread'], 7.4, 100]],
    gateway: ['lamp', 0, 27],
    homes: [['capHouse', 4]], houses: 21,
    yards: [['bed', 'caps'], ['goods', 'barrels'], ['bed', 'caps'], ['seat', 0], ['goods', 'pots']],
  },
  {
    id: 'anvilmouth', name: 'Anvilmouth', kind: 'town', u: 11.26, v: 1.85, r: 28, style: 'forge', pave: 'cobble',
    square: [0, 0, 9],
    lanes: [{ arc: [18.5, 96, 148], half: 1.9 }, { arc: [18.5, 170, 262], half: 1.9 }, { pts: [[0, 0], [11, 3], [26, 3]], half: 2 }, { pts: [[0, 0], [-2, 11], [0, 26]], half: 2 }],
    set: [['C.greatForge', 0, 12, 13, -138], ['C.runeStones', 0, -6.3, -3.5, 60], ['C.runeStones', 1, 6.6, -4.5, -50], ['C.brazier', 0, 0, 0, 0], ['C.orePiles', 1, 6, 20, 24], ['C.carts', 2, 20, 10, 30], ['C.blocks', 0, -9, 17, 20], ['C.crane', 0, -13, 18, 200], ['board', 0, -4.6, 7, 150]],
    round: [['stall', ['gems', 'bread', 'pots'], 8.9, 40]],
    gateway: ['C.brazier', 0, 20],
    homes: [['C.dwarfHouses', 5]], houses: 14,
    yards: [['goods', 'barrels'], ['C.carts', 1], ['goods', 'logs'], ['goods', 'barrels'], ['C.timber', 0]],
  },
  {
    id: 'coilhaven', name: 'Coilhaven', kind: 'town', u: 4.29, v: 8.71, r: 33, style: 'coral', pave: 'sand',
    square: [0, 0, 8],
    lanes: [{ arc: [21, 130, 230], half: 1.9 }, { arc: [21, 262, 430], half: 1.9 }, { pts: [[0, 0], [2, -11], [0, -30]], half: 1.9 }, { pts: [[0, 0], [-3, 10], [-3, 30]], half: 1.9 }],
    set: [['coralHouse', 2, -14.4, 2.6, 78, 1.4], ['well', 0, 0, 0, 0], ['T.fishRack', 0, 12.4, 4, 75], ['T.fishRack', 0, 15.6, 3.4, 75], ['T.rowboats', 0, 5.6, 12, 30], ['T.rowboats', 1, 9.4, 13, 15], ['board', 0, 6.6, 2, -110]],
    round: [['stall', ['fish', 'gems', 'fruit'], 8.4, 15]],
    gateway: ['banner', 0, 29],
    homes: [['coralHouse', 3]], houses: 17,
    yards: [['goods', 'barrels'], ['rack', 'dyed'], ['goods', 'pots'], ['bed', 'flowers'], ['T.fishRack', 0]],
  },
  {
    id: 'torwick', name: 'Torwick', kind: 'town', u: 12.46, v: 7.43, r: 31, style: 'moor', pave: 'cobble',
    square: [0, 0, 7.5],
    lanes: [{ arc: [20, 104, 190], half: 1.8 }, { arc: [20, 276, 436], half: 1.8 }, { pts: [[0, 0], [5, -10], [3, -28]], half: 1.9 }, { pts: [[0, 0], [-3, 11], [-2, 28]], half: 1.9 }],
    set: [['broch', 0, -13, -14, 42], ['well', 0, 0, 0, 30], ['goods', 'bales', 4.6, 11, 30], ['goods', 'bales', 6.4, 13.8, 80], ['wagon', 2, 10, 11, 130], ['board', 0, -3, 6.4, 150]],
    round: [['stall', ['cloth', 'bread'], 7.4, 125]],
    gateway: ['banner', 0, 27],
    homes: [['croftHouse', 3]], houses: 16,
    yards: [['goods', 'bales'], ['rack', 'dyed'], ['bed', 'crops'], ['goods', 'logs'], ['bed', 'flowers']],
  },
  {
    id: 'lumenreach', name: 'Lumenreach', kind: 'town', u: 3.23, v: 1.87, r: 29, style: 'prism', pave: 'flag',
    square: [0, 0, 7.5],
    lanes: [{ arc: [19, 68, 130], half: 1.8 }, { arc: [19, 212, 300], half: 1.8 }, { pts: [[0, 0], [-10, -6], [-20, -7]], half: 1.9 }, { pts: [[0, 0], [11, -2], [19, 1]], half: 1.9 }, { pts: [[0, 0], [2, 11], [0, 26]], half: 1.9 }],
    set: [['prismHouse', 2, -3, -15.5, 11, 1.75], ['goods', 'prisms', 0, 0, 0, 2.2], ['goods', 'prisms', 11, 7, 40], ['goods', 'prisms', 13, 8.6, 90], ['board', 0, 6.6, 2.4, -110]],
    round: [['stall', ['gems', 'gems', 'cloth'], 7.4, 35]],
    gateway: ['lamp', 0, 25],
    homes: [['prismHouse', 3]], houses: 17,
    yards: [['goods', 'prisms'], ['bed', 'flowers'], ['seat', 0], ['goods', 'prisms']],
  },
  {
    id: 'ribhaven', name: 'Ribhaven', kind: 'town', u: 14.0, v: 3.88, r: 28, style: 'bone', pave: 'dirt',
    square: [0, 0, 7.5],
    lanes: [{ arc: [18.5, -52, 42], half: 1.8 }, { arc: [18.5, 200, 262], half: 1.8 }, { pts: [[0, 0], [-4, 9], [-3, 25]], half: 1.8 }, { pts: [[0, 0], [9, -4], [24, -4]], half: 1.8 }],
    set: [['ribTent', 1, -6, -14, 22, 1.6], ['hearth', 0, 0, 0, 0], ['goods', 'bones', 4, 10.6, 30], ['goods', 'bones', 6, 13, 120], ['wagon', 0, 10.5, 9, 130], ['board', 0, -3, 6.4, 150]],
    round: [['stall', ['gems', 'pots'], 7.4, 60]],
    gateway: ['banner', 0, 24],
    homes: [['ribTent', 3]], houses: 16,
    yards: [['goods', 'bones'], ['rack', 'skins'], ['goods', 'pots'], ['rack', 'dyed']],
  },
  /* ------------------------------------------------ villages and friendly camps ------------------------------------------------ */
  {
    id: 'orchard', name: 'Silkreed', kind: 'village', u: 6.1, v: 8.2, r: 20, style: 'rose', pave: 'path',
    square: [0, 0, 5],
    set: [['koi', 3, 2, 12, 0], ['well', 0, 0, 0, 0], ['rack', 'dyed', 5, 5.6, 40], ['rack', 'dyed', 8, 7, 40]],
    homes: [['blossomHouse', 4]], houses: 5, yards: [['bed', 'flowers'], ['rack', 'dyed'], ['trays', 0]],
  },
  {
    id: 'highveil', name: 'Highveil', kind: 'village', u: 7.18, v: 3.14, r: 19, style: 'jade', pave: 'path',
    square: [0, 0, 5],
    set: [['hearth', 0, 0, 0, 0], ['trays', 0, 0, 7.6, 0], ['bed', 'tea', -1, 10, 0], ['bed', 'tea', 2.8, 10.4, 0], ['bed', 'tea', 1, 12.6, 0]],
    homes: [['jadeHouse', 3]], houses: 6, yards: [['trays', 0], ['bed', 'tea'], ['goods', 'pots']],
  },
  {
    id: 'shellrest', name: 'Shellrest', kind: 'village', u: 1.43, v: 6.62, r: 20, style: 'coral', pave: 'sand',
    square: [0, 0, 5],
    set: [['hearth', 0, 0, 0, 0], ['T.fishRack', 0, 5, 12, 70], ['T.fishRack', 0, -11, 4, 110], ['T.rowboats', 1, -9, 10, 30], ['goods', 'barrels', -5.6, 2, 40]],
    homes: [['coralHouse', 3]], houses: 7, yards: [['goods', 'pots'], ['rack', 'dyed'], ['goods', 'barrels']],
  },
  {
    id: 'windtents', name: 'The Windtents', kind: 'village', u: 11.91, v: 5.06, r: 20, style: 'sun', pave: 'path',
    square: [0, 0, 5.5],
    lanes: [{ pts: [[0, 0], [-4, -8], [-3, -14]], half: 1.5 }, { pts: [[0, 0], [5, 8], [4, 14]], half: 1.5 }],
    set: [['hearth', 0, 0, 0, 0], ['wagon', 0, -3, 9.4, 20], ['rack', 'skins', 3, -8, 190], ['goods', 'bales', -7.4, 2.6, 80]],
    round: [['stall', ['cloth'], 5.4, 100]],
    homes: [['yurt', 3]], houses: 12, yards: [['rack', 'dyed'], ['goods', 'bales'], ['rack', 'skins'], ['goods', 'pots']],
  },
  {
    id: 'kindling', name: 'Kindling', kind: 'camp', u: 4.31, v: 2.72, r: 16, style: 'maple', pave: 'dirt',
    square: [0, 0, 5],
    set: [['hearth', 0, 0, 0, 0], ['goods', 'logs', -2, 8, 10], ['goods', 'logs', -5.4, 9, 10], ['goods', 'logs', -3.4, 11, 20], ['C.timber', 0, 7, -5, 100], ['wagon', 1, 8, 1, 140], ['rack', 'skins', 1, -7.6, 0]],
    homes: [['campTent', 4]], houses: 6, yards: [['goods', 'barrels'], ['goods', 'logs']],
  },
  {
    id: 'whitepans', name: 'Whitepans', kind: 'camp', u: 13.32, v: 2.84, r: 15, style: 'bone', pave: 'sand',
    square: [0, 0, 5],
    set: [['hearth', 0, 0, 0, 0], ['goods', 'bales', -7, 1, 70], ['goods', 'bales', -8, 4, 80], ['goods', 'bales', -5.6, 6, 20], ['wagon', 2, 6, 5, 110], ['rack', 'dyed', 5, -6, 140]],
    homes: [['ribTent', 3], ['campTent', 4]], houses: 5, yards: [['goods', 'pots'], ['goods', 'bales']],
  },
  {
    id: 'mosswagon', name: 'Mosswagon Halt', kind: 'camp', u: 9.59, v: 4.52, r: 15, style: 'cap', pave: 'path',
    square: [1, 0, 5],
    set: [['hearth', 0, 2, 0, 0], ['wagon', 0, 9, 2.6, 60], ['wagon', 1, 7, -6.4, 130], ['goods', 'barrels', 6.6, 7.6, 10], ['seat', 0, 5.4, 0.5, -90]],
    homes: [['campTent', 4]], houses: 5, yards: [['goods', 'bales'], ['rack', 'dyed']],
  },
  {
    id: 'pilgrims', name: 'Pilgrims\' Rest', kind: 'camp', u: 8.86, v: 5.64, r: 11, style: 'heart', pave: 'path',
    square: [0, 0, 4],
    set: [['hearth', 0, 0, 0, 0], ['banner', 0, -4.5, 3, 0], ['banner', 0, -4.5, -3, 0], ['seat', 0, -3.6, 0, 90]],
    homes: [['campTent', 4]], houses: 3, yards: [['goods', 'barrels']],
  },
  {
    id: 'shardpick', name: 'Shardpick', kind: 'camp', u: 1.76, v: 2.47, r: 14, style: 'prism', pave: 'dirt',
    square: [0, 0, 4.5],
    set: [['hearth', 0, 0, 0, 0], ['C.carts', 1, 6.4, 5, 40], ['goods', 'prisms', -4, 6, 0, 1.4], ['goods', 'prisms', -6.8, 4.6, 60, 1.2], ['C.cairns', 0, -7, -4, 0], ['rack', 'skins', 3, -6.6, 160]],
    homes: [['campTent', 4]], houses: 4, yards: [['goods', 'prisms'], ['goods', 'barrels']],
  },
  {
    id: 'longdig', name: 'The Long Dig', kind: 'camp', u: 14.72, v: 2.87, r: 15, style: 'bone', pave: 'sand',
    square: [0, 0, 4.5],
    set: [['hearth', 0, 0, 0, 0], ['goods', 'bones', 6, -5.4, 20, 1.3], ['goods', 'bones', 8, -2, 80, 1.3], ['C.crane', 0, -6, -6.5, 30], ['C.blocks', 0, 7.4, 4, 30], ['C.carts', 0, 2, 9, 80]],
    homes: [['campTent', 4]], houses: 4, yards: [['goods', 'bones'], ['goods', 'pots']],
  },
  {
    id: 'hornlight', name: 'Hornlight', kind: 'camp', u: 4.06, v: 1.07, r: 14, style: 'prism', pave: 'path',
    square: [0, 0, 4.5],
    set: [['hearth', 0, 0, 0, 0], ['prismHouse', 2, 5.6, -7, -40, 1.1], ['C.cairns', 1, -6, -5, 0], ['goods', 'prisms', -3, 6.4, 0]],
    homes: [['campTent', 4]], houses: 4, yards: [['goods', 'barrels']],
  },
  /* ------------------------------------------------ war camps ------------------------------------------------ */
  {
    id: 'redmaw', name: 'Redmaw', kind: 'hostile', who: 'orc', u: 11.26, v: 6.06, r: 16, style: 'sun', pave: 'dirt',
    square: [0, 0, 6],
    set: [['M.orcFire', 0, 0, 0, 0, 1.2], ['warHut', 0, -7, -6, 50], ['warHut', 1, 1, -9.5, 0], ['warHut', 2, 8.5, -4, -70], ['warHut', 3, 7.5, 6, -130], ['M.orcTotem', 0, -8, 2, 90, 1.7], ['M.orcRack', 0, 4.6, -4, -40, 1.4], ['M.orcHide', 0, 3, 8.6, 180, 1.5], ['M.orcBones', 0, -4, 8, 30, 1.8], ['M.orcBones', 1, 11, 1, 70, 1.8], ['M.orcCross', 0, -2.4, -6.4, 10, 1.5]],
    gateway: ['M.orcBanner', 0, 13], fence: ['stakes', 0, 15, 6], houses: 0,
  },
  {
    id: 'skarn', name: 'Skarn', kind: 'hostile', who: 'orc', u: 5.52, v: 4.25, r: 15, style: 'maple', pave: 'dirt',
    square: [0, 0, 6], lanes: [{ pts: [[0, 0], [8, 5], [14, 9]], half: 1.5, row: false }],
    set: [['M.orcFire', 0, 0, 0, 0, 1.2], ['warHut', 1, -7, -4, 60], ['warHut', 2, -4, 7, 150], ['warHut', 0, 3, -8, -20], ['M.orcTotem', 0, 7, -3, -70, 1.7], ['M.orcRack', 0, -6.4, 2.6, 110, 1.4], ['M.orcHide', 0, 3, 7.6, 190, 1.5], ['M.orcBones', 1, 8, -7, 30, 1.8], ['M.orcCross', 0, -2, -6, 20, 1.5], ['goods', 'logs', -9, 7, 40]],
    fence: ['stakes', 1, 14, 6], houses: 0,
  },
  {
    id: 'duskveil', name: 'Duskveil', kind: 'hostile', who: 'darkelf', u: 10.21, v: 2.56, r: 14, style: 'cap', pave: 'path',
    square: [0, 0, 5.5],
    set: [['C.runeStones', 1, 0, -5.4, 0], ['hearth', 0, 0, 0, 0], ['duskTent', 0, -7, -3, 70], ['duskTent', 1, 6, -6, -40], ['duskTent', 2, 6.6, 4.4, -130], ['duskTent', 0, -5, 6, 140], ['duskLamp', 0, -3.6, -4.4, 0], ['duskLamp', 0, 4, -2.6, 0], ['duskLamp', 0, 1.6, 5.6, 0], ['goods', 'barrels', -8.4, 1.4, 90]],
    houses: 0,
  },
  {
    id: 'slagpit', name: 'The Slagpit', kind: 'hostile', who: 'darkdwarf', u: 12.13, v: 0.98, r: 13, style: 'forge', pave: 'ash',
    square: [0, 0, 5.5],
    set: [['C.brazier', 0, 0, 0, 0], ['C.mineEntrance', 0, 1, -8.4, 0], ['C.orePiles', 2, 6.6, -4, 30], ['C.carts', 2, 4, 5.6, 40], ['C.tents', 1, -7, 1, 90], ['C.tents', 1, 7.4, 3, -90], ['C.timber', 0, -5, -6, 30], ['goods', 'barrels', -5, 5.4, 30], ['C.blocks', 0, 0, 8.4, 0]],
    houses: 0,
  },
  {
    id: 'stonefist', name: 'Stonefist', kind: 'hostile', who: 'cyclops', u: 14.1, v: 7.66, r: 17, style: 'moor', pave: 'dirt',
    square: [0, 0, 6],
    set: [['T.cyclopsHuts', 0, 4, -11, -15], ['T.cyclopsHuts', 1, 10, 4, -100], ['T.spit', 0, 0, 2, 0], ['T.eyeTotem', 0, -4, -7, 20], ['T.boneArch', 0, -11, 2, 90], ['T.boulders', 0, 3, 10, 40], ['T.boulders', 1, -6, 9, 10]],
    houses: 0,
  },
  {
    id: 'blackwake', name: 'Blackwake', kind: 'hostile', who: 'pirate', u: 2.56, v: 5.43, r: 14, style: 'bone', pave: 'sand',
    square: [0, 0, 5.5],
    set: [['hearth', 0, 0, 0, 0], ['campTent', 0, -7, -1, 80], ['campTent', 1, -3, -7, 20], ['campTent', 2, 5, -6.6, -40], ['campTent', 3, 7.4, 0, -90], ['T.rowboats', 0, 3, 8, 70], ['goods', 'barrels', -5.4, 4.6, 40], ['goods', 'barrels', -7, 6, 100], ['goods', 'bales', 6, 4.6, 20], ['blackFlag', 0, -1.4, -4.6, 0]],
    fence: ['stakes', 2, 13, 6], houses: 0,
  },
  {
    id: 'drownedmast', name: 'The Drowned Mast', kind: 'hostile', who: 'cursed', u: 14.01, v: 8.4, r: 10, style: 'bone', pave: 'sand',
    square: [0, 0, 4],
    set: [['blackFlag', 0, 0, 0, 20, 1.5], ['T.rowboats', 1, 4.6, 3, 40], ['goods', 'bones', -4.4, 2.6, 30, 1.2], ['goods', 'barrels', 3, -5, 20], ['campTent', 2, -5, -3, 60]],
    houses: 0,
  },
  {
    id: 'ashcourt', name: 'Ashcourt', kind: 'hostile', who: 'demon', u: 14.72, v: 4.21, r: 13, style: 'bone', pave: 'ash',
    square: [0, 0, 5.5],
    set: [['C.brazier', 0, 0, 0, 0, 1.2], ['C.runeStones', 0, 0, -6.6, 0], ['C.runeStones', 1, 6, -3, -60], ['C.runeStones', 2, 6, 4, -120], ['C.runeStones', 0, -1, 7.4, 180], ['C.runeStones', 1, -6.6, 5, 130], ['goods', 'bones', 8.6, 0.6, 30, 1.4], ['goods', 'bones', -4, -7.6, 80, 1.4]],
    houses: 0,
  },
];

/** The roads: [u, v] points, in the order they were laid; a later one runs out onto an earlier. */
export const GID_ROADS = [
  { id: 'ferry-road', name: 'The Ferry Road', stone: true, half: 2.4, pts: [[9.156, 7.469], [9.031, 7.719]] },
  { id: 'petal-way', name: 'The Petal Way', stone: true, half: 2.6, pts: [[9.073, 7.573], [8.067, 7.505], [7.822, 7.447], [7.356, 7.273], [7.115, 7.26]] },
  { id: 'lion-road', name: 'The Lion Road', stone: true, half: 2.6, pts: [[9.177, 7.469], [9.746, 7.442], [10.323, 7.177]] },
  { id: 'ember-road', name: 'The Ember Road', half: 2.4, pts: [[7.094, 7.24], [6.963, 6.736], [6.531, 6.016], [6.277, 5.76], [5.746, 5.406], [5.287, 4.984], [5.115, 4.615]] },
  { id: 'kindling-way', name: 'Kindling Way', half: 2.1, pts: [[5.135, 4.594], [5.177, 4.24], [5.153, 4.093], [4.551, 2.975], [4.3, 2.731], [3.621, 2.385], [3.406, 2.144], [3.24, 1.865]] },
  { id: 'heart-road', name: 'The Heart Road', half: 2.4, pts: [[10.302, 7.156], [10.268, 6.913], [10.049, 6.441], [10.091, 6.283], [10.113, 5.741], [10.088, 5.4], [10.031, 5.274], [9.76, 4.927]] },
  { id: 'glimmer-road', name: 'The Glimmer Road', half: 2.2, pts: [[9.74, 4.906], [9.49, 4.302], [9.516, 4.119], [9.677, 3.927]] },
  { id: 'anvil-road', name: 'The Anvil Road', half: 2.2, pts: [[9.698, 3.906], [10.009, 3.698], [10.118, 3.581], [10.254, 3.287], [10.337, 2.726], [10.578, 2.266], [10.914, 1.971], [11.26, 1.844]] },
  { id: 'jade-road', name: 'The Jade Road', half: 2.2, pts: [[9.531, 4.49], [9.048, 4.484], [8.742, 4.346], [8.046, 4.338], [7.365, 4.052]] },
  { id: 'steam-road', name: 'The Steam Road', half: 2.1, pts: [[7.344, 4.031], [7.177, 3.892], [7.012, 3.554], [7.036, 3.423], [7.171, 3.12], [7.182, 2.839], [7.306, 2.435], [7.293, 2.285], [7.177, 1.948]] },
  { id: 'pillar-road', name: 'The Pillar Road', half: 2, pts: [[5.615, 5.24], [6.802, 4.635], [7.344, 4.073]] },
  { id: 'coil-road', name: 'The Coil Road', half: 2.2, pts: [[7.094, 7.281], [6.817, 7.65], [6.621, 7.781], [6.359, 8.031], [6.053, 8.213], [5.6, 8.254], [5.129, 8.475], [4.872, 8.503], [4.281, 8.719]] },
  { id: 'tide-walk', name: 'The Tide Walk', half: 1.8, pts: [[4.26, 8.698], [3.523, 8.335], [3.067, 8.275], [2.533, 7.99], [1.802, 7.275], [1.491, 6.727], [1.455, 6.614], [1.473, 6.532], [1.74, 6.119], [2.325, 5.573], [2.552, 5.427]] },
  { id: 'sun-road', name: 'The Sun Road', half: 2.3, pts: [[10.135, 5.802], [11.192, 5.266], [11.649, 5.163], [11.86, 5.071], [12.058, 4.927], [13.08, 4.385], [13.584, 3.972], [13.861, 3.948], [14.01, 3.885]] },
  { id: 'salt-track', name: 'The Salt Track', half: 1.7, pts: [[13.781, 3.927], [13.535, 3.52], [13.431, 3.077], [13.323, 2.844]] },
  { id: 'bone-track', name: 'The Bone Track', half: 1.7, pts: [[14.031, 3.865], [14.213, 3.25], [14.719, 2.865]] },
  { id: 'moor-road', name: 'The Moor Road', half: 2.2, pts: [[10.344, 7.177], [11.41, 7.202], [11.734, 7.317], [12.137, 7.325], [12.469, 7.427]] },
  { id: 'claw-track', name: 'The Claw Track', half: 1.7, pts: [[12.49, 7.448], [12.861, 7.527], [13.103, 7.541], [13.425, 7.633], [14.094, 7.656]] },
  { id: 'wreckers-path', name: 'The Wreckers\' Path', half: 1.4, pts: [[13.927, 7.677], [13.865, 7.843], [13.846, 8.096], [13.907, 8.256], [14.01, 8.406]] },
  { id: 'prism-track', name: 'The Prism Track', half: 1.7, pts: [[3.24, 1.927], [3.016, 2.058], [2.72, 2.313], [2.421, 2.309], [2.016, 2.484], [1.76, 2.469]] },
  { id: 'horn-track', name: 'The Horn Track', half: 1.7, pts: [[3.26, 1.844], [3.526, 1.39], [3.85, 1.14], [4.052, 1.073]] },
  { id: 'pilgrims-stair', name: 'The Pilgrims\' Stair', half: 1.7, grade: 0.3, pts: [[9.823, 5.052], [9.781, 5.281], [9.579, 5.307], [9.398, 5.398], [9.354, 5.462], [9.166, 5.397], [9.121, 5.508], [9.017, 5.634], [8.95, 5.66], [8.865, 5.635]] },
  { id: 'slag-track', name: 'The Slag Track', half: 1.7, pts: [[11.26, 1.823], [11.456, 1.553], [11.938, 1.266], [12.135, 0.99]] },
  { id: 'ash-track', name: 'The Ash Track', half: 1.5, pts: [[14.052, 3.885], [14.454, 4.129], [14.719, 4.219]] },
  { id: 'war-path', name: 'The War Path', half: 1.5, pts: [[10.719, 5.531], [11.26, 6.052]] },
];

export const gidSettlement = (id) => GID_SETTLEMENTS.find((s) => s.id === id) || null;
