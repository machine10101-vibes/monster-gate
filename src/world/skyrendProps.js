import { BufferAttribute } from 'three';
import { pieces, trio } from './dwarfKit.js';
import { brazier, lantern, shield } from './furnish.js';
import { BONES, longBone, ribCage } from './boneKit.js';
import { SKIN, TAU, UP, along, blobby, clamp, go, hash3, len3, lerp3, limb, mix, noise3, pick, polar, ribbon, shade, shell, sub, unit, vnoise } from './formKit.js';
import { bedLevels, carve } from './carveKit.js';
import { bedAt, inTurn } from './skyrendLand.js';
import { SKY } from '../data/skyrend.js';

/**
 * What stands in the Thunderhold Aerie and round its gate on Highreach Downs: chalk the wind has carved (arches, spires,
 * stacks), copper rods that draw the storm, nests of drift and torn-up trees, feathers, bones and scorched ground.
 * Metres, y up; `seed` settles every choice.
 */

/** Chalk and flint, turf on the cliff tops, sticks and bones in the nests, scorch where the lightning fell. */
export const ROCK = {
  chalkLo: 0xb8b2a2, chalk: 0xd8d4c6, chalkMid: 0xe4e0d4, chalkHi: 0xf4f2ea, flint: 0x4c5260, flintHi: 0x6e7688,
  turf: 0x6a8a4a, turfLo: 0x4c6a38, turfHi: 0x8aa860, scorch: 0x3a3a46, soot: 0x24222a,
  stick: 0x6a5236, stickLo: 0x4a3a28, stickHi: 0x8a6e4a, drift: 0x9a9488,
  cloth: 0x3c5170, clothLo: 0x26344a, trim: 0xc89a2c, red: 0x8a2a2a, down: 0xc9cfdc, egg: 0xbcd3e2, eggLo: 0x7f9db8, eggHi: 0xe6f1f7,
};
const THRIFT = [0xe7a0bc, 0xd98aa8, 0xf0b8ce];
const WOODS = [ROCK.stick, ROCK.stickHi, 0xa08a66, ROCK.drift, ROCK.stickLo];

/* ------------------------------------------------ chalk ------------------------------------------------ */

/**
 * Chalk carved from a field and cut into relief by the aerie's own beds, `up` metres up their pile: hard bands stand out as
 * broken ledges, blocks have dropped out between the joints, turf lies on its crown. In the den it wears the cliffs' own skin
 * (a part of the kind 'chalk', with what that skin reads: see skyrendLand.js); anywhere else it is stone like any other.
 * `crown(p)` is how far p lies under the turf's hem, `soot(p)` how burnt it is and `white(p)` how streaked, 0 to 1.
 */
function chalk(seed, field, box, { up = 0, step = 0.42, relief = 1, crown = () => 9, soot = () => 0, white = () => 0, smooth = 0.45 } = {}) {
  const [K] = trio(seed + 60);
  const ends = [];
  for (let y = box[1]; y < box[4];) {
    y += Math.max(0.03, bedAt(y + up + 1e-3).y1 - inTurn(y + up + 1e-3));
    ends.push(y);
  }
  const [cs, sn] = [Math.cos(seed * 1.7 + 0.3), Math.sin(seed * 1.7 + 0.3)];
  const bed = [];
  const side = [];
  const cut = (x, y, z) => {
    const b = bedAt(y + up);
    const [u, v] = [(x * cs + z * sn) * 1.05 + b.y0 * 0.31, (z * cs - x * sn) * 1.05 + b.y0 * 0.17];
    const block = hash3(Math.floor(u), Math.floor(v), Math.round(b.y0 * 16), 951) - 0.5;
    const gone = vnoise(u * 0.8 + b.y0, v * 0.8, 952);
    return ((b.proud - 0.06) * (gone > 0.3 ? 1.25 : 0.1) + block * 0.2 + (vnoise(x * 0.8 + 30, z * 0.8 + y * 0.6 + 30, 953) - 0.5) * 0.35) * relief;
  };
  carve(K, (x, y, z) => field(x, y, z) - cut(x, y, z), box, {
    step, levels: bedLevels(ends, { thick: 0.8 }), smooth, seed,
    color: (p, n) => {
      const b = bedAt(p[1] + up - Math.sign(n[1]) * 0.08);
      const s = soot(p);
      let c = b.hard ? ROCK.chalkHi : mix(ROCK.chalkLo, ROCK.chalkHi, 0.25 + b.tone * 0.6);
      c = shade(c, 0.93 + hash3(Math.floor(p[0] * 2), Math.floor(p[1] * 2), Math.floor(p[2] * 2), 954) * 0.12);
      if (n[1] < -0.5) c = shade(c, 0.74);
      if (n[1] > 0.45 && (crown(p) < 0.7 || vnoise(p[0] * 0.8 + 3, p[2] * 0.8 + p[1], 955) > 0.55)) c = pick([ROCK.turf, ROCK.turfHi, ROCK.turfLo], Math.floor(p[0] * 3), Math.floor(p[2] * 3), seed);
      return s > 0.1 ? mix(c, ROCK.soot, clamp(s * 1.1, 0, 0.94)) : c;
    },
    corner: (p, n) => {
      bed.push(p[1] + up);
      side.push(n[1] > 0.45 && crown(p) < 0.7 ? 0 : Math.max(0.05, crown(p)), white(p), soot(p));
    },
  });
  // The face of it seen from `d` past the point p: where it stands there, looking back along `d`.
  const face = (p, d, far = 4) => {
    for (let h = far; h > -far; h -= 0.05) {
      const q = go(p, d, h);
      if (field(...q) - cut(...q) < 0) return q;
    }
    return p;
  };
  const { geo } = K.part();
  geo.setAttribute('aBed', new BufferAttribute(new Float32Array(bed), 1));
  geo.setAttribute('aSide', new BufferAttribute(new Float32Array(side), 3));
  return [{ geo, kind: 'chalk' }, face];
}

/** How far (x, y, z) stands from a rib of rock along `line`, half as thick as `size(t)` [in its own plane, across it]; and where along. */
function ribField(line, size) {
  const m = line.length - 1;
  return (x, y, z) => {
    let best = 1e9;
    let t = 0;
    for (let k = 0; k < m; k++) {
      const [a, b] = [line[k], line[k + 1]];
      const e = sub(b, a);
      const q = clamp(((x - a[0]) * e[0] + (y - a[1]) * e[1]) / (e[0] ** 2 + e[1] ** 2), 0, 1);
      const d = Math.hypot(x - a[0] - e[0] * q, y - a[1] - e[1] * q);
      if (d < best) {
        best = d;
        t = (k + q) / m;
      }
    }
    const [u, v] = size(t);
    const w = z - (line[0][2] ?? 0);
    return ((best / u) ** 3 + (Math.abs(w) / v) ** 3) ** (1 / 3) * Math.min(u, v) - Math.min(u, v);
  };
}

/** Tufts of wind-bent grass, a head of thrift on some: `spots` are [x, y, z] on the turf. */
function tufts(K, spots, seed, size = 1) {
  spots.forEach((p, k) => {
    const n = 5 + (k % 3);
    for (let i = 0; i < n; i++) {
      const a = 0.4 + (hash3(i, k, seed, 702) - 0.5) * 3.4;
      const h = (0.24 + hash3(i, k, seed, 703) * 0.26) * size;
      K.leaf({ at: go(p, polar(i * 2.4, 0.05 * size), 1), yaw: a, up: 1.1, down: 0.55, len: h * 1.3, w: [0.05 * size, 0.034 * size], point: true, color: pick([ROCK.turfHi, ROCK.turf, 0xa8b878], i, k, seed), under: false });
    }
    if (hash3(k, seed, 4, 704) > 0.55) {
      const a = hash3(k, seed, 5, 704) * TAU;
      const h = 0.26 * size;
      const top = go(p, [Math.cos(a) * 0.07 * size, h, Math.sin(a) * 0.07 * size], 1);
      K.line([p, top], 0.008 * size, 0x7a8a5a, { sides: 3, stuff: SKIN.LEAF, ends: false });
      K.orb(top, [0.05 * size, 0.036 * size, 0.05 * size], pick(THRIFT, k, 1, seed), { rows: 3, sides: 6, stuff: SKIN.LEAF });
    }
  });
}

/** The mark lightning leaves down a rock, along `pts` that face `ns`: a jagged black burn, a bead of fused glass still alight along its head. */
function burn(K, G, pts, ns, w, seed) {
  const wide = (t, k) => w * (1 - t * 0.7) * (0.45 + vnoise(k * 0.7, seed, 705) * 1.1) * (t > 0.99 ? 0 : 1);
  ribbon(K, pts, ns, wide, (t) => mix(ROCK.soot, ROCK.scorch, t), { lift: 0.07, stuff: SKIN.DARK });
  const m = Math.ceil(pts.length * 0.5);
  ribbon(G, pts.slice(0, m), ns.slice(0, m), (t, k) => (t > 0.99 ? 0 : wide(t * 0.4, k) * 0.15 * (0.6 + hash3(k, seed, 2, 705))), (t) => (t < 0.35 ? SKY.boltHi : SKY.bolt), { lift: 0.085 });
}

