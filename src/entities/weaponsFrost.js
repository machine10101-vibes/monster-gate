/**
 * Snow Yeti weapons: faceted glacier ice with a cold light in its core,
 * cream yeti fangs, great blue claws, shaggy rime fur and hide lashings.
 * Everything is crusted with frost.
 */
import { YETI as P } from '../data/yeti.js';
import { J, lerp, shade, mix, hash3, sweep, curve, tube, horn, crystal, furRing, bowShape, crossbowShape, pathBlade, rime, spiralGrip } from './monsterKit.js';
import { HILT, prof, outline, shape, tooth, emboss, rect, poly, any, gem, wraps } from './greatswordKit.js';
import { shaft, wood, staffGrip, cutGem, dangle, motes } from './staffKit.js';

const FUR = [P.furLo, P.fur, P.furHi, P.furWhite];
const ICE = { core: P.glowHi, mid: P.glow, skin: P.ice };
const CLAW = { root: P.clawDark, body: P.claw, tip: P.clawTip };
const FANG = { root: P.fangLo, body: P.fang, tip: 0xffffff };

/** Faceted glacier ice: flat facets of deep, mid and pale ice with a glowing core seam. */
function ice(p, o = {}) {
  const { core = 0.14, seed = 500 } = o;
  const { u, ed, x, y, z, top, bot, t } = p;
  if (ed < 1.1) return J(P.iceHi, x, y, z, seed, 0.02);
  if (u < core && (top || bot) && t > 0.05 && t < 0.9) return { c: z % 5 === 0 ? P.glowHi : P.glow, g: true };
  // Large slanted facets, mostly mid ice with a few deep and pale planes.
  const facet = hash3(Math.floor((x + 40 + z * 0.35) / 5), Math.floor((z - x * 0.4) / 9), y > 0 ? 1 : 0, seed + 1);
  const base = facet < 0.18 ? mix(P.iceDeep, P.ice, 0.4) : facet < 0.8 ? P.ice : mix(P.ice, P.iceHi, 0.6);
  return J(shade(base, top ? 1.04 : 0.9), x, y, z, seed + 2, 0.03);
}

/** Cream yeti fang with a pale edge. */
function fangPaint(p) {
  const { ed, x, y, z, t, top } = p;
  if (ed < 1.15) return J(0xffffff, x, y, z, 501, 0.02);
  if (t > 0.04 && t < 0.78 && p.u < 0.5) {
    if (p.u < 0.17 && (top || p.bot)) return { c: P.glow, g: true };
    return J(P.iceDeep, x, y, z, 503);
  }
  return J(shade(mix(P.fangLo, P.fang, Math.min(1, t * 1.6)), top ? 1.04 : 0.9), x, y, z, 502, 0.03);
}

/** Grip in hide with a shaggy fur cuff at the top. */
function furGrip(K, c, z0, z1, r, cuff = true) {
  spiralGrip(K, c, z0, z1, r, P.leather, P.leatherLo, P.trimLo);
  if (cuff) furRing(c, z1 + 1, r + 0.6, 4, FUR, 503 + z1, 1.1, 0.6);
}

function clawPommel(c, z) {
  for (const dir of [-1, 1]) horn(c, curve((t) => [dir * (1 + t * 3), 0, z - t * 6 + t * t * 2], 7), 1.8, 0.5, CLAW, { ridges: 3 });
  crystal(c, [0, 0, z - 2], [0, 0, 1], 3, 1.6, ICE);
}

/** Frost crystals growing along a line of voxels (a spine or an edge). */
function crust(c, pts, every, size, seed = 504) {
  pts.forEach(([x, y, z], i) => {
    if (i % every) return;
    const h = hash3(x, y, z, seed);
    crystal(c, [x, y, z], [h - 0.5, 1, (h - 0.5) * 0.6], size * (0.7 + h * 0.6), size * 0.42, ICE);
  });
}

