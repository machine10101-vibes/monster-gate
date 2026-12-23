/**
 * Two-handed war hammers of the six great monsters, each sculpted from the beast it is forged from rather than
 * from a shared block-head template:
 *
 *  budgemaul_twohand    Green Budge Dragon: the dragon's own skull, snout for a striking face, horns swept back.
 *  darkhammer_twohand   Darksycle Dragon: a dusk-bone anvil backed by a great down-hooked scythe horn under a bat wing.
 *  yetihammer_twohand   Snow Yeti: a hexagonal block of glacier ice gripped in yeti claws, shards above, fangs below.
 *  volchammer_twohand   Volcanum: a bundle of basalt columns round a molten core, back spires above, lava dripping below.
 *  grandhammer_twohand  Grandiose: a tide-scale drum with an abyssal pearl in each face under a spined sail fin.
 *  varkhammer_twohand   Varkarn: the Colossus's domed carapace, gold banded, with both tusks curving out and up.
 *  morrowhammer_twohand Morrowgaunt: the Barrow Stag's skull, bronze banded, with its crown of antlers and a lantern.
 *
 * Conventions match the other held weapons: grip at the origin, haft along +z, the head's profile drawn in the
 * x-z plane (striking faces toward +x / -x). They are sculpted at a finer voxel than the old template (SCALE) and
 * come out the same length in the hand. Only K.ctx, K.rod, K.ball, K.ringAt and K.WEAPON_SIZE are used from the kit.
 */
import { BUDGE } from '../data/budge.js';
import { DARK } from '../data/darksycle.js';
import { YETI } from '../data/yeti.js';
import { VOLC } from '../data/volcanum.js';
import { VARK } from '../data/varkarn.js';
import { TIDE } from './weaponsGrand.js';
import { chitin, rubyEye, V_TUSK, V_CRYSTAL, V_FUR } from './weaponsVark.js';
import { MORROW } from '../data/morrowgaunt.js';
import { antler, bronze, lantern, M_FIRE } from './weaponsMorrow.js';
import { J, lerp, shade, mix, hash3, sweep, curve, tube, horn, crystal, furRing, eyeGem, scaleCol, scaleGrip, spiralGrip, pathBlade, batWing, rune, veins, rime, ridge } from './monsterKit.js';

/** Voxel size relative to WEAPON_SIZE: finer than the old 1.25 template, same length in the hand. */
const SCALE = 0.85;
/** No spikes, fins or fur below this z: the two hands hold the haft from the origin up to here. */
const GRIP_TOP = 38;

const put = (c, x, y, z, v) => {
  if (v == null) return;
  if (typeof v === 'object') c.set(x, y, z, v.c, !!v.g);
  else c.set(x, y, z, v);
};

/** Fill a box from an implicit function of the voxel centre: fn(px, py, pz, x, y, z) -> colour, { c, g } or null. */
function solid(c, [x0, x1, y0, y1, z0, z1], fn) {
  for (let z = z0; z <= z1; z++)
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) put(c, x, y, z, fn(x + 0.5, y + 0.5, z + 0.5, x, y, z));
}

const finish = (K, c) => ({ ...c.done(), size: K.WEAPON_SIZE * SCALE });

/** The heads are sculpted round z ~107 and then set down this far onto a shorter haft. */
const DROP = -14;
/** A view of the canvas shifted along z. */
const lift = (c, dz) => ({
  set: (x, y, z, col, g) => c.set(x, y, z + dz, col, g),
  has: (x, y, z) => c.has(x, y, z + dz),
  get: (x, y, z) => c.get(x, y, z + dz),
  clear: (x, y, z) => c.clear(x, y, z + dz),
  each: (fn) => c.each((x, y, z, col, g) => fn(x, y, z - dz, col, g)),
});

/**
 * A flat fin in the x-z plane: bony rays fanning from a root with a scalloped membrane between them.
 * rays: [[angle, length], ...] in rising angle (0 = +z, positive toward +x).
 */
function fan(c, x0, z0, rays, o) {
  const { r0 = 0, ys = [0], spine = 3, cols, rayR = 1.3, seed = 880, vein = 5 } = o;
  const amin = rays[0][0];
  const amax = rays[rays.length - 1][0];
  const mid = (amin + amax) / 2;
  const R = Math.max(...rays.map((r) => r[1]));
  for (let z = Math.floor(z0 - R); z <= z0 + R; z++)
    for (let x = Math.floor(x0 - R); x <= x0 + R; x++) {
      const dx = x + 0.5 - x0;
      const dz = z + 0.5 - z0;
      const rho = Math.hypot(dx, dz);
      if (rho < r0 || rho > R) continue;
      let d = Math.atan2(dx, dz) - mid;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const th = mid + d;
      if (th < amin || th > amax) continue;
      let i = 0;
      while (i < rays.length - 2 && th > rays[i + 1][0]) i++;
      const v = (th - rays[i][0]) / (rays[i + 1][0] - rays[i][0]);
      const lim = lerp(rays[i][1], rays[i + 1][1], v) * (1 - 0.17 * Math.sin(v * Math.PI));
      if (rho > lim) continue;
      const edge = rho > lim - 1.3;
      const vn = vein && Math.floor(rho + Math.abs(v - 0.5) * 4) % vein === 0;
      const col = edge ? cols.edge : vn ? cols.vein : J(mix(cols.body, cols.hi, (rho / lim) ** 2 * 0.8), x, 0, z, seed, 0.05);
      for (const y of ys) c.set(x, y, z, col);
    }
  const yc = (ys[0] + ys[ys.length - 1] + 1) / 2;
  for (const [a, l] of rays) {
    const L = l + spine;
    tube(c, curve((t) => [x0 + Math.sin(a) * lerp(r0, L, t), yc, z0 + Math.cos(a) * lerp(r0, L, t)], L), (t) => lerp(rayR, 0.55, t), (t, d, x, y, z) => J(t > 0.88 ? cols.tip : (Math.floor(t * L) & 3) === 3 ? cols.boneLo : cols.bone, x, y, z, seed + 1, 0.03));
  }
}

/** A plain haft: a round rod of grained wood, bone or stone. */
function plainRod(K, c, z0, z1, r, col, seed = 881) {
  K.rod(c, z0, z1, r, (x, y, z) => J(shade(col, (x + y > 0 ? 1.06 : 0.94) * (((z >> 2) & 1) ? 1 : 0.94)), x, y, z, seed, 0.05));
}

/* ------------------------------------------------------------------ */
/* Green Budge Dragon                                                 */
/* ------------------------------------------------------------------ */

const B = BUDGE;
const B_HORN = { root: shade(B.hornDark, 0.7), body: mix(B.horn, B.hornDark, 0.35), tip: B.tooth };
const B_CLAW = { root: B.hornDark, body: B.claw, tip: 0xffffff };