/** A copper lightning rod standing at `at`: its stem verdigrised at the foot, wound with coils, a crown of prongs, the tips alight. */
function copperRod(K, G, at, len, { r = 0.07, seed = 1, coils = Math.max(2, Math.round(len / 1.1)) } = {}) {
  K.of(SKIN.BRASS).next();
  const p = (y) => [at[0], at[1] + y, at[2]];
  K.rod(p(0), p(len * 0.3), [r * 1.15, r], mix(SKY.copper, SKY.verdigris, 0.75), { sides: 7, ends: '' });
  K.rod(p(len * 0.3), p(len), [r, r * 0.7], SKY.copper, { sides: 7, ends: '' });
  for (let k = 0; k < coils; k++) {
    const y = len * (0.14 + (k / coils) * 0.8);
    K.turn(p(y), 'y', [[r * 1.0, 0], [r * 1.9, 0.02], [r * 1.9, 0.07], [r * 0.9, 0.1]], { sides: 7, color: k % 2 ? SKY.copperHi : SKY.copperLo, stuff: SKIN.BRASS });
  }
  K.orb(p(len + r), r * 1.7, SKY.copperHi, { rows: 4, sides: 7, stuff: SKIN.BRASS });
  const crown = r * 5.5;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU + seed;
    const d = polar(a, 1);
    const pts = [p(len), go(p(len + crown * 0.35), d, crown * 0.8), go(p(len + crown * 1.15), d, crown * 0.95)];
    K.line(pts, (t) => r * (0.5 - t * 0.3), SKY.copper, { sides: 4, stuff: SKIN.BRASS });
    G.orb(pts[2], r * 0.55, SKY.bolt, { rows: 3, sides: 5 });
  }
  K.rod(p(len + r * 2), p(len + crown * 1.35), [r * 0.55, r * 0.25], SKY.copperHi, { sides: 5, stuff: SKIN.BRASS, ends: '' });
  G.orb(p(len + crown * 1.45), [r * 0.7, r * 1.1, r * 0.7], SKY.boltHi, { rows: 4, sides: 6 });
  // A spark that jumps between two of the prongs.
  const s = polar(seed, crown * 0.95, len + crown * 1.15);
  const q = polar(seed + TAU / 4, crown * 0.95, len + crown * 1.15);
  G.line([0, 0.3, 0.55, 0.8, 1].map((t, k) => go(go(at, lerp3(s, q, t), 1), [(hash3(k, seed, 1, 706) - 0.5) * r * 2, (hash3(k, seed, 2, 706) - 0.3) * r * 3, 0], k % 4 ? 1 : 0)), r * 0.13, SKY.boltHi, { sides: 3 });
}

/** A torn banner of slate cloth in a gold border, hung along x from `at` and falling `h`: frayed below, holed, flapping. */
function tornBanner(K, at, w, h, seed, { nu = 7, nv = 9 } = {}) {
  const hem = (u) => 0.62 + 0.38 * hash3(Math.round(u * nu), seed, 1, 707) - (u < 0.01 || u > 0.99 ? 0.08 : 0);
  const spot = (u, v) => {
    const d = v * hem(u) * h;
    const f = Math.sin(d * 2.2 + u * 1.6 + seed) * 0.1 * v + Math.sin(u * 7 + seed) * 0.05 * v;
    return [at[0] + u * w - f * 0.4, at[1] - d, at[2] + f];
  };
  K.cloth(nu, nv, (i, j) => spot(i / nu, j / nv), (i, j) => {
    if (j > 2 && j < nv - 1 && i > 0 && i < nu - 1 && hash3(i, j, seed, 708) > 0.93) return null;
    if (i === 0 || i === nu - 1 || j === 0) return ROCK.trim;
    return shade(j % 4 === 2 ? ROCK.clothLo : ROCK.cloth, 0.92 + hash3(i, j, seed, 709) * 0.16);
  });
  // Threads that hang from the torn hem, and the ties at its head.
  for (let k = 0; k < 5; k++) {
    const u = (k + 0.5) / 5;
    const p = spot(u, 1);
    K.line([p, go(p, [0.03, -0.12 - hash3(k, seed, 2, 707) * 0.16, 0.03], 1)], 0.007, ROCK.trim, { sides: 3, ends: false, stuff: SKIN.ROPE });
  }
  for (const u of [0.04, 0.5, 0.96]) K.turn(go(spot(u, 0), [-0.02, 0.05, 0], 1), 'x', [[0.075, 0], [0.09, 0.02], [0.075, 0.045]], { sides: 7, color: 0xa08a66, stuff: SKIN.ROPE });
}

/**
 * A wind-carved chalk arch over the gallery: two weathered legs rise from either side and meet in a heavy span, banded
 * with flint and holed by the wind, turf on its back, a copper rod on top and a torn banner hanging under it.
 */
export function buildChalkArch(seed) {
  const [K, G] = trio(seed);
  const line = along((t) => {
    const a = Math.PI * (1 - t);
    const wob = (vnoise(t * 6 + seed * 3, 1, 710) - 0.5) * 0.5;
    return [Math.cos(a) * (5.05 + wob * 0.6), Math.sin(a) * 7.6 + wob * Math.sin(a) - 0.3, 0];
  }, 26);
  const top = (x) => 8.75 * Math.sqrt(Math.max(0, 1 - (x / 6.3) ** 2)) - 0.35;
  const rib = ribField(line, (t) => {
    // Pinched at the waist of each leg, flared at the foot, thinner in the span, heavier over one haunch.
    const l = Math.abs(t - 0.5) * 2;
    const w = 1 - 0.2 * Math.exp(-(((l - 0.72) / 0.1) ** 2)) + 0.32 * clamp((l - 0.86) / 0.14, 0, 1);
    return [1.02 * w + 0.22 * Math.exp(-(((t - 0.3 - (seed % 2) * 0.4) / 0.12) ** 2)), 1.02 * w];
  });
  // Holes the wind has worn through the haunches.
  const holes = [0, 1, 2].map((k) => {
    const c = line[[6, 10, 20][k]];
    return [c[0] + (hash3(k, seed, 1, 715) - 0.5) * 0.5, c[1], 0.26 + hash3(k, seed, 2, 715) * 0.14];
  });
  const field = (x, y, z) => {
    let d = rib(x, y, z);
    for (const [hx, hy, r] of holes) d = Math.max(d, r + Math.abs(z) * 0.22 - Math.hypot((x - hx) * 0.8, y - hy));
    return d;
  };
  const [rock, face] = chalk(seed, field, [-6.9, 0, -1.9, 6.9, 9.4, 1.9], { up: 3 + seed * 5, step: 0.4, relief: 0.9, crown: ([x, y]) => (Math.abs(x) < 5 ? Math.max(0, top(x) - y) : 9) });
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) {
    const a = k * 0.95 + seed;
    const w = 0.2 + hash3(k, seed, s + 2, 718) * 0.28;
    K.chunk([s * 5.05 + Math.sin(a) * 1.5, w * 0.4 + 0.24, Math.cos(a) * 1.6], [w, w * 0.7, w * 0.8], pick([ROCK.chalk, ROCK.chalkMid, ROCK.chalkLo], k, 1, seed), { n: 8, seed: seed * 5 + k + s, turn: a, stuff: SKIN.STONE });
  }
  // Two strikes, one down each face.
  [[8, -1, 1], [18, 1, -1]].forEach(([i, dir, z], b) => {
    const pts = Array.from({ length: 49 }, (_, k) => {
      const t = clamp(i + dir * k * 0.14, 0, 26);
      const [a, c] = [line[Math.floor(t)], line[Math.min(26, Math.floor(t) + 1)]];
      const p = lerp3(a, c, t % 1);
      return face([p[0] + (vnoise(k * 0.17, seed + b, 719) - 0.5) * 1.5, p[1], 0], [0, 0, z], 2.4);
    });
    burn(K, G, pts, pts.map(() => [0, 0.1, z]), 0.16, seed + b * 3);
  });
  tufts(K, Array.from({ length: 15 }, (_, k) => go(face([-3.6 + k * 0.52, 7, (hash3(k, seed, 1, 720) - 0.5) * 1.4], UP, 3), UP, -0.05)), seed, 1.5);
  copperRod(K, G, go(face([seed * 0.4 - 0.6, 7, 0], UP, 3), UP, -0.15), 1.9, { seed });
  // Under the span: two iron staples, a spar and the banner on it.
  const y = Math.min(...[-1.95, -1.2, -0.4].map((x) => face([x, 7, 0], [0, -1, 0], 3)[1])) - 0.22;
  K.of(SKIN.WOOD).next();
  K.rod([-2.1, y, 0], [-0.2, y, 0], 0.045, ROCK.stickHi, { sides: 6 });
  for (const x of [-1.95, -0.4]) K.line([[x, y + 0.7, 0], [x, y, 0]], 0.022, 0xa08a66, { sides: 4 });
  tornBanner(K, [-1.95, y - 0.05, 0], 1.5, 2.9, seed);
  return [...pieces(K, G), rock];
}

/**
 * A chalk spire in the arena: a weathered column banded with flint, tufted with turf on its ledges, scored by lightning
 * and burnt black at the head, a copper strap wound down it from the rod whose tip crackles. `rU` is its radius.
 */
