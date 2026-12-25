/**
 * Glassfall Vale, the PvP battlefield.
 *
 * Where the Ninth Gate burst, gateglass rained on a highland vale and it is still coming up out of the ground. The Guild
 * chartered two companies to bring it in, the Cinderguard and the Stormwake, and wrote both charters for the same
 * ground. Five works stand in the vale. A company that flies its colours over one draws gateglass from it, and draws it
 * faster for every other it holds; the first to bring in the mode's full tally wins the day.
 *
 * World 1 runs a battle (server/pvpField.js) on the Colosseum's own fighting rules; every screen builds the same vale
 * (src/world/battlefield.js). The lie of the land is here so both agree on it: where the works and the camps are, what
 * stands in the way of a step or a shot, how high the ground is, and how a company's fighters find their way about.
 *
 * Everything is in metres from the middle of the vale: -z is north, +x is east. The Cinderguard camp in the north-west
 * and the Stormwake in the south-east, and the vale is the same folded over the line between its other two corners, so
 * neither company has the better ground.
 */

export const FIELD_ID = 'glassfall';
export const FIELD_NAME = 'Glassfall Vale';
/** The middle of the ground set aside for the vale (world coordinates), and the height of its open ground. */
export const FIELD_CENTRE = { x: 2500, y: 4, z: -620 };
/** Half the width of the vale: a hunter's own middle may stand this far from the middle, east-west or north-south. */
export const FIELD_HALF = 96;
/** The ground drawn round it, past where anyone can walk. */
export const FIELD_SPAN = 224;

/** The two companies, in the Colosseum's team order: 0 Crimson, 1 Azure. */
export const COMPANIES = [
  {
    id: 'cinderguard', name: 'the Cinderguard', short: 'Cinderguard', camp: 'Emberhold', color: 0xe2483d,
    line: 'Charcoal burners, smiths and old soldiers of the northern keeps. They hold that gateglass belongs in a forge.',
  },
  {
    id: 'stormwake', name: 'the Stormwake', short: 'Stormwake', camp: 'Wakehold', color: 0x3f8cff,
    line: 'Salters, shipwrights and reef hunters of the south shore. They hold that gateglass belongs under a keel.',
  },
];

/** Fold a place over the line between the south-west and north-east corners: what one company has, the other has there. */
export const fold = (p) => ({ ...p, x: -p.z, z: -p.x });

const CAMP = { x: -76, z: -76 };
const CRAG = { x: -52, z: 52 };
const DELVE = { x: 52, z: -52 };
const KILNS = { x: -38, z: -50 };

/** How high the Beacon Crag stands over the vale, and how deep the Delve is cut under it. */
export const CRAG_RISE = 6;
export const DELVE_DROP = 5;
const CRAG_TOP = 17;
const CRAG_FOOT = 19.5;
const DELVE_FLOOR = 16;
const DELVE_RIM = 18.5;
/** The moat round the Broken Gate: the isle's edge, the far bank, and how far the water's top lies under open ground. */
export const MOAT = { r0: 15, r1: 25, level: -0.55, bed: -1.7 };
const ISLE_RISE = 0.5;
/** Half the angle each causeway takes out of the moat, seen from the middle of the isle. */
const CAUSEWAY = 0.19;

/**
 * A ramp: a straight slope `hw` to either side of the line from `x, z` along `ux, uz`, level with one end's ground at
 * `a` metres along it and with the other's at `b`.
 */
const ramp = (at, ux, uz, a, b, from, to, hw = 3.6) => ({ x: at.x, z: at.z, ux, uz, a, b, from, to, hw });
const R2 = Math.SQRT1_2;
/** Up to the Crag from the north and from the east; down into the Delve from the west, the south and the far corner. */
export const RAMPS = [
  ramp(CRAG, 0, -1, CRAG_TOP - 1, 31, CRAG_RISE, 0),
  ramp(CRAG, 1, 0, CRAG_TOP - 1, 31, CRAG_RISE, 0),
  ramp(DELVE, -1, 0, DELVE_FLOOR - 5, 23, -DELVE_DROP, 0),
  ramp(DELVE, 0, 1, DELVE_FLOOR - 5, 23, -DELVE_DROP, 0),
  ramp(DELVE, R2, -R2, DELVE_FLOOR - 5, 23, -DELVE_DROP, 0),
];

const onRamp = (r, lx, lz, pad = 0) => {
  const dx = lx - r.x;
  const dz = lz - r.z;
  const along = dx * r.ux + dz * r.uz;
  const across = Math.abs(dx * r.uz - dz * r.ux);
  return across <= r.hw + pad && along >= r.a - pad && along <= r.b + pad ? (along - r.a) / (r.b - r.a) : -1;
};

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * How far the ground at a place lies over or under the vale's open ground (metres from the middle). `wide` is for
 * drawing it: the ramps, the top of the Crag and the floor of the Delve are that much wider than a hunter can walk
 * them, so the ground a metre-wide mesh draws under their feet at the very edge is the ground they stand on.
 */
