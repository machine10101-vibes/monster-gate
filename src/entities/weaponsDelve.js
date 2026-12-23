/**
 * The rare weapons of the Blackrock Delve, the hold of the dark dwarfs under the mountain. Ten pieces, five from each
 * of its two lords, all dwarf work: thick, heavy and squared off.
 *
 * Gorrim, the Slagmaster, keeps the King's forges, and his are a smith's working tools: raw black iron with the
 * hammer marks left in, edges still orange from the fire, hot iron rings binding the hafts, a few gold rivets, and
 * slagglass, the black glass skimmed off the smelters with a coal alive inside it that shows through its own cracks.
 *
 * Black Rock, the Dark Dwarf King, carries the same iron made royal: every edge run in gold, gold wire on the hafts,
 * crown points, runes that burn orange, and heartcoals, cut coals the size of a fist, banded in gold, that burn and
 * never burn down.
 */
import { J, lerp, clamp01, shade, mix, hash3, vnoise, ridge, curve, tube, bowShape, crossbowShape } from './monsterKit.js';
import { SHAFT } from './staffKit.js';

const P = {
  iron: 0x262d40, ironLo: 0x111322, ironMid: 0x303a52, ironHi: 0x404d65, ironEdge: 0x687e97, scar: 0xa4b4c7,
  gold: 0xe3a044, goldLo: 0x914821, goldHi: 0xffdb8c,
  ember: 0xf25c0a, emberHi: 0xffb648, emberDeep: 0xb82c06, emberDim: 0x6a2008, coal: 0x3a1408,
  glass: 0x15131b, glassLo: 0x09080c, glassHi: 0x3a3548, edgeGlass: 0x4c4760, glint: 0x7d789a,
  soot: 0x2a2420, sootLo: 0x171310, sootHi: 0x4a4038,
  blood: 0x5a1612, bloodLo: 0x360c0a, bloodHi: 0x7a1e16,
  wire: 0x8c8c96, wireLo: 0x4a4a54,
};

/** The Delve theme for the shared weapon builders. */
export const DELVE_THEME = {
  wrap: P.soot, wrapLo: P.sootLo, wrapHi: P.sootHi, blade: P.iron, edge: 0xffb24a, dark: P.ironLo,
  guard: P.gold, guardHi: P.goldHi, glow: P.ember, glow2: P.emberHi, wood: 0x1c1b20, string: 0xe8d8b0,
  membrane: 0x5a1c10, membraneHi: 0xa83a18, claw: P.gold, horn: P.ironHi, hornDark: 0x1a1a20,
};

/* ------------------------------ materials ------------------------------ */

const put = (c, x, y, z, v) => {
  if (v == null) return;
  if (typeof v === 'object') c.set(x, y, z, v.c, !!v.g);
  else c.set(x, y, z, v);
};

/** Black iron as it leaves the anvil: broad hammer facets, pits of forge scale, a cool grey where the light catches. */
function blackIron(x, y, z, seed = 5000, lit = 1) {
  const n = vnoise(x * 0.3, y * 0.3, z * 0.3, seed);
  let col = n > 0.66 ? P.ironHi : n < 0.3 ? P.ironMid : P.iron;
  if (hash3(x, y, z, seed + 1) > 0.975) col = P.ironLo;
  return J(shade(col, lit), x, y, z, seed + 2, 0.04);
}

/** Gold, beaten rather than cast: worn bright on the high spots. */
function gold(x, y, z, seed = 5020, lit = 1) {
  const n = hash3(x >> 1, y >> 1, z >> 1, seed);
  return J(shade(n > 0.74 ? P.goldHi : n < 0.2 ? P.goldLo : P.gold, lit), x, y, z, seed + 1, 0.035);
}

/** Iron `d` voxels in from an edge just out of the fire: yellow at the edge, orange, a dull red, then black again. */
function heat(d, x, y, z, seed = 5030) {
  const q = d + (hash3(x, y, z, seed) - 0.5) * 0.9;
  if (q < 1.1) return { c: P.emberHi, g: true };
  if (q < 2.9) return { c: J(P.ember, x, y, z, seed + 1, 0.03), g: true };
  if (q < 4.5) return { c: J(P.emberDeep, x, y, z, seed + 2, 0.04), g: true };
  if (q < 6.6) return J(mix(P.emberDim, P.iron, (q - 4.5) / 2.1), x, y, z, seed + 3, 0.04);
  return null;
}

// A raised smith's mark, cut into both cheeks. Follow the existing surface
// so the bezel sits flush on a blade bevel as well as a hammer block.
function forgeSeal(c, cx, cz, width, height, royal = false) {
  for (let x = cx - width; x < cx + width; x++) {
    for (let z = cz - height; z < cz + height; z++) {
      const d = Math.abs(x + 0.5 - cx) / width + Math.abs(z + 0.5 - cz) / height;
      if (d > 1) continue;
      for (const dir of [-1, 1]) {
        const y = faceY(c, x, z, dir, 17);
        if (y == null) continue;
        const bevel = z < cz ? P.goldLo : royal ? P.goldHi : P.gold;
        c.set(x, y, z, P.ironLo);
        const ember = d < 0.48;
        const facet = d < 0.21 ? P.emberHi : x < cx ? P.ember : P.emberDeep;
        c.set(x, y + dir, z, ember ? facet : d < 0.7 ? P.ironLo : bevel, ember);
        if (ember) c.set(x, y + 2 * dir, z, facet, true);
      }
    }
  }
}

// Tapered iron vanes with a hot inner seam. The king's are gilt on the
// outer edge. Each point grows from the socket, clear of the grip.
function forgeVane(c, start, bend, end, radius, royal = false) {
  const length = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  const path = curve(t => start.map((v, i) => lerp(lerp(v, bend[i], t), lerp(bend[i], end[i], t), t)),
    length(start, bend) + length(bend, end));
  tube(c, path, t => lerp(radius, 0.82, t ** 1.35), (t, d, x, y, z) => {
    if (t > 0.8) return royal ? P.goldHi : P.scar;
    if (t < 0.16 || (t > 0.36 && t < 0.45)) return royal ? P.gold : { c: P.ember, g: true };
    if (d > 0.8) return royal ? gold(x, y, z, 5077) : P.ironEdge;
    return P.ironMid;
  });
}

/** A length of black iron bar round the z axis, lit down one side. */
function ironRod(K, c, z0, z1, r, seed = 5040) {
  K.rod(c, z0, z1, r, (x, y, z) => blackIron(x, y, z, seed, x + y >= 0 ? 1.14 : 0.9));
}

/** A ring of iron shrunk onto a haft and still hot from it. */
function hotRing(K, c, z, r, seed = 5050, h = 2) {
  for (let k = 0; k < h; k++) {
    K.rod(c, z + k, z + k, r + 0.45, (x, y, zz) => {
      const q = hash3(x, y, zz, seed);
      return q > 0.84 ? P.emberHi : q < 0.2 || (h > 1 && k === 0) ? P.emberDeep : P.ember;
    }, true);
  }
}

/** A plain ring of iron or gold round a haft. */
function ringOf(K, c, z, r, paint, h = 1) {
  K.rod(c, z, z + h - 1, r + 0.45, paint);
}

const mod = (n, m) => ((n % m) + m) % m;

/** A grip wound with strip in two tones and one strand of wire: paint(k, x, y, z) for strand k of `every`. */
function woundGrip(K, c, z0, z1, r, every, paint) {
  K.rod(c, z0, z1, r, (x, y, z) => {
    const turn = (Math.atan2(y + 0.5, x + 0.5) * 3) / Math.PI;
    return paint(mod(Math.round(z + turn - z0), every), x, y, z);
  });
}

/** The Slagmaster's grip: soot-black leather, a strand of iron wire sunk in it. */
function sootGrip(K, c, z0, z1, r, seed = 5060) {
  woundGrip(K, c, z0, z1, r, 5, (k, x, y, z) => J(k === 0 ? P.wireLo : k === 1 ? P.sootLo : k === 3 ? P.sootHi : P.soot, x, y, z, seed, 0.04));
}

/** The King's grip: blood-dark leather wound with gold wire. */
function bloodGrip(K, c, z0, z1, r, seed = 5070) {
  woundGrip(K, c, z0, z1, r, 5, (k, x, y, z) => (k === 0 ? gold(x, y, z, seed + 1, 1.05) : J(k === 1 ? P.bloodLo : k === 3 ? P.bloodHi : P.blood, x, y, z, seed, 0.04)));
}

/** Gold wire wound up a bare haft: `strands` threads, one turn every `pitch` voxels. */
function goldWire(c, z0, z1, r, seed = 5080, pitch = 7, strands = 2) {
  for (let s = 0; s < strands; s++) {
    for (let i = 0; i <= (z1 - z0) * 4; i++) {
      const z = z0 + i / 4;
      const a = (z / pitch) * Math.PI * 2 + (s / strands) * Math.PI * 2;
      const x = Math.floor(Math.cos(a) * r);
      const y = Math.floor(Math.sin(a) * r);
      c.set(x, y, z, gold(x, y, Math.floor(z), seed, 1.08));
    }
  }
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((n) => n / l);
};

/**
 * A lump of slagglass round p: a clot of black glass broken into jagged shards, a coal alive in the middle of it
 * that lights the cracks from inside. `squash` stretches it along x, y and z.
 */