export function buildSpire(seed, rU) {
  const [K, G] = trio(seed + 20);
  const HH = 18.4 + seed * 1.2;
  const R0 = rU + 0.2;
  const [a1, a2] = [seed * 2.1 + 0.6, seed * 1.3 + 2];
  const rad = (q, y) => R0 * (1 - (y / HH) * 0.45) * (1 + 0.07 * Math.cos(q * 3 + a1 + y * 0.12) + 0.05 * Math.cos(q * 5 + a2)) + Math.sin(y * 1.05 + seed) * 0.16 + 0.4 * clamp(1 - y / 1.1, 0, 1) - 0.12;
  // Its head has broken off aslant.
  const brow = (x, z) => HH - 0.15 - Math.max(0, x * Math.cos(a1) + z * Math.sin(a1)) * 0.55;
  const field = (x, y, z) => Math.max(Math.hypot(x, z) - rad(Math.atan2(z, x), y), (y - brow(x, z)) * 0.8);
  const burnt = ([x, y, z]) => clamp((y - (HH - 2.9)) / 1.9 + (vnoise(x * 1.7 + 9, z * 1.7 + y, 723) - 0.5) * 0.9, 0, 1);
  const b = R0 + 1.1;
  const [rock, face] = chalk(seed + 20, field, [-b, 0, -b, b, HH + 0.4, b], { up: 11 + seed * 7, step: 0.36, relief: 0.95, soot: burnt });
  const out = (q, y) => face([0, y, 0], [Math.cos(q), 0, Math.sin(q)], b);
  // The strap that earths the rod: copper, winding down over the ledges, pinned with bosses that hold a spark.
  const strap = Array.from({ length: 73 }, (_, k) => {
    const y = HH - 0.9 - (k / 72) * (HH - 1.6);
    const q = y * 0.8 + seed * 2;
    const r = Math.max(...[-0.2, 0, 0.2].map((dy) => {
      const p = out(q, y + dy);
      return Math.hypot(p[0], p[2]);
    })) + 0.05;
    return polar(q, r, y);
  });
  K.of(SKIN.BRASS).next();
  K.line(strap, 0.06, (t, k) => ((k ?? 0) % 9 < 2 ? mix(SKY.copper, SKY.verdigris, 0.7) : SKY.copper), { sides: 4, stuff: SKIN.BRASS });
  for (let k = 5; k < 72; k += 10) {
    K.orb(strap[k], 0.12, SKY.copperHi, { rows: 4, sides: 6, stuff: SKIN.BRASS });
    G.orb(go(strap[k], unit([strap[k][0], 0, strap[k][2]]), 0.09), 0.055, SKY.boltHi, { rows: 3, sides: 5 });
  }
  // Where the bolts have run down it.
  for (const [q0, y0, len, w, k0] of [[1.4, HH - 0.8, 80, 0.26, 1], [1.7, HH - 4.6, 40, 0.15, 2]]) {
    const pts = Array.from({ length: len }, (_, k) => out(q0 + (k0 - 1) * k * 0.022 + (vnoise(k * 0.2, seed + k0, 726) - 0.5) * 1.1, y0 - k * 0.115));
    burn(K, G, pts, pts.map((p) => unit([p[0], 0, p[2]])), w, seed + 10 + k0);
  }
  // Grass on the ledges, scree round the foot.
  const spots = [];
  for (let y = 1; y < HH - 3.4; y += 0.0625) {
    const at = bedAt(y + 11 + seed * 7);
    if (!at.hard || bedAt(y + 0.0625 + 11 + seed * 7) === at) continue;
    for (let k = 0; k < 4; k++) {
      const p = out(hash3(Math.round(y * 16), k, seed, 727) * TAU, y);
      spots.push([p[0] * 0.95, y + 0.05, p[2] * 0.95]);
    }
  }
  tufts(K, spots, seed, 1.5);
  for (let k = 0; k < 11; k++) {
    const q = (k / 11) * TAU + hash3(k, seed, 1, 728);
    const w = 0.24 + hash3(k, seed, 2, 728) * 0.34;
    K.chunk(polar(q, rad(q, 0.3) + 0.3 + w * 0.3, 0.3 + w * 0.3), [w, w * 0.7, w * 0.85], pick([ROCK.chalk, ROCK.chalkMid, ROCK.chalkHi, ROCK.chalkLo], k, 1, seed), { n: 8, seed: seed * 3 + k, turn: q, stuff: SKIN.STONE });
  }
  copperRod(K, G, [0, HH - 0.4, 0], 2.6, { r: 0.1, seed });
  return { parts: [...pieces(K, G), rock], tip: HH + 3 };
}

/**
 * A chalk stack left standing off the fallen edge: a weathered tower rising out of the cloud, cut in at its waist by the
 * wind, stepped where the hard bands hold, leaning a little, with a cap of turf, a roost and its white streaks. `tall` and
 * `R` count strides of 0.4 m.
 */
export function buildStack(seed, tall, R) {
  const [K] = trio(seed + 40);
  const h = tall * 0.4;
  const r0 = R * 0.4;
  const lean = polar(seed * 2.1, 1.6);
  const [a1, a2] = [seed * 2.4, seed * 1.1 + 1];
  const mid = (y) => (Math.max(0, y) / h) ** 2;
  // Its brow has broken away to one side.
  const brow = (x, z) => h - Math.max(0, (x * Math.cos(seed) + z * Math.sin(seed)) / r0) * 1.9 - 0.2 + (vnoise(x * 0.5 + 20, z * 0.5 + 20, 733) - 0.5) * 1.2;
  const field = (x, y, z) => {
    const m = mid(y);
    const [dx, dz] = [x - lean[0] * m, z - lean[2] * m];
    const q = Math.atan2(dz, dx);
    const t = y / h;
    const waist = Math.exp(-(((t - 0.66) / 0.1) ** 2));
    const head = Math.exp(-(((t - 0.88) / 0.09) ** 2));
    const r = r0 * (0.72 + 0.34 * (1 - t)) * (1 - 0.36 * waist) * (1 + 0.22 * head) * (1 + 0.12 * Math.cos(q * 2 + a1) + 0.09 * Math.cos(q * 3 + a2) + 0.05 * Math.cos(q * 7 + a1 + t * 3));
    return Math.max(Math.hypot(dx, dz) - r, (y - brow(dx, dz)) * 0.9);
  };
  const b = r0 + 2.6;
  // White under the roosts on its brow.
  const roosts = [0, 1, 2].map((k) => [seed * 1.7 + k * 2.2, h - 1.2 - k * 0.8]);
  const white = ([x, y, z]) => {
    const m = mid(y);
    const q = Math.atan2(z - lean[2] * m, x - lean[0] * m);
    return Math.max(...roosts.map(([a, top]) => clamp(1.2 - Math.abs(Math.atan2(Math.sin(q - a), Math.cos(q - a))) * 2.6, 0, 1) * clamp(1 - (top - y) / 6, 0, 1) * (y < top + 0.3 ? 1 : 0)));
  };
  const crown = ([x, y, z]) => Math.max(0, brow(x - lean[0], z - lean[2]) - y);
  const [rock, face] = chalk(seed + 40, field, [-b, 0, -b, b, h + 1, b], { up: seed * 9, step: 0.56, relief: 1.35, crown, white });
  tufts(K, Array.from({ length: 8 }, (_, k) => go(face(go(polar(k * 2.4, r0 * 0.25 * Math.sqrt(k), h - 2), [lean[0], 0, lean[2]], 1), UP, 4), UP, -0.06)), seed, 2.6);
  return [...pieces(K), rock];
}

/** A natural arch of chalk off the fallen edge: two legs out of the cloud and a span the wind has worn thin, turf on its back. */
export function buildSeaArch(seed) {
  const [K] = trio(seed + 50);
  const SPRING = 10.2;
  const line = [[-7, 0, 0], [-6.9, 5, 0], ...along((t) => [-Math.cos(t * Math.PI) * 6.7, SPRING + Math.sin(t * Math.PI) * 7.5, 0], 16), [6.9, 5, 0], [7, 0, 0]];
  const rib = ribField(line, (t) => {
    const thin = 1 - 0.34 * Math.exp(-(((t - 0.58) / 0.13) ** 2));
    const big = t < 0.5 ? 1.12 : 0.92;
    return [1.85 * thin * big, 1.95 * thin * big];
  });
  const field = (x, y, z) => rib(x, y, z) + (vnoise(x * 0.42 + 30, z * 0.42 + y * 0.42 + 30, 740 + seed) - 0.5) * 1.1;
  const top = (x) => SPRING + 9.6 * Math.sqrt(Math.max(0, 1 - (x / 8.8) ** 2));
  const crown = ([x, y]) => (Math.abs(x) < 6.4 ? Math.max(0, top(x) - y - 0.5) : 9);
  const white = ([x, y, z]) => (z > 0 ? 1 : 0.7) * clamp(1 - Math.abs(x - 2.4) * 1.1, 0, 1) * clamp(1 - (16.4 - y) / 5, 0, 1);
  const [rock, face] = chalk(seed + 50, field, [-10, 0, -3.2, 10, 21, 3.2], { up: seed * 13, step: 0.56, relief: 1.3, crown, white });
  tufts(K, Array.from({ length: 12 }, (_, k) => go(face([-5 + k * 0.9, 15, (k % 3) - 1], UP, 6), UP, -0.06)), seed, 2.6);
  return [...pieces(K), rock];
}