function frostSword(K) {
  const c = K.ctx();
  furGrip(K, c, -6, 9, 2.1);
  clawPommel(c, -7);
  // Claw-hooked guard: two claws curling toward the blade, one hooking back as a knuckle bow.
  K.rod(c, 10, 13, 3.2, (x, y, z) => J(z === 11 ? P.trim : P.trimLo, x, y, z, 505, 0.04));
  for (const dir of [-1, 1]) horn(c, curve((t) => [dir * (3 + t * 7 - t * t * 3), 0, 12 + t * 7 + t * t * 5], 14), 2.4, 0.6, CLAW, { ridges: 4 });
  horn(c, curve((t) => [-3 - Math.sin(t * Math.PI) * 5, 0, 11 - t * 18], 20), 1.5, 0.7, CLAW, { ridges: 2 });
  const bend = (t) => 9 * t ** 2;
  sweep(c, {
    z0: 15, z1: 95,
    right: (t) => 5.5 * (1 - t ** 2.1) + 0.4,
    left: (t) => 3.2 * (1 - t ** 1.4) + 0.3,
    bend,
    thick: (t) => Math.round(lerp(5, 2, t)),
    paint: (p) => (p.side < 0 && p.u > 0.55 ? J(mix(P.iceHi, P.furWhite, 0.5), p.x, p.y, p.z, 506, 0.03) : fangPaint(p)),
  });
  for (const side of [-1, 1]) crystal(c, [side * 7, 0, 16], [side, 0, 1], 6, 2, ICE);
  gem(c, 0, 12, 3, { core: P.glowHi, mid: P.glow, rim: P.iceDeep, glint: 0xffffff }, { bezel: P.trim });
  // Rime along the spine.
  crust(c, curve((t) => [Math.round(bend(t) - 3.2 * (1 - t ** 1.4)), 2, 18 + t * 64], 64), 7, 3.2, 507);
  return c.done();
}

/**
 * Glacierfall: a slab split from the glacier, cut in broad facets with a crack of cold light run through it.
 * Yeti fangs are frozen into the cutting edge, great claws hook out of a fur ruff for a guard, and the tip is
 * left the way the ice broke.
 */
