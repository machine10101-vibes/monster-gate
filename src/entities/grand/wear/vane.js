import { hash3 } from '../../../engine/voxel.js';
import { forge, met, tone, blend, lerp, ease, prof, poly, steel, groove, wraps, ring, chain } from '../../forgeKit.js';
import { GRAIN, piece, trunk, dome, sideways, fingers, stand } from '../../regalia.js';
import { C, silver, fluted, lames, velvet, torn, vine, bloom, weep, wet, beads, drape, rivet, noise, wrapT } from '../castleKit.js';

/**
 * What Ser Aldric Vane, the Bleeding Knight of Castle Sangrave, wears and leaves (src/data/sangraveGear.js): the Bleeding
 * Plate, the Broken Oath, his great sword Weeping Oath, the mace Penitent and his torn colours. Fluted tournament plate
 * over red, thorn round every edge, a rose on the breast, and none of it dry.
 */

/** The white rose of Vane. */
const WHITE_ROSE = [0xa89a94, 0xe8dcd4, 0xffffff];

const plate = {
  helm: [['head', () => {
    const f = piece(GRAIN.head, [-18, 18], [-28, 34], [-6, 52]);
    // The skull of it, fluted from the brow to a comb.
    dome(f, 0, 14.6, 29.4, 13.4, 14.4, 14.6, (p) => {
      const a = Math.atan2(p.x, -p.y);
      if (p.z < 1.4) return met(C.silverHi);
      if (Math.abs(p.z - 15.6) < 1) return Math.abs(p.z - 15.6) > 0.6 ? met(C.silverLo) : met(C.silverHi);
      return p.z > 15 ? fluted(a * 8.4 + 1.5, 4.8, 1.02) : fluted(p.u + 2.4, 4.8, p.front ? 1 : 0.96);
    }, { core: C.silverLo, flare: (z) => (z < 4 ? (4 - z) * 0.03 : 0) });
    f.tube([[0, -13.6, 18], [0, -9.6, 26.4], [0, 0, 30.4], [0, 9.8, 26.6], [0, 14.4, 15]], 1.5, (t) => met(wrapT(t * 22, 1) < 0.3 ? C.silverLo : wrapT(t * 11, 1) < 0.5 ? C.silverHi : C.silverMid));
    // The visor: drawn out to a beak, slit for the eyes, a tear cut down from each.
    const beak = prof([0, 1.6], [3.4, 5.4], [7.6, 7.4], [12, 4.4], [17, 0.8]);
    const tear = (z) => 6 - ease(9, 0, z) * 2.4;
    f.fill(-15, -26, 0, 15, 2, 17.6, (x, y, z) => {
      const ax = Math.abs(x), w = 14.4 - Math.max(0, 5 - z) * 0.36;
      if (ax > w || y > 1.4) return null;
      const front = 14.9 * Math.sqrt(1 - (ax / w) ** 2.4) + Math.max(0, 1 - ax / 10.4) ** 1.1 * beak(z);
      const d = y + front;
      if (d < 0) return null;
      if (d > 2.6) return undefined;
      const slit = Math.abs(z - 12.6 - ax * 0.1) < 0.95 && ax > 1.3 && ax < 11.4;
      if (slit) return d < 1.3 ? 0 : wet(0.95 - Math.abs(ax - 5.4) * 0.1);
      if (Math.abs(z - 12.6 - ax * 0.1) < 1.8 && ax < 12.2) return met(C.silverHi);
      // The tears: they well up under the slit and run in to the chin.
      const dx = Math.abs(ax - tear(z));
      if (z < 11 && z > 0.6 && dx < 0.62) return d < 0.5 ? 0 : wet(1 - dx);
      if (z < 11.4 && z > 0.6 && dx < 1.4) return met(C.silverLo);
      if (z > 16.4 || z < 1) return met(C.silverHi);
      if (ax < 0.6) return met(C.silverHi);
      // Breaths, in the shape of a rose, on the right cheek only: the left is the side that takes the lance.
      if (x > 6 && z < 9 && z > 2) { const a = Math.atan2(z - 5.4, x - 9.2), r = Math.hypot(z - 5.4, x - 9.2); if (Math.abs(r - 2) < 0.62 && wrapT(a * 0.955, 1) < 0.56) return d < 1 ? 0 : C.bloodDeep; if (r < 0.6) return d < 1 ? 0 : C.bloodDeep; }
      return fluted(x + 2.2, 4.4, 1.04);
    });
    for (const k of [-1, 1]) {
      // Where the visor turns: a little rose on a boss.
      f.orb(k * 14, -1.6, 13.4, 2, 4, 4, (dx, dy, dz) => met(Math.hypot(dy, dz) > 0.74 ? C.silverHi : C.silverMid));
      bloom(f, k * 15.4, -1.6, 13.4, 2.6, { to: [k, 0, 0], metal: true, cols: [C.silverLo, C.silverMid, C.silverHi] });
      vine(f, [[k * 0.4, -16.2, 17.2], [k * 7, -14, 17.8], [k * 12.2, -8.2, 17.4], [k * 14.4, -2, 17]], 0.75, { every: 4.2, thorn: 2.2, out: [k * 0.2, -0.1, 0.97] });
      weep(f, [[k * 3.6, -19.2, 1.2], [k * 3.3, -19, -1.4], [k * 3.2, -18.4, -3.6]], 0.6, 0.85);
    }
    // The gorget it locks to.
    trunk(f, -5.4, 1, (z) => 12.6 - z * 0.3, (z) => 14 - z * 0.34, (z) => 13.4 - z * 0.3, (p) => lames(p.z + 5.4, p.u, 3.2), { core: C.silverLo, inner: 3 });
    // The plume: out of a thorned socket, up as tall as the helm again, and down to the shoulders, wet at the ends.
    f.lathe(26, 32.4, prof([26, 3.6], [29.6, 2.4], [32.4, 3.4]), (z, a) => (z > 31.4 || wrapT(a * 0.955, 1) < 0.3 ? met(C.silverHi) : met(C.silverMid)), { cy: 7.6 });
    for (let i = 0; i < 9; i++) {
      const s = (i - 4) / 4, back = i % 2, up = 46.4 - Math.abs(s) * 4.6 - back * 3.4;
      const P = [[s * 1.2, 7.8, 31], [s * 3.6, 6.8 + back * 2, up - 3.4], [s * 6.4, 15 + back * 2.6, up], [s * 8.6, 23.4 + back, up - 11 - back * 4], [s * 8.2, 25.4 - Math.abs(s) * 2, 10 - back * 5 + Math.abs(s) * 4], [s * 7, 22 - Math.abs(s) * 2, 1 - back * 3 + Math.abs(s) * 5]];
      f.tube(P, prof([0, 1.1], [0.2, 2.5], [0.62, 3], [0.9, 1.9], [1, 0.5]), (t, q, x, y, z) => {
        if (t > 0.93) return wet(0.55);
        const c = t > 0.7 ? C.blood : i % 3 === 0 ? C.velvetHi : i % 3 === 1 ? C.velvetMid : 0xc4283e;
        return tone(c, q > 0.86 && wrapT(t * 13 + i * 0.4, 1) < 0.4 ? 0.8 : 1);
      }, { flat: 0.8 });
    }
    return stand(f);
  }]],
  chest: [['chest', () => {
    const f = piece(GRAIN.body, 25, [-28, 18], [-12, 46]);
    // The cuirass: full in the breast, nipped at the waist, red cloth where the plates part under the arms.
    trunk(f, 0, 38, prof([0, 16.8], [9, 15.8], [25, 18], [34, 17.6], [38, 13.6]), prof([0, 15], [8.6, 14.4], [15, 15.8], [25, 19], [32, 17.4], [38, 12]), prof([0, 15], [9, 13.8], [26, 14.8], [38, 11.4]), (p) => {
      const ax = Math.abs(p.u), z = p.z;
      if (z < 7.8) return z < 1 || z > 6.9 ? met(C.silverHi) : wrapT(p.u + 2, 5) < 1.1 ? met(C.silverMid) : tone(C.oxLo, 1.25);
      if (ax > 15.6 && ax < 20.6) return Math.abs(ax - 18.1) < 0.6 && wrapT(z, 3.4) < 1.6 ? met(C.silverMid) : velvet(p.u, 0.3, 0.9);
      if (Math.abs(ax - 15) < 0.7 || Math.abs(ax - 21.2) < 0.7) return met(C.silverHi);
      if (!p.front) return ax < 0.7 ? met(C.silverHi) : z > 35 ? met(C.silverHi) : fluted(p.u + 2.4, 4.8);
      // The neck of the plate, cut low and rolled.
      const neck = 35.4 - Math.max(0, 9 - ax) * 0.24;
      if (z > neck) return z > neck + 1.2 ? velvet(p.u, 0.2) : met(C.silverHi);
      // The waist plate comes up to a point over the breast plate.
      const point = 22.5 - ax * 0.86;
      if (Math.abs(z - point) < 0.7 && z > 9) return met(C.silverHi);
      if (z < point && z > point - 1.5 && z > 9) return met(C.silverLo);
      return z < point ? fluted(p.u + 2.2, 4.4, 0.95) : fluted(p.u + (z - 24) * p.u * 0.012 + 2.5, 5, 1.05);
    }, { core: C.silverLo });
    // The fauld: three lames over the hips, thorned along the lowest.
    trunk(f, -8, 1.6, (z) => 17 - z * 0.24, (z) => 15.4 - z * 0.24, (z) => 15.4 - z * 0.2, (p) => lames(p.z + 8, p.u, 3.2), { inner: 1.8 });
    const hem = []; for (let i = 0; i <= 12; i++) { const a = -Math.PI * 0.98 + (i / 12) * Math.PI * 0.96; hem.push([Math.cos(a) * 19, Math.sin(a) * 17.2, -7.6]); }
    vine(f, hem, 0.8, { every: 4.4, thorn: 2.2 });
    // The gorget: three lames up to the chin and a roll of red at the top of it.
    f.lathe(33, 42.6, prof([33, 13.4], [37, 11], [42.6, 10.4]), (z, a, q) => (q < 0.72 ? null : z > 41.4 ? C.velvetMid : lames(z - 32.6, a * 10, 3)));
    // Vine along the neck of the plate and down each side of it.
    for (const k of [-1, 1]) {
      vine(f, [[k * 1.4, -17.6, 32.8], [k * 8, -16.8, 34.4], [k * 14.6, -13, 34], [k * 17, -10.6, 29.4], [k * 17.2, -10.6, 20], [k * 15.4, -10, 9.4]], 0.85, { every: 4.6, thorn: 2.4, out: [k * 0.5, -0.8, 0.2] });
      rivet(f, k * 13.2, -14.2, 11.4, 1.3); rivet(f, k * 13.6, -15, 24, 1.3);
    }
    // The rose over the heart, enamel once, and what runs down from it to the belt.
    bloom(f, -6.6, -19.2, 27.4, 6, { leaves: 5, glow: true });
    weep(f, [[-6.4, -20.2, 21], [-6, -18.9, 17], [-4, -17.6, 13], [-3.4, -17, 8.6], [-3.2, -17, 3.4]], 0.85, 1.3);
    weep(f, [[-8.4, -19.4, 21.4], [-8.8, -18, 17.6], [-8.6, -17, 14.6]], 0.6, 0.9);
    // The buckle: his arms, small.
    f.block(3.4, -15.8, 4, 4, 1.5, 3.8, (x, y, z, e) => (e < 0.8 ? met(C.silverHi) : C.velvetMid), 1);
    bloom(f, 3.4, -17.2, 4, 2.3, { cols: WHITE_ROSE });
    return stand(f);
  }], ['back', () => {
    const f = piece(GRAIN.body, 18, [8, 24], [-4, 42]);
    // A garland of vine across the shoulders behind, a rose in the middle of it.
    vine(f, [[-15, 14.4, 33], [-8, 17, 29.6], [0, 17.6, 28.4], [8, 17, 29.6], [15, 14.4, 33]], 0.9, { every: 4.6, out: [0, 1, 0.1] });
    bloom(f, 0, 18.4, 28.4, 4.4, { to: [0, 1, 0], leaves: 4 });
    return stand(f);
  }]],
  arms: [['shoulder', () => {
    const f = piece(GRAIN.body, [-16, 24], [-19, 20], [-17, 30]);
    // A red sleeve puffed below, then four lames, each edged in thorn, and a guard for the neck standing on the top one.
    f.lathe(-17, -5, prof([-17, 10.6], [-11, 13], [-5, 12.4]), (z, a, q, x) => (x < -9 ? null : Math.abs(z + 16.2) < 0.8 ? met(C.silverMid) : velvet(a * 11, 0.3, 1, 1.4)), { cx: 1, cy: 1 });
    for (const [z0, z1, r0, r1] of [[-10, -3.6, 14.2, 13.2], [-5, 1.8, 15, 14.2], [0, 7.4, 15.4, 14.8]]) {
      f.lathe(z0, z1, prof([z0, r0], [z1, r1]), (z, a, q, x) => {
        const edge = z0 + Math.abs(Math.sin(a * 2.5)) * 1.3;
        if (x < -8 || z < edge || q < 0.8) return null;
        return z < edge + 0.9 ? met(C.silverHi) : z < edge + 1.6 ? met(C.silverLo) : fluted(a * 12, 4.7);
      }, { cx: 1, cy: 1 });
    }
    f.orb(1.4, 1, 6, 15.4, 14.6, 11, (dx, dy, dz, x, y, z) => {
      if (z < 6 || x < -9) return null;
      const a = Math.atan2(dy, dx), r = Math.hypot(dx, dy);
      return r < 0.24 ? met(C.silverHi) : fluted(a * 10, 5.23, 1.04);
    }, 2.2);
    // The guard: a wall of plate on the neck side, its edge rolled and thorned.
    f.fill(-13, -13, 11, 5, 14, 27, (x, y, z) => {
      const c = -4.6 - (z - 11) * 0.34, h = 25 - ((y - 0.6) / 12.6) ** 2 * 10;
      const s = c + ((y - 0.6) / 12.6) ** 2 * 5;
      if (Math.abs(y - 0.6) > 12.6 || z > h || Math.abs(x - s) > 0.95) return null;
      return z > h - 1.1 ? met(C.silverHi) : fluted(y + 2, 4.8, 1.02);
    });
    vine(f, [[-5.2, -11.6, 16], [-7.4, -8, 21], [-9.2, 0.6, 25.4], [-7.4, 9.2, 21], [-5.2, 12.8, 16]], 0.8, { every: 4, thorn: 2.4, out: [-0.35, 0, 0.95] });
    vine(f, [[4, -14.6, -1], [13, -9.4, -1.6], [16.8, 1, -2], [13, 11.6, -1.6], [4, 16.4, -1]], 0.8, { every: 4.4, thorn: 2.6, out: [0.8, 0, -0.5] });
    bloom(f, 13.4, 1, 12.4, 4, { to: [1, 0, 0], metal: true, cols: [C.silverLo, C.silverMid, C.silverHi] });
    return stand(f);
  }], ['forearm', () => {
    const f = piece(GRAIN.limb, [-14, 18], [-13, 18], [-17, 10]);
    // A fluted cuff that flares over the wrist, red showing at the elbow.
    f.lathe(-15, 0, prof([-15, 11.4], [-13, 10.2], [-9.4, 8.6], [-2, 9.4], [0, 9]), (z, a, q) => (q < 0.72 ? null : z < -14 ? met(C.silverHi) : z > -1 ? C.velvetMid : z > -2.2 ? met(C.silverHi) : Math.abs(z + 10) < 0.6 ? met(C.silverLo) : fluted(a * 9, 4.71)), { cy: 1 });
    // The cop at the elbow, with a wing of fluted plate outside.
    f.orb(0.6, 3.4, 1, 9.4, 8.6, 6.4, (dx, dy, dz) => (Math.abs(dz) > 0.86 ? met(C.silverHi) : fluted(Math.atan2(dy, dx) * 8, 5.03)), 2.3);
    f.fill(7, -8, -5, 16, 13, 9, (x, y, z) => {
      const r = Math.hypot((y - 2.6) / 8.6, (z - 1.6) / 6.2), s = 9.6 + (1 - r) * 1.4 + Math.max(0, z) * 0.16;
      if (r > 1 || Math.abs(x - s) > 0.9) return null;
      return r > 0.86 ? met(C.silverHi) : fluted(Math.atan2(z - 1.6, y - 2.6) * 6.4, 4.02, 1.04);
    });
    f.tube([[0, 10.4, 1], [0, 14.4, 3]], [1.8, 0.35], (t) => met(t > 0.6 ? C.silverHi : C.silverMid), { curve: false });
    // The prayer cord, wound three times, its end hanging with a silver thorn on it.
    const coil = []; for (let i = 0; i <= 27; i++) { const a = i * 0.72; coil.push([Math.cos(a) * 9.7, 1 + Math.sin(a) * 9.7, -11.6 + i * 0.17]); }
    beads(f, coil, 0.95, C.oxHi, { every: 2.5, nth: 9, big: (dx, dy, dz) => met(dz > 0 ? C.silverHi : C.silverMid) });
    beads(f, [[6, -7, -10.6], [8.4, -9.6, -13], [8.6, -10, -15.6]], 0.85, C.oxHi, { every: 2 });
    return stand(f);
  }], ['hand', () => {
    const f = piece(GRAIN.limb, 14, [-10, 13], [-17, 3]);
    // Lames down every finger, a stud on each knuckle.
    fingers(f, (t, i, e) => { const j = wrapT(t * 5 + (i & 1) * 0.3, 1); return Math.abs(t - 0.36) < 0.05 && e < 0.62 ? met(C.silverHi) : j < 0.16 ? met(C.silverLo) : j > 0.84 ? met(C.silverMid) : met(tone(C.silver, 0.94 + (i & 1) * 0.08)); });
    f.lathe(-7.4, 0.6, prof([-7.4, 7.4], [-4, 8.5], [0.6, 8.4]), (z, a, q, x) => (x < 1.4 ? null : wrapT(z, 2.8) < 0.5 ? met(C.silverLo) : wrapT(z, 2.8) > 2.2 ? met(C.silverHi) : silver(x, a * 8, z, 1.04)), { cy: 1 });
    return stand(f);
  }]],
  legs: [['thigh', () => {
    const f = piece(GRAIN.body, [-13, 17], [-17, 12], [-30, 4]);
    // The torn surcoat hangs under the tasset, to the knee.
    f.fill(-9.4, -15, -30, 12.6, 3, 1, (x, y, z) => {
      const u = x - 1.4, t = -z / 28, c = -10.4 - t * 2.2 + (u / 11) ** 2 * 6 - Math.sin(u * 0.95) * 0.6;
      if (Math.abs(y - c) > 0.8 || z < -28.6 + torn(u + 40, 4.2, 9, 3)) return null;
      return z < -26 + torn(u + 40, 4.2, 9, 3) ? C.velvetLo : velvet(u, t, 1.04);
    });
    // The tasset: three lames drawn to a point, vine down both edges.
    f.fill(-9, -18, -19, 12, 2, 2, (x, y, z) => {
      const u = x - 1.4, c = -12.6 + (u / 10) ** 2 * 5.4 + z * 0.05, foot = -17.4 + Math.abs(u) * 0.62, w = 9.4;
      if (Math.abs(u) > w || z < foot || Math.abs(y - c) > 1) return null;
      return Math.abs(u) > w - 1 || z < foot + 1.1 ? met(C.silverHi) : lames(z + 19, u + 1.7, 6);
    });
    for (const k of [-1, 1]) vine(f, [[1.4 + k * 9.2, -8.8, 0], [1.4 + k * 9.2, -9.4, -10], [1.4 + k * 5, -12.8, -14.6], [1.4, -14, -17.6]], 0.7, { every: 4, thorn: 2, out: [k * 0.6, -0.8, -0.1] });
    bloom(f, 1.4, -14.4, -7.4, 3, { metal: true, cols: [C.silverLo, C.silverMid, C.silverHi] });
    f.lathe(-26, -12, prof([-26, 9.8], [-12, 10.6]), (z, a, q, x, y) => (y > 5 ? null : z < -25 ? met(C.silverHi) : fluted(a * 9, 4.71)), { cx: 1, cy: 0.8 });
    return stand(f);
  }], ['knee', () => {
    const f = piece(GRAIN.limb, [-12, 18], [-20, 12], [-24, 10]);
    f.lathe(-23, -4, prof([-23, 9.3], [-13, 10.6], [-4, 9.4]), (z, a, q, x, y) => (y > 6 ? null : z < -22 || y > 5 ? met(C.silverHi) : Math.abs(x - 1) < 0.6 && y < 0 ? met(C.silverHi) : fluted(x + 1.2, 4.4, 1.02)), { cx: 1, cy: 0.6 });
    // The knee: a plate with a dish worn in it, from three hundred years of kneeling, and still wet.
    f.orb(1, -5.2, 0.4, 8.8, 8, 8.2, (dx, dy, dz, x, y, z) => {
      const r = Math.hypot(x - 1, z - 0.6);
      if (dy < -0.4 && r < 4.6) return dy < -0.72 - (r / 4.6) ** 2 * 0.16 ? null : r < 3.2 ? wet(0.5 - r * 0.1) : met(C.silverHi);
      return Math.abs(dz) > 0.8 ? met(C.silverHi) : fluted(Math.atan2(z, x - 1) * 7, 5.5);
    }, 2.3);
    f.fill(8, -10, -7, 17, 9, 8, (x, y, z) => { const r = Math.hypot((y + 1) / 8.2, z / 6.6), s = 10 + (1 - r) * 1.6; if (r > 1 || Math.abs(x - s) > 0.9) return null; return r > 0.86 ? met(C.silverHi) : fluted(Math.atan2(z, y + 1) * 6, 4.19, 1.04); });
    for (const z of [7, -7]) f.lathe(z - 1.2, z + 1.2, 9.9, (q, a, k, x, y) => (y > 5 ? null : met(Math.abs(q - z) > 0.7 ? C.silverLo : C.silverHi)), { cx: 1, cy: 0.4 });
    vine(f, [[-6.4, -8.4, -7.4], [1, -11.6, -9.4], [8.4, -8.4, -7.4]], 0.7, { every: 3.6, thorn: 1.9, out: [0, -0.9, -0.3] });
    weep(f, [[1.6, -12.4, -4], [1.8, -11.8, -9], [1.4, -11.4, -14]], 0.6, 1);
    return stand(f);
  }]],
  boots: [['foot', () => {
    const f = piece(GRAIN.limb, [-12, 14], [-28, 20], [-9, 6]);
    // Pointed lames, red cloth to the ankle.
    f.fill(-9, -25, -8.2, 11, 10, 3, (x, y, z) => {
      const u = x - 1, w = y > -9 ? 8.6 : 8.6 * Math.max(0, 1 - ((-9 - y) / 15.6) ** 1.5), h = y < -5 ? 1.6 + (y + 5) * 0.4 : 2.2;
      if (Math.abs(u) > w || z > h || (y > 5 && ((y - 5) / 5) ** 2 + (u / 8.8) ** 2 > 1)) return null;
      if (z < -7.2) return tone(C.bloodDeep, 0.9);
      if (z < -6.2) return met(C.silverHi);
      if (Math.abs(u) < 0.6 && y < 0) return met(C.silverHi);
      return y > -2 && z > h - 1.4 ? met(C.silverHi) : lames(-y + 30, u + 1.5, 4.4);
    });
    f.lathe(0.8, 5, prof([0.8, 11], [3, 11.8], [5, 11]), (z, a) => velvet(a * 11, 0.3, 1, 1.3), { cx: 1 });
    // The spur: a neck, and a rowel cut like a thorn-wheel.
    f.tube([[1, 8, -2], [1, 13, -1.4], [1, 15.4, 0.4]], [1.3, 0.9], met(C.silverMid));
    f.fill(0.2, 11, -4, 1.8, 20, 5, (x, y, z) => { const r = Math.hypot(y - 15.6, z - 0.8), a = Math.atan2(z - 0.8, y - 15.6); return r < 1.7 + 2.4 * Math.abs(Math.cos(a * 4)) ** 3 ? met(r < 1 ? C.silverLo : C.silverHi) : null; });
    ring(f, 0.6, 10.4, C.silverMid, { w: 1, cx: 1 });
    return stand(f);
  }]],
};