/** Blocks fallen from the cliff: a split slab of chalk on its side with a seam of flint, and the shards beside it. */
export function buildFallenBlock() {
  const [K] = trio(60);
  K.of(SKIN.STONE);
  const slab = (at, turn, w, h, d, seed) => K.in(at, turn, () => {
    // Bedded: three layers, the joints between them eaten back, corners knocked off.
    const beds = [[0, 0.36, ROCK.chalkMid], [0.38, 0.62, ROCK.chalk], [0.65, 1, ROCK.chalkHi]];
    for (const [a, b, c] of beds) {
      const out = Array.from({ length: 7 }, (_, k) => {
        const q = ((k + 0.5) / 7) * TAU;
        const sq = 1 / Math.max(Math.abs(Math.cos(q)), Math.abs(Math.sin(q)));
        const r = sq * (0.42 + hash3(k, seed, Math.round(a * 9), 743) * 0.08) * (1 - a * 0.12);
        return [Math.cos(q) * r * w, Math.sin(q) * r * d];
      });
      K.next();
      K.face(out.map(([x, z]) => [x, b * h, z]), UP, c);
      out.forEach(([x, z], k) => {
        const [x1, z1] = out[(k + 1) % 7];
        K.face([[x, a * h, z], [x1, a * h, z1], [x1, b * h, z1], [x, b * h, z]], [x + x1, 0, z + z1], shade(c, 0.94));
      });
    }
    for (let k = 0; k < 6; k++) {
      const q = hash3(k, seed, 1, 744) * TAU;
      const sq = 0.45 / Math.max(Math.abs(Math.cos(q)), Math.abs(Math.sin(q)));
      K.chunk([Math.cos(q) * sq * w, h * 0.37, Math.sin(q) * sq * d], [0.07, 0.04, 0.07], k % 2 ? ROCK.flint : ROCK.flintHi, { n: 5, seed: seed * 7 + k, under: 1 });
    }
  });
  slab([-0.42, -0.06, 0.02], { yaw: 0.3, roll: -0.24 }, 1.2, 0.82, 1.05, 1);
  slab([0.72, -0.04, 0.3], { yaw: -0.5, pitch: 0.3 }, 0.72, 0.52, 0.66, 2);
  for (const [x, z, s, k] of [[0.32, -0.62, 0.2, 3], [0.68, -0.42, 0.12, 4], [-0.9, 0.68, 0.14, 5], [0.1, 0.72, 0.1, 6]]) K.chunk([x, s * 0.3, z], [s * 1.3, s * 0.7, s], pick([ROCK.chalkMid, ROCK.chalkHi, ROCK.chalk], k), { n: 7, seed: k, turn: k });
  return pieces(K);
}

/** A tuft of cliff-top grass bent by the wind, with a few heads of thrift. */
export function buildThrift() {
  const [K] = trio(61);
  const R = (a, b) => hash3(a, b, 5, 745);
  for (let k = 0; k < 15; k++) {
    const p = polar(k * 2.4, 0.06 + R(k, 1) * 0.36);
    K.leaf({ at: p, yaw: 0.5 + (R(k, 2) - 0.5) * 1.8, up: 1.15, down: 0.5, len: 0.34 + R(k, 3) * 0.26, w: [0.06, 0.04], point: true, color: pick([ROCK.turfHi, ROCK.turf, ROCK.turfLo, 0xa8b878], k, 2), under: false });
  }
  for (let k = 0; k < 4; k++) {
    const p = polar(k * 1.7 + 0.4, 0.12 + R(k, 4) * 0.22);
    const top = go(p, [0.05 + R(k, 5) * 0.06, 0.26 + R(k, 6) * 0.2, 0.03], 1);
    K.line([p, lerp3(p, top, 0.6), top], 0.009, 0x7a8a5a, { sides: 3, stuff: SKIN.LEAF, ends: false });
    K.orb(top, [0.062, 0.045, 0.062], pick(THRIFT, k, 7), { rows: 4, sides: 7, stuff: SKIN.LEAF });
  }
  return pieces(K);
}

/* ------------------------------------------------ feathers, eggs, sticks ------------------------------------------------ */

/**
 * A flight feather lying along z: a horny quill, a pale shaft and a vane either side of it, slate barred white and dark at
 * the tip, parted here and there where its barbs have come unhooked. `len` long, `w` across; `curl` lifts its tip.
 */
function plume(K, len, w, { bars = 3, curl = 0.06, seed = 1, n = 9, under = false } = {}) {
  const y = (t) => curl * (t * t + (1 - t) * 0.1) * len;
  const bend = (t) => Math.sin(t * 2.2) * len * 0.045;
  const z = (t) => (t - 0.5) * len;
  K.line([0, 0.2, 0.55, 1].map((t) => [bend(t), y(t) + w * 0.03, z(t)]), (t) => w * (0.05 - t * 0.036), (t) => (t < 0.2 ? SKY.goldLo : SKY.whiteHi), { sides: 4, stuff: SKIN.BONE });
  const q0 = 0.2;
  for (const s of [-1, 1]) {
    // The leading vane is the narrower.
    const wide = (t) => (s > 0 ? 0.5 : 0.36) * w * Math.min(1, Math.sin(Math.min(1, (t - q0) / (1 - q0) * 1.04 + 0.1) * Math.PI) ** 0.5 + 0.02);
    for (let k = 0; k < n; k++) {
      const a = q0 + (k / n) * (1 - q0);
      const gap = hash3(k, seed, s + 2, 746) > 0.78 ? 0.5 : 0.96;
      const b = a + ((1 - q0) / n) * gap;
      const band = Math.floor((a - q0) / (1 - q0) * bars * 2) % 2;
      const c = a > 0.86 ? SKY.slateLo : band ? SKY.white : s > 0 ? SKY.slateMid : SKY.slate;
      const droop = w * 0.05;
      const sweep = len * 0.05;
      const pts = [[bend(a), y(a) + w * 0.02, z(a)], [bend(b), y(b) + w * 0.02, z(b)], [bend(b) + s * wide(b), y(b) - droop, z(b) + sweep], [bend(a) + s * wide(a), y(a) - droop, z(a) + sweep]];
      const tones = [0.9, 0.96, 1.06, 1];
      K.face(pts, UP, c, { stuff: SKIN.CLOTH, tones });
      if (under) K.face(pts, [0, -1, 0], shade(c, 0.8), { stuff: SKIN.CLOTH, tones });
    }
  }
}

/** A great slate-and-white flight feather shed on the grass. */
export function buildFeather() {
  const [K] = trio(62);
  K.in([0, 0.02, 0], 0, () => plume(K, 2.24, 0.56, { bars: 4, n: 11, seed: 2 }));
  return pieces(K);
}
/** A small loose feather for the wind to carry: a pale shaft, a slate vane with one white bar. */
export function buildWindFeather() {
  const [K] = trio(63);
  plume(K, 2.2, 0.62, { bars: 2, n: 6, curl: 0.12, seed: 5, under: true });
  return pieces(K);
}

/** A storm-blue egg on its base at `at`, `r` across and `h` tall, speckled darker; `whole` false leaves a hatched cup with a jagged rim. */
function egg(K, at, r, h, whole, seed) {
  const nu = 11;
  const nv = whole ? 7 : 4;
  const prof = (t) => r * Math.sin(Math.PI * t ** 0.82) ** 0.9;
  const tilt = whole ? 0.22 : 0.4;
  K.in(at, { yaw: seed * 2.1, pitch: tilt }, () => {
    const spot = (i, j, inn = 1) => {
      const t = whole ? j / nv : Math.min(0.62, (j / nv) * 0.52 + (j === nv ? (hash3(((i % nu) + nu) % nu, seed, 1, 747) - 0.4) * 0.22 : 0));
      return polar((i / nu) * TAU, prof(t) * inn, t * h);
    };
    const speck = (i, j) => {
      const s = hash3(((i % nu) + nu) % nu, j, seed, 748);
      return s > 0.84 ? mix(ROCK.egg, ROCK.eggLo, 0.6) : s < 0.18 ? ROCK.eggHi : ROCK.egg;
    };
    shell(K, nu, nv, (i, j) => spot(i, j), speck, { stuff: SKIN.BONE, wrap: true, smooth: 1 });
    if (!whole) shell(K, nu, nv, (i, j) => spot(i, j, 0.94), (i, j) => shade(ROCK.eggHi, 0.7 + j * 0.08), { stuff: SKIN.PLASTER, wrap: true, side: -1, smooth: 1 });
    // Speckles, thickest at its blunt end.
    for (let k = 0; k < 14; k++) {
      const a = hash3(k, seed, 2, 749) * TAU;
      const t = 0.25 + hash3(k, seed, 3, 749) * (whole ? 0.6 : 0.2);
      const p = polar(a, prof(t), t * h);
      const n = unit([Math.cos(a), t > 0.6 ? 0.7 : 0.1, Math.sin(a)]);
      const s = r * (0.05 + hash3(k, seed, 4, 749) * 0.07);
      const u = [-Math.sin(a), 0, Math.cos(a)];
      const v = unit([n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]);
      K.face([0, 1, 2, 3, 4].map((q) => go(go(go(p, n, r * 0.025), u, Math.cos(q * 1.256) * s), v, Math.sin(q * 1.256) * s * 1.3)), n, ROCK.eggLo, { stuff: SKIN.BONE });
    }
  });
}