/**
 * Dragonskull Maul: the Budge Dragon's head on a haft. The gold-capped snout is the striking face, the jaws are
 * clenched on a throat full of ember, and the two great ridged horns sweep back and up behind the skull.
 */
function budgeHammer(K) {
  const c = K.ctx();
  const h = lift(c, DROP);
  plainRod(K, c, -10, 80, 2.3, 0x5a3c24);
  scaleGrip(K, c, -8, GRIP_TOP, 2.8, [B.scaleLo, B.scale, B.scaleHi], B.bellyDark);
  // The upper haft is sleeved in tail hide with a row of small dorsal spines down the back.
  K.rod(c, 46, 76, 2.9, (x, y, z) => scaleCol(B.scaleLo, B.scale, B.scaleHi, x + 3, y + 3, z, 3, 882));
  for (const z of [44, 45, 61, 76, 77]) K.ringAt(c, z, 3, z === 61 ? B.belly : B.bellyDark, z);
  for (const z of [49, 54, 64, 69]) horn(c, curve((t) => [-3 - t * 4, 0, z + t * 3.5], 6), 1.5, 0.4, B_HORN, { ridges: 2, seed: 883 });
  // Pommel: the spade of the dragon's tail.
  sweep(c, {
    z0: -26, z1: -9, thick: 4,
    right: (t) => (t < 0.5 ? 7 * (t / 0.5) ** 0.75 : lerp(7, 2.2, ((t - 0.5) / 0.5) ** 0.6)),
    left: (t) => (t < 0.5 ? 7 * (t / 0.5) ** 0.75 : lerp(7, 2.2, ((t - 0.5) / 0.5) ** 0.6)),
    paint: ({ ed, u, x, y, z }) => (ed < 1.2 ? J(B.horn, x, y, z, 884, 0.03) : u < 0.2 ? J(B.scaleHi, x, y, z, 885, 0.04) : scaleCol(B.scaleLo, B.scale, B.scaleHi, x + 9, y, z + 30, 3, 886)),
  });
  K.ringAt(c, -9, 3, B.bellyDark, 1);

  // The skull, facing +x.
  const top = (t) => lerp(117, 111, t ** 0.85);
  // Sculpted in skull units and blown up by BK round the socket, so it is a head fit for two hands.
  const BK = 1.2;
  const at = (x, y, z) => [x * BK, y * BK, 96 + (z - 96) * BK];
  solid(h, [-20, 39, -14, 13, 91, 126], (wx, wy, wz, x, y, z) => {
    const px = wx / BK;
    const py = wy / BK;
    const pz = 96 + (wz - 96) / BK;
    const qx = Math.floor(px);
    const qy = Math.floor(py);
    const ay = Math.abs(py);
    const green = () => scaleCol(B.scaleLo, B.scale, B.scaleHi, x + 20, y + 12, z, 3, 887);
    // Clenched teeth and the ember in the throat show between the jaws.
    if (px > 3 && px < 31 && pz > 100 && pz < 103) {
      const t = (px - 4) / 28;
      const hy = lerp(8.6, 5.6, t ** 1.2);
      if (ay <= hy - 1.6 || (px > 29 && ay < hy - 0.4)) {
        if (px > 29) {
          // Front teeth across the bite.
          const m = ((qy % 3) + 3) % 3;
          return m === 0 ? null : J(B.tooth, x, y, z, 888, 0.02);
        }
        return px < 16 ? { c: hash3(x, y, z, 889) < 0.3 ? 0xffd070 : B.ember, g: true } : J(B.mouth, x, y, z, 890, 0.05);
      }
      if (ay <= hy && px > 7) {
        const m = ((qx % 4) + 4) % 4;
        if (m === 0 && pz >= 101) return J(B.tooth, x, y, z, 888, 0.02);
        if (m === 2 && pz < 102) return J(B.tooth, x, y, z, 888, 0.02);
        if (m === 1 && pz >= 102) return J(B.tooth, x, y, z, 888, 0.02);
        if (m === 3 && pz < 101) return J(B.tooth, x, y, z, 888, 0.02);
        return null;
      }
    }
    // Upper jaw and snout.
    if (px > 3 && px < 32 && pz >= 103) {
      const t = (px - 4) / 28;
      const hy = lerp(8.6, 5.6, t ** 1.2);
      const zt = top(t);
      if (pz <= zt && ay <= hy * Math.sqrt(1 - ((pz - 103) / (zt - 103)) ** 2 * 0.8)) {
        if (px > 28.5) return (pz > 107 && pz < 109 && Math.abs(ay - 3) < 1) ? B.pupil : J(((qy + Math.floor(pz)) & 3) === 0 ? B.bellyDark : B.belly, x, y, z, 891, 0.04);
        if (px > 27.5) return J(B.bellyDark, x, y, z, 892, 0.04);
        if (pz < 104) return J(B.mouth, x, y, z, 890, 0.04);
        if (ay < 1.6 && pz > zt - 2.2) return J(B.scaleHi, x, y, z, 893, 0.04);
        return green();
      }
    }
    // Lower jaw, belly-gold underneath.
    if (px > -2 && px < 29 && pz <= 100) {
      const t = (px + 2) / 31;
      const zb = lerp(93.5, 97, t);
      const hy = lerp(7.8, 4.8, t);
      if (pz >= zb && ay <= hy * Math.sqrt(1 - ((100 - pz) / (100 - zb)) ** 2 * 0.75)) {
        if (px > 26) return J(B.bellyDark, x, y, z, 892, 0.04);
        if (pz < zb + 2.6 || ay < 2.4) return scaleCol(B.bellyDark, B.belly, B.belly, x + 20, y + 12, z, 3, 894);
        return green();
      }
    }
    // Cranium.
    if (((px + 2) / 12.5) ** 2 + (py / 9.6) ** 2 + ((pz - 107.5) / 10.5) ** 2 <= 1) {
      if (ay < 1.6 && pz > 113) return J(B.scaleHi, x, y, z, 893, 0.04);
      // A paler brow ridge over each eye.
      if (pz > 111.5 && pz < 113.5 && px > 0 && ay > 5) return J(B.scaleHi, x, y, z, 893, 0.04);
      if (pz < 100 && px > -6) return scaleCol(B.bellyDark, B.belly, B.belly, x + 20, y + 12, z, 3, 894);
      return green();
    }
    return null;
  });
  for (const s of [-1, 1]) {
    eyeGem(h, at(5, s * 8.7, 109), 2.7 * BK, B.eye, B.pupil, B.bellyDark);
    // The great horns, swept back and up; a shorter cheek horn under each.
    horn(h, curve((t) => at(-7 - t * 24, s * (5 + t * 6), 113 + t * t * 13 + Math.sin(t * Math.PI) * 3), 40), 4.2 * BK, 0.6, B_HORN, { ridges: 9, seed: 895 });
    horn(h, curve((t) => at(-9 - t * 15, s * (7.5 + t * 3.5), 103 - t * 3 + t * t * 6), 21), 2.7 * BK, 0.5, B_HORN, { ridges: 4, seed: 896 });
    // Canine fangs over the lower lip, and a nostril ridge.
    tube(h, curve((t) => at(24.5 + t, s * 6.1, 103 - t * 6.5), 9), (t) => lerp(1.5 * BK, 0.5, t), (t, d, x, y, z) => J(t > 0.6 ? 0xffffff : B.tooth, x, y, z, 897, 0.02));
    // Claws of the forefoot clasp the skull where the haft is socketed.
    horn(h, curve((t) => [-1 + Math.sin(t * 2.4) * 2, s * (3 + Math.sin(t * 2.2) * 6.5), 89 + t * 10], 13), 2, 0.5, B_CLAW, { ridges: 3, seed: 898 });
  }
  // A crest of small spines from the snout back over the crown.
  for (const [x, l] of [[20, 3], [14, 4], [8, 5], [1, 6], [-6, 6]]) {
    const z = x > 4 ? top((x - 4) / 28) : 117.5 - ((x + 2) / 12.5) ** 2 * 3;
    horn(h, curve((t) => at(x - t * l * 0.7, 0, z - 1 + t * l), l * BK), 1.6 * BK, 0.4, B_HORN, { ridges: 2, seed: 899 });
  }
  return finish(K, c);
}

