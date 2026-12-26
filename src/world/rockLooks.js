import { hash3, mix, shade } from '../engine/voxel.js';
import { cover, cracks, cutStone, facesFor, facesOf, footGrowth, spotOn } from './facetRock.js';

/**
 * The stone of each land: its colours, how its beds and breaks run, and what lies on it. `cutRock` takes a rock laid out by
 * rockSculpt.js (crags in voxels) and builds it in one of these.
 */

const mod = (a, n) => ((a % n) + n) % n;
const LAVA = [0xff6a1a, 0xff8a24, 0xffb236];
const bandsOf = (list, base = null) => list.map((b) => {
  const c = base ? mix(b, base, 0.35) : b;
  return { lo: shade(c, 0.7), mid: shade(c, 0.94), hi: shade(c, 1.1), dust: 0xdcbc78 };
});
const SAND_BANDS = bandsOf([0xc98a52, 0xd9a468, 0xb8733f, 0xe0b47c], 0xd8b56a);
const BUTTE_BANDS = bandsOf([0xc98a52, 0xb8733f, 0xd9a468, 0xa8643a, 0xe0b47c, 0x96583a]);

const MOSS = (greens, o = {}) => ({ tones: greens, from: 0.45, amount: 0.5, thick: 0.04, spill: 0.09, tufts: 0.3, blades: { len: 0.16, lo: greens[0], hi: greens[greens.length - 1] }, edge: shade(greens[0], 0.92), ...o });

/** The sea's marks on a shore rock: barnacles below the tide line, weed let down from it. */
function tide(ctx) {
  const { S, seed, size, solids } = ctx;
  const line = size * 0.24;
  const list = facesFor(ctx, (f) => f.n[1] < 0.75 && f.n[1] > -0.2);
  for (let k = 0; k < 14 && list.length; k++) {
    const { f, s } = list[k % Math.min(6, list.length)];
    const p = spotOn(f, hash3(k, 1, seed, 460), hash3(k, 2, seed, 461));
    if (p[1] > line || p[1] < 0.03 || ctx.clear(p, s.ci) < 0) continue;
    const r = 0.018 + hash3(k, 3, seed, 462) * 0.016;
    S.prism(p, f.n, r * 1.5, r * 1.5, k % 3 ? 0xd8d2be : 0xb4ae9c, { sides: 5, shoulder: 0.5, neck: 0.5, tip: 0x6a675c, foot: 0.8 });
  }
  let k = 0;
  for (const s of solids) for (const f of s.faces) {
    if (f.kind || f.n[1] > 0.6 || f.n[1] < -0.1) continue;
    for (let q = 0; q < 3; q++) {
      k++;
      if (hash3(k, q, seed, 463) < 0.45) continue;
      const p = spotOn(f, hash3(k, 4, seed, 464), hash3(k, 5, seed, 465));
      if (p[1] > line * 1.2 || p[1] < 0.06 || ctx.clear(p, s.ci) < 0.02) continue;
      const yaw = Math.atan2(f.n[2], f.n[0]);
      for (let b = -1; b <= 1; b++) S.leaf({ at: [p[0] + f.n[0] * 0.012, p[1], p[2] + f.n[2] * 0.012], yaw: yaw + b * 0.5, up: 0.1, down: -1.5, len: Math.min(0.24, p[1] + 0.05), w: [0.05, 0.06, 0.03], color: b ? 0x3c7a3a : 0x5a9440, dark: 0.75 });
    }
  }
}

const embers = (n, len = 0.42, w = 0.018) => ({ n, len, w, glow: true, color: (t, k) => LAVA[(k + Math.round(t * 3)) % 3] });