/* ------------------------------ what he fights with ------------------------------ */

/** The words down the flat of the sword, as strokes in cells `a` along and `s` across; the fourth is scratched out. */
const word = (a, s, k) => {
  const u = wrapT(a, 6.4), n = Math.floor(a / 6.4);
  if (u > 4.8 || Math.abs(s) > 1.15) return 0;
  if (n === 3) return Math.abs(s - Math.sin(a * 2.4) * 0.9) < 0.34 || Math.abs(s) < 0.24 ? 2 : 0;
  const i = Math.floor(u / 0.8), j = Math.floor((s + 1.15) / 0.58);
  return i === 1 || i === 4 || j === (hash3(n, k, 0, 9) > 0.5 ? 0 : 3) || hash3(i, j, n * 2 + k, 17) > 0.74 ? 1 : 0;
};

const weapons = {
  // Weeping Oath: a long blade with a channel down it that never empties, thorned quillons, a rose at the cross.
  vanegreatsword() {
    const f = forge({ K: 2.2, x: 27, y: 9, z: [-33, 129] });
    const F = { from: 0.03, to: 0.9, w: 1.7 };
    f.blade({ path: [[0, 12], [0, 126]], curve: false, l: prof([0, 6.6], [0.06, 6], [0.5, 5.4], [0.84, 4.8], [1, 0]), r: prof([0, 6.6], [0.06, 6], [0.5, 5.4], [0.84, 4.8], [1, 0]), h: 2, bevel: 3.2, hollow: groove(F, 1.1) }, steel({ lo: C.bloodDeep, base: C.silver, hi: C.silverHi, edge: 0xffffff }, {
      bevel: 1.5,
      fuller: { ...F, col: (p, g) => (g < 0.86 ? wet(1 - g * 0.75 + (noise(p.s * 2, 0, p.a - Math.abs(p.s) * 2, 2.6, 4) - 0.5) * 0.5) : met(C.silverLo)) },
      coat: (p) => {
        const w = Math.abs(p.s) - 3.3, k = p.t > 0.1 && p.t < 0.62 ? word(p.a, w, p.s > 0 ? 1 : 0) : 0;
        return k === 1 ? met(C.silverLo) : k === 2 ? wet(0.3) : null;
      },
    }));
    // Where the channel ends the drops gather at the point.
    for (const [z, x, r] of [[116, 0, 1.1], [119.6, 0.6, 0.8]]) f.orb(x, 0, z, r, 1.7, r * 1.5, () => wet(0.6));
    // The ricasso, collared in vine; quillons grown like canes, thorns standing on them.
    f.block(0, 0, 13.4, 6.9, 2.8, 4, (x, y, z, e) => met(e < 0.7 ? C.silverHi : C.silverMid), 0.8);
    for (const k of [-1, 1]) {
      vine(f, [[k * 3, 0, 8.6], [k * 10, 0, 7], [k * 17, 0, 9.4], [k * 22, 0, 15.4], [k * 21, 0, 20.6]], 1.75, { every: 4.8, thorn: 3.4, out: [k * 0.1, 0, 1], lo: C.silverLo });
      vine(f, [[k * 4, 0, 10], [k * 9, 1.6, 12.6], [k * 13, -1.4, 10.6], [k * 18, 1, 13]], 0.8, { every: 5, thorn: 2.2 });
      f.orb(k * 20.6, 0, 21.4, 1.6, 1.6, 2, met(C.silverHi));
      bloom(f, 0, k * 3.4, 11.6, 4.4, { to: [0, k, 0.12], leaves: 5, glow: true });
      weep(f, [[k * 1.2, k * 3.4, 13], [k * 0.4, k * 2.8, 17.4]], 0.8, 0);
    }
    f.orb(0, 0, 8.8, 5, 3.6, 3.6, met(C.silverMid));
    f.lathe(-24, 6, (z) => 2.05 + Math.sin(((z + 24) / 30) * Math.PI) * 0.3, wraps.wind(C.velvetMid, C.velvetLo, 2.8, 0.2));
    for (const z of [-24, -9.4, 5.6]) ring(f, z, 2.1, C.silverHi, { w: 1 });
    // The pommel: a bud shut tight.
    f.orb(0, 0, -28, 3.6, 3.6, 4.4, (dx, dy, dz) => { const a = Math.atan2(dy, dx) + dz * 1.4; return wrapT(a * 0.955, 1) < 0.2 ? wet(0.35) : met(wrapT(a * 0.955, 1) > 0.8 ? C.silverHi : C.silverMid); });
    return f.done({ whole: true });
  },

  // Penitent: a rosebud of seven edged petals, shut, on a haft wound in thorns.
  vanehammer() {
    const f = forge({ K: 2.5, x: 16, y: 16, z: [-16, 74] });
    f.lathe(-13, 50, prof([-13, 1.7], [0, 1.9], [30, 1.5], [50, 2]), (z, a) => (z < 9 ? wraps.wind(C.velvetMid, C.velvetLo, 2.4, 0.22)(z, a) : met(wrapT(a * 0.955 + z * 0.05, 1) < 0.24 ? C.silverLo : C.silver)));
    const coil = (z0, z1, n, r) => { const pts = []; for (let i = 0; i <= n; i++) { const a = i * 0.72; pts.push([Math.cos(a) * r, Math.sin(a) * r, lerp(z0, z1, i / n)]); } return pts; };
    vine(f, coil(-10, 8, 22, 2.3), 0.62, { every: 4.4, thorn: 1.5 });
    vine(f, coil(11, 46, 40, 2.5), 0.85, { every: 4.6, thorn: 2.6, seed: 3 });
    for (const z of [-12.4, 9.4, 46]) ring(f, z, 2.3, C.silverHi, { w: 1.1 });
    // The bud, red between the petals.
    f.lathe(46, 68, prof([46, 3], [54, 6.6], [61, 6], [68, 1.4]), (z, a, q) => (q > 0.9 ? wet(0.75 - Math.abs(z - 57) * 0.03) : C.bloodDeep));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const R = prof([44, 3], [51, 8.4], [57, 11.4], [63, 9.4], [70, 2], [72, 0.6]);
      f.fill(-13, -13, 44, 13, 13, 72.4, (x, y, z) => {
        const along = x * c + y * s, across = -x * s + y * c + Math.sin((z - 44) * 0.12) * 1.1;
        const r = R(z), w = 1.15 * Math.min(1, (r - along) * 0.7 + 0.16) + Math.max(0, 1 - Math.abs(z - 55) / 9) * 0.5;
        if (along < Math.min(2.4, r * 0.7) || along > r || Math.abs(across) > Math.max(0.24, w)) return null;
        return met(along > r - 1 ? 0xffffff : along > r - 2 ? C.silverHi : wrapT(z, 5) < 0.7 ? C.silverLo : C.silverMid);
      });
    }
    f.tube([[0, 0, 68], [0, 0, 73.6]], [1.8, 0.3], met(C.silverHi), { curve: false });
    f.orb(0, 0, -14, 2.7, 2.7, 2.2, (dx, dy, dz) => met(dz < -0.2 ? C.silverMid : C.silverHi));
    return f.done({ whole: true });
  },
};