function frostGreatsword(K) {
  const c = K.ctx();
  const G = HILT.guard + 2;
  const GLACIER = { deep: 0x0c2042, mid: 0x144872, pale: 0x3090ac, lit: 0x64eafa };
  const TALON = { root: 0x2c4868, body: 0x56799e, tip: P.clawTip };
  spiralGrip(K, c, HILT.grip0, HILT.grip1, 2.3, P.leather, P.leatherLo, P.trimLo);
  K.rod(c, HILT.riser, HILT.riser + 1, 2.75, (x, y, z) => J(z === HILT.riser ? P.trimLo : P.trim, x, y, z, 520, 0.04));
  // Pommel: two claws closed on a shard of the glacier's heart.
  for (const dir of [-1, 1]) horn(c, curve((t) => [dir * (1.4 + 3.6 * Math.sin(t * 2.3)), 0, HILT.pommel + 0.5 - t * 8.5], 11), 2, 0.5, TALON, { ridges: 3 });
  crystal(c, [0, 0, HILT.pommel - 3.6], [0, 0, 1], 5.2, 2.1, ICE);
  // Guard: a collar under a ruff of fur, a claw hooking out of it on either side, an ice gem at its heart.
  emboss(c, shape([-6, 5, HILT.guard - 1, G + 5], any(rect(0, G, 4.6, 2.6, 0.9), poly([[-3.6, G], [3.6, G], [2.2, G + 5], [-2.2, G + 5]]))), {
    layers: (p) => (p.d < 0.9 ? 6 : 8),
    paint: (p) => J(p.d < 0.9 ? P.trim : p.pz > G + 2.4 ? P.trimLo : mix(P.trimLo, P.skinDark, 0.5), p.x, p.y, p.z, 521, 0.04),
  });
  for (const dir of [-1, 1]) horn(c, curve((t) => [dir * (3 + t * 13.5 - t * t * 2.5), 0, G - 0.6 + t * 3.5 + t * t * 10], 21), 3, 0.6, TALON, { ridges: 5 });
  furRing(c, HILT.guard, 3.4, 4.4, [P.furLo, mix(P.furLo, P.fur, 0.5), P.fur, P.furHi], 522, 1.15, 0.7);
  gem(c, 0, G, 2.1, { core: P.glowHi, mid: P.glow, rim: P.iceDeep, glint: 0xffffff }, { bezel: P.trim });

  const z0 = HILT.blade + 3;
  const z1 = 124;
  const right = prof([0, 3], [0.045, 7.6], [0.7, 8.6], [0.85, 7], [0.93, 4.4], [1, 0.5]);
  const left = prof([0, 3], [0.045, 6.4], [0.62, 7], [0.8, 6.6], [0.815, 2.4], [0.9, 1.6], [1, 0.2]);
  const bend = (t) => -2.2 * t;
  const cells = outline({ z0, z1, right, left, bend });
  // Fangs frozen into the edge, great and small by turns.
  const roots = [];
  for (let i = 0, z = z0 + 11; z <= z0 + 82; z += 8.6, i++) {
    const t = (z - z0) / (z1 - z0);
    const x = bend(t) + right(t) - 0.9;
    roots.push([x, z]);
    tooth(cells, x, z, [1, 0.5], i % 2 ? 4.6 : 7.6, i % 2 ? 4.2 : 5.6, 'fang');
  }
  // The crack: a jagged run of light up the heart of the slab, with short splits off its corners.
  const tri = (v) => Math.abs((((v % 2) + 2) % 2) - 1) * 2 - 1;
  const lit = new Set();
  const mark = (x, z) => lit.add(Math.round(x) * 1000 + Math.round(z));
  for (let z = z0 + 7; z <= z0 + 84; z++) {
    const t = (z - z0) / (z1 - z0);
    const x = bend(t) + 2.6 * tri((z - z0) / 11);
    mark(x, z);
    if ((z - z0) % 22 === 11) for (let k = 1; k <= 4; k++) mark(x + (((z - z0) / 22) & 1 ? -k : k), z + k * 0.75);
  }
  const nearCrack = (x, z) => lit.has((x - 1) * 1000 + z) || lit.has((x + 1) * 1000 + z) || lit.has(x * 1000 + z + 1) || lit.has(x * 1000 + z - 1);
  emboss(c, cells, {
    layers: (p) => (p.tag ? (p.d < 0.9 ? 2 : 4) : p.d < 1.1 ? 2 : p.d < 2.6 ? 4 : p.d < 4.4 ? 6 : 8),
    paint: (p) => {
      const { x, y, z, d, side } = p;
      if (p.tag) return J(p.k > 0.62 ? 0xfffaf0 : mix(0xb6a374, 0xdccfa6, p.k / 0.62), x, y, z, 523, 0.03);
      if (d < 1.1) return J(P.iceHi, x, y, z, 524, 0.02);
      if (lit.has(x * 1000 + z)) return p.top || p.bot ? { c: (x + z) % 4 === 0 ? P.glowHi : P.glow, g: true } : GLACIER.lit;
      // Frost gathers round the root of every fang, and the crack lights the ice beside it.
      for (const [rx, rz] of roots) if (Math.hypot(x + 0.5 - rx, z + 0.5 - rz) < 2.5) return J(P.furWhite, x, y, z, 525, 0.03);
      if (nearCrack(x, z)) return J(GLACIER.pale, x, y, z, 526, 0.03);
      if (side > 0 && d < 2.6) return J(GLACIER.lit, x, y, z, 527, 0.03);
      // The back is furred with rime that thins toward the heart of the slab.
      if (side < 0 && d < 4.6 && hash3(x, 1, z, 530) > (d - 1.1) / 3.5) return J(d < 2.4 ? P.furWhite : GLACIER.lit, x, y, z, 531, 0.03);
      // Broad cut facets, each its own depth of blue.
      const h = hash3(Math.floor((z + x * 1.6 + 400) / 19), Math.floor((z - x * 1.6 + 400) / 15), 0, 528);
      return J(h < 0.34 ? GLACIER.deep : h < 0.74 ? GLACIER.mid : GLACIER.pale, x, y, z, 529, 0.025);
    },
  });
  // Ice still growing off the back near the guard.
  for (const [x, z, l] of [[-6.4, z0 + 7, 5], [-7.4, z0 + 14, 6.6], [-7.2, z0 + 23, 4.4]]) crystal(c, [x, 0, z], [-0.75, 0, 0.66], l, l * 0.34, ICE);
  return c.done();
}

