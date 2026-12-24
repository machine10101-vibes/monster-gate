import { buildFangs, buildGiantRib, buildHellBowl, buildRift, buildSealShard, buildSkullHeap } from './hellProps.js';
import { buildAmphorae, buildBuriedSphinx, buildDrift, buildObelisk, buildPaintedPillar, buildSunBowl } from './tombProps.js';

/**
 * What stands on the ground over the Hellmaw and the Tomb of Riddles, round the rune gate down to each: the Broken Seal
 * in the ash country and the Buried Sphinx in the southern dunes (pads in src/data/casindora.js; the gates themselves
 * are placed by World.placeCampGate). `o` is what src/world/casindoraDress.js hands its pads: tile-local places.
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
