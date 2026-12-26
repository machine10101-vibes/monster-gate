/**
 * The parts of an arrow and the finished arrow, sculpted once and used everywhere the goods are drawn: the bag, the
 * vault, the forge, the Fletching menu, the market, the codex, loot and stacks on the ground (goodsVoxels in
 * src/world/gatherModels.js). The arrow in flight, in the bow and in the fletcher's hand is a mesh of its own with
 * the same head, vanes and cresting (src/systems/arrowMesh.js).
 *
 * Everything lies along x, tail to point. Shading is painted into the voxels (a lit upper side, a shaded lower one)
 * and kept to a few steps, so the greedy mesher (src/entities/greedyMesh.js) can merge runs of one tone.
 */
import { VoxelModel, hash3, mix, shade, smoothstep } from '../engine/voxel.js';
import { ARROW_IDS, HEAD_IDS } from '../data/fletching.js';

const PARTS = new Set(['feather', 'arrow_shaft', 'birch_shaft', 'oak_shaft', 'maple_shaft', ...HEAD_IDS, ...ARROW_IDS]);
/** Whether a good is a feather, an arrow shaft, an arrowhead or a finished arrow. */
export const isArrowPart = (id) => PARTS.has(id);

/** A colour lit by `f`, in steps coarse enough that neighbouring voxels share a tone. */
const tone = (c, f) => shade(c, Math.round(f * 20) / 20);
const lerp = (a, b, t) => a + (b - a) * t;
const frac = (v) => v - Math.floor(v);
/** Patchy noise from 0 to 1 over cells of `s` voxels. */
const patch = (x, y, s, seed) => hash3(Math.floor(x / s), Math.floor(y / s), 0, seed);

/** Drop every voxel that no longer hangs on to the piece holding the voxel at (x, y, z), such as the end of a cut barb. */
function trimLoose(M, x, y, z) {
  const { sx, sy, sz, data } = M;
  const held = new Uint8Array(data.length);
  const todo = [M.idx(x, y, z)];
  held[todo[0]] = 1;
  while (todo.length) {
    const i = todo.pop();
    const cx = i % sx;
    const cy = Math.floor(i / sx) % sy;
    const cz = Math.floor(i / (sx * sy));
    for (const j of [cx > 0 && i - 1, cx < sx - 1 && i + 1, cy > 0 && i - sx, cy < sy - 1 && i + sx, cz > 0 && i - sx * sy, cz < sz - 1 && i + sx * sy]) {
      if (j === false || held[j] || !data[j]) continue;
      held[j] = 1;
      todo.push(j);
    }
  }
  for (let i = 0; i < data.length; i++) if (!held[i]) data[i] = 0;
}

/* ------------------------------------------------------------------ */
/* Feather                                                             */
/* ------------------------------------------------------------------ */

const DOWN = 0xffffff;
const VANE = 0xfbf7ec;
const BAR = 0x8f745a;
const QUILL = 0xf0dcb0;

/** Where a vane has split between two barbs: how far along the quill, and how wide the split opens at the edge. */
const SPLITS = { up: [[61, 3], [93, 2.4]], down: [[50, 3], [76, 3.6], [101, 2.6]] };

/**
 * A hen's feather: a hollow quill cut to a nib, loose down at the foot of the vane, then a full vane either side of
 * a tapering shaft, narrow above and broad below. The vane is built from its barbs, fine ribs sweeping toward
 * the tip, with soft grey-brown bars across them, a few splits where barbs have come unzipped, and a slight
 * cup so it curls toward the viewer.
 */