export function fieldRise(lx, lz, wide = 0) {
  for (const r of RAMPS) {
    const t = onRamp(wide ? { ...r, hw: r.hw + wide } : r, lx, lz);
    if (t >= 0) return r.from + (r.to - r.from) * Math.min(1, Math.max(0, t));
  }
  const crag = Math.hypot(lx - CRAG.x, lz - CRAG.z);
  if (crag < CRAG_FOOT) return CRAG_RISE * (1 - smooth(CRAG_TOP + wide, CRAG_FOOT, crag));
  const delve = Math.hypot(lx - DELVE.x, lz - DELVE.z);
  if (delve < DELVE_RIM) return -DELVE_DROP * (1 - smooth(DELVE_FLOOR + wide, DELVE_RIM, delve));
  const d = Math.hypot(lx, lz);
  if (d < MOAT.r1 + 2) {
    const turn = Math.abs(((Math.atan2(lz, lx) + Math.PI * 2) % (Math.PI / 2)) - Math.PI / 4);
    // The isle and its four causeways stand a little proud of the vale; between them the bed falls away.
    const dry = d <= MOAT.r0 || turn < CAUSEWAY;
    if (dry) return ISLE_RISE * (1 - smooth(MOAT.r1 - 2, MOAT.r1 + 2, d));
    const edge = Math.min(d - MOAT.r0, MOAT.r1 - d);
    const bank = Math.min(1, Math.max(0, (turn - CAUSEWAY) * d / 1.4));
    return d < MOAT.r1 ? MOAT.bed * Math.min(1, Math.max(0, edge / 2.2)) * bank : 0;
  }
  // The open vale rolls a little: never enough to hide anyone, enough not to be a table.
  const swell = (x, z) => Math.sin(x * 0.061 + 1.3) * Math.cos(z * 0.047 - 0.4) * 0.22;
  const roll = swell(lx, lz) + swell(-lz, -lx) + Math.sin((lx - lz) * 0.023) * 0.3;
  const flat = Math.min(
    smooth(CRAG_FOOT, CRAG_FOOT + 8, crag), smooth(DELVE_RIM, DELVE_RIM + 8, delve), smooth(MOAT.r1 + 2, MOAT.r1 + 10, d),
    ...[CAMP, fold(CAMP), KILNS, fold(KILNS)].map((p) => smooth(15, 24, Math.hypot(lx - p.x, lz - p.z))),
    ...RAMPS.map((r) => (onRamp(r, lx, lz, 5) >= 0 ? 0 : 1)),
  );
  return roll * flat;
}

/** The height of the ground under a point of the world that lies in the vale. */
export const fieldGround = (x, z) => FIELD_CENTRE.y + fieldRise(x - FIELD_CENTRE.x, z - FIELD_CENTRE.z);

/* ------------------------------------------------ what stands where ------------------------------------------------ */

/**
 * Obstacles, as the coliseums write theirs (src/data/arenas.js): `tall` stops a step and a shot, `low` a step only, and
 * `pit` is somewhere no one can stand that a shot crosses freely: the moat, a cliff's face, the side of a ramp.
 */
const TAU = Math.PI * 2;
const ringPiece = (at, r0, r1, a0, a1, kind, piece) => ({ kind, piece, x: at.x, z: at.z, r0, r1, a0, a1 });
/** A ring with gaps: `gaps` are [middle, half-width] turns that stay open. */
function ringWithGaps(at, r0, r1, gaps, kind, piece) {
  const open = gaps.map(([mid, half]) => [((mid - half) % TAU + TAU) % TAU, 2 * half]).sort((a, b) => a[0] - b[0]);
  return open.map(([from, wide], i) => {
    const next = open[(i + 1) % open.length][0] + (i + 1 === open.length ? TAU : 0);
    return ringPiece(at, r0, r1, from + wide, next, kind, piece);
  });
}
const turnOf = (ux, uz) => Math.atan2(uz, ux);
/** The two sides of a ramp, where its slope stands clear of the ground beside it. */
const rampSides = (r) => [-1, 1].map((s) => {
  const mid = (r.a + r.b) / 2 - 0.6;
  const off = r.hw + 0.9;
  return {
    kind: 'pit', piece: 'rampside', hw: (r.b - r.a) / 2 - 0.6, hd: 0.9, a: -turnOf(r.ux, r.uz),
    x: r.x + r.ux * mid - r.uz * off * s, z: r.z + r.uz * mid + r.ux * off * s,
  };
});
const rampGap = (r, at) => [turnOf(r.ux, r.uz), Math.asin((r.hw + 0.2) / at)];

const CRAG_RAMPS = RAMPS.filter((r) => r.x === CRAG.x && r.z === CRAG.z);
const DELVE_RAMPS = RAMPS.filter((r) => r.x === DELVE.x && r.z === DELVE.z);
const DIAGONALS = [0.25, 0.75, 1.25, 1.75].map((k) => k * Math.PI);

