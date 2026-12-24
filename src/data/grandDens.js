/**
 * The floor plans of Casindora's two grand instances, the largest in the game: nine lesser bosses and a master in each.
 *
 *   The Starfall Orrery   a wheel: nine Houses round the rim, met one after another, galleries of turning gears between
 *                         them, dead-end works on the inside, and the Sun Engine in the middle.
 *   Castle Sangrave       a castle that sank into the wood in one night: halls either side of a drowned ward, a hedge
 *                         maze and a great hall, bent passages between them, and the throne room at the far end.
 *
 * Plain data, merged into CAS_DENS by src/data/casindoraDens.js (`planDen` there says what each entry means) and shared
 * by the client and the World 1 server. Local cells: x across, z along; the hunter comes in at the high-z end.
 *
 * Every lesser boss has a clear ring in its hall (`rings`), and what has to be walked round (`blocks`) or jumped short
 * of (`pits`) lies between that ring and the walls, in the galleries and in the side rooms.
 */
const TAU = Math.PI * 2;
const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const round1 = (v) => Math.round(v * 10) / 10;

/* ------------------------------------------------------ the Starfall Orrery ------------------------------------------------------ */

/** The middle of the wheel and how far out the Houses stand. */
const HUB = { x: 152, z: 150, out: 117 };
/** A place on the wheel: `deg` round it (90 is south, where the hunter comes in; the way on is clockwise), `out` from the hub. */
const spoke = (deg, out) => ({ x: round1(HUB.x + Math.cos((deg * TAU) / 360) * out), z: round1(HUB.z + Math.sin((deg * TAU) / 360) * out) });

/** The nine Houses, in the order they are met: [id, name, how it is dressed]. */
const HOUSES = [
  ['lantern', 'The House of the Lantern'],
  ['bull', 'The House of the Bull'],
  ['archer', 'The House of the Archer'],
  ['twins', 'The House of the Twins'],
  ['tide', 'The House of the Tide'],
  ['scales', 'The House of the Scales'],
  ['sting', 'The House of the Sting'],
  ['lion', 'The House of the Lion'],
  ['wright', "The Wright's House"],
];
const HOUSE_BOSS = ['lanternmaiden', 'brassbull', 'stararcher', 'twainblade', 'tidecrab', 'weigher', 'midnightsting', 'clockworklion', 'starwright'];
const HOUSE_R = 21;
const houseAt = (k) => 126 + 36 * k;
/** The galleries: number `k` leads to House `k`. The even ones run outside the rim and the odd ones inside it. */
const GALLERIES = ['The First Winding', 'The Idle Gear', 'The Long Winding', 'The Broken Tooth', 'The Slow Wheel', 'The Quiet Train', 'The Second Hand', 'The Counting Wheel', 'The Last Winding'];
const galleryAt = (k) => ({ deg: 108 + 36 * k, out: k % 2 ? 82 : 134.5 });
/** The works on the inside of the odd galleries: a way in and no way on. */
const WORKS = [['oilery', 'The Oilery'], ['springs', 'The Spring Store'], ['patterns', 'The Pattern Loft'], ['spheres', 'The Sphere Store']];

const houses = HOUSES.map(([id, name], k) => ({ id, name, ...spoke(houseAt(k), HOUSE_R + 96), r: HOUSE_R, h: round1(2.4 + k * 0.25), sides: 12, dressed: id }));
const galleries = GALLERIES.map((name, k) => ({ id: `gallery${k + 1}`, name, ...spoke(galleryAt(k).deg, galleryAt(k).out), r: 10.5, h: round1(2.3 + k * 0.25), sides: 8, dressed: 'gallery' }));
const works = WORKS.map(([id, name], i) => ({ id, name, ...spoke(galleryAt(i * 2 + 1).deg, 57), r: 9.5, h: round1(2.6 + i * 0.5), sides: 8, dressed: 'works' }));

/** Round a House, between its Keeper's ring and the wall: [what, how many, how far out, how large, turned by]. */
const around = (r, k, n, out, size, turn = 0, skip = () => false) => times(n, (i) => ({ k, a: (i / n) * TAU + turn, i })).filter((p) => !skip(p.a)).map((p) => ({ k: p.k, x: round1(r.x + Math.cos(p.a) * out), z: round1(r.z + Math.sin(p.a) * out), r: size }));
const houseOf = (id) => houses.find((h) => h.id === id);
/** The two ways out of a House, as angles round it: what stands there would shut them. */
const doorsOf = (k) => [galleries[k], galleries[k + 1] || { ...spoke(66, 73) }].map((g) => Math.atan2(g.z - houses[k].z, g.x - houses[k].x));
const clearOf = (k, wide = 0.42) => (a) => doorsOf(k).some((d) => Math.abs(Math.atan2(Math.sin(a - d), Math.cos(a - d))) < wide);

