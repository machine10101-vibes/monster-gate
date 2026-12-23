/**
 * The two throne instances of the eternal war (Noreldin): the Throne of Dawnspire, where the Holy Juggernaut leads the
 * Holy Knights, and the Throne of Hellspire, where the Shadow King leads the Demon Knights. The monster gate of each
 * stands in the courtyard of its own keep (src/world/keeps.js), before the keep's great door, and lets out inside.
 *
 * Shared by the client's builder (src/world/throneHall.js) and the World 1 server, which needs the region, the
 * landing spots, the knights' posts and the floor (so they keep to the ground a hunter walks on) but cannot import
 * the world builder.
 *
 * Both are laid out the same way (local cells, x across, z along; the hunter enters at the high-z end and walks
 * north): a straight way runs the length of the keep through three halls, each held by a company of knights. Across
 * the way out of each hangs a ward that stands while any of that hall's company does. Past the last ward is the
 * throne hall. What the halls are is each keep's own:
 *   Dawnspire  a colonnaded hall of banners, a cloister round a fountain, a cross-shaped chapel, and a basilica with a
 *              round apse behind the throne.
 *   Hellspire  a long hall between two channels of lava, an eight-sided pit about a fire, a forge crossed by lava, and
 *              an eight-sided throne hall with lava down both sides.
 */
const W = 100;
const D = 230;
/** The middle of both keeps: the way runs straight up it. */
const MID = 50;
const FLOOR = 2;
/** How long a company stays down once the last of it has fallen (seconds). */
export const THRONE_CREW_RESPAWN = 150;

/** `n` posts of one kind down each side of a hall, `at` from the middle, from z0 to z1. */
const rows = (at, z0, z1, n, r, kind) => Array.from({ length: n }, (_, k) => z0 + ((z1 - z0) * k) / Math.max(1, n - 1)).flatMap((z) => [[MID - at, z, r, kind], [MID + at, z, r, kind]]);

/**
 * One keep's instance. `outer` is its gate in the courtyard. A hall is a union of `boxes` [x0, x1, z0, z1], `discs`
 * [x, z, r] and `octs` [x, z, half, cut] (a square with its corners cut off); `x, z, r` is the circle a quest or the
 * map marks. `channels` [x0, x1, z0, z1] are sunk out of the floor and hold lava or water: nobody walks in one.
 * `posts` [x, z, radius, kind] stand in the way. `guards` are [type, x, z, crew] in local cells.
 */
