import { hash3 } from '../engine/voxel.js';
import { met, tone, blend, lerp, ease, prof, wraps, ring, horn, flame, chain } from './forgeKit.js';
import { claw, wrapT } from './forgedBeasts.js';
import { PIT as P, FIRE, HORN, CLAW, burn, mark, noise, skull, spike } from './forgedPit.js';
import { GRAIN, piece, trunk, dome, sideways, fingers, stand } from './regalia.js';

/**
 * The three armours made from the demons of the Hellmaw (src/data/catalog.js):
 *
 *   hellset      Pitforged Plate: black iron bolted over red hide, a demon's face for a helm, horned skulls for pauldrons
 *   hellleather  Ravagerhide Leathers: branded red hide laced with chain, claws standing on the shoulders
 *   hellcloth    Soulflame Robes: black cloth that reddens toward the hem and ends in tongues of flame
 *
 * Each is painted twice over. `pitArmor` colours the hunter's own body beneath (armorBeasts.js has the canvases), so
 * that no sleeve or trouser shows where a joint opens; `PIT_REGALIA` hangs the armour itself on the joints, sculpted at
 * the fine grain of the weapons (regalia.js has the frames).
 */

/* ------------------------------ the pieces ------------------------------ */

/**
 * Beaten iron in broad facets of a few tones. Armour is far larger than a weapon: with the weapons' own hammer marks
 * (`beaten` in forgedPit.js) a suit cost twice the triangles and looked no better for it.
 */
const iron = (x, y, z, k = 1) => { const n = noise(x, y, z, 3.4, 41); return met(tone(n > 0.74 ? P.ironMid : n < 0.18 ? P.ironLo : P.iron, k)); };
/** A shade in steps, so that neighbours fall in with each other. */
const step = (v, by = 0.08) => Math.round(v / by) * by;
/** Iron laid in lames `every` tall: a bright lip along the top of each, a shadow under it. */
const lames = (z, u, every, k = 1) => {
  const v = wrapT(z, every) / every;
  return v > 0.84 ? met(P.ironHi) : v < 0.16 ? met(P.ironLo) : iron(u, Math.floor(z / every) * 3.4, 0, (v > 0.5 ? 1.08 : 0.95) * k);
};
/** Demon hide: scarred, darker in the folds, a brand burnt in here and there. */
const hide = (u, z, seed = 0, brands = 0.0) => {
  const cu = Math.floor(u / 9), cz = Math.floor(z / 9), h = hash3(cu, cz, seed, 81);
  if (h < brands && mark(wrapT(u, 9) - 4.5, wrapT(z, 9) - 4.6, 1.9)) return P.brand;
  const n = noise(u, z, 0, 3, 82 + seed);
  const scar = Math.abs(wrapT(u + Math.sin(z * 0.4 + seed) * 1.6, 11) - 5.5) < 0.34 && noise(u, z, 0, 4, 84) > 0.55;
  return scar ? P.hideHi : n > 0.8 ? blend(P.hide, P.hideHi, 0.36) : n < 0.16 ? blend(P.hide, P.hideLo, 0.6) : n < 0.5 ? P.hide : tone(P.hide, 0.92);
};
const strap = (v, w) => (Math.abs(v) > w - 0.5 ? P.hornLo : tone(P.horn, 1.05));
const bolt = (f, x, y, z, r = 1.2) => f.orb(x, y, z, r, r, r, (dx, dy, dz) => met(dx + dz < -0.2 ? P.edge : P.ironHi));
/** Cloth that burns away: black at the top of the fall, red toward `hem`, lit along the edge of it. `t` 0 to 1 down. */
const shroud = (u, t, z, folds = 0.9) => {
  const f = Math.sin(u * folds + Math.sin(z * 0.16) * 1.2), q = step(clampT(t), 0.07);
  const c = q < 0.4 ? blend(0x1e1a24, 0x3a1a26, q / 0.4) : q < 0.8 ? blend(0x3a1a26, P.hide, (q - 0.4) / 0.4) : blend(P.hide, 0xb02c28, (q - 0.8) / 0.2);
  return tone(c, f > 0.5 ? 1.18 : f < -0.5 ? 0.84 : 1.02);
};
const clampT = (t) => Math.max(0, Math.min(1, t));
/** The burning hem: how far above `hem` the flames stand at u, and the paint in them. */
const tongues = (u, w = 5) => { const k = Math.floor(u / w), q = wrapT(u, w) / w; return (1 - Math.abs(q - 0.5) * 2) * (3.4 + hash3(k, 2, 0, 86) * 4.6); };