export const ORRERY_DEN = {
  kind: 'orrery',
  name: 'The Starfall Orrery',
  banner: ['Under the Fallen Sphere', 'The Starfall Orrery'],
  area: 'The Fallen Sphere',
  areaBanner: ['The High Meadows', 'The Fallen Sphere'],
  hint: 'The Fallen Sphere — a piece of the heavens the first elves and dwarves built between them came up through this meadow. Below it the Starfall Orrery is still turning, and Auronax, the Sunwound Wyrm, turns with it. Nine Keepers stand before him. For a party of level 95 and up. Walk into the gate to go down.',
  enterNote: 'Nine Houses stand round the wheel, and each is shut until its Keeper falls. Beyond the last of them the Escapement runs in to the Sun Engine, where Auronax lies coiled round a broken spring.',
  theme: 'cave',
  // Cut and built, not hollowed out: straight walls and straight ways.
  hewn: true,
  // What lies under the floor of it, where there is no floor: the sky it was made to hold, turning round the hub.
  fluid: 'stars',
  hub: { x: HUB.x, z: HUB.z },
  // The Tide's moat is clear sea water.
  pool: 'tide',
  // East of the Tomb of Riddles and more than a screen's reach (96) from it.
  ox: 4190,
  oz: 1200,
  w: 304,
  d: 318,
  wall: 7,
  rooms: [
    { id: 'shaft', name: 'The Fallen Shaft', x: HUB.x, z: 300, r: 8, h: 2.0, sides: 8, dressed: 'shaft' },
    { id: 'vestibule', name: 'The Vestibule of Hours', x: HUB.x, z: 266, r: 16, h: 2.0, sides: 12, dressed: 'vestibule' },
    ...houses,
    ...galleries,
    ...works,
    { id: 'escapement', name: 'The Escapement', ...spoke(66, 73), r: 12, h: 4.8, sides: 8, dressed: 'escapement' },
    { id: 'sun', name: 'The Sun Engine', x: HUB.x, z: HUB.z, r: 34, h: 5.0, sides: 18, dressed: 'sun' },
    // The broken spring behind the Engine.
    { id: 'mainspring', name: 'The Mainspring', ...spoke(252, 58), r: 10, h: 5.0, sides: 8, dressed: 'mainspring' },
  ],
  tunnels: [
    ['shaft', 'vestibule', 4],
    ['vestibule', 'gallery1', 3.4],
    // Into each House over the drop, and out of it through its ward.
    ...times(9, (k) => [`gallery${k + 1}`, HOUSES[k][0], 2.6, { over: 7 }]),
    ...times(8, (k) => [HOUSES[k][0], `gallery${k + 2}`, 3.4]),
    ...times(4, (i) => [`gallery${i * 2 + 2}`, WORKS[i][0], 2.4]),
    ['wright', 'escapement', 3.4],
    ['escapement', 'sun', 3.8],
    ['sun', 'mainspring', 3],
  ],
  blockKinds: ['gear', 'pylon', 'wall', 'bench'],
  blocks: [
    // A wheel turns in the middle of every gallery and is walked round.
    ...galleries.map((g) => ({ k: 'gear', x: g.x, z: g.z, r: 3.5 })),
    { k: 'gear', ...spoke(66, 73), r: 3.2 },
    // The vestibule's water clock.
    { k: 'gear', x: HUB.x, z: 266, r: 3 },
    // The Lantern: a ring of lamp standards.
    ...around(houseOf('lantern'), 'pylon', 10, 16.6, 1.1, 0.16, clearOf(0, 0.3)),
    // The Bull: the four rails of his ring, open at the quarters.
    ...times(4, (i) => ({ k: 'wall', x: houseOf('bull').x, z: houseOf('bull').z, r0: 15.4, r: 16.7, a: (i / 4) * TAU + 0.2, w: 0.42 })),
    // The Archer: stars that came down through the roof.
    ...around(houseOf('archer'), 'pylon', 9, 17.2, 1.5, 0.3, clearOf(2, 0.34)),
    // The Twins: pairs that mirror each other.
    ...around(houseOf('twins'), 'pylon', 8, 16.4, 1.3, TAU / 16, clearOf(3, 0.3)),
    // The Scales: the two great pans.
    ...[-1, 1].map((s) => ({ k: 'gear', x: round1(houseOf('scales').x + Math.cos(houseAt(5) * (TAU / 360) + Math.PI / 2) * s * 17.6), z: round1(houseOf('scales').z + Math.sin(houseAt(5) * (TAU / 360) + Math.PI / 2) * s * 17.6), r: 3 })),
    // The Sting: ribs run in from the wall like legs.
    ...times(10, (i) => ({ a: (i / 10) * TAU + 0.2 })).filter((p) => !clearOf(6, 0.34)(p.a)).map((p) => ({ k: 'wall', x: round1(houseOf('sting').x + Math.cos(p.a) * 18), z: round1(houseOf('sting').z + Math.sin(p.a) * 18), hw: 0.7, hd: 2.9, yaw: Math.PI / 2 - p.a })),
    // The Lion: the pillars of his den.
    ...around(houseOf('lion'), 'pylon', 14, 16.8, 1, 0.1, clearOf(7, 0.3)),
    // The Wright: benches with his unfinished work on them.
    ...times(7, (i) => ({ a: (i / 7) * TAU + 0.5 })).filter((p) => !clearOf(8, 0.42)(p.a)).map((p) => ({ k: 'bench', x: round1(houseOf('wright').x + Math.cos(p.a) * 17), z: round1(houseOf('wright').z + Math.sin(p.a) * 17), hw: 2.6, hd: 1.1, yaw: Math.PI / 2 - p.a })),
    // The Sun Engine: nine pylons, one for every House.
    ...times(9, (k) => ({ k: 'pylon', ...spoke(houseAt(k) - 6, 30.2), r: 1.6 })),
  ],
  pits: [
    // One side of every gallery has fallen in: round the wheel the other way, or over what is left of the floor.
    ...galleries.map((g, k) => ({ x: g.x, z: g.z, r0: 4.6, r: 9.6, a: ((galleryAt(k).deg + (k % 2 ? 0 : 180)) * TAU) / 360, w: 0.62 })),
    // The Lantern's two dark crescents, the Lion's and the Archer's.
    ...[1, -1].map((s) => ({ x: houseOf('lantern').x, z: houseOf('lantern').z, r0: 14.6, r: 19.4, a: (126 * TAU) / 360 + s * 0.62, w: 0.3 })),
    ...[1, -1].map((s) => ({ x: houseOf('archer').x, z: houseOf('archer').z, r0: 14.8, r: 19.6, a: (198 * TAU) / 360 + s * 0.5, w: 0.3 })),
    // The Tide's moat, all the way round it: fresh water, and bridges.
    { x: houseOf('tide').x, z: houseOf('tide').z, r0: 14.4, r: 18.6, pool: true },
    // Between the Sun Engine's pylons the floor is gone.
    ...times(9, (k) => ({ x: HUB.x, z: HUB.z, r0: 28.4, r: 32.6, a: ((houseAt(k) + 12) * TAU) / 360, w: 0.2 })),
  ],
  decks: [
    ...doorsOf(4).map((a) => ({ x: round1(houseOf('tide').x + Math.cos(a) * 16.5), z: round1(houseOf('tide').z + Math.sin(a) * 16.5), hw: 2.6, hd: 3.4, yaw: Math.PI / 2 - a })),
    ...[Math.PI / 2, -Math.PI / 2].map((t) => (houseAt(4) * TAU) / 360 + t).map((a) => ({ x: round1(houseOf('tide').x + Math.cos(a) * 16.5), z: round1(houseOf('tide').z + Math.sin(a) * 16.5), hw: 1.6, hd: 3.4, yaw: Math.PI / 2 - a })),
  ],
  /** The ground each boss keeps to: [room, dx, dz, r]. */
  rings: {
    ...Object.fromEntries(HOUSE_BOSS.map((type, k) => [type, [HOUSES[k][0], 0, 0, 14]])),
    sunwyrm: ['sun', 0, 0, 27],
  },
  spawn: { x: HUB.x, z: 297 },
  gate: { x: HUB.x, z: 305 },
  // [type, room, turn, out, crew]. A Keeper and the household fall and return together, and the way on stays shut
  // while any of them stands. Those with no crew are the works' own and come back by themselves.
  posts: [
    ['brasssentinel', 'vestibule', 4.0, 0.62], ['brasssentinel', 'vestibule', 5.4, 0.62], ['cogmite', 'vestibule', 0.6, 0.55], ['cogmite', 'vestibule', 2.5, 0.55],
    ...times(9, (k) => {
      const [a, b] = doorsOf(k);
      const g = `gallery${k + 1}`;
      const away = Math.atan2(galleries[k].z - HUB.z, galleries[k].x - HUB.x) + (k % 2 ? Math.PI : 0);
      const crew = k + 1;
      const pair = [['brasssentinel', 'starreader'], ['brasssentinel', 'clockhound'], ['starreader', 'brasssentinel'], ['clockhound', 'brasssentinel'], ['cogmite', 'starreader'], ['brasssentinel', 'springwinder'], ['cogmite', 'starreader'], ['clockhound', 'brasssentinel'], ['starreader', 'springwinder']][k];
      return [
        [['cogmite', 'clockhound', 'brasssentinel'][k % 3], g, away + 0.75, 0.72], [['brasssentinel', 'starreader', 'cogmite'][k % 3], g, away - 0.75, 0.72], [k > 3 ? 'springwinder' : 'cogmite', g, away, 0.72],
        [HOUSE_BOSS[k], HOUSES[k][0], 0, 0, crew],
        [pair[0], HOUSES[k][0], a + 0.62, 0.62, crew], [pair[0], HOUSES[k][0], a - 0.62, 0.62, crew], [pair[1], HOUSES[k][0], b + 0.55, 0.62, crew], [pair[1], HOUSES[k][0], b - 0.55, 0.62, crew],
      ];
    }).flat(),
    ...WORKS.flatMap(([id], i) => [['springwinder', id, 1.2, 0.3], [i % 2 ? 'starreader' : 'cogmite', id, 3.4, 0.5], [i % 2 ? 'brasssentinel' : 'cogmite', id, 5.4, 0.5]]),
    ['springwinder', 'escapement', 3.6, 0.6, 10], ['springwinder', 'escapement', 0.4, 0.6, 10], ['brasssentinel', 'escapement', 2.4, 0.62, 10], ['brasssentinel', 'escapement', 5.4, 0.62, 10], ['starreader', 'escapement', 4.6, 0.62, 10],
    ['sunwyrm', 'sun', 0, 0],
  ],
  delay: 240,
  level: 95,
};