export function featherVoxels() {
  const L = 124;
  const M = new VoxelModel(L + 6, 60, 16);
  const spineY = (x) => 29 + 6 * Math.sin((x / L) * Math.PI * 0.95) - 4 * (x / L);
  const spineZ = (x) => 5 + 4 * (x / L) ** 2;
  const env = (t) => (t <= 0.2 || t >= 1 ? 0 : smoothstep(0.17, 0.4, t) * Math.max(0, 1 - Math.max(0, (t - 0.4) / 0.6) ** 2.7) ** 0.72);

  for (let x = 20; x < L; x++) {
    const cy = spineY(x);
    const cz = spineZ(x);
    for (const side of [1, -1]) {
      const full = side > 0 ? 13 : 19.5;
      for (let d = 0; d < full + 3; d++) {
        // Barbs leave the quill at a slant, so a voxel belongs to the barb that started `d` behind it.
        const b = x - d;
        const rib = Math.floor(b / 4);
        const groove = ((b % 4) + 4) % 4 === 0;
        const w = env(x / L) * full + (hash3(rib, side, 3, 11) - 0.5) * 1.8;
        const y = Math.round(cy + side * d);
        const cup = Math.round(1.6 * (d / full) ** 2);
        // The curl steps along a barb, not across the vane, so it never draws a line over the bars.
        const z = Math.round(spineZ(Math.max(0, b))) + cup;
        const downy = b < 42;
        if (downy) {
          // Down: single strands of uneven length, with air between them, curling out of the plane of the vane.
          if (b < 19) continue;
          const len = (0.35 + 0.65 * hash3(rib, side, 7, 12)) * full * 0.8 * smoothstep(12, 32, b) * (groove ? 0.45 : 1);
          if (d > len) continue;
          const lift = Math.round((hash3(rib, side, 9, 13) - 0.5) * 3 * (d / full));
          M.box(x, y, z + lift, x + 1, y + 1, z + lift + 2, tone(DOWN, (side > 0 ? 1 : 0.92) - 0.12 * hash3(rib, d >> 2, side, 14)));
          continue;
        }
        if (d > w) continue;
        const u = d / full;
        if (SPLITS[side > 0 ? 'up' : 'down'].some(([at, open]) => b >= at && b < at + Math.max(0, (u - 0.4) / 0.6) * open)) continue;
        // Bars run along the barbs and fade toward the quill; the tip of the feather is the darkest.
        const wave = frac(b / 21);
        const bar = wave > 0.52 && wave < 0.94 ? 0.75 : wave > 0.45 ? 0.35 : 0;
        const c = mix(VANE, BAR, bar * smoothstep(0.02, 0.35, u) * (0.75 + 0.5 * smoothstep(0.3, 1, x / L)));
        const lit = (side > 0 ? 1.02 : 0.93) - 0.1 * (1 - smoothstep(0, 0.18, u)) + (d > w - 1.2 ? 0.05 : 0);
        M.box(x, y, z, x + 1, y + 1, z + 2, tone(c, groove ? lit - 0.13 : lit));
      }
    }
  }
  // The quill: a hollow tube at the foot, cut to a slanting nib, thinning to a hair at the tip.
  for (let x = 1; x < L + 2; x++) {
    const t = x / L;
    const r = x < 26 ? 2.1 * smoothstep(-6, 8, x) : lerp(1.9, 0.5, (t - 0.21) / 0.79);
    const cy = spineY(x);
    const cz = spineZ(x) + 0.5;
    for (let y = Math.floor(cy - 4); y <= Math.ceil(cy + 4); y++)
      for (let z = Math.floor(cz - 4); z <= Math.ceil(cz + 4); z++) {
        const dy = y - cy;
        const dz = z - cz;
        if (Math.hypot(dy, dz) > r + 0.25) continue;
        if (x < 9 && dy > (x - 5) * 0.55) continue;
        // Light along the top, a darker line down the middle where the quill is grooved.
        const f = dy > r * 0.35 ? 1.04 : dy < -r * 0.35 ? 0.76 : 0.92;
        const c = x < 27 ? mix(QUILL, 0xffffff, x % 9 === 0 ? 0.05 : 0.25) : mix(QUILL, 0xc9a878, 0.35 * smoothstep(0.2, 0.7, t));
        M.set(x, y, z, tone(c, f));
      }
  }
  trimLoose(M, 60, Math.round(spineY(60)), Math.round(spineZ(60) + 0.5));
  return [M, 0.0076, L / 2, 30, 8];
}

/* ------------------------------------------------------------------ */
/* Shaft                                                               */
/* ------------------------------------------------------------------ */