/** What one company has and the other has folded over: the camp, the home works, and cover along the ways. */
const HALF = [
  // Emberhold's palisade, open to the south-east.
  ...ringWithGaps(CAMP, 13, 14.2, [[Math.PI / 4, 0.36]], 'tall', 'palisade'),
  { kind: 'tall', piece: 'tent', x: CAMP.x - 6.5, z: CAMP.z - 1.5, r: 2.3 },
  { kind: 'tall', piece: 'tent', x: CAMP.x - 1.5, z: CAMP.z - 6.5, r: 2.3 },
  { kind: 'low', piece: 'crates', x: CAMP.x + 6.2, z: CAMP.z - 5.6, hw: 1.5, hd: 1, a: 0.6 },
  // The Kilns: three charcoal kilns round a yard, their wood stacked by.
  { kind: 'tall', piece: 'kiln', x: KILNS.x - 7.5, z: KILNS.z - 4, r: 2.5 },
  { kind: 'tall', piece: 'kiln', x: KILNS.x + 1, z: KILNS.z - 9, r: 2.5 },
  { kind: 'tall', piece: 'kiln', x: KILNS.x + 8.5, z: KILNS.z - 2.5, r: 2.5 },
  { kind: 'low', piece: 'stack', x: KILNS.x - 9, z: KILNS.z - 11, hw: 2.4, hd: 1, a: 0.5 },
  { kind: 'low', piece: 'stack', x: KILNS.x + 9, z: KILNS.z + 6, hw: 2.4, hd: 1, a: -0.4 },
  { kind: 'low', piece: 'cart', x: KILNS.x + 10, z: KILNS.z - 9, hw: 1.5, hd: 0.9, a: 0.1 },
  // Cover on the way from the camp to the Gate, to the Crag and to the Delve.
  { kind: 'tall', piece: 'rock', x: -61, z: -28, r: 2.2 },
  { kind: 'tall', piece: 'rock', x: -22, z: -62, r: 1.9 },
  { kind: 'tall', piece: 'rock', x: -40, z: -18, r: 1.7 },
  { kind: 'tall', piece: 'rock', x: -17, z: -42, r: 2.1 },
  { kind: 'tall', piece: 'rock', x: -85, z: 6, r: 2.4 },
  { kind: 'tall', piece: 'rock', x: 6, z: -78, r: 2.2 },
  { kind: 'tall', piece: 'tree', x: -62, z: -44, r: 0.7 },
  { kind: 'tall', piece: 'tree', x: -50, z: -66, r: 0.7 },
  { kind: 'tall', piece: 'tree', x: -24, z: -36, r: 0.7 },
  { kind: 'tall', piece: 'tree', x: -66, z: -12, r: 0.7 },
  { kind: 'tall', piece: 'tree', x: -80, z: 26, r: 0.7 },
  { kind: 'tall', piece: 'tree', x: -58, z: 12, r: 0.7 },
  { kind: 'tall', piece: 'tree', x: -8, z: -64, r: 0.7 },
  { kind: 'tall', piece: 'tree', x: 24, z: -82, r: 0.7 },
  { kind: 'tall', piece: 'tree', x: 14, z: -58, r: 0.7 },
  { kind: 'tall', piece: 'tree', x: -84, z: -40, r: 0.7 },
  { kind: 'tall', piece: 'tree', x: -40, z: -84, r: 0.7 },
  { kind: 'tall', piece: 'tree', x: -88, z: 60, r: 0.7 },
  { kind: 'low', piece: 'wall', x: -40, z: -2, hw: 3.4, hd: 0.5, a: 0 },
  { kind: 'low', piece: 'wall', x: -46, z: -22, hw: 3.2, hd: 0.5, a: -0.3 },
  { kind: 'low', piece: 'wall', x: 20, z: -66, hw: 3.2, hd: 0.5, a: 1.2 },
  { kind: 'low', piece: 'wall', x: -46, z: -36, hw: 2.8, hd: 0.5, a: -0.7 },
  // Fallen stones of the Gate, on the isle.
  { kind: 'low', piece: 'rubble', x: -12.6, z: -2, hw: 1.5, hd: 0.9, a: 0.4 },
];

/** What a folded piece is called on the Stormwake's side: their works boil salt where the Cinderguard burn charcoal. */
const FOLDED = { kiln: 'boiler', stack: 'saltheap', cart: 'barrow' };
function folded(o) {
  const piece = FOLDED[o.piece] || o.piece;
  const at = fold(o);
  if (o.r1) return { ...at, piece, a0: -o.a1 - Math.PI / 2, a1: -o.a0 - Math.PI / 2 };
  if (o.r) return { ...at, piece };
  return { ...at, piece, a: Math.PI / 2 - (o.a || 0) };
}