const plate = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, 36, [-26, 20], [-4, 58]);
    dome(f, 0, 15, 27.6, 13.4, 14.8, 13.8, (p) => {
      const ax = Math.abs(p.u), z = p.z;
      if (p.front && ax < 11 && z < 15) {
        // Eyes slanted down to the nose, set deep; the mouth under them, all fire.
        const e = Math.hypot((ax - 5.8) / 4.6, (z - 10.8 - (ax - 5.8) * 0.4) / 2.1);
        if (e < 1) return p.d < 1.5 ? null : burn(1.08 - e * 0.7);
        if (e < 1.35) return met(P.ironLo);
        const m = Math.hypot(ax / 8.4, (z - 4.2 - ax * 0.1) / 2.5);
        if (m < 1) return p.d < 1.5 ? null : burn(1 - m * 0.7);
        if (ax > 8.6 && ax < 10.4 && wrapT(z, 2) < 0.8 && z > 5 && z < 12) return P.hornLo;
      }
      if (Math.abs(z - 15.4) < 1.5) return Math.abs(z - 15.4) > 1 ? met(P.ironLo) : wrapT(p.u, 4.4) < 1.1 ? met(P.edge) : met(P.ironMid);
      if (z > 15) { const q = wrapT(Math.atan2(p.x, -p.y) * 1.273 + 0.5, 1); if (q < 0.07 || q > 0.93) return met(P.ironHi); }
      return p.front ? iron(p.u, 7, z, 1.06) : lames(z, p.u, 5);
    }, { core: P.ironLo, flare: (z) => (z < 3 ? -(3 - z) * 0.03 : 0) });
    // The brow, the nose, the jaw.
    for (const k of [-1, 1]) {
      f.tube([[0, -16, 14.6], [k * 5, -15.8, 16.4], [k * 10.4, -11, 20.2], [k * 13, -4, 22]], [2.5, 1.2], (t, q, x, y, z) => (wrapT(t * 5, 1) < 0.1 ? met(P.ironLo) : met(tone(P.ironMid, 1.1))));
      f.tube([[k * 12.6, -4, 7], [k * 11, -11.6, 3], [k * 5, -16.4, 1], [0, -17.4, 0.6]], [1.8, 2.4], (t, q, x, y, z) => iron(x, y, z, 1.12), { flat: 1 });
      // Fangs of iron, up and down, and a tusk at each corner.
      for (const [x, y, u, l] of [[1.5, -16.4, 3.4, 3.4], [4.2, -15.6, 3, 2.8], [6.6, -14, 2.4, 2.4]]) { spike(f, [k * x, y, 7.2], [k * x, y - 0.4, 7.2 - u], 1.1); spike(f, [k * (x + 1.2), y - 0.3, 1.8], [k * (x + 1.2), y - 0.6, 1.8 + l], 1.1); }
      f.tube([[k * 8.8, -13, 2], [k * 11, -15.4, 6], [k * 10.4, -15.6, 11]], [1.9, 0.35], horn(P.boneLo, P.bone, P.boneHi, 5));
      // The great horns, and a small one at each cheek.
      f.tube([[k * 9, 1, 20], [k * 20, 2, 20.6], [k * 28, 1, 29], [k * 26, -1, 42], [k * 17, -3, 54]], prof([0, 5.2], [0.5, 3.4], [1, 0.4]), HORN(15, 0.4));
      f.orb(k * 12, 1.4, 20, 2.2, 6, 6, (dx, dy, dz) => (Math.hypot(dy, dz) > 0.72 ? met(P.ironHi) : met(P.ironLo)));
      claw(f, [[k * 12, -4, 6], [k * 18, -6, 4], [k * 20.6, -11, 8]], 2.2, P.hornLo, P.horn, P.hornTip);
      for (const z of [4.6, 13]) bolt(f, k * 12.8, -4.6, z, 1.1);
    }
    f.tube([[0, -16.4, 14], [0, -17.2, 8]], [1.3, 1.7], (t, q, x, y, z) => iron(x, y, z, 1.25));
    f.face(-3.4, 15.6, 3.4, 23, (x, z, y) => (y < 0 && mark(x, z - 19.6, 1.9) ? burn(0.8) : null));
    for (const [y, z, h] of [[-9.4, 25, 7], [-3, 27, 8.6], [4, 26.4, 7.6], [10, 22, 6]]) claw(f, [[0, y, z], [0, y + 1.6, z + h * 0.6], [0, y + 4.6, z + h]], 2, P.hornLo, P.horn, P.hornTip);
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 25, [-25, 18], [-26, 46]);
    // Iron lames over the belly, one breastplate to a side, hide laced under the arms.
    trunk(f, 0, 38, prof([0, 16.9], [11, 16.7], [24, 17.9], [34, 17.6], [38, 13.6]), prof([0, 14.9], [9, 14.9], [12, 13.4], [17, 13.6], [24, 16.6], [31, 16], [38, 11.6]), prof([0, 14.9], [12, 14.2], [26, 15.2], [38, 11.6]), (p) => {
      const ax = Math.abs(p.u), z = p.z;
      if (z < 8.8) return z < 0.9 || z > 7.9 ? met(P.ironHi) : wrapT(p.u + 3, 6) < 0.9 ? P.hideLo : Math.hypot(wrapT(p.u + 3, 6) - 3.4, z - 4.4) < 1.2 ? met(P.edge) : hide(p.u, z, 1);
      if (ax > 14.5 && ax < 19.5) return wrapT(z + Math.abs(ax - 17) * 0.9, 4) < 0.9 ? met(P.ironHi) : hide(p.u, z, 2);
      if (!p.front) {
        if (ax < 1.2 && z < 34) return wrapT(z, 5) < 1 ? met(P.ironLo) : burn(0.3 + noise(p.u, 0, z, 1.6, 8) * 0.5);
        if (ax < 2.2) return met(P.ironLo);
        return z > 34 ? met(P.ironMid) : lames(z + ax * 0.34, p.u, 5.6);
      }
      const foot = 19.4 + ax * 0.2 - Math.max(0, 4 - ax) * 0.5;
      if (z < foot - 0.7) return ax < 0.5 ? met(P.ironLo) : lames(z - 9 + ax * 0.16, p.u, 3.5);
      if (z < foot + 0.5) return P.hornLo;
      if (z < foot + 1.6) return met(P.ironHi);
      if (ax < 0.5) return met(P.ironLo);
      if (z > 35.6) return met(P.ironHi);
      const g = wrapT(Math.atan2(z - 27, ax) * 3.2, 1);
      return g < 0.07 && ax > 6 ? met(P.ironLo) : iron(p.u, 3, z, 1.02 + Math.max(0, z - 26) * 0.012);
    }, { core: P.ironLo });
    // The gorget, higher behind.
    f.fill(-13, -13, 33, 13, 13, 44, (x, y, z) => { const r = Math.hypot(x, y * 1.06), h = 38.6 + Math.max(0, y) * 0.34 - Math.max(0, -y) * 0.14; return r > 8 + (z - 33) * 0.14 && r < 12 - (z - 33) * 0.06 && z < h ? (z > h - 1 ? met(P.edge) : z > h - 1.8 ? met(P.ironLo) : iron(x, y, z, 1.1)) : null; });
    skull(f, 0, -17, 27.4, 1.62, { thick: 0.8, horns: 6.4, rise: 0.55 });
    for (const k of [-1, 1]) {
      for (const [x, z] of [[4.4, 34], [13.4, 31.4], [14.4, 23]]) bolt(f, k * x, -f.top(k * x, z) || -15, z);
      for (const [x, y, z] of [[13.6, -13.4, 34.6], [12.8, -15.4, 9.4]]) bolt(f, k * x, y, z, 1.7);
      chain(f, [[k * 13.6, -14.8, 34], [k * 15.2, -17, 25], [k * 10.6, -17, 15.6], [k * 12.8, -16.4, 9]], P.ironHi, 1.15);
      chain(f, [[k * 12.8, -16.4, 8.4], [k * 8, -17.4, 2.6], [k * 2.6, -17, 5]], P.ironHi, 0.95);
    }
    // The skirt: iron tassets edged like teeth, a tongue of branded hide between the front pair.
    trunk(f, -19, 1.4, (z) => 17.4 - z * 0.14, (z) => 15.4 - z * 0.12, (z) => 15.4 - z * 0.12, (p) => {
      const w = 7.3, k = Math.floor((p.u + w / 2) / w), q = wrapT(p.u + w / 2, w) - w / 2, aq = Math.abs(q), z = p.z;
      if (k === 0 && p.front) return null;
      if (aq > w / 2 - 0.4) return null;
      const foot = -17.6 + Math.abs(wrapT(p.u + w / 2, w / 2) - w / 4) * 1.9;
      if (z < foot) return null;
      if (z < foot + 1.2) return met(P.edge);
      if (aq > w / 2 - 1.1) return met(P.ironHi);
      if (z < foot + 1.6) return met(P.ironLo);
      if (Math.abs(z + 6.4) < 0.7) return P.hornLo;
      if (Math.hypot(aq - 2.1, z + 2.6) < 0.9) return met(P.edge);
      return iron(p.u, 5, z, z > -6.4 ? 1.12 : 1);
    }, { inner: 1.5 });
    f.fill(-4.4, -19, -25, 4.4, -13, 1, (x, y, z) => { const ax = Math.abs(x), foot = -24 + ax * 1.1, s = -16 + z * 0.1; if (y < s - 0.7 || y > s + 0.7 || z < foot || ax > 4) return null; return mark(x, z + 9.6, 2.4) ? burn(0.75) : ax > 3.3 || z < foot + 1 ? P.brand : hide(x, z, 4); });
    // The buckle: a small skull of iron.
    skull(f, 0, -15.6, 5.6, 0.98, { iron: true, jaw: false, thick: 0.8 });
    return stand(f);
  }], ['back', () => {
    const f = piece(GRAIN.body, 16, [10, 32], [6, 44]);
    for (const [z, h, x] of [[33, 13, 0], [26, 11, 0], [19, 9, 0], [12, 7, 0]]) claw(f, [[x, 14, z], [x, 14 + h * 0.6, z + h * 0.12], [x, 15 + h, z + h * 0.66]], 2.4, P.hornLo, P.horn, P.hornTip);
    for (const k of [-1, 1]) claw(f, [[k * 7, 14, 31], [k * 9.6, 20, 32], [k * 12, 23, 40]], 2.2, P.hornLo, P.horn, P.hornTip);
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-16, 26], [-20, 22], [-16, 34]);
    // Three iron lames down the upper arm, then the skull over the point of the shoulder.
    f.lathe(-13, 3, (z) => 12.6 + wrapT(z + 13, 5) * 0.24, (z, ang, q, x) => (x < -7 ? null : lames(z + 13, ang * 12, 5)), { cx: 1, cy: 1 });
    const g = sideways(f);
    skull(g, 1, 6.4, 7.6, 2.55, { jaw: false, thick: 1.02 });
    f.lathe(9, 16, prof([9, 13], [16, 9]), (z, ang, q, x) => (x > 6 ? null : iron(x, ang * 9, z, 1.05)), { cx: 1, cy: 1 });
    for (const k of [-1, 1]) f.tube([[7, 1 + k * 8, 13], [9, 1 + k * 15, 14], [11, 1 + k * 18, 21], [9, 1 + k * 14, 29]], [3, 0.35], HORN(10, 0.35));
    for (const [y, h] of [[-6, 11], [1, 14], [8, 11]]) claw(f, [[-2, y, 14], [-1, y * 1.1, 14 + h * 0.6], [5, y * 1.2, 15 + h]], 2.3, P.hornLo, P.horn, P.hornTip);
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-12, 18], [-12, 20], [-16, 10]);
    f.lathe(-14, 0, prof([-14, 9.3], [-11.6, 8.8], [-4, 9.5], [0, 9.9]), (z, ang) => (Math.abs(ang) < 0.13 && z > -11 && z < -3 ? burn(0.9 - Math.abs(ang) * 4) : Math.abs(ang) < 0.24 && z > -11.8 && z < -2.2 ? met(P.ironLo) : z < -13 || z > -1 ? met(P.ironHi) : lames(z, ang * 8, 4.4)), { cy: 1 });
    claw(f, [[0, 8, -2], [0, 14, -1], [0, 16.6, 6]], 2.7, P.hornLo, P.horn, P.hornTip);
    for (const z of [-10, -5]) claw(f, [[8, 3, z], [12.4, 4.6, z + 2], [13.6, 7, z + 7]], 1.8, P.hornLo, P.horn, P.hornTip);
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-15, 13], [-17, 3]);
    // Lames down every finger, a slit of fire at the knuckle.
    fingers(f, (t, i, e) => { const j = wrapT(t * 6 + (i & 1) * 0.3, 1); return Math.abs(t - 0.4) < 0.035 && e < 0.5 ? burn(0.9) : j < 0.2 ? met(P.ironLo) : j < 0.36 ? met(P.ironHi) : met(P.iron); });
    f.lathe(-7.4, 0.6, prof([-7.4, 7.4], [-4, 8.5], [0.6, 8]), (z, ang, q, x) => (x < 1.6 ? null : wrapT(z, 2.7) < 0.5 ? met(P.ironLo) : iron(x, ang * 8, z, 1.15)), { cy: 1 });
    for (const x of [-5.4, 0.2, 5.6]) claw(f, [[x, -5.4, -4.6], [x, -9.6, -5.4], [x, -11.6, -10]], 1.5, P.ironLo, P.ironMid, P.edge);
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-12, 14], [-13, 8], [-28, 0]);
    f.lathe(-26, -6, prof([-26, 9.9], [-6, 10.8]), (z, ang, q, x, y) => (y > 3 || x < -6 ? null : Math.abs(x - 1.4) < 0.5 ? met(P.ironHi) : lames(z, ang * 9, 6.6)), { cx: 1, cy: 0.6 });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-12, 16], [-22, 11], [-24, 12]);
    f.lathe(-23, -4, prof([-23, 9.8], [-14, 10.4], [-4, 9.6]), (z, ang, q, x, y) => {
      if (y > 4) return null;
      const u = Math.abs(x - 1);
      if (y < 0 && u < 0.9 && z > -21 && z < -8) return burn(1 - u * 0.7);
      if (y < 0 && u < 1.7) return met(P.ironLo);
      if (z < -22 || y > 3.2) return met(P.ironHi);
      return y < 0 && u < 2.6 ? met(P.ironHi) : iron(x, y, z, 1.06);
    }, { cx: 1, cy: 0.4 });
    // A mouth for a knee: lips of iron, fire down the throat, teeth top and bottom.
    f.orb(1, -8, 0.4, 7.4, 6.4, 7.4, (dx, dy, dz, x, y, z) => { const m = Math.hypot(dx / 0.74, dz / 0.52); return dy < -0.2 && m < 1 ? (m < 0.84 && dy < -0.7 ? null : burn(1.02 - m * 0.7)) : m < 1.14 && dy < 0 ? met(P.ironLo) : iron(x, y, z, 1.18); }, 2.3);
    for (const x of [-4, -1, 2, 5]) { spike(f, [x + 0.5, -13.4, 4.4], [x + 0.5, -14, 0.6], 1.15); if (x < 5) spike(f, [x + 2, -13.4, -3.6], [x + 2, -14, 0.2], 1.05); }
    claw(f, [[1, -10, 6.4], [1, -14.6, 9], [1, -14, 14]], 2.2, P.hornLo, P.horn, P.hornTip);
    for (const k of [-1, 1]) f.tube([[1 + k * 6, -8, 4], [1 + k * 10, -10, 5], [1 + k * 11, -11, 10]], [1.8, 0.35], CLAW);
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-12, 14], [-26, 14], [-9, 5]);
    // Cloven: two toes of black horn out of a boot of iron, coals under the sole.
    f.fill(-9, -17, -8.2, 11, 10.6, 3, (x, y, z) => {
      const u = x - 1, w = y < -10 ? 9.2 : 8.8, h = y < -6 ? 1.4 + (y + 6) * 0.42 : 2.4;
      const q = Math.abs(u) / w;
      if (q > 1 || z > h || (q ** 4 + (y > 6 ? ((y - 6) / 4.4) ** 2 : 0)) > 1) return null;
      if (z < -7.2) return q > 0.72 || y > 7 ? burn(0.35 + noise(x, y, z, 1.6, 9) * 0.5) : P.hornLo;
      if (y < -8 && Math.abs(u) < 1) return burn(0.4);
      if (z > h - 0.9) return met(P.ironHi);
      return lames(-y + 40, u, 5, z < -5 ? 0.8 : 1.1);
    });
    for (const k of [-1, 1]) f.tube([[1 + k * 4.9, -12, -4.6], [1 + k * 5.4, -18, -5.4], [1 + k * 3.6, -23.6, -7]], (t) => lerp(4.4, 1.5, t), (t, q, x, y, z, side) => tone(t < 0.18 ? met(P.ironHi) : blend(P.horn, P.hornHi, t), wrapT(t * 9, 1) < 0.16 ? 0.7 : 1.05), { flat: 1 });
    claw(f, [[1, 9, -3], [1, 13, -1], [1, 13, 5]], 2, P.hornLo, P.horn, P.hornTip);
    ring(f, 2.6, 8.6, P.ironHi, { w: 1.2, cx: 1 });
    return stand(f);
  }]],
};