function throneHall(def) {
  const { ox, oz } = def;
  const kit = {
    w: W, d: D, floor: FLOOR, wall: 11,
    mid: MID,
    way: { x: MID, half: 4.5, z0: 60, z1: D },
    crewRespawn: THRONE_CREW_RESPAWN,
    ...def,
    gate: { x: ox + MID, z: oz + D - 3.2 },
    spawn: { x: ox + MID, z: oz + D - 10 },
    nest: { x: ox + def.ringAt[0], z: oz + def.ringAt[1] },
    ring: { x: ox + def.ringAt[0], z: oz + def.ringAt[1], r: def.ringAt[2] },
    guards: def.guards.map(([type, x, z, crew]) => [type, ox + x, oz + z, crew]),
    // `x, z` is the middle of a ward, `nx, nz` the way a hunter walks through it toward the throne, `half` its reach to
    // either side: the same shape as the pirate cove's wards, so `coveWardStep` (src/data/pirateCove.js) keeps them.
    wards: def.wardZ.map((z, k) => ({ crew: k + 1, x: ox + MID, z: oz + z, nx: 0, nz: -1, half: 4.5, name: def.halls[k].name })),
  };
  const throne = kit.halls.find((h) => h.crew === 0);
  kit.hall = { x: ox + throne.x, z: oz + throne.z, r: throne.r };

  /** True for a world position inside this keep's map. */
  kit.inside = (x, z) => x >= ox && z >= oz && x < ox + W && z < oz + D;
  /** The entry hall, as wide as the rune gate across it (local cells). */
  kit.entry = (x, z) => x >= MID - 6 && x < MID + 7 && z >= D - 14 && z < D;
  /** True inside a hall's outline (local coordinates). */
  kit.inHall = (h, x, z) =>
    (h.boxes || []).some(([x0, x1, z0, z1]) => x >= x0 && x < x1 && z >= z0 && z < z1) ||
    (h.discs || []).some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r) ||
    (h.octs || []).some(([cx, cz, half, cut]) => {
      const ax = Math.abs(x - cx);
      const az = Math.abs(z - cz);
      return ax < half && az < half && ax + az < half * 2 - cut;
    });
  kit.inChannel = (x, z) => kit.channels.some(([x0, x1, z0, z1]) => x >= x0 && x < x1 && z >= z0 && z < z1);
  const inDais = (x, z) => x >= kit.dais.x0 && x < kit.dais.x1 && z >= kit.dais.z0 && z < kit.dais.z1;

  let plan = null;
  /**
   * The floor plan, cell by cell: `open` (a hunter can stand there), `hall` (which hall the cell is in, counted from
   * 1, or 0 on the way between them) and `room` (inside the keep at all: floor, post, channel or dais, not wall).
   * Pure, built once, and the same on the server as on every client.
   */
  kit.plan = () => {
    if (plan) return plan;
    const open = new Uint8Array(W * D);
    const hall = new Uint8Array(W * D);
    const room = new Uint8Array(W * D);
    for (let z = 0; z < D; z++) {
      for (let x = 0; x < W; x++) {
        const i = z * W + x;
        const cx = x + 0.5;
        const cz = z + 0.5;
        let inside = Math.abs(cx - MID) < kit.way.half && cz >= kit.way.z0 && cz < kit.way.z1;
        kit.halls.forEach((h, k) => {
          if (!kit.inHall(h, cx, cz)) return;
          inside = true;
          hall[i] = k + 1;
        });
        if (kit.entry(x, z)) inside = true;
        if ((x < 2 || z < 2 || x >= W - 2 || z >= D - 1) && !kit.entry(x, z)) inside = false;
        room[i] = inside ? 1 : 0;
        let free = inside && !inDais(x, z) && !kit.inChannel(cx, cz);
        if (free) for (const [px, pz, pr] of kit.posts) if (Math.hypot(cx - px, cz - pz) < pr) free = false;
        open[i] = free ? 1 : 0;
      }
    }
    // Only what can be walked to from the entry is open: not the ledge behind the throne or a gap behind a statue.
    const reached = new Uint8Array(W * D);
    const todo = [Math.floor(kit.spawn.z - oz) * W + Math.floor(kit.spawn.x - ox)];
    reached[todo[0]] = 1;
    while (todo.length) {
      const i = todo.pop();
      for (const n of [i - 1, i + 1, i - W, i + W]) {
        if (!open[n] || reached[n]) continue;
        reached[n] = 1;
        todo.push(n);
      }
    }
    open.set(reached);
    plan = { open, hall, room };
    return plan;
  };
  /** The floor under (x, z) in world coordinates: its height, or null where a wall, a post, a channel or the dais is. */
  kit.floorAt = (x, z) => (kit.inside(x, z) && kit.plan().open[Math.floor(z - oz) * W + Math.floor(x - ox)] ? FLOOR : null);
  /** Which hall a world position is in: the hall, or null on the way between them. */
  kit.hallAt = (x, z) => {
    if (!kit.inside(x, z)) return null;
    const k = kit.plan().hall[Math.floor(z - oz) * W + Math.floor(x - ox)];
    return k ? kit.halls[k - 1] : null;
  };
  /** The id World 1 gives the knight at `index` of `guards`, and the boss's. */
  kit.guardId = (index) => `${kit.kind}_${kit.guards[index][0]}_${index}`;
  kit.bossId = `${kit.kind}_${kit.boss}`;
  /** The knights of a company, as their indexes in `guards`. */
  kit.crew = (n) => kit.guards.map((g, i) => (g[3] === n ? i : -1)).filter((i) => i >= 0);
  return kit;
}

/** Where a hunter lands when they come back out: a few strides in front of the gate, short of the courtyard's fountain. */
const outerGate = (x, z, yaw) => ({ gate: { x, z, yaw }, landing: { x: Math.round((x + Math.sin(yaw) * 3.6) * 100) / 100, z: Math.round((z + Math.cos(yaw) * 3.6) * 100) / 100 } });

/**
 * The Throne of Dawnspire. Its gate stands in Dawnspire's courtyard between the keep's steps and the fountain, facing
 * the gatehouse (Dawnspire is turned a quarter: its gatehouse looks east). The map sits at x 3290..3390, z 1200..1430,
 * east of the Emberdeep and more than a screen's reach (96) from it.
 */