/* ------------------------------------------------------------------ */
/* Darksycle Dragon                                                   */
/* ------------------------------------------------------------------ */

const D = DARK;
const D_GEM = { core: D.glowHi, mid: D.glow, skin: D.belly };
const D_WING = { body: D.membrane, edge: D.membraneHi, vein: shade(D.glow, 0.7), bone: D.bladeDark, claw: D.claw };
const D_HORN = { root: D.scale, body: D.bladeDark, tip: D.edge };
const D_BONE = mix(mix(D.blade, D.belly, 0.32), D.bladeDark, 0.2);

/** Dusk bone: a dark scaled spine, lilac bone, a violet light line just inside a white edge. */
function duskBone(p, spine = 0.34) {
  const { u, ed, x, y, z, top, bot } = p;
  if (ed < 1.15) return J(D.edge, x, y, z, 900, 0.02);
  if (ed < 2.3 && (top || bot)) return { c: D.glow, g: true };
  if (u < spine) return scaleCol(D.scaleLo, D.scale, D.scaleHi, x + 40, y + 6, z, 2, 901);
  return J(shade(mix(D_BONE, mix(D.blade, D.belly, 0.15), u), top ? 1.04 : 0.88), x, y, z, 902, 0.03);
}

/**
 * Duskfall Reaper-Maul: a flared anvil of dusk bone for a striking face, and behind it the Darksycle's own scythe
 * horn hooking down like a raven's beak. A gloom core burns in the caged block between them and a bat wing stands
 * folded over the top.
 */
function duskHammer(K) {
  const c = K.ctx();
  const h = lift(c, DROP - 6);
  K.rod(c, -10, 76, 2.3, (x, y, z) => J(((z >> 2) & 1) ? D.scaleLo : shade(D.scale, 0.8), x, y, z, 903, 0.05));
  scaleGrip(K, c, -8, GRIP_TOP, 2.7, [D.scaleLo, D.scale, D.scaleHi], D.trim);
  for (const z of [44, 45, 58, 72, 73]) K.ringAt(c, z, z > 70 ? 3.2 : 2.6, z === 58 ? D.belly : D.trim, z);
  // Glowing glyphs up the bare haft.
  for (const z of [51, 65]) for (const y of [2, -3]) rune(c, 0, y, z, D.glow, z + y);
  // Pommel: a small crescent of the same bone round a gloom shard.
  K.ball(c, 0, 0, -11, 3, (x, y, z) => J(D.trim, x, y, z, 904, 0.04));
  pathBlade(c, { x0: 0, z0: -12, a0: Math.PI * 0.8, len: 13, turn: -1.9, side: -1, thick: 2, width: (f) => 3.2 * Math.sin(Math.PI * f) + 0.3, paint: (p) => duskBone(p, 0) });
  pathBlade(c, { x0: 0, z0: -12, a0: -Math.PI * 0.8, len: 13, turn: 1.9, side: 1, thick: 2, width: (f) => 3.2 * Math.sin(Math.PI * f) + 0.3, paint: (p) => duskBone(p, 0) });
  crystal(c, [0, 0, -17], [0, 0, 1], 5, 2, D_GEM);

  const ZC = 106;
  // The caged block: dusk scale banded in trim, a barred window on each face showing the gloom core.
  solid(h, [-9, 8, -8, 7, ZC - 12, ZC + 11], (px, py, pz, x, y, z) => {
    const ay = Math.abs(py) / 8;
    const az = Math.abs(pz - ZC) / 11.5;
    if (ay ** 3 + az ** 3 > 1.02) return null;
    const win = Math.abs(px) < 5 && Math.abs(pz - ZC) < 8 && Math.abs(py) > 3.5;
    if (win) return Math.abs(px) < 1 || Math.abs(Math.abs(pz - ZC) - 4) < 0.6 ? J(D.trim, x, y, z, 905, 0.04) : null;
    if (Math.abs(px) > 7 || (Math.abs(px) < 6.2 && Math.abs(px) > 5) || (Math.abs(pz - ZC) > 8 && Math.abs(pz - ZC) < 9.2)) return J((x + y) % 3 === 0 ? D.belly : D.trim, x, y, z, 905, 0.04);
    return scaleCol(D.scaleLo, D.scale, D.scaleHi, x + 12, y + z, z, 2, 906);
  });
  crystal(h, [0, 0, ZC], [0, 0, 1], 9, 4.6, D_GEM, { sides: 6 });
  // The striking anvil: an octagon of bone flaring to a face ringed in violet light.
  solid(h, [8, 25, -12, 11, ZC - 12, ZC + 11], (px, py, pz, x, y, z) => {
    const t = (px - 8) / 18;
    const r = lerp(6.4, 11.4, t ** 1.4);
    const m = Math.max(Math.abs(py), Math.abs(pz - ZC), (Math.abs(py) + Math.abs(pz - ZC)) * 0.72);
    if (m > r) return null;
    if (px > 24) {
      if (m < r * 0.24) return { c: D.glowHi, g: true };
      if (m > r * 0.5 && m < r * 0.64) return { c: D.glow, g: true };
      return J(m > r * 0.86 ? D.blade : D_BONE, x, y, z, 907, 0.03);
    }
    if (px > 21.5) return J(m > r - 1.2 ? D.edge : D.blade, x, y, z, 907, 0.03);
    if (t < 0.3) return scaleCol(D.scaleLo, D.scale, D.scaleHi, x + 12, y + z, z, 2, 906);
    if (t < 0.38) return J(D.trim, x, y, z, 905, 0.04);
    return J(shade(m > r - 1.2 ? D.blade : D_BONE, ((x >> 1) & 1) ? 1 : 0.93), x, y, z, 908, 0.03);
  });
  // The scythe horn: out behind the block, then hooking down.
  pathBlade(h, {
    x0: -7, z0: ZC + 8, a0: -1.2, len: 56, turn: -2.0, side: -1,
    thick: (f) => Math.round(lerp(7, 2, f ** 0.8)),
    width: (f) => 14 * (1 - f ** 1.5) + 0.7,
    paint: (p) => duskBone(p, 0.3),
  });
  // A second, smaller horn above it, raked back.
  horn(h, curve((t) => [-6 - t * 15, 0, ZC + 10 + t * 9 + t * t * 5], 22), 3.2, 0.5, D_HORN, { ridges: 6, seed: 909 });
  // The wing, folded upright over the head.
  const WING = [[-1.25, 14], [-0.8, 22], [-0.35, 27], [0.1, 24], [0.5, 15]];
  batWing(h, [3, ZC + 9], WING, D_WING, 0, 910);
  batWing(h, [3, ZC + 9], WING, D_WING, -1, 910);
  // Talons from the collar grip the block.
  for (const s of [-1, 1]) horn(h, curve((t) => [0, s * (3 + Math.sin(t * 2.3) * 6.5), 91 + t * 9], 12), 1.9, 0.5, D_HORN, { ridges: 3, seed: 911 });
  return finish(K, c);
}