/**
 * The figure of each wood on a shaved dowel, as a brightness for a voxel `x` along it and `a` (0 to 1) around it:
 * birch is pale and even with short dark flecks, oak has long open grain with lighter rays across it, and maple has
 * the rippled "tiger" bands fletchers pay for.
 */
const FIGURE = {
  birch(x, a, line) {
    const fleck = hash3(Math.floor(x / 4), Math.floor(a * 26), 1, 41) > 0.93;
    return fleck ? 0.7 : line > 0.86 ? 0.9 : 1;
  },
  oak(x, a, line) {
    if (line > 0.62) return 0.74;
    return hash3(Math.floor(x / 3), Math.floor(a * 14), 2, 42) > 0.86 ? 1.14 : 0.98;
  },
  maple(x, a, line) {
    const ripple = Math.sin(x * 0.55 + Math.sin(a * 9 + x * 0.05) * 1.3);
    return (ripple > 0.45 ? 1.12 : ripple < -0.5 ? 0.82 : 0.98) - (line > 0.88 ? 0.1 : 0);
  },
};

/** The bark left on the shaft's tail: birch paper with dark dashes, oak ridges, maple scales. */
const BARK = {
  birch: (w, x, a) => (hash3(x, Math.floor(a * 6 + hash3(x, 0, 0, 50)), 3, 51) > 0.86 ? w.ring : patch(x, a * 30, 5, 52) > 0.55 ? w.barkHi : tone(w.bark, 0.93)),
  oak: (w, x, a) => (frac(a * 8 + 0.12 * Math.sin(x * 0.5)) < 0.36 ? tone(w.bark, 0.66) : patch(x, a * 40, 3, 53) > 0.5 ? w.barkHi : w.bark),
  maple: (w, x, a) => (frac(a * 7 + 0.2 * Math.sin(x * 0.8)) < 0.24 || hash3(Math.floor(x / 2), Math.floor(a * 7), 4, 55) > 0.86 ? tone(w.bark, 0.72) : patch(x, a * 40, 4, 54) > 0.5 ? w.barkHi : w.bark),
};

/**
 * A carved arrow shaft of one wood (`w`: its colours, `kind`: its id): a round dowel shaved clean along its length
 * with the wood's own grain, the bark still on at the tail behind a ragged knife line, a slot cut for the string,
 * a whipping of waxed thread, and a pale whittled tenon at the front for the arrowhead's socket.
 */
export function shaftVoxels(w, kind = 'birch') {
  const L = 132;
  const R = 5.2;
  const M = new VoxelModel(L + 4, 16, 16);
  const c = 8;
  const figure = FIGURE[kind] || FIGURE.birch;
  const bark = BARK[kind] || BARK.birch;
  const barkEnd = 27;
  for (let x = 1; x <= L; x++) {
    const tenon = x > L - 17;
    const whip = x >= 9 && x < 15;
    for (let y = 0; y < 16; y++)
      for (let z = 0; z < 16; z++) {
        const dy = y + 0.5 - c;
        const dz = z + 0.5 - c;
        const a = Math.atan2(dy, dz) / (Math.PI * 2) + 0.5;
        const ragged = barkEnd + 7 * Math.sin(a * Math.PI * 4 + 1) + 4 * hash3(0, Math.floor(a * 11), 0, 60);
        const barky = x < ragged;
        const taper = tenon ? lerp(R - 1.5, R - 3.1, (x - (L - 17)) / 17) : R - 0.7 * smoothstep(0.55, 1, x / L);
        // The whittled end is faceted: eight flats rather than a round.
        const oct = Math.max(Math.abs(dy), Math.abs(dz), (Math.abs(dy) + Math.abs(dz)) * 0.76);
        const d = tenon ? oct : Math.hypot(dy, dz);
        const rr = taper + (barky ? 0.75 : 0) + (whip ? 0.95 : 0);
        if (d > rr) continue;
        // The string's slot, cut in from the tail.
        if (x < 7 && Math.abs(dz) < 1.6) continue;
        // Light from above; the underside falls into shade.
        const lit = 0.9 + 0.2 * (dy / R);
        let col;
        if (x === 1 || x === L) col = d < 1.4 ? w.heart : Math.floor(d) % 2 ? tone(w.cut, 1) : tone(w.cut, 0.84);
        else if (whip) col = tone(x % 2 ? 0xe9d9b4 : 0xa88a5c, lit);
        else if (barky) col = tone(bark(w, x, a), lit);
        else if (tenon) {
          // Knife strokes: long pale facets, each ending in a nick.
          const cut = Math.floor((x + Math.floor(a * 8) * 5) / 8);
          col = tone(mix(w.cut, 0xffffff, 0.22), lit * (hash3(cut, Math.floor(a * 8), 0, 61) > 0.5 ? 1.04 : 0.9));
        } else {
          // Grain lines wander slowly round the dowel as they run along it.
          const line = frac(a * 7 + 0.35 * Math.sin(x * 0.045 + a * 4) + 0.1 * Math.sin(x * 0.17));
          col = tone(mix(w.heart, w.cut, 0.35 + 0.3 * patch(x, a * 24, 14, 62)), lit * figure(x, a, line));
          // The first shaving under the bark is the palest.
          if (x < ragged + 2.5) col = tone(mix(w.cut, 0xffffff, 0.3), lit);
        }
        M.set(x, y, z, col);
      }
  }
  return [M, 0.0082, L / 2 + 1, c, c];
}