const leather = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, 24, [-26, 20], [-6, 44]);
    // A cowl of red hide, open over the eyes, with a seam sewn up the middle of it.
    dome(f, -4, 14, 28.4, 13.8, 14.6, 14.6, (p) => {
      const ax = Math.abs(p.u), z = p.z;
      const o = Math.hypot(ax / 9.6, (z - 11.6) / 6.4);
      if (p.front && o < 1) return null;
      if (p.front && o < 1.16) return P.hideLo;
      if (z < -3) return P.brand;
      if (z > 12 && ax < 1.6 || (z > 14 && Math.abs(p.x) < 1.5)) return wrapT(p.y + z, 2.6) < 0.8 ? met(P.ironHi) : P.hideLo;
      return hide(p.u, z, 5, 0.3);
    }, { core: P.hideLo, flare: (z) => (z < 6 ? (6 - z) * 0.022 : 0) });
    // Hollow it behind the opening, for the face.
    f.fill(-9, -16, 5, 9, -2, 18, (x, y, z) => (Math.hypot(x / 9.2, (z - 11.6) / 6.1) < 1 ? 0 : null));
    f.tube([[-10, -9, 15.4], [-5.4, -14, 17.6], [0, -15.6, 16.8], [5.4, -14, 17.6], [10, -9, 15.4]], 1.7, (t, q, x, y, z) => (wrapT(t * 14, 1) < 0.16 ? P.brand : hide(x, z, 6)));
    for (const k of [-1, 1]) {
      f.tube([[k * 6.6, -11.6, 19], [k * 9, -16, 23], [k * 10.4, -16.4, 30], [k * 8.4, -13, 36]], [3, 0.35], HORN(9, 0.3));
      f.orb(k * 6.8, -11.6, 19.4, 3.8, 3.6, 2.4, (dx, dy, dz) => (Math.abs(dz) < 0.24 ? met(P.ironLo) : met(P.ironHi)));
    }
    // The half mask: a plate of iron, its teeth clenched.
    trunk(f, -1, 7.6, 11.4, (z) => 15.8 - Math.abs(z - 3) * 0.12, 4, (p) => {
      if (!p.front || p.y > -3) return null;
      const ax = Math.abs(p.u), z = p.z, top = 7.4 - ax * 0.12;
      if (z > top) return null;
      if (z > top - 1) return met(P.ironHi);
      const bite = z - 3 - (Math.abs(wrapT(p.u, 3.2) - 1.6) - 0.8) * 2.6;
      if (ax < 9.8 && Math.abs(bite) < 0.6) return p.d < 0.8 ? null : burn(0.3);
      if (ax < 9.8 && Math.abs(z - 3) < 2.6) return bite > 0 ? met(P.ironHi) : met(P.ironMid);
      return iron(p.u, 2, z, 1.05);
    }, { core: P.ironLo });
    for (const k of [-1, 1]) for (const z of [1, 5]) bolt(f, k * 10.4, -8.6, z, 1);
    // The points of the cowl hang over the collar.
    f.tube([[0, 12, 18], [0, 15.6, 8], [0, 15, -3]], [4, 2], (t, q, x, y, z) => hide(x, z, 7));
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 25, [-23, 18], [-24, 44]);
    trunk(f, 0, 38, prof([0, 16.9], [11, 16.6], [24, 17.5], [34, 17.4], [38, 13.6]), prof([0, 14.9], [9, 14.9], [12, 13.4], [24, 15.2], [31, 14.8], [38, 11.4]), prof([0, 14.9], [12, 14], [26, 14.8], [38, 11.4]), (p) => {
      const ax = Math.abs(p.u), z = p.z;
      if (z < 7.6) return z < 0.8 || z > 6.8 ? P.hornLo : wrapT(p.u, 4) < 1.1 && Math.abs(z - 3.8) < 0.9 ? met(P.ironHi) : tone(P.horn, 1.1);
      // Laced up the sides with chain.
      if (ax > 13 && ax < 19) { const v = wrapT(z, 4.4) / 4.4, w = (ax - 13) / 6; return Math.abs(v - w) < 0.1 || Math.abs(v - 1 + w) < 0.1 ? met(P.ironHi) : tone(P.hideLo, 0.8); }
      if (Math.abs(ax - 13) < 0.6 || Math.abs(ax - 19) < 0.6) return P.brand;
      // Two straps of black leather cross on the breast and again on the back.
      const s = Math.abs(Math.abs(p.u) - (z - 12) * 0.56);
      if (z > 9 && s < 2) return s < 0.6 && wrapT(z, 4) < 1.2 ? met(P.edge) : strap(s, 2);
      if (p.front && mark(p.u, z - 27, 4) && p.d < 1.2) return burn(0.42);
      if (p.front && ax < 0.6 && z < 19) return P.hideLo;
      if (p.front && z > 12 && z < 21 && ax < 8 && wrapT(z + ax * 0.24, 3.2) < 0.5) return P.hideLo;
      return hide(p.u, z, 8, 0.24);
    }, { core: P.hideLo });
    // The collar: black hide turned back, claws standing in it.
    f.fill(-13, -13, 33, 13, 13, 43, (x, y, z) => { const r = Math.hypot(x, y * 1.06), h = 38 + Math.max(0, y) * 0.3; return r > 8.4 && r < 11.6 && z < h ? (z > h - 1 ? P.hideHi : tone(P.horn, 0.94 + noise(x, y, z, 1.4, 3) * 0.2)) : null; });
    for (let i = 0; i < 9; i++) { const a = -0.2 + (i / 8) * 3.54, c = Math.cos(a), s = Math.sin(a); if (s > -0.3) claw(f, [[c * 10, s * 9.4, 36.6], [c * 13, s * 12.2, 39.6], [c * 13.4, s * 12.6, 43.6]], 1.4, P.hornLo, P.horn, P.hornTip); }
    // The buckle is a biting mouth.
    f.orb(0, -14.6, 4, 6, 3, 4.6, (dx, dy, dz, x, y, z) => { const m = Math.hypot(dx / 0.72, dz / 0.56); return m < 1 ? (dy < -0.62 ? null : burn(1 - m * 0.6)) : iron(x, y, z, 1.25); }, 2.3);
    for (const x of [-3, 0, 3]) { spike(f, [x, -17.2, 6.6], [x, -17.4, 3.6], 1); if (x) spike(f, [x * 0.5, -17.2, 1.4], [x * 0.5, -17.4, 4.2], 0.9); }
    // Skirt of hide strips, ends branded.
    trunk(f, -17, 1, (z) => 17 - z * 0.1, (z) => 15.2 - z * 0.1, (z) => 15.2 - z * 0.1, (p) => {
      const w = 5.6, k = Math.floor(p.u / w), q = Math.abs(wrapT(p.u, w) - w / 2), foot = -11 - hash3(k, 3, 0, 87) * 5 + Math.max(0, q - 0.6) * 1.5;
      if (q > w / 2 - 0.35 || p.z < foot) return null;
      return p.z < foot + 1 ? P.brand : q > w / 2 - 0.95 ? P.hideLo : Math.hypot(q, p.z - foot - 3.6) < 0.9 ? met(P.edge) : k & 1 ? tone(P.horn, 1.1) : hide(p.u, p.z, 9);
    }, { inner: 1.3 });
    chain(f, [[-14, -14, 4], [-9, -17.6, -3], [-3, -17.6, -5], [3, -17.4, 0]], P.ironHi, 1);
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-15, 22], [-17, 19], [-14, 28]);
    f.orb(1, 1, 3, 13.4, 13, 11, (dx, dy, dz, x, y, z) => (z < -5 + Math.abs(Math.sin(Math.atan2(dy, dx) * 5)) * 2.4 || x < -9 ? null : z < -4 + Math.abs(Math.sin(Math.atan2(dy, dx) * 5)) * 2.4 ? P.brand : Math.abs(z - 4) < 1.3 ? (wrapT(Math.atan2(dy, dx) * 3.2, 1) < 0.2 ? met(P.edge) : strap(z - 4, 1.3)) : hide(Math.atan2(dy, dx) * 13, z, 11, 0.4)), 2.3);
    for (const [y, h, x] of [[-8, 9, 5], [-2.6, 12, 6], [3.4, 12, 6], [9, 9, 5]]) { claw(f, [[x, y, 11.6], [x + 3.4, y * 1.1, 13 + h * 0.5], [x + 2, y * 1.16, 13 + h]], 2.1, P.hornLo, P.horn, P.hornTip); f.orb(x, y, 12, 2.5, 2.5, 1.3, met(P.ironHi)); }
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, 13, [-10, 13], [-16, 3]);
    f.lathe(-14, 0, prof([-14, 8.7], [-11, 8.2], [-3, 8.8], [0, 9.5]), (z, ang) => (z < -13 || z > -1 ? P.brand : hide(ang * 8, z, 12, 0.3)), { cy: 1 });
    // Chain wound to the elbow.
    const coil = []; for (let i = 0; i <= 26; i++) { const a = i * 0.9; coil.push([Math.cos(a) * 8.6, 1 + Math.sin(a) * 8.6, -12 + i * 0.4]); }
    f.tube(coil, 0.95, (t) => met(wrapT(t * 44, 1) < 0.3 ? P.ironLo : wrapT(t * 22, 1) < 0.5 ? P.edge : P.ironHi));
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-18, 13], [-17, 3]);
    // Red hide stitched over the fingers, horn at the tips.
    fingers(f, (t, i, e) => (t > 0.88 ? P.horn : wrapT(t * 5, 1) < 0.16 ? P.hornLo : e < 0.24 && wrapT(t * 15, 1) < 0.4 ? met(P.edge) : tone(P.hide, 0.92 + (i & 1) * 0.1)));
    f.lathe(-2.4, 0.4, 8.6, (z, ang) => (wrapT(ang * 2.55, 1) < 0.2 ? met(P.edge) : strap(z + 1, 1.6)), { cy: 1 });
    for (const x of [-5.4, 0.2, 5.6]) claw(f, [[x, -4.6, -2.6], [x * 1.05, -10.6, -2.8], [x * 1.1, -15, -7]], 1.8, P.hornLo, P.horn, P.hornTip);
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-12, 15], [-13, 12], [-26, -4]);
    for (const z of [-11, -19]) f.lathe(z - 1.5, z + 1.5, 10.4, (q, ang) => (wrapT(ang * 1.6, 1) < 0.14 ? met(P.edge) : strap(q - z, 1.5)), { cx: 1, cy: 0.6 });
    claw(f, [[10, -2, -9], [13, -3.4, -14], [11.6, -4, -21]], 1.8, P.hornLo, P.horn, P.hornTip);
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-14, 16], [-18, 11], [-22, 8]);
    f.orb(1, -5.4, -0.6, 8, 6, 7, (dx, dy, dz, x, y, z) => (Math.abs(Math.abs(dz) - 0.62) < 0.1 ? P.brand : hide(x, z, 13)), 2.3);
    claw(f, [[-6.4, -8, 4.4], [-2, -13, 2.4], [4, -13.4, -1], [8.4, -10.4, -6]], 2.9, P.hornLo, P.horn, P.hornTip);
    for (const x of [-3.4, 4.4]) f.block(x, -10.4, x < 0 ? 1.4 : -1, 1.1, 3.8, 4, (px, py, pz) => (wrapT(pz, 2.4) < 0.7 ? met(P.edge) : P.hornLo), 0.8);
    for (const z of [-9.6, -16]) f.lathe(z - 1.3, z + 1.3, 9.9, (q, ang) => (wrapT(ang * 1.6 + 0.3, 1) < 0.14 ? met(P.edge) : strap(q - z, 1.3)), { cx: 1, cy: 0 });
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-12, 14], [-25, 13], [-9, 8]);
    // Red hide turned down over a black boot.
    f.lathe(-0.6, 6, prof([-0.6, 11.4], [3.6, 10.6], [6, 9.6]), (z, ang) => (z < 0.6 + Math.abs(Math.sin(ang * 6)) * 1.8 ? (z < -0.2 + Math.abs(Math.sin(ang * 6)) * 1.8 ? null : P.brand) : hide(ang * 11, z, 14)), { cx: 1 });
    f.fill(-9, -17, -8.2, 11, 10, 0, (x, y, z) => { const u = x - 1, h = y < -5 ? 0 + (y + 5) * 0.34 : 0; const q = (Math.abs(u) / 8.8) ** 3.4 + (y < -11 ? ((y + 11) / 5.8) ** 2 : y > 5 ? ((y - 5) / 4.6) ** 2 : 0); if (q > 1 || z > h) return null; return z < -7 ? P.hornLo : Math.abs(z + 5.4) < 0.4 ? P.hideLo : Math.abs(y + 6) < 1.4 || Math.abs(y + 1) < 1.4 ? (Math.abs(u) < 1.4 ? met(P.edge) : P.brand) : tone(0x3a2a30, 0.94 + noise(x, y, z, 1.6, 5) * 0.2); });
    for (const k of [-1, 1]) claw(f, [[1 + k * 3.8, -13, -4], [1 + k * 4.4, -19.6, -2.6], [1 + k * 4.2, -23, -7]], 2.3, P.hornLo, P.horn, P.hornTip);
    return stand(f);
  }]],
};

