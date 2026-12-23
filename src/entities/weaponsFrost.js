/**
 * Snow Yeti weapons: faceted glacier ice with a cold light in its core,
 * cream yeti fangs, great blue claws, shaggy rime fur and hide lashings.
 * Everything is crusted with frost.
 */
import { YETI as P } from '../data/yeti.js';
import { J, lerp, mix, hash3, curve, tube, horn, crystal, furRing, rime, spiralGrip } from './monsterKit.js';
import { HILT, prof, outline, shape, tooth, emboss, rect, poly, any, gem, wraps } from './greatswordKit.js';
import { shaft, wood, staffGrip, cutGem, dangle, motes } from './staffKit.js';

const FUR = [P.furLo, P.fur, P.furHi, P.furWhite];
const ICE = { core: P.glowHi, mid: P.glow, skin: P.ice };
const CLAW = { root: P.clawDark, body: P.claw, tip: P.clawTip };

function clawPommel(c, z) {
  for (const dir of [-1, 1]) horn(c, curve((t) => [dir * (1 + t * 3), 0, z - t * 6 + t * t * 2], 7), 1.8, 0.5, CLAW, { ridges: 3 });
  crystal(c, [0, 0, z - 2], [0, 0, 1], 3, 1.6, ICE);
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

export function frostWeapons(K) {
  return {
    yetigreatsword: () => frostGreatsword(K),
    yetistaff: () => frostStaff(K),
  };
}