/* ------------------------------------------------------------------ */
/* Arrowhead                                                           */
/* ------------------------------------------------------------------ */

// A head is laid out in head units along `u` (0 at the socket's mouth, HEAD.tip at the point) and `v` off its middle.
export const HEAD = { ring: 6, neck: 9, blade: 12.5, barb: 7.6, wide: 9.6, tip: 32 };

/** Half the blade's width at `u`: a gentle outward curve from the barbs to the point. */
export const leadAt = (u) => HEAD.wide * (1 - Math.max(0, (u - HEAD.barb) / (HEAD.tip - HEAD.barb)) ** 1.28);
/** Where the blade starts at `v` off the middle: a hollow curve back from the neck to each barb. */
export function trailAt(v) {
  const q = Math.min(1, Math.max(0, (v - 1.6) / (HEAD.wide - 1.6)));
  return HEAD.blade + 1.5 * Math.sin(Math.PI * q) - (HEAD.blade - HEAD.barb) * q ** 1.5;
}

/** The rune cut in the flat of a rune blade: strokes from (u, v) to (u, v), an upright stave with two arms and a diamond. */
const RUNE = [[14.4, 2.6, 14.4, 6.3], [14.4, 6.3, 16.3, 5], [14.4, 4.5, 16.3, 3.2], [18.1, 3.4, 19.4, 4.5], [19.4, 4.5, 20.7, 3.4], [20.7, 3.4, 19.4, 2.4], [19.4, 2.4, 18.1, 3.4]];
/** How far a point is from a stroke. */
function strokeGap(u, v, [u0, v0, u1, v1]) {
  const du = u1 - u0;
  const dv = v1 - v0;
  const k = Math.min(1, Math.max(0, ((u - u0) * du + (v - v0) * dv) / (du * du + dv * dv)));
  return Math.hypot(u - u0 - du * k, v - v0 - dv * k);
}

/**
 * How each metal is finished: `(u, v, up, x, y)` gives a brightness, a colour as `{ c }`, or a lit mark as
 * `{ c, glow }` for the flat of the blade. `v` is the distance from the middle and `up` which half it is on.
 */
