import { buildBridgePier, buildCoach, buildGateTower, buildHeadstone, buildLampPost, buildReeds, buildRubble, buildStatue, buildWreck } from './hollowmereProps.js';
import { buildFangs, buildGiantRib, buildHellBowl, buildRift, buildSealShard, buildSkullHeap } from './hellProps.js';
import { buildCocoon, buildIdol, buildPrayerPost, buildSilkLamp, buildTempleBlocks, buildWeb, buildWellHead, buildWoundPillar } from './loomProps.js';
import { buildAmphorae, buildBuriedSphinx, buildDrift, buildObelisk, buildPaintedPillar, buildSunBowl } from './tombProps.js';

/**
 * What stands on the ground over four of Casindora's instances, round the rune gate down to each: the Broken Seal in the
 * ash country over the Hellmaw, the Buried Sphinx in the southern dunes over the Tomb of Riddles, the Drowned Road on
 * Hollowmere's shore and the Silent Well in the Vine jungle over the Loomdeep (pads in src/data/casindora.js; the gates
 * themselves are placed by World.placeCampGate). `o` is what src/world/casindoraDress.js hands its pads: tile-local places.
 */
const once = (make) => {
  let made = null;
  return () => (made ||= make());
};

const seal = once(() => ({
  fangs: [buildFangs(5, 7.4, 7), buildFangs(6, 5.4, 6), buildFangs(7, 9, 7)],
  shards: [1, 2, 3, 4, 5].map((s) => buildSealShard(s)),
  rib: buildGiantRib(6, 11),
  bowl: buildHellBowl(2, true),
  heap: buildSkullHeap(4),
  rift: buildRift(1),
}));

/** Black fangs come up in a ring round the gate, the seal that was over it lying about in pieces, the ground lit from under. */
export function dressBrokenSeal({ lx, lz, solid, put, yAt }) {
  const m = seal();
  const gz = lz - 9;
  // A horseshoe about the gate, open to the south where a hunter walks up.
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * (0.94 + (k / 8) * 1.12);
    solid(m.fangs[k % 3], lx + Math.cos(a) * 8.6, gz - 0.5 + Math.sin(a) * 6.4, k * 1.9, 1, 1.5);
  }
  for (const s of [-1, 1]) {
    solid(m.rib, lx + s * 14.4, lz + 1, s * -Math.PI / 2, 1, 1.1);
    solid(m.rib, lx + s * 13.4, lz + 8.4, s * -Math.PI / 2, 0.84, 1);
    solid(m.bowl, lx + s * 5.4, lz - 1.6, 0, 1.15, 1.1);
    solid(m.heap, lx + s * 9.4, lz + 4.4, s, 1, 1.5);
  }
  // It was one stone, sixteen metres across. The gate came up through the middle of it.
  [[-6.4, 9.4], [6.8, 11], [-11.4, -4.4], [11.8, -5.6], [0.8, 14]].forEach(([dx, dz], k) => solid(m.shards[k], lx + dx, lz + dz, k * 1.4, 1.15, 1.9));
  put(m.rift, lx, lz + 3.4, 0, 1.15, { y: yAt(lx, lz + 3.4) - 0.04 });
  put(m.rift, lx - 1, gz - 1, 2, 0.9, { y: yAt(lx, gz) - 0.04 });
}

const sphinx = once(() => ({
  body: buildBuriedSphinx(),
  obelisk: buildObelisk(3, 10),
  pillars: [buildPaintedPillar(6, 8), buildPaintedPillar(7, 8)],
  bowl: buildSunBowl(2, true),
  drifts: [buildDrift(3, 2.4), buildDrift(4, 3)],
  pots: buildAmphorae(4),
}));

/** The stone Sphinx, out of the sand to her shoulders, the gate between her paws. */
export function dressBuriedSphinx({ lx, lz, solid, put, yAt, ctx, WX, WZ, claim }) {
  const m = sphinx();
  const S = 1.5;
  const sz = lz - 2.6;
  put(m.body, lx, sz, 0, S, { y: yAt(lx, sz) - 0.3 });
  // Her chest and back, and each paw: nobody walks through her.
  for (let d = -13; d <= 0; d += 1.6) for (const s of [-1, 0, 1]) ctx.circle(WX + lx + s * 3.4, WZ + sz + d * S, 2.9);
  for (const s of [-1, 1]) for (let d = 0; d <= 10.6; d += 1.2) ctx.circle(WX + lx + s * (3.6 + d * 0.09) * S, WZ + sz + d * S, 1.9);
  for (let d = -20; d <= 17; d += 4) claim(lx, sz + d, 8);
  for (const s of [-1, 1]) {
    solid(m.obelisk, lx + s * 13.4, lz + 14.6, 0, 1, 1.4);
    solid(m.bowl, lx + s * 5.4, lz + 16.4, 0, 1.3, 1);
    solid(m.pots, lx + s * 15.4, lz + 9.4, s, 1.1, 1.1);
    // What is left of the way that led up to her: pillars drowned to their necks.
    solid(m.pillars[0], lx + s * 14.6, lz - 2, 0, 1, 1.3, { y: yAt(lx + s * 14.6, lz - 2) - 3.2 });
    solid(m.pillars[1], lx + s * 15.8, lz - 11.4, 0.6, 1, 1.3, { y: yAt(lx + s * 15.8, lz - 11.4) - 4.6 });
    put(m.drifts[0], lx + s * 14.8, lz - 0.6, s, 1.2);
    put(m.drifts[1], lx + s * 9.6, lz + 13.6, s * 0.6, 1.1);
  }
}