/* ------------------------------------------------------------------ */
/* Snow Yeti                                                          */
/* ------------------------------------------------------------------ */

const Y = YETI;
const Y_FUR = [Y.furLo, Y.fur, Y.furHi, Y.furWhite];
const Y_ICE = { core: Y.glowHi, mid: Y.glow, skin: Y.ice };
const Y_CLAW = { root: Y.clawDark, body: Y.claw, tip: Y.clawTip };
const Y_PAW = { root: YETI.skinDark, body: YETI.clawDark, tip: YETI.clawTip };
const Y_FANG = { root: Y.fangLo, body: Y.fang, tip: 0xffffff };

/**
 * Avalanche Great Maul: a six-sided block of glacier ice with the frostheart frozen in its middle, held from below
 * by a yeti's claws. Back shards stand out of the top, a pair of fangs hangs under each end, and the socket is
 * buried in rime fur.
 */
function yetiHammer(K) {
  const c = K.ctx();
  const h = lift(c, DROP);
  plainRod(K, c, -10, 80, 2.3, Y.hide, 912);
  spiralGrip(K, c, -8, GRIP_TOP, 2.7, Y.leather, Y.leatherLo, Y.trimLo);
  furRing(c, GRIP_TOP + 4, 3, 4, Y_FUR, 913, 1.1, 0.5);
  // The upper haft is frozen over, small shards growing from it.
  K.rod(c, 46, 76, 2.7, (x, y, z) => {
    const h = hash3(x >> 1, y >> 1, Math.floor(z / 3), 914);
    return J(h < 0.2 ? Y.iceDeep : h < 0.7 ? Y.ice : Y.iceHi, x, y, z, 915, 0.03);
  });
  for (const [z, a] of [[52, 0.4], [60, 3.4], [68, 1.6]]) crystal(c, [Math.cos(a) * 3, Math.sin(a) * 3, z], [Math.cos(a), Math.sin(a), 0.9], 5, 1.8, Y_ICE);
  K.ringAt(c, 45, 2.8, Y.trimLo, 1);
  // Pommel: two claws round an ice shard.
  for (const d of [-1, 1]) horn(c, curve((t) => [d * (1.5 + t * 4), 0, -10 - t * 8 + t * t * 2.5], 9), 2.2, 0.5, Y_CLAW, { ridges: 3, seed: 916 });
  crystal(c, [0, 0, -13], [0, 0, 1], 5, 2.2, Y_ICE);

  const ZC = 107;
  const hex = (py, dz) => Math.max(Math.abs(dz), Math.abs(dz) * 0.5 + Math.abs(py) * 0.866);
  solid(h, [-22, 21, -14, 13, ZC - 13, ZC + 12], (px, py, pz, x, y, z) => {
    const ax = Math.abs(px);
    const dz = pz - ZC;
    // A little crooked: the block is thicker toward +x and its ends are chiselled back.
    const r = 11.2 + px * 0.045 - (ax > 15 ? (ax - 15) * 0.8 : 0);
    const m = hex(py, dz);
    if (m > r || ax > 21.5) return null;
    if (ax > 10 && ax < 15) return ax < 11.5 || ax > 13.5 ? Y.trim : Y.iceDeep;
    if (ax > 20.5) return m < 3.2 ? { c: m < 1.6 ? Y.glowHi : Y.glow, g: true } : J(m > r - 1.2 ? Y.iceHi : mix(Y.ice, Y.iceHi, 0.5), x, y, z, 917, 0.02);
    const corner = Math.abs(Math.abs(dz) - (Math.abs(dz) * 0.5 + Math.abs(py) * 0.866)) < 0.75;
    if (corner) return J(Y.iceHi, x, y, z, 917, 0.02);
    const side = (Math.round((Math.atan2(dz, py) - Math.PI / 2) / (Math.PI / 3)) + 12) % 6;
    const f = hash3(side, Math.floor((x + 40 + side * 3 + z * 0.4) / 8), 0, 918);
    const base = f < 0.22 ? mix(Y.iceDeep, Y.ice, 0.45) : f < 0.75 ? Y.ice : mix(Y.ice, Y.iceHi, 0.6);
    return J(base, x, y, z, 919, 0.03);
  });
  // The frostheart's light runs through the ice in fine seams.
  veins(h, (x, y, z) => z > 92 && Math.abs(x) < 20, { scale: 0.085, width: 0.016, glow: Y.glow, hot: Y.glowHi, seed: 920 });
  // Back shards out of the top face, leaning every way.
  for (const [x, y, ax, ay, len, r] of [[-13, 0, -0.55, 0, 15, 4.4], [-5, 2, -0.12, 0.2, 21, 5.6], [4, -2, 0.22, -0.18, 16, 4.6], [12, 1, 0.6, 0.1, 12, 3.8], [-1, -6, 0, -0.7, 9, 3], [7, 6, 0.2, 0.75, 8, 2.8]]) {
    crystal(h, [x, y, ZC + 10], [ax, ay, 1], len, r, Y_ICE, { sides: 6, seed: 922 });
  }
  // A cluster on the back face, so the two ends differ.
  for (const [dy, dz, len, r] of [[0, 3, 11, 3.6], [4, -4, 8, 2.8], [-5, -1, 7, 2.6]]) crystal(h, [-19, dy, ZC + dz], [-1, dy * 0.08, dz * 0.12], len, r, Y_ICE, { sides: 6, seed: 923 });
  // The paw itself is lost in a heavy ruff of rime fur.
  furRing(h, 94, 5, 9, Y_FUR, 927, 1.25, 0.8);
  furRing(h, 90, 3.6, 7, Y_FUR, 928, 1.2, 0.7);
    for (const sx of [-1, 1]) {
    // Fangs hang under each end like the yeti's lower jaw.
    horn(h, curve((t) => [sx * (16 - t * 3), 0, ZC - 9 - t * 15], 15), 3.3, 0.5, Y_FANG, { ridges: 3, seed: 924 });
    horn(h, curve((t) => [sx * (10.5 - t * 1.5), 0, ZC - 10 - t * 8], 8), 2.2, 0.5, Y_FANG, { ridges: 2, seed: 925 });
    // Four claws come up out of the fur and close on the block.
    for (const sy of [-1, 1]) horn(h, curve((t) => [sx * (5 + t * 2), sy * (3.5 + Math.sin(t * 1.75) * 11.5), 90 + t * 19 - Math.max(0, t - 0.8) * 8], 24), 3.3, 0.6, Y_PAW, { ridges: 5, seed: 926 });
  }
return finish(K, c);
}