const FINISH = {
  // Beaten out cold: round hammer marks, and green in the corner where it meets the neck.
  copper(u, v, up) {
    if (u < 13.6 && hash3(Math.floor(u * 2), Math.floor(v * 2), up, 71) > 0.5) return { c: 0x5fa88c };
    const cell = Math.hypot(frac(u / 2.6 + (Math.floor(v / 2.2) % 2) * 0.5) - 0.5, frac(v / 2.2) - 0.5);
    return cell < 0.26 ? 1.14 : cell > 0.52 ? 0.86 : 1;
  },
  // Forge scale left dark behind the grind.
  iron: (u, v, up, x, y) => (hash3(Math.floor(x / 4), Math.floor(y / 3), up, 72) > 0.58 + (u - HEAD.blade) * 0.02 ? 0.68 : hash3(Math.floor(x / 5), Math.floor(y / 2), 1, 73) > 0.7 ? 0.94 : 0.84),
  // Pattern-welded: light and dark layers folded together.
  steel(u, v) {
    const s = Math.sin(u * 1.5 + Math.sin(v * 1.7) * 1.5 + v * 0.8);
    return s > 0.35 ? 1.18 : s < -0.35 ? 0.76 : 0.96;
  },
  // A fine line engraved inside the edge, with a leaf at the shoulder.
  mithril(u, v) {
    const e = leadAt(u) - v;
    return (e > 2.5 && e < 3.1) || (u < 17 && Math.abs(v - 3.4 - (u - 15) * 0.5) < 0.35) ? { c: 0x2f6db8 } : 1;
  },
  // Broad facets, like a cut crystal.
  adamite: (u, v, up) => [0.84, 1.1, 0.96, 1.2][(Math.floor((u + v * 0.8) / 3.2) + Math.floor((u - v * 1.3 + 40) / 4) + up) & 3],
  // Brushed along its length, with the straw and blue of heat at the neck.
  titanium(u, v, up, x, y) {
    if (u < 13.4) return { c: 0x6f8fd0 };
    if (u < 14.6) return { c: 0xb49ad0 };
    if (u < 15.8) return { c: 0xe6cf98 };
    return hash3(Math.floor(x / 9), y, up, 74) > 0.55 ? 0.9 : 1;
  },
  // Scrolls of gold laid into the flat.
  platinum: (u, v) => (Math.abs(v - 2.9 - Math.sin(u * 0.95) * 0.75 + (u - 15) * 0.13) < 0.42 && u < 25 ? { c: 0xc98a1e } : 1),
  // Runes that burn blue.
  rune(u, v) {
    const gap = Math.min(...RUNE.map((s) => strokeGap(u, v, s)));
    return gap < 0.3 ? { c: 0x7af0ff, glow: true } : gap < 0.62 ? 0.62 : 1;
  },
  // Cracked like cooling lava, still lit inside.
  dragonite(u, v, up, x, y) {
    const crack = Math.abs(Math.sin(u * 0.62 + v * 0.9 + up * 2 + Math.sin(u * 0.4) * 1.2));
    if (crack < 0.12) return { c: 0xff8a24, glow: true };
    return hash3(Math.floor(x / 3), Math.floor(y / 3), up, 75) > 0.6 ? 0.86 : 1;
  },
};

/**
 * Forge an arrowhead into a model: its socket's mouth at `x0`, its middle at (`cy`, `cz`), `res` voxels to a head
 * unit. A round socket with a rolled lip, a folded seam, a rivet and a bright binding ring; a neck that runs on as
 * the raised spine; a broad blade with hollow flats, ground bevels and honed edges; and two barbs swept back.
 */