function frostDual(K) {
  const c = K.ctx();
  furGrip(K, c, -4, 8, 1.8);
  clawPommel(c, -5);
  K.rod(c, 9, 11, 3, (x, y, z) => J(P.trimLo, x, y, z, 510, 0.04));
  const end = pathBlade(c, {
    x0: 0, z0: 11, a0: -0.1, len: 56, turn: 1.5, side: -1,
    thick: (f) => Math.round(lerp(4, 2, f)),
    width: (f) => 5 * Math.sin(Math.PI * Math.min(1, f * 1.1 + 0.05)) ** 0.7 * (1 - f ** 3) + 0.5,
    paint: fangPaint,
  });
  void end;
  // Frost crusting the back of the hook.
  const spine = [];
  let x = 0;
  let z = 11;
  let a = -0.1;
  for (let s = 0; s < 46; s += 1) {
    spine.push([Math.round(x + 1), 1, Math.round(z)]);
    x += Math.sin(a);
    z += Math.cos(a);
    a += 1.5 / 56;
  }
  crust(c, spine, 5, 3, 511);
  for (const side of [-1, 1]) crystal(c, [side * 4, 0, 11], [side, 0, 0.6], 5, 2.2, ICE);
  K.ringAt(c, 9, 3.3, P.trim, 1);
  return c.done();
}

function frostHammer(K) {
  const c = K.ctx();
  K.haft(c, K.THEMES.frost, -14, 60, 2, P.leather, 0);
  spiralGrip(K, c, -12, 26, 2.3, P.leather, P.leatherLo, P.trimLo);
  furRing(c, 27, 2.8, 4, FUR, 512, 1.1, 0.5);
  clawPommel(c, -15);
  // Packed rime fur and ice: a lumpy boulder.
  for (let z = 48; z <= 86; z++)
    for (let y = -11; y <= 11; y++)
      for (let x = -12; x <= 12; x++) {
        const nx = (x + 0.5) / 11.5;
        const ny = (y + 0.5) / 10;
        const nz = (z - 67) / 17;
        const n = 0.82 + 0.3 * (hash3(Math.floor(x / 3), Math.floor(y / 3), Math.floor(z / 3), 513) - 0.5);
        if (nx * nx + ny * ny + nz * nz > n) continue;
        const h = hash3(x >> 1, y >> 1, z >> 1, 514);
        const col = h < 0.18 ? P.ice : h < 0.26 ? P.iceDeep : FUR[Math.floor(hash3(x, y, z, 515) * 4)];
        c.set(x, y, z, J(col, x, y, z, 516, 0.05));
      }
  // Frost spikes on every face.
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0.7, 0.7, 0.3], [-0.7, 0.7, -0.3], [0.7, -0.7, -0.3], [-0.7, -0.7, 0.3], [0.6, 0, 0.8], [-0.6, 0, 0.8], [0, 0.6, -0.8], [0, -0.6, 0.8]];
  dirs.forEach((d, i) => {
    const l = Math.hypot(...d);
    const u = d.map((v) => v / l);
    const len = i < 2 ? 12 : 8;
    crystal(c, [u[0] * 11, u[1] * 9.5, 67 + u[2] * 15], u, len, len * 0.38, ICE);
  });
  crystal(c, [0, 0, 88], [0, 0, 1], 12, 4, ICE, { sides: 6 });
  return c.done();
}

