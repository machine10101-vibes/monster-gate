/**
 * The five coliseums of the PvP events. World 1 picks one at random for every match (server/pvp.js) and tells the
 * fighters which; their screens build it (src/world/arenas). The layouts live here so both sides agree on what
 * stands where: World 1 holds hunters to the same walls, water and lines of sight that they see.
 *
 * Every coliseum is laid over the same ground (a match is a zone of its own, so no two are ever seen at once), and
 * each is the same turned half way round, so neither team has the better end.
 */
export const ARENA_CENTRE = { x: 1719.5, y: 2.2, z: 819.5 };
/** How far from the middle a hunter's own middle may stand. */
export const ARENA_RADIUS = 19;
/** Seconds before the ground itself starts to wound whoever is still standing. */
export const SUDDEN_DEATH_MS = 240_000;

export const TEAM_NAMES = ['Crimson', 'Azure'];
export const TEAM_COLORS = [0xe2483d, 0x3f8cff];

/**
 * What stands in a coliseum, in metres from the middle: +z is the Crimson gate, -z the Azure one.
 *   tall  walls and columns: no walking through, no striking or shooting through
 *   low   barricades and tombs: no walking through, but a blow or an arrow passes over
 *   pit   lava, water, an open grave: no walking in, nothing in the way of a shot
 * Shapes: `r` a circle; `hw`, `hd` (and `a`, a turn in radians) a box; `r0`, `r1`, `a0`, `a1` a piece of a ring round
 * its own middle. `piece` names what is built there. Everything in `pairs` stands twice, the second turned half way
 * round the middle. `shrine` is how far to either side of the middle the two power shrines lie: on the line between the
 * teams, so both have as far to run to each.
 */
const LAYOUTS = [
  {
    id: 'grand',
    name: 'Gilantre Grand Coliseum',
    line: 'Sun, sand and a full house. Fight round the Champion and his columns.',
    shrine: 9.2,
    centre: [{ kind: 'tall', piece: 'champion', x: 0, z: 0, r: 1.9 }],
    pairs: [
      { kind: 'tall', piece: 'column', x: 7, z: 5.6, r: 0.95 },
      { kind: 'tall', piece: 'column', x: -7, z: 5.6, r: 0.95 },
      { kind: 'tall', piece: 'stump', x: 13, z: 0, r: 1.05 },
      { kind: 'low', piece: 'barricade', x: 0, z: 9, hw: 2, hd: 0.5 },
      { kind: 'low', piece: 'barricade', x: 11, z: 10, hw: 1.7, hd: 0.5, a: 0.75 },
      { kind: 'low', piece: 'rack', x: -10.6, z: 10.4, hw: 1.5, hd: 0.45, a: -0.75 },
    ],
  },
  {
    id: 'crucible',
    name: 'The Molten Crucible',
    line: 'A ring of lava, four bridges, one anvil. Hold the middle or starve them out of it.',
    shrine: 11,
    centre: [{ kind: 'tall', piece: 'anvil', x: 0, z: 0, r: 1.6 }],
    pairs: [
      { kind: 'pit', piece: 'lava', x: 0, z: 0, r0: 5.2, r1: 8, a0: 0.26, a1: 1.31 },
      { kind: 'pit', piece: 'lava', x: 0, z: 0, r0: 5.2, r1: 8, a0: 1.83, a1: 2.88 },
      { kind: 'tall', piece: 'basalt', x: 11.6, z: 6.2, r: 1.2 },
      { kind: 'tall', piece: 'basalt', x: -11.6, z: 6.2, r: 1.2 },
      { kind: 'low', piece: 'ingots', x: 5.2, z: 11.6, hw: 1.6, hd: 0.7, a: -0.35 },
      { kind: 'low', piece: 'ingots', x: -5.2, z: 11.6, hw: 1.6, hd: 0.7, a: 0.35 },
      { kind: 'tall', piece: 'forge', x: 15, z: 0, r: 1.3 },
    ],
  },
  {
    id: 'frostfang',
    name: 'Frostfang Rink',
    line: 'A frozen lake under the northern lights. Mind the open water and use the ice.',
    shrine: 10.6,
    centre: [{ kind: 'tall', piece: 'fang', x: 0, z: 0, r: 1.7 }],
    pairs: [
      { kind: 'pit', piece: 'icewater', x: 6.4, z: 2.2, r: 2.1 },
      { kind: 'tall', piece: 'spire', x: -1.6, z: 7, r: 1.15 },
      { kind: 'tall', piece: 'spire', x: 9.4, z: 8, r: 1.25 },
      { kind: 'tall', piece: 'spire', x: -11, z: 4.6, r: 1.25 },
      { kind: 'low', piece: 'snowwall', x: -6.6, z: 10.8, hw: 2.4, hd: 0.6, a: -0.4 },
      { kind: 'low', piece: 'snowwall', x: 4.4, z: 11.4, hw: 1.9, hd: 0.6, a: 0.3 },
      { kind: 'low', piece: 'iceblocks', x: 14.4, z: 1, hw: 0.8, hd: 1.4 },
    ],
  },
  {
    id: 'verdant',
    name: 'The Verdant Ruins',
    line: 'The jungle took this one back. Broken walls, still pools and one very old tree.',
    shrine: 6.8,
    centre: [{ kind: 'tall', piece: 'oldtree', x: 0, z: 0, r: 1.8 }],
    pairs: [
      { kind: 'tall', piece: 'ruinwall', x: -6, z: 7.2, hw: 2.8, hd: 0.55 },
      { kind: 'tall', piece: 'ruinwall', x: 7.6, z: 5.4, hw: 2.4, hd: 0.55, a: Math.PI / 2 },
      { kind: 'pit', piece: 'pool', x: -11.6, z: 0.6, r: 2.3 },
      { kind: 'low', piece: 'boulder', x: 1.8, z: 9.6, r: 1.2 },
      { kind: 'low', piece: 'log', x: 11.8, z: 10, hw: 2.1, hd: 0.55, a: 0.75 },
      { kind: 'tall', piece: 'idol', x: -13.2, z: 7.6, r: 1 },
    ],
  },
  {
    id: 'gravehollow',
    name: 'Gravehollow',
    line: 'The dead came early for good seats. Tombs for cover, open graves for the careless.',
    shrine: 13.6,
    centre: [{ kind: 'tall', piece: 'reaper', x: 0, z: 0, r: 1.7 }],
    pairs: [
      { kind: 'tall', piece: 'crypt', x: 10, z: 4, hw: 1.7, hd: 2.1 },
      { kind: 'pit', piece: 'grave', x: -5.4, z: 1.6, hw: 1.3, hd: 2 },
      { kind: 'tall', piece: 'deadtree', x: -10.6, z: 6.6, r: 0.8 },
      { kind: 'low', piece: 'tomb', x: -3.6, z: 8, hw: 0.75, hd: 1.25 },
      { kind: 'low', piece: 'tomb', x: 0, z: 9.6, hw: 0.75, hd: 1.25 },
      { kind: 'low', piece: 'tomb', x: 3.6, z: 8, hw: 0.75, hd: 1.25 },
      { kind: 'low', piece: 'tomb', x: 8.6, z: 11.4, hw: 0.75, hd: 1.25, a: 0.7 },
      { kind: 'low', piece: 'fence', x: -9.2, z: 11.8, hw: 2, hd: 0.35, a: -0.6 },
    ],
  },
];