/** What lies on the fold itself and so stands once. */
const SHARED = [
  // The moat, in four reaches between the causeways.
  ...ringWithGaps({ x: 0, z: 0 }, MOAT.r0, MOAT.r1, DIAGONALS.map((a) => [a, CAUSEWAY]), 'pit', 'moat'),
  // The Broken Gate: two leaning piers with the way between them running from camp to camp.
  { kind: 'tall', piece: 'gatepier', x: -3.6, z: 3.6, r: 1.5 },
  { kind: 'tall', piece: 'gatepier', x: 3.6, z: -3.6, r: 1.5 },
  // The Beacon Crag: its cliff, the two ramps' sides, and the beacon tower at the back of it.
  ...ringWithGaps(CRAG, CRAG_TOP - 0.2, CRAG_FOOT + 0.4, CRAG_RAMPS.map((r) => rampGap(r, CRAG_TOP)), 'pit', 'cliff'),
  ...CRAG_RAMPS.flatMap(rampSides),
  { kind: 'tall', piece: 'beacon', x: CRAG.x - 7.5, z: CRAG.z + 7.5, r: 2.7 },
  // The Delve: the pit's wall, its three ramps' sides, and the headframe over the shaft.
  ...ringWithGaps(DELVE, DELVE_FLOOR - 0.4, DELVE_RIM + 0.2, DELVE_RAMPS.map((r) => rampGap(r, DELVE_FLOOR)), 'pit', 'pitwall'),
  ...DELVE_RAMPS.flatMap(rampSides),
  { kind: 'tall', piece: 'headframe', x: DELVE.x - 6.2, z: DELVE.z + 6.2, r: 2.2 },
];

/** How far out an obstacle reaches from its own `x, z`. */
const reachOf = (o) => (o.r1 ? o.r1 : o.r ? o.r : Math.hypot(o.hw, o.hd));

const OBSTACLES = [...HALF, ...HALF.map(folded), ...SHARED];

/** Obstacles are found by the ten-metre square they reach into: there are too many to try every one at every step. */
const CELL = 10;
const CELLS = Math.ceil((FIELD_SPAN + 2 * CELL) / CELL);
const cellOf = (v) => Math.min(CELLS - 1, Math.max(0, Math.floor((v + FIELD_SPAN / 2 + CELL) / CELL)));
const GRID = Array.from({ length: CELLS * CELLS }, () => []);
for (const o of OBSTACLES) {
  const reach = reachOf(o) + 3;
  for (let j = cellOf(o.z - reach); j <= cellOf(o.z + reach); j++) for (let i = cellOf(o.x - reach); i <= cellOf(o.x + reach); i++) GRID[j * CELLS + i].push(o);
}

/* ------------------------------------------------------ the works ------------------------------------------------------ */

/**
 * The five works. `x, z` is the standard a company raises its colours on; `fire` is the hearthfire its fallen rise at
 * while it holds the works (`fires` where each company has its own side of them); `home` is the company whose camp it
 * stands beside.
 */
export const WORKS = [
  {
    id: 'kilns', name: 'The Kilns', short: 'KL', home: 0, ...KILNS, fire: { x: KILNS.x - 12, z: KILNS.z + 4 },
    line: 'Charcoal kilns under the Cinderguard camp, built to burn gateglass clean.',
  },
  {
    id: 'saltpans', name: 'The Saltpans', short: 'SP', home: 1, ...fold(KILNS), fire: fold({ x: KILNS.x - 12, z: KILNS.z + 4 }),
    line: 'Salt boilers under the Stormwake camp. Gateglass falls out of the brine like frost.',
  },
  {
    id: 'gate', name: 'The Broken Gate', short: 'BG', home: null, x: 0, z: 0, fires: [{ x: -8.5, z: -8.5 }, { x: 8.5, z: 8.5 }],
    line: 'What is left of the Ninth Gate, on its isle in the middle of the vale. Four causeways cross the moat to it.',
  },
  {
    id: 'crag', name: 'Beacon Crag', short: 'BC', home: null, x: CRAG.x + 5, z: CRAG.z - 5, fires: [{ x: CRAG.x - 10, z: CRAG.z - 3 }, fold({ x: CRAG.x - 10, z: CRAG.z - 3 })],
    line: 'A watch beacon on a crag over the south-west of the vale: two ramps up, and a long way down.',
  },
  {
    id: 'delve', name: 'The Delve', short: 'DV', home: null, x: DELVE.x, z: DELVE.z, fires: [{ x: DELVE.x - 3, z: DELVE.z - 10 }, fold({ x: DELVE.x - 3, z: DELVE.z - 10 })],
    line: 'An open dig in the north-east, cut down to the glass seam. Three ways lead in and every one looks down on you.',
  },
];
export const workById = (id) => WORKS.find((w) => w.id === id) || null;
/** How near a standard a hunter must stand to raise colours on it. */
export const STANDARD_REACH = 3.6;

/** The camps: the middle of each, the way out, and how near a hunter of the other company may come. */
export const CAMPS = [
  { ...CAMP, gate: { x: CAMP.x + 10.6, z: CAMP.z + 10.6 }, keep: 17 },
  { ...fold(CAMP), gate: fold({ x: CAMP.x + 10.6, z: CAMP.z + 10.6 }), keep: 17 },
];

/** Where the `index`th fighter of a company stands when a battle opens, and where they rise with no works held. */
export function fieldStart(team, index = 0) {
  const camp = CAMPS[team ? 1 : 0];
  const turn = (index % 10) * (TAU / 10) + 0.3;
  const far = 2.6 + (index % 2) * 1.2;
  return toWorld({ x: camp.x + Math.cos(turn) * far, z: camp.z + Math.sin(turn) * far }, Math.atan2(-camp.x, -camp.z));
}