function frostSpear(K) {
  const c = K.ctx();
  K.haft(c, K.THEMES.frost, -30, 104, 2, P.leather, 0);
  spiralGrip(K, c, -6, 30, 2.25, P.leather, P.leatherLo, P.trimLo);
  for (const z of [52, 74, 94]) {
    K.ringAt(c, z, 3.2, P.trim, 1);
    K.ringAt(c, z + 2, 2.8, P.ice, 1);
  }
  for (const s of [-1, 1]) crystal(c, [s * 5, 0, 115], [s * 0.3, 0, 1], 11, 2.3, ICE);
  crystal(c, [0, 0, -32], [0, 0, 1], 6, 2.4, ICE);
  // Fur tuft at the collar, fang barbs, then a long icicle head.
  K.rod(c, 98, 104, 3.2, (x, y, z) => J(z === 101 ? P.trim : P.trimLo, x, y, z, 517, 0.04));
  furRing(c, 99, 3.4, 7, FUR, 518, 1.4, 1.1);
  for (const dir of [-1, 1]) horn(c, curve((t) => [dir * (3 + t * 5), 0, 106 - t * 9 + t * t * 2], 11), 2.2, 0.5, FANG, { ridges: 3 });
  crystal(c, [0, 0, 128], [0, 0, 1], 25, 6, ICE, { sides: 6 });
  for (const [x, y, z, l] of [[-4, 1, 112, 6], [4, -1, 116, 5], [1, 4, 110, 4]]) crystal(c, [x, y, z], [x * 0.15, y * 0.15, 1], l, 1.6, ICE);
  return c.done();
}

/**
 * Frostheart War Staff: three great claws close on the frostheart, a cluster of cut glacier ice with a ring of
 * shards adrift round it. Fur at the collar, sinew lashings, fangs on cords and icicles hanging off it all.
 */