/* ------------------------------------------------------------------ */
/* Volcanum                                                           */
/* ------------------------------------------------------------------ */

const V = VOLC;
const V_SPIRE = { root: V.membrane, body: V.scale, tip: V.edge };

/** A spire off Volcanum's back: magma at the root, cooling to black, a white-hot point. */
function spire(c, pts, r0, seed = 930) {
  tube(c, pts, (t) => lerp(r0, 0.55, t ** 0.9), (t, d, x, y, z) => {
    if (t < 0.12) return { c: V.glowHi, g: true };
    if (t < 0.24) return { c: V.glow, g: true };
    if (t < 0.36) return J(V.belly, x, y, z, seed, 0.05);
    if (t > 0.86) return { c: V.edge, g: t > 0.93 };
    return J(Math.floor(t * 20) % 4 === 0 ? V.scaleLo : d > 0.75 ? V.scaleHi : V.scale, x, y, z, seed + 1, 0.04);
  });
}

/**
 * Caldera Great Maul: a sheaf of basalt columns lashed across the haft, broken off at ragged lengths, with the
 * hearth core molten down the middle and lava in every joint. Three of the dragon's back spires rake off the top
 * and the heat runs out of the ends in drips.
 */
function volcHammer(K) {
  const c = K.ctx();
  const h = lift(c, DROP - 6);
  K.rod(c, -10, 76, 2.3, (x, y, z) => J(((z >> 1) & 1) ? V.scaleLo : V.scale, x, y, z, 931, 0.05));
  K.rod(c, -8, GRIP_TOP, 2.8, (x, y, z) => scaleCol(V.scaleLo, V.scale, V.scaleHi, x + 3, y + 3, z, 2, 932));
  for (const z of [-8, GRIP_TOP]) K.ringAt(c, z, 2.8, V.trim, z + 9);
  // The upper haft is a cooled lava tube, a live vein winding up it.
  K.rod(c, 44, 72, 2.8, (x, y, z) => {
    const ang = Math.atan2(y + 0.5, x + 0.5);
    const k = ((Math.floor(z * 0.5 + ang * 1.3) % 7) + 7) % 7;
    if (k === 0 && z > 46 && z < 70) return { c: hash3(x, y, z, 933) < 0.3 ? V.glowHi : V.glow, g: true };
    return J(hash3(x >> 1, y >> 1, z >> 1, 934) < 0.25 ? V.scaleHi : V.scale, x, y, z, 935, 0.05);
  });
  for (const z of [44, 72]) K.ringAt(c, z, 3, V.trim, z);
  // Pommel: a coal of the hearth in a black claw, a spire under it.
  spire(c, curve((t) => [0, 0, -12 - t * 11], 11), 2.6, 936);
  K.ball(c, 0, 0, -11, 3.6, (x, y, z, d) => (d < 0.7 || hash3(x >> 1, y >> 1, z >> 1, 937) < 0.4 ? { c: d < 0.45 ? V.glowHi : V.glow, g: true } : J(V.belly, x, y, z, 938, 0.05)));

  const ZC = 107;
  // Column centres on a hex lattice across the y-z section; each column breaks off at its own length.
  const S = 6.2;
  const cells = [];
  for (let q = -3; q <= 3; q++)
    for (let r = -3; r <= 3; r++) {
      const cy = S * (q + r / 2);
      const cz = S * 0.866 * r;
      const dist = Math.hypot(cy, cz);
      if (dist > 11.5) continue;
      const core = q === 0 && r === 0;
      const reach = (s) => (core ? 17 : Math.round(13 + (1 - dist / 11.5) * 3 + hash3(q, r, s, 939) * 9));
      cells.push({ cy, cz, xr: reach(1), xl: reach(2), core, tone: 0.8 + hash3(q, r, 3, 940) * 0.5 });
    }
  solid(h, [-26, 25, -15, 14, ZC - 14, ZC + 13], (px, py, pz, x, y, z) => {
    let a = null;
    let d1 = 1e9;
    let d2 = 1e9;
    for (const cell of cells) {
      const d = Math.hypot(py - cell.cy, pz - ZC - cell.cz);
      if (d < d1) { d2 = d1; d1 = d; a = cell; } else if (d < d2) d2 = d;
    }
    if (d1 > S * 0.62) return null;
    if (px > a.xr || px < -a.xl) return null;
    const end = px > a.xr - 1 || px < -a.xl + 1;
    if (a.core) {
      // The hearth: white hot at the ends, crusting over along its length.
      if (end || px > a.xr - 3 || px < -a.xl + 3) return { c: d1 < 2 ? 0xfff2c0 : V.glowHi, g: true };
      return hash3(x >> 1, y >> 1, z >> 1, 941) < 0.5 ? J(V.belly, x, y, z, 942, 0.05) : { c: V.glow, g: true };
    }
    if (d2 - d1 < 0.9) return hash3(x >> 1, y, z, 943) < 0.6 ? { c: hash3(x, y, z, 944) < 0.25 ? V.glowHi : V.glow, g: true } : J(V.bellyDark, x, y, z, 945, 0.05);
    if (end) return J(d1 < 1.6 ? V.belly : shade(V.scaleHi, a.tone), x, y, z, 946, 0.05);
    // Cooling joints across each column.
    const joint = (((x + Math.round(a.cy * 3 + a.cz)) % 9) + 9) % 9 === 0;
    return J(shade(joint ? V.scaleLo : V.blade, a.tone), x, y, z, 947, 0.05);
  });
  veins(h, (x, y, z, col) => z > 92 && (col & 0xff) < 0x60 && ((col >> 16) & 0xff) < 0x60, { scale: 0.1, width: 0.022, glow: V.glow, hot: V.glowHi, seed: 948 });
  // Back spires, raked toward the back of the swing.
  spire(h, curve((t) => [9 - t * 4, 1, ZC + 9 + t * 15], 16), 3.8, 949);
  spire(h, curve((t) => [1 - t * 9, -1, ZC + 10 + t * 25], 27), 5, 950);
  spire(h, curve((t) => [-8 - t * 12, 1, ZC + 9 + t * 19], 23), 4.2, 951);
  for (const s of [-1, 1]) spire(h, curve((t) => [-3 - t * 5, s * (6 + t * 5), ZC + 8 + t * 11], 13), 2.6, 952);
  // Lava running out of the joints and dripping off the underside.
  for (const [x, y, len] of [[15, 0, 9], [19, -3, 5], [11, 4, 6], [-14, 2, 11], [-19, -2, 6], [-10, -4, 5], [6, -6, 4]]) {
    tube(h, curve((t) => [x, y, ZC - 10 - t * len], len), (t) => lerp(1.5, 0.6, t) + (t > 0.8 ? 0.5 : 0), (t) => ({ c: t > 0.75 ? V.glowHi : V.glow, g: true }));
  }
  // A collar of clinker where the haft goes in.
  K.ball(h, 0, 0, 94, 5, (x, y, z, d) => (hash3(x >> 1, y >> 1, z >> 1, 953) < 0.22 ? { c: V.glow, g: true } : J(d > 0.8 ? V.scaleHi : V.scale, x, y, z, 954, 0.05)), false, 0.8);
  return finish(K, c);
}