const half = (o) => ({ ...o, x: -o.x, z: -o.z, ...(o.r1 ? { a0: o.a0 + Math.PI, a1: o.a1 + Math.PI } : { a: (o.a || 0) + Math.PI }) });

export const ARENAS = LAYOUTS.map(({ pairs, centre, shrine, ...rest }) => ({
  ...rest,
  shrines: [{ x: shrine, z: 0 }, { x: -shrine, z: 0 }],
  obstacles: [...centre, ...pairs.flatMap((o) => [o, half(o)])],
}));
export const ARENA_IDS = ARENAS.map((a) => a.id);

export const arenaById = (id) => ARENAS.find((a) => a.id === id) || ARENAS[0];

/** One coliseum at random: every one is as likely as the next. */
export function pickArena(random = Math.random) {
  return ARENAS[Math.min(ARENAS.length - 1, Math.max(0, Math.floor(random() * ARENAS.length)))];
}

/** Math.hypot, many times faster: World 1 measures these for every champion on the sand, fifteen times a second. */
const span = (x, z) => Math.sqrt(x * x + z * z);
/** Metres from (x, z), measured from the middle, to an obstacle's edge; below zero inside it. */
export function obstacleDistance(o, x, z) {
  const dx = x - o.x;
  const dz = z - o.z;
  if (o.r1) {
    const d = span(dx, dz);
    const mid = (o.a0 + o.a1) / 2;
    let turn = (Math.atan2(dz, dx) - mid) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    const over = Math.abs(turn) - (o.a1 - o.a0) / 2;
    // Past the end of the piece: the distance to its straight end.
    if (over > 0) {
      const along = Math.max(o.r0, Math.min(o.r1, d * Math.cos(Math.min(over, Math.PI / 2))));
      return span(d * Math.cos(over) - along, d * Math.sin(Math.min(over, Math.PI / 2)));
    }
    return Math.max(o.r0 - d, d - o.r1, over * d);
  }
  if (o.r) return span(dx, dz) - o.r;
  const c = Math.cos(o.a || 0);
  const s = Math.sin(o.a || 0);
  // Into the box's own frame (a turn about y, as three.js turns it).
  const qx = Math.abs(dx * c - dz * s) - o.hw;
  const qz = Math.abs(dx * s + dz * c) - o.hd;
  return span(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
}

/**
 * A coliseum is a flat round floor about ARENA_CENTRE. A battlefield (src/data/battlefield.js) is laid out the same way
 * but says where its own middle is (`centre`), is square (`half`), finds its obstacles by where they are (`near`) and
 * has ground that rises and falls (`groundAt`).
 */
const centreOf = (arena) => arena?.centre || ARENA_CENTRE;
const standing = (arena, lx, lz) => (arena.near ? arena.near(lx, lz) : arena.obstacles);
const beyond = (arena, lx, lz, pad) => (arena.half ? Math.max(Math.abs(lx), Math.abs(lz)) > arena.half - pad : span(lx, lz) > ARENA_RADIUS - pad);

/** The height of the ground under a point of an arena. */
export const arenaGround = (arena, x, z) => (arena?.groundAt ? arena.groundAt(x, z) : ARENA_CENTRE.y);

/** A point brought back inside an arena's edge (world coordinates). */
export function arenaInside(arena, x, z, pad = 0) {
  const c = centreOf(arena);
  const lx = x - c.x;
  const lz = z - c.z;
  if (arena?.half) {
    const most = arena.half - pad;
    return { x: c.x + Math.min(most, Math.max(-most, lx)), z: c.z + Math.min(most, Math.max(-most, lz)) };
  }
  const out = span(lx, lz);
  const most = ARENA_RADIUS - pad;
  return out > most ? { x: c.x + (lx / out) * most, z: c.z + (lz / out) * most } : { x, z };
}

/** True where a hunter `pad` metres across the middle cannot stand (world coordinates). */
export function arenaBlocked(arena, x, z, pad = 0) {
  const c = centreOf(arena);
  const lx = x - c.x;
  const lz = z - c.z;
  if (beyond(arena, lx, lz, pad)) return true;
  return standing(arena, lx, lz).some((o) => obstacleDistance(o, lx, lz) < pad);
}

/** True when nothing tall stands between two points: a blow or an arrow can pass. */
export function arenaSight(arena, ax, az, bx, bz) {
  const c = centreOf(arena);
  const dx = bx - ax;
  const dz = bz - az;
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2));
  const tall = arena.near ? null : arena.obstacles.filter((o) => o.kind === 'tall');
  for (let i = 1; i < n; i++) {
    const x = ax + (dx * i) / n - c.x;
    const z = az + (dz * i) / n - c.z;
    // A shoulder past the edge can be struck at.
    if ((tall || arena.near(x, z)).some((o) => o.kind === 'tall' && obstacleDistance(o, x, z) < -0.12)) return false;
  }
  return true;
}