/** A place in the vale as a pose in the world, feet on the ground. */
export function toWorld(p, yaw = 0) {
  const x = FIELD_CENTRE.x + p.x;
  const z = FIELD_CENTRE.z + p.z;
  return { x, y: fieldGround(x, z), z, yaw };
}

/** The hearthfire a company's fallen rise at when it holds these works. */
export const fireOf = (work, team) => (work.fires ? work.fires[team ? 1 : 0] : work.fire);

/** Where the `index`th of a wave rises round a hearthfire (or in camp, with `work` null). */
export function riseAt(team, work, index = 0) {
  if (!work) return fieldStart(team, index);
  const fire = fireOf(work, team);
  const turn = index * 2.4;
  const out = 1.8 + (index % 3) * 0.7;
  return toWorld({ x: fire.x + Math.cos(turn) * out, z: fire.z + Math.sin(turn) * out }, Math.atan2(work.x - fire.x, work.z - fire.z));
}

/* ---------------------------------------------------- the lie of it ---------------------------------------------------- */

/**
 * The vale as an arena World 1's fighting rules can stand on (src/data/arenas.js reads `centre`, `half`, `near` and
 * `groundAt` where a coliseum has a flat round floor).
 */
export const FIELD = {
  id: FIELD_ID,
  name: FIELD_NAME,
  field: true,
  line: 'Five works, two companies, one seam of gateglass. Hold more of the vale than they do.',
  centre: FIELD_CENTRE,
  half: FIELD_HALF,
  obstacles: OBSTACLES,
  shrines: [],
  near: (lx, lz) => GRID[cellOf(lz) * CELLS + cellOf(lx)],
  groundAt: fieldGround,
};

/** True where a fighter of `team` may not go because it is the other company's camp. */
export function campClosed(team, x, z) {
  const camp = CAMPS[team ? 0 : 1];
  return Math.hypot(x - FIELD_CENTRE.x - camp.x, z - FIELD_CENTRE.z - camp.z) < camp.keep;
}

/**
 * The ways a company's fighters know: places with a clear walk between each pair in `WAYS`. A fighter out of sight of
 * where they are going walks to the nearest of these, along the shortest chain of them, and off the last one.
 */
const NODES = {};
const WAY_LIST = [];
const node = (id, x, z) => { NODES[id] = { id, x, z }; };
const way = (a, b) => WAY_LIST.push([a, b]);
const out = (at, ux, uz, d) => ({ x: at.x + ux * d, z: at.z + uz * d });
{
  node('camp0', CAMP.x, CAMP.z);
  node('campgate0', CAMP.x + 13.6, CAMP.z + 13.6);
  node('road0', -52, -52);
  node('kilns', KILNS.x, KILNS.z + 2.5);
  node('north0', -6, -50);
  node('west0', -54, -6);
  node('ford0', -21, -21);
  node('isle0', -9.5, -9.5);
  node('wild0', -80, 34);
  node('far0', 30, -84);
  way('camp0', 'campgate0'); way('campgate0', 'road0'); way('road0', 'kilns'); way('road0', 'ford0'); way('ford0', 'isle0');
  way('kilns', 'north0'); way('road0', 'west0'); way('kilns', 'ford0'); way('west0', 'ford0'); way('north0', 'ford0');
  way('campgate0', 'wild0'); way('west0', 'wild0'); way('north0', 'far0');
  for (const id of Object.keys(NODES)) {
    const twin = id.replace('0', '1').replace('kilns', 'saltpans');
    const p = fold(NODES[id]);
    node(twin, p.x, p.z);
  }
  for (const [a, b] of [...WAY_LIST]) way(a.replace('0', '1').replace('kilns', 'saltpans'), b.replace('0', '1').replace('kilns', 'saltpans'));
  node('gate', 0, 0.01);
  way('isle0', 'gate'); way('isle1', 'gate');
  // The other two causeways, and round the moat between all four.
  for (const [id, sx, sz] of [['sw', -1, 1], ['ne', 1, -1]]) {
    node(`ford${id}`, sx * 21, sz * 21);
    node(`isle${id}`, sx * 9.5, sz * 9.5);
    // The Gate's piers stand on this line: from these two causeways the way to the standard is round by the others.
    way(`ford${id}`, `isle${id}`); way(`isle${id}`, 'isle0'); way(`isle${id}`, 'isle1');
  }
  node('bankw', -31, 0); node('bankn', 0, -31); node('banke', 31, 0); node('banks', 0, 31);
  way('ford0', 'bankw'); way('bankw', 'fordsw'); way('fordsw', 'banks'); way('banks', 'ford1');
  way('ford1', 'banke'); way('banke', 'fordne'); way('fordne', 'bankn'); way('bankn', 'ford0');
  // The Crag: the foot and head of each ramp, and the top.
  CRAG_RAMPS.forEach((r, i) => {
    const foot = out(r, r.ux, r.uz, r.b + 3);
    const head = out(r, r.ux, r.uz, r.a - 2.5);
    node(`cragfoot${i}`, foot.x, foot.z); node(`craghead${i}`, head.x, head.z);
    way(`cragfoot${i}`, `craghead${i}`); way(`craghead${i}`, 'crag');
  });
  node('crag', CRAG.x + 3, CRAG.z - 3);
  way('cragfoot0', 'west0'); way('cragfoot0', 'bankw'); way('cragfoot0', 'fordsw'); way('cragfoot0', 'wild0');
  way('cragfoot1', 'west1'); way('cragfoot1', 'banks'); way('cragfoot1', 'fordsw'); way('cragfoot1', 'wild1');
  way('craghead0', 'craghead1');
  // The Delve: the head and foot of each ramp, and the floor.
  DELVE_RAMPS.forEach((r, i) => {
    const head = out(r, r.ux, r.uz, r.b + 3);
    const foot = out(r, r.ux, r.uz, r.a - 2.5);
    node(`delvehead${i}`, head.x, head.z); node(`delvefoot${i}`, foot.x, foot.z);
    way(`delvehead${i}`, `delvefoot${i}`); way(`delvefoot${i}`, 'delve');
  });
  node('delve', DELVE.x - 2, DELVE.z + 2);
  way('delvehead0', 'north0'); way('delvehead0', 'bankn'); way('delvehead0', 'fordne'); way('delvehead0', 'far0');
  way('delvehead1', 'north1'); way('delvehead1', 'banke'); way('delvehead1', 'fordne'); way('delvehead1', 'far1');
  node('delveback0', 64, -84); node('delveback1', 84, -64);
  way('delvehead2', 'delveback0'); way('delvehead2', 'delveback1'); way('delveback0', 'far0'); way('delveback1', 'far1');
}
export const WAY_NODES = NODES;
export const WAYS = WAY_LIST;