/* ------------------------------------------------------------------ */
/* Grandiose                                                          */
/* ------------------------------------------------------------------ */

const T = TIDE;
const T_FIN = { body: T.mem, hi: T.memHi, edge: T.nacre, vein: T.memHi, bone: T.nacre, boneLo: T.nacreLo, tip: T.silverHi };

function coral(K, c, x, y, z, s = 1, seed = 960, up = 1) {
  const tips = [[1.5, 0.2, 1.6], [-1.3, 0.7, 1.8], [0.4, -1.3, 2.2], [-0.5, 1.4, 1], [0.9, 1, 2.6]];
  for (const [dx, dy, dz] of tips)
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      K.ball(c, x + dx * s * t * 2, y + dy * s * t * 2, z + up * dz * s * t * 2, lerp(1.5, 0.75, t) * s, (xx, yy, zz) => J(t > 0.75 ? T.coralHi : (k & 1) ? T.coralLo : T.coral, xx, yy, zz, seed, 0.05));
    }
}

/**
 * Leviathan's Breakwater: a drum of tide scale bound in silver with an abyssal pearl sunk in a coral ring on each
 * striking face. Grandiose's spined dorsal fin stands over it like a sail, a pectoral fin trails under each end,
 * and the foot of the haft is his tail fluke.
 */
function grandHammer(K) {
  const c = K.ctx();
  const h = lift(c, DROP - 6);
  plainRod(K, c, -10, 76, 2.3, T.coralLo, 961);
  spiralGrip(K, c, -8, GRIP_TOP, 2.7, T.hide, T.scaleLo, T.silver);
  // Upper haft in tide scale, silver bound, with little dorsal spurs.
  K.rod(c, 44, 72, 2.8, (x, y, z) => scaleCol(T.scaleLo, T.scale, T.scaleHi, x + 3, y + 3, z, 3, 962));
  for (const z of [44, 45, 58, 71, 72]) K.ringAt(c, z, 3, z === 58 ? T.coral : T.silver, z);
  for (const z of [49, 63]) for (const d of [-1, 1]) tube(c, curve((t) => [d * (2.5 + t * 3.5), 0, z + (d > 0 ? 0 : 4) + t * 3], 5), (t) => lerp(1.4, 0.5, t), (t, q, x, y, zz) => J(t > 0.7 ? T.silverHi : T.nacre, x, y, zz, 963, 0.03));
  // Pommel: the tail fluke and a small pearl.
  fan(c, 0, -9, [[Math.PI - 0.95, 15], [Math.PI - 0.5, 12], [Math.PI, 6], [Math.PI + 0.5, 12], [Math.PI + 0.95, 15]], { r0: 1, ys: [-1, 0], spine: 2, cols: T_FIN, seed: 964, rayR: 1.2 });
  K.ball(c, 0, 0, -10, 3.2, (x, y, z, d) => (d < 0.5 ? T.pearl : d < 0.82 ? T.glowHi : T.glow), true);
  K.ringAt(c, -7, 2.9, T.silver, 2);

  const ZC = 106;
  // The dorsal sail first, so the drum closes over its root.
  fan(h, 0, ZC + 5, [[-1.32, 20], [-0.9, 26], [-0.45, 29], [0, 31], [0.45, 29], [0.9, 26], [1.32, 20]], { r0: 4, ys: [-1, 0], spine: 4, cols: T_FIN, seed: 965, rayR: 1.5 });
  // Pectoral fins trailing down and out from under the drum.
  for (const d of [-1, 1]) fan(h, d * 12, ZC - 7, [2.0, 2.35, 2.7, 3.0].map((a, i) => [a, [17, 15, 12, 8][i]]).map(([a, l]) => [d * a, l]).sort((p, q) => p[0] - q[0]), { r0: 2, ys: [-1, 0], spine: 2, cols: T_FIN, seed: 966, rayR: 1.1, vein: 4 });
  // The drum.
  solid(h, [-21, 20, -14, 13, ZC - 14, ZC + 13], (px, py, pz, x, y, z) => {
    const ax = Math.abs(px);
    if (ax > 19.5) return null;
    const r = 10.8 + 1.6 * (1 - (ax / 19.5) ** 2) + (ax > 16 ? 0.9 : 0);
    const m = Math.hypot(py, pz - ZC);
    if (m > r) return null;
    if (ax > 18.5) {
      // Striking face: nacre rim, coral ring, the pearl goes in the middle.
      if (m > r - 2) return J(((x + y + z) & 3) === 0 ? T.nacreLo : T.nacre, x, y, z, 967, 0.03);
      return J(hash3(x, y >> 1, z >> 1, 968) < 0.35 ? T.coralHi : T.coral, x, y, z, 969, 0.05);
    }
    if (ax > 16) return J(ax > 18 || ax < 17 ? T.silver : T.silverHi, x, y, z, 970, 0.03);
    if (ax < 1.5) return J(T.silver, x, y, z, 970, 0.03);
    // A channel of living water round each half.
    const wob = Math.sin(Math.atan2(py, pz - ZC) * 4) * 1.3;
    if (Math.abs(ax - 9 - wob) < 0.8) return { c: hash3(x, y, z, 971) < 0.3 ? T.glowHi : T.glow, g: true };
    return scaleCol(T.scaleLo, T.scale, T.scaleHi, y + 14, z, x + 24, 3, 972);
  });
  for (const d of [-1, 1]) {
    K.ball(h, d * 19, 0, ZC, 6.6, (x, y, z, q) => (q < 0.5 ? T.pearl : q < 0.82 ? T.glowHi : T.glow), true);
    // Curved nacre crown spikes ring each face, pointing out.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.52;
      if (Math.abs(Math.cos(a)) > 0.9) continue;
      tube(h, curve((t) => [d * (17 + t * 9), Math.sin(a) * (11.7 + Math.sin(t * 2.6) * 2.2), ZC + Math.cos(a) * (11.7 + Math.sin(t * 2.6) * 2.2)], 10), (t) => lerp(2, 0.5, t), (t, q, x, y, z) => J(t > 0.8 ? T.silverHi : Math.floor(t * 10) % 3 === 2 ? T.nacreLo : t > 0.45 ? T.nacreHi : T.nacre, x, y, z, 973, 0.03));
    }
  }
  // Coral has grown over the socket and up the flats.
  for (const s of [-1, 1]) {
    coral(K, h, s * 4, s * 3, 93, 1.15, 974 + s);
    coral(K, h, -s * 3, s * 10, ZC + 7, 0.95, 976 + s);
    coral(K, h, s * 5, -s * 2.5, 88, 0.9, 978 + s, -1);
  }
  return finish(K, c);
}