function forgeHead(M, x0, cy, cz, res, metal, fine = true) {
  const t = metal.theme;
  const mid = t.plate;
  const lo = t.plateLo;
  const edge = mix(t.plateHi, 0xffffff, metal.id === 'dragonite' ? 0.15 : 0.5);
  const finish = FINISH[metal.id] || (() => 1);
  const last = HEAD.tip * res;
  const reach = Math.ceil((HEAD.wide + 0.5) * res);
  for (let i = 0; i <= last; i++) {
    const u = (i + 0.5) / res;
    const spineR = u < HEAD.neck ? lerp(3, 2.3, u / HEAD.neck) : u < HEAD.blade ? lerp(2.3, 1.7, (u - HEAD.neck) / (HEAD.blade - HEAD.neck)) : lerp(1.7, 0.35, (u - HEAD.blade) / (HEAD.tip - HEAD.blade));
    const lip = u < 1;
    const ring = u >= HEAD.ring && u < HEAD.ring + 1.5;
    const r = spineR + (lip ? 0.35 : ring ? 0.5 : 0);
    for (let j = -reach; j < reach; j++) {
      const v = (j + 0.5) / res;
      const av = Math.abs(v);
      const up = v > 0 ? 1 : 0;
      const lead = leadAt(u);
      const inBlade = u >= trailAt(av) && av <= lead && u >= HEAD.barb;
      const e = lead - av;
      const back = u - trailAt(av);
      for (let k = -Math.ceil(3.6 * res); k < Math.ceil(3.6 * res); k++) {
        const w = (k + 0.5) / res;
        const aw = Math.abs(w);
        const x = x0 + i;
        const y = cy + j;
        const z = cz + k;
        // The socket and the spine it runs into. Past the neck the spine is a ridge, not a tube.
        const tube = u < HEAD.blade ? Math.hypot(v, w) <= r : av / 1.1 + aw / 1.05 <= r;
        if (tube) {
          if (u < 3.2 && Math.hypot(v, w) < r - 1.15) {
            // The hollow mouth the shaft goes into.
            if (u > 2.4) M.set(x, y, z, 0x17181c);
            continue;
          }
          const lit = 0.88 + 0.26 * (v / r) + (up && av > r * 0.3 && av < r * 0.75 ? 0.08 : 0);
          let c = u < HEAD.blade ? mix(lo, mid, lip ? 0.75 : 0.3) : mix(mid, t.plateHi, 0.5);
          let f = lit;
          if (ring) {
            c = metal.id === 'platinum' || metal.id === 'titanium' ? mid : t.plateHi;
            f = lit * (Math.abs(u - HEAD.ring - 0.75) > 0.5 ? 0.8 : 1.08);
          } else if (u < HEAD.blade) {
            if (fine && Math.abs(u - HEAD.ring + 0.5) < 0.26) f *= 0.7;
            // The seam where the plate was folded round to make the socket.
            if (fine && !lip && Math.abs(v + r * 0.45 + 0.25 * Math.sin(u * 0.9)) < 0.22) f *= 0.62;
            if (hash3(Math.floor(i / 4), Math.floor(j / 3), k > 0 ? 1 : 0, 70) > 0.74) f *= 0.9;
          } else f = up ? lit + 0.08 : lit - 0.14;
          M.set(x, y, z, tone(c, f));
          continue;
        }
        if (!inBlade) continue;
        // Half the blade's thickness: honed thin at the edge, a ground bevel, then a flat hollowed beside the spine.
        const bevel = smoothstep(0, 2, e);
        const hollow = av < 3.6 ? 0.22 : 0;
        const thick = (0.3 + 0.72 * bevel - hollow) * Math.min(1, 0.55 + back * 0.5) * lerp(1, 0.6, Math.max(0, (u - 20) / 12));
        if (aw > Math.max(0.5 / res, thick)) continue;
        let c;
        let glow = false;
        if (e < 0.7 || u > HEAD.tip - 1.4) c = tone(edge, up ? 1 : 0.94);
        else if (e < 2.1) c = tone(mix(t.plateHi, mid, 0.25), up ? 1.06 : 0.86);
        else if (back < 0.6) c = tone(lo, up ? 0.95 : 0.8);
        else {
          const m = finish(u, av, up, i, j);
          const f = (up ? 1.02 : 0.88) - (av < 2.4 ? 0.14 : 0);
          if (typeof m === 'number') c = tone(mid, f * m);
          else {
            glow = !!m.glow && aw > thick - 1.01 / res;
            c = glow ? m.c : tone(m.c, up ? 1 : 0.9);
          }
        }
        M.set(x, y, z, c, glow);
      }
    }
  }
  if (!fine) return;
  // A rivet through the socket, its head standing proud on both faces.
  for (const s of [-1, 1])
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        if (Math.abs(i) + Math.abs(j) > 3) continue;
        const z = cz + (s > 0 ? Math.round(2.75 * res) - 1 : -Math.round(2.75 * res));
        const rim = Math.abs(i) + Math.abs(j) > 2;
        M.box(x0 + Math.round(3.6 * res) + i, cy + j, Math.min(z, z - s), x0 + Math.round(3.6 * res) + i + 1, cy + j + 1, Math.max(z, z - s) + 1, rim ? tone(lo, 0.62) : j > 0 ? edge : t.plateHi);
      }
}