function frostStaff(K) {
  const c = K.ctx();
  const CUT = { hi: 0xf2fdff, mid: 0x27d6f5, lo: 0x193570, edge: 0xffffff };
  const icicle = (x, y, z, l, r = 1.1) => tube(c, curve((t) => [x, y, z - t * l], l), (t) => lerp(r, 0.35, t), (t, d, xx, yy, zz) => J(t > 0.7 ? P.iceHi : t < 0.2 ? P.iceDeep : P.ice, xx, yy, zz, 525, 0.03));
  clawPommel(c, -15);
  shaft(c, -14, 86, prof([0, 2], [0.86, 2], [1, 2.9]), wood(P.leather, 519));
  staffGrip(c, { wrap: wraps.cross(P.leatherHi, P.leatherLo, 6, 518), ferrule: P.trimLo, riser: P.trim });
  // Sinew lashings, each under a ruff of fur, with a fang swinging from the upper one.
  for (const z of [44, 64]) {
    shaft(c, z - 5, z - 1, 2.35, (x, y, zz, ang) => J(Math.floor(zz + ang * 1.2) & 1 ? P.fang : P.fangLo, x, y, zz, 517, 0.04));
    furRing(c, z, 2.7, 4.5, FUR, 519 + z, 1, 0.5);
  }
  for (const [x, y, l] of [[3, 0, 5], [-4, 1, 7], [0, -4, 4]]) {
    dangle(c, [x, y, 59], l, P.leatherLo, (cc, cx, cy, cz) => tube(cc, curve((t) => [cx + 0.5, cy + 0.5, cz - t * 5], 5), (t) => lerp(1.25, 0.4, t), (t, d, xx, yy, zz) => J(t > 0.6 ? 0xffffff : t < 0.15 ? P.fangLo : P.fang, xx, yy, zz, 516, 0.03)));
  }
  // Socket: a trim cup, a heavy ruff, icicles hanging from it.
  shaft(c, 83, 91, prof([0, 3], [0.4, 3.5], [1, 4.5]), (x, y, z) => J(z === 87 || z === 91 ? P.trim : P.trimLo, x, y, z, 520, 0.04));
  furRing(c, 85, 4, 8, FUR, 521, 1.6, 1);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2;
    icicle(Math.cos(a) * 5.2, Math.sin(a) * 5.2, 82, 4 + hash3(i, 0, 0, 526) * 5);
  }
  // Three great claws cradling the frostheart, rimed where the cold bites.
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.52;
    const R = (t) => 3.4 + Math.sin(t * 2.45) * 11.2;
    horn(c, curve((t) => [Math.cos(a) * R(t), Math.sin(a) * R(t), 90 + t * 33], 40), 3.3, 0.6, CLAW, { ridges: 6, seed: 527 });
    // A knuckle of ice where each claw leaves the socket.
    cutGem(c, [Math.cos(a) * 6, Math.sin(a) * 6, 93], [Math.cos(a), Math.sin(a), 0.5], 7, 2.2, CUT, { sides: 4, seed: 528 + i });
  }
  // The frostheart: one tall cut crystal and a cluster of lesser ones grown from its foot.
  cutGem(c, [0, 0, 110], [0, 0, 1], 28, 8, CUT, { sides: 6, waist: 0.36, seed: 531 });
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.52 + 1.047;
    cutGem(c, [Math.cos(a) * 4.6, Math.sin(a) * 4.6, 103], [Math.cos(a) * 0.55, Math.sin(a) * 0.55, 1], 15, 3, CUT, { sides: 6, waist: 0.4, edges: false, seed: 532 + i });
  }
  // A ring of shards adrift round it.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const rr = 13.5 + (i & 1) * 1.5;
    cutGem(c, [Math.cos(a) * rr, Math.sin(a) * rr, 112 + Math.sin(i * 2.3) * 5], [Math.cos(a) * 0.35, Math.sin(a) * 0.35, 1], 5 + (i % 3) * 1.5, 1.5, CUT, { sides: 4, waist: 0.45, seed: 536 + i });
  }
  motes(c, [0, 0, 114], 9, 15, 14, [P.glowHi, P.glow, 0xffffff], 546, 0.5);
  rime(c, (x, y, z) => z > 30 && z < 82, [P.furWhite, P.iceHi], { chance: 0.1, seed: 547 });
  return c.done();
}

function frostWand(K) {
  const c = K.ctx();
  K.rod(c, -6, 20, 2, (x, y, z) => J(FUR[(Math.floor(z / 2) + x + y) & 3], x, y, z, 522, 0.05));
  furRing(c, 4, 2, 3, FUR, 523, 0.8, 0.3);
  furRing(c, 21, 2.6, 5, FUR, 524, 1.1, 0.7);
  clawPommel(c, -7);
  for (let a = 0; a < 3; a++) {
    const ang = a * 2.094 + 1.1;
    horn(c, curve((t) => [Math.cos(ang) * (2.5 + Math.sin(t * 2.5) * 4), Math.sin(ang) * (2.5 + Math.sin(t * 2.5) * 4), 22 + t * 14], 16), 1.6, 0.4, CLAW, { ridges: 3 });
  }
  for (const z of [6, 18, 24]) K.ringAt(c, z, 3.1, P.trim, 1);
  for (const s of [-1, 1]) crystal(c, [s * 5, 0, 38], [s * 0.4, 0, 1], 8, 1.8, ICE);
  crystal(c, [0, 0, 44], [0, 0, 1], 16, 4.2, ICE, { sides: 6 });
  for (const [x, y, z] of [[-6, 2, 52], [6, -2, 48], [1, 6, 58]]) crystal(c, [x, y, z], [x * 0.12, y * 0.12, 1], 3, 1.2, ICE);
  return c.done();
}