/** The Broken Oath: a tall kite, fluted, a white rose on red, split from top to point and mended with wire. */
function vaneshield() {
  const K = 2, f = forge({ K, x: 24, y: [-1, 14], z: [-40, 44] });
  const kite = poly([[-19.6, -28], [-12, -32.4], [0, -34], [12, -32.4], [19.6, -28], [20.4, -14], [16.4, 6], [9.6, 24], [0, 40], [-9.6, 24], [-16.4, 6], [-20.4, -14]]);
  const split = (z) => Math.sin(z * 0.42) * 1.6 + Math.sin(z * 1.1 + 1) * 0.8 + z * 0.05 + 1.4;
  const field = poly([[-13.4, -23], [0, -26.4], [13.4, -23], [13.2, -8], [7.4, 9], [0, 20], [-7.4, 9], [-13.2, -8]]);
  f.fill(-21, 0, -35, 21, 9.6, 41, (x, y, z) => {
    const d = -kite(x, z);
    if (d <= 0) return null;
    const h = 2.4 + 5.4 * Math.sqrt(Math.max(0, 1 - (x / 23) ** 2)) * Math.min(1, d / 6) + (d < 2.2 ? 0.9 : 0);
    if (y > h) return null;
    const c = Math.abs(x - split(z));
    const deep = h - y;
    if (c < 0.75) return deep < 1.5 ? 0 : wet(1 - c * 0.7);
    if (deep > 1.1) return met(C.silverLo);
    if (c < 1.5) return met(C.silverLo);
    if (d < 1) return met(C.silverHi);
    if (d < 2.2) return met(C.silverMid);
    const e = -field(x, z);
    if (e > 1.1) return velvet(x * 1.1 + z * 0.2, 0.3, 1.05, 0.5);
    if (e > 0) return met(C.silverHi);
    return fluted(Math.atan2(x, 46 - z) * 44 + 2.4, 4.8, 1.02);
  });
  bloom(f, -0.4, 8.6, -5, 9, { to: [0, 1, 0], cols: WHITE_ROSE, leaves: 5 });
  // Three stitches of wire, and what still comes through.
  for (const z of [-27, -18.6, 13.6, 23.4, 31]) {
    const x = split(z), w = z > 28 ? 2.4 : 3.6, y = z > 20 ? 6 : 8.4;
    f.tube([[x - w, y - 2.6, z - 0.8], [x - w * 0.6, y + 0.4, z - 0.4], [x + w * 0.6, y + 0.4, z + 0.6], [x + w, y - 2.6, z + 1]], 0.62, (t) => met(wrapT(t * 8, 1) < 0.4 ? C.silverLo : C.silverHi));
  }
  weep(f, [[split(8) + 0.4, 8.4, 6], [split(12), 7.8, 14], [split(20) + 0.6, 7, 23]], 0.8, 1.2);
  weep(f, [[split(-22), 8, -23], [split(-17) - 1.4, 8.8, -16]], 0.7, 0.9);
  const rim = [[-19.2, -27], [-20, -14], [-16.2, 6], [-9.4, 23.6], [0, 39]];
  for (const k of [-1, 1]) vine(f, rim.map(([x, z]) => [x * k * -1, 3.4, z]), 0.95, { every: 5.4, thorn: 2.6, out: [k * 0.9, 0.35, 0] });
  for (const [x, z] of [[-15.6, -25], [15.6, -25], [-14.6, 2], [14.6, 2], [-7.6, 20], [7.6, 20]]) rivet(f, x, 5.4, z, 1.3);
  return f.done({ whole: true });
}

