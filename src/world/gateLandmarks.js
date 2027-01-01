import { buildBridgePier, buildCoach, buildGateTower, buildHeadstone, buildLampPost, buildReeds, buildRubble, buildStatue, buildWreck } from './hollowmereProps.js';
import { buildFangs, buildGiantRib, buildHellBowl, buildRift, buildSealShard, buildSkullHeap } from './hellProps.js';
import { buildCocoon, buildIdol, buildPrayerPost, buildSilkLamp, buildTempleBlocks, buildWeb, buildWellHead, buildWoundPillar } from './loomProps.js';
import { buildHandcart, buildKegHeap, buildKegs, buildPowderDoor, buildPowderNotice, buildSafetyLamp, buildSpentRocket, buildSquibLitter } from './squibworksProps.js';
import { buildCrookLamp, buildDaysBoard, buildHollowStump, buildMarketGoods, buildToadstool } from './undercapProps.js';
import { buildAmphorae, buildBuriedSphinx, buildDrift, buildObelisk, buildPaintedPillar, buildSunBowl } from './tombProps.js';

/**
 * What stands on the ground over six of Casindora's instances, round the rune gate down to each: the Broken Seal in the
 * ash country over the Hellmaw, the Buried Sphinx in the southern dunes over the Tomb of Riddles, the Drowned Road on
 * Hollowmere's shore the Silent Well in the Vine jungle over the Loomdeep, the
 * Hollow Stump in the woods by Thalindel over the Undercap and the Powder Door south of Copperhold's road (pads in src/data/casindora.js; the gates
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

const stump = once(() => ({
  tree: buildHollowStump(),
  board: buildDaysBoard(),
  lamps: [buildCrookLamp(1), buildCrookLamp(2, 3.2)],
  caps: [buildToadstool(1, 3, 'red'), buildToadstool(2, 2.4, 'brown'), buildToadstool(4, 2.6, 'ochre')],
  small: [buildToadstool(5, 1.2, 'red'), buildToadstool(6, 0.9, 'brown'), buildToadstool(7, 1.1, 'red')],
  goods: [buildMarketGoods(1), buildMarketGoods(2)],
}));

/** What is left of the biggest tree in the wood, a door cut in it. Somebody has lit the lamps, swept the path and set a ring of toadstools by the way. */
export function dressHollowStump({ lx, lz, solid, put, yAt, ctx, WX, WZ, claim }) {
  const m = stump();
  const big = 1.7;
  const cz = lz - 13;
  put(m.tree, lx, cz, 0, big, { y: yAt(lx, cz) - 0.2 });
  // Nobody walks through its bark: a ring of it, left open where the door is.
  for (let k = 0; k <= 34; k++) {
    const a = Math.PI / 2 + 0.66 + (k / 34) * (Math.PI * 2 - 1.32);
    ctx.circle(WX + lx + Math.cos(a) * 7.1 * big, WZ + cz + Math.sin(a) * 7.1 * big, 1.35);
  }
  claim(lx, cz, 16);
  // Inside it, behind the gate, they have come up through the leaves.
  [[-5.4, -4, 0], [4.8, -5.6, 2], [0.6, -7.4, 1], [6.8, 0.6, 1], [-7.2, 2, 2]].forEach(([dx, dz, k]) => put(m.caps[k], lx + dx, cz + dz, dx, 0.9, { y: yAt(lx + dx, cz + dz) - 0.05 }));
  for (let k = 0; k < 12; k++) put(m.small[k % 3], lx + Math.sin(k * 2.4) * (2 + (k % 4) * 1.9), cz - 1 + Math.cos(k * 2.4) * (2 + (k % 4) * 1.9), k, 0.7 + (k % 3) * 0.2);
  solid(m.board, lx + 9.4, lz + 3.6, -0.5, 1.25, 1.1);
  for (const s of [-1, 1]) for (const [dz, k] of [[1.6, 0], [8, 1], [14.4, 0]]) solid(m.lamps[k], lx + s * (dz < 2 ? 7 : 4.2), lz + dz, s > 0 ? Math.PI : 0, 1.15, 0.35);
  solid(m.goods[0], lx - 9.6, lz + 3.2, 0.5, 1.2, 1);
  solid(m.goods[1], lx - 11.4, lz + 6.6, 1.3, 1.1, 1);
  [[-14.6, -2.4, 0], [14.6, -3.4, 1], [-16.4, -9, 2], [17, -11, 0], [12.6, 6.4, 2], [-8.4, -27, 1], [10, -26.4, 0]].forEach(([dx, dz, k]) => solid(m.caps[k], lx + dx, lz + dz, dx, 1.05 + (Math.abs(dx) % 1) * 0.3, 0.8));
  // The ring, out on the grass where a fair would go.
  for (let k = 0; k < 17; k++) {
    const a = (k / 17) * Math.PI * 2;
    const [x, z] = [lx + 13.4 + Math.cos(a) * 3.8, lz + 14 + Math.sin(a) * 3.8];
    put(m.small[k % 3], x, z, k, 0.66 + (k % 4) * 0.14, { y: yAt(x, z) - 0.03 });
  }
}