/** Hide and claw, strung with frozen sinew, icicles hanging off the limbs. */
function frostShortbow(K) {
  const L = 32;
  const limbZ = (a) => -Math.round(15 * a ** 1.5) + (a > 0.8 ? Math.round(((a - 0.8) / 0.2) ** 1.2 * 6) : 0);
  return bowShape(K, {
    L,
    grip: 5,
    limb: (a, g) => ({ z: limbZ(a), hw: g ? 3 : a < 0.6 ? 2.4 : 1.8, dz: g ? 4 : 3 }),
    paint: ({ a, x, y, z, grip }) => {
      if (grip) return J(FUR[(Math.abs(y) + x) & 3], x, y, z, 525, 0.05);
      if (Math.abs(y) % 7 === 0) return P.trim;
      if (z >= limbZ(a) + 1) return P.ice;
      if (Math.abs(y) % 6 === 0) return J(P.leatherLo, x, y, z, 526, 0.04);
      return J(a > 0.7 ? P.hide : P.leather, x, y, z, 527, 0.05);
    },
    tips: (c, dir, y, z) => horn(c, curve((t) => [0, y + dir * (t * 8), z + 1 + t * 3 + t * t * 4], 10), 2.1, 0.5, CLAW, { ridges: 3 }),
    decor: (c) => {
      for (const dir of [-1, 1]) for (let k = 9; k <= 27; k += 6) crystal(c, [0, dir * k, limbZ(k / L) + 2], [0, -dir * 0.2, 1], 5.5, 1.6, ICE);
      crystal(c, [0, 0, 4], [0, 0, 1], 3, 1.6, ICE);
    },
    string: { color: P.iceHi, glow: true },
  });
}

/** Two great claws lashed to a hide grip. */
function frostLongbow(K) {
  const L = 44;
  const limbZ = (a) => -Math.round(20 * a ** 1.5) + (a > 0.75 ? Math.round(((a - 0.75) / 0.25) ** 1.5 * 10) : 0);
  return bowShape(K, {
    L,
    grip: 7,
    limb: (a, g) => ({ z: limbZ(a), hw: g ? 3 : Math.max(1.2, 3.4 * (1 - a) + 0.6), dz: g ? 4 : Math.max(2, Math.round(6 * (1 - a) + 1)) }),
    paint: ({ a, x, y, z, k, dz, grip }) => {
      if (grip) return Math.abs(y) % 4 === 0 ? J(P.leatherLo, x, y, z, 529, 0.04) : J(P.hide, x, y, z, 530, 0.05);
      if (Math.abs(y) % 11 < 2) return P.trim;
      if (k === 1) return P.iceDeep;
      if (a < 0.24 && Math.abs(y) % 3 === 0) return J(P.leather, x, y, z, 531, 0.04);
      const col = a > 0.85 ? P.clawTip : mix(P.clawDark, P.claw, Math.min(1, a * 1.6));
      return J(shade(col, k === dz - 1 ? 1.08 : k === 0 ? 0.86 : 1), x, y, z, 532, 0.03);
    },
    decor: (c) => {
      for (const dir of [-1, 1]) {
        for (let k = 10; k <= 30; k += 5) crystal(c, [0, dir * k, limbZ(k / L) - 3], [0, dir * 0.3, -1], 5, 1.7, ICE);
      }
      crystal(c, [0, 0, 4], [0, 0, 1], 3.4, 1.8, ICE);
      for (const y of [-9, 8]) for (let x = -3; x <= 2; x++) for (let z = -2; z <= 2; z++) c.set(x, y, z, J(FUR[(x + z) & 3], x, y, z, 534, 0.05));
    },
    string: { color: P.iceHi, glow: true },
  });
}