function slagLump(c, p, r, seed = 5100, o = {}) {
  const { shards = 7, squash = [1, 1, 1], core = 0.46, body = 0.74, hot = 1 } = o;
  const S = [];
  for (let i = 0; i < shards; i++) {
    const u = hash3(i, 1, 0, seed) * 2 - 1;
    const a = hash3(i, 2, 0, seed) * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const ax = [s * Math.cos(a), s * Math.sin(a), u];
    const e1 = norm(cross(ax, Math.abs(ax[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
    S.push({ ax, e1, e2: cross(ax, e1), len: r * (0.9 + hash3(i, 3, 0, seed) * 0.42), rad: r * (0.46 + hash3(i, 4, 0, seed) * 0.3) });
  }
  const R = Math.ceil(r * 1.4 * Math.max(...squash)) + 1;
  for (let z = Math.floor(p[2] - R); z <= p[2] + R; z++)
    for (let y = Math.floor(p[1] - R); y <= p[1] + R; y++)
      for (let x = Math.floor(p[0] - R); x <= p[0] + R; x++) {
        const d = [(x + 0.5 - p[0]) / squash[0], (y + 0.5 - p[1]) / squash[1], (z + 0.5 - p[2]) / squash[2]];
        const dist = Math.hypot(...d) / r;
        let m = dist / body;
        let facet = -1;
        for (let i = 0; i < S.length; i++) {
          const a = dot(d, S[i].e1);
          const b = dot(d, S[i].e2);
          const q = (Math.abs(a) + Math.abs(b)) / S[i].rad + Math.abs(dot(d, S[i].ax)) / S[i].len;
          if (q < m) { m = q; facet = i * 4 + (a > 0 ? 1 : 0) + (b > 0 ? 2 : 0); }
        }
        if (m > 1) continue;
        if (dist < core * 0.55) { c.set(x, y, z, P.emberHi, true); continue; }
        if (dist < core) { c.set(x, y, z, hash3(x, y, z, seed + 4) > 0.8 ? P.emberDeep : P.ember, true); continue; }
        // The cracks: wide and yellow near the coal, thinning to dull red hairlines at the skin.
        const rg = ridge(x, y, z, 0.3, seed + 5);
        const w = 0.085 * hot * (1.3 - dist * 0.62);
        if (rg < w) { c.set(x, y, z, rg < w * 0.35 && dist < 0.8 ? P.emberHi : dist > 0.92 ? P.emberDeep : P.ember, true); continue; }
        const f = hash3(facet, 7, 0, seed + 6);
        const col = hash3(x, y, z, seed + 7) > 0.965 ? P.glint : f > 0.7 ? P.glassHi : f < 0.32 ? P.glassLo : P.glass;
        c.set(x, y, z, J(col, x, y, z, seed + 8, 0.03));
      }
}

/**
 * A heartcoal round p: a coal cut like a gem, ember-orange with a yellow heart, a few facets gone dark, and a band
 * of gold round it in each plane whose normal is given in `bands`.
 */
function heartcoal(c, p, r, seed = 5200, bands = [[0, 0, 1]], squash = [1, 1, 1]) {
  const R = Math.ceil(r * 1.2) + 1;
  for (let z = Math.floor(p[2] - R); z <= p[2] + R; z++)
    for (let y = Math.floor(p[1] - R); y <= p[1] + R; y++)
      for (let x = Math.floor(p[0] - R); x <= p[0] + R; x++) {
        const d = [(x + 0.5 - p[0]) / squash[0], (y + 0.5 - p[1]) / squash[1], (z + 0.5 - p[2]) / squash[2]];
        const ad = d.map(Math.abs);
        const ball = Math.hypot(...d) / r;
        const oct = (ad[0] + ad[1] + ad[2]) / (r * 1.45);
        const cube = Math.max(...ad) / (r * 0.84);
        const m = Math.max(ball, oct, cube);
        if (m > 1.16) continue;
        const banded = bands.some((n) => Math.abs(dot(d, n)) < 0.8);
        if (banded && ball > 0.8 && ball <= 1.14) { c.set(x, y, z, gold(x, y, z, seed + 3, ball > 1 ? 1.1 : 0.95)); continue; }
        if (m > 1) continue;
        if (m < 0.46) c.set(x, y, z, P.emberHi, true);
        else if (m < 0.8) c.set(x, y, z, J(P.ember, x, y, z, seed, 0.03), true);
        else {
          // The cut faces: the flats burn orange, the bevels between them a deeper red, and a fleck here and there is coal.
          const fl = hash3(x, y, z, seed + 1);
          if (fl > 0.88) c.set(x, y, z, P.coal);
          else c.set(x, y, z, oct > ball && oct > cube ? P.emberDeep : fl < 0.1 ? P.emberHi : fl < 0.4 ? P.emberDeep : P.ember, true);
        }
      }
}

/** Dwarf runes, cut five wide and seven tall. */
const RUNES = [
  ['#....', '##...', '#.#..', '#..#.', '#.#..', '##...', '#....'],
  ['#...#', '##.##', '#.#.#', '#...#', '#...#', '#...#', '#...#'],
  ['..#..', '.###.', '#.#.#', '..#..', '..#..', '..#..', '..#..'],
  ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  ['..#..', '.#.#.', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  ['#..#.', '#.#..', '##..#', '#..#.', '#.#..', '##...', '#....'],
  ['#...#', '.#.#.', '..#..', '.#.#.', '#...#', '..#..', '..#..'],
  ['.#...', '.##..', '.#.#.', '.#..#', '.#.#.', '.##..', '.#...'],
];
/** The same hand cut small, three wide and five tall, for a bow limb. */
const RUNES_SMALL = [
  ['#..', '##.', '#.#', '##.', '#..'],
  ['#.#', '###', '#.#', '#.#', '#.#'],
  ['.#.', '###', '.#.', '.#.', '.#.'],
  ['#.#', '##.', '#..', '##.', '#.#'],
  ['.#.', '#.#', '.#.', '#.#', '#.#'],
  ['#.#', '.#.', '.#.', '#.#', '#.#'],
];

/**
 * Cut rune i of `set` into a surface and light it. at(u, v) gives the voxel for a point u across and v up from the
 * middle of the rune (or null where there is nothing to cut into); `scale` draws each stroke that many voxels wide.
 */
function runeOn(c, set, i, at, scale = 1, seed = 5300) {
  const g = set[mod(i, set.length)];
  const w = g[0].length * scale;
  const h = g.length * scale;
  for (let v = 0; v < h; v++)
    for (let u = 0; u < w; u++) {
      if (g[g.length - 1 - Math.floor(v / scale)][Math.floor(u / scale)] !== '#') continue;
      const q = at(u + 0.5 - w / 2, v + 0.5 - h / 2);
      if (q) c.set(q[0], q[1], q[2], hash3(u, v, i, seed) > 0.72 ? P.emberHi : P.ember, true);
    }
}

/** The outermost filled voxel of column (x, z) on the +y (dir 1) or -y (dir -1) side, or null. */
function faceY(c, x, z, dir, reach = 14) {
  for (let y = dir * reach; y !== 0 - dir; y -= dir) if (c.has(x, y, z)) return y;
  return null;
}

/**
 * A flat forging in the x-z plane, bevelled all round its outline. inside(px, pz) is its shape; thick(x, z, ed) its
 * half thickness in voxels; paint(p) colours a voxel from p = { x, y, z, ed, h, face, top } (ed voxels in from the
 * outline, h the half thickness there, face true on the two flats).
 */
function plate(c, box, inside, o) {
  const [x0, x1, z0, z1] = box;
  const { thick = 3, bevel = 0.8, paint, reach = 4 } = o;
  const W = x1 - x0 + 1;
  const H = z1 - z0 + 1;
  const g = new Uint8Array(W * H);
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (inside(x + 0.5, z + 0.5)) g[(z - z0) * W + (x - x0)] = 1;
  const at = (x, z) => (x < x0 || x > x1 || z < z0 || z > z1 ? 0 : g[(z - z0) * W + (x - x0)]);
  for (let z = z0; z <= z1; z++)
    for (let x = x0; x <= x1; x++) {
      if (!at(x, z)) continue;
      let ed = reach + 1;
      for (let dz = -reach; dz <= reach; dz++) for (let dx = -reach; dx <= reach; dx++) if (!at(x + dx, z + dz)) ed = Math.min(ed, Math.hypot(dx, dz));
      const half = typeof thick === 'function' ? thick(x, z, ed) : thick;
      const h = Math.max(1, Math.min(half, Math.round(ed * bevel)));
      for (let y = -h; y < h; y++) put(c, x, y, z, paint({ x, y, z, ed, h, face: y === -h || y === h - 1, top: y === h - 1 }));
    }
}

/* --------------------------- Gorrim, the Slagmaster --------------------------- */

/** The butt of one of Gorrim's hafts: a knob of iron with a hot ring shrunk round it. */
function slagButt(K, c, z, r, seed) {
  K.ball(c, 0, 0, z - r * 0.6, r, (x, y, zz) => blackIron(x, y, zz, seed, x + y >= 0 ? 1.12 : 0.9), false, 0.85);
  hotRing(K, c, Math.round(z - r * 0.6) - 1, r - 0.3, seed + 1, 2);
}

/**
 * Slagmaster's Twinaxe (two-handed): two great bearded heads of black iron back to back, both edges still orange
 * from the fire, on a haft of black iron bound with hot rings. A lump of slagglass burns in the eye between the
 * heads and stands up out of it. The head lies flat in the x-z plane; held, it is stood on edge.
 */
function gorrimAxe(K) {
  const c = K.ctx();
  const ZC = 136;
  const XE = 41;
  ironRod(K, c, -14, ZC + 12, 2.4, 5400);
  sootGrip(K, c, -8, 38, 2.8, 5401);
  for (const z of [-9, 39]) ringOf(K, c, z, 2.9, (x, y, zz) => J(P.ironEdge, x, y, zz, 5402, 0.04), 2);
  slagButt(K, c, -10, 4, 5403);
  K.rod(c, -22, -16, 1.5, (x, y, z) => blackIron(x, y, z, 5404, z < -20 ? 1.5 : 1));
  // Hot rings up the bare haft, closer together under the head.
  for (const z of [50, 62, 73, 83]) hotRing(K, c, z, 2.7, 5405 + z);
  // Each head: narrow at the socket, flaring to a long edge, its lower corner drawn down into a beard.
  const top = (k) => ZC + 9 + 11 * k ** 1.3;
  const bot = (k) => ZC - 9 - 38 * k ** 1.9;
  const zm = (top(1) + bot(1)) / 2;
  const half = (top(1) - bot(1)) / 2;
  const edgeX = (pz) => XE - 5.5 * ((pz - zm) / half) ** 2;
  const inside = (px, pz) => {
    const ax = Math.abs(px);
    if (ax < 2.5) return false;
    const k = Math.min(1, (ax - 2.5) / (XE - 2.5));
    return pz <= top(k) && pz >= bot(k) && ax <= edgeX(pz);
  };
  plate(c, [-XE - 1, XE + 1, ZC - 49, ZC + 22], inside, {
    thick: (x) => (Math.abs(x + 0.5) < 17 ? 3 : 2),
    paint: ({ x, y, z, ed, face, top: up }) => {
      const ax = Math.abs(x + 0.5);
      const de = edgeX(z + 0.5) - ax;
      const hot = heat(de, x, y, z, 5410);
      if (hot) return hot;
      if (!face) return blackIron(x, y, z, 5411, 0.78);
      // The chamfer round the back of the head, then a fuller struck parallel to the edge.
      if (ed < 2.1) return J(P.ironEdge, x, y, z, 5412, 0.04);
      if (Math.abs(de - 12) < 0.65) return J(P.ironLo, x, y, z, 5413, 0.03);
      if (Math.abs(de - 13.3) < 0.65) return J(P.ironEdge, x, y, z, 5414, 0.04);
      return blackIron(x, y, z, 5415, up ? 1.12 : 0.95);
    },
  });
  // The eye: a sleeve of iron round the haft, three gold rivets through each head where it is welded on.
  for (let z = ZC - 12; z <= ZC + 12; z++)
    for (let y = -5; y <= 4; y++)
      for (let x = -5; x <= 4; x++) {
        if (Math.hypot((x + 0.5) / 4.8, (y + 0.5) / 4.3) > 1) continue;
        c.set(x, y, z, z === ZC - 12 || z === ZC + 12 ? J(P.ironEdge, x, y, z, 5416, 0.04) : blackIron(x, y, z, 5417, y >= 0 ? 1.1 : 0.92));
      }
  for (const s of [-1, 1]) for (const z of [ZC - 6, ZC + 1, ZC + 8]) for (const y of [3, -4]) c.set(s > 0 ? 7 : -8, y, z, P.goldHi);
  hotRing(K, c, ZC - 14, 4.6, 5418, 2);
  slagLump(c, [0, 0, ZC + 7], 9.6, 5420, { squash: [0.95, 0.78, 1.35], shards: 10, hot: 1.5 });
  hotRing(K, c, ZC - 5, 4.9, 5421, 2);
  // Twin vents echo the Slagmaster's mask. Long ribs brace the axe beards.
  for (const side of [-1, 1]) {
    forgeSeal(c, side * 18, ZC, 8, 12);
    forgeVane(c, [side, 0, ZC - 24], [side * 12, 0, ZC - 11], [side * 30, 0, ZC - 25], 3.6);
  }
  return { ...c.done(), size: K.WEAPON_SIZE * 0.72 };
}

/**
 * Underforge Hammer (one-handed): a square head of black iron, one face flat and scarred from the work, the other
 * drawn out to a blunt wedge, a rune glowing orange in each cheek, on a short haft bound with hot iron rings. The
 * striking bar lies along x like the other one-handed hammers: the flat face at +x, the wedge at -x.
 */
function gorrimHammer(K) {
  const c = K.ctx();
  const ZH = 40;
  const HZ = 9;
  const HY = 8;
  const XF = 20;
  const XW = -26;
  ironRod(K, c, -8, ZH + HZ + 2, 2.2, 5500);
  sootGrip(K, c, -6, 13, 2.65, 5501);
  for (const z of [-7, 14]) ringOf(K, c, z, 2.75, (x, y, zz) => J(P.ironEdge, x, y, zz, 5502, 0.04));
  for (const z of [17, 22, 27]) hotRing(K, c, z, 2.5, 5503 + z);
  slagButt(K, c, -8, 3.5, 5506);
  for (let z = ZH - HZ - 1; z <= ZH + HZ + 1; z++)
    for (let y = -HY - 2; y <= HY + 1; y++)
      for (let x = XW; x <= XF; x++) {
        const px = x + 0.5;
        const ay = Math.abs(y + 0.5);
        const az = Math.abs(z + 0.5 - ZH);
        let hy = HY;
        let hz = HZ;
        const face = px > XF - 4;
        const wedge = px < -8;
        const t = wedge ? (-8 - px) / (-8 - XW) : 0;
        // The flat face has mushroomed a little under the work; the other end is drawn down to a blunt wedge.
        if (face) { hy += 1; hz += 1; } else if (wedge) { hz = lerp(HZ, 1.6, t ** 0.8); hy = lerp(HY, HY - 2.2, t); }
        if (ay > hy || az > hz) continue;
        const ch = ay / hy + az / hz;
        if (ch > 1.84) continue;
        if (px > XF - 1 && ch > 1.7) continue;
        // Only the outer two voxels are kept; nothing shows of the middle.
        if (ay < hy - 2 && az < hz - 2 && px < XF - 2 && px > XW + 2 && ch < 1.5) continue;
        const skin = ay > hy - 1 || az > hz - 1 || px > XF - 1 || px < XW + 1;
        let col;
        if (!skin) col = blackIron(x, y, z, 5510, 0.8);
        else if (px > XF - 1) {
          // The flat face: bright where it strikes, dented and scored.
          const sc = ridge(y, z, x, 0.42, 5511);
          col = sc < 0.03 ? J(P.scar, x, y, z, 5512, 0.04) : hash3(y >> 1, z >> 1, 0, 5513) > 0.82 ? J(P.ironLo, x, y, z, 5514, 0.03) : J(P.ironEdge, x, y, z, 5515, 0.05);
        } else if (face && px < XF - 3) col = J(P.ironLo, x, y, z, 5516, 0.03);
        else if (ch > 1.62) col = J(P.ironEdge, x, y, z, 5517, 0.04);
        else if (wedge && t > 0.82) col = J(t > 0.93 ? P.scar : P.ironEdge, x, y, z, 5518, 0.04);
        else if (Math.abs(Math.abs(px) - 4.6) < 0.6) col = J(P.ironEdge, x, y, z, 5519, 0.04);
        else {
          // Scars of the work in every flat: pale scores where something harder caught it.
          const sc = ridge(x, y * 1.7, z, 0.33, 5520);
          col = sc < 0.012 ? J(P.scar, x, y, z, 5521, 0.04) : blackIron(x, y, z, 5522, ay > hy - 1 ? (y >= 0 ? 1.12 : 0.95) : z + 0.5 > ZH ? 1.2 : 0.85);
        }
        c.set(x, y, z, col);
      }
  // A rune in each cheek, cut deep and lit from under.
  for (const dir of [1, -1]) {
    runeOn(c, RUNES, dir > 0 ? 3 : 5, (u, v) => {
      const x = Math.floor(10.5 + u * dir);
      const z = Math.floor(ZH + v);
      const y = faceY(c, x, z, dir);
      return y == null ? null : [x, y, z];
    }, 2, 5530);
  }
  // Gold rivets through the eye, and the haft's end wedged with iron above the head.
  for (const y of [HY, -HY - 1]) for (const [x, z] of [[-3, ZH - 6], [2, ZH - 6], [-3, ZH + 5], [2, ZH + 5]]) c.set(x, y, z, P.goldHi);
  ringOf(K, c, ZH + HZ, 3.1, (x, y, z) => J(P.ironEdge, x, y, z, 5531, 0.04));
  hotRing(K, c, ZH - HZ - 2, 3.4, 5532, 2);
  forgeSeal(c, 0, ZH, 6, 9);
  // Three incandescent seams across the peen, perpendicular to the edge.
  for (const x of [-17, -14, -11]) for (let z = ZH - 4; z < ZH + 4; z++) {
    for (const dir of [-1, 1]) {
      const y = faceY(c, x, z, dir);
      if (y != null) c.set(x, y, z, z < ZH ? P.emberDeep : P.ember, true);
    }
  }
  return c.done();
}

/**
 * Slagthrower (crossbow): a heavy dwarf arbalest. The prod is a stack of black iron leaves clamped with hot rings,
 * the stock is plated in the same with gold rivets down its sides, a lump of slagglass is clawed down over the lock,
 * and the bolt lying in the groove has a head that glows. An iron stirrup stands off the nose.
 */
function gorrimCrossbow(K) {
  const SPAN = 26;
  const prodZ = (a) => 61 - 9 * a ** 1.6 + (a > 0.86 ? ((a - 0.86) / 0.14) * 4 : 0);
  return crossbowShape(K, {
    span: SPAN,
    stock: (x, y, z, pistol) => {
      if (pistol) return J(mod(z + y, 3) === 0 ? P.sootLo : P.soot, x, y, z, 5600, 0.04);
      const k = mod(z, 11);
      if (k === 0) return J(P.ironLo, x, y, z, 5601, 0.03);
      if ((x === -2 || x === 1) && y === 0 && k === 5) return P.goldHi;
      if (y === 2) return J(P.ironEdge, x, y, z, 5602, 0.04);
      return blackIron(x, y, z, 5603, y >= 0 ? 1.1 : 0.88);
    },
    prod: (a) => ({ z: prodZ(a), th: a < 0.2 ? 9 : a < 0.46 ? 8 : a < 0.7 ? 7 : a < 0.88 ? 6 : 5 }),
    prodPaint: ({ a, x, y, z, q, th }) => {
      if (a > 0.93) return J(P.ironEdge, x, y, z, 5604, 0.04);
      if (Math.abs(a - 0.34) < 0.036 || Math.abs(a - 0.64) < 0.034) return { c: q === 2 ? P.emberHi : hash3(x, y, z, 5605) > 0.5 ? P.ember : P.emberDeep, g: true };
      const lo = -Math.floor(th / 2);
      if (y === lo || y === lo + th - 1) return J(P.ironEdge, x, y, z, 5606, 0.04);
      if (q === 2) return J(P.ironHi, x, y, z, 5607, 0.04);
      return blackIron(x, y, z, 5608, 0.95);
    },
    stringCol: P.wire,
    decor: (c) => {
      // Two shorter leaves behind the first, as in a cart spring.
      for (const [reach, back] of [[0.7, 2], [0.4, 5]]) {
        for (let x = -SPAN; x < SPAN; x++) {
          const a = Math.abs(x + 0.5) / SPAN;
          if (a > reach) continue;
          const zc = Math.round(prodZ(a)) - back;
          const hot = Math.abs(a - 0.34) < 0.036 || (reach > 0.6 && Math.abs(a - 0.64) < 0.034);
          for (let y = -4; y <= 3; y++) for (let q = 0; q < 3; q++) {
            if (hot) c.set(x, y, zc - q, P.emberDeep, true);
            else c.set(x, y, zc - q, a > reach - 0.04 ? J(P.ironEdge, x, y, zc, 5610, 0.04) : blackIron(x, y, zc - q, 5611, back > 2 ? 0.82 : 0.92));
          }
        }
      }
      // The block the prod is keyed through, plated and riveted, and the stirrup off its nose.
      for (let z = 52; z <= 67; z++)
        for (let y = -5; y <= 4; y++)
          for (let x = -5; x <= 4; x++) {
            if (Math.abs(x + 0.5) + Math.abs(y + 0.5) > 8.2) continue;
            const rim = z === 52 || z === 67;
            const side = x === -5 || x === 4;
            const rivet = side && (z === 55 || z === 64) && (y === -3 || y === 2);
            c.set(x, y, z, rivet ? P.goldHi : rim ? J(P.ironEdge, x, y, z, 5612, 0.04) : blackIron(x, y, z, 5613, y >= 2 ? 1.2 : side ? 0.9 : 1));
          }
      tube(c, curve((t) => [Math.cos(t * Math.PI) * 6.5, -0.5, 67 + Math.sin(t * Math.PI) * 10], 28), 1.5, (t, d, x, y, z) => blackIron(x, y, z, 5614, d > 0.6 ? 1.3 : 0.95));
      // Plates down both sides of the stock with a row of gold rivets in each, and a lock box under the nut.
      for (const x of [-3, 2]) {
        for (let z = 24; z <= 51; z++) for (let y = -2; y <= 3; y++) {
          const end = z === 24 || z === 51 || y === -2 || y === 3;
          c.set(x, y, z, end ? J(P.ironEdge, x, y, z, 5615, 0.04) : blackIron(x, y, z, 5616, 0.95));
        }
        for (let z = 28; z <= 48; z += 5) c.set(x < 0 ? -4 : 3, 0, z, P.goldHi);
        for (let z = -9; z <= 1; z++) for (let y = -2; y <= 2; y++) c.set(x, y, z, z === -9 || z === 1 ? J(P.ironEdge, x, y, z, 5617, 0.04) : blackIron(x, y, z, 5618, 0.95));
        for (const z of [-6, -2]) c.set(x < 0 ? -4 : 3, 0, z, P.goldHi);
      }
      for (let z = 8; z <= 23; z++)
        for (let y = -3; y <= 3; y++)
          for (let x = -4; x <= 3; x++) {
            const side = x === -4 || x === 3;
            const rivet = side && (z === 10 || z === 21) && (y === -2 || y === 2);
            c.set(x, y, z, rivet ? P.goldHi : z === 8 || z === 23 ? J(P.ironEdge, x, y, z, 5619, 0.04) : blackIron(x, y, z, 5620, y === 3 ? 1.2 : 0.95));
          }
      // The trigger: a long iron tickler under the stock, in the old fashion.
      for (let z = 9; z <= 21; z++) for (const x of [-1, 0]) c.set(x, -5 - Math.round(((z - 9) / 12) * 2), z, J(P.ironEdge, x, 0, z, 5621, 0.04));
      // Slagglass over the lock, clawed down by four iron straps.
      slagLump(c, [0, 7.6, 15], 5.3, 5630, { squash: [1, 0.9, 1.15], shards: 8, hot: 1.5 });
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        tube(c, curve((t) => [sx * (4.2 - t * t * 2.4), 3.5 + t * 6.2, 15 + sz * (5.2 - t * t * 2.8)], 9), (t) => lerp(1.2, 0.6, t), (t, d, x, y, z) => J(t > 0.8 ? P.scar : P.ironEdge, x, y, z, 5631, 0.04));
      }
      // The bolt in the groove: an iron shaft, two leather flights, and a head just out of the fire.
      for (let z = 23; z <= 62; z++) for (const x of [-1, 0]) for (const y of [3, 4]) c.set(x, y, z, J(y === 4 ? P.ironEdge : P.ironMid, x, y, z, 5632, 0.04));
      for (let z = 24; z <= 31; z++) {
        const w = z < 27 ? z - 23 : z > 29 ? 32 - z : 3;
        for (let q = 1; q <= Math.min(2, w); q++) for (const s of [-1, 1]) c.set(s > 0 ? q : -1 - q, 4, z, J(q === Math.min(2, w) ? P.sootHi : P.soot, q, 4, z, 5633, 0.04));
      }
      for (let z = 62; z <= 73; z++) {
        const t = (z - 62) / 11;
        const w = t < 0.3 ? 1 + (t / 0.3) * 2.6 : 3.6 * (1 - (t - 0.3) / 0.7) + 0.4;
        for (let x = -4; x <= 3; x++) {
          if (Math.abs(x + 0.5) > w) continue;
          const de = w - Math.abs(x + 0.5);
          for (const y of [3, 4]) c.set(x, y, z, t > 0.8 || de < 0.9 ? P.emberHi : de < 2 ? P.ember : P.emberDeep, true);
        }
      }
      // A shod butt: an iron shoulder plate, gold rivets at its corners, a hot ring where it is shrunk on.
      for (let z = -14; z <= -11; z++)
        for (let y = -6; y <= 4; y++)
          for (let x = -4; x <= 3; x++) {
            if (z === -14 && (Math.abs(x + 0.5) > 2.6 || y < -5 || y > 3)) continue;
            const rivet = z === -14 && (y === -4 || y === 2) && (x === -3 || x === 2);
            c.set(x, y, z, rivet ? P.goldHi : z === -11 ? J(P.ironEdge, x, y, z, 5634, 0.04) : blackIron(x, y, z, 5635, 1));
          }
      hotRing(K, c, -10, 3.4, 5636, 1);
      // Paired brass winches at the prod ends, and raised guide rails
      // flanking the bolt. The nut and the string path stay clear.
      for (const side of [-1, 1]) {
        const hub = 22 * side;
        const z0 = Math.round(prodZ(22 / SPAN));
        for (let x = hub - 4; x < hub + 4; x++) for (let z = z0 - 4; z < z0 + 4; z++) {
          const r = Math.hypot(x + 0.5 - hub, z + 0.5 - z0);
          if (r > 4) continue;
          for (let y = -4; y <= 3; y++) {
            const cap = y === -4 || y === 3;
            c.set(x, y, z, cap && r < 1.6 ? P.emberHi : r > 2.9 ? P.gold : cap ? P.ironLo : P.ironHi, cap && r < 1.6);
          }
        }
        tube(c, curve(t => [side * 2.8, 2.9, 31 + t * 22], 22), 1.05, t => t < 0.1 || t > 0.88 ? P.goldHi : P.goldLo);
      }
    },
  });
}

/**
 * Cinderglass Rod (wand): a square bar of black iron twisted along its length, the rod the Slagmaster stirred the
 * smelters with. Four iron claws at its tip grip a jagged lump of slagglass with a coal alive in the middle.
 */
function gorrimWand(K) {
  const c = K.ctx();
  // The bar: square in section and turned a little further every voxel, so its corners run up it in four bright threads.
  for (let z = -5; z <= 41; z++) {
    const th = z * 0.2;
    const cs = Math.cos(th);
    const sn = Math.sin(th);
    const hw = z < 13 ? 1.6 : 2.15;
    for (let y = -4; y <= 3; y++)
      for (let x = -4; x <= 3; x++) {
        const u = (x + 0.5) * cs + (y + 0.5) * sn;
        const v = -(x + 0.5) * sn + (y + 0.5) * cs;
        if (Math.max(Math.abs(u), Math.abs(v)) > hw) continue;
        const corner = Math.min(Math.abs(u), Math.abs(v)) > hw - 1.05;
        c.set(x, y, z, corner ? J(P.ironEdge, x, y, z, 5700, 0.05) : blackIron(x, y, z, 5701, Math.abs(u) > Math.abs(v) ? 1.05 : 0.8));
      }
  }
  sootGrip(K, c, -5, 12, 2.2, 5702);
  for (const z of [-6, 13]) ringOf(K, c, z, 2.4, (x, y, zz) => J(P.ironEdge, x, y, zz, 5703, 0.04));
  hotRing(K, c, 15, 2.5, 5704, 2);
  hotRing(K, c, 34, 2.5, 5705, 2);
  // Open slag tongs around the glass, leaving the original claws visible.
  for (const side of [-1, 1])
    forgeVane(c, [0, 0, 39], [side * 17, 0, 46], [side * 8, 0, 60], 3.1);
  slagButt(K, c, -7, 3, 5706);
  // The socket the claws spring from.
  K.rod(c, 39, 42, 3.3, (x, y, z) => (z === 39 || z === 42 ? J(P.ironEdge, x, y, z, 5707, 0.04) : blackIron(x, y, z, 5708, 1)));
  slagLump(c, [0, 0, 51.5], 6.5, 5710, { squash: [1, 1, 1.22], shards: 9, hot: 1.2 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    tube(c, curve((t) => {
      const r = 2.6 + Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * 4.6 - Math.max(0, t - 0.55) ** 2 * 14;
      return [Math.cos(a) * r, Math.sin(a) * r, 42 + t * 15];
    }, 20), (t) => lerp(1.45, 0.6, t), (t, d, x, y, z) => (t > 0.86 ? J(P.scar, x, y, z, 5711, 0.03) : blackIron(x, y, z, 5712, d > 0.55 ? 1.5 : 1.1)));
  }
  return c.done();
}

/**
 * Slagglass Shiv (dagger): a broad shard of slagglass knapped to an edge down both sides, black with the coal's
 * glow in its cracks, seated in a collar of black iron. The grip is wound with wire and ends in a hot iron ring.
 * Flat in the x-z plane; held, it is stood on edge.
 */
function gorrimDagger(K) {
  const c = K.ctx();
  // The grip: iron wire wound tight, a ferrule each end.
  woundGrip(K, c, -4, 7, 2, 3, (k, x, y, z) => J(k === 0 ? P.wireLo : k === 1 ? P.wire : shade(P.wire, 0.78), x, y, z, 5800, 0.04));
  for (const z of [-5, 8]) ringOf(K, c, z, 2.3, (x, y, zz) => blackIron(x, y, zz, 5801, 1.3));
  // The ring at the butt, in the plane of the blade and still hot.
  tube(c, curve((t) => [Math.sin(t * Math.PI * 2) * 4.3, 0, -10.6 + Math.cos(t * Math.PI * 2) * 4.3], 28), 1.55, (t, d, x, y, z) => {
    const q = hash3(x, y, z, 5802);
    return { c: d < 0.5 ? P.emberHi : q > 0.8 ? P.emberDeep : P.ember, g: true };
  }, false, 0.85);
  // The shard: broken to shape, not ground. A straight back with a step where a flake came away, a bellied edge.
  const OUT = [[-5.5, 12], [5.5, 12], [10, 18], [12, 26], [11.2, 35], [8.4, 43], [5.4, 49.5], [2, 55], [0.4, 56.4], [-1.6, 53], [-4.6, 46], [-8.2, 40], [-6.4, 36], [-10, 28.5], [-9.4, 19]];
  const inside = (px, pz) => {
    let hit = false;
    for (let i = 0, j = OUT.length - 1; i < OUT.length; j = i++) {
      const [ax, az] = OUT[i];
      const [bx, bz] = OUT[j];
      if ((az > pz) !== (bz > pz) && px < ax + ((pz - az) * (bx - ax)) / (bz - az)) hit = !hit;
    }
    return hit;
  };
  const COAL = [0.8, 24];
  plate(c, [-12, 13, 11, 58], inside, {
    thick: 3, bevel: 0.62, reach: 6,
    paint: ({ x, y, z, ed, h, face }) => {
      const dc = Math.hypot(x + 0.5 - COAL[0], (z + 0.5 - COAL[1]) * 0.7);
      // The coal shows as a hot heart low in the blade, and its light runs out along the cracks.
      if (dc < 1.5) return { c: P.emberHi, g: true };
      if (dc < 2.7 && face) return { c: hash3(x, y, z, 5810) > 0.75 ? P.emberDeep : P.ember, g: true };
      const rg = ridge(x, 0, z, 0.17, 5811);
      const w = 0.022 * clamp01(1.3 - dc / 30) + (dc < 6 ? 0.02 : 0);
      if (rg < w && ed > 1.2 && face) return { c: rg < w * 0.3 && dc < 12 ? P.emberHi : dc > 20 ? P.emberDeep : P.ember, g: true };
      // The knapped edge: thin enough to see through, so it shows a little paler than the body.
      if (ed < 1.3) return J(hash3(x, y, z, 5812) > 0.8 ? P.glint : P.edgeGlass, x, y, z, 5812, 0.04);
      if (!face) return J(P.glassLo, x, y, z, 5813, 0.03);
      // Flake scars: each ripple of the knapping catches the light on one side.
      const flake = mod(Math.floor(ed * 0.95 + vnoise(x * 0.35, 0, z * 0.35, 5814) * 3.2), 3);
      if (ed < 5.4 && flake === 0) return J(P.glassHi, x, y, z, 5815, 0.04);
      if (ed < 5.4 && flake === 1) return J(P.glass, x, y, z, 5816, 0.03);
      return J(hash3(x, y, z, 5817) > 0.97 ? P.glint : h > 2 && vnoise(x * 0.25, 1, z * 0.2, 5818) > 0.62 ? P.glass : P.glassLo, x, y, z, 5819, 0.03);
    },
  });
  // The collar: a cup of black iron hammered round the root of the shard, a gold rivet through each cheek.
  for (let z = 9; z <= 16; z++) {
    const t = (z - 9) / 7;
    const rx = lerp(4.4, 9, t ** 0.8);
    const ry = lerp(3.2, 3.9, t);
    for (let y = -5; y <= 4; y++)
      for (let x = -10; x <= 9; x++) {
        const m = Math.hypot((x + 0.5) / rx, (y + 0.5) / ry);
        if (m > 1) continue;
        // A notched lip so the glass shows between the iron tongues.
        if (z >= 15 && mod(x + 10, 4) < 2 && Math.abs(y + 0.5) < 3) continue;
        c.set(x, y, z, z === 9 || z >= 15 ? J(P.ironEdge, x, y, z, 5820, 0.04) : blackIron(x, y, z, 5821, y >= 0 ? 1.15 : 0.92));
      }
  }
  for (const y of [3, -4]) for (const x of [-3, 2]) c.set(x, y, 12, P.goldHi);
  hotRing(K, c, 9, 3.6, 5822, 1);
  for (const side of [-1, 1])
    forgeVane(c, [side * 4, 0, 12], [side * 13, 0, 11], [side * 14, 0, 19], 2.8);
  forgeSeal(c, 0, 13, 5, 5);
  return c.done();
}

/* ------------------------ Black Rock, the Dark Dwarf King ------------------------ */

/** The butt of one of the King's hafts: a gold cap with a small coal set in its end. */
function kingButt(K, c, z, r, seed) {
  K.rod(c, z - 3, z, r, (x, y, zz) => gold(x, y, zz, seed, zz === z || zz === z - 3 ? 1.1 : 0.9));
  K.ball(c, 0, 0, z - 4, r - 0.2, (x, y, zz) => blackIron(x, y, zz, seed + 1, 1.1), false, 0.8);
  K.ball(c, 0, 0, z - 6, r * 0.56, (x, y, zz, d) => (d < 0.55 ? P.emberHi : P.ember), true);
}

/**
 * Delvecleaver (two-handed): one great crescent of black iron edged in gold, its horns swept back to the haft, a
 * rune burning in its cheek and a heartcoal banded in gold at the eye, with a spike behind. The haft is black iron
 * wound with gold wire. The head lies flat in the x-z plane with the edge toward +x; held, it is stood on edge.
 */
function blackrockAxe(K) {
  const c = K.ctx();
  const ZC = 126;
  const OX = -6;
  const RO = 46;
  const TH = 1.2;
  ironRod(K, c, -14, ZC + 12, 2.4, 5900);
  bloodGrip(K, c, -8, 38, 2.8, 5901);
  for (const z of [-9, 15, 39]) ringOf(K, c, z, 2.9, (x, y, zz) => gold(x, y, zz, 5902), 2);
  kingButt(K, c, -11, 3.7, 5903);
  goldWire(c, 42, ZC - 14, 2.95, 5904, 10, 1);
  for (const z of [62, 88]) ringOf(K, c, z, 2.8, (x, y, zz) => gold(x, y, zz, 5905, zz === z + 1 ? 1.1 : 0.9), 3);
  const polar = (px, pz) => [Math.hypot(px - OX, pz - ZC), Math.atan2(pz - ZC, px - OX)];
  const inner = (th) => 15 + (RO - 2.5 - 15) * (Math.abs(th) / TH) ** 1.7;
  const inside = (px, pz) => {
    if (px < 2.5) return false;
    const [rad, th] = polar(px, pz);
    if (rad > RO) return false;
    if (Math.abs(pz - ZC) < 8.5 + (px - 2.5) * 0.25 && rad < 22) return true;
    return Math.abs(th) <= TH && rad >= inner(th);
  };
  plate(c, [2, OX + RO + 1, ZC - RO - 1, ZC + RO + 1], inside, {
    thick: (x, z) => (polar(x + 0.5, z + 0.5)[0] < 35 ? 3 : 2),
    paint: ({ x, y, z, ed, face, top: up }) => {
      const [rad, th] = polar(x + 0.5, z + 0.5);
      const d = RO - rad;
      // The cutting edge: a wide band of gold, honed bright at the very edge, a dark line where it is let into the iron.
      if (d < 1.3) return J(P.goldHi, x, y, z, 5910, 0.03);
      if (d < 3.7) return gold(x, y, z, 5911, up ? 1.05 : 0.92);
      if (!face) return ed < 1.6 ? gold(x, y, z, 5912, 0.9) : blackIron(x, y, z, 5913, 0.78);
      if (ed < 2.2) return gold(x, y, z, 5914, 1);
      if (d < 4.8) return J(P.ironLo, x, y, z, 5915, 0.03);
      // A line of gold inlaid round the cheek, following the edge.
      if (Math.abs(d - 9) < 0.6 && Math.abs(th) < TH * 0.72) return J(P.goldLo, x, y, z, 5916, 0.04);
      // The cheek fluted faintly, fanning from the eye.
      return blackIron(x, y, z, 5917, (mod(Math.floor(th * 13), 2) ? 1.16 : 0.98) * (up ? 1 : 0.9));
    },
  });
  // The rune in the cheek, the same on both faces.
  for (const dir of [1, -1]) {
    runeOn(c, RUNES, 2, (u, v) => {
      const x = Math.floor(22.5 + u);
      const z = Math.floor(ZC + v);
      const y = faceY(c, x, z, dir);
      return y == null ? null : [x, y, z];
    }, 2, 5920);
  }
  // The eye: gold collars above and below the heartcoal, and the spike behind it.
  for (const z of [ZC - 12, ZC + 10]) ringOf(K, c, z, 4.3, (x, y, zz) => gold(x, y, zz, 5921, zz === z + 1 ? 1.12 : 0.9), 3);
  K.rod(c, ZC - 8, ZC + 8, 4, (x, y, z) => blackIron(x, y, z, 5922, 1));
  tube(c, curve((t) => [-3 - t * 19, 0, ZC + t * t * 2], 20), (t) => lerp(5.2, 0.6, t ** 0.75), (t, d, x, y, z) => {
    if (t < 0.16) return gold(x, y, z, 5923, 1);
    if (t > 0.9) return J(P.goldHi, x, y, z, 5924, 0.03);
    return Math.abs(z + 0.5 - ZC - t * t * 2) < 0.8 ? J(P.ironEdge, x, y, z, 5925, 0.04) : blackIron(x, y, z, 5926, y >= 0 ? 1.1 : 0.9);
  }, false, 0.6);
  heartcoal(c, [0, 0, ZC], 7.2, 5930, [[0, 0, 1], [1, 0, 0]], [1, 0.9, 1]);
  // The diamond of the royal plate straddles the rune on the crescent.
  for (const side of [-1, 1]) {
    forgeSeal(c, 22, ZC + side * 17, 6, 8, true);
    forgeVane(c, [-4, 0, ZC], [-18, 0, ZC + side * 6], [-19, 0, ZC + side * 16], 3.8, true);
  }
  // A gold point over the eye.
  for (let z = ZC + 13; z <= ZC + 25; z++) {
    const t = (z - ZC - 13) / 12;
    K.rod(c, z, z, lerp(3.2, 0.7, t ** 0.8), (x, y, zz) => (t < 0.2 ? blackIron(x, y, zz, 5931, 1.1) : gold(x, y, zz, 5932, t > 0.7 ? 1.15 : 1)));
  }
  return { ...c.done(), size: K.WEAPON_SIZE * 0.72 };
}

/**
 * Black Rock's Runehammer (two-handed): the King's own. A great block of black iron, waisted like an anvil and
 * edged in gold along every arris, a rune burning on each striking face and more on the cheeks, top and underside,
 * a heartcoal in a gold bezel set in each cheek, and a crown of gold points standing round the top. Grip at the
 * origin, haft along +z, the striking faces on -x and +x.
 */
function blackrockMaul(K) {
  const c = K.ctx();
  const Z0 = 90;
  const HX = 22;
  const HY = 11;
  const HZ = 13;
  ironRod(K, c, -10, Z0 - 8, 2.3, 6000);
  bloodGrip(K, c, -8, 36, 2.8, 6001);
  for (const z of [-9, 13, 37]) ringOf(K, c, z, 2.9, (x, y, zz) => gold(x, y, zz, 6002), 2);
  kingButt(K, c, -11, 3.8, 6003);
  goldWire(c, 40, Z0 - 20, 2.85, 6004, 10, 1);
  for (const z of [48, 60]) ringOf(K, c, z, 2.7, (x, y, zz) => gold(x, y, zz, 6005, zz === z + 1 ? 1.1 : 0.9), 3);
  // The socket under the head: iron flaring to a gold flange.
  for (let z = Z0 - 21; z <= Z0 - 11; z++) {
    const t = (z - Z0 + 21) / 10;
    K.rod(c, z, z, lerp(3, 5.6, t ** 1.6), (x, y, zz) => (z >= Z0 - 13 || z === Z0 - 21 ? gold(x, y, zz, 6006, 1) : blackIron(x, y, zz, 6007, x + y >= 0 ? 1.12 : 0.9)));
  }
  const waist = (ax) => 1 - 0.14 * Math.cos(clamp01(ax / (HX - 5)) * Math.PI * 0.5) ** 2;
  const halves = (ax) => {
    const w = waist(ax);
    const pl = ax > HX - 5 ? 1 : 0;
    return [HY * w + pl, HZ * w + pl];
  };
  for (let z = Z0 - HZ - 2; z <= Z0 + HZ + 1; z++)
    for (let y = -HY - 2; y <= HY + 1; y++)
      for (let x = -HX; x < HX; x++) {
        const ax = Math.abs(x + 0.5);
        const ay = Math.abs(y + 0.5);
        const az = Math.abs(z + 0.5 - Z0);
        const [hy, hz] = halves(ax);
        if (ay > hy || az > hz) continue;
        const ch = ay / hy + az / hz;
        if (ch > 1.87) continue;
        // Cast hollow: only a shell two voxels thick is kept.
        if (ax < HX - 2 && ay < hy - 2 && az < hz - 2 && ch < 1.56) continue;
        const onFace = ax > HX - 1;
        if (onFace && (ay > hy - 1 || az > hz - 1)) continue;
        const sy = ay > hy - 1;
        const sz = az > hz - 1;
        let col;
        if (!onFace && !sy && !sz && ch < 1.74) col = blackIron(x, y, z, 6010, 0.8);
        else if (onFace) {
          // The striking faces: a deep rim of gold round a field of scarred iron.
          col = ay > hy - 3 || az > hz - 3 ? gold(x, y, z, 6011, 1.05) : blackIron(x, y, z, 6012, 1.25);
        } else if (ch > 1.72) col = gold(x, y, z, 6013, 1.05);
        else if (ax > HX - 5 && ax < HX - 3) col = gold(x, y, z, 6014, 1);
        else if (Math.abs(ax - (HX - 6.5)) < 0.6) col = J(P.ironLo, x, y, z, 6015, 0.03);
        else if (ax > HX - 3) col = blackIron(x, y, z, 6016, sy ? 1.2 : 1.35);
        else col = blackIron(x, y, z, 6017, sy ? (y >= 0 ? 1.15 : 1) : z + 0.5 > Z0 ? 1.3 : 0.9);
        c.set(x, y, z, col);
      }
  // A rune on each striking face, cut large.
  for (const dir of [1, -1]) {
    runeOn(c, RUNES, dir > 0 ? 1 : 6, (u, v) => [dir > 0 ? HX - 1 : -HX, Math.floor(u * dir), Math.floor(Z0 + v)], 2, 6020);
  }
  // The cheeks: a heartcoal in a gold bezel, a column of two runes each side of it.
  for (const dir of [1, -1]) {
    const ys = (x, z) => faceY(c, x, z, dir, HY + 3);
    for (let z = Z0 - 9; z <= Z0 + 8; z++)
      for (let x = -9; x <= 8; x++) {
        const r = Math.hypot(x + 0.5, z + 0.5 - Z0);
        if (r < 6.4 || r > 8.3) continue;
        const y = ys(x, z);
        if (y != null) { c.set(x, y, z, gold(x, y, z, 6021, 1.1)); c.set(x, y + dir, z, gold(x, y + dir, z, 6022, r > 7.3 ? 0.9 : 1.15)); }
      }
    heartcoal(c, [0, dir * (HY * waist(0) - 1.6), Z0], 6.2, 6030 + dir, [[1, 0, 0]], [1, 0.72, 1]);
    let i = 0;
    for (const sx of [-1, 1]) for (const vz of [-5, 5]) {
      const n = i++;
      runeOn(c, RUNES, n + (dir > 0 ? 0 : 4), (u, v) => {
        const x = Math.floor(sx * 12 + u * dir);
        const z = Math.floor(Z0 + vz + v * 0.999);
        const y = ys(x, z);
        return y == null ? null : [x, y, z];
      }, 1, 6040 + n);
    }
  }
  // Runes on the top and the underside, either side of the haft.
  for (const dir of [1, -1]) for (const sx of [-1, 1]) {
    runeOn(c, RUNES, sx + dir + 5, (u, v) => {
      const x = Math.floor(sx * 10.5 + u);
      const y = Math.floor(v);
      for (let z = Z0 + dir * (HZ + 2); z !== Z0; z -= dir) if (c.has(x, y, z)) return [x, y, z];
      return null;
    }, 1, 6050);
  }
  // The crown: a gold band standing round the top of the block, twelve points on it, the tallest over the middle.
  const CX = 15.5;
  const CY = 7.5;
  const ZB = Z0 + 10;
  const ZT = Z0 + 16;
  for (let z = ZB; z <= ZT; z++)
    for (let y = -9; y <= 8; y++)
      for (let x = -17; x <= 16; x++) {
        const ax = Math.abs(x + 0.5);
        const ay = Math.abs(y + 0.5);
        if (ax > CX + 1 || ay > CY + 1) continue;
        if (ax < CX - 1 && ay < CY - 1) continue;
        if (ax > CX && ay > CY) continue;
        if (c.has(x, y, z)) continue;
        c.set(x, y, z, z === ZT ? J(P.goldHi, x, y, z, 6060, 0.03) : z === ZT - 2 ? J(P.goldLo, x, y, z, 6061, 0.04) : gold(x, y, z, 6062, 1));
      }
  const points = [[-CX, -CY, 7], [CX, -CY, 7], [-CX, CY, 7], [CX, CY, 7], [-CX, 0, 8], [CX, 0, 8]];
  for (const s of [-1, 1]) for (const [x, h] of [[-8, 9], [0, 11], [8, 9]]) points.push([x, s * CY, h]);
  for (const [px, py, h] of points) {
    for (let k = 0; k <= h; k++) {
      const t = k / h;
      const r = lerp(2.3, 0.6, t ** 0.85);
      // Each point leans out a little, as a crown's do.
      const ox = px + Math.sign(px) * t * 1.2;
      const oy = py + Math.sign(py) * t * 1.4;
      for (let y = Math.floor(oy - 3); y <= oy + 3; y++)
        for (let x = Math.floor(ox - 3); x <= ox + 3; x++) {
          if (Math.hypot(x + 0.5 - ox, y + 0.5 - oy) > r) continue;
          c.set(x, y, ZT + 1 + k, t > 0.72 ? J(P.goldHi, x, y, k, 6063, 0.03) : gold(x, y, ZT + k, 6064, 1));
        }
    }
    // An ember stud under each point.
    const bx = Math.abs(px) >= CX ? px + Math.sign(px) * 1.2 : px;
    const by = Math.abs(py) >= CY ? py + Math.sign(py) * 1.2 : py;
    if (!(Math.abs(px) >= CX && Math.abs(py) >= CY)) c.set(bx, by, ZT - 1, P.ember, true);
  }
  // Inside the crown the top of the block is a low boss of iron with a gold stud.
  K.ball(c, 0, 0, Z0 + 11, 5, (x, y, z) => blackIron(x, y, z, 6065, 1.2), false, 0.6);
  K.ball(c, 0, 0, Z0 + 14, 2.2, (x, y, z) => gold(x, y, z, 6066, 1.1));
  // Forge-hot bands divide each striking die from the crowned core.
  for (const side of [-1, 1]) {
    for (const offset of [18, 19]) {
      const x = side > 0 ? offset : -offset - 1;
      for (let z = Z0 - HZ; z < Z0 + HZ; z++) for (const dir of [-1, 1]) {
        const y = faceY(c, x, z, dir);
        if (y != null) c.set(x, y, z, offset === 18 ? P.emberDeep : P.ember, true);
      }
    }
    forgeVane(c, [0, 0, Z0 - 19], [side * 10, 0, Z0 - 20], [side * 16, 0, Z0 - 12], 3.4, true);
  }
  forgeSeal(c, 0, Z0, 10, 11, true);
  return { ...c.done(), size: K.WEAPON_SIZE * 0.85 };
}

/**
 * Heartcoal Warbow (longbow): a war bow in the dwarf fashion, thick and heavy. Each limb is a stack of black iron
 * leaves edged in gold and clamped with gold bands, capped in gold at the nock, with runes burning down it. A
 * heartcoal banded in gold burns in the grip.
 */
function blackrockBow(K) {
  const L = 54;
  const D = 20;
  const REC = 9;
  const RISER = 0.25;
  const STEPS = [0.5, 0.73];
  const limbZ = (a) => -Math.round(D * a ** 1.5) + (a > 0.8 ? Math.round(((a - 0.8) / 0.2) ** 1.3 * REC) : 0);
  const hwAt = (a) => (a < RISER ? 4.5 : lerp(4.5, 3, (a - RISER) / (1 - RISER)));
  // The leaves are stacked on the belly: the back of the limb runs smooth and the front steps down toward the nock.
  const dzAt = (a) => (a < RISER ? 8 : a < STEPS[0] ? 7 : a < STEPS[1] ? 6 : 5);
  const midZ = (a, dz) => limbZ(a) - 3 + Math.floor(dz / 2);
  /** The z of the limb's belly (front true) or back at height y. */
  const faceZ = (y, front) => {
    const a = Math.abs(y + 0.5) / L;
    return Math.round(limbZ(a)) - 3 + (front ? dzAt(a) - 1 : 0);
  };
  return bowShape(K, {
    L, grip: 6,
    limb: (a, g) => ({ z: g ? 0 : midZ(a, dzAt(a)), hw: g ? 2.6 : hwAt(a), dz: g ? 5 : dzAt(a) }),
    paint: ({ a, x, y, z, k, dz, grip: g, hw }) => {
      const ay = Math.floor(Math.abs(y + 0.5));
      const ax = Math.abs(x + 0.5);
      if (g) {
        // Blood-dark leather on the grip, a strand of gold wire round it every third turn.
        if (ay === 6) return gold(x, z, ay, 6100, 1.05);
        return mod(ay + (x >= 0 ? 0 : 1) + (k > 1 ? 1 : 0), 3) === 0 ? gold(x, z, ay, 6101, 1) : J(ay % 2 ? P.blood : P.bloodLo, x, y, z, 6102, 0.04);
      }
      if (a > 0.92) return a > 0.975 || Math.abs(a - 0.93) < 0.012 ? J(P.goldHi, x, y, z, 6103, 0.03) : gold(x, z, ay, 6104, 1);
      const arris = ax > hw - 1 && (k === 0 || k === dz - 1);
      if (a < RISER) {
        // The riser: a block of iron, gold on its corners and a gold band top and bottom.
        if (arris || Math.abs(a - RISER) < 0.02 || ay === 7) return gold(x, z, ay, 6105, 1.05);
        return blackIron(x, z, ay, 6106, k === dz - 1 ? 1.25 : 1);
      }
      if (STEPS.some((s) => Math.abs(a - s) < 0.02)) return gold(x, z, ay, 6107, 1.05);
      if (arris) return gold(x, z, ay, 6108, 1);
      // The leaves: a dark seam between each, the belly leaf the brightest.
      if (ax > hw - 1 && dz > 3 && k === dz - 3) return J(P.ironLo, x, y, z, 6109, 0.03);
      return blackIron(x, z, ay, 6110, k === dz - 1 ? 1.3 : k === 0 ? 0.9 : 1.05);
    },
    tips: (c, dir, y, z) => {
      // A gold cap on each nock, a horn of it turned forward.
      K.ball(c, 0, y + dir * 0.5, z + 0.5, 2.7, (x, yy, zz) => gold(x, yy, zz, 6111, 1.05));
      for (let k = 0; k < 6; k++) K.ball(c, 0, y + dir * (1 + k * 0.7), z + 1.5 + k * 0.9, lerp(1.7, 0.7, k / 5), (x, yy, zz) => (k > 3 ? P.goldHi : gold(x, yy, zz, 6112, 1)));
    },
    decor: (c) => {
      for (const dir of [1, -1]) {
        // Runes down the belly and the back of each limb.
        let i = 0;
        for (const yy of [17, 30, 42]) {
          for (const front of [true, false]) {
            runeOn(c, RUNES_SMALL, i + (dir > 0 ? 0 : 3), (u, v) => {
              const y = Math.floor(dir * yy + v);
              return [Math.floor(u), y, faceZ(y, front)];
            }, 1, 6120 + i);
          }
          i++;
        }
        // And one cut into each side of the thick of the limb, by the riser.
        for (const sx of [-1, 1]) {
          runeOn(c, RUNES_SMALL, 4 + (dir > 0 ? 0 : 1), (u, v) => {
            const y = Math.floor(dir * 22.5 + v);
            const hw = hwAt(Math.abs(y + 0.5) / L);
            return [sx > 0 ? Math.ceil(hw) - 1 : -Math.ceil(hw), y, faceZ(y, false) + 2 + Math.floor(u + 0.5)];
          }, 1, 6130);
        }
      }
      // The heartcoal, set through the grip so it shows from both sides and in front of the fist.
      // Curved outer limbs form two open arches ahead of the string.
      for (const side of [-1, 1]) {
        forgeVane(c, [0, side * 11, 1], [0, side * 24, 14], [0, side * 39, faceZ(side * 39, true)], 3, true);
        heartcoal(c, [0, side * 22, 5], 3.8, 6135, [[0, 1, 0]]);
      }
      heartcoal(c, [0, 0, 6.5], 5.2, 6140, [[0, 1, 0]], [1, 1, 1]);
      // Gold claws from the riser above and below hold it there.
      for (const dir of [1, -1]) for (const sx of [-1, 1]) {
        tube(c, curve((t) => [sx * (2.4 + t * 1.2), dir * (7.5 - t * 3.6), 3 + t * 6.5], 8), (t) => lerp(1.3, 0.6, t), (t, d, x, y, z) => (t > 0.7 ? J(P.goldHi, x, y, z, 6141, 0.03) : gold(x, y, z, 6142, 1)));
      }
    },
    string: { color: DELVE_THEME.string, glow: false },
  });
}

/**
 * Sceptre of the Delve (war staff): the King's sceptre drawn out to a staff. A shaft of black iron banded in gold,
 * and at its head a crown of black iron points edged in gold, closed round a heartcoal the size of a fist.
 */
function blackrockStaff(K) {
  const c = K.ctx();
  const S = SHAFT;
  ironRod(K, c, S.foot, S.collar, 2.1, 6200);
  bloodGrip(K, c, S.grip0, S.grip1, 2.4, 6201);
  for (const z of [S.grip0 - 1, S.grip1]) ringOf(K, c, z, 2.5, (x, y, zz) => gold(x, y, zz, 6202), 2);
  ringOf(K, c, S.riser, 2.5, (x, y, zz) => gold(x, y, zz, 6203, zz === S.riser ? 0.88 : 1.08), 2);
  // Gold bands up the bare iron, a rune burning between each pair.
  let n = 0;
  for (let z = S.grip1 + 9; z <= S.collar - 6; z += 11) {
    ringOf(K, c, z, 2.3, (x, y, zz) => gold(x, y, zz, 6204, zz === z + 1 ? 1.1 : 0.9), 3);
    if (z + 11 <= S.collar - 6) {
      for (const dir of [1, -1]) c.set(dir > 0 ? 2 : -3, 0, z + 6, P.ember, true);
      for (const dir of [1, -1]) c.set(0, dir > 0 ? 2 : -3, z + 7, n % 2 ? P.emberHi : P.ember, true);
    }
    n++;
  }
  // The foot: a gold shoe and an iron point.
  K.rod(c, S.foot, S.foot + 4, 2.7, (x, y, z) => gold(x, y, z, 6205, z === S.foot + 4 ? 1.1 : 0.92));
  for (let z = S.foot - 2; z < S.foot; z++) K.rod(c, z, z, lerp(1.2, 2.2, (z - S.foot + 2) / 2), (x, y, zz) => blackIron(x, y, zz, 6206, 1.3));
  // The collar opens like a cup under the crown.
  for (let z = S.collar; z <= S.head; z++) {
    const t = (z - S.collar) / (S.head - S.collar);
    K.rod(c, z, z, lerp(2.9, 7.4, t ** 1.7), (x, y, zz) => (z <= S.collar + 1 || z === S.head ? gold(x, y, zz, 6207, 1.05) : blackIron(x, y, zz, 6208, x + y >= 0 ? 1.2 : 0.95)));
  }
  // The circlet: a band of black iron, a line of gold round its foot and its lip.
  const BAND = S.head + 5;
  for (let z = S.head + 1; z <= BAND; z++) {
    K.rod(c, z, z, 7.9, (x, y, zz) => {
      if (Math.hypot(x + 0.5, y + 0.5) < 6) return blackIron(x, y, zz, 6209, 0.7);
      return z === S.head + 1 || z === BAND ? gold(x, y, zz, 6210, 1.08) : blackIron(x, y, zz, 6211, x + y >= 0 ? 1.25 : 1);
    });
  }
  const ZCOAL = S.head + 14;
  // High gold horns frame the caged coal like the King's winged helm.
  for (const side of [-1, 1]) {
    forgeVane(c, [0, 0, S.head - 4], [side * 22, 0, ZCOAL - 7], [side * 14, 0, ZCOAL + 13], 4.1, true);
    heartcoal(c, [side * 14, 0, ZCOAL], 3.5, 6217, [[0, 0, 1]]);
  }
  heartcoal(c, [0, 0, ZCOAL], 6.6, 6220, [[0, 0, 1]]);
  // Six points rise from the band, bow out round the coal and close a little over it; gold down each outer edge.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const rad = (t) => 7.2 + Math.sin(t * Math.PI * 0.95) * 2.4 - t ** 2.4 * 4.4;
    tube(c, curve((t) => [Math.cos(a) * rad(t), Math.sin(a) * rad(t), BAND + t * 22], 25), (t) => lerp(2.2, 0.65, t ** 0.9), (t, d, x, y, z) => {
      if (t > 0.86) return J(P.goldHi, x, y, z, 6221, 0.03);
      const out = Math.hypot(x + 0.5, y + 0.5) - rad(t);
      if (out > 0.35) return gold(x, y, z, 6222, 1.05);
      return blackIron(x, y, z, 6223, out > -0.6 ? 1.3 : 0.95);
    });
    // A small ember set in the band under each point.
    c.set(Math.cos(a) * 7.9, Math.sin(a) * 7.9, S.head + 3, P.ember, true);
  }
  return c.done();
}

/**
 * King's Gavel (one-handed mace): six flanges of black iron, each edged in gold, standing round a heartcoal that
 * glows through the gaps between them. A gold crown caps it and gold wire winds the short haft.
 */
function blackrockHammer(K) {
  const c = K.ctx();
  const Z0 = 27;
  const Z1 = 53;
  const ZM = 40;
  const RMAX = 17;
  ironRod(K, c, -8, Z1, 2.2, 6300);
  bloodGrip(K, c, -6, 13, 2.65, 6301);
  for (const z of [-7, 14]) ringOf(K, c, z, 2.8, (x, y, zz) => gold(x, y, zz, 6302));
  goldWire(c, 15, Z0 - 2, 2.7, 6303, 8, 1);
  kingButt(K, c, -8, 3.4, 6304);
  // Collars of iron above and below the coal, each bound in gold.
  for (const [za, zb] of [[Z0 - 1, Z0 + 5], [Z1 - 6, Z1]]) {
    K.rod(c, za, zb, 4.8, (x, y, z) => (z === za || z === zb ? gold(x, y, z, 6305, 1.08) : blackIron(x, y, z, 6306, x + y >= 0 ? 1.2 : 0.95)));
  }
  // The flanges: each a leaf of iron sweeping out from the lower collar to a point and back in under the crown.
  const prof = (t) => (t < 0.5 ? 5.5 + (RMAX - 5.5) * (Math.max(0, t) / 0.5) ** 1.25 : t < 0.62 ? RMAX : RMAX - (RMAX - 5.5) * (Math.min(0.38, t - 0.62) / 0.38) ** 0.9);
  for (let z = Z0; z <= Z1; z++) {
    const t = (z - Z0) / (Z1 - Z0);
    const R = prof(t);
    // How far the leaf's edge is from this height, measured along the edge's slope rather than straight out.
    const slope = Math.min(1, 1 / Math.hypot(1, (prof(t + 0.02) - prof(t - 0.02)) / (0.04 * (Z1 - Z0))));
    for (let y = -RMAX - 1; y <= RMAX; y++)
      for (let x = -RMAX - 1; x <= RMAX; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const along = px * Math.cos(a) + py * Math.sin(a);
          const off = Math.abs(-px * Math.sin(a) + py * Math.cos(a));
          const d = (R - along) * slope;
          // Three voxels thick at the root, bevelled to one along the edge.
          if (along < 2 || along > R || off > Math.min(1.55, 0.5 + d * 0.7)) continue;
          // A line of gold along the whole outer edge, brightest at the point; a gold rivet through the thick of each leaf.
          let col;
          if (d < 1.2) col = Math.abs(t - 0.56) < 0.1 ? J(P.goldHi, x, y, z, 6310, 0.03) : gold(x, y, z, 6311, 1.05);
          else if (Math.abs(along - 10) < 1 && Math.abs(z - ZM - 2) < 1) col = P.goldHi;
          else col = blackIron(x, y, z, 6313, off > 0.8 ? 1.35 : 1.05);
          c.set(x, y, z, col);
          break;
        }
      }
  }
  heartcoal(c, [0, 0, ZM], 7.6, 6320, [[0, 0, 1]]);
  // An inset heartcoal on each broad flange faces out between the ribs.
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    heartcoal(c, [10 * Math.cos(a), 10 * Math.sin(a), ZM + 2], 3.1, 6326 + i, [[0, 0, 1]], [1, 1, 1.55]);
  }
  // The crown on top: a gold circlet and six points, one over each gap.
  K.rod(c, Z1 + 1, Z1 + 3, 5.2, (x, y, z) => (Math.hypot(x + 0.5, y + 0.5) < 3.4 ? blackIron(x, y, z, 6321, 1) : z === Z1 + 2 ? J(P.goldLo, x, y, z, 6322, 0.04) : gold(x, y, z, 6323, 1.08)));
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    tube(c, curve((t) => [Math.cos(a) * (4.4 + t * 1.6), Math.sin(a) * (4.4 + t * 1.6), Z1 + 3 + t * 6], 7), (t) => lerp(1.5, 0.55, t), (t, d, x, y, z) => (t > 0.62 ? J(P.goldHi, x, y, z, 6324, 0.03) : gold(x, y, z, 6325, 1)));
    c.set(Math.cos(a) * 5.4, Math.sin(a) * 5.4, Z1 + 2, P.ember, true);
  }
  K.ball(c, 0, 0, Z1 + 4, 3, (x, y, z, d) => (d < 0.5 ? P.emberHi : P.ember), true, 0.8);
  return c.done();
}

export function delveWeapons(K) {
  return {
    gorrimaxe: () => gorrimAxe(K),
    gorrimhammer: () => gorrimHammer(K),
    gorrimcrossbow: () => gorrimCrossbow(K),
    gorrimwand: () => gorrimWand(K),
    gorrimdagger: () => gorrimDagger(K),
    blackrockaxe: () => blackrockAxe(K),
    blackrockmaul: () => blackrockMaul(K),
    blackrockbow: () => blackrockBow(K),
    blackrockstaff: () => blackrockStaff(K),
    blackrockhammer: () => blackrockHammer(K),
  };
}