/** A loose arrowhead of one metal, ready to be fitted to a shaft. */
export function headVoxels(metal) {
  const res = 2.8;
  const H = Math.ceil(HEAD.wide * res) + 2;
  const M = new VoxelModel(Math.ceil(HEAD.tip * res) + 4, H * 2, 24);
  forgeHead(M, 1, H, 12, res, metal);
  return [M, 0.0123, (HEAD.tip * res) / 2, H, 12];
}

/* ------------------------------------------------------------------ */
/* Finished arrow                                                      */
/* ------------------------------------------------------------------ */

const COCK = 0xd8361e;
const HEN = 0xf6eedb;
/**
 * How each metal's arrow is dressed: the wood of its shaft, the bars across its hen feathers, the thread it is bound
 * with, and the painted cresting, bands of [colour, width]. The cock feather is red on every one of them.
 */
const DRESS = {
  copper: { wood: [0xa87a42, 0xc9995a, 0xe2bd84], bar: 0xb39a78, thread: [0xf0e2c0, 0xa3875c], crest: [[COCK, 4], [0x24160c, 1], [0xe8b23a, 4], [0x24160c, 1], [COCK, 4]] },
  iron: { wood: [0x9a7244, 0xbc915a, 0xd8b480], bar: 0x7c7468, thread: [0xe4dcc8, 0x7c7060], crest: [[0x4c545e, 4], [0xd8dee4, 1], [0x4c545e, 2], [0xd8dee4, 1], [0x4c545e, 4]] },
  steel: { wood: [0x6c4a2c, 0x8a6440, 0xac8458], bar: 0x6d8096, thread: [0xdfe6ee, 0x6a7c90], crest: [[0x33465c, 3], [0xe2edf8, 1], [0x9c2a32, 5], [0xe2edf8, 1], [0x33465c, 3]] },
  mithril: { wood: [0xc4a478, 0xdcc094, 0xf0dcb8], bar: 0x86b6e4, thread: [0xf2faff, 0x6a9cd0], crest: [[0x2e5c96, 2], [0xf2faff, 1], [0x86b6e4, 6], [0xf2faff, 1], [0x2e5c96, 2]] },
  adamite: { wood: [0x5a4028, 0x785838, 0x9a784e], bar: 0x4e9c62, thread: [0xd8ecd4, 0x4e8a5a], crest: [[0x164826, 4], [0x5cb870, 2], [0x164826, 2], [0x5cb870, 2], [0x164826, 4]] },
  titanium: { wood: [0x2e343c, 0x424a54, 0x606a76], bar: 0x5c6a7a, thread: [0xffffff, 0x8a96a4], crest: [[0xe4ebf2, 3], [0x2c9cf4, 1], [0x2b343e, 5], [0x2c9cf4, 1], [0xe4ebf2, 3]] },
  platinum: { wood: [0xc8b088, 0xe0cca6, 0xf4e6c8], bar: 0xd8b04a, thread: [0xffe9a8, 0xb8892e], crest: [[0xffdc84, 2], [0x2a5cae, 4], [0xffdc84, 2], [0x2a5cae, 4], [0xffdc84, 2]] },
  rune: { wood: [0x3e2c44, 0x583f60, 0x7a5c82], bar: 0x8a6ce0, thread: [0xdccfff, 0x6a48c8], crest: [[0x3c2676, 3], [0x12ccff, 1, 1], [0x6a48c8, 6], [0x12ccff, 1, 1], [0x3c2676, 3]] },
  dragonite: { wood: [0x2c1814, 0x44261e, 0x6a3c2c], bar: 0x8a2a1c, thread: [0xffc85a, 0xa8401c], crest: [[0x2e0906, 3], [0xff8a24, 1, 1], [0xa82a1c, 6], [0xff8a24, 1, 1], [0x2e0906, 3]] },
};

/**
 * A finished arrow of one metal: a slim grained shaft, a horn nock, three barred vanes (the red cock feather
 * standing up, two cream hens either side below) bound on with thread at both ends, painted cresting, and the
 * metal's own arrowhead with a sinew binding behind it.
 */