const cloth = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, 24, [-24, 24], [-10, 58]);
    // A deep hood, drawn to a point behind, edged in red.
    dome(f, -8, 13, 30, 14.4, 16.4, 15.6, (p) => {
      const ax = Math.abs(p.u), z = p.z, o = Math.hypot(ax / 10, (z - 10) / (z < 10 ? 15 : 9));
      if (p.front && o < 1) return null;
      if (p.front && o < 1.13) return P.hideHi;
      if (p.front && o < 1.2) return P.brand;
      return tone(0x2a2432, step(1 + Math.sin(p.u * 0.7 + z * 0.12) * 0.18, 0.14));
    }, { core: 0x16121c, crown: 1.7, flare: (z) => (z < 8 ? (8 - z) * 0.02 : 0) });
    f.fill(-10, -18, -8, 10, -2, 19.4, (x, y, z) => (Math.hypot(x / 9.7, (z - 10) / (z < 10 ? 14.6 : 8.7)) < 1 ? 0 : null));
    f.tube([[0, 8, 25], [0, 16, 23], [0, 20, 15], [0, 19, 8]], [7, 1], (t, q, x, y, z) => tone(0x2a2432, 0.94 + Math.sin(x * 1.1) * 0.12));
    // A ring of horns round the brow on a band of iron.
    trunk(f, 17.6, 20.6, 14.2, 15.4, 14.6, (p) => (Math.abs(p.z - 19.1) > 1 ? met(P.edge) : wrapT(p.u, 4) < 1 ? burn(0.7) : met(P.ironMid)), { pow: 2.1, core: P.ironLo });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), h = i === 0 ? 13 : i % 2 ? 9 : 10.6; claw(f, [[c * 13.4, s * 14.2, 19], [c * 17, s * 17.6, 19 + h * 0.4], [c * 15.6, s * 16.2, 19 + h]], i === 0 ? 2.2 : 1.8, P.hornLo, P.horn, P.hornTip); }
    // One flame over it, that nothing feeds.
    f.orb(0, 0, 36.4, 2.6, 2.6, 3, (dx, dy, dz, x, y, z) => burn(0.75 + dz * 0.2 - Math.hypot(dx, dy) * 0.3));
    flame(f, 0, 0, 37, 18, 4.4, FIRE, { seed: 5, lean: 1 }); flame(f, -2.4, 1, 36, 11, 2.6, FIRE, { seed: 6, lean: -2 }); flame(f, 2.6, -1, 36, 12, 2.6, FIRE, { seed: 7, lean: 2 });
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 31, [-28, 27], [-40, 44]);
    trunk(f, 0, 38, prof([0, 16.8], [11, 16.6], [24, 17.3], [34, 17], [38, 13.4]), prof([0, 14.8], [9, 14.6], [12, 13.2], [24, 14.6], [38, 11.2]), prof([0, 14.8], [12, 14], [38, 11.2]), (p) => {
      const ax = Math.abs(p.u), z = p.z;
      if (z < 7.4 && z > 0.6) return z > 6.4 || z < 1.6 ? met(P.ironHi) : wrapT(p.u, 3.4) < 0.7 ? P.hornLo : met(P.ironMid);
      // Lapped across the breast, the edge of it red.
      const lap = p.u + (z - 24) * 0.44;
      if (p.front && Math.abs(lap) < 0.9) return P.hideHi;
      return shroud(p.u + (lap > 0 && p.front ? 3 : 0), 0.1 + (38 - z) * 0.005, z, 1.1);
    }, { core: 0x16121c });
    // The mantle over the shoulders, its hem already alight.
    trunk(f, 24, 40, (z) => lerp(20.4, 11, ((z - 24) / 16) ** 1.5), (z) => lerp(17.4, 10.4, ((z - 24) / 16) ** 1.5), (z) => lerp(17.4, 10.4, ((z - 24) / 16) ** 1.5), (p) => {
      const h = p.z - 24.4, t = tongues(p.u, 4.4) * 0.6, slope = Math.max(0, 6.6 - Math.abs(p.u) * 0.9);
      if (h < 3.4 - t + (p.front ? slope : 0)) return null;
      const e = h - 3.4 + t - (p.front ? slope : 0);
      return e < 0.8 ? burn(0.9) : e < 1.8 ? burn(0.35) : shroud(p.u, Math.max(0.05, 0.86 - e * 0.09), p.z, 1.3);
    }, { inner: 2, pow: 2.3 });
    // The robe: it reddens as it falls and ends in tongues of flame.
    trunk(f, -39, 1, (z) => 17 - z * 0.24, (z) => 15 - z * 0.22, (z) => 15 - z * 0.24, (p) => {
      const t = tongues(p.u), foot = -31.5 - t, e = p.z - foot;
      if (e < 0) return null;
      if (Math.abs(p.u) < 5.6 && p.front) return null;
      if (p.z < -25) { const q = (p.z + 25) / (foot + 25); if (q > 0.72) return burn(1.1 - (q - 0.72) * 2); if (q > 0.36) return burn(0.35 + noise(p.u, 0, p.z, 1.6, 17) * 0.24); }
      return shroud(p.u, Math.min(1, -p.z / 27), p.z);
    }, { inner: 1.7, pow: 2.3 });
    // A stole of brands, black hide burnt through, hanging to the knee; a skull that burns for a clasp.
    f.fill(-6, -26, -34, 6, -12, 24, (x, y, z) => {
      const ax = Math.abs(x), s = z > 9 ? -15.4 : z > 0 ? -15.6 : -15.8 + z * 0.22, foot = -33 + ax * 1.2;
      if (ax > 5.4 || y < s - 0.8 || y > s + 0.9 || z < foot) return null;
      if (ax > 4.6 || z < foot + 1.1) return met(P.ironHi);
      const v = wrapT(z + 33, 9.4);
      return mark(x, v - 4.9, 2.1) ? burn(0.85 - Math.abs(x) * 0.08) : v < 0.6 ? P.hideHi : tone(0x2a1a22, 0.95 + noise(x, z, 0, 1.4, 18) * 0.2);
    });
    skull(f, 0, -15.8, 28.6, 1.3, { thick: 0.9, horns: 4.4, rise: 0.8 });
    for (const k of [-1, 1]) { chain(f, [[k * 4, -16, 27], [k * 10, -16.6, 24.6], [k * 14, -13, 30], [k * 12, -8, 36]], P.ironHi, 1); chain(f, [[k * 15, -10.4, 3], [k * 11, -17.4, -3], [k * 6, -17.8, 1]], P.ironHi, 0.95); }
    // Small keys on the girdle.
    for (const [x, z] of [[-11, -4], [-8.4, -5], [10, -4.6]]) { f.tube([[x, -18, z], [x, -18.4, z - 6]], 0.7, met(P.edge), { curve: false }); ringAt(f, x, -18, z + 1, 1.5); f.block(x + 1, -18.4, z - 5.2, 1.2, 0.6, 0.7, met(P.edge), 0.2); }
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-15, 20], [-17, 19], [-20, 18]);
    f.lathe(-18, 13, prof([-18, 15], [2, 14.2], [8, 12.4], [11.4, 9], [13, 3]), (z, ang, q, x) => { const a = ang * 12, foot = -9 - tongues(a, 4.6) * 0.8; return z < foot || x < -9 || (q < 0.84 && z < -6) ? null : z < foot + 1 ? burn(0.7) : z < foot + 2 ? P.hideHi : shroud(a, 0.55 - (z + 9) * 0.026, z, 1.2); }, { cx: 1, cy: 1 });
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, 17, [-16, 20], [-24, 3]);
    // Long torn sleeves, burning at the cuff.
    f.lathe(-23, 1, prof([-23, 14.6], [-12, 11.4], [1, 8.8]), (z, ang, q) => {
      const a = ang * 11, foot = -14.6 - tongues(a, 4.4) - Math.max(0, Math.sin(ang)) * 2;
      if (z < foot || (q < 0.84 && z < -9)) return null;
      return z < foot + 2 ? burn(1) : z < foot + 4.4 ? burn(0.36 + noise(a, z, 0, 1.4, 19) * 0.2) : shroud(a, Math.min(1, 0.3 - z * 0.05), z, 1.1);
    }, { cy: 1.4 });
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-9, 13], [-17, 3]);
    // Black wrappings, a ring of iron on each finger and one of fire on the third.
    fingers(f, (t, i) => (Math.abs(t - 0.36) < 0.05 ? (i === 2 ? burn(0.85) : met(P.ironHi)) : wrapT(t * 9 + i * 0.4, 1) < 0.22 ? P.hornLo : P.horn), 2.15);
    const coil = []; for (let i = 0; i <= 16; i++) { const a = i * 1; coil.push([Math.cos(a) * 7.9, 1 + Math.sin(a) * 7.8, -6 + i * 0.36]); }
    f.tube(coil, 0.85, (t) => met(wrapT(t * 30, 1) < 0.3 ? P.ironLo : P.ironHi));
    return stand(f);
  }]],
  legs: [['knee', () => {
    const f = piece(GRAIN.body, [-14, 16], [-16, 15], [-25, 6]);
    // The under-skirts: three layers, each a little redder.
    [[4, 10, 0.3], [-6, 11, 0.5], [-14, 12, 0.72]].forEach(([top, r, t], i) => f.lathe(top - 11, top, (z) => r + (top - z) * 0.09, (z, ang, q) => { const a = ang * 11, foot = top - 8 - tongues(a + i * 3, 4.6) * 0.34; return z < foot ? null : z < foot + 0.9 ? (i === 2 ? burn(0.8) : P.hideHi) : shroud(a, t, z, 1.1); }, { cx: 1, cy: 0.4 }));
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-12, 14], [-21, 17], [-9, 13]);
    f.fill(-9, -20, -8.2, 11, 10, 1, (x, y, z) => { const u = x - 1, h = y < -4 ? 0.6 + (y + 4) * 0.42 : 0.6; const q = (Math.abs(u) / 8.6) ** 3 + (y < -9 ? ((y + 9) / 9.4) ** 2 : y > 5 ? ((y - 5) / 4.4) ** 2 : 0); if (q > 1 || z > h) return null; return z < -7.2 ? P.brand : z > h - 0.8 ? P.hideLo : Math.abs(z + 5) < 0.4 ? P.hide : tone(0x2a2432, 0.95 + noise(x, y, z, 1.5, 6) * 0.2); });
    flame(f, 1, 9.6, -3, 15, 2.8, FIRE, { seed: 11, lean: 1.4 }); flame(f, -1.4, 9.4, -4, 9, 2, FIRE, { seed: 12, lean: -1.4 });
    f.tube([[1, -17, -5], [1, -20, -4], [1, -19.6, 0]], [2, 0.4], P.hideHi);
    return stand(f);
  }]],
};
/** A small ring standing in the x-z plane. */
function ringAt(f, x, y, z, r) { const pts = []; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2; pts.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]); } f.tube(pts, 0.5, met(P.edge)); }