/* ----------------------------------------------------- the rules ----------------------------------------------------- */

/**
 * The two ways a day in the vale is fought.
 *   size      fighters a side          goal     gateglass that wins it
 *   raiseMs   how long a hunter stands at a standard to raise colours; a blow stops it
 *   claimMs   how long raised colours must fly before the works are held and yield
 *   sealMs    how long works just taken are sealed against being claimed back
 *   waveMs    the fallen rise together, this often
 *   capMs     when the day is called for whoever has more
 */
export const FIELD_MODES = {
  battle: {
    id: 'battle', name: 'Pitched Battle', size: 10, goal: 1600, raiseMs: 7000, claimMs: 40_000, sealMs: 0, waveMs: 20_000, capMs: 25 * 60_000,
    line: 'Ten a side for the whole vale. First to 1,600 gateglass.',
  },
  skirmish: {
    id: 'skirmish', name: 'Skirmish', size: 5, goal: 800, raiseMs: 4000, claimMs: 20_000, sealMs: 20_000, waveMs: 12_000, capMs: 12 * 60_000,
    line: 'Five a side and everything faster: colours go up in four seconds, and works just taken are sealed for twenty. First to 800.',
  },
};
export const FIELD_MODE_IDS = Object.keys(FIELD_MODES);
export const fieldMode = (id) => FIELD_MODES[id] || null;

/** Gateglass comes in on this beat, and by how many works a company holds: one alone barely pays, five end the day. */
export const YIELD_MS = 2000;
export const YIELD = [0, 2, 4, 7, 12, 40];
/** The Broken Gate surges on this beat: whoever holds it then takes this much at once. Every screen is warned first. */
export const SURGE = { everyMs: 180_000, glass: 60, warnMs: 20_000 };
/** How long the companies stand in camp before the horn. */
export const FIELD_OPENS_MS = 20_000;
/** A hunter who rises cannot be hurt for this long, and cannot be hurt at all inside their own camp. */
export const RISE_WARD_MS = 2500;

/** The weather a day can be fought in. In the Long Snow nobody sees, strikes or casts past `sight` metres. */
export const WEATHER = {
  clear: { id: 'clear', name: 'Clear', sight: 0, line: 'A highland day. You can see the whole vale from the Crag.' },
  snow: { id: 'snow', name: 'The Long Snow', sight: 30, line: 'Snow off the peaks. Nobody sees past thirty metres, and neither do you.' },
};
/** The Long Snow comes down on the vale at the end of every week (Saturday and Sunday by World 1's clock). */
export function weatherOn(ms) {
  const day = new Date(ms).getUTCDay();
  return day === 0 || day === 6 ? 'snow' : 'clear';
}

/** A fresh vale: nobody holds anything. */
export const freshWorks = () => WORKS.map((w) => ({ id: w.id, owner: null, claim: null, claimAt: 0, heldAt: 0, sealedTo: 0 }));

/** How many works each company holds outright. */
export const holdings = (works) => [0, 1].map((t) => works.filter((w) => w.owner === t && w.claim == null).length);