/** One stick of a nest along points: bark on it, its ends snapped pale. */
function stick(K, pts, r, seed, { sides = 5, color = WOODS[seed % WOODS.length], taper = 0.5 } = {}) {
  K.next();
  limb(K, pts, (t) => r * (1 - t * taper) * (0.94 + hash3(Math.round(t * 20), seed, 1, 750) * 0.12), (t, q, n) => shade(color, 0.92 + n[1] * 0.12), { sides, stuff: SKIN.ROUGH, capA: 0xd8c49a, capB: 0xe0d0a8, smooth: 0.9 });
}
/** A forked bough torn off a tree. */
function bough(K, a, b, r, seed, forks = 2) {
  const d = sub(b, a);
  const side = unit([-d[2], 0.3, d[0]]);
  const pts = along((t) => go(go(a, d, t), side, Math.sin(t * 3 + seed) * len3(d) * 0.05), 5);
  stick(K, pts, r, seed);
  for (let k = 0; k < forks; k++) {
    const p = pts[2 + k];
    const s = k % 2 ? -1 : 1;
    const l = len3(d) * (0.26 + hash3(k, seed, 2, 750) * 0.16);
    stick(K, [p, go(go(p, unit(d), l * 0.55), side, s * l * 0.4), go(go(p, unit(d), l * 0.8), side, s * l * 0.9)], r * 0.5, seed + k + 1, { sides: 4 });
  }
}
/** A bed of down in a bowl of radius `r`: heaped toward its rim, tossed into tufts. `hem` is how deep the bowl is. */
function downBed(K, r, hem, seed, { nu = 16, nv = 4, y = 0.06, squash = 1 } = {}) {
  const at = (i, j) => {
    const t = 1 - j / nv;
    const k = ((i % nu) + nu) % nu;
    const p = polar((k / nu) * TAU, r * t * (0.94 + hash3(k, j, seed, 751) * 0.1), y + hem * t * t + (j === nv ? 0 : (hash3(k, j, seed, 752) - 0.4) * hem * 0.3));
    p[2] *= squash;
    return p;
  };
  shell(K, nu, nv, at, (i, j) => pick([ROCK.down, SKY.white, mix(SKY.cloudHi, ROCK.down, 0.5), ROCK.down, 0xb4b8cc], i, j, seed), { wrap: true, stuff: SKIN.CLOTH, smooth: 0.92 });
  return (x, z) => {
    const t = Math.min(1, Math.hypot(x, z / squash) / r);
    return y + hem * t * t + hem * 0.12;
  };
}

/** A nest ledge against the gallery wall: a heap of sticks and drift, bones and feathers in the bowl of it. */
export function buildNestLedge(seed) {
  const [K] = trio(seed + 70);
  for (let k = 0; k < 46; k++) {
    const h = (n) => hash3(k, seed, n, 753);
    const a = (k / 46) * TAU * 3 + h(1) * 0.5;
    const layer = Math.floor(k / 15.4);
    const r = 1.75 + layer * 0.12 + h(2) * 0.55;
    const y = 0.12 + layer * 0.3 + h(3) * 0.2;
    const len = 0.7 + h(4) * 0.55;
    const sw = (h(5) - 0.5) * 0.7;
    const at = (t) => [Math.cos(a + (t - 0.5) * len) * (r + sw * (t - 0.5)), y + (t - 0.5) * (h(6) - 0.4) * 0.6, Math.sin(a + (t - 0.5) * len) * (r + sw * (t - 0.5)) * 0.72];
    stick(K, [at(0), at(0.5), at(1)], 0.05 + h(7) * 0.05, k + seed);
  }
  // Ends that bristle out of the heap.
  for (let k = 0; k < 9; k++) {
    const a = k * 0.7 + seed;
    const p = polar(a, 2, 0.4 + hash3(k, seed, 8, 753) * 0.4);
    p[2] *= 0.72;
    stick(K, [p, go(p, [Math.cos(a + 0.6) * 0.9, 0.35 + hash3(k, seed, 9, 753) * 0.3, Math.sin(a + 0.6) * 0.6], 1)], 0.045, k + 3, { sides: 4 });
  }
  const bed = downBed(K, 1.6, 0.34, seed, { squash: 0.72, y: 0.1 });
  for (const [x, z, whole] of [[-0.8, -0.16, 1], [-0.2, 0.36, 1], [-0.42, -0.6, 0]]) egg(K, [x, bed(x, z) - 0.05, z], 0.3, 0.72, whole, seed + Math.round(x * 10));
  // What was brought up here to eat.
  for (let k = 0; k < 5; k++) {
    const x = 0.15 + (k % 3) * 0.42;
    const z = -0.7 + k * 0.32;
    const a = k * 1.3 + seed;
    longBone(K, [x - Math.cos(a) * 0.3, bed(x, z) + 0.05, z - Math.sin(a) * 0.24], [x + Math.cos(a) * 0.32, bed(x, z) + 0.07, z + Math.sin(a) * 0.24], 0.045, { seed: seed + k });
  }
  K.in([0.95, bed(0.95, 0.35) + 0.02, 0.35], -0.6 + seed, () => beak(K, 0.3));
  for (let k = 0; k < 5; k++) {
    const x = -1.3 + k * 0.66;
    const z = 0.75 - (k % 3) * 0.75;
    K.in([x, bed(x, z) + 0.06, z], k * 1.9 + seed, () => plume(K, 0.95, 0.24, { n: 5, bars: 2, seed: k }));
  }
  return pieces(K);
}

/** The skull of a beast the size of a deer, facing +z, `s` across. */
function beak(K, s) {
  K.of(SKIN.BONE).next();
  const c = BONES.old.hi;
  blobby(K, [0, s * 0.5, 0], [s * 0.5, s * 0.46, s * 0.56], c, { sides: 9, rows: 6, stuff: SKIN.BONE, smooth: 1 });
  limb(K, [[0, s * 0.42, s * 0.3], [0, s * 0.34, s * 0.75], [0, s * 0.24, s * 1.15]], (t) => s * (0.32 - t * 0.17), shade(c, 0.96), { sides: 7, stuff: SKIN.BONE, capB: shade(c, 0.8), smooth: 1 });
  for (const x of [-1, 1]) {
    K.orb([x * s * 0.3, s * 0.52, s * 0.34], [s * 0.13, s * 0.15, s * 0.1], 0x2a2420, { rows: 4, sides: 7, stuff: SKIN.DARK });
    K.line([[x * s * 0.3, s * 0.8, -s * 0.05], [x * s * 0.6, s * 1.25, -s * 0.2], [x * s * 0.62, s * 1.75, s * 0.02]], (t) => s * (0.09 - t * 0.07), shade(c, 0.84), { sides: 5, stuff: SKIN.BONE });
    K.line([[x * s * 0.6, s * 1.25, -s * 0.2], [x * s * 0.85, s * 1.4, s * 0.12]], (t) => s * (0.06 - t * 0.045), shade(c, 0.84), { sides: 4, stuff: SKIN.BONE });
  }
}

/** A fledgling's roost on a ledge: a rough ring of sticks, a bed of down, an egg, and white streaks down its front. */
export function buildPerchNest() {
  const [K] = trio(75);
  for (let k = 0; k < 16; k++) {
    const a = k * 1.19;
    const r = 0.5 + hash3(k, 1, 1, 754) * 0.1;
    const y = 0.05 + (k / 16) * 0.24;
    const s = 0.55 + hash3(k, 2, 1, 754) * 0.3;
    const p = (t) => polar(a + (t - 0.5) * s * 1.7, r + Math.abs(t - 0.5) * 0.1, y + (t - 0.5) * 0.1);
    stick(K, [p(0), p(0.5), p(1)], 0.032, k, { sides: 4 });
  }
  for (const [a, up] of [[0.4, 0.22], [2.5, 0.16], [4.4, 0.26]]) stick(K, [polar(a, 0.5, 0.2), polar(a + 0.3, 0.86, 0.22 + up)], 0.026, Math.round(a * 3), { sides: 4 });
  downBed(K, 0.44, 0.12, 3, { nu: 9, nv: 2, y: 0.08 });
  egg(K, [-0.08, 0.08, 0], 0.15, 0.36, true, 4);
  return pieces(K);
}

/**
 * Skyrend's great nest: a ring of torn-up trees and drift woven into a wall, its bowl lined with storm-grey down, the
 * bones of its kills and the banners and shields of hunters who came before. A clutch of storm-blue eggs lies in it, one
 * hatched, and copper rods stand round it, crackling. The side that faces +z is low.
 */