const road = once(() => ({
  towers: [buildGateTower(1), buildGateTower(2)],
  piers: [1, 2, 3].map((k) => buildBridgePier(k, 6)),
  lamp: buildLampPost(),
  coach: buildCoach(),
  wrecks: [buildWreck(1), buildWreck(2)],
  reeds: [buildReeds(1), buildReeds(2), buildReeds(3)],
  stones: [1, 2, 3, 4, 5].map((k) => buildHeadstone(k)),
  statue: buildStatue(2),
  rubble: buildRubble(2, 1.4),
}));

/** The Duke's road, that goes down to the shore of Hollowmere between two of his towers and on under the water. */
export function dressDrownedRoad({ lx, lz, solid, put, yAt }) {
  const m = road();
  for (const s of [-1, 1]) {
    solid(m.towers[s > 0 ? 1 : 0], lx + s * 9.4, lz - 9.4, s > 0 ? Math.PI : 0, 1, 2);
    solid(m.rubble, lx + s * 12.6, lz - 7.6, s, 1.1, 1.2);
    // The lamps of the road are kept lit. Nobody has ever been seen to do it.
    for (const dz of [-1, 6.4, 13.4]) solid(m.lamp, lx + s * 4.4, lz + dz, s > 0 ? Math.PI : 0, 1.05, 0.4);
    solid(m.statue, lx + s * 6.4, lz + 3, s * -Math.PI / 2, 1.2, 1);
    for (const [dx, dz, k] of [[10, 0, 0], [12.6, 2.6, 1], [10.6, 5, 2], [13.4, 7, 3], [11, 9.6, 4]]) solid(m.stones[k], lx + s * dx, lz + dz, (k - 2) * 0.16 * s, 1.1, 0.6);
    for (let k = 0; k < 5; k++) put(m.reeds[k % 3], lx + s * (6 + k * 2.6), lz - 17.6 - (k % 2) * 1.8, k, 1.15);
  }
  // It was going to a wedding.
  solid(m.coach, lx - 7.8, lz + 10.4, 0.5, 1, 2.2, { y: yAt(lx - 7.8, lz + 10.4) - 0.36 });
  // What is left of the causeway, stepping out to where the towers come up on a still day.
  [[-1, -20.6], [1.4, -27], [-1.8, -33.6], [0.8, -40.4], [-0.6, -47]].forEach(([dx, dz], k) => put(m.piers[k % 3], lx + dx, lz + dz, k * 0.2 - 0.3, 1, { y: yAt(lx + dx, lz + dz) - 0.8 - k * 0.5 }));
  put(m.wrecks[0], lx + 8.4, lz - 21.4, 0.7, 1.1, { y: yAt(lx + 8.4, lz - 21.4) - 0.3 });
  put(m.wrecks[1], lx - 9.6, lz - 24.6, 2.4, 1, { y: yAt(lx - 9.6, lz - 24.6) - 0.4 });
}

const well = once(() => ({
  head: buildWellHead(),
  pillars: [buildWoundPillar(1, 9), buildWoundPillar(2, 7)],
  idols: [buildIdol(1), buildIdol(2)],
  posts: [1, 2, 3].map((k) => buildPrayerPost(k)),
  blocks: [1, 2, 3].map((k) => buildTempleBlocks(k)),
  webs: [buildWeb(1), buildWeb(2)],
  cocoons: [buildCocoon(1), buildCocoon(2), buildCocoon(4)],
  lamps: [buildSilkLamp(1), buildSilkLamp(2)],
}));

/** The weavers' well behind their temple, a ring of its pillars standing and silk come up out of it. Nothing sings here. */
export function dressSilentWell({ lx, lz, solid, put, yAt }) {
  const m = well();
  const wz = lz - 12.4;
  solid(m.head, lx, wz, 0, 1.5, 4.2);
  for (let k = 0; k < 7; k++) {
    const a = Math.PI * (1.04 + (k / 6) * 0.92);
    solid(m.pillars[k % 2], lx + Math.cos(a) * 10.4, wz + 1 + Math.sin(a) * 6.4, k * 1.3, 1, 1.1);
  }
  for (const s of [-1, 1]) {
    solid(m.idols[s > 0 ? 1 : 0], lx + s * 8.4, lz - 3.4, 0, 1.15, 1.6);
    solid(m.lamps[s > 0 ? 1 : 0], lx + s * 5, lz + 1.4, s > 0 ? Math.PI : 0, 1.05, 0.4);
    // A strip of cloth for everyone who went down to learn why it had stopped.
    [[7.6, 3.6], [9.8, 6.4], [7.2, 9.4], [10.4, 12]].forEach(([dx, dz], k) => solid(m.posts[(k + (s > 0 ? 1 : 0)) % 3], lx + s * dx, lz + dz, s * (0.3 + k * 0.2), 1.1, 0.4));
    solid(m.webs[s > 0 ? 1 : 0], lx + s * 12.6, lz - 6.6, s * 0.7, 1.15, 1.6);
    solid(m.cocoons[s > 0 ? 1 : 0], lx + s * 7, wz + 3, s, 1, 0.7);
    solid(m.blocks[s > 0 ? 1 : 0], lx + s * 13.4, lz + 2, s, 1.1, 1.7);
  }
  solid(m.cocoons[2], lx + 3.6, wz - 5, 0.4, 1.15, 0.7);
  put(m.blocks[2], lx - 13.6, lz + 13, 2, 1.2, { y: yAt(lx - 13.6, lz + 13) - 0.2 });
}