export const DAWN_THRONE = throneHall({
  kind: 'dawnthrone',
  name: 'The Throne of Dawnspire',
  banner: ['Within the White Castle', 'The Throne of Dawnspire'],
  ox: 3290,
  oz: 1200,
  boss: 'holyjuggernaut',
  level: 30,
  /** The Holy Juggernaut's post, in the middle of the basilica, and the ground he keeps to. */
  ringAt: [MID, 45, 19],
  halls: [
    { crew: 1, id: 'banners', name: 'The Hall of Banners', x: MID, z: 191, r: 17, boxes: [[33, 67, 174, 208]] },
    { crew: 2, id: 'cloister', name: 'The Blue Cloister', x: MID, z: 140, r: 21, boxes: [[29, 71, 119, 161]] },
    { crew: 3, id: 'chapel', name: 'The Chapel of Oaths', x: MID, z: 91, r: 18, boxes: [[37, 63, 75, 108], [25, 75, 84, 99]] },
    { crew: 0, id: 'throne', name: 'The Dawn Throne', x: MID, z: 42, r: 26, boxes: [[24, 76, 20, 67]], discs: [[MID, 21, 17]] },
  ],
  wardZ: [168, 113, 71],
  dais: { x0: 41, x1: 59, z0: 5, z1: 17 },
  /** Four still pools at the corners of the cloister. */
  channels: [[33, 41, 123, 131], [59, 67, 123, 131], [33, 41, 149, 157], [59, 67, 149, 157]],
  posts: [
    ...rows(10.5, 178, 204, 4, 1.4, 'pillar'),
    // The fountain, and the cloister's columns round it.
    [MID, 140, 5.3, 'fountain'],
    [31.6, 133, 1.2, 'pillar'], [68.4, 133, 1.2, 'pillar'], [31.6, 147, 1.2, 'pillar'], [68.4, 147, 1.2, 'pillar'],
    [42.6, 121.6, 1.2, 'pillar'], [57.4, 121.6, 1.2, 'pillar'], [42.6, 158.4, 1.2, 'pillar'], [57.4, 158.4, 1.2, 'pillar'],
    // The chapel: a knight in marble at the end of each arm, columns where the arms meet the nave.
    [28.5, 91.5, 1.4, 'statue'], [71.5, 91.5, 1.4, 'statue'],
    [38.6, 82.6, 1.3, 'pillar'], [61.4, 82.6, 1.3, 'pillar'], [38.6, 100.4, 1.3, 'pillar'], [61.4, 100.4, 1.3, 'pillar'],
    // The basilica: columns down both aisles outside the ground the Juggernaut keeps to, statues and braziers by the dais.
    ...rows(22.4, 27, 63, 5, 1.6, 'great'),
    [36.6, 13.4, 1.4, 'statue'], [63.4, 13.4, 1.4, 'statue'],
    [39.4, 20.4, 1.0, 'brazier'], [60.6, 20.4, 1.0, 'brazier'],
  ],
  guards: [
    ['holythroneguard', 45.5, 200.5, 1], ['holythroneguard', 54.5, 197.5, 1], ['holythroneguard', 44.5, 187.5, 1],
    ['holythroneguard', 55.5, 184.5, 1], ['holylightbearer', 47.5, 178.5, 1],
    ['holythroneguard', 43.5, 151.5, 2], ['holythroneguard', 56.5, 151.5, 2], ['holythroneguard', 42.5, 130.5, 2],
    ['holythroneguard', 57.5, 130.5, 2], ['holylightbearer', 37.5, 140.5, 2], ['holylightbearer', 62.5, 140.5, 2],
    ['dawnmarshal', 50.5, 84.5, 3], ['holythroneguard', 45.5, 101.5, 3], ['holythroneguard', 54.5, 101.5, 3],
    ['holythroneguard', 34.5, 91.5, 3], ['holythroneguard', 65.5, 91.5, 3], ['holylightbearer', 43.5, 80.5, 3],
    ['holylightbearer', 56.5, 80.5, 3],
  ],
  outer: outerGate(-214.5, -359.5, Math.PI / 2),
});

/**
 * The Throne of Hellspire. Its gate stands in Hellspire's courtyard between the keep's steps and the fountain, facing
 * the gatehouse (which looks south). The map sits at x 3490..3590, z 1200..1430.
 */