/** `s` is the rock's size in metres, the middle one of its three. */
const LOOKS = {
  /** Temperate fieldstone: grey, warm and cool by the face, lichen on its sides, moss and small leaves on the crown. */
  grey: () => ({
    pal: { lo: 0x646a72, mid: 0x8b9198, hi: 0xb3b8bc, dust: 0x66685a }, tints: [0xa49a86, 0x76828e], strong: 1.5,
    crack: { n: 2, color: 0x4a4e54 }, spots: { n: 6 },
    cover: MOSS([0x47883a, 0x559a42, 0x68ac4c], { amount: 0.42, low: 0.12 }), after: (c) => footGrowth(c, { n: 4 }),
  }),
  /** Desert sandstone: bare, banded in warm beds. */
  sand: ({ seed }) => ({
    pal: (row) => SAND_BANDS[mod(row + seed, 4)], tints: null, dip: [0.1, 0.06], strong: 1.2, crack: { n: 2, color: 0x7a4c28 },
    after: (c) => footGrowth(c, { n: 2, len: 0.22, lo: 0x8a7a40, hi: 0xd8c070, blades: 3 }),
  }),
  /** A desert butte: the same sandstone in broader, redder beds. */
  butte: ({ seed }) => ({ pal: (row) => BUTTE_BANDS[mod(row + seed, 6)], dip: [0.06, 0.04], strong: 1.1, crack: { n: 6, color: 0x6a3a20, len: 0.3 } }),
  /** Volcanic basalt: near black, ash settled on top, a crack or two still glowing. */
  basalt: ({ seed, opts }) => ({
    pal: { lo: 0x2a2a32, mid: 0x44444f, hi: 0x6e6e7e, dust: 0x4e4e54 }, tints: [0x564a50, 0x384258], wear: 1.15, strong: 1.5,
    crack: embers(opts.embers ?? (seed % 3 ? 1 : 2)), cover: { tones: [0x6a6a70, 0x5c5c62, 0x78787e], from: 0.72, amount: 0.5, thick: 0.025, edge: 0x4e4e54 },
  }),
  /** Arctic stone: blue-grey under a cap of snow that has slumped over its edges, icicles let down from them. */
  snow: () => ({
    pal: { lo: 0x5c6878, mid: 0x8291a2, hi: 0xabb8c8, dust: 0xaebccd }, tints: [0x969aa6, 0x6c7e98], strong: 1.4, crack: { n: 2, color: 0x4a5668 },
    cover: { tones: [0xf4f8ff, 0xeaf2fc, 0xffffff], from: 0.42, amount: 0.92, thick: 0.085, lap: 0.035, spill: 0.07, under: 0.84, edge: 0xdfeaf8 },
    after: (c) => {
      const { S, open, seed, size } = c;
      let k = 0;
      for (const { f, s } of open) {
        if (f.n[1] < 0.42) continue;
        for (let i = 0; i < f.poly.length; i++) {
          const p = f.poly[i];
          const q = f.poly[(i + 1) % f.poly.length];
          k++;
          if (hash3(k, 1, seed, 470) < 0.45) continue;
          const t = 0.25 + hash3(k, 2, seed, 471) * 0.5;
          const m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
          if (m[1] < 0.18 || c.clear(m, s.ci) < 0.04) continue;
          S.prism(m, [0, -1, 0], Math.min(m[1] - 0.04, size * (0.1 + hash3(k, 3, seed, 472) * 0.16)), 0.026, 0xbfe4fc, { sides: 4, turn: k, shoulder: 0.2, neck: 0.9, tip: 0xffffff, foot: 0.86 });
        }
      }
    },
  }),
  /** Shore rock: dark and sea-worn, with a salt line, barnacles and weed. */
  beach: ({ size }) => ({
    pal: (row) => (row < 100 && row * size * 0.19 < size * 0.24 ? { lo: 0x2a3036, mid: 0x434b52, hi: 0x5c666c, dust: 0x2c3a30 } : { lo: 0x46505a, mid: 0x6a7680, hi: 0x929ea6, dust: 0x2c3a30 }), tints: [0x7c7a6e, 0x4e5e70],
    crack: { n: 2, color: 0x23282c }, foot: 0.12, after: tide,
  }),
  /** Jungle stone: green-grey and half swallowed by moss, ferns rooted in it. */
  jungle: () => ({
    pal: { lo: 0x545f50, mid: 0x778672, hi: 0x98a690, dust: 0x3f4a34 }, tints: [0x929e8a, 0x687666], strong: 1.4, crack: { n: 2, color: 0x363e34 },
    cover: MOSS([0x3f8434, 0x50983e, 0x66ae48, 0x84c456], { from: 0.2, amount: 0.8, thick: 0.05, spill: 0.16, tufts: 0.4, blades: { len: 0.24, lo: 0x2f8a40, hi: 0x86d060 } }), after: (c) => footGrowth(c, { n: 5, len: 0.32, lo: 0x2f8a40, hi: 0x86d060 }),
  }),
  /** A pond's edge: cool grey, wet at the waterline, moss on top. */
  pond: () => ({ pal: { lo: 0x4d545c, mid: 0x707780, hi: 0x959ca4, dust: 0x33383b }, tints: [0x82806e, 0x5e6c7a], foot: 0.16, spots: { n: 3 }, cover: MOSS([0x47883a, 0x559a42, 0x6cb050], { amount: 0.55 }) }),
  /** The jungle basin's boulders: brown-grey, black and wet where they stand in the water, furred with moss. */
  basin: () => ({ pal: { lo: 0x544f43, mid: 0x777262, hi: 0x979080, dust: 0x2a322e }, tints: [0x8a836c, 0x625f56], foot: 0.4, crack: { n: 3, color: 0x33302a }, cover: MOSS([0x2a5e2a, 0x3a7c34, 0x55a240, 0x86c24e], { amount: 0.62, thick: 0.09, spill: 0.3 }) }),
  /** Cooling lava: a black crust broken into blocks, glowing in every crack. */
  magma: () => ({ pal: { lo: 0x1c1512, mid: 0x35251f, hi: 0x584238, dust: 0x1a1210 }, strong: 1.4, crack: embers(14, 0.5, 0.024) }),
  /** The cyclopes' boulders: big plain grey-brown stone. */
  cyclops: () => ({ pal: { lo: 0x645f56, mid: 0x8e887d, hi: 0xb1ab9f, dust: 0x6a655c }, tints: [0x9e9480, 0x7e828a], crack: { n: 5, color: 0x4a463e }, spots: { n: 8, r: 0.16 } }),
};