/** Vane's Torn Colours: his banner, since he lost the pole. */
function vanecape() {
  const f = forge({ K: 2, x: 24, y: [-60, 6], z: [-13, 9] });
  drape(f, {
    len: (x) => { const k = Math.floor((x + 40) / 4.6), q = Math.abs(wrapT(x + 40, 4.6) / 4.6 - 0.5) * 2; return 58 - hash3(k, 2, 0, 21) * 15 - (q > 0.72 ? 9 + hash3(k, 5, 0, 22) * 8 : 0); },
    paint: (p) => {
      // The slits between the ribbons begin at the knee.
      const slit = Math.abs(wrapT(p.x + 40, 4.6) / 4.6 - 0.5) * 2;
      if (p.d > 40 && slit > 0.93) return null;
      if (p.inner) return tone(C.velvetLo, 1.1);
      if (p.edge < 1 && p.d < 40) return C.linen;
      if (p.edge < 1.4) return C.velvetLo;
      // The white rose of Vane, as it was sewn: five petals, a heart, and the thread it is held by.
      const u = p.x / 8.6, v = (p.d - 22) / 8.6, r = Math.hypot(u, v), a = Math.atan2(u, -v);
      const lobe = 0.72 + 0.28 * Math.abs(Math.cos(a * 2.5));
      if (r < lobe) return r < 0.24 ? C.candle : r < 0.32 ? C.velvetLo : Math.abs(wrapT(a * 0.7958 + 0.5, 1) - 0.5) > 0.44 || r > lobe - 0.09 ? C.linenLo : tone(C.linen, 1 + (r > 0.55 ? 0.06 : -0.04));
      if (r < lobe + 0.3 && Math.abs(wrapT(a * 0.7958, 1) - 0.5) > 0.38) return C.thorn;
      return velvet(p.x * 0.72, p.t, 1.06, 0.86);
    },
  });
  // The collar, and the two thorns that hold it.
  f.tube([[-13, 0.4, 1.4], [-7, 1.4, -3], [0, 1.8, -4.4], [7, 1.4, -3], [13, 0.4, 1.4]], 1.7, (t) => (wrapT(t * 12, 1) < 0.24 ? C.velvetLo : C.velvetMid));
  for (const k of [-1, 1]) {
    f.tube([[k * 9, 3.6, 2.6], [k * 13, 1.2, 4.4], [k * 16.4, -3.6, 4.4], [k * 17.6, -9, 3]], [2, 0.3], (t) => met(t > 0.6 ? C.silverHi : t > 0.2 ? C.silverMid : C.silverLo));
    f.orb(k * 11.6, 2, 3.8, 2.4, 2.4, 1.6, met(C.silverHi));
  }
  chain(f, [[-11, 1.4, 5.2], [-5, -2.4, 7], [5, -2.4, 7], [11, 1.4, 5.2]], C.silverMid, 1.1);
  return f.done();
}

const red = (x, y) => (y % 6 === 0 ? C.velvetLo : C.velvet);
const steelUnder = (x, y) => (y % 5 === 4 ? C.silverHi : y % 5 === 0 ? C.silverLo : C.silver);
export const vane = {
  regalia: { vaneset: plate },
  under: { vaneset: { helm: steelUnder, body: red, legs: red, boots: red } },
  cover: { vaneset: { skin: red, belt: (x, y, z, b) => (b ? C.silverHi : C.oxLo) } },
  weapons,
  shields: { vaneset: vaneshield },
  capes: { vanecape },
  trails: {
    vanegreatsword: { b: [0, 0, 0.42], t: [0, 0, 1.9], col: C.blood, hot: 0xffd0c8 },
    vanehammer: { b: [0, 0, 0.52], t: [0, 0, 0.96], col: C.blood, hot: 0xffd0c8 },
  },
};