export function arrowVoxels(metal) {
  const L = 256;
  const M = new VoxelModel(L + 4, 45, 36);
  const cy = 22;
  const cz = 18;
  const r = 3.55;
  const res = 2;
  const headAt = L - HEAD.tip * res;
  const look = DRESS[metal.id] || DRESS.iron;
  const [woodLo, woodMid, woodHi] = look.wood;
  const vane0 = 14;
  const vane1 = 76;
  const crest0 = 88;
  const crest = look.crest.flatMap(([c, w, glow]) => Array.from({ length: Math.round(w * 1.5) }, () => [c, glow]));
  // A parabolic cut: steep at the nock end, a long low run forward.
  const cut = (x) => {
    const t = (x - vane0) / (vane1 - vane0);
    return t < 0 || t > 1 ? 0 : 14.6 * smoothstep(0, 0.2, t) * (1 - t ** 1.7) ** 0.8;
  };
  // The cross-section is walked once per step along the arrow: shaft, then anything raised on it.
  for (let x = 1; x < headAt + 6; x++) {
    const nock = x < 11;
    const bound = (x >= 11 && x < 16) || (x >= vane1 - 2 && x < vane1 + 6) || (x >= headAt - 9 && x < headAt);
    const ring = crest[x - crest0] || null;
    const lip = ring && (x === crest0 || x === crest0 + crest.length - 1);
    for (let y = 0; y < M.sy; y++)
      for (let z = 0; z < M.sz; z++) {
        const dy = y + 0.5 - cy;
        const dz = z + 0.5 - cz;
        const d = Math.hypot(dy, dz);
        const lit = 0.94 + 0.12 * Math.max(-1, Math.min(1, dy / r));
        if (d <= r + (nock ? 0.9 : bound ? (x % 2 ? 0.95 : 0.55) : ring ? (lip ? 0.3 : 0.6) : 0)) {
          if (x < 8 && Math.abs(dz) < 1.5) continue;
          let c;
          if (nock) c = x < 9 ? mix(0x2a2a30, 0x6a625a, dy > 0 ? 0.4 : 0.1) : 0xd9c9a4;
          else if (bound) c = tone(look.thread[(x + Math.round((Math.atan2(dy, dz) / Math.PI) * 1.4 + 2)) & 1], lit);
          else if (ring) c = ring[1] ? ring[0] : tone(ring[0], lit);
          else {
            const a = Math.atan2(dy, dz) + Math.PI;
            const grain = hash3(Math.floor((x + Math.floor(a * 2.2) * 9) / 17), Math.floor(a * 2.2), 0, 81);
            c = tone(grain > 0.76 ? woodLo : grain > 0.42 ? woodMid : woodHi, lit);
          }
          M.set(x, y, z, c, !!ring?.[1]);
          continue;
        }
        for (let i = 0; i < 3; i++) {
          const a = Math.PI / 2 + (i * Math.PI * 2) / 3;
          const out = dy * Math.sin(a) + dz * Math.cos(a);
          if (out <= 0) continue;
          const off = Math.abs(dy * Math.cos(a) - dz * Math.sin(a));
          // Barbs lean back toward the nock, so the vane at `out` belongs to the barb rooted a little ahead of it.
          const b = x + out * 0.8;
          const h = cut(x) + r;
          // The quill lies along the shaft, thicker than the vane that stands on it.
          const quill = out < r + 1.4;
          if (out > h || off > (quill ? 1.3 : i ? 0.86 : 0.75)) continue;
          if (out > h * 0.5 && (Math.floor(b) === 37 + i * 8 || Math.floor(b) === 60 - i * 5)) continue;
          const groove = Math.floor(b) % 3 === 0;
          const wave = frac(b / 19);
          const base = quill ? (i ? 0xead6a8 : 0xc8705a) : i ? mix(HEN, look.bar, wave > 0.55 ? 0.72 : 0) : mix(COCK, 0x7a1410, wave > 0.55 ? 0.6 : 0);
          M.set(x, y, z, tone(out > h - 1.4 ? mix(base, 0xffffff, 0.25) : base, (groove && !quill ? 0.84 : 1) * (i ? 0.98 : 1.04)));
          break;
        }
      }
  }
  forgeHead(M, headAt, cy, cz, res, metal);
  trimLoose(M, 124, cy, cz);
  return [M, 0.00647, L / 2, cy, cz, headAt];
}