/** Pieces by set and slot: [joint, sculpt] pairs. */
export const PIT_REGALIA = { hellset: plate, hellleather: leather, hellcloth: cloth };

/* ------------------------------ the body beneath ------------------------------ */

const mod = (n, m) => ((n % m) + m) % m;
// Whole bands of one tone: little of this shows, and even tones mesh into few faces.
const ironUnder = (x, y) => { const v = mod(y, 5); return v === 4 ? P.ironHi : v === 0 ? P.ironLo : P.iron; };
const hideUnder = (x, y) => (mod(y, 6) === 0 ? 0x5c141d : 0x761c26);
const wool = () => 0x2a2432;
const wine = (x, y) => (y < 14 ? 0x64202a : 0x3a1a26);

/** Plain cover for a set whose armour is hung on the joints: `body` for the trunk and arms, `legs` for the legs. */
export function underlay(K, { helm, body, arm = body, legs = body, boots = legs, open = false }) {
  const { capShell, hoodShell, bodyShell, shoulderTop, limb } = K;
  return {
    paintHelm(H, rowY) { (open ? hoodShell : capShell)((x, y, z, c) => H.set(x, y, z, c), rowY, helm, open ? { r: 6.7, crown: 1.4 } : { r: 6.6, crown: 1.4, low: 1 }); },
    paintChest(T, ty) { const set = (x, y, z, c) => T.set(x, ty(y), z, c); bodyShell(set, 0, 18, body, 13); shoulderTop(set, 18, body); },
    paintArm(A, set) { limb(set, 1, 17, arm, 2, 11, 2, 11); },
    paintLeg(set, flags) { if (flags.legs) limb(set, 12, 24, legs, 2, 11, 2, 11); if (flags.boots) limb(set, 0, 12, boots, 2, 11, 2, 11); },
  };
}
export const pitArmor = (K) => ({
  hellset: () => underlay(K, { helm: ironUnder, body: ironUnder, legs: ironUnder }),
  hellleather: () => underlay(K, { helm: hideUnder, body: hideUnder, legs: hideUnder, boots: () => 0x3a2a30, open: true }),
  hellcloth: () => underlay(K, { helm: wool, body: wool, legs: wine, boots: wool, open: true }),
});
const belt = (c) => (x, y, z, b) => (b ? P.ironHi : c);
export const PIT_COVER = {
  hellset: { skin: ironUnder, belt: belt(P.hideLo) },
  hellleather: { skin: hideUnder, belt: belt(P.horn) },
  hellcloth: { skin: wool, belt: belt(P.ironMid) },
};