/** Fur-stocked crossbow with claw prod arms and a frost-shard bolt. */
function frostCrossbow(K) {
  return crossbowShape(K, {
    span: 25,
    stock: (x, y, z, pistol) => {
      if (pistol) return J(P.leather, x, y, z, 535, 0.05);
      if (z < 14) return J(FUR[(Math.floor(z / 2) + x + y) & 3], x, y, z, 536, 0.05);
      return y >= 2 ? J(P.leatherHi, x, y, z, 537, 0.05) : J(FUR[(Math.floor(z / 3) + x) & 3], x, y, z, 538, 0.05);
    },
    prod: (a) => ({ z: 60 - 6 * a + (a > 0.6 ? ((a - 0.6) / 0.4) ** 1.6 * 9 : 0), th: Math.max(2, Math.round(6 * (1 - a) + 1)) }),
    prodPaint: ({ a, x, y, z }) => J(a > 0.88 ? P.clawTip : mix(P.clawDark, P.claw, Math.min(1, a * 1.5)), x, y, z, 539, 0.03),
    stringCol: P.iceHi,
    stringGlow: true,
    rail: (c) => {
      for (let z = 22; z <= 52; z++) for (const x of [-1, 0]) c.set(x, 3, z, J(P.trimLo, x, z, 0, 540, 0.04));
      crystal(c, [0, 4, 46], [0, 0, 1], 18, 1.8, ICE, { sides: 6 });
    },
    decor: (c) => {
      for (let x = -5; x <= 4; x++) for (let y = -3; y <= 3; y++) for (let z = 57; z <= 63; z++) {
        if (y < -1 && Math.abs(x + 0.5) > 2.6) continue;
        c.set(x, y, z, J(Math.abs(x + 0.5) > 3.5 ? P.trim : P.trimLo, x, y, z, 541, 0.04));
      }
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        crystal(c, [s * (7 + i * 5), 0, 61 - i], [s * 0.5, 0, 1], 9 - i, 2.4, ICE);
      }
      for (const z of [8, 30, 50]) furRing(c, z, 2.4, 4, FUR, 542 + z, 0.8, 0.4);
      crystal(c, [0, 0, -12], [0, 0, -1], 4, 2.2, ICE);
    },
  });
}

/** Great ice claw on a fur-bound haft, a frostheart glowing at the joint. */
function frostScythe(K) {
  const c = K.ctx();
  K.haft(c, K.THEMES.frost, -14, 90, 2, P.leather, 0);
  spiralGrip(K, c, -10, 22, 2.2, P.leather, P.leatherLo, P.trimLo);
  for (const z of [24, 40, 56]) furRing(c, z, 2.4, 4, FUR, 543 + z, 0.9, 0.4);
  clawPommel(c, -15);
  K.rod(c, 84, 96, 3.6, (x, y, z) => J(z === 90 ? P.trim : P.trimLo, x, y, z, 544, 0.04));
  furRing(c, 85, 3.8, 6, FUR, 545, 1.4, 0.9);
  crystal(c, [0, 0, 97], [0, 0, 1], 5, 3.4, ICE, { sides: 6 });
  pathBlade(c, {
    x0: -2, z0: 93, a0: -1.2, len: 58, turn: -1.7, side: -1,
    thick: (f) => Math.round(lerp(6, 2, f)),
    width: (f) => 13 * (1 - f ** 1.1) + 0.6,
    paint: (p) => (p.u < 0.18 ? J(P.clawDark, p.x, p.y, p.z, 546, 0.04) : ice(p, { core: 0 })),
  });
  for (let i = 0; i < 4; i++) crystal(c, [4 + i * 3, 0, 93 - i], [1, 0, 0.6 - i * 0.4], 8 - i, 2.6, ICE);
  for (const z of [81, 89]) K.ringAt(c, z, 4, P.trim, 1);
  rime(c, (x, y, z, col) => z > 80 && x < -4 && col === P.clawDark, [P.furWhite, P.iceHi], { chance: 0.4, seed: 547 });
  return c.done();
}

export function frostWeapons(K) {
  return {
    yetisword: () => frostSword(K),
    yetigreatsword: () => frostGreatsword(K),
    yetidual: () => frostDual(K),
    yetihammer: () => frostHammer(K),
    yetispear: () => frostSpear(K),
    yetistaff: () => frostStaff(K),
    yetiwand: () => frostWand(K),
    yetishortbow: () => frostShortbow(K),
    yetilongbow: () => frostLongbow(K),
    yeticrossbow: () => frostCrossbow(K),
    yetiscythe: () => frostScythe(K),
  };
}