/**
 * What a hunter of `team` raising colours on these works would do: 'claimed', 'restored', or null when there is nothing
 * to do. Colours raised over works the other company holds, or nobody does, must fly for the mode's `claimMs` before
 * the works are theirs; taking down colours raised over works that are still their own gives them straight back.
 */
export function canRaise(work, team, now) {
  if (now < work.sealedTo || work.claim === team) return null;
  if (work.claim != null && work.owner === team) return 'restored';
  if (work.claim == null && work.owner === team) return null;
  return 'claimed';
}

/** A hunter of `team` has stood at a standard long enough. Returns what happened, as canRaise names it. */
export function raiseColours(work, team, now) {
  const did = canRaise(work, team, now);
  if (did === 'restored') {
    work.claim = null;
    work.claimAt = 0;
  } else if (did === 'claimed') {
    work.claim = team;
    work.claimAt = now;
  }
  return did;
}

/** Colours that have flown long enough take the works. Returns the works taken on this beat. */
export function settleClaims(works, now, mode) {
  const taken = [];
  for (const work of works) {
    if (work.claim == null || now - work.claimAt < mode.claimMs) continue;
    work.owner = work.claim;
    work.claim = null;
    work.claimAt = 0;
    work.heldAt = now;
    work.sealedTo = now + mode.sealMs;
    taken.push(work);
  }
  return taken;
}

/* ---------------------------------------------- what a day in the vale earns ---------------------------------------------- */

/** Standing with a company, by renown earned fighting under its colours. The last is as far as it goes. */
export const STANDINGS = [
  { id: 'stranger', name: 'Stranger', at: 0 },
  { id: 'known', name: 'Known', at: 400 },
  { id: 'trusted', name: 'Trusted', at: 1400 },
  { id: 'sworn', name: 'Sworn', at: 3200 },
  { id: 'bannerkin', name: 'Banner-kin', at: 6000 },
];
export const RENOWN_MOST = 9000;
export function standingOf(renown) {
  const r = Math.max(0, Number(renown) || 0);
  let at = 0;
  for (let i = 0; i < STANDINGS.length; i++) if (r >= STANDINGS[i].at) at = i;
  const next = STANDINGS[at + 1] || null;
  return { index: at, ...STANDINGS[at], next, into: r - STANDINGS[at].at, span: next ? next.at - STANDINGS[at].at : 0 };
}

/**
 * What one fighter takes from a finished day: Vale Marks to spend with the quartermasters, renown with the company
 * they fought for, and Laurels, which only a Skirmish won pays. A drill against the companies' own pays a part.
 *   deeds: { raised, defended, fells }
 */
export function fieldPay({ mode, won, drill = false, deeds = {}, share = 1 }) {
  const big = mode === 'battle';
  const deed = Math.min(10, (deeds.raised | 0) + (deeds.defended | 0)) + Math.min(10, Math.floor((deeds.fells | 0) / 2));
  let marks = (won ? (big ? 30 : 18) : (big ? 12 : 7)) + deed;
  let renown = (won ? (big ? 150 : 90) : (big ? 60 : 35)) + deed * 6;
  let laurels = !big && won ? 3 : 0;
  // A hunter who left early, or came to a day half done, is paid for the part they fought.
  const part = Math.min(1, Math.max(0, share)) * (drill ? 0.4 : 1);
  marks = Math.round(marks * part);
  renown = Math.round(renown * part);
  laurels = drill ? 0 : Math.round(laurels * Math.min(1, Math.max(0, share)));
  return { marks, renown, laurels };
}

/**
 * Feats of the vale. `test` is given one finished day as the hunter saw it (`day`) and their record after it (`rec`).
 *   day: { won, mode, weather, drill, held (works their company held at the end), raised, defended, fells, surges,
 *          behind (the most their company trailed by), margin, ms, falls }
 */