/** True when a straight step goes clean through something, not only past its corner. */
export function arenaCrosses(arena, ax, az, bx, bz) {
  const c = centreOf(arena);
  const dx = bx - ax;
  const dz = bz - az;
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12));
  for (let i = 0; i <= n; i++) {
    const x = ax + (dx * i) / n - c.x;
    const z = az + (dz * i) / n - c.z;
    if (standing(arena, x, z).some((o) => obstacleDistance(o, x, z) < -0.2)) return true;
  }
  return false;
}

/** Push a body of radius `r` off whatever stands, back from a pit's edge and in from the wall. True if it touched. */
export function arenaResolve(arena, pos, r) {
  const c = centreOf(arena);
  let hit = false;
  for (let pass = 0; pass < 2; pass++) {
    for (const o of standing(arena, pos.x - c.x, pos.z - c.z)) {
      const lx = pos.x - c.x;
      const lz = pos.z - c.z;
      const d = obstacleDistance(o, lx, lz);
      if (d >= r) continue;
      const e = 0.01;
      let nx = obstacleDistance(o, lx + e, lz) - obstacleDistance(o, lx - e, lz);
      let nz = obstacleDistance(o, lx, lz + e) - obstacleDistance(o, lx, lz - e);
      const n = Math.hypot(nx, nz);
      if (n < 1e-6) { nx = 1; nz = 0; } else { nx /= n; nz /= n; }
      pos.x += nx * (r - d);
      pos.z += nz * (r - d);
      hit = true;
    }
    if (beyond(arena, pos.x - c.x, pos.z - c.z, r)) {
      const inside = arenaInside(arena, pos.x, pos.z, r);
      pos.x = inside.x;
      pos.z = inside.z;
      hit = true;
    }
  }
  return hit;
}

/** Where the `index`th of `size` fighters on a team stands when the match opens: at their gate, facing the middle. */
export function arenaStart(team, index = 0, size = 1) {
  const side = team ? -1 : 1;
  const x = (index - (size - 1) / 2) * 2.6;
  return { x: ARENA_CENTRE.x + x * side, y: ARENA_CENTRE.y, z: ARENA_CENTRE.z + 15.6 * side, yaw: team ? 0 : Math.PI };
}