/* -------------------------------------------------------- Castle Sangrave -------------------------------------------------------- */

const MID = 150;
/** A hedge round the middle of the garden, `half` out, `gap` cells left open at each of `gaps` [side, where along it]. */
function hedge(x, z, half, gaps, gap = 2.3) {
  const out = [];
  const T = 0.8;
  for (const [side, dx, dz] of [['n', 0, -1], ['s', 0, 1], ['w', -1, 0], ['e', 1, 0]]) {
    const cuts = gaps.filter(([s]) => s === side).map(([, at]) => at).sort((a, b) => a - b);
    let from = -half - T;
    for (const at of [...cuts.map((c) => [c - gap, c + gap]), [half + T, null]]) {
      const len = at[0] - from;
      if (len > 0.5) {
        const mid = from + len / 2;
        out.push(dx ? { k: 'hedge', x: x + dx * half, z: z + mid, hw: T, hd: len / 2 } : { k: 'hedge', x: x + mid, z: z + dz * half, hw: len / 2, hd: T });
      }
      from = at[1];
    }
  }
  return out;
}

const GARDEN = { x: MID, z: 232 };
const WARD = { x: MID, z: 300 };

export const SANGRAVE_DEN = {
  kind: 'sangrave',
  name: 'Castle Sangrave',
  banner: ['Under the Sable Gatehouse', 'Castle Sangrave'],
  area: 'The Sable Gatehouse',
  areaBanner: ['The Eastern Woods', 'The Sable Gatehouse'],
  hint: 'The Sable Gatehouse — the top of the gate is all that shows of Castle Sangrave. Lord Vorkhail made a bargain that nobody under his roof would die, and nobody has. Nine of his household stand between you and his table. For a party of level 97 and up. Walk into the gate to go down.',
  enterNote: 'Each door of the castle opens when those who keep it are down: the knight of the barbican, the kennels and the larder, the garden, the chapel and the dungeon, the ballroom and the library, and the belfry. Lord Sangrave dines beyond them.',
  theme: 'cave',
  hewn: true,
  fluid: 'blood',
  // East of the Starfall Orrery and more than a screen's reach (96) from it.
  ox: 4594,
  oz: 1200,
  w: 300,
  d: 416,
  wall: 7,
  rooms: [
    { id: 'gatehouse', name: 'The Sunken Gate', x: MID, z: 396, r: 9, h: 2.0, square: true, dressed: 'gatehouse' },
    { id: 'barbican', name: 'The Barbican', x: MID, z: 358, r: 19, h: 2.0, square: true, dressed: 'barbican' },
    { id: 'ward', name: 'The Drowned Ward', x: WARD.x, z: WARD.z, r: 23, rx: 26, rz: 22, h: 2.4, square: true, dressed: 'ward' },
    { id: 'kennels', name: 'The Kennels', x: 78, z: 306, r: 18, rx: 22, rz: 18, h: 2.4, square: true, dressed: 'kennels' },
    { id: 'stables', name: 'The Black Stables', x: 31, z: 306, r: 11, h: 2.4, square: true, dressed: 'stables' },
    { id: 'larder', name: 'The Larder', x: 222, z: 306, r: 18, rx: 22, rz: 18, h: 2.2, square: true, dressed: 'larder' },
    { id: 'scullery', name: 'The Scullery', x: 269, z: 306, r: 11, h: 2.2, square: true, dressed: 'scullery' },
    { id: 'garden', name: 'The Red Garden', x: GARDEN.x, z: GARDEN.z, r: 30, h: 3.0, square: true, dressed: 'garden' },
    { id: 'chapel', name: 'The Chapel of the Long Night', x: 70, z: 238, r: 18, rx: 25, rz: 18, h: 3.2, square: true, dressed: 'chapel' },
    { id: 'ossuary', name: 'The Ossuary', x: 24, z: 238, r: 9.5, h: 3.2, square: true, dressed: 'ossuary' },
    { id: 'dungeon', name: 'The Dungeon', x: 230, z: 238, r: 18, rx: 25, rz: 18, h: 2.6, square: true, dressed: 'dungeon' },
    { id: 'oubliette', name: 'The Oubliette', x: 276, z: 238, r: 9.5, h: 2.6, square: true, dressed: 'oubliette' },
    { id: 'hall', name: 'The Great Hall', x: MID, z: 162, r: 22, rx: 31, rz: 22, h: 3.6, square: true, dressed: 'hall' },
    { id: 'ballroom', name: 'The Ballroom', x: 72, z: 162, r: 22, rx: 24, rz: 22, h: 3.8, square: true, dressed: 'ballroom' },
    { id: 'mirrors', name: 'The Gallery of Mirrors', x: 25, z: 162, r: 10.5, h: 3.8, square: true, dressed: 'mirrors' },
    { id: 'library', name: 'The Library', x: 228, z: 162, r: 22, rx: 24, rz: 22, h: 3.8, square: true, dressed: 'library' },
    { id: 'archive', name: 'The Shut Archive', x: 275, z: 162, r: 10.5, h: 3.8, square: true, dressed: 'archive' },
    { id: 'belfry', name: 'The Belfry', x: MID, z: 106, r: 18, h: 4.6, sides: 8, dressed: 'belfry' },
    { id: 'throne', name: 'The Long Table', x: MID, z: 52, r: 24, rx: 28, rz: 24, h: 5.2, square: true, dressed: 'throne' },
    // What the bargain is kept in, behind the throne.
    { id: 'font', name: 'The Font', x: MID, z: 14, r: 8, h: 5.2, square: true, dressed: 'font' },
  ],
  tunnels: [
    ['gatehouse', 'barbican', 4],
    ['barbican', 'ward', 3.8],
    // Bent passages, a side room at the end of each.
    ['ward', 'kennels', 3, { via: [[112, 300], [112, 306]] }], ['kennels', 'stables', 2.6],
    ['ward', 'larder', 3, { via: [[188, 300], [188, 306]] }], ['larder', 'scullery', 2.6],
    ['ward', 'garden', 3.8],
    ['garden', 'chapel', 3, { via: [[108, 232], [108, 238]] }], ['chapel', 'ossuary', 2.4],
    ['garden', 'dungeon', 3, { via: [[192, 232], [192, 238]] }], ['dungeon', 'oubliette', 2.4],
    ['garden', 'hall', 3.8],
    ['hall', 'ballroom', 3], ['ballroom', 'mirrors', 2.6],
    ['hall', 'library', 3], ['library', 'archive', 2.6],
    ['hall', 'belfry', 3.8],
    ['belfry', 'throne', 4],
    ['throne', 'font', 3],
  ],
  blockKinds: ['hedge', 'stone', 'pillar', 'table', 'pew', 'case', 'cage', 'tomb'],
  blocks: [
    // The barbican: walls to come in between, and four braziers' piers round the knight's ground.
    ...[-1, 1].flatMap((s) => [{ k: 'stone', x: MID + s * 11, z: 373, hw: 8, hd: 0.9 }, { k: 'pillar', x: MID + s * 16.4, z: 345, r: 1.3 }, { k: 'pillar', x: MID + s * 16.4, z: 361, r: 1.3 }]),
    // The kennels: pens along both long walls, a gap to each.
    ...times(4, (i) => 62 + i * 9.6).flatMap((x) => [-1, 1].map((s) => ({ k: 'cage', x: round1(x + (s > 0 ? 3 : 0)), z: 306 + s * 15.6, hw: 0.6, hd: 2.4 }))),
    // The larder: hanging sides, and butcher's blocks at the walls.
    ...times(5, (i) => ({ k: 'table', x: round1(206 + i * 8), z: 321.4, hw: 2.2, hd: 1 })), ...times(5, (i) => ({ k: 'table', x: round1(206 + i * 8), z: 290.6, hw: 2.2, hd: 1 })),
    { k: 'case', x: 31, z: 306, hw: 1, hd: 5 }, { k: 'table', x: 269, z: 306, hw: 4.6, hd: 1.2 },
    // The garden: three hedges, no two of their gaps in line.
    ...hedge(GARDEN.x, GARDEN.z, 15.6, [['n', -8], ['s', 8]]),
    ...hedge(GARDEN.x, GARDEN.z, 21, [['n', 15], ['s', -15], ['w', 11], ['e', -11]]),
    ...hedge(GARDEN.x, GARDEN.z, 26, [['s', 17], ['n', -17], ['w', -18], ['e', 18]]),
    // What stops a hunter walking all the way round between two of them.
    { k: 'hedge', x: GARDEN.x + 18.3, z: GARDEN.z + 3, hw: 2, hd: 0.8 }, { k: 'hedge', x: GARDEN.x - 18.3, z: GARDEN.z - 3, hw: 2, hd: 0.8 },
    { k: 'hedge', x: GARDEN.x + 4, z: GARDEN.z + 23.5, hw: 0.8, hd: 1.8 }, { k: 'hedge', x: GARDEN.x - 4, z: GARDEN.z - 23.5, hw: 0.8, hd: 1.8 },
    // The chapel: pews either side of the way up to the altar, which is at the west end.
    ...times(4, (i) => 81 + i * 3.4).flatMap((x) => [-1, 1].map((s) => ({ k: 'pew', x: round1(x), z: 238 + s * 9.6, hw: 0.8, hd: 6 }))),
    ...[-1, 1].map((s) => ({ k: 'pillar', x: 50, z: 238 + s * 15.4, r: 1.3 })),
    { k: 'tomb', x: 24, z: 238, hw: 1.4, hd: 2.8 },
    // The dungeon: cells down both sides, and the cages that hang over the way in.
    ...times(3, (i) => 209 + i * 5).flatMap((x) => [-1, 1].map((s) => ({ k: 'cage', x: round1(x), z: 238 + s * 10.4, r: 1.7 }))),
    ...[-1, 1].flatMap((s) => times(3, (i) => ({ k: 'stone', x: 230 + i * 9, z: 238 + s * 15.8, hw: 0.7, hd: 2.4 }))),
    { k: 'cage', x: 276, z: 238, r: 2 },
    // The Great Hall: four long tables, laid, and the piers that carry the roof.
    ...[-1, 1].flatMap((s) => [{ k: 'table', x: MID + s * 11, z: 170, hw: 1.5, hd: 8 }, { k: 'table', x: MID + s * 11, z: 151, hw: 1.5, hd: 6 }, { k: 'table', x: MID + s * 21, z: 171.5, hw: 1.5, hd: 7 }, { k: 'table', x: MID + s * 21, z: 151, hw: 1.5, hd: 6 }]),
    ...[-1, 1].flatMap((s) => [150, 162, 174].map((z) => ({ k: 'pillar', x: MID + s * 28.4, z: z + (z === 162 ? 8 : 0), r: 1.2 }))),
    // The ballroom: a colonnade round the dancing floor.
    ...times(16, (i) => ({ a: ((i + 0.5) / 16) * TAU })).map((p) => ({ k: 'pillar', x: round1(72 + Math.cos(p.a) * 18.4), z: round1(162 + Math.sin(p.a) * 17.6), r: 1 })),
    ...[-1, 1].map((s) => ({ k: 'case', x: 25 + s * 3.6, z: 162 + s * 2.6, hw: 0.7, hd: 6 })),
    // The library: stacks out from the walls, close enough together to be lost between.
    ...times(5, (i) => 212 + i * 8).flatMap((x) => [{ k: 'case', x, z: 179.4, hw: 0.9, hd: 2.9 }, { k: 'case', x: x + 2, z: 144.6, hw: 0.9, hd: 2.9 }]),
    ...[-1, 1].map((s) => ({ k: 'case', x: 249.6, z: 162 + s * 8.6, hw: 1.8, hd: 0.9 })),
    ...times(3, (i) => ({ k: 'case', x: 269.6 + i * 5.4, z: 162 + (i % 2 ? 3 : -3), hw: 0.8, hd: 5.6 })),
    // The belfry: the bells that have come down, and one pier at each corner.
    ...times(8, (i) => ({ k: 'pillar', x: round1(MID + Math.cos((i / 8) * TAU + TAU / 16) * 16.6), z: round1(106 + Math.sin((i / 8) * TAU + TAU / 16) * 16.6), r: 1.4 })),
    // The Long Table: the piers of the last hall.
    ...[-1, 1].flatMap((s) => times(4, (i) => ({ k: 'pillar', x: MID + s * 24.4, z: 36 + i * 11, r: 1.3 }))),
  ],
  pits: [
    // The ward has been under water for three hundred years, but for the ways the household keeps up out of it.
    { x: WARD.x, z: WARD.z, hw: 24, hd: 20, pool: true },
    // The font itself, and the runnels that feed it.
    { x: MID, z: 13, r: 4.4 },
    ...[-1, 1].map((s) => ({ x: MID + s * 20, z: 52, hw: 1.2, hd: 17 })),
    // The oil in the dungeon's drains, and the pit in the larder nobody asks about.
    { x: 240, z: 306, hw: 1.4, hd: 7 },
  ],
  decks: [
    // Up from the barbican, and round: the way through the ward doubles back on itself.
    { x: WARD.x, z: 314, hw: 3, hd: 9 },
    { x: WARD.x, z: 306, hw: 17, hd: 2.4 },
    ...[-1, 1].map((s) => ({ x: WARD.x + s * 15, z: 298, hw: 2.4, hd: 10 })),
    ...[-1, 1].map((s) => ({ x: WARD.x + s * 20, z: 300, hw: 7, hd: 2.4 })),
    { x: WARD.x, z: 290, hw: 17, hd: 2.4 },
    { x: WARD.x, z: 284, hw: 3, hd: 7 },
    // The one dry place in the middle of it.
    { x: WARD.x, z: 298, r: 4.4 },
    { x: WARD.x, z: 294, hw: 1.4, hd: 4 },
  ],
  rings: {
    bleedingknight: ['barbican', 0, -4, 14],
    moonbound: ['kennels', 0, 0, 12.6],
    larderthing: ['larder', -2, 0, 14],
    redhuntress: ['garden', 0, 0, 14.4],
    bloodabbess: ['chapel', -7, 0, 14.5],
    headsman: ['dungeon', 7, 0, 13],
    maskedcount: ['ballroom', 0, 0, 15.6],
    chandelierwidow: ['library', 0, 0, 14],
    belfryfiend: ['belfry', 0, 0, 14.4],
    undyinglord: ['throne', 0, 2, 18],
  },
  spawn: { x: MID, z: 392 },
  gate: { x: MID, z: 401 },
  // A door opens when every crew of its tier is down (the wards in src/data/grandBosses.js).
  posts: [
    // Nobody waits under the gate itself: a hunter gets a moment to look at the place.
    ['kennelhound', 'barbican', 1.15, 0.5], ['palefootman', 'barbican', 2.0, 0.5],
    ['bleedingknight', 'barbican', -Math.PI / 2, 0.21, 1], ['palefootman', 'barbican', 3.7, 0.72, 1], ['palefootman', 'barbican', 5.7, 0.72, 1], ['castlehalberd', 'barbican', 4.2, 0.78, 1], ['castlehalberd', 'barbican', 5.2, 0.78, 1],
    ['palefootman', 'ward', 1.05, 0.5], ['palefootman', 'ward', 2.1, 0.5], ['redhandmaid', 'ward', 3.4, 0.62], ['redhandmaid', 'ward', 6.0, 0.62], ['castlehalberd', 'ward', 4.9, 0.12], ['kennelhound', 'ward', 4.2, 0.6], ['kennelhound', 'ward', 5.2, 0.6],
    ['moonbound', 'kennels', 0, 0, 2], ['kennelhound', 'kennels', 0.7, 0.62, 2], ['kennelhound', 'kennels', 5.6, 0.62, 2], ['kennelhound', 'kennels', 2.4, 0.62, 2], ['kennelhound', 'kennels', 3.9, 0.62, 2],
    ['castlehalberd', 'stables', 0.2, 0.6], ['kennelhound', 'stables', 2.4, 0.6], ['kennelhound', 'stables', 3.9, 0.6], ['redhandmaid', 'stables', 5.2, 0.6],
    ['larderthing', 'larder', Math.PI, 0.09, 3], ['candlecrawler', 'larder', 0.8, 0.6, 3], ['candlecrawler', 'larder', 5.5, 0.6, 3], ['palefootman', 'larder', 2.5, 0.64, 3], ['palefootman', 'larder', 3.8, 0.64, 3],
    ['castlehalberd', 'scullery', 3.0, 0.6], ['candlecrawler', 'scullery', 0.8, 0.6], ['candlecrawler', 'scullery', 5.6, 0.6], ['redhandmaid', 'scullery', 1.57, 0.6],
    ['redhuntress', 'garden', 0, 0, 4], ['kennelhound', 'garden', 0.6, 0.36, 4], ['kennelhound', 'garden', 3.7, 0.36, 4], ['redhandmaid', 'garden', 2.2, 0.36, 4], ['redhandmaid', 'garden', 5.3, 0.36, 4],
    ['palefootman', 'garden', 0.35, 0.62], ['palefootman', 'garden', 3.5, 0.62], ['candlecrawler', 'garden', 1.57, 0.93], ['kennelhound', 'garden', 4.71, 0.93], ['candlecrawler', 'garden', 2.9, 0.93], ['palefootman', 'garden', 6.0, 0.93],
    ['bloodabbess', 'chapel', Math.PI, 0.28, 5], ['redhandmaid', 'chapel', 2.5, 0.72, 5], ['redhandmaid', 'chapel', 3.8, 0.72, 5], ['palefootman', 'chapel', 0.05, 0.3, 5], ['palefootman', 'chapel', 6.2, 0.62, 5],
    ['castlehalberd', 'ossuary', 0.6, 0.62], ['candlecrawler', 'ossuary', 2.4, 0.62], ['candlecrawler', 'ossuary', 4.2, 0.62], ['redhandmaid', 'ossuary', 5.6, 0.62],
    ['headsman', 'dungeon', 0, 0.28, 6], ['castlehalberd', 'dungeon', 0.7, 0.62, 6], ['castlehalberd', 'dungeon', 5.6, 0.62, 6], ['palefootman', 'dungeon', 3.0, 0.4, 6], ['kennelhound', 'dungeon', 3.3, 0.7, 6],
    ['castlehalberd', 'oubliette', 2.6, 0.62], ['candlecrawler', 'oubliette', 0.8, 0.62], ['candlecrawler', 'oubliette', 5.4, 0.62], ['palefootman', 'oubliette', 4.0, 0.62],
    ['palefootman', 'hall', 1.57, 0.5], ['palefootman', 'hall', 4.71, 0.5], ['castlehalberd', 'hall', 0, 0], ['castlehalberd', 'hall', 3.14, 0.2], ['redhandmaid', 'hall', 0.75, 0.75], ['redhandmaid', 'hall', 3.9, 0.75], ['kennelhound', 'hall', 2.4, 0.75], ['candlecrawler', 'hall', 5.5, 0.75],
    ['maskedcount', 'ballroom', 0, 0, 7], ['redhandmaid', 'ballroom', 0.9, 0.6, 7], ['redhandmaid', 'ballroom', 2.3, 0.6, 7], ['palefootman', 'ballroom', 4.0, 0.6, 7], ['palefootman', 'ballroom', 5.4, 0.6, 7],
    ['redhandmaid', 'mirrors', 1.57, 0.6], ['redhandmaid', 'mirrors', 4.71, 0.6], ['palefootman', 'mirrors', 3.14, 0.75], ['candlecrawler', 'mirrors', 0, 0.7],
    ['chandelierwidow', 'library', 0, 0, 8], ['candlecrawler', 'library', 0.8, 0.6, 8], ['candlecrawler', 'library', 2.3, 0.6, 8], ['candlecrawler', 'library', 3.9, 0.6, 8], ['candlecrawler', 'library', 5.5, 0.6, 8],
    ['castlehalberd', 'archive', 1.57, 0.7], ['redhandmaid', 'archive', 4.71, 0.7], ['candlecrawler', 'archive', 0, 0.75], ['candlecrawler', 'archive', 3.14, 0.75],
    ['belfryfiend', 'belfry', 0, 0, 9], ['castlehalberd', 'belfry', 0.9, 0.66, 9], ['castlehalberd', 'belfry', 2.24, 0.66, 9], ['kennelhound', 'belfry', 4.0, 0.66, 9], ['kennelhound', 'belfry', 5.4, 0.66, 9],
    ['castlehalberd', 'throne', 1.0, 0.8, 10], ['castlehalberd', 'throne', 2.14, 0.8, 10], ['redhandmaid', 'throne', 0.3, 0.66, 10], ['redhandmaid', 'throne', 2.84, 0.66, 10],
    ['undyinglord', 'throne', Math.PI / 2, 0.08],
  ],
  delay: 240,
  level: 97,
};