export const FEATS = [
  { id: 'firstcolours', name: 'First Colours', line: 'Raise your colours over any works.', test: (d, r) => r.raised >= 1 },
  { id: 'fivefires', name: 'Five Fires', line: 'Win a day with your company holding all five works.', test: (d) => d.won && !d.drill && d.held === 5 },
  { id: 'holdtheline', name: 'Hold the Line', line: 'Throw the other company off three standards in one day.', test: (d) => !d.drill && d.defended >= 3 },
  { id: 'colourparty', name: 'Colour Party', line: 'Raise your colours four times in one day.', test: (d) => !d.drill && d.raised >= 4 },
  { id: 'frombehind', name: 'Out of the Hollow', line: 'Win a day your company trailed by 400 gateglass or more.', test: (d) => d.won && !d.drill && d.behind >= 400 },
  { id: 'surgerider', name: 'Surge Rider', line: 'Hold the Broken Gate through two of its surges in one day.', test: (d) => !d.drill && d.surges >= 2 },
  { id: 'longsnow', name: 'Snowblind', line: 'Win a day fought in the Long Snow.', test: (d) => d.won && !d.drill && d.weather === 'snow' },
  { id: 'quickglass', name: 'Before the Kettle Boils', line: 'Win a Skirmish in under four minutes.', test: (d) => d.won && !d.drill && d.mode === 'skirmish' && d.ms < 240_000 },
  { id: 'unfallen', name: 'Never Carried', line: 'Win a Pitched Battle without falling once.', test: (d) => d.won && !d.drill && d.mode === 'battle' && d.falls === 0 && d.share >= 1 },
  { id: 'reaper', name: 'Glass Reaper', line: 'Fell ten of the other company in one day.', test: (d) => !d.drill && d.fells >= 10 },
  { id: 'veteran', name: 'Veteran of the Vale', line: 'Win twenty-five days in the vale.', test: (d, r) => r.wins >= 25 },
  { id: 'cinderkin', name: 'Banner-kin of the Cinderguard', line: 'Stand as Banner-kin with the Cinderguard.', test: (d, r) => standingOf(r.renown[0]).id === 'bannerkin' },
  { id: 'stormkin', name: 'Banner-kin of the Stormwake', line: 'Stand as Banner-kin with the Stormwake.', test: (d, r) => standingOf(r.renown[1]).id === 'bannerkin' },
];
/** The feat of feats: every one of these but the two standings. */
const MASTER_NEEDS = ['firstcolours', 'fivefires', 'holdtheline', 'colourparty', 'frombehind', 'surgerider', 'longsnow', 'quickglass', 'unfallen', 'reaper', 'veteran'];
export const MASTER_FEAT = { id: 'master', name: 'Master of Glassfall', line: 'Earn every feat of the vale itself.', needs: MASTER_NEEDS };
export const ALL_FEATS = [...FEATS, MASTER_FEAT];
export const featById = (id) => ALL_FEATS.find((f) => f.id === id) || null;

/** Titles a hunter may wear after their name, and the feat or standing each asks for. */
export const FIELD_TITLES = [
  { id: 'glasswarden', name: 'Glasswarden', feat: 'master', line: 'Master of Glassfall.' },
  { id: 'cinderguard', name: 'of the Cinderguard', feat: 'cinderkin', line: 'Banner-kin of the Cinderguard.' },
  { id: 'stormwake', name: 'of the Stormwake', feat: 'stormkin', line: 'Banner-kin of the Stormwake.' },
  { id: 'twicesworn', name: 'the Twice-Sworn', feats: ['cinderkin', 'stormkin'], line: 'Banner-kin of both companies.' },
  { id: 'veteran', name: 'Veteran of the Vale', feat: 'veteran', line: 'Twenty-five days won.' },
  { id: 'snowblind', name: 'the Snowblind', feat: 'longsnow', line: 'Won in the Long Snow.' },
];
export const titleById = (id) => FIELD_TITLES.find((t) => t.id === id) || null;
export const titleOpen = (title, feats) => (title.feats || [title.feat]).every((id) => !!feats?.[id]);

/** A hunter's record in the vale, as it is saved (state.pvp.field). Anything missing or out of range is put right. */
export function normalizeFieldRecord(raw) {
  const n = (v, most) => Math.min(most, Math.max(0, Math.floor(Number(v) || 0)));
  const src = raw && typeof raw === 'object' ? raw : {};
  const feats = {};
  for (const f of ALL_FEATS) {
    const at = n(src.feats?.[f.id], 4e12);
    if (at) feats[f.id] = at;
  }
  const title = titleById(src.title);
  return {
    marks: n(src.marks, 999_999),
    laurels: n(src.laurels, 99_999),
    renown: [n(src.renown?.[0], RENOWN_MOST), n(src.renown?.[1], RENOWN_MOST)],
    wins: n(src.wins, 1e6),
    losses: n(src.losses, 1e6),
    raised: n(src.raised, 1e7),
    defended: n(src.defended, 1e7),
    fells: n(src.fells, 1e7),
    feats,
    title: title && titleOpen(title, feats) ? title.id : null,
  };
}

/**
 * Write one finished day into a record. Returns { pay, feats: the ids newly earned }.
 * `team` is the company fought for; `day` is as FEATS describes it; `now` stamps what is earned.
 */
export function recordFieldDay(rec, team, day, now) {
  const pay = fieldPay({ mode: day.mode, won: day.won, drill: day.drill, deeds: day, share: day.share ?? 1 });
  rec.marks = Math.min(999_999, rec.marks + pay.marks);
  rec.laurels = Math.min(99_999, rec.laurels + pay.laurels);
  rec.renown[team ? 1 : 0] = Math.min(RENOWN_MOST, rec.renown[team ? 1 : 0] + pay.renown);
  if (!day.drill) {
    if (day.won) rec.wins += 1; else rec.losses += 1;
  }
  rec.raised += day.raised | 0;
  rec.defended += day.defended | 0;
  rec.fells += day.fells | 0;
  const earned = [];
  for (const f of FEATS) {
    if (rec.feats[f.id] || !f.test(day, rec)) continue;
    rec.feats[f.id] = now;
    earned.push(f.id);
  }
  if (!rec.feats.master && MASTER_NEEDS.every((id) => rec.feats[id])) {
    rec.feats.master = now;
    earned.push('master');
  }
  return { pay, feats: earned };
}