export function buildGreatNest() {
  const [K, G] = trio(80);
  const R = 7.2;
  const lip = (a) => Math.max(0, Math.sin(a) - 0.35) / 0.65;
  const h = (a, b, n) => hash3(a, b, n, 755);
  const COILS = 8;
  let n = 0;
  for (let j = 0; j < COILS; j++) {
    const segs = 20 + (j % 3);
    for (let k = 0; k < segs; k++) {
      n++;
      const a0 = ((k + (j % 2) * 0.5) / segs) * TAU;
      if (j > COILS - 1 - Math.round(lip(a0 + 0.2) * 5)) continue;
      const span = 0.42 + h(k, j, 1) * 0.3;
      const belly = Math.sin(((j + 0.5) / COILS) * Math.PI) * 0.9;
      const r0 = R - 0.7 + belly + (h(k, j, 2) - 0.5) * 0.6;
      const y0 = 0.3 + j * 0.5 + (h(k, j, 3) - 0.5) * 0.32;
      const weave = (k + j) % 2 ? 0.32 : -0.32;
      const pts = along((t) => polar(a0 + span * t, r0 + Math.sin(t * Math.PI) * weave, y0 + t * 0.36 + Math.sin(t * Math.PI) * weave * 0.3), 4);
      stick(K, pts, 0.24 + h(k, j, 4) * 0.2, n, { sides: 6, taper: 0.4 });
    }
  }
  // Broken ends stick out of it every way.
  for (let k = 0; k < 46; k++) {
    const a = h(k, 30, 1) * TAU;
    const up = 1 - lip(a);
    const y = 0.6 + h(k, 30, 2) * (1.2 + 2.4 * up);
    const len = 1.2 + h(k, 30, 3) * 1.6;
    const skew = (h(k, 30, 4) - 0.5) * 0.32;
    const p0 = polar(a, R - 0.6, y);
    const p1 = polar(a + skew, R + 0.2 + len * 0.55, y + len * (0.35 + up * 0.5));
    if (k % 3) stick(K, [p0, lerp3(p0, p1, 0.5), p1], 0.13, k + 5, { sides: 5, taper: 0.75 });
    else bough(K, p0, p1, 0.12, k + 5, 2);
  }
  // Whole trees torn up by the roots, built into the high back of the rim with their roots in the air.
  for (let k = 0; k < 4; k++) {
    const a = -2.5 + k * 0.62;
    const p0 = polar(a, R - 0.2, 2.6);
    const p1 = polar(a + 0.8, R + 1.2, 5 + (k % 2) * 0.8);
    K.next();
    const d = sub(p1, p0);
    const pts = along((t) => go(go(p0, d, t), UP, Math.sin(t * 3) * 0.2), 7);
    limb(K, pts, (t, q) => (0.3 + t * 0.24) * (0.92 + 0.12 * Math.sin(q * 3 + t * 7)), (t, q, nn, kk) => shade(kk % 3 ? 0x7a6246 : 0x6a5236, 0.95 + nn[1] * 0.12), { sides: 9, stuff: SKIN.ROUGH, smooth: 0.9, capA: 0xd8c49a });
    for (let r = 0; r < 8; r++) {
      const q = r * 0.79;
      const tip = go(p1, [Math.cos(q) * 1.15, 0.5 + Math.sin(q) * 0.95, Math.sin(q * 1.3) * 1.15], 1);
      const bend = go(lerp3(p1, tip, 0.55), [Math.sin(r * 2) * 0.2, 0.2, Math.cos(r * 3) * 0.2], 1);
      K.line([p1, bend, tip, go(tip, [Math.cos(q * 2) * 0.25, 0.12, Math.sin(q) * 0.25], 1)], (t) => 0.22 * (1 - t) + 0.02, 0x5c4630, { sides: 5, stuff: SKIN.ROUGH });
    }
    // Clods of chalk and earth still held between them.
    for (let c = 0; c < 3; c++) K.chunk(go(p1, [(c - 1) * 0.34, 0.24 + (c % 2) * 0.24, (c - 1) * 0.3], 1), 0.26, c === 1 ? ROCK.chalkLo : 0x5a4a34, { n: 7, seed: k * 3 + c, stuff: SKIN.EARTH, under: 1 });
  }
  const bed = downBed(K, R - 0.55, 1.15, 5, { nu: 30, nv: 8, y: 0.3 });
  const on = (a, r, lift = 0) => {
    const p = polar(a, r);
    p[1] = bed(p[0], p[2]) + lift;
    return p;
  };
  for (let k = 0; k < 18; k++) K.in(on(k * 2.4, 1.4 + h(k, 31, 1) * (R - 2.8), 0.08), h(k, 31, 2) * TAU, () => plume(K, 1.8 + (k % 3) * 0.5, 0.42, { n: 7, bars: 3, seed: k }));
  // Loose tufts of down, tossed about the bowl.
  for (let k = 0; k < 22; k++) {
    const p = on(k * 1.9 + 0.3, 1.6 + h(k, 32, 1) * 4.6, 0.02);
    const s = 0.2 + h(k, 32, 2) * 0.24;
    blobby(K, p, [s * 1.4, s * 0.7, s], pick([ROCK.down, SKY.white, 0xb4b8cc], k), { sides: 7, rows: 4, from: 0.45, stuff: SKIN.CLOTH, bump: (d) => 0.8 + noise3(d[0] * 3 + k, d[1] * 3, d[2] * 3, 756) * 0.45 });
  }
  // The bones of oxen, deer and hunters.
  for (let k = 0; k < 8; k++) {
    const a = 0.9 + k * 0.82;
    const r = 3 + h(k, 33, 2) * (R - 4.8);
    if (k % 3 === 0) K.in(on(a, r, -0.1), a * 2, () => ribCage(K, k + 1, { half: 1.25, tall: 1, wide: 0.6, n: 6, r: 0.06, y: 0.12 }));
    else if (k % 3 === 1) K.in(on(a, r, 0.02), a * 3, () => beak(K, 0.5));
    if (k % 3) for (let q = 0; q < 2; q++) {
      const p = on(a + q * 0.16, r + 0.5 * q, 0.1);
      const d = polar(h(k, q, 34) * Math.PI, 1);
      longBone(K, p, go(p, d, 1.4 + q * 0.5), 0.1, { seed: k * 2 + q });
    }
  }
  egg(K, [-1.4, bed(-1.4, -0.6) - 0.15, -0.6], 1, 2.4, true, 1);
  egg(K, [1, bed(1, -1.2) - 0.15, -1.2], 1, 2.4, true, 2);
  egg(K, [0.2, bed(0.2, 1.4) - 0.15, 1.4], 1, 2.4, false, 3);
  for (let k = 0; k < 7; k++) {
    const p = [0.8 + Math.cos(k * 1.3) * 1.6, 0, 1.8 + Math.sin(k * 1.3) * 1.2];
    p[1] = bed(p[0], p[2]) + 0.05;
    const s = 0.2 + (k % 3) * 0.08;
    const q = k * 2;
    K.next();
    const rim = [[1, 0.1], [0.3, 0.9], [-0.8, 0.5], [-0.7, -0.6], [0.4, -0.8]].map(([x, z]) => [p[0] + (x * Math.cos(q) - z * Math.sin(q)) * s, p[1] + (x * x + z * z) * s * 0.35, p[2] + (x * Math.sin(q) + z * Math.cos(q)) * s]);
    K.face(rim, UP, k % 2 ? ROCK.eggHi : ROCK.egg, { stuff: SKIN.BONE });
  }
  // Hunters' shields lying in the down, and their banners driven into the rim beside the rods.
  for (let k = 0; k < 3; k++) {
    const a = 2.2 + k * 1.9;
    K.in(on(a, 4, 0.16), { yaw: a, pitch: -Math.PI / 2 + 0.25 }, () => shield(K, { r: 0.85, paint: k === 1 ? ROCK.red : SKY.slateMid, rim: SKY.goldLo, boss: SKY.gold }));
  }
  for (let k = 0; k < 4; k++) {
    const a = -2.4 + k * 0.55;
    const p = polar(a, R - 0.8);
    K.of(SKIN.WOOD).next();
    K.rod(p, go(p, [Math.sin(k * 2) * 0.25, 7.7, Math.cos(k * 3) * 0.2], 1), [0.08, 0.06], k % 2 ? ROCK.stickLo : ROCK.stick, { sides: 7, ends: '' });
    const top = go(p, [Math.sin(k * 2) * 0.25, 7.7, Math.cos(k * 3) * 0.2], 1);
    K.turn(top, 'y', [[0.05, 0], [0.12, 0.07], [0.13, 0.12], [0.02, 0.34]], { sides: 8, color: SKY.gold, stuff: SKIN.BRASS });
    K.of(SKIN.WOOD).rod(go(top, [-0.2, -0.24, 0], 1), go(top, [1.75, -0.24, 0], 1), 0.04, ROCK.stickHi, { sides: 6 });
    tornBanner(K, go(top, [0.08, -0.3, 0.05], 1), 1.6, 3.2, k + 3);
  }
  for (const a of [-0.35, Math.PI + 0.35]) copperRod(K, G, polar(a, R - 0.4, 2.6), 4.8, { r: 0.1, seed: 9 });
  return pieces(K, G);
}

/* ------------------------------------------------ what hunters left ------------------------------------------------ */

/** A banner on a pole, driven into the chalk: torn slate cloth with a gold border, flapping in the wind. */
export function buildBannerPole(seed) {
  const [K] = trio(seed + 85);
  K.of(SKIN.WOOD).next();
  K.rod([0, 0, 0], [0.05, 7, 0], [0.085, 0.06], ROCK.stick, { sides: 8, ends: '' });
  K.rod([-0.25, 6.74, 0], [2.05, 6.74, 0], [0.045, 0.035], ROCK.stickHi, { sides: 6 });
  K.of(SKIN.ROPE);
  for (const y of [6.68, 6.72, 6.76]) K.turn([0.05, y, 0], 'y', [[0.085, 0], [0.1, 0.02], [0.085, 0.04]], { sides: 8, color: 0xa08a66, stuff: SKIN.ROPE });
  K.line([[0.06, 6.98, 0], [1, 6.85, 0], [1.85, 6.76, 0]], 0.012, 0xa08a66, { sides: 4 });
  K.turn([0.05, 7, 0], 'y', [[0.06, 0], [0.12, 0.05], [0.12, 0.1], [0.05, 0.16], [0.07, 0.2], [0.01, 0.42]], { sides: 8, color: SKY.gold, stuff: SKIN.BRASS });
  tornBanner(K, [0.12, 6.68, 0], 1.75, 3.85, seed);
  // An iron shoe, and the chalk wedged round it.
  K.turn([0, 0, 0], 'y', [[0.12, 0], [0.11, 0.32], [0.09, 0.36]], { sides: 8, color: 0x3a3840, stuff: SKIN.IRON });
  for (let k = 0; k < 5; k++) K.chunk(polar(k * 1.26 + seed, 0.24, 0.05), [0.17, 0.13, 0.13], pick([ROCK.chalkMid, ROCK.chalk, ROCK.chalkHi], k, 1, seed), { n: 6, seed: seed * 5 + k, turn: k, stuff: SKIN.STONE });
  return pieces(K);
}