/* ------------------------------------------------------------------ */
/* Varkarn the Unbreakable                                            */
/* ------------------------------------------------------------------ */

const R = VARK;

/**
 * Colossus Skullbreaker: Varkarn's carapace for a head. A wide chitin dome of lapped, gold-edged plates with a row
 * of horn spikes down its ridge, both of his great tusks curving out from under it and up past the crown, ruby
 * compound eyes on each face and a mane of mammoth fur round the socket.
 */
function varkHammer(K) {
  const c = K.ctx();
  const h = lift(c, DROP);
  K.rod(c, -10, 80, 2.3, (x, y, z) => chitin(x, y, z, 11, 0, 980));
  // Fur-side-out hide on the grip, gold ringed.
  K.rod(c, -8, GRIP_TOP, 2.8, (x, y, z) => {
    const ang = Math.atan2(y + 0.5, x + 0.5);
    const strip = Math.floor(z * 0.5 + ang * 1.3) & 1;
    return J(strip ? R.furLo : hash3(x, y, z, 981) < 0.25 ? R.furHi : R.fur, x, y, z, 982, 0.05);
  });
  for (const z of [-8, GRIP_TOP, 46, 47]) K.ringAt(c, z, 2.9, z === 47 ? R.goldHi : R.gold, z);
  for (const z of [84, 85, 91]) K.ringAt(h, z, 3.6, z === 85 ? R.goldHi : R.gold, z);
  K.rod(h, 86, 90, 3.9, (x, y, z) => J(z === 88 ? R.plateHi : R.plate, x, y, z, 983, 0.04));
  // The living vein shows through the haft between the bands.
  for (const [x, y] of [[2, 1], [-3, -2]]) for (let z = 50; z <= 67; z++) if (z % 5) c.set(x, y, z, z % 5 === 2 ? R.crystalHi : R.crystal, true);
  // Pommel: gold, with a ruby facet in its end.
  K.ball(c, 0, 0, -11, 3.8, (x, y, z) => J(z < -13 ? R.goldLo : R.gold, x, y, z, 984, 0.04));
  K.ball(c, 0, 0, -15, 2.1, (x, y, z, d) => (d < 0.5 ? R.eyeHi : R.eye), true);

  const Z0 = 97;
  const RX = 21;
  const RY = 13.5;
  const RZ = 23;
  // Tusks first, so the carapace closes over their roots.
  for (const d of [-1, 1]) {
    horn(h, curve((t) => [d * (13 + Math.sin(t * 1.75) * 22), 0, Z0 + 2 - Math.sin(t * Math.PI) * 8 + t * t * 29], 52), 5, 0.6, V_TUSK, { ridges: 10, seed: 985, tipFrom: 0.86 });
    // A shorter tusk beside each, as on the beetles' jaws.
    for (const s of [-1, 1]) horn(h, curve((t) => [d * (15 + Math.sin(t * 1.6) * 9), s * (7 + t * 2), Z0 - Math.sin(t * Math.PI) * 4 + t * t * 10], 18), 2.6, 0.5, V_TUSK, { ridges: 4, seed: 986 });
  }
  solid(h, [-RX - 1, RX, -RY - 1, RY, Z0 - 4, Z0 + RZ], (px, py, pz, x, y, z) => {
    const ax = Math.abs(px);
    const flat = (px / RX) ** 2 + (py / RY) ** 2;
    if (pz < Z0) {
      // The rim of the carapace: a heavy gold lip, dark underneath.
      if (flat > 1.04 || flat < 0.2) return null;
      if (pz < Z0 - 3) return flat > 0.72 ? J(R.goldLo, x, y, z, 987, 0.04) : null;
      return flat > 0.6 ? J(((x + y) & 3) === 0 ? R.goldHi : R.gold, x, y, z, 987, 0.04) : J(R.plateLo, x, y, z, 988, 0.04);
    }
    const q = flat + ((pz - Z0) / RZ) ** 2;
    if (q > 1) return null;
    // A gold keel over the crown, and the gold sockets the tusks grow from.
    if (Math.abs(py) < 1.6) return J(((z >> 1) & 1) ? R.gold : R.goldHi, x, y, z, 989, 0.04);
    if (ax > 13 && pz < Z0 + 7 && Math.abs(py) < 7) return J(Math.abs(py) > 5.6 || pz > Z0 + 5.6 ? R.goldLo : R.gold, x, y, z, 990, 0.04);
    return chitin(y, z, Math.floor(ax), 7, (pz - Z0) * 0.9, 991);
  });
  // Horn spikes down the ridge, tallest at the crown.
  for (const [x, l] of [[-15, 6], [-8, 8], [0, 11], [8, 8], [15, 6]]) {
    const zs = Z0 + RZ * Math.sqrt(1 - (x / RX) ** 2) - 1.5;
    const nx = x / RX ** 2;
    const nz = (zs - Z0) / RZ ** 2;
    const nl = Math.hypot(nx, nz);
    horn(h, curve((t) => [x + (nx / nl) * t * l, 0, zs + (nz / nl) * t * l], l), 2.4, 0.5, V_TUSK, { ridges: 3, seed: 992 });
  }
  for (const s of [-1, 1]) {
    for (const d of [-1, 1]) rubyEye(h, [d * 8.5, s * 11, Z0 + 7.5], 3.6, 1, s, 993 + d + s * 2);
    // A shard of the amber vein under the lip on each flat.
    crystal(h, [0, s * 6, Z0 - 5], [0, s * 0.8, -1], 6, 2.2, V_CRYSTAL, { sides: 6, skinGlow: true, seed: 996 });
  }
  // The mane.
  furRing(h, Z0 - 3, 6.5, 12, V_FUR, 997, 1.25, 0.85);
  furRing(h, Z0 - 7, 4, 8, V_FUR, 998, 1.2, 0.7);
  return finish(K, c);
}