export function addCutLook(name, look) {
  LOOKS[name] = look;
}
export const hasCutLook = (name) => !!LOOKS[name];

/**
 * Builds a rock of `w` × `d` × `h` metres. `lay(u, v, H)` gives its crags for half-widths and a height in voxels of `vox`
 * metres; it is asked again until the rock comes out the size wanted.
 */
export function cutRock({ seed = 1, shape = 'boulder', w = 1, d = 1, h = 0.7, vox = 0.0625, look = 'grey', opts = {} }, lay) {
  const want = [w / 2 / vox, d / 2 / vox, h / vox];
  const ask = [...want];
  let crags;
  for (let pass = 0; pass < 4; pass++) {
    crags = lay(ask[0], ask[1], ask[2]).map((c, i) => {
      const planes = c.planes.map(([x, y, z, r]) => ({ n: [x, y, z], d: (r + x * c.cx + y * c.cy + z * c.cz) * vox }));
      // Loose planes can leave a crag running out to a long point at the ground: it is broken off round about its width.
      if (c.round) for (let k = 0; k < 7; k++) {
        const a = (k + hash3(k, i, seed, 480) * 0.6) * 0.8976;
        const n = [Math.cos(a) * 0.97, 0.24, Math.sin(a) * 0.97];
        const r = Math.hypot(n[0] * c.round[0], n[2] * c.round[2]) * (0.94 + hash3(k, i, seed, 481) * 0.16);
        planes.push({ n, d: (r + n[0] * c.cx + n[1] * c.cy + n[2] * c.cz) * vox });
      }
      return { planes };
    });
    if (pass === 3) break;
    const got = [0.01, 0.01, 0.01];
    for (const c of crags) for (const f of facesOf([...c.planes, { n: [0, -1, 0], d: 0.09 }])) for (const p of f.poly) {
      got[0] = Math.max(got[0], Math.abs(p[0]) / vox);
      got[1] = Math.max(got[1], Math.abs(p[2]) / vox);
      got[2] = Math.max(got[2], p[1] / vox);
    }
    for (let k = 0; k < 3; k++) ask[k] = Math.min(want[k] * 1.8, Math.max(want[k] * 0.7, ask[k] * Math.min(1.8, Math.max(0.55, want[k] / got[k]))));
  }
  const size = Math.max(0.3, Math.min(Math.max(w, d), Math.max(h, Math.min(w, d) * 0.6)));
  const L = LOOKS[look]({ seed, shape, size, opts, w, d, h });
  // Details keep to the size of a hunter's hand on small rocks and grow slowly with big ones.
  const k = Math.max(0.8, Math.min(3, size ** 0.62));
  const scaled = {
    bed: 0.19 * k, run: 0.4 * k, chips: shape === 'columns' ? 0 : 1, foot: Math.min(0.5, 0.2 * k), floor: -0.09 * k, ...L, wear: 0.03 * k * (L.wear || 1),
  };
  if (L.cover) scaled.cover = { ...L.cover, thick: L.cover.thick * k, spill: (L.cover.spill || 0) * k, lap: (L.cover.lap ?? 0.02) * k };
  if (L.crack) scaled.crack = { ...L.crack, w: (L.crack.w || 0.026) * k };
  return cutStone(crags, scaled, seed, size);
}

export { cover, cracks };