/** A copper rod driven into the gallery floor through a foot of chalk. */
export function buildGalleryRod() {
  const [K, G] = trio(88);
  copperRod(K, G, [0, 0, 0], 7, { r: 0.075, seed: 5, coils: 6 });
  K.of(SKIN.STONE);
  for (let k = 0; k < 7; k++) K.chunk(polar(k * 0.9, 0.3, 0.1), [0.22, 0.2, 0.18], pick([ROCK.chalkMid, ROCK.chalk, ROCK.chalkHi], k), { n: 7, seed: k + 3, turn: k * 0.9 });
  return pieces(K, G);
}

/** An old hunters' brazier: three iron legs, a copper-rimmed bowl of coals, and the fire the storm has not put out. */
export function buildBrazier() {
  const [K, G] = trio(89);
  brazier(K, G, { h: 1.1, r: 0.5, metal: 0x3a383e, legs: 3, flameH: 0.85 });
  K.turn([0, 1.06, 0], 'y', [[0.5, 0], [0.55, 0.03], [0.55, 0.07], [0.5, 0.1]], { sides: 14, color: SKY.copper, stuff: SKIN.BRASS });
  return pieces(K, G);
}

/* ------------------------------------------------ the gate on the down ------------------------------------------------ */

/** An oak split from crown to root by lightning: two halves leaning apart, the heartwood charred and bare. */
export function buildSplitOak(seed) {
  const [K, G] = trio(seed + 90);
  const BARK = [0x6a645c, 0x5a544c, 0x4e4a44];
  for (const s of [-1, 1]) {
    const H = 9.9 - (s > 0 ? 0.9 : 0);
    const mid = (t) => [s * (0.42 + Math.sin(t * 1.4) * 1.75), t * H, Math.sin(t * 2 + seed) * 0.32];
    const n = 11;
    const nu = 9;
    const R = (t) => 0.94 - t * 0.62 + Math.max(0, 0.1 - t) * 5;
    // Half a trunk: bark round the back of it, the split face flat and burnt.
    K.next();
    const at = (i, j) => {
      const t = j / n;
      const q = (i / nu) * Math.PI - Math.PI / 2;
      const r = R(t) * (0.9 + 0.12 * Math.sin(q * 5 + t * 6 + s) + (hash3(i, j, seed + s, 760) - 0.5) * 0.12);
      return go(mid(t), [s * Math.cos(q) * r, 0, Math.sin(q) * r * 0.95], 1);
    };
    shell(K, nu, n, at, (i, j) => shade(pick(BARK, i, 1, seed), 0.9 + hash3(i, j, seed, 761) * 0.2), { stuff: SKIN.ROUGH, smooth: 0.7, side: s > 0 ? 1 : -1 });
    // The heartwood: a hollow of char, ridged along the grain, pale splinters at its lips.
    const m = 4;
    const face = (i, j) => {
      const u = i / m;
      const p = lerp3(at(0, j), at(nu, j), u);
      return go(p, [s * Math.sin(u * Math.PI) * R(j / n) * (0.34 + 0.1 * hash3(i, j, seed, 762)), 0, 0], 1);
    };
    K.next();
    shell(K, m, n, face, (i, j) => (i === 0 || i === m - 1 ? (hash3(i, j, seed, 763) > 0.45 ? 0xa88a5c : 0x4a4048) : j > n * 0.62 ? 0x6e5c4a : hash3(i, j, seed, 764) > 0.6 ? 0x35323c : ROCK.soot), { stuff: SKIN.ROUGH, smooth: 0.3, side: s > 0 ? -1 : 1 });
    // Its head: splinters where the top was torn out.
    for (let k = 0; k < 6; k++) {
      const p = at(k * 1.6, n);
      K.of(SKIN.WOOD).next();
      K.bar(go(p, UP, -0.2), go(p, [s * (hash3(k, seed, 1, 765) - 0.3) * 0.5, 0.5 + hash3(k, seed, 2, 765) * 0.9, (hash3(k, seed, 3, 765) - 0.5) * 0.3], 1), 0.16, 0.08, k % 2 ? 0xb89a6c : 0x5a4e40, { to: [0.02, 0.02] });
    }
    // Bare broken branches.
    for (let b = 0; b < 4; b++) {
      const t = 0.43 + b * 0.15;
      const p = go(mid(t), [s * R(t) * 0.6, 0, 0], 1);
      const dir = s * (b % 2 ? 1 : 0.6);
      const len = 1.5 + b * 0.35;
      const tip = go(p, [dir * len, len * 0.7, (b - 1.5) * 0.5], 1);
      const bend = go(lerp3(p, tip, 0.5), [0, -0.15, (hash3(b, seed, 1, 766) - 0.5) * 0.5], 1);
      stick(K, [p, bend, tip], 0.26 - b * 0.03, b + 2, { sides: 6, color: 0x5a554e, taper: 0.7 });
      stick(K, [bend, go(bend, [dir * 0.5, 0.75, (b % 2 ? 0.6 : -0.6)], 1)], 0.09, b + 7, { sides: 4, color: 0x5a554e, taper: 0.8 });
      if (b > 1) stick(K, [lerp3(bend, tip, 0.5), go(lerp3(bend, tip, 0.5), [dir * 0.2, 0.7, 0.3], 1)], 0.07, b + 9, { sides: 4, color: 0x5a554e, taper: 0.8 });
    }
    // The seam where the strike still smoulders, low in the split.
    const pts = Array.from({ length: 9 }, (_, k) => go(face(1.4 + (hash3(k, seed, 4, 767) - 0.5) * 1.6 + 0.6, 1 + k * 0.3), [-s * 0.02, 0, 0], 1));
    const smooth = (i, j) => {
      const [a, b] = [Math.floor(i), Math.floor(j)];
      return lerp3(lerp3(face(a, b), face(a + 1, b), i - a), lerp3(face(a, b + 1), face(a + 1, b + 1), i - a), j - b);
    };
    pts.forEach((_, k) => (pts[k] = smooth(1.2 + hash3(k, seed + s, 4, 767) * 1.4, 0.8 + k * 0.32)));
    ribbon(G, pts, pts.map(() => [-s, 0.1, 0]), (t, k) => (k === 0 || t > 0.99 ? 0 : 0.03 + hash3(k, seed, 5, 767) * 0.03), (t) => (t < 0.5 ? SKY.boltHi : SKY.bolt), { lift: 0.05 });
  }
  // Roots, gripping the chalk.
  for (let r = 0; r < 8; r++) {
    const a = (r / 8) * TAU + 0.2;
    const len = 1.9 + hash3(r, seed, 6, 767) * 0.7;
    K.next();
    limb(K, [polar(a, 0.5, 0.75), polar(a + 0.1, 1.15, 0.3), polar(a + 0.24, len, -0.06)], (t) => 0.36 * (1 - t) + 0.05, (t, q, n) => shade(pick(BARK, r, 2), 0.94 + n[1] * 0.1), { sides: 6, stuff: SKIN.ROUGH, smooth: 0.9 });
  }
  // Charred splinters flung round it.
  K.of(SKIN.WOOD);
  for (let k = 0; k < 7; k++) {
    const p = polar(k * 0.9 + 0.5, 1.7 + hash3(k, seed, 7, 767) * 1.2, 0.05);
    const d = polar(hash3(k, seed, 8, 767) * TAU, 0.35);
    K.next();
    K.bar(p, go(p, d, 1.3), 0.12, 0.07, k % 2 ? 0x3a363a : 0x9a7e56, { to: [0.03, 0.03] });
  }
  return pieces(K, G);
}

/**
 * A cairn of squared chalk blocks, course on course and each turned a little on the one below, with a copper lightning
 * rod driven through it and its crown of prongs crackling. Moss climbs its weather side; the hunters who went up before
 * have hung feathers and a bone from the rod and left a lantern burning at its foot.
 */