export const HELL_THRONE = throneHall({
  kind: 'hellthrone',
  name: 'The Throne of Hellspire',
  banner: ['Within the Black Fortress', 'The Throne of Hellspire'],
  ox: 3490,
  oz: 1200,
  boss: 'shadowking',
  level: 35,
  ringAt: [MID, 41, 19],
  halls: [
    { crew: 1, id: 'fangs', name: 'The Hall of Fangs', x: MID, z: 187, r: 21, boxes: [[34, 66, 166, 208]] },
    { crew: 2, id: 'pit', name: 'The Pit of Chains', x: MID, z: 138, r: 20, octs: [[MID, 138, 21, 13]] },
    { crew: 3, id: 'forge', name: 'The War Forge', x: MID, z: 91, r: 20, boxes: [[25, 75, 77, 106]] },
    { crew: 0, id: 'throne', name: 'The Shadow Throne', x: MID, z: 39, r: 29, octs: [[MID, 38, 30, 16]] },
  ],
  wardZ: [161, 111.5, 72.5],
  dais: { x0: 40, x1: 60, z0: 8, z1: 19 },
  channels: [
    // The Hall of Fangs: lava down both walls.
    [35, 38, 168, 206], [62, 65, 168, 206],
    // The War Forge: two arms of lava reaching in from the walls, with the way between them.
    [26, 41, 90, 93], [59, 74, 90, 93],
    // The Shadow Throne: lava down both sides, outside the ground the King keeps to.
    [22, 26, 27, 55], [74, 78, 27, 55],
  ],
  posts: [
    ...rows(9.6, 171, 203, 5, 1.3, 'pillar'),
    // The pit's fire, and the four columns its chains hang from.
    [MID, 138, 5.3, 'fountain'],
    [38, 126, 1.4, 'pillar'], [62, 126, 1.4, 'pillar'], [38, 150, 1.4, 'pillar'], [62, 150, 1.4, 'pillar'],
    // The War Forge: anvils of black iron in the corners, columns at the ends of the lava.
    [31, 82.5, 1.6, 'forge'], [69, 82.5, 1.6, 'forge'], [31, 100.5, 1.6, 'forge'], [69, 100.5, 1.6, 'forge'],
    [43, 91.5, 1.3, 'pillar'], [57, 91.5, 1.3, 'pillar'],
    // The Shadow Throne.
    [28.6, 24, 1.7, 'great'], [71.4, 24, 1.7, 'great'], [28.6, 41, 1.7, 'great'], [71.4, 41, 1.7, 'great'],
    [28.6, 58, 1.7, 'great'], [71.4, 58, 1.7, 'great'],
    [36.6, 15.6, 1.4, 'statue'], [63.4, 15.6, 1.4, 'statue'],
    [37.4, 21.2, 1.0, 'brazier'], [62.6, 21.2, 1.0, 'brazier'],
  ],
  guards: [
    ['demonthroneguard', 46.5, 201.5, 1], ['demonthroneguard', 53.5, 197.5, 1], ['demonthroneguard', 45.5, 186.5, 1],
    ['demonthroneguard', 54.5, 182.5, 1], ['demonhellcaster', 50.5, 172.5, 1],
    ['demonthroneguard', 42.5, 146.5, 2], ['demonthroneguard', 57.5, 146.5, 2], ['demonthroneguard', 42.5, 129.5, 2],
    ['demonthroneguard', 57.5, 129.5, 2], ['demonhellcaster', 35.5, 138.5, 2], ['demonhellcaster', 64.5, 138.5, 2],
    ['hellmarshal', 50.5, 84.5, 3], ['demonthroneguard', 45.5, 99.5, 3], ['demonthroneguard', 54.5, 99.5, 3],
    ['demonthroneguard', 38.5, 98.5, 3], ['demonthroneguard', 61.5, 98.5, 3], ['demonhellcaster', 40.5, 82.5, 3],
    ['demonhellcaster', 59.5, 82.5, 3],
  ],
  outer: outerGate(-71.5, -508.5, 0),
});

export const THRONE_HALLS = [DAWN_THRONE, HELL_THRONE];
/** The throne instance a world position is inside, or null. */
export const throneHallAt = (x, z) => THRONE_HALLS.find((t) => t.inside(x, z)) || null;
export const inDawnThrone = DAWN_THRONE.inside;
export const inHellThrone = HELL_THRONE.inside;