/* ------------------------------------------------------------------ */
/* Morrowgaunt, the Barrow Stag                                       */
/* ------------------------------------------------------------------ */

/**
 * Barrow Stag Maul: Morrowgaunt's skull for a head. A long face of old bone, bronze banded across the brow, the
 * muzzle for one striking face and the bronze-capped back of the skull for the other; green fire burning in the
 * sockets; a crown of antler tines branching up off it, a grave lantern swinging from one; burial chain round
 * the socket.
 */
function morrowHammer(K) {
  const Q = MORROW;
  const c = K.ctx();
  const h = lift(c, DROP);
  K.rod(c, -10, 80, 2.3, (x, y, z) => ((z + 10) % 9 === 0 ? J(Q.ironHi, x, y, z, 1100, 0.04) : J(hash3(x, y, z >> 2, 1101) > 0.7 ? Q.hideHi : Q.hideMid, x, y, z, 1102, 0.05)));
  K.rod(c, -8, GRIP_TOP, 2.8, (x, y, z) => {
    const ang = Math.atan2(y + 0.5, x + 0.5);
    return J(Math.floor(z * 0.55 + ang * 1.2) & 1 ? Q.hideLo : Q.hide, x, y, z, 1103, 0.05);
  });
  for (const z of [-8, GRIP_TOP, 46, 47]) K.ringAt(c, z, 2.9, z === 47 ? Q.bronzeHi : Q.bronze, z);
  for (const z of [84, 85, 91]) K.ringAt(h, z, 3.6, z === 85 ? Q.bronzeHi : Q.bronze, z);
  K.rod(h, 86, 90, 3.9, (x, y, z) => bronze(x, y, z, 1104));
  K.ball(c, 0, 0, -11, 3.8, (x, y, z) => J(z < -13 ? Q.boneLo : Q.bone, x, y, z, 1105, 0.04));
  for (const s of [-1, 1]) c.set(s > 0 ? 1 : -2, 3, -12, Q.fire, true);

  const Z0 = 97;
  // The skull: a long box of bone, wide across the crown and tapering to the muzzle on -x.
  solid(h, [-26, 18, -9, 8, Z0 - 6, Z0 + 12], (px, py, pz, x, y, z) => {
    const t = (px + 26) / 44;
    const half = lerp(4.5, 8.5, Math.min(1, t * 1.6));
    const hz = lerp(5, 9, Math.min(1, t * 1.4));
    const dy = Math.abs(py) / half;
    const dz = Math.abs(pz - Z0 - 3) / hz;
    if (dy * dy + dz * dz > 1) return null;
    // Bronze bands across the brow and round the back of the skull.
    if (Math.abs(px - 4) < 1.6 || px > 15.4) return bronze(x, y, z, 1106);
    if (px < -24.4) return J(Q.bronzeHi, x, y, z, 1107, 0.04);
    const peat = hash3(x >> 1, y, z >> 1, 1108) > 0.85;
    return J(peat ? Q.boneLo : pz > Z0 + 8 ? Q.boneHi : Q.bone, x, y, z, 1109, 0.04);
  });
  // Eye sockets of green fire on both flats, and a nasal cavity down the muzzle.
  for (const s of [-1, 1]) {
    for (let x = -4; x <= 0; x++) for (let z = Z0 + 3; z <= Z0 + 7; z++) {
      const d = Math.hypot(x + 2, z - Z0 - 5);
      if (d > 2.6) continue;
      const y = s > 0 ? 8 : -9;
      h.set(x, y, z, d < 1.2 ? Q.fireHi : Q.fire, true);
      h.set(x, y - s, z, Q.fireLo, true);
    }
    for (let x = -22; x <= -15; x++) h.set(x, s > 0 ? 4 : -5, Z0 + 5 + Math.round((x + 22) * 0.3), Q.hideLo);
  }
  // The crown of antlers off the top of the skull: a beam each side with tines, swept back and up.
  for (const s of [-1, 1]) {
    const beam = curve((t) => [6 - t * 10 + Math.sin(t * 2) * 4, s * (5 + t * 12), Z0 + 11 + t * 30], 34);
    antler(h, beam, 3.4, 0.7, 1110 + s, 8);
    for (const [k, l, ang] of [[0.3, 10, 0.9], [0.55, 9, 0.4], [0.8, 7, 1.2]]) {
      const [bx, by, bz] = beam[Math.round(k * (beam.length - 1))];
      antler(h, curve((t) => [bx + Math.cos(ang) * t * l * 0.6, by + s * Math.sin(ang) * t * l * 0.4, bz + t * l * 0.8], l), 1.8, 0.45, 1112 + s + k * 10);
    }
  }
  lantern(h, -6, 12, Z0 + 26, 1.4, 6, 1120);
  // Burial chain round the socket.
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    h.set(Math.round(Math.cos(a) * 4.6), Math.round(Math.sin(a) * 4.6), 82 + (i % 2), i % 2 ? Q.iron : Q.ironHi);
  }
  crystal(h, [-27, 0, Z0 + 3], [-1, 0, 0], 4, 2, M_FIRE, { sides: 4, skinGlow: true, seed: 1121 });
  return finish(K, c);
}

export function bossTwoHammers(K) {
  return {
    budgemaul_twohand: () => budgeHammer(K),
    darkhammer_twohand: () => duskHammer(K),
    yetihammer_twohand: () => yetiHammer(K),
    volchammer_twohand: () => volcHammer(K),
    grandhammer_twohand: () => grandHammer(K),
    varkhammer_twohand: () => varkHammer(K),
    morrowhammer_twohand: () => morrowHammer(K),
  };
}

void ridge;