const powder = once(() => ({
  door: buildPowderDoor(),
  notice: buildPowderNotice(),
  lamp: buildSafetyLamp(1),
  cart: [buildHandcart(1), buildHandcart(2)],
  kegs: [buildKegs(1), buildKegs(2)],
  heap: buildKegHeap(1),
  spent: [1, 2, 3, 4].map((k) => buildSpentRocket(k)),
  litter: [1, 2, 3].map((k) => buildSquibLitter(k)),
}));

/** A powder mill's door in a bank of turf, its maker's mark crossed out. A notice, handcarts, a heap of empty kegs as high as a cottage, and sticks in the grass all round. */
export function dressPowderDoor({ lx, lz, solid, put, yAt, ctx, WX, WZ, claim }) {
  const m = powder();
  const big = 1.6;
  const cz = lz - 8.4;
  put(m.door, lx, cz, 0, big, { y: yAt(lx, cz) - 0.2 });
  // The bank keeps people out all the way round it but at the door.
  for (let k = 0; k <= 26; k++) {
    const a = -0.1 + (k / 26) * (Math.PI + 0.2);
    for (const o of [0.6, 0.76, 0.92]) ctx.circle(WX + lx + Math.cos(a) * 11.4 * o * big, WZ + cz + (1.4 - Math.sin(a) * 9.6 * o) * big, 1.6);
  }
  for (const s of [-1, 1]) ctx.circle(WX + lx + s * 4.9 * big, WZ + cz + 2 * big, 0.9);
  claim(lx, cz - 4, 17);
  solid(m.notice, lx + 10.4, lz + 3.4, -0.42, 1.25, 1.1);
  for (const [dx, dz] of [[6.6, 2.6], [4.4, 10]]) for (const s of [-1, 1]) solid(m.lamp, lx + s * dx, lz + dz, 0, 1.15, 0.35);
  solid(m.cart[0], lx - 9.6, lz + 6.4, 0.7, 1.1, 1.3);
  solid(m.cart[1], lx + 11.6, lz + 9.4, 2.5, 1.1, 1.3);
  solid(m.kegs[0], lx - 12.6, lz + 9.6, 0.4, 1.1, 1.1);
  solid(m.kegs[1], lx + 14.6, lz + 4.6, 1.2, 1.1, 1.1);
  solid(m.heap, lx - 19.6, lz + 3, 0, 1.4, 4.2);
  [[-3.6, 15], [7, 14.2], [14.8, 14], [-14.6, 14.4], [17, 0.6], [-7, 12.2], [3, -27], [-19, -12]].forEach(([dx, dz], k) => put(m.spent[k % 4], lx + dx, lz + dz, k * 2.1, 1.2, { y: yAt(lx + dx, lz + dz) - 0.05 }));
  [[-5.8, 8.6], [5.8, 6.4], [9.4, 12.6], [-10.4, 14.4], [0.6, 16]].forEach(([dx, dz], k) => put(m.litter[k % 3], lx + dx, lz + dz, k, 1.4, { y: yAt(lx + dx, lz + dz) + 0.02 }));
}