export function buildCairn(seed) {
  const [K, G] = trio(seed + 95);
  const COURSES = [[1.38, 7, 0.8], [1.18, 6, 0.8], [0.96, 5, 0.64], [0.74, 4, 0.8], [0.51, 3, 0.64], [0.12, 1, 0.64]];
  const h = (a, b, n) => hash3(a, b, seed, 770 + n);
  let y0 = 0;
  COURSES.forEach(([ring, n, tall], layer) => {
    // The heart of the course, dark behind its blocks.
    K.of(SKIN.DARK).turn([0, y0, 0], 'y', [[ring * 0.72, 0], [ring * 0.72, tall]], { sides: 8, color: 0x8a867a });
    K.disc([0, y0 + tall, 0], UP, ring * 0.72, ROCK.chalkLo, { sides: 8, stuff: SKIN.STONE });
    for (let k = 0; k < n; k++) {
      const a = ((k + (layer % 2) * 0.5) / n) * TAU + seed + (h(k, layer, 1) - 0.5) * 0.2;
      const half = n === 1 ? 0.42 : ((Math.PI * ring) / n) * (0.88 + h(k, layer, 2) * 0.12);
      const deep = n === 1 ? 0.4 : 0.4 + h(k, layer, 3) * 0.16;
      const top = tall + (h(k, layer, 4) - 0.6) * 0.1;
      const tone = h(k, layer, 5);
      const col = tone > 0.7 ? ROCK.chalkHi : tone > 0.34 ? ROCK.chalkMid : tone > 0.12 ? ROCK.chalk : ROCK.chalkLo;
      const mossy = layer < 3 && Math.cos(a - 2.6) > 0.3;
      K.in([Math.cos(a) * ring, y0, Math.sin(a) * ring], -a + (h(k, layer, 6) - 0.5) * 0.4, () => {
        K.of(SKIN.STONE).next();
        const j = (q) => (h(k * 8 + q, layer, 7) - 0.5) * 0.09;
        const P = [[-deep + j(1), 0, -half + j(2)], [deep + j(3), 0, -half + j(4)], [deep + j(5), 0, half + j(6)], [-deep + j(7), 0, half + j(8)]];
        const Q = P.map(([x, , z], q) => [x * (0.94 + j(q + 9) * 0.6), top + j(q + 13) * 0.5, z * (0.94 + j(q + 17) * 0.6)]);
        K.hexa([P[0], P[1], P[2], P[3], Q[0], Q[1], Q[2], Q[3]], col, { skip: 'y' });
        if (tone > 0.45 && tone < 0.68) for (let q = 0; q < 4; q++) K.chunk([deep * 0.97, top * 0.52 + j(q + 20) * 0.3, half * (-0.7 + q * 0.45)], [0.05, 0.05, 0.09], q % 2 ? ROCK.flint : ROCK.flintHi, { n: 5, seed: k * 5 + q, under: 1 });
        if (mossy) {
          for (let q = 0; q < 3; q++) blobby(K, [deep * (0.96 - q * 0.05), (q === 1 ? top : 0.08 + q * 0.12), half * (-0.5 + q * 0.5)], [0.1, 0.12 + 0.05 * (q % 2), 0.24], pick([ROCK.turfLo, ROCK.turf, 0x5a7a3e], q, k, seed), { sides: 7, rows: 4, stuff: SKIN.LEAF, bump: (d) => 0.85 + noise3(d[0] * 4 + q, d[1] * 4 + k, d[2] * 4, 771) * 0.35 });
        } else if (h(k, layer, 8) > 0.6) K.disc([deep * 0.3, top + 0.02 + Math.abs(j(14)) * 0.5, 0], UP, 0.13, 0xc9c08a, { sides: 7, stuff: SKIN.LEAF });
      });
    }
    y0 += tall;
  });
  copperRod(K, G, [0, y0 - 0.3, 0], 5.1, { r: 0.085, seed });
  // Cords tied to the rod, blown out to one side: flight feathers on two of them, a bone on the third.
  for (let k = 0; k < 3; k++) {
    const y = y0 + 1.3 + k * 0.96;
    const d = unit([[1, 0, 0.25], [0.3, 0, 1], [0.9, 0, -0.5]][k]);
    const len = 0.9 + k * 0.28;
    const p = (t) => go([d[0] * t * len, y - t * 0.34 - t * t * 0.3, d[2] * t * len], [0, 0, 0], 0);
    K.turn([0, y - 0.04, 0], 'y', [[0.09, 0], [0.115, 0.03], [0.115, 0.06], [0.09, 0.09]], { sides: 7, color: 0xa08a66, stuff: SKIN.ROPE });
    K.line([p(0), p(0.4), p(0.75), p(1)], 0.018, 0x7a6a4e, { sides: 4, stuff: SKIN.ROPE });
    const e = p(1);
    if (k === 2) longBone(K, go(e, [-0.05, -0.02, 0.02], 1), go(e, [0.18, -0.5, 0.05], 1), 0.05, { seed: 4 });
    else K.in(go(e, [d[0] * 0.22, -0.3, d[2] * 0.22], 1), { yaw: Math.atan2(d[0], d[2]), pitch: 0.95 }, () => plume(K, 0.85, 0.24, { n: 5, bars: 2, seed: k + 2, under: true }));
  }
  // At its foot: a hunters' lantern, still lit; a clay bowl of offerings; a pair of bones laid crosswise.
  K.in([2.24, 0, 0.5], 0.4, () => lantern(K, G, { w: 0.4, h: 0.85, metal: 0x34323a, cap: SKY.copperLo }));
  K.turn([1.44, 0, 1.76], 'y', [[0.2, 0], [0.34, 0.12], [0.4, 0.26], [0.42, 0.3], [0.37, 0.28], [0.3, 0.16]], { sides: 12, color: 0x935a3e, stuff: SKIN.CLAY });
  K.disc([1.44, 0.2, 1.76], UP, 0.32, 0x6a4a30, { sides: 10, stuff: SKIN.EARTH });
  K.of(SKIN.BRASS);
  for (let k = 0; k < 9; k++) K.disc([1.44 + Math.cos(k * 2.4) * 0.17, 0.215 + (k % 3) * 0.018, 1.76 + Math.sin(k * 2.4) * 0.17], unit([Math.cos(k) * 0.25, 1, Math.sin(k) * 0.25]), 0.07, k % 3 ? SKY.gold : SKY.goldHi, { sides: 7, stuff: SKIN.BRASS });
  longBone(K, [-2.55, 0.07, 1.2], [-1.6, 0.07, 1.68], 0.075, { seed: 6 });
  longBone(K, [-1.75, 0.2, 1.1], [-2.42, 0.08, 1.8], 0.075, { seed: 7 });
  return pieces(K, G);
}

/**
 * A star of burnt ground about its middle, `r` across its rays, laid as thin sheets one over another: `rings` lists
 * [reach (0 to 1), tone, stuff, how ragged], the widest first.
 */
function star(K, r, rays, rings, seed, y = 0.012) {
  rings.forEach(([reach, color, stuff, rag], k) => {
    const n = rays * 6;
    const pts = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU;
      const u = (i % 6) / 6;
      const ray = Math.max(0, 1 - Math.abs(u - 0.5) * 3.2);
      const long = 0.66 + 0.34 * hash3(Math.floor(i / 6), seed, 1, 780);
      const d = r * reach * (0.42 + 0.58 * ray * long) * (1 - rag / 2 + hash3(i, k, seed, 781) * rag);
      return [Math.cos(a) * d, y + k * 0.008, Math.sin(a) * d];
    });
    K.next();
    for (let i = 0; i < n; i++) K.face([[0, y + k * 0.008, 0], pts[i], pts[(i + 1) % n]], UP, shade(color, 0.92 + hash3(i, k, seed, 782) * 0.16), { stuff });
  });
}

/**
 * Where lightning struck the down: a star of burnt ground. Glassy black at the strike, cracked charcoal round it, a ring
 * of pale ash, then singed straw breaking up into the grass along its rays.
 */
export function buildScorch(seed) {
  const [K, G] = trio(seed + 100);
  star(K, 3.5, 7, [[1, 0x7a6238, SKIN.STRAW, 0.3], [0.86, 0x4e3c26, SKIN.EARTH, 0.24], [0.72, 0x8a8680, SKIN.PLASTER, 0.3], [0.6, 0x2a2628, SKIN.DARK, 0.26], [0.2, 0x15141a, SKIN.DARK, 0.2]], seed);
  // Straw laid flat, pointing out; cinders; beads of fused glass that still hold the light.
  for (let k = 0; k < 34; k++) {
    const a = hash3(k, seed, 1, 783) * TAU;
    const r = 1.5 + hash3(k, seed, 2, 783) * 1.9;
    K.leaf({ at: polar(a, r, 0.04), yaw: Math.PI / 2 - a + (hash3(k, seed, 3, 783) - 0.5), up: 0.25, down: 0.05, len: 0.36, w: [0.05, 0.03], point: true, color: k % 3 ? 0x8a6e3c : 0x3a2f22, under: false });
  }
  K.of(SKIN.DARK);
  for (let k = 0; k < 12; k++) {
    const p = polar(k * 2.4, 0.4 + hash3(k, seed, 4, 783) * 1.3, 0.06);
    const s = 0.05 + hash3(k, seed, 5, 783) * 0.08;
    K.chunk(p, [s * 1.4, s, s], 0x1c1a1c, { n: 6, seed: seed + k, stuff: SKIN.DARK, turn: k });
  }
  for (let k = 0; k < 7; k++) G.orb(polar(k * 0.93, k ? 0.16 + hash3(k, seed, 6, 783) * 0.3 : 0, 0.07), [0.05, 0.035, 0.05], k % 2 ? SKY.bolt : SKY.boltHi, { rows: 3, sides: 6 });
  return pieces(K, G);
}

/** Where lightning struck the chalk: a star of soot with cracks running out of it, the glass in them still alight. */
export function buildStrike(seed) {
  const [K, G] = trio(seed + 110);
  star(K, 2.38, 7, [[1, 0x94918f, SKIN.STONE, 0.3], [0.72, 0x5e5a62, SKIN.STONE, 0.26], [0.42, 0x2c2a34, SKIN.DARK, 0.24]], seed);
  for (let k = 0; k < 7; k++) {
    const a = ((k + 0.5) / 7) * TAU;
    const len = 0.8 + hash3(k, seed, 1, 784) * 0.8;
    const pts = Array.from({ length: 6 }, (_, i) => polar(a + (hash3(i, k, seed, 785) - 0.5) * 0.3, 0.1 + (i / 5) * len, 0.036));
    ribbon(K, pts, pts.map(() => UP), (t) => 0.055 * (1 - t), ROCK.soot, { stuff: SKIN.DARK, lift: 0.004 });
    ribbon(G, pts.slice(0, 5), pts.slice(0, 5).map(() => UP), (t) => 0.021 * (1 - t), (t) => (t < 0.4 ? SKY.boltHi : SKY.bolt), { lift: 0.01 });
  }
  return pieces(K, G);
}
