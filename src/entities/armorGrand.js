/**
 * The armours of Castle Hollowmere and the Loomdeep: one from each of the twenty bosses, and a second from the last of
 * them. What Hollowmere's people wore is found whole; what its beasts and the Loomdeep's were is made up from their
 * parts (src/data/grandGear.js). Every suit is cut from the same patterns (grandCuts.js), in its boss's own stuff
 * (grandHouse.js), and carries the boss on it: a coffin on the back, a kennel hound for a hood, a black sun behind the
 * head, eight legs over the shoulders.
 *
 * As with the armours before (armorPit.js): `grandArmor` colours the hunter's body beneath, `GRAND_REGALIA` hangs the
 * sculpted pieces on the joints.
 */
import { met, lit, tone, blend, lerp, prof, plume, flame, disc, less, poly } from './forgeKit.js';
import { rose, wrapT } from './forgedBeasts.js';
import { GRAIN, piece, sideways, stand, trunk } from './regalia.js';
import { underlay } from './armorPit.js';
import { HOUSE, at, cell } from './grandHouse.js';
import { both, round, tusk, skull, shroom, web, drip, links, vein, lamp, bee, blackSun, mothwing, tidy, TAU } from './grandParts.js';
import { HEM, calm, cuirass, jerkin, gown, gorget, ruff, tassets, strips, fall, mantle, stole, onBreast, armLames, pauldron, sleeve, vambrace, bracer, cuff, glove, plated, gloved, wrapped, cuisse, legStraps, greave, kneeGuard, tiers, boot, sabaton, hood, helm, slit, hat } from './grandCuts.js';

const h = HOUSE;
/** Sheets with room for each joint. */
const SHEET = {
  head: () => piece(GRAIN.head, 36, [-32, 24], [-12, 62]),
  chest: () => piece(GRAIN.body, 27, [-29, 24], [-40, 52]),
  back: () => piece(GRAIN.body, 40, [8, 34], [-34, 60]),
  shoulder: () => piece(GRAIN.body, [-16, 27], [-24, 24], [-20, 36]),
  forearm: () => piece(GRAIN.limb, [-17, 21], [-17, 24], [-28, 12]),
  hand: () => piece(GRAIN.limb, 15, [-19, 14], [-17, 4]),
  thigh: () => piece(GRAIN.body, [-13, 17], [-15, 13], [-28, 2]),
  knee: () => piece(GRAIN.limb, [-16, 18], [-23, 16], [-26, 16]),
  foot: () => piece(GRAIN.limb, [-14, 16], [-28, 18], [-9, 14]),
};
const SLOT = { helm: ['head'], chest: ['chest', 'back'], arms: ['shoulder', 'forearm', 'hand'], legs: ['thigh', 'knee'], boots: ['foot'] };
const suit = (on, room = {}) => Object.fromEntries(Object.entries(SLOT).map(([slot, joints]) => [slot, joints.filter((j) => on[j]).map((j) => [j, () => { const f = (room[j] ?? SHEET[j])(); on[j](f); return tidy(stand(f), 60); }])]));
/** The house's mark on the breast. */
const badge = (f, H, z = 27, r = 5, one, two, x0 = 0) => onBreast(f, (x, zz) => H.sign(x - x0, zz - z, r, one, two), z - r, z + r);
/** A gem of the house's fire in a rim, facing front at (x, y, z). */
const gemFront = (f, H, x, z, r, y) => f.orb(x, y, z, r, r * 0.7, r, (dx, dy, dz) => (Math.hypot(dx, dz) > 0.72 ? H.trimT(1.15) : H.fire(dx < 0 && dz > 0 ? 1 : 0.65)));
/** The black sun, facing front at (x, y, z). */
const blackSunFront = (f, x, z, r, y) => blackSun(f, x, z, r, 1.5, { cy: y });
/** Points standing round the brow on a band: `hs` their heights from the front round. */
const crown = (f, H, z, r, hs, { w = 1.8, gem = true, tip = null } = {}) => {
  f.lathe(z - 1.7, z + 1.7, r, (q, ang) => (Math.abs(q - z) > 1.1 ? H.trimT(1.2) : gem && wrapT(ang * 1.91, 1) < 0.3 ? H.fire(0.7) : H.trimT(0.85)), { flat: 1.06 });
  hs.forEach((hh, i) => { const a = (i / hs.length) * TAU - Math.PI / 2, c = Math.cos(a), s = Math.sin(a) * 1.06; f.tube([[c * (r - 0.6), s * (r - 0.6), z], [c * (r + 1.4), s * (r + 1.4), z + hh * 0.5], [c * (r + 0.4), s * (r + 0.4), z + hh]], [w, 0.4], (t) => (tip && t > 0.7 ? tip : H.trimT(0.9 + t * 0.3))); });
};
const buckle = (f, H, z = 4, r = 4.4) => { f.orb(0, -14.8, z, r, 2.4, r * 0.86, (dx, dy, dz) => (Math.hypot(dx, dz) > 0.76 ? H.trimT(1.1) : H.trimLo), 2.4); f.face(-r, z - r, r, z + r, (x, zz, y) => (y < 0 ? H.sign(x, zz - z, r * 0.72) : null)); };
const petal = (f, x, y, z, a, l, w, cols, tilt = 0.5) => f.tube([[x, y, z], [x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.6, z + l * tilt], [x + Math.cos(a) * l, y + Math.sin(a) * l, z + l * tilt * 0.6]], (t) => w * Math.sin(0.3 + t * 2.7) + 0.3, (t, q) => (t > 0.86 ? cols[2] : q > 0.86 ? cols[1] : cols[0]));

/** A flat surface as paint for tubes and for blocks. */
const onTube = (tex, k = 1) => (t, q, x, y, z) => tex(x + y * 0.6, z, k);
const onBlock = (tex, k = 1) => (x, y, z) => tex(x + y * 0.6, z, k);
const signFront = (f, H, x, z, r) => f.face(x - r, z - r, x + r, z + r, (px, pz, y) => (y < 0 ? H.sign(px - x, pz - z, r, H.trimT(1.2), H.fire(0.8)) : null));

const FUR = [0x43372f, 0x5e4e44, 0x2a211e, 0x7e6c5e];

const GRAND = {
  /* ------------------------------ Castle Hollowmere ------------------------------ */

  // Gravewright's Mourning: a long coat, a scarf, a hat pulled down, and the next customer's coffin.
  gravewrightset: suit((() => { const H = h.gravewright, scarf = (u, z, k = 1) => tone(wrapT(z + Math.sin(u * 0.3) * 1.4, 4) < 0.8 ? 0x4a0c12 : 0xa82630, k * (0.92 + Math.sin(u * 0.8) * 0.08)); return {
    head(f) {
      const felt = (u, z, k = 1) => tone(cell(u, z, 4, 20) > 0.8 ? 0x504336 : 0x3b3127, k);
      hat(f, { z: 16.4, r: 23.4, h: 16, w: 13.6, taper: 0.88, droop: 3.4, wave: 1.7, top: 0.3, tex: felt, band: (u) => (wrapT(u, 9) < 1.4 ? H.trimT() : 0x7a141c) });
      f.orb(0, -14, 21.4, 4, 1.6, 5, H.trimLo, 2.6); f.face(-5, 16, 5, 27, (x, z, y) => (y < 0 ? H.sign(x, z - 21.4, 4.2) : null));
      trunk(f, -8, 7.6, (z) => 14.6 - Math.abs(z) * 0.12, 15.6, 14.4, (p) => (p.front && p.z > 6.2 - Math.abs(p.u) * 0.06 ? null : scarf(p.u, p.z)), { core: 0x4a0c12 });
      f.tube([[9, 11, 1], [13, 17, -3], [12, 19, -11]], [4, 2.4], (t, q, x, y, z) => scarf(x + y, z), { flat: 0.7 });
      f.lathe(18, 26, 1.2, 0xe8e0c8, { cx: 11, cy: -9.4 }); flame(f, 11, -9.4, 26, 7, 1.8, H.flame, { seed: 3 });
    },
    chest(f) {
      jerkin(f, H, { buttons: 2, lace: false }); gorget(f, { ...H, plate: H.soften }, { h: 41, r: 9.4, flare: 0.3 });
      fall(f, H, { z0: -37, open: 5, vent: 3, spread: 0.2, hem: (u) => HEM.torn(u) * 0.5, edge: (e) => (e < 1.6 ? 0x6a5a40 : null), trim: H.trimLo });
      // A bandolier of coffin nails, and a mourner's lamp at the belt.
      f.tube([[-14, -10, 34], [-4, -17, 25], [7, -17.4, 15], [15, -10.4, 7]], 2.3, (t, q) => (q > 0.72 && wrapT(t * 11, 1) < 0.3 ? H.trimT(1.2) : wrapT(t * 11, 1) < 0.12 ? H.dark : 0x695946), { flat: 0.6 });
      for (let i = 0; i < 6; i++) { const t = i / 5, x = lerp(-11, 11, t), z = lerp(32, 11.6, t); f.tube([[x, -18.2, z + 2.4], [x - 1.4, -18.4, z - 3.4]], [1, 0.4], met(0xd6dce8), { curve: false }); }
      lamp(f, H, -12.4, -18, -7, 3.2); f.tube([[-12.4, -17.4, 1], [-12.4, -18, -2]], 0.6, H.trimT()); buckle(f, H, 3.8, 3.8);
    },
    back(f) {
      // Somebody's coffin, chained on.
      f.slab(-14, 0, 14, 52, (x, z) => { const v = (z - 1) / 49, w = v > 0.68 ? 11.6 - (v - 0.68) * 16 : 6.6 + v * 7.4; return Math.max(Math.abs(x) - w, Math.abs(z - 25.5) - 24.5); }, (d) => 4 + Math.min(1, d * 0.8), (d, y, x, z) => (d < 1.4 || Math.abs(y) < 0.7 ? 0x28211a : wrapT(x + 20, 5) < 0.5 ? 0x17130f : tone(0x5a4630, 0.9 + cell(x, z, 5, 24) * 0.24)), { cy: 21 });
      f.face(-10, 14, 10, 46, (x, z, y) => (y > 0 ? H.sign(x, z - 31, 9, H.trimT(1.1), H.fire(0.7)) : null));
      for (const z of [12, 38]) links(f, [[-13, 16, z], [-13, 25.6, z - 1], [0, 27, z + 1], [13, 25.6, z - 1], [13, 16, z]], 0x8a9088, 1.3);
      f.block(0, 15.6, 20, 6, 2, 17, H.dark, 1);
    },
    shoulder(f) {
      sleeve(f, H, { z0: -9, hem: HEM.torn, edge: (e) => (e < 1.2 ? 0x6a5a40 : null) });
      pauldron(f, H, { tex: H.soften, r: [14.6, 14.2, 11], z: 5, foot: (a) => Math.abs(Math.sin(a * 4)) * 1.4 });
      skull(sideways(f), H, 1, 14.4, 7, 1.3, { jaw: false, thick: 0.8 }); links(f, [[9, -10, 11], [15, -4, 14], [15, 6, 14], [9, 12, 11]], 0x8a9088, 1.1);
    },
    forearm(f) { bracer(f, H, { straps: [-4] }); for (const z of [-12, -10, -8]) f.lathe(z - 0.9, z + 0.9, 9.3, (q, a) => (wrapT(a * 3 + q, 1) < 0.3 ? 0x8a7a5a : 0xb09a70), { cy: 1 }); },
    hand(f) { glove(f, H, { finger: gloved(H, 0x17130f), back: (u, z) => H.plate(u, z), knuckle: (y) => f.orb(9.6, y, -2.8, 1.6, 1.6, 1.6, H.trimT(1.2)) }); },
    thigh(f) { legStraps(f, H); },
    knee(f) { kneeGuard(f, H, { tex: H.plate, shin: H.soften }); f.face(-4, -6, 6, 6, (x, z, y) => (y < 0 ? H.sign(x - 1, z + 0.6, 5) : null)); },
    foot(f) { boot(f, H, { toe: 'square', top: 9, cap: H.plate, sole: 0x3a2a1c }); for (const x of [-4, 1, 6]) f.orb(x, -16.8, -3.4, 1.2, 1.2, 1.2, H.trimT(1.2)); },
  }; })()),

  // Kennelhide: Grimmaul's own head for a hood, and the collar that did not hold him.
  kennelset: suit((() => { const H = h.grimmaul, pelt = H.soften, red = (u, z, k = 1) => tone(wrapT(u, 5) < 0.6 ? 0x4a0e14 : 0x8a1c26, k); return {
    head(f) {
      hood(f, H, { tex: pelt, w: 9.4, up: 6.4, down: 17, zc: 9, top: 29, crown: 2, rim: 0x4a0e14 });
      // The hound's upper jaw over the brow.
      f.orb(0, -9, 23.4, 11, 13, 7, (dx, dy, dz, x, y, z) => pelt(x + y * 0.4, z, 1.05), 2.2);
      f.block(0, -21, 21.6, 6.6, 7.6, 4.2, (x, y, z, e) => (y < -26.4 && z > 21 ? 0x120e0d : z < 18.4 ? 0x74161e : pelt(x, z + y, 0.95)), 2.2);
      both((k) => {
        for (const [x, y, l] of [[5, -27, 6.4], [5.8, -22, 4], [6.6, -17.6, 4.8], [9.4, -12.6, 3.6]]) f.tube([[k * x, y, 19], [k * x, y - 0.4, 19 - l]], [1.5, 0.4], H.tusk, { curve: false });
        f.orb(k * 6.4, -19.4, 26.6, 2.3, 2.4, 1.7, (dx, dy, dz) => (Math.abs(dx) < 0.24 ? 0x120e0d : H.fire(0.85)));
        f.tube([[k * 6.4, -17, 29.4], [k * 11, -14, 29]], [2.2, 1.6], onTube(pelt));
        f.tube([[k * 9, 1, 26], [k * 15, 2, 33], [k * 16, 5, 43]], [5.4, 0.5], (t, q, x, y, z, s) => (y < 2.4 && q > 0.6 && t < 0.86 ? 0x74161e : pelt(x + y, z, 0.95)), { flat: 0.6 });
      });
      for (const [y, z] of [[2, 29], [8, 27], [13, 21], [15.6, 13], [16, 4]]) round(3, (c, s, i) => f.tube([[(i - 1) * 3, y, z], [(i - 1) * 5, y + 3, z + 3], [(i - 1) * 6, y + 6.4, z + 1]], [2.6, 0.4], FUR[i]));
    },
    chest(f) {
      jerkin(f, H, { tex: pelt, cross: 0x3a281a });
      ruff(f, { cols: FUR, l: 9, n: 22, z: 35.6, up: 0.2 });
      f.lathe(37, 42, 11.6, (z, a) => (z < 38 || z > 41 ? H.trimT() : H.plate(a * 11, z)), { flat: 0.94 }); round(12, (c, s) => f.tube([[c * 11, s * 10.4, 39.5], [c * 16.4, s * 15.4, 40.4]], [1.7, 0.35], met(0xd6dce8), { curve: false }));
      strips(f, H, { tex: pelt, alt: red, foot: -12 });
      stole(f, { z1: 1, z0: -30, w: 6, paint: (u, z, d) => (d < 2.4 || Math.abs(u) > 5 ? 0x4a0e14 : H.sign(u, z + 15, 5.4, 0xe8d8b0, 0xe8d8b0) ?? red(u, z)) });
      links(f, [[7, -11, 38], [11, -18, 32], [8, -18.6, 22], [13, -16.4, 12]], 0xa8acb8, 1.5); f.orb(0, -15, 4, 4.6, 2.6, 4.2, (dx, dy, dz) => (Math.hypot(dx, dz) < 0.5 ? H.fire(0.8) : H.trimT()));
    },
    back(f) { f.tube([[0, 14, 2], [0, 22, -4], [2, 27, -16], [6, 26, -29]], prof([0, 3], [0.5, 5.4], [1, 0.6]), (t, q, x, y, z) => tone(FUR[Math.floor(cell(x, z, 2.4, 5) * 4)], 1.05 - t * 0.1)); for (const [z, l] of [[31, 11], [25, 10], [18, 8], [11, 7]]) both((k) => f.tube([[k * 2, 14, z], [k * 3, 18 + l * 0.3, z + 3], [k * 3.4, 15 + l, z + 1]], [2.6, 0.4], FUR[z & 3])); },
    shoulder(f) {
      f.orb(1.6, 1, 4, 14.6, 14.6, 12, (dx, dy, dz, x, y, z) => (z < -5 + Math.abs(Math.sin(Math.atan2(dy, dx) * 6)) * 3 || x < -9 ? null : pelt(Math.atan2(dy, dx) * 13, z, 1)), 2.2);
      for (let i = 0; i < 9; i++) { const a = -1.5 + i * 0.4, c = Math.cos(a), s = Math.sin(a); f.tube([[c * 12, 1 + s * 12, 6], [c * 17, 1 + s * 17, 4], [c * 18, 1 + s * 18, -5]], [2.8, 0.4], FUR[i & 3]); }
      for (const [y, l] of [[-6, 9], [1, 12], [8, 9]]) tusk(f, H, [[6, y, 13], [11, y * 1.1, 16 + l * 0.4], [9, y * 1.2, 15 + l]], 2.2);
      f.lathe(10.6, 13.4, 9.4, (z, a) => (wrapT(a * 1.6, 1) < 0.2 ? H.trimT(1.2) : 0x3a281a), { cx: 1, cy: 1 });
    },
    forearm(f) { bracer(f, H, { tex: pelt, straps: [-11, -3] }); for (const z of [-9, -5, -1]) f.tube([[7, 4, z], [12, 8, z], [13.6, 12, z - 3]], [2.3, 0.4], FUR[(z + 9) & 3]); links(f, [[8.6, -4, -11], [10.6, 1, -13], [8.6, 7, -11]], 0xa8acb8, 1.2); },
    hand(f) { glove(f, H, { finger: gloved(H, 0x2a211e), back: pelt, knuckle: (y) => tusk(f, H, [[9.4, y, -5], [13, y, -7], [13, y, -13.6]], 1.5) }); },
    thigh(f) { legStraps(f, H); }, 
    knee(f) { kneeGuard(f, H, { tex: pelt }); tusk(f, H, [[1, -10, 3], [1, -16, 5], [1, -17, 11]], 2.2); both((k) => tusk(f, H, [[1 + k * 5, -8.6, 2], [1 + k * 9, -12, 4], [1 + k * 9.6, -12, 9]], 1.6)); for (let i = 0; i < 6; i++) { const a = -2.8 + i * 0.5; f.tube([[1 + Math.cos(a) * 9, Math.sin(a) * 9, -17], [1 + Math.cos(a) * 11.6, Math.sin(a) * 11.6, -20], [1 + Math.cos(a) * 11, Math.sin(a) * 11, -25]], [2.4, 0.4], FUR[i & 3]); } },
    foot(f) { boot(f, H, { tex: pelt, top: 6, turn: pelt, straps: false }); for (const x of [-5, 1, 7]) { f.orb(x, -15, -4.4, 3.2, 4.4, 3.2, (dx, dy, dz, px, py, pz) => pelt(px, pz + py, 1.05)); tusk(f, H, [[x, -18, -3.6], [x, -22.6, -4], [x, -24, -7.6]], 1.5); } },
  }; })()),

  // The Headsman's Red: a hood that has seen everybody out.
  headsmanset: suit((() => { const H = h.headsman, cloth = H.soften, blood = (u, z) => cell(u, z, 2.2, 14) > 0.62 && Math.sin(u * 0.6) + Math.sin(z * 0.4) > 0.5; return {
    head(f) {
      helm(f, H, { tex: cloth, z0: -8, brow: 14, top: 38, w: 13.6, front: 15, back: 14.6, band: false, ribs: 0, face: (ax, z, p) => slit(H, ax, z, 5.6, 11, 3.2, 1.9, 0.3, true, p.d) ?? (ax < 0.7 && z > 13 ? H.extra[0] : undefined) });
      f.tube([[0, 2, 34], [0, 8, 38], [0, 14, 34], [0, 17, 26]], [5.4, 1.4], (t, q, x, y, z) => cloth(x, z));
      // Riveted straps of iron over brow and nose, and a cage across the mouth.
      f.tube([[-13.4, -5, 15.6], [-8, -13, 16.6], [0, -16.4, 16], [8, -13, 16.6], [13.4, -5, 15.6]], 1.9, (t) => (wrapT(t * 9, 1) < 0.24 ? H.trimT(1.3) : H.plate(t * 30, 0)), { flat: 1 });
      f.tube([[0, -16.6, 16], [0, -17.2, 9]], [1.8, 1.4], H.trimT(0.9));
      for (const x of [-6, -3, 0, 3, 6]) f.tube([[x, -16.4 + Math.abs(x) * 0.18, 7], [x, -17 + Math.abs(x) * 0.18, 0]], 0.9, H.trimT(0.95), { curve: false });
      for (const z of [7, 0]) f.tube([[-9, -13.6, z], [0, -17.4, z], [9, -13.6, z]], 1.2, H.trimT());
      f.fill(-20, -20, -11, 20, 20, -3, (x, y, z) => { const q = Math.hypot(x, y), a = Math.atan2(y, x) * 14; return q > 13 + (-3 - z) * 0.7 || z < -10 + HEM.torn(a) * 0.7 || q < 9 ? null : cloth(a, z, 0.92); });
    },
    chest(f) {
      cuirass(f, H, { side: cloth, seam: false }); gorget(f, H, { h: 40 });
      f.tube([[14, -12, 34], [4, -17.6, 25], [-6, -17.4, 16], [-14.6, -11, 8]], 2.6, (t, q) => (wrapT(t * 10, 1) < 0.12 ? H.trimT() : q > 0.8 ? 0x3a281a : 0x5c4028), { flat: 0.6 });
      f.slab(2, 22, 13, 33, less(disc(7.4, 27.6, 5), disc(7.4, 27.6, 3.4)), 1, (d, y, x, z) => H.trimT(), { cy: -18.4 }); signFront(f, H, 7.4, 27.6, 3.4);
      tassets(f, H, { w: 8, foot: (q) => q * 0.4 });
      // The apron, and what is on it.
      stole(f, { z1: 9, z0: -33, w: 11, point: 0.12, paint: (u, z, d) => (blood(u, z) || (z > -18 && Math.abs(Math.sin(u * 0.9)) > 0.86 && z < 4) ? 0x8a1622 : d < 1.4 || Math.abs(u) > 10 ? 0x3a281a : tone(0x82603e, 0.94 + cell(u, z, 4, 15) * 0.14)) });
      links(f, [[-13, -14, 5], [-15, -18.6, -5], [-12.6, -18.6, -13]], 0x9a9eac, 1.3); f.slab(-18, -24, -8, -13, less(disc(-12.6, -18, 4.4), disc(-12.6, -18, 3)), 0.8, 0xc0a878, { cy: -19.4 });
      buckle(f, H, 4.4, 4.4);
    },
    shoulder(f) {
      armLames(f, H); pauldron(f, H, { r: [14.6, 14.4, 12.4], z: 5 });
      for (const [a, b] of [[-0.9, 0.5], [-0.3, 0.7], [0.3, 0.7], [0.9, 0.5], [0, 1.2]]) { const c = Math.cos(a) * Math.cos(b), s = Math.sin(a) * Math.cos(b), z = Math.sin(b); f.tube([[1.6 + c * 12.6, 1 + s * 12.6, 5 + z * 10.6], [1.6 + c * 21, 1 + s * 20, 5 + z * 20]], [2.4, 0.35], (t) => (t < 0.16 ? H.trimT() : met(blend(0x6c7080, 0xe4e8f4, t))), { curve: false }); }
      f.tube([[12, -9, 0], [16, 1, 1], [12, 11, 0]], 1.3, H.trimT()); for (const y of [-6, 0, 6]) drip(f, H, 15 - Math.abs(y) * 0.2, y, -2, 3.4 + (y & 3), 0.9, 0.55);
    },
    forearm(f) { vambrace(f, H, { slot: true }); f.slab(-4, -14, 18, 2, (x, z) => Math.max(6 - x, Math.hypot(x - 8, z + 6) - 9, 5.6 - Math.hypot(x - 19, z + 6)), (d) => Math.min(1.2, 0.4 + d * 0.4), (d) => (d < 1.2 ? H.edge(d, 1.2) : H.plate(d, 0)), { cy: 1 }); },
    hand(f) { glove(f, H, { finger: plated(H), knuckle: (y) => f.orb(9.8, y, -3, 1.6, 1.7, 1.6, H.trimT(1.25)) }); },
    thigh(f) { cuisse(f, H); },
    knee(f) { greave(f, H, {}); f.tube([[1, -12, 1], [1, -19, 2.4]], [2.8, 0.35], met(0xe4e8f4), { curve: false }); },
    foot(f) { sabaton(f, H); f.fill(-9, -18, -7, 11, -12, -2, (x, y, z) => (Math.hypot(x - 1, y + 12) < 6.6 && Math.hypot(x - 1, y + 12) > 5 ? H.trimT() : null)); for (const x of [-4, 1, 6]) f.tube([[x, -15.6, -4.4], [x, -20.6, -5]], [1.5, 0.35], met(0xd6dce8), { curve: false }); },
  }; })()),

  // Ravenplate: what rode out for the Duke, less the head.
  corvinset: suit((() => { const H = h.sercorvin, feather = H.soften; return {
    head(f) {
      helm(f, H, { top: 28, face: (ax, z, p) => (Math.abs(z - 11 - ax * 0.24) < 1.5 && ax > 1.2 && ax < 10.4 ? (p.d < 1.4 ? null : H.fire(1.05 - Math.abs(z - 11 - ax * 0.24) * 0.3)) : Math.abs(z - 11 - ax * 0.24) < 2.3 && ax < 11.4 ? H.trimT(1.15) : undefined) });
      // A raven's bill for a visor.
      f.tube([[0, -12, 8], [0, -20, 7], [0, -26, 2], [0, -28, -3]], (t) => lerp(5.6, 0.6, t), (t, q, x, y, z, s) => (Math.abs(x) < 0.6 && t < 0.9 ? H.trimT() : t > 0.8 ? H.trimT(0.9) : H.plate(y, z, 0.95)));
      both((k) => { for (let i = 0; i < 6; i++) { const a = 0.5 + i * 0.32, l = 19 - i * 2.2; f.tube([[k * 11.6, 1, 15 - i * 2], [k * (12 + Math.sin(a) * l * 0.6), 5 + i, 15 - i * 2 + Math.cos(a) * l * 0.6], [k * (12 + Math.sin(a) * l * 0.8), 8 + i * 1.4, 15 - i * 2 + Math.cos(a) * l]], (t) => 2.4 * Math.sin(0.3 + t * 2.6) + 0.3, (t, q, x, y, z, s) => (t > 0.86 ? 0x8294b6 : q < 0.5 && Math.abs(s) < 0.2 ? 0xc4d2e6 : i & 1 ? 0x242e3e : 0x36425a), { flat: 0.5 }); } f.orb(k * 12.8, -1, 13, 2, 3.6, 3.6, (dx, dy, dz) => (Math.hypot(dy, dz) < 0.5 ? H.fire(0.9) : H.trimT())); });
      // What is left of him, out of the top.
      f.lathe(25, 29, 6.4, H.trimT()); for (const [x, y, l, r, s, e] of [[0, 0, 24, 5.4, 1, 1], [-3.4, 2, 16, 3.8, 2, -3], [3.4, 1, 18, 3.8, 3, 3], [0, 5, 14, 3.4, 4, 0]]) flame(f, x, y, 27, l, r, H.flame, { seed: s, lean: e });
    },
    chest(f) {
      cuirass(f, H, { side: feather, full: 0.6 }); gorget(f, H, { h: 41, back: 0.5 });
      badge(f, H, 26.4, 8.4, met(0xf0f4fc), H.fire(0.95));
      both((k) => { for (let i = 0; i < 5; i++) f.tube([[k * (4 + i * 2.6), -14.4, 36.4], [k * (6 + i * 3), -17.6, 33.4], [k * (6 + i * 3.4), -17.6, 28.4 - i * 0.4]], (t) => 1.9 * Math.sin(0.4 + t * 2.5), i & 1 ? 0x242e3e : 0x36425a, { flat: 0.7 }); });
      // A skirt of flight feathers, long behind.
      trunk(f, -30, 1.4, (z) => 17.4 - z * 0.2, (z) => 15.4 - z * 0.16, (z) => 15.4 - z * 0.22, (p) => { const w = 4.4, kk = Math.floor(p.u / w), q = Math.abs(wrapT(p.u, w) - w / 2), lo = (p.front ? -13 - Math.abs(p.u) * 0.34 : -28) + q * q * 1.1; if (p.front && Math.abs(p.u) < 4) return null; return q > w / 2 - 0.3 || p.z < lo ? null : p.z < lo + 1 ? 0x8294b6 : q < 0.4 ? 0xc4d2e6 : wrapT(p.z - q * 1.4, 5) < 0.7 ? 0x202a3c : tone(kk & 1 ? 0x2c3a52 : 0x3a4862, 1); }, { inner: 1.6 });
      buckle(f, H, 4.4, 4.6);
    },
    shoulder(f) {
      armLames(f, H, { tex: feather });
      pauldron(f, H, { r: [14.4, 14, 12], z: 5 });
      // A raven's head on each, looking out.
      f.tube([[11, 1, 9], [18, 1, 8], [23, 1, 3]], [4.4, 0.6], (t) => (t > 0.36 ? met(tone(0x566688, 1.2 - t * 0.4)) : H.trimT())); both((k) => f.orb(11.4, 1 + k * 5, 12, 1.6, 1.3, 1.5, H.fire(1)));
      for (let i = 0; i < 7; i++) { const y = -10 + i * 3.6; f.tube([[4, y * 0.8, 14], [6, y * 1.1, 20 + (3 - Math.abs(i - 3)) * 1.4], [2, y * 1.4, 26 + (3 - Math.abs(i - 3)) * 2]], (t) => 2.2 * Math.sin(0.4 + t * 2.5) + 0.2, (t) => (t > 0.84 ? 0x8294b6 : i & 1 ? 0x242e3e : 0x36425a)); }
    },
    forearm(f) { vambrace(f, H, { slot: true }); for (let i = 0; i < 4; i++) f.tube([[3 + i, 8, -2 - i * 3], [6 + i * 0.6, 14, -i * 3], [6, 19 - i * 1.6, 3 - i * 3]], (t) => 2 * Math.sin(0.4 + t * 2.5) + 0.2, (t) => (t > 0.84 ? 0x8294b6 : 0x2c3a52), { flat: 0.6 }); },
    hand(f) { glove(f, H, { finger: plated(H), knuckle: (y) => f.tube([[9.4, y, -3], [13, y, -4.4], [13.4, y, -9]], [1.3, 0.35], met(0xc4d2e6)) }); },
    thigh(f) { cuisse(f, H, { tex: feather }); },
    knee(f) { greave(f, H, {}); both((k) => f.tube([[1 + k * 5, -9, 4], [1 + k * 10, -10, 8], [1 + k * 11, -8, 14]], (t) => 2 * Math.sin(0.4 + t * 2.5) + 0.2, 0x36425a)); f.tube([[1, -12, 2], [1, -17, 0], [1, -18, -5]], [2.6, 0.4], met(0x8294b6)); },
    foot(f) { sabaton(f, H); for (const x of [-5, 1, 7]) f.tube([[x, -14, -4.4], [x, -20, -4], [x, -24, -7.6]], [2.4, 0.4], (t) => (t > 0.5 ? met(0xe4ecfa) : met(0x3a4862))); f.tube([[1, 9, -3], [1, 14, -4], [1, 17, -7.6]], [2, 0.4], met(0xc4d2e6)); },
  }; })()),

  // The Red Bath: gown, corset, crown and a collar of black lace.
  countessset: suit((() => { const H = h.countess, vel = H.soften, lace = (u, z) => { const a = wrapT(u, 3.4) - 1.7, b = wrapT(z, 3.4) - 1.7; return Math.hypot(a, b) < 0.8 ? 0x3a2834 : Math.abs(Math.abs(a) - Math.abs(b)) < 0.44 ? 0x221620 : null; }; return {
    head(f) {
      // Hair up in a net of gold, and the coronet.
      hood(f, H, { tex: (u, z, k) => (wrapT(u + z, 4.4) < 0.6 || wrapT(u - z, 4.4) < 0.6 ? met(0xe4b860) : tone(wrapT(u * 0.8, 1.8) < 0.6 ? 0x221014 : 0x3e1a1e, k)), z0: -4, w: 10, up: 6, down: 14, top: 29, rim: met(0xe4b860), crown: 2 });
      f.orb(0, 11, 26, 9, 8, 8, (dx, dy, dz, x, y, z) => (wrapT(x + z, 4.4) < 0.6 || wrapT(x - z, 4.4) < 0.6 ? met(0xe4b860) : 0x3e1a1e));
      crown(f, H, 19, 14.4, [14, 6, 9, 5, 7, 4, 7, 4, 7, 5, 9, 6], { w: 1.7 }); f.orb(0, -16.6, 24, 2.1, 1.6, 3, (dx, dy, dz) => lit(dx < 0 && dz > 0 ? 0xffc8c8 : 0xf0283e));
      both((k) => { f.tube([[k * 12.6, -6, 6], [k * 13, -6.6, 0]], 0.6, met(0xe4b860)); f.orb(k * 13, -6.6, -2.4, 1.4, 1.4, 2.2, lit(0xf0283e)); });
      drip(f, H, 0, -16.8, 17, 3, 0.9);
    },
    chest(f) {
      gown(f, H, { lace: true, slim: 1.2 });
      f.face(-14, 8, 14, 36, (x, z, y) => (y > 0 || Math.abs(x) < 4.4 ? null : z > 30 ? lace(x, z) : null));
      // The collar: lace on gold ribs, standing behind the head.
      f.fill(-32, -4, 33, 32, 26, 68, (x, y, z) => { const a = Math.atan2(z - 34, x), r = Math.hypot(x, z - 34), Y = 5 + r * 0.5; if (a < 0.2 || a > 2.94 || r > 31 + Math.abs(Math.sin(a * 11)) * 1.8 || r < 9 || Math.abs(y - Y) > 0.9) return null; return wrapT(a * 3.5, 1) < 0.1 ? met(0xe4b860) : r > 30 ? 0x3a2834 : r > 21 ? (wrapT(r, 3.6) < 0.9 || wrapT(a * 14, 1) < 0.26 ? 0x221620 : wrapT(a * 7 + Math.floor(r / 3.6) * 0.5, 1) < 0.5 ? 0x74121c : 0x9a1a2a) : 0x3a0610; });
      both((k) => f.tube([[k * 9, -6, 34], [k * 15, 4, 39], [k * 27, 19, 50]], 1.3, met(0xe4b860)));
      fall(f, H, { tex: vel, z0: -38, open: 5, spread: 0.3, hem: HEM.scallop, edge: (e, u, z) => (e < 3 ? lace(u, z) ?? 0x3a0610 : null), trim: met(0xe4b860) });
      trunk(f, -38, 0, (z) => 14 - z * 0.24, (z) => 13 - z * 0.22, (z) => 6, (p) => (!p.front || p.z < -37 + HEM.scallop(p.u) * 0.4 ? null : lace(p.u, p.z) ?? 0x5a0c1a), { inner: 1.4, pow: 2.3 });
      rose(f, 0, -16.4, 33, 3.6, [0x4c0a18, 0x9c182e, 0xe8646a]); links(f, [[-8, -14, 5], [-4, -17, -1], [4, -17, -1], [8, -14, 5]], 0xe4b860, 1); f.orb(0, -17.4, -3.4, 2, 1.8, 2.8, (dx, dy, dz) => H.fire(dx < 0 && dz > 0 ? 1 : 0.65));
    },
    shoulder(f) { sleeve(f, H, { z0: -9, puff: 3, hem: HEM.scallop, tex: (u, z, k) => (wrapT(u, 7.4) < 1.4 ? met(0xe4b860) : wrapT(u, 7.4) < 2.2 ? 0x2a0510 : vel(u, z, k)), edge: (e, u, z) => lace(u, z) ?? 0x2a0510 }); rose(f, 9, 1, 11, 3.4, [0x4c0a18, 0x9c182e, 0xe8646a]); },
    forearm(f) { cuff(f, H, { foot: -19, hem: HEM.scallop, tex: (u, z, k) => (z < -12 ? lace(u, z) : vel(u, z, k)), edge: () => 0x3a2834 }); f.lathe(-3, 0, 9.6, H.trimT(), { cy: 1.2 }); },
    hand(f) { glove(f, H, { back: null, finger: (t, i) => (t > 0.86 ? 0xb01026 : Math.abs(t - 0.34) < 0.05 ? (i & 1 ? H.fire(0.7) : met(0xf0c468)) : wrapT(t * 11, 1) < 0.2 ? 0x120a10 : 0x3a2834), r: 2.1 }); },
    knee(f) { tiers(f, H, { paint: (i) => (i & 1 ? (u, z) => lace(u, z) ?? 0x3a0610 : vel), edge: () => met(0xc08c3e) }); },
    foot(f) { boot(f, H, { toe: 'point', top: 0, straps: false, tex: (u, z, k) => tone(0x74121c, k), sole: 0x120a10 }); rose(f, 1, -13, -1, 2.6, [0x4c0a18, 0x9c182e, 0xe8646a]); f.tube([[1, 8, -3], [1, 10, -8]], [2.6, 1.6], met(0xe4b860)); },
  }; })(), { chest: () => piece(GRAIN.body, 34, [-29, 27], [-40, 69]) }),

  // Weepingstone Plate: it stood on a buttress three hundred years.
  gargoyleset: suit((() => { const H = h.vorgrath, st = H.plate, moss = H.soften; return {
    head(f) {
      helm(f, H, { band: false, ribs: 0, face: (ax, z, p) => slit(H, ax, z, 5.4, 11.4, 3.4, 2.2, 0.34, true, p.d) ?? (Math.abs(ax - 6.4) < 0.9 && z < 9 && z > 0 ? H.fire(0.62) : ax < 7 && Math.hypot(ax / 7, (z - 3.6) / 2.4) < 1 ? (p.d < 1.6 ? null : 0x1c1f26) : undefined) });
      f.tube([[-12, -8, 17], [-6, -15, 18.6], [0, -16.6, 15.6], [6, -15, 18.6], [12, -8, 17]], 2.5, onTube(st, 1.15)); f.tube([[0, -15.6, 14], [0, -18.6, 9.4]], [2, 2.6], onTube(st, 1.2));
      both((k) => { f.tube([[k * 9, 0, 21], [k * 17, 2, 25], [k * 20, 2, 35], [k * 15, -2, 44]], [4.4, 0.5], (t, q, x, y, z) => (wrapT(t * 11, 1) < 0.16 ? 0x383c46 : tone(0x74798a, 0.8 + t * 0.5))); f.tube([[k * 12, 2, 12], [k * 19, 5, 15], [k * 22, 7, 22]], [3.8, 0.5], onTube(st, 1.05), { flat: 0.5 }); for (const x of [2, 5]) f.tube([[k * x, -16, 6], [k * x, -16.4, 2.6]], [1.2, 0.35], 0xb4bac6, { curve: false }); f.tube([[k * 6, -14.6, 0.4], [k * 6.4, -17, 5.4]], [1.4, 0.35], 0xb4bac6); drip(f, H, k * 6.4, -15.6, 1, 4, 0.9, 0.7); });
      for (const [x, y, z] of [[-6, 5, 25], [7, 8, 22], [0, 10, 24]]) f.orb(x, y, z, 4.4, 4.4, 2.6, (dx, dy, dz, a, b, c) => moss(a, c + b));
    },
    chest(f) {
      cuirass(f, H, { side: moss, seam: false }); gorget(f, H, { h: 41 }); badge(f, H, 27, 7.4, 0x23262e, H.fire(0.95));
      tassets(f, H, { w: 9, foot: (q) => q * 0.3 }); f.block(0, -16.4, -8, 4.4, 1.7, 10, (x, y, z, e) => (e < 0.7 ? 0x8c92a0 : st(x, z)), 0.8); for (const x of [-2.4, 2.4]) drip(f, H, x * 2.3, -18, 22, 9 + x, 0.9, 0.7);
      both((k) => { f.block(k * 12.6, -11, 35, 4, 4.4, 3, (x, y, z, e) => (e < 0.7 ? 0xb4bac6 : st(x + y, z)), 0.8); f.orb(k * 9, -14, 14, 3.4, 2.4, 2, (dx, dy, dz, a, b, c) => moss(a, c)); });
    },
    back(f) {
      // Wings of slate, folded.
      const TIP = [[29, 34], [27, 8], [20, -13], [12, -2]], WRIST = [21, 54];
      both((k) => {
        f.slab(k > 0 ? 3 : -31, -15, k > 0 ? 31 : -3, 56, (x, z) => poly([[4, 34], [12, 45], WRIST, [27, 46], TIP[0], [25.4, 21], TIP[1], [21.4, 0], TIP[2], [14.6, 1], TIP[3], [7, 12], [5, 20]])(x * k, z), 0.9, (d, y, x, z) => (d < 0.8 ? 0x8c92a0 : cell(x, z, 3, 16) < 0.1 ? 0x465c34 : tone(0x525764, 0.9 + cell(x, z, 5, 17) * 0.2)), { cy: 20.4 });
        f.tube([[k * 5, 16, 32], [k * 12, 19, 44], [k * WRIST[0], 21, WRIST[1]]], [3.2, 1.8], onTube(st, 1.15)); f.tube([[k * WRIST[0], 21, WRIST[1]], [k * 24, 22, 60]], [2, 0.4], 0xb4bac6);
        for (const [x, z] of TIP) f.tube([[k * WRIST[0], 21.4, WRIST[1] - 1], [k * ((x + WRIST[0]) / 2 + 2), 22.6, (z + WRIST[1]) / 2 + 2], [k * x, 21, z]], [1.7, 0.6], 0x8c92a0);
      });
      f.block(0, 15.6, 30, 7, 2.4, 6, onBlock(st), 1);
    },
    shoulder(f) {
      armLames(f, H); f.block(2.6, 1, 8, 13.6, 13.4, 5.4, (x, y, z, e) => (x < -8 ? null : e < 1 ? 0xb4bac6 : st(x + y, z, 1.05)), 1.6); f.block(3, 1, 15, 10.4, 10.4, 2.6, (x, y, z, e) => (x < -6 ? null : e < 0.8 ? 0xb4bac6 : st(x + y, z, 1.1)), 1);
      f.fill(14, -8, 2, 17.4, 10, 14, (x, y, z) => H.sign(y - 1, z - 8, 5.6, 0x23262e, H.fire(0.95)));
      f.orb(4, -2, 17.6, 6, 7, 2.4, (dx, dy, dz, a, b, c) => moss(a, c + b)); both((k) => f.tube([[6, 1 + k * 7, 17], [8, 1 + k * 10, 24], [6, 1 + k * 8, 30]], [2.4, 0.4], (t) => tone(0x74798a, 0.8 + t * 0.5)));
    },
    forearm(f) { vambrace(f, H, { slot: true, wide: 0.8 }); f.tube([[4, 8, -2], [5, 14, 0], [5, 17, 7]], [2.6, 0.4], (t) => tone(0x74798a, 0.8 + t * 0.5)); f.orb(4, 9, -8, 4, 2, 3, (dx, dy, dz, a, b, c) => moss(a, c)); },
    hand(f) { glove(f, H, { finger: (t, i, e) => (t > 0.8 ? 0xb4bac6 : wrapT(t * 5 + i * 0.4, 1) < 0.14 ? 0x23262e : (i + Math.floor(t * 5)) % 4 === 0 ? 0x566e42 : 0x6e7482), r: 2.5, knuckle: (y) => f.tube([[9.4, y, -4], [13, y, -6], [12.6, y, -12]], [1.7, 0.4], 0xb4bac6) }); },
    thigh(f) { cuisse(f, H); }, 
    knee(f) { greave(f, H, { cap: null }); f.block(1, -8, 0.4, 7.4, 5.6, 6.4, (x, y, z, e) => (e < 0.9 ? 0xb4bac6 : st(x + y, z, 1.1)), 1.4); f.face(-7, -7, 9, 8, (x, z, y) => (y < 0 ? H.sign(x - 1, z - 0.4, 5.4, 0x23262e, H.fire(0.9)) : null)); f.orb(-4, -6, 7, 4, 4, 1.8, (dx, dy, dz, a, b, c) => moss(a, c)); },
    foot(f) { sabaton(f, H, { tex: (u, z, k) => st(u * 1.2, z, k) }); for (const x of [-5.4, 1, 7.4]) f.tube([[x, -14, -4.6], [x, -20, -4], [x, -23.6, -8]], [2.9, 0.6], (t) => (t > 0.6 ? 0xd0d6e0 : 0x6e7482)); },
  }; })()),

  // The Good Doctor's Coat: waxed, buttoned to the chin, and full of samples.
  plagueset: suit((() => { const H = h.doctorthorne, wax = H.soften, linen = (u, z) => (wrapT(z + u * 0.2, 2.6) < 0.5 ? 0x948a74 : 0xc8bea4); return {
    head(f) {
      helm(f, H, { tex: wax, z0: -4, brow: 14, top: 26, band: false, ribs: 0, w: 13.2, front: 14.2 });
      // The bill, and the glass over the eyes.
      f.tube([[0, -11, 8], [0, -19, 8], [0, -26, 4], [0, -31, -3]], (t) => lerp(6.4, 0.8, t ** 0.9), (t, q, x, y, z) => (t < 0.1 ? H.trimT() : Math.abs(x) < 0.5 ? 0x7a6a48 : wrapT(t * 8, 1) < 0.1 ? 0x7a6a48 : tone(0xdccca0, 1.04 - t * 0.14)));
      both((k) => { f.orb(k * 6.4, -13.6, 12, 4.4, 2.6, 4.4, (dx, dy, dz) => (Math.hypot(dx, dz) > 0.72 ? H.trimT(1.1) : H.fire(dx < 0 && dz > 0.1 ? 1 : 0.66))); f.orb(k * 4.4, -19.6, 5, 0.9, 1.8, 0.7, 0x2a2010); f.tube([[k * 12, -6, 8], [k * 13.6, 2, 7], [k * 12, 9, 6]], 1.3, 0x3a2a1e); });
      hat(f, { z: 17, r: 20, h: 21, w: 12.4, taper: 1.06, tex: (u, z, k = 1) => tone(cell(u, z, 5, 38) > 0.8 ? 0x2a332e : 0x1a201d, k * 1.15), band: (u) => (wrapT(u, 8) < 1.2 ? H.trimT() : 0xc8bea4) });
      plume(f, 12, 21, 0.4, 17, 2.4, { lo: 0x141a26, mid: 0x2a332e, hi: 0x566458, vein: 0x788878 }, { h: 0.7 }); f.orb(12.6, -3, 21, 1.8, 1.8, 2, H.fire(0.8));
    },
    chest(f) {
      jerkin(f, H, { tex: wax, buttons: 2, lace: false }); gorget(f, { ...H, plate: wax }, { h: 43, r: 9.4, flare: 0.24, back: 0.2 });
      mantle(f, H, { tex: wax, r: 19.6, z0: 25, hem: HEM.straight, edge: (e) => (e < 1 ? H.trimLo : null), open: 5 });
      fall(f, H, { tex: wax, z0: -37, open: 5, vent: 3, spread: 0.2, edge: (e, u) => (e < 1.4 ? H.trimLo : cell(u, 0, 3, 40) > 0.7 ? 0x4a6a1a : null), trim: H.trimT(0.9) });
      f.tube([[13.6, -11, 33], [4, -17.6, 24], [-7, -17.4, 14], [-15, -10.4, 7]], 2.2, 0x5a4030, { flat: 0.6 });
      for (let i = 0; i < 5; i++) { const t = i / 4, x = lerp(10.6, -10.4, t), z = lerp(31, 11.4, t); f.lathe(z - 3.6, z + 2.4, 1.7, (q, a, r) => (q > z + 1.4 ? H.trimT() : i & 1 ? lit(0xd86a3a) : H.fire(r < 0.6 ? 1 : 0.62)), { cx: x, cy: -18.6 }); f.orb(x, -18.6, z + 3, 1.2, 1.2, 1, 0xb8a474); }
      // His bag.
      f.block(-15.4, -14, -6, 5.4, 4.4, 5, (x, y, z, e) => (e < 0.8 ? H.trimT() : Math.abs(x + 15.4) < 0.9 || Math.abs(z + 6) < 0.9 ? 0xc8bea4 : 0x5a4030), 1); buckle(f, H, 3.8, 3.8);
    },
    shoulder(f) { sleeve(f, H, { tex: wax, z0: -12, edge: (e) => (e < 1.2 ? H.trimT(0.9) : null) }); f.orb(1.6, 1, 6, 14.6, 14.2, 9.4, (dx, dy, dz, x, y, z) => (z < 2 || x < -9 ? null : z < 3.4 ? H.trimT() : H.plate(Math.atan2(dy, dx) * 13, z)), 2.4); f.orb(12.6, 1, 9, 3.6, 3.6, 3.6, (dx, dy, dz) => (dz > 0.5 ? H.trimT() : H.fire(dy < -0.2 ? 0.95 : 0.6))); f.fill(11.6, -4, 5, 17, 6, 13, (x, y, z) => { const q = Math.hypot(y - 1, z - 9); return q > 3.4 && q < 4.4 ? H.trimT() : null; }); },
    forearm(f) { bracer(f, H, { tex: (u, z) => linen(u, z), straps: [-11] }); f.lathe(-7, -1, 9.6, (z, a) => (z < -6 || z > -2 ? H.trimT() : wrapT(a * 1.27, 1) < 0.4 ? H.fire(0.65) : H.plate(a * 9, z)), { cy: 1 }); f.tube([[9, -3, -8], [11, -4, -15], [10.6, -4.4, -22]], [1.3, 0.4], (t) => (t < 0.4 ? H.trimT() : met(0xeef6f0)), { curve: false }); },
    hand(f) { glove(f, H, { finger: gloved(H, 0x0c0e0d), back: wax, knuckle: (y) => (y < 4 ? f.tube([[9.4, y, -7], [12, y, -9], [11, y, -17]], [1, 0.35], (t) => (t < 0.3 ? H.trimT() : met(0xeef6f0)), { curve: false }) : null) }); },
    thigh(f) { legStraps(f, H, { at: [-12] }); f.lathe(-24, -17, 10.6, (z, a) => linen(a * 10, z), { cx: 1, cy: 0.6 }); f.lathe(-15.4, -9, 1.6, (z) => (z > -10 ? H.trimT() : H.fire(0.7)), { cx: 12.4, cy: 0 }); },
    knee(f) { kneeGuard(f, H, { tex: H.plate, shin: (u, z) => (wrapT(z, 4.4) < 1.5 && Math.abs(wrapT(u, 9) - 4.5) < 0.9 ? H.trimT(1.1) : wax(u, z, 1.05)) }); gemFront(f, H, 1, -0.6, 2.6, -12); },
    foot(f) { boot(f, H, { tex: wax, toe: 'point', top: 8, turn: (u, z) => (wrapT(u, 5) < 1.4 ? H.trimT() : linen(u, z)), cap: H.plate, straps: false }); f.tube([[1, 8, -2], [1, 10, -8]], [3, 2.6], 0x0c0e0d); },
  }; })()),

  // Patchwork Hide: whoever it was, there was enough of them.
  patchworkset: suit((() => { const H = h.patchwork, skin = H.soften, bolt3 = (f, x, y, z, r, dx, dy) => { f.tube([[x, y, z], [x + dx * 6, y + dy * 6, z]], [r, r], (t) => (t > 0.7 ? H.trimT(1.2) : met(0x787c8e)), { curve: false }); f.tube([[x + dx * 5, y + dy * 5, z], [x + dx * 7.4, y + dy * 7.4, z]], [r * 1.7, r * 1.7], (t, q) => H.trimT(q > 0.8 ? 0.8 : 1.15), { curve: false }); }, zap = (f, a, b, n, w, r = 0.7) => { const p = []; for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? w : 0; p.push([lerp(a[0], b[0], t) + (cell(i, a[0], 1, 55) - 0.5) * j, lerp(a[1], b[1], t) + (cell(i, a[1] + 3, 1, 56) - 0.5) * j * 0.6, lerp(a[2], b[2], t) + (cell(i, a[2] + 7, 1, 57) - 0.5) * j]); } f.tube(p, r, H.fire(0.95), { curve: false }); }, glowb = (f, x, y, z, r) => f.orb(x, y, z, r, r, r, (dx, dy, dz) => (Math.hypot(dx + 0.3, dz - 0.3) < 0.42 ? 0xffffff : H.fire(0.62 - Math.hypot(dx, dz) * 0.2))); return {
    head(f) {
      hood(f, H, { tex: skin, w: 9.6, up: 7, down: 9, zc: 11, z0: -6, top: 29, rim: 0x3e2a30, crown: 2.3 });
      // A plate over half the skull, a lens over one eye, and the bolts.
      f.orb(6, -1, 20, 10, 14.4, 11, (dx, dy, dz, x, y, z) => (x < 1 ? null : x < 2.4 || z < 14 ? H.trimT() : H.plate(y, z, 1.05)), 2.3);
      f.tube([[5.4, -13, 11.6], [5.4, -17.6, 11.6]], [4, 3.4], (t, q) => (q > 0.76 ? H.trimT(1.1) : t > 0.8 ? H.fire(1 - q * 0.5) : H.dark), { curve: false }); f.tube([[9, -11, 14], [12, -4, 16], [12, 6, 14]], 1, met(0xc87a3a));
      both((k) => { bolt3(f, k * 11, 0, 4, 2.4, k, 0); f.lathe(26, 33, 1.5, (z) => (wrapT(z, 2.4) < 1 ? 0x9a948a : 0xe8e4d8), { cx: k * 7, cy: 2 }); glowb(f, k * 7, 2, 35, 2.4); });
      zap(f, [-7, 2, 35], [7, 2, 35], 6, 7);
      for (let i = 0; i < 7; i++) f.tube([[-3 - i * 0.4, -14.4 + i * 1.4, 20 + i * 1.2], [1, -14.8 + i * 1.4, 21.4 + i * 1.2]], 0.7, 0x1a1210, { curve: false });
      f.lathe(-7, -3, 12, (z, a) => (wrapT(a * 2.5, 1) < 0.2 ? H.trimT(1.2) : H.plate(a * 12, z)), { flat: 1.04 });
    },
    chest(f) {
      jerkin(f, H, { tex: skin, lace: false }); gorget(f, H, { h: 39, r: 8.6 });
      // Sewn shut down the middle, with a window on what makes it go.
      for (let z = 11; z < 35; z += 3) { const w = 3.4 - Math.abs(z - 23) * 0.04; f.tube([[-w, -f.top(-w, z) - 0.2, z - 0.8], [0, -f.top(0, z) - 0.8, z], [w, -f.top(w, z) - 0.2, z + 0.8]], 0.8, 0x1a1210); }
      f.orb(6.4, -15.4, 26, 6, 3, 6, (dx, dy, dz, x, y, z) => (Math.hypot(dx, dz) > 0.74 ? (wrapT(Math.atan2(dz, dx) * 1.27, 1) < 0.2 ? met(0xd6dce8) : H.trimT()) : H.fire(0.62 + cell(x, z, 1.8, 58) * 0.4))); zap(f, [6.4, -18, 21], [6.4, -18, 31], 5, 6, 0.6);
      both((k) => bolt3(f, k * 12, -9, 35, 2.2, k * 0.5, -0.8)); f.tube([[-6, -14, 10], [-13, -16, 14], [-12, -15, 24], [-5, -16, 30]], 1.2, (t) => met(wrapT(t * 20, 1) < 0.3 ? 0x8a4a1c : 0xc87a3a));
      strips(f, H, { tex: skin, alt: (u, z) => H.plate(u, z), foot: -12, w: 7 }); buckle(f, H, 3.8, 4.2);
    },
    back(f) { f.block(0, 18, 24, 9, 4.4, 10, (x, y, z, e) => (e < 1 ? H.trimT() : wrapT(z, 4) < 0.8 ? H.trimLo : H.plate(x, z)), 1); both((k) => { f.lathe(33, 45, 2.4, (z) => (wrapT(z, 3) < 1.2 ? 0x9a948a : 0xe8e4d8), { cx: k * 6, cy: 18 }); f.lathe(45, 50, 1.3, met(0xc87a3a), { cx: k * 6, cy: 18 }); glowb(f, k * 6, 18, 52, 3); }); zap(f, [-6, 18, 52], [6, 18, 52], 6, 7); },
    shoulder(f) {
      f.orb(1.6, 1, 4, 14, 14, 11.6, (dx, dy, dz, x, y, z) => (z < -6 || x < -9 ? null : z < -4.8 ? 0x1a1210 : skin(Math.atan2(dy, dx) * 13, z, 1)), 2.3);
      f.lathe(9, 13, 10.6, (z, a) => (wrapT(a * 1.6, 1) < 0.18 ? met(0xd6dce8) : H.plate(a * 10, z)), { cx: 1.6, cy: 1 }); f.lathe(13, 21, 5.4, (z) => met(wrapT(z, 2) < 0.7 ? 0x8a4a1c : 0xd08a48), { cx: 3, cy: 1 }); f.lathe(21, 23, 6.4, H.trimT(), { cx: 3, cy: 1 }); glowb(f, 3, 1, 26, 3.4); bolt3(f, 12, 1, 3, 2.2, 1, 0);
    },
    forearm(f) { bracer(f, H, { tex: skin, straps: [] }); for (const z of [-12.6, -7, -1.4]) f.lathe(z - 1.3, z + 1.3, 9.9, (q, a) => (wrapT(a * 1.27, 1) < 0.16 ? H.trimT(1.25) : H.plate(a * 9, q)), { cy: 1 }); f.tube([[9.4, 1, -12], [12, 1, -7], [9.4, 1, -1]], 1.5, (t) => met(wrapT(t * 9, 1) < 0.3 ? 0x8a4a1c : 0xc87a3a)); },
    hand(f) { glove(f, H, { finger: (t, i, e) => (wrapT(t * 4 + i * 0.3, 1) < 0.1 ? 0x1a1210 : at([[0x48584e, 0x64786a], [0x5e424a, 0x7e5c64], [0x52523e, 0x727256], [0x3c485e, 0x56647e]][(i + Math.floor(t * 4 + i * 0.3)) % 4], e > 0.5 ? 0 : 1)), back: (u, z) => H.plate(u, z), knuckle: (y) => f.orb(9.8, y, -3, 1.7, 1.5, 1.7, H.trimT(1.15)) }); },
    thigh(f) { legStraps(f, H); }, 
    knee(f) { kneeGuard(f, H, { tex: H.plate, shin: skin }); round(6, (c, s) => f.orb(1 + c * 5.4, -10.4, -0.6 + s * 5, 1.1, 1.4, 1.1, met(0xd6dce8))); glowb(f, 1, -11.6, -0.6, 2.6); },
    foot(f) { boot(f, H, { tex: skin, toe: 'square', top: 7, turn: (u, z) => H.plate(u, z), cap: H.plate }); for (const x of [-4, 1, 6]) f.orb(x, -17.4, -3.6, 1.2, 1.2, 1.2, H.trimT(1.2)); },
  }; })()),

  // Something Old: the gown she drowned in.
  evaineset: suit((() => { const H = h.evaine, silk = H.soften, weed = (f, pts, r = 1.4) => f.tube(pts, [r, 0.5], (t, q, x, y, z, s) => (s > 0 ? 0x2e5e48 : 0x1e4234), { flat: 0.6 }), lace = (u, z, k = 1) => { const a = wrapT(u, 9) - 4.5, b = wrapT(z + (Math.floor(u / 9) & 1) * 4.5, 9) - 4.5, r = Math.hypot(a, b); return r < 0.8 ? met(0xffffff) : r < 3 && Math.abs(Math.sin(Math.atan2(b, a) * 2.5)) > 0.55 ? 0xffffff : tone(Math.sin(u * 0.9) > 0.55 ? 0xc6dadc : 0xdce9ea, k); }, pearl = (f, x, y, z, r = 1.3) => f.orb(x, y, z, r, r, r, (dx, dy, dz) => met(dx < 0 && dz > 0 ? 0xffffff : 0xdfeaea)), coral = (f, x, y, z, l, lean = [0, 0], s = 0) => { const red = (t) => blend(0xc8503e, 0xffb8a0, Math.min(1, t * 1.1)), [ax, ay] = lean, at0 = (t) => [x + ax * l * t, y + ay * l * t, z + l * t]; f.tube([at0(0), at0(0.5), at0(1)], [1.5, 0.6], red); [[0.3, 1, 0.42], [0.5, -1, 0.4], [0.68, 1, 0.26]].forEach(([t, k, w], i) => { const [px, py, pz] = at0(t), a = s + i * 2.1; f.tube([[px, py, pz], [px + Math.cos(a) * l * w * k * 0.7, py + Math.sin(a) * l * w * 0.5, pz + l * w * 0.5], [px + Math.cos(a) * l * w * k * 0.8, py + Math.sin(a) * l * w * 0.6, pz + l * w]], [1.1, 0.5], red); }); }; return {
    head(f) {
      hood(f, H, { tex: silk, w: 10, up: 7.4, down: 17, z0: -10, top: 28.6, rim: 0xf4fafa, crown: 2, flare: 0.03 });
      // The veil: a fall of lace behind and to the sides.
      trunk(f, -11, 24, (z) => 15.4 + (24 - z) * 0.14, 15, (z) => 16.4 + (24 - z) * 0.16, (p) => (p.front && p.y < -4 ? null : p.z < -11 + HEM.scallop(p.u) * 0.6 ? null : p.z < -9.4 + HEM.scallop(p.u) * 0.6 ? 0xffffff : lace(p.u, p.z)), { inner: 1.2, pow: 2.2 });
      f.lathe(21, 24, 14.6, (z, a) => (wrapT(a * 2.2, 1) < 0.4 ? met(0xffffff) : 0x74a4ae), { flat: 1.06 });
      for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.46, c = Math.cos(a), s = Math.sin(a) * 1.06; coral(f, c * 14, s * 14, 22, 15 - Math.abs(i - 4) * 1.7, [c * 0.2, s * 0.2], i * 1.3); pearl(f, c * 15.4, s * 15.4, 24.6, 1.3); }
      f.orb(0, -16.6, 22.6, 2, 1.6, 2.8, H.fire(0.8)); weed(f, [[-11, -9, 20], [-14.6, -9, 10], [-13, -10, 0], [-15, -9, -9]]); weed(f, [[12, -7, 20], [15, -6, 9], [14, -8, -4]], 1.2);
    },
    chest(f) {
      gown(f, H, { slim: 0.6, lace: false, girdle: (u, z) => (wrapT(u, 3) < 1.5 && Math.abs(z - 4) < 1.4 ? met(0xffffff) : 0x74a4ae) });
      onBreast(f, (x, z) => (z > 20 ? lace(x, z) : Math.abs(x) < 0.5 ? 0x74a4ae : null));
      mantle(f, H, { tex: lace, r: 19, z0: 27, hem: HEM.scallop, edge: () => 0xffffff, open: 9, inner: 1.4 });
      fall(f, H, { tex: silk, z0: -39, open: 0, spread: 0.32, hem: HEM.wave, edge: (e, u) => (e < 1.4 ? H.fire(0.55) : e < 2.8 ? 0x2a86b8 : null) });
      trunk(f, -30, 0, (z) => 17.6 - z * 0.3, (z) => 15.8 - z * 0.28, (z) => 15.8 - z * 0.3, (p) => { const e = p.z + 26 - HEM.scallop(p.u) * 1.4 - Math.max(0, 9 - Math.abs(p.u)) * 0.9 * (p.front ? 1 : 0); return e < 0 ? null : e < 1.2 ? 0xffffff : lace(p.u, p.z); }, { inner: 1.2, pow: 2.3 });
      for (const p of [[[-8, -14, 6], [-12, -19, -8], [-7, -22, -22], [-10, -25, -34]], [[10, -13, 6], [13, -18, -10], [9, -22, -26]], [[-3, -14.4, 34], [-8, -15.4, 24], [-6, -14.6, 12]]]) weed(f, p, 1.8);
      for (let i = 0; i <= 10; i++) { const t = i / 10, x = lerp(-10, 10, t); pearl(f, x, -14.6 - Math.sin(t * Math.PI) * 2.4, 35 - Math.sin(t * Math.PI) * 7, 1.3); } gemFront(f, H, 0, 26, 2.6, -17.6); f.orb(0, -15.6, 4, 3, 2.4, 3.4, (dx, dy, dz) => (Math.hypot(dx, dz) > 0.7 ? met(0xffffff) : H.fire(0.8)));
    },
    shoulder(f) { sleeve(f, H, { tex: silk, z0: -12, puff: 1.4, hem: HEM.wave, edge: (e) => (e < 1 ? 0xffffff : null) }); for (const [a, l] of [[-0.8, 11], [0, 15], [0.8, 11]]) { const c = Math.cos(a), s = Math.sin(a); coral(f, c * 9, 1 + s * 9, 11, l, [c * 0.36, s * 0.36], a * 3); } for (const y of [-7, -2, 4, 9]) pearl(f, 12 - Math.abs(y - 1) * 0.3, y, 8, 1.7); },
    forearm(f) { cuff(f, H, { foot: -21, wide: 15.4, hem: HEM.wave, tex: (u, z, k) => (z < -13 ? lace(u, z) : silk(u, z, k)), edge: () => 0xffffff }); f.lathe(-3.4, -0.4, 9.6, (z, a) => (wrapT(a * 2.2, 1) < 0.5 ? met(0xffffff) : 0x74a4ae), { cy: 1.2 }); weed(f, [[8, 2, -2], [9.6, 6, -9], [11, 4, -17]], 1.4); },
    hand(f) { glove(f, H, { back: null, r: 2.1, finger: (t, i) => (Math.abs(t - 0.34) < 0.05 ? (i === 2 ? H.fire(0.85) : met(0xffffff)) : wrapT(t * 11 + i * 0.5, 1) < 0.24 ? 0x92aab0 : 0xe4eeee) }); },
    knee(f) { tiers(f, H, { paint: (i) => (i & 1 ? lace : silk), hem: HEM.wave, edge: (e) => (e < 0.9 ? 0xffffff : null) }); weed(f, [[4, -11, 0], [7, -13, -10], [4, -14, -20]], 1.5); },
    foot(f) { boot(f, H, { toe: 'point', top: 0, straps: false, tex: (u, z, k) => tone(0xd6e4e4, k), sole: 0x46626c }); pearl(f, 1, -12.4, -1.4, 1.8); coral(f, 3, -13, -2, 7, [0.1, -0.3], 1); weed(f, [[-6, -4, 1], [-9, -8, -4], [-7, -13, -7]], 1.3); },
  }; })()),

  // The Sunless Plate.
  dukeset: suit((() => { const H = h.sunlessduke, silk = H.soften, gold = met(0xf0c468); return {
    head(f) {
      helm(f, H, { top: 28.4, ribs: 3, face: (ax, z, p) => { if (z > 1.6 && z < 13.6) for (const c of [0, 4.6, 9]) if (Math.abs(ax - c) < 0.95 - c * 0.02 && z < 13.4 - c * 0.4) return p.d < 1.2 ? null : H.fire(1 - Math.abs(z - 8) * 0.06); return ax < 11 && z < 14 && wrapT(ax + 1.5, 4.6) < 0.6 ? gold : undefined; } });
      // The sun that did not rise, behind his head.
      f.slab(-32, 0, 32, 58, (x, z) => { const q = Math.hypot(x, z - 24), e = Math.abs(wrapT(Math.atan2(z - 24, x) * (18 / TAU), 1) - 0.5) * 2, big = Math.floor(Math.atan2(z - 24, x) * (18 / TAU) + 18) & 1; return Math.max(q - 21 - (1 - e) ** 1.4 * (big ? 11 : 6), 17 - q, 2 - z); }, 1.2, (d, y, x, z) => { const q = Math.hypot(x, z - 24); return q < 18.4 ? H.fire(1) : q < 20 ? H.fire(0.62) : q < 21.4 ? H.fire(0.32) : d < 0.7 ? met(0xf8e0a0) : gold; }, { cy: 18.6 });
      f.slab(-18, 5, 18, 43, disc(0, 24, 17.6), 0.8, 0x0c0810, { cy: 18.8 }); f.block(0, 15.6, 14, 3, 3.4, 5, H.trimT(), 1);
      crown(f, H, 17.6, 14.4, [15, 7, 10, 6, 8, 5, 6, 5, 8, 6, 10, 7], { w: 2, tip: met(0xf8e0a0) }); blackSunFront(f, 0, 21, 3.6, -17);
      both((k) => { f.tube([[k * 10, -2, 19], [k * 19, -4, 21], [k * 24, -6, 30], [k * 21, -9, 40]], [4, 0.5], H.tusk); f.tube([[k * 12.6, -5, 6], [k * 15, -11, 2], [k * 12, -18, -2]], [2, 0.4], H.tusk); });
    },
    chest(f) {
      cuirass(f, H, { side: silk, full: 0.8 }); gorget(f, H, { h: 43, back: 0.5, r: 8.6, flare: 0.26 }); blackSunFront(f, 0, 25, 7.6, -17.4);
      both((k) => { for (const [a, b, c, d] of [[7, 30, 14, 36], [8, 25, 17, 27], [7, 20, 14, 15]]) f.tube([[k * a, -17.4, b], [k * (a + c) / 2, -17.6, (b + d) / 2 + 1], [k * c, -13, d]], [1.3, 0.5], (t) => (t < 0.7 ? H.fire(0.75 - t * 0.5) : gold)); });
      tassets(f, H, { w: 8, foot: (q) => q * 1.1, edge: () => gold }); fall(f, H, { tex: silk, z0: -36, open: 11, spread: 0.26, hem: HEM.torn, edge: (e) => (e < 1.6 ? H.fire(0.36) : null), trim: gold });
      stole(f, { z1: 1, z0: -30, w: 5.6, paint: (u, z, d) => (d < 1.4 || Math.abs(u) > 4.8 ? gold : H.sign(u, z + 13, 4.6, gold, H.fire(0.7)) ?? silk(u, z)) }); buckle(f, H, 4.4, 5);
    },
    back(f) { both((k) => { f.tube([[k * 9, 13, 33], [k * 17, 18, 40], [k * 22, 19, 50]], [3.4, 0.5], H.tusk); f.tube([[k * 6, 14, 20], [k * 13, 19, 23], [k * 18, 20, 32]], [2.6, 0.5], H.tusk); }); f.block(0, 15, 27, 5, 2.4, 9, onBlock(H.plate), 1); },
    shoulder(f) {
      armLames(f, H, { tex: silk }); pauldron(f, H, { r: [15, 15, 12.4], z: 5, foot: (a) => -Math.abs(Math.cos(a * 3)) * 2 });
      f.fill(15.4, -7, 2, 18.4, 9, 18, (x, y, z) => { const q = Math.hypot(y - 1, z - 9); return q > 7 ? null : q < 4 ? 0x0c0810 : q < 5 ? H.fire(1) : q < 6 ? H.fire(0.5) : gold; });
      // Bat's wings over the shoulder.
      for (const [y, a, l] of [[-9, -1, 15], [1, 0, 19], [11, 1, 15]]) { tusk(f, H, [[5, y, 12], [13, y * 1.3, 18], [15, y * 1.6, 13 + l]], 2.5); }
      f.fill(6, -16, 12, 15.4, 18, 30, (x, y, z) => { const yy = y - 1, r = Math.abs(yy); return Math.abs(x - 10 - (z - 14) * 0.24) < 0.8 && z < 29 - Math.abs(wrapT(r, 10) - 5) * -0.5 - 6 - (r > 14 ? 9 : 0) - Math.sin((wrapT(r, 10) / 10) * Math.PI) * 5 + 4 ? (cell(y, z, 3, 60) > 0.7 ? 0x5e0c20 : 0x3a0818) : null; });
    },
    forearm(f) { vambrace(f, H, { slot: true, wide: 0.6 }); for (const z of [-12, -7, -2]) tusk(f, H, [[6, 6, z], [10.4, 10, z + 1], [12, 13, z + 6]], 1.7); },
    hand(f) { glove(f, H, { finger: plated(H), knuckle: (y) => f.tube([[9.4, y, -3], [13.4, y, -4]], [1.6, 0.35], gold, { curve: false }) }); },
    thigh(f) { cuisse(f, H); },
    knee(f) { greave(f, H, {}); blackSunFront(f, 1, 0.4, 4, -12.6); both((k) => tusk(f, H, [[1 + k * 6, -8, 3], [1 + k * 11, -10, 6], [1 + k * 11, -10, 13]], 1.8)); },
    foot(f) { sabaton(f, H); f.tube([[1, -14, -5], [1, -21, -5], [1, -25.6, -2]], [4.4, 0.5], (t) => (t < 0.2 ? gold : t > 0.7 ? gold : H.M(0x30283c)), { flat: 1.4 }); both((k) => tusk(f, H, [[1 + k * 8, 4, -2], [1 + k * 12.4, 8, 0], [1 + k * 12, 11, 5]], 1.5)); },
  }; })()),

  /* ------------------------------ the Loomdeep ------------------------------ */

  // Amberplate: something is still inside it.
  khezzikset: suit((() => { const H = { ...h.khezzik, plate: calm(h.khezzik, { pitch: 9, seam: h.khezzik.fire(0.62) }) }, segs = (f, pts, r, n, k = 1) => f.tube(pts, r, (t, q, x, y, z, s) => { const v = wrapT(t * n, 1); return v < 0.14 ? H.trimLo : v > 0.86 ? H.fire(0.62) : H.plate(t * 40, x * 0.6 + y * 0.6, k * (s > 0 ? 1.1 : 0.94)); }); const claws = (f, x, y, z, k, s, dy = 0) => { f.orb(x, y, z, 4 * s, 3.2 * s, 4.4 * s, (dx, dy2, dz, X, Y, Z) => H.plate(X + Y, Z, 1.05)); f.tube([[x + k * s, y, z + 2 * s], [x + k * 4.6 * s, y + dy, z + 7 * s], [x + k * 1.4 * s, y + dy * 1.6, z + 12 * s]], [2.6 * s, 0.4], (t) => (t > 0.7 ? H.fire(0.8) : H.M(at(H.hard, 0.6 + t * 0.4)))); f.tube([[x - k * 1.6 * s, y, z + 2 * s], [x - k * 3 * s, y + dy, z + 7 * s], [x, y + dy * 1.6, z + 11 * s]], [2 * s, 0.4], (t) => (t > 0.7 ? H.fire(0.7) : H.M(at(H.hard, 0.45 + t * 0.4)))); }; return {
    head(f) {
      helm(f, H, { ribs: 0, top: 27, face: (ax, z, p) => slit(H, ax, z, 6, 11.4, 4, 2, 0.5, true, p.d) ?? slit(H, ax, z, 10.6, 16, 1.6, 1.4) ?? (ax < 5 && z < 6 && wrapT(ax, 2.4) < 0.6 ? H.trimLo : undefined) });
      both((k) => { claws(f, k * 8.6, -15, 1.6, k, 0.62, -3); f.tube([[k * 12.6, 0, 16], [k * 17, -3, 20], [k * 17, -8, 24]], [2.6, 0.5], (t) => (t > 0.6 ? H.fire(0.7) : H.M(at(H.hard, 0.6)))); });
      // The tail comes over the top of it.
      segs(f, [[0, 14, 6], [0, 21, 16], [0, 21, 32], [0, 11, 43], [0, -4, 45], [0, -14, 40]], prof([0, 4.4], [0.7, 3.6], [1, 3]), 9); f.orb(0, -15.4, 39, 4, 5, 4.4, (dx, dy, dz, x, y, z) => (dz > 0.3 ? H.plate(x + y, z, 1.1) : H.fire(0.7))); f.tube([[0, -18, 37], [0, -23, 35], [0, -23.6, 28]], [2.4, 0.4], (t) => (t > 0.5 ? H.fire(0.98) : 0x46201a));
    },
    chest(f) {
      cuirass(f, H, { full: 0.6 }); gorget(f, H, { h: 40 }); both((k) => { for (let i = 0; i < 3; i++) f.tube([[k * 3, -17.6, 31 - i * 5], [k * 9, -18, 33 - i * 5.4], [k * 14.6, -13.4, 28 - i * 6]], [1.8, 1], (t) => H.M(at(H.hard, 0.72 - t * 0.3))); });
      f.orb(0, -16.4, 26, 5, 3, 6.4, (dx, dy, dz, x, y, z) => (Math.hypot(dx, dz) > 0.76 ? H.trimT(1.1) : H.sign(x, z - 26, 3.8, 0x3a1206, 0x3a1206) ?? H.fire(0.6 + Math.max(0, dz - dx) * 0.4)));
      tassets(f, H, { w: 8, foot: (q) => q * q * 0.5 }); segs(f, [[0, -16, 1], [0, -18.4, -8], [0, -18, -17]], prof([0, 4.4], [1, 1.6]), 5, 1.05); buckle(f, H, 4.4, 4);
    },
    back(f) { for (const [z, r] of [[30, 6], [22, 6.6], [14, 6]]) f.orb(0, 15, z, r, 3.4, 4.6, (dx, dy, dz, x, y, zz) => (dz > 0.62 ? H.trimT() : dz < -0.6 ? H.fire(0.5) : H.plate(x, zz, 1.1))); both((k) => f.tube([[k * 6, 15, 24], [k * 12, 21, 28], [k * 16, 20, 36]], [2.4, 0.4], (t) => (t > 0.7 ? H.fire(0.75) : H.M(at(H.hard, 0.6))))); },
    shoulder(f) { armLames(f, H); pauldron(f, H, { r: [14.6, 14.2, 11.8], z: 5, foot: (a) => Math.abs(Math.sin(a * 2.5)) * 2 }); both((k) => { f.tube([[9, 1 + k * 5, 12], [17, 1 + k * 9, 16], [20, 1 + k * 5, 24]], [3.4, 0.5], (t) => (t > 0.72 ? H.fire(0.8) : H.M(at(H.hard, 0.5 + t * 0.4)))); }); f.orb(12.6, 1, 8, 4, 4, 4, (dx, dy, dz) => (Math.hypot(dy, dz) > 0.8 ? H.trimT() : H.fire(dy < 0 && dz > 0 ? 1 : 0.62))); },
    forearm(f) { vambrace(f, H, { slot: true, wide: 0.8 }); for (const z of [-11, -6, -1]) f.tube([[8, 3, z], [13, 5, z + 1.4], [14, 6, z + 6]], [2, 0.4], (t) => (t > 0.64 ? H.fire(0.72) : H.M(at(H.hard, 0.6)))); },
    hand(f) { glove(f, H, { finger: (t, i, e) => (t > 0.82 ? H.fire(0.62) : plated(H)(t, i, e)), knuckle: (y) => f.tube([[9.4, y, -3], [13, y, -5], [12.4, y, -11]], [1.7, 0.4], (t) => (t > 0.5 ? H.fire(0.8) : 0x5a2a14)) }); },
    thigh(f) { cuisse(f, H); },
    knee(f) { greave(f, H, { cap: [8, 6, 7.4] }); f.tube([[1, -12, 2], [1, -17, 4], [1, -17.6, 11]], [2.8, 0.4], (t) => (t > 0.55 ? H.fire(0.85) : 0x5a2a14)); },
    foot(f) { sabaton(f, H, { tex: (u, z, k) => H.plate(u, z, k) }); both((k) => f.tube([[1 + k * 4.4, -14, -5], [1 + k * 7, -20, -5.4], [1 + k * 2, -25, -6.6]], [3.4, 0.5], (t) => (t > 0.74 ? H.fire(0.75) : H.M(at(H.hard, 0.4 + t * 0.4))))); },
  }; })()),

  // The Petalshroud: nothing in the wood saw it coming either.
  siccaraset: suit((() => { const H = h.siccara, ivory2 = H.plate, pet = H.soften, PET = [0xd87e98, 0xf4b0c0, 0xffd4dc], PALE = [0xdcd0ba, 0xf0e8d6, 0xfffaf0], leaf = (f, x, y, z, a, l, w, i = 0, tilt = 0.5) => petal(f, x, y, z, a, l, w, i & 1 ? PET : PALE, tilt), hook = (f, pts, r) => f.tube(pts, [r, 0.4], (t, q, x, y, z, s) => (s < -0.2 && wrapT(t * 12, 1) < 0.4 ? 0xd87e98 : tone(blend(0xb0a288, 0xfffaf0, t), 1))); return {
    head(f) {
      hood(f, H, { tex: ivory2, w: 9.4, up: 6.4, down: 9, zc: 11, z0: -4, top: 30, crown: 1.5, rim: 0xd87e98, wide: 13.6 });
      both((k) => { f.orb(k * 11.6, -8, 20, 4.4, 5, 5.4, (dx, dy, dz) => (Math.hypot(dx + k * 0.3, dy + 0.4, dz) < 0.34 ? 0x14301a : H.fire(dz > 0.3 && dx < 0 ? 1 : 0.68))); f.tube([[k * 4, -11, 27], [k * 9, -18, 38], [k * 17, -20, 46], [k * 24, -14, 47]], [1.2, 0.4], (t) => (wrapT(t * 12, 1) < 0.24 ? 0xd87e98 : 0xf0e8d6)); });
      for (let i = 0; i < 9; i++) { const a = 0.1 + i * 0.37; leaf(f, Math.cos(a) * 12, Math.sin(a) * 12, 8 + (i & 1) * 5, a, 13, 3.6, i, 0.7); }
      f.tube([[0, -13.6, 28], [0, -17, 34], [0, -12, 40]], [2.6, 0.4], 0xf4b0c0);
      trunk(f, -2, 6.4, 11.6, 15.4, 4, (p) => (!p.front || p.y > -4 ? null : p.z > 6 - Math.abs(p.u) * 0.12 ? null : Math.abs(p.u) < 0.5 ? 0xb85c78 : pet(p.u, p.z)), { core: 0xb85c78 });
    },
    chest(f) {
      jerkin(f, H, { tex: ivory2, lace: false }); badge(f, H, 25, 6, 0xb85c78, H.fire(0.8));
      for (const [z, n, l] of [[37, 13, 12], [35, 12, 9]]) round(n, (c, s, i, a) => { if (s > -0.8 || Math.abs(c) > 0.5) leaf(f, c * 11, s * 10, z, a, l, 3.6, i, 0.3); });
      // The skirt is one flower, upside down.
      trunk(f, -26, 1, (z) => 17 - z * 0.26, (z) => 15 - z * 0.22, (z) => 15 - z * 0.26, (p) => { const w = 8.4, k = Math.floor(p.u / w), q = Math.abs(wrapT(p.u, w) - w / 2), lo = -23 + (k & 1) * 6 + q * q * 0.5; if (p.front && Math.abs(p.u) < 4) return null; return q > w / 2 - 0.3 || p.z < lo ? null : p.z < lo + 1.4 ? 0xfffaf0 : q < 0.5 ? 0xd87e98 : tone(blend(k & 1 ? 0xf4b0c0 : 0xf0e8d6, k & 1 ? 0xb85c78 : 0xdcb0b0, Math.round((-p.z / 24) * 6) / 6), 1); }, { inner: 1.5, pow: 2.3 });
      both((k) => hook(f, [[k * 9, -15, 7], [k * 15, -19, 2], [k * 13, -20, -10]], 2.4)); buckle(f, H, 3.8, 4);
    },
    back(f) { both((k) => { for (const [x, l, w, i] of [[4, 46, 7, 1], [9, 38, 6, 0], [13, 28, 5, 1]]) f.tube([[k * 5, 15, 33], [k * (x + 4), 20, 33 - l * 0.4], [k * (x + 2), 22, 33 - l]], (t) => w * Math.sin(0.35 + t * 2.6) + 0.3, (t, q, X, Y, Z, s) => (t > 0.94 || q > 0.92 ? 0xfffaf0 : Math.abs(s) < 0.1 && q < 0.95 ? 0xd87e98 : i ? 0xf4b0c0 : 0xf0e8d6), { flat: 0.16 }); }); },
    shoulder(f) { f.orb(1.6, 1, 4, 13.6, 13.4, 11, (dx, dy, dz, x, y, z) => (z < -3 || x < -9 ? null : z < -1.8 ? 0xd87e98 : ivory2(Math.atan2(dy, dx) * 13, z, 1)), 2.2); for (const [z, n, l] of [[3, 7, 12], [8, 6, 12], [12, 4, 11]]) for (let i = 0; i < n; i++) { const a = -1.3 + (i / (n - 1)) * 2.6; f.tube([[1.6 + Math.cos(a) * 9, 1 + Math.sin(a) * 9, z], [1.6 + Math.cos(a) * 14.4, 1 + Math.sin(a) * 14.4, z + 1], [1.6 + Math.cos(a) * 16, 1 + Math.sin(a) * 16, z - l]], (t) => 3.6 * Math.sin(0.5 + t * 2.4) + 0.3, (t, q) => (t > 0.9 ? 0xfffaf0 : i & 1 ? 0xf4b0c0 : 0xf0e8d6)); } hook(f, [[4, 1, 14], [10, 1, 24], [19, 1, 26], [22, 1, 17]], 3); },
    forearm(f) { bracer(f, H, { tex: ivory2 }); hook(f, [[6, 6, -12], [11, 12, -6], [12, 15, 4], [9, 13, 10]], 2.6); for (let i = 0; i < 4; i++) f.tube([[8, 6, -11 + i * 4], [11, 11, -10 + i * 4]], [1.2, 0.3], 0xd87e98, { curve: false }); },
    hand(f) { glove(f, H, { finger: gloved(H, 0xfffaf0), back: ivory2, knuckle: (y) => hook(f, [[9.4, y, -4], [13, y, -7], [11, y, -14]], 1.3) }); },
    thigh(f) { legStraps(f, H); for (const [y, z] of [[-5, -8], [3, -10]]) f.tube([[9, y, z], [13.4, y, z - 4], [13, y, z - 14]], (t) => 3 * Math.sin(0.5 + t * 2.4) + 0.3, (t) => (t > 0.88 ? 0xfffaf0 : y < 0 ? 0xf4b0c0 : 0xf0e8d6)); },
    knee(f) { kneeGuard(f, H, { tex: ivory2, shin: ivory2 }); hook(f, [[1, -10, 3], [1, -15, 5], [1, -15, 12]], 2.4); both((k) => f.tube([[1 + k * 6, -6, -4], [1 + k * 11, -6, -8], [1 + k * 11, -5, -18]], (t) => 2.8 * Math.sin(0.5 + t * 2.4) + 0.3, (t) => (t > 0.88 ? 0xfffaf0 : 0xf4b0c0))); },
    foot(f) { boot(f, H, { tex: ivory2, toe: 'point', top: 0, straps: false, sole: 0x887a64 }); round(8, (c, s, i, a) => leaf(f, 1 + c * 8.4, s * 8.4, 1, a, 7, 2.6, i, 0.9)); f.tube([[1, -16, -6], [1, -21, -5], [1, -21, 1]], [1.8, 0.4], 0xd87e98); },
  }; })()),

  // Hollow Plate: he is not in it any more. Something is.
  brannochset: suit((() => { const H = h.brannoch, moss = H.soften, myc = (f, pts, r = 1) => f.tube(pts, [r, 0.4], (t) => (wrapT(t * 5, 1) < 0.2 ? H.fire(0.7) : 0xd8d2c0)); return {
    head(f) {
      helm(f, H, { top: 28, ribs: 4, face: (ax, z, p) => (Math.abs(z - 11.6) < 1.7 && ax < 10 ? (p.d < 1.5 ? null : H.fire(0.9 - ax * 0.03)) : ax < 0.8 && z < 11 && z > 1 ? (p.d < 1.5 ? null : H.fire(0.7)) : Math.abs(z - 11.6) < 2.6 && ax < 10.8 ? H.trimT(1.1) : ax < 7 && ax > 2 && z < 7 && z > 2 && wrapT(ax, 2.4) < 0.9 && wrapT(z, 2.4) < 1.2 ? H.dark : undefined) });
      f.tube([[0, -14, 18], [0, -9, 29], [0, 5, 31], [0, 14, 22]], [1.8, 1.8], (t, q) => (q > 0.7 ? H.trimT() : H.trimLo));
      // Split along one side, and grown through.
      for (const [x, y, z, r, l, e] of [[7, -2, 24, 6.4, 13, 4], [11, 5, 19, 4.6, 9, 4], [2, 5, 27, 4.4, 15, -1], [10, -9, 21, 3, 6, 2], [-6, 6, 25, 3.4, 8, -3], [13, -1, 12, 3, 3, 3]]) shroom(f, H, x, y, z, r, l, e);
      f.orb(6, 1, 23, 7, 8, 4, (dx, dy, dz, x, y, z) => moss(x, y + z)); myc(f, [[8, -13, 18], [9.6, -13.4, 9], [8, -13.6, 0]]); myc(f, [[4, -15, 18], [3, -16, 13]], 0.8);
    },
    chest(f) {
      cuirass(f, H, { side: moss }); gorget(f, H, { h: 41 }); badge(f, H, 26, 6.6, H.extra[1], H.fire(0.9), -4);
      // A hole over the heart.
      f.orb(8.4, -15, 25, 5, 5, 6, (dx, dy, dz) => { const q = Math.hypot(dx, dz); return q > 0.86 ? H.trimT() : dy < -0.2 ? 0 : H.dark; }); for (const [x, z, r, l] of [[7, 21, 3.2, 4], [10.4, 23.6, 2.4, 4.4], [8, 27, 1.9, 2.4]]) shroom(f, H, x, -15.6, z, r, l, 0);
      tassets(f, H, { w: 7.6, foot: (q) => HEM.torn(q * 3) * 0.6 }); trunk(f, -24, 0, 16, 14, 14.4, (p) => (p.front && Math.abs(p.u) < 4 ? null : p.z < -20 + HEM.torn(p.u) ? null : moss(p.u, p.z)), { inner: 1.2 });
      myc(f, [[8, -17, 19], [5, -17, 12], [8, -16.6, 4], [6, -17.6, -6]]); myc(f, [[12, -13, 24], [15, -9, 16], [14, -10, 6]]); buckle(f, H, 4.4, 4.6);
    },
    back(f) { for (const [x, z, r, l] of [[-7, 32, 5, 7], [4, 36, 6, 9], [9, 27, 4, 5], [-3, 25, 3.6, 5]]) { f.tube([[x, 14, z], [x, 18, z + l * 0.6], [x * 1.1, 21, z + l]], [r * 0.34, r * 0.28], 0xd8d2c0); f.orb(x * 1.1, 21, z + l, r, r, r * 0.7, (dx, dy, dz, a, b, c) => (dz < -0.3 ? H.fire(0.7) : cell(a, c + b, 1.4, 81) > 0.82 ? H.fire(0.95) : tone(H.extra[1], 1 + dz * 0.4))); } f.orb(0, 15, 30, 10, 3, 5, (dx, dy, dz, x, y, z) => moss(x, z)); },
    shoulder(f) { armLames(f, H, { tex: moss }); pauldron(f, H, { r: [14.4, 14, 12], z: 5, foot: (a) => HEM.torn(a * 9) * 0.5 }); f.orb(5, 1, 14, 8, 9, 3.4, (dx, dy, dz, x, y, z) => moss(x, y + z)); for (const [x, y, r, l, e] of [[6, -5, 5.4, 9, 3], [9, 3, 4.4, 6, 4], [3, 7, 4, 7, 0], [12, -3, 2.6, 2, 4], [1, 1, 3.4, 12, 0]]) shroom(f, H, x, y, 14, r, l, e); },
    forearm(f) { vambrace(f, H); f.fill(7, -4, -12, 12, 4, -3, (x, y, z) => (Math.hypot((y - 0.4) / 2.6, (z + 7.4) / 3.6) < 1 ? H.fire(0.6) : null)); shroom(f, H, 6, 7, -4, 3.2, 5, 1); shroom(f, H, 8, 3, -1, 2.4, 5, 2); f.orb(4, 8, -8, 4, 2.4, 4, (dx, dy, dz, x, y, z) => moss(x, z)); },
    hand(f) { glove(f, H, { finger: plated(H), knuckle: (y) => (y > 0 ? f.orb(9.6, y, -2, 2, 1.9, 1.6, (dx, dy, dz) => (dz > 0.2 ? H.extra[1] : H.fire(0.7))) : f.orb(9.6, y, -2.6, 1.6, 1.7, 1.6, H.trimT(1.1))) }); },
    thigh(f) { cuisse(f, H); myc(f, [[5, -10, -8], [2, -11, -15], [6, -10, -24]]); },
    knee(f) { greave(f, H, { slot: false }); f.orb(1, -12.6, 0.4, 3, 2, 3, H.fire(0.75)); shroom(f, H, 7, -7, 4, 3, 4, 2); f.orb(-4, -8, -14, 4, 3, 5, (dx, dy, dz, x, y, z) => moss(x, z)); },
    foot(f) { sabaton(f, H); f.orb(-3, -12, -2, 5, 5, 2.6, (dx, dy, dz, x, y, z) => moss(x, y + z)); shroom(f, H, -5, -11, 0, 2.6, 4, -1); shroom(f, H, 8, 5, 1, 2.4, 4, 2); },
  }; })()),

  // The Beekeeper's Canvas.
  quillset: suit((() => { const H = h.quillmarrow, canvas = H.soften, straw = (u, z, k = 1) => tone(wrapT(u * 0.7 + z, 2.6) < 0.7 ? 0x9a7636 : cell(u, z, 3, 71) > 0.7 ? 0xe8c878 : 0xcca654, k), comb2 = H.plate, honey = (f, x, y, z, l, r) => drip(f, H, x, y, z, l, r, 0.62); return {
    head(f) {
      // Straw, and a veil that has never been enough.
      hat(f, { z: 17, r: 24, h: 12, w: 13, taper: 0.8, top: 0.4, droop: 2.6, wave: 0.8, tex: (u, z, k) => straw(u, z * 2, k), brim: (u, q, k) => (q > 22.4 ? 0x9a7636 : straw(q * 1.4, u * 0.16, k)), band: (u) => (wrapT(u, 7) < 1.2 ? H.trimT() : 0x5e4c36) });
      trunk(f, -7, 18, (z) => 14.4 + (18 - z) * 0.06, 16, 15, (p) => (p.z < -5.4 ? 0x5e4c36 : wrapT(p.u, 2.7) < 0.7 || wrapT(p.z, 2.7) < 0.7 ? 0x3a2e20 : null), { inner: 0.8, pow: 2.1 });
      f.lathe(-9, -5, 13, (z) => (wrapT(z, 1.6) < 0.5 ? 0x887256 : 0xb29c78), { flat: 1.04 });
      for (const [x, y, z, s] of [[8, -15, 19.6, 1.9], [-14, 6, 19, 1.7], [-6, -17.4, 8, 1.6], [13, 2, 27, 1.7]]) bee(f, x, y, z, s); honey(f, 15, -14, 16, 5, 1.2);
    },
    chest(f) {
      jerkin(f, H, { tex: canvas, buttons: 1, lace: false }); gorget(f, { ...H, plate: canvas }, { h: 40, r: 9, flare: 0.3 });
      // A panel of comb over the heart, still full.
      onBreast(f, (x, z) => (Math.max(Math.abs(x + 7) - 5.4, Math.abs(z - 26) - 6.4) < 0 ? comb2(x, z) : Math.max(Math.abs(x + 7) - 6.4, Math.abs(z - 26) - 7.4) < 0 ? 0x5e4c36 : null), 16, 36); honey(f, -8, -16.6, 19, 6, 1.4); honey(f, -4.6, -16.6, 19, 3, 1.1);
      fall(f, H, { tex: (u, z, k) => (Math.abs(z + 14) < 6 && Math.abs(Math.abs(u) - 13) < 5 ? (Math.abs(z + 14) > 5 || Math.abs(Math.abs(u) - 13) > 4 || (z > -11 && z < -10) ? 0x5e4c36 : 0xb29c78) : canvas(u, z, k)), z0: -31, open: 5, spread: 0.2, vent: 3, edge: (e) => (e < 1.4 ? 0x5e4c36 : null), trim: 0x5e4c36 });
      f.tube([[-13.6, -11, 34], [-4, -17.6, 24], [7, -17.4, 14], [15, -10.4, 7]], 2, 0x5a3a20, { flat: 0.6 });
      // Jars on the belt, and the smoker.
      for (const x of [-12, 12.6]) { f.lathe(-7, 1, 3.4, (z, a, q) => (z > -0.4 ? H.trimT() : H.fire(z > -2 ? 0.95 : 0.55 + (a > 2 ? 0.2 : 0))), { cx: x, cy: -17 }); }
      bee(f, 8, -18, 30, 1.8); buckle(f, H, 3.8, 3.8);
    },
    back(f) { f.lathe(8, 34, prof([8, 8], [14, 9.6], [24, 9], [30, 6.4], [34, 2]), (z, a) => (Math.hypot(wrapT(a + 1.57, TAU) - Math.PI, (z - 14) / 9) < 0.24 ? 0x241608 : wrapT(z, 3.4) < 0.7 ? 0x9a7636 : wrapT(a * 5 + Math.floor(z / 3.4), 1) < 0.2 ? 0xe8c878 : 0xcca654), { cy: 23 }); for (const [x, y, z] of [[4, 32, 20], [-5, 31, 26], [2, 26, 35]]) bee(f, x, y, z, 1.8); for (const k of [-1, 1]) f.tube([[k * 8, 13, 34], [k * 9, 17, 26], [k * 8, 16, 10]], 1.4, 0x5a3a20); },
    shoulder(f) { sleeve(f, H, { tex: canvas, z0: -12, edge: (e) => (e < 1.2 ? 0x5e4c36 : null) }); f.orb(1.6, 1, 6, 14.4, 14, 9, (dx, dy, dz, x, y, z) => (z < 2.4 || x < -9 ? null : z < 3.6 ? 0x5e4c36 : comb2(Math.atan2(dy, dx) * 13, z, 1)), 2.4); for (const [y, l] of [[-6, 6], [-1, 9], [6, 5]]) honey(f, 13.6 - Math.abs(y) * 0.2, y, 4, l, 1.3); bee(f, 6, -2, 16, 2.2); },
    forearm(f) { bracer(f, H, { tex: canvas, straps: [-12, -2] }); f.face(-9, -10, 9, -4, () => null); f.fill(6, -5, -10, 11, 7, -4, (x, y, z) => (Math.hypot(x, y - 1) > 9.2 || Math.hypot(x, y - 1) < 7 ? null : comb2(y, z))); },
    hand(f) { glove(f, H, { finger: gloved(H, 0x887256), back: canvas, r: 2.5 }); f.lathe(-3, 0.6, 9.6, (z) => (z < -2 || z > -0.4 ? 0x5e4c36 : 0xb29c78), { cy: 1 }); bee(f, 9.8, 3, -5, 1.5); },
    thigh(f) { legStraps(f, H); f.block(10, 0, -16, 3, 5, 6, (x, y, z, e) => (z > -13 && z < -12 ? 0x5e4c36 : e < 0.7 ? 0x887256 : 0xb29c78), 1); },
    knee(f) { kneeGuard(f, H, { tex: comb2, shin: canvas }); honey(f, 3, -11, -3, 6, 1.3); honey(f, -2, -11, -3, 3.4, 1); },
    foot(f) { boot(f, H, { tex: (u, z, k) => tone(0x5a3a20, k * (0.94 + cell(u, z, 4, 73) * 0.16)), top: 9, turn: canvas, sole: 0x2a1c10, cap: (u, y, k) => tone(0x74502c, k) }); },
  }; })()),

  // The Matriarch's Stripes.
  vesskirset: suit((() => { const H = h.vesskir, chit = H.plate, gold2 = met(0xe0b030), stripe = (u, z, k = 1) => (wrapT(z, 6.4) < 2.6 ? met(tone(wrapT(z, 6.4) < 0.6 ? 0x8a6414 : 0xe0b030, k)) : chit(u, z, k)), sting = (f, pts, r) => f.tube(pts, [r, 0.35], (t) => (t > 0.62 ? H.fire(0.6 + t * 0.4) : t < 0.2 ? gold2 : at(H.hard, 0.5))), vane = (f, k, root, l, w, a, y, z0) => { f.tube([[root[0], y, root[1]], [root[0] + k * Math.sin(a) * l * 0.6, y + 1.6, root[1] + Math.cos(a) * l * 0.6], [root[0] + k * Math.sin(a) * l, y + 1, root[1] + Math.cos(a) * l]], (t) => w * Math.sin(0.25 + t * 2.7) + 0.3, (t, q, x, yy, z, s) => (q > 0.86 ? 0x5a4a84 : Math.abs(s) < 0.1 || wrapT(t * 6 + Math.abs(s) * 1.4, 1) < 0.14 ? 0x7a68a8 : z0 ? 0xc8c0e4 : 0xdcd6f0), { flat: 0.14 }); }; return {
    head(f) {
      hood(f, H, { tex: (u, z, k) => (z > 16 && Math.abs(u) < 3 ? gold2 : stripe(u, z + Math.abs(u) * 0.3, k)), w: 9.2, up: 6, down: 8, zc: 11, z0: -3, top: 29, crown: 2, rim: gold2, wide: 13.6 });
      both((k) => { f.orb(k * 9.6, -10, 20, 5, 5.4, 6.6, (dx, dy, dz, x, y, z) => (Math.hypot(dx, dz) > 0.86 ? gold2 : (wrapT(x + z, 2) < 0.5 || wrapT(x - z, 2) < 0.5) ? 0x24360a : H.fire(dz > 0 ? 0.85 : 0.55))); f.tube([[k * 3.4, -13, 27], [k * 7, -20, 35], [k * 16, -24, 38], [k * 22, -22, 33]], [1.6, 0.8], (t) => (wrapT(t * 9, 1) < 0.24 ? gold2 : 0x281a3c)); f.tube([[k * 8, -12, 3], [k * 9, -20, 2], [k * 2, -23, -1]], [2.8, 0.5], (t) => (t > 0.7 ? H.fire(0.75) : t < 0.16 ? gold2 : 0x281a3c)); });
      f.orb(0, -15.4, 23, 2.4, 1.8, 3, (dx, dy, dz) => H.fire(dx < 0 && dz > 0 ? 1 : 0.7)); for (const [y, z, l] of [[-7, 29, 7], [0, 30, 9], [7, 28, 7]]) sting(f, [[0, y, z], [0, y + 2, z + l * 0.6], [0, y + 5, z + l]], 1.9);
    },
    chest(f) {
      jerkin(f, H, { tex: (u, z, k) => (z > 24 ? chit(u, z, k) : stripe(u, z + Math.abs(u) * 0.12, k)), lace: false }); badge(f, H, 29, 5.4, gold2, H.fire(0.95));
      ruff(f, { n: 24, l: 6, z: 36, cols: [0xe0b030, 0x46306a, 0xffd860], w: 2 });
      strips(f, H, { tex: chit, alt: stripe, foot: -11, w: 6, edge: gold2 }); f.orb(0, -15, -4, 5.4, 4, 8, (dx, dy, dz, x, y, z) => stripe(x, z)); sting(f, [[0, -16, -11], [0, -17.4, -17], [0, -15, -23]], 2.4); buckle(f, H, 3.8, 4);
    },
    back(f) { both((k) => { vane(f, k, [k * 4, 30], 40, 7, 2.5, 19, true); vane(f, k, [k * 5, 26], 30, 5.4, 2.05, 17, false); }); f.orb(0, 15.4, 28, 6, 3.4, 7, (dx, dy, dz, x, y, z) => (Math.abs(dx) < 0.16 ? gold2 : chit(x, z, 1.1))); },
    shoulder(f) { f.orb(1.6, 1, 4, 14, 14, 11.6, (dx, dy, dz, x, y, z) => (z < -5.4 || x < -9 ? null : z < -4.2 ? gold2 : stripe(Math.atan2(dy, dx) * 13, z + 1, 1)), 2.1); for (const [y, l] of [[-7, 9], [1, 14], [9, 9]]) sting(f, [[8, y, 12], [13, y * 1.2, 15 + l * 0.4], [14, y * 1.3, 13 + l]], 2.6); f.orb(12.8, 1, 5, 3.4, 4.4, 3.4, (dx, dy, dz) => (Math.hypot(dy, dz) > 0.78 ? gold2 : H.fire(0.7))); },
    forearm(f) { bracer(f, H, { tex: stripe, straps: [] }); sting(f, [[8, 1, -10], [12, 0, -17], [11, -1, -26]], 2.2); f.orb(9, 1, -7, 3, 3, 4, (dx, dy, dz) => (Math.abs(dz) > 0.7 ? gold2 : H.fire(0.65))); },
    hand(f) { glove(f, H, { finger: gloved(H, 0xe0b030, H.hard), back: chit, knuckle: (y) => sting(f, [[9.4, y, -3], [12.6, y, -5], [12.4, y, -10.4]], 1.3) }); },
    thigh(f) { legStraps(f, H); f.orb(8, 0, -14, 4.4, 7, 9, (dx, dy, dz, x, y, z) => stripe(y, z), 2.2); },
    knee(f) { kneeGuard(f, H, { tex: chit, shin: stripe }); sting(f, [[1, -10.4, 2], [1, -15.6, 4], [1, -16, 11]], 2.3); },
    foot(f) { boot(f, H, { tex: chit, toe: 'point', top: 6, turn: stripe, straps: false }); sting(f, [[1, 8, -3], [1, 13, -1], [1, 14, 6]], 2); f.lathe(-0.4, 1, 10.6, gold2, { cx: 1 }); },
  }; })()),

  // Gloamdown: it will follow a lamp if you let it.
  lumivaneset: suit((() => { const H = h.lumivane, fur = H.soften, WING = (u, z, k = 1) => { const a = wrapT(u, 13) - 6.5, b = z + 13, r = Math.hypot(a, b * 0.9); return r < 1.6 ? H.fire(0.95) : r < 3.2 ? H.extra[0] : r < 4 ? H.fire(0.5) : Math.abs(a) > 6 ? 0x8484b0 : wrapT(z + Math.abs(a) * 0.5, 5) < 0.8 ? 0x5e5e8c : tone(blend(0xccccE4, 0x5e529a, Math.min(1, Math.round(Math.max(0, -z / 32) * 7) / 7)), k); }, DOWN = [0xb8b6d4, 0xd8d8ec, 0xf4f6ff, 0x9490b6]; return {
    head(f) {
      hood(f, H, { tex: fur, w: 10, up: 7.4, down: 15, top: 30, rim: 0xf4f6ff, crown: 2 });
      // Feelers like ferns, and big dark eyes above her own.
      both((k) => { const w = (t) => [k * (5 + 18 * Math.sin(t * 1.7)), -11 - 5 * t, 26 + 20 * t - 5 * t * t * t]; f.tube([w(0), w(0.35), w(0.7), w(1)], [1.4, 0.5], 0xe4e4f4); for (let i = 1; i < 11; i++) { const [x, y, z] = w(i / 11), l = 6.6 * Math.sin(0.4 + (i / 11) * 2.5); for (const s of [-1, 1]) f.tube([[x, y, z], [x + k * s * l * 0.5 + k * 1.6, y, z + (s < 0 ? l * 0.7 : -l * 0.4) + 1.6]], [0.9, 0.35], 0xb8b6d4, { curve: false }); } f.orb(k * 9.4, -11, 21, 4.4, 4.6, 5, (dx, dy, dz) => (Math.hypot(dx * k - 0.1, dz - 0.3) < 0.26 ? H.fire(1) : Math.hypot(dx, dz) > 0.84 ? 0x6a9cf4 : 0x1a1636)); });
      ruff(f, { n: 20, l: 9, r: 11, z: -5, cols: DOWN, up: 0.5, gap: 0.5 }); f.orb(0, -15.6, 25, 2.2, 1.6, 3, (dx, dy, dz) => H.fire(dx < 0 && dz > 0 ? 1 : 0.7));
    },
    chest(f) {
      gown(f, H, { tex: fur }); ruff(f, { n: 28, l: 11, z: 36, cols: DOWN, up: 0.25 }); 
      fall(f, H, { tex: WING, z0: -38, open: 5, spread: 0.32, hem: HEM.scallop, edge: (e) => (e < 1.4 ? H.fire(0.55) : e < 2.6 ? H.extra[1] : null), trim: H.trimT() });
      stole(f, { z1: 1, z0: -33, w: 5, paint: (u, z, d) => (d < 1.4 || Math.abs(u) > 4.2 ? H.trimT() : H.sign(u, wrapT(z, 11) - 5.4, 3.8, 0xb4d8ff, H.fire(0.9)) ?? 0x3a3264) });
      // Moon phases across the breast.
      for (let i = -2; i <= 2; i++) { const x = i * 5, z = 27 - Math.abs(i) * -1.4 - 3, y = f.top(x, z) || 15; f.orb(x, -y - 0.6, z, 2.4, 1.2, 2.4, (dx, dy, dz) => (Math.hypot(dx - i * 0.62, dz) < 0.92 && i !== 0 ? 0x241f42 : H.fire(0.9))); } gemFront(f, H, 0, 4, 3, -15.6);
    },
    shoulder(f) { sleeve(f, H, { tex: WING, z0: -11, puff: 1, hem: HEM.scallop, edge: (e) => (e < 1.2 ? H.fire(0.5) : null) }); for (let i = 0; i < 10; i++) { const a = -1.7 + i * 0.38, c = Math.cos(a), s = Math.sin(a); f.tube([[c * 9, 1 + s * 9, 11], [c * 14, 1 + s * 14, 13], [c * 17, 1 + s * 17, 7]], [2.8, 0.4], DOWN[i & 3]); } f.orb(13, 1, 6, 2.6, 2.6, 2.6, H.fire(0.9)); },
    forearm(f) { cuff(f, H, { foot: -21, wide: 15.6, hem: HEM.scallop, tex: (u, z, k) => WING(u, z - 4, k), edge: (e) => (e < 1.2 ? H.fire(0.55) : null) }); for (let i = 0; i < 10; i++) { const a = i * 0.63; f.tube([[Math.cos(a) * 8, 1 + Math.sin(a) * 8, 0], [Math.cos(a) * 11.6, 1 + Math.sin(a) * 11.6, 0], [Math.cos(a) * 12.4, 1 + Math.sin(a) * 12.4, -4]], [2.2, 0.4], DOWN[i & 3]); } },
    hand(f) { glove(f, H, { back: null, finger: wrapped(H, H.hard, 1), r: 2.15 }); },
    knee(f) { tiers(f, H, { paint: (i) => (i === 1 ? (u, z, k) => tone(0x5e529a, k) : fur), edge: (e) => (e < 1 ? H.fire(0.5) : null) }); },
    foot(f) { boot(f, H, { toe: 'point', top: 0, straps: false, tex: (u, z, k) => tone(0x5e5e8c, k) }); round(10, (c, s, i) => f.tube([[1 + c * 8, s * 8, 1], [1 + c * 11, s * 11, 2], [1 + c * 12, s * 12, -2]], [2.2, 0.4], DOWN[i & 3])); mothwing(sideFront(f), 1, [2, -3], 3.2, 0.6, 12, true); },
  }; })()),

  // Birthsilk: do not ask what for.
  ommset: suit((() => { const H = h.omm, silk = H.soften, grub = H.plate, tooth = (f, pts, r) => f.tube(pts, [r, 0.35], (t) => tone(blend(0xdccfa8, 0xffffff, t * 1.3), 1)), node = (f, x, y, z, r) => f.orb(x, y, z, r, r, r, (dx, dy, dz) => (Math.hypot(dx, dz) > 0.86 ? 0xb65c5c : H.fire(dx < 0 && dz > 0 ? 1 : 0.62))); return {
    head(f) {
      // It is a mouth. You look out of it.
      hood(f, H, { tex: (u, z, k) => grub(u, z, k), w: 10, up: 8.6, down: 12, zc: 9.4, z0: -7, top: 31, crown: 2.1, rim: 0xd68880, wide: 14.8, deep: 17, back: 16.4 });
      for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU, c = Math.cos(a), s = Math.sin(a), zc = 9.4 + s * (s > 0 ? 8.8 : 12.2); f.tube([[c * 10.4, -15.4 + Math.abs(c) * 3.4, zc], [c * 8.8, -18.4 + Math.abs(c) * 3, 9.4 + (zc - 9.4) * 0.86], [c * 6.8, -18.4 + Math.abs(c) * 2.6, 9.4 + (zc - 9.4) * 0.66]], [1.8, 0.4], (t) => tone(blend(0xdccfa8, 0xffffff, t * 1.4), 1)); }
      for (const [y, z] of [[-6, 30], [4, 30.4], [13, 24], [17, 14]]) f.orb(0, y, z, 7, 4.4, 4.4, (dx, dy, dz, x, yy, zz) => (Math.abs(dy) > 0.72 && dz < 0.6 ? 0xd68880 : grub(x, zz + yy, 1.05))); both((k) => { for (const z of [2, 10, 18]) node(f, k * 14.4, 2, z, 2.2); }); f.tube([[0, 17, 6], [0, 23, 4], [2, 24, -6], [0, 21, -11]], [3, 1], (t) => (wrapT(t * 6, 1) < 0.2 ? 0xd68880 : 0xe8deba));
    },
    chest(f) {
      gown(f, H, { tex: silk, girdle: (u, z) => (wrapT(u, 4) < 1 ? 0x8a3a40 : z < 1.8 || z > 6.2 ? 0xe0948a : 0xb65c5c) });
      // Teeth for a clasp; the yolk of it behind.
      f.orb(0, -14.8, 25, 7, 3.4, 7, (dx, dy, dz) => { const q = Math.hypot(dx, dz); return q > 0.8 ? 0xd68880 : q > 0.7 ? 0x8a3a40 : H.fire(1 - q * 0.6); }); round(9, (c, s) => tooth(f, [[c * 5.6, -18, 25 + s * 5.6], [c * 2.6, -18.8, 25 + s * 2.6]], 1.2));
      mantle(f, H, { tex: grub, r: 20.4, z0: 25, hem: HEM.wave, edge: (e) => (e < 1.4 ? 0xd68880 : null), open: 7 });
      fall(f, H, { tex: silk, z0: -36, open: 5, spread: 0.26, hem: HEM.torn, edge: (e) => (e < 1.4 ? 0xd68880 : null), trim: 0xb65c5c });
      trunk(f, -20, 0, (z) => 18 - z * 0.24, (z) => 16.2 - z * 0.22, (z) => 16.2 - z * 0.24, (p) => { const e = p.z + 17 - HEM.scallop(p.u * 0.7) * 1.4; return e < 0 || (p.front && Math.abs(p.u) < 7) ? null : e < 1.2 ? 0xd68880 : grub(p.u, p.z); }, { inner: 1.4, pow: 2.3 });
      for (const [a, b, c] of [[[7, -15, 5], [4, -20, -8], [8, -22, -20]], [[-8, -15, 5], [-5, -20, -12], [-9, -23, -26]]]) f.tube([a, b, c], [1.9, 0.8], (t) => (wrapT(t * 7, 1) < 0.2 ? 0xb65c5c : 0xecb4a6)); node(f, 0, -15.4, 4, 2.8);
    },
    back(f) { for (const [z, r] of [[31, 9], [23, 9.6], [15, 9], [8, 7.4]]) f.orb(0, 15, z, r, 5, 4.8, (dx, dy, dz, x, y, zz) => (Math.abs(dz) > 0.76 ? 0xd68880 : grub(x, zz, 1.03))); both((k) => { for (const z of [31, 23, 15]) node(f, k * 7, 18, z, 1.8); }); },
    shoulder(f) { sleeve(f, H, { tex: silk, z0: -10, hem: HEM.torn, edge: (e) => (e < 1.2 ? 0xd68880 : null) }); for (const [z, r] of [[1, 14.6], [7, 13.6], [12, 10.4]]) f.orb(1.6, 1, z, r, r, 4.4, (dx, dy, dz, x, y, zz) => (x < -9 ? null : Math.abs(dz) > 0.74 ? 0xd68880 : grub(Math.atan2(dy, dx) * 13, zz, 1.03))); for (const y of [-6, 1, 8]) node(f, 14.6 - Math.abs(y - 1) * 0.2, y, 7, 2); for (const [y, l] of [[-4, 7], [3, 9]]) tooth(f, [[4, y, 15], [7, y * 1.2, 18], [8, y * 1.4, 15 + l]], 1.9); },
    forearm(f) { cuff(f, H, { foot: -20, wide: 14.6, hem: HEM.torn, edge: (e) => (e < 1.2 ? 0xd68880 : null) }); for (const z of [-2, -7]) f.orb(0, 1, z, 10.8, 10.8, 3, (dx, dy, dz, x, y, zz) => (Math.abs(dz) > 0.7 ? 0xd68880 : grub(Math.atan2(dy, dx) * 10, zz))); node(f, 10.4, 1, -4.4, 1.8); },
    hand(f) { glove(f, H, { back: null, r: 2.2, finger: (t, i) => (t > 0.8 ? 0xffffff : t > 0.72 ? 0xb65c5c : wrapT(t * 9 + i * 0.4, 1) < 0.22 ? 0xd68880 : 0xe8deba) }); },
    knee(f) { tiers(f, H, { paint: (i) => (i === 1 ? grub : silk), hem: HEM.torn, edge: (e) => (e < 1 ? 0xd68880 : null) }); },
    foot(f) { boot(f, H, { tex: silk, top: 5, turn: grub, straps: false, sole: 0x8a3a40 }); for (const x of [-4.4, 1, 6.4]) tooth(f, [[x, -15.6, -4], [x, -20, -4.6], [x, -20.6, -8]], 1.8); },
  }; })()),

  // Hundredfold Mail: it goes on by itself.
  skolathset: suit((() => { const H = { ...h.skolath, plate: calm(h.skolath, { pitch: 7, seam: 0x8a7aac }), soften: calm({ ...h.skolath, hard: h.skolath.soft }, { pitch: 7 }) }, leg = (f, pts, r = 1.5) => f.tube(pts, [r, 0.4], (t) => (t > 0.76 ? 0xfff0a8 : wrapT(t * 4, 1) < 0.14 ? 0x3a1a10 : 0xd0a42e)), venom = (f, pts, r) => f.tube(pts, [r, 0.35], (t) => (t > 0.66 ? H.fire(0.6 + t * 0.4) : t < 0.16 ? H.trimT() : 0x44160c)), seg = (f, x, y, z, rx, ry, rz, k = 1) => f.orb(x, y, z, rx, ry, rz, (dx, dy, dz, X, Y, Z) => (dz > 0.6 ? at(H.hard, 0.95) : dz < -0.6 ? 0x5a4a7a : H.plate(X + Y * 0.6, Z, k))); return {
    head(f) {
      helm(f, H, { top: 27, ribs: 0, band: false, face: (ax, z, p) => slit(H, ax, z, 5.6, 10.8, 3.8, 1.8, 0.5, true, p.d) ?? slit(H, ax, z, 9.4, 15.4, 1.5, 1.3) ?? slit(H, ax, z, 6, 17, 1.2, 1.1) });
      for (const [y, z, r] of [[-9, 23, 9], [0, 27, 10], [9, 24, 9], [14, 16, 8], [16, 7, 7]]) seg(f, 0, y, z, r, 5.4, 4, 1.05);
      both((k) => { venom(f, [[k * 9.6, -12, 3], [k * 14, -20, 2], [k * 5, -25, -1]], 3.4); f.tube([[k * 5, -12, 24], [k * 10, -20, 34], [k * 22, -22, 42], [k * 30, -14, 40]], [1.6, 0.6], (t) => (wrapT(t * 14, 1) < 0.28 ? 0x3a1a10 : 0xe07a40)); for (const [y, z, l] of [[-4, 22, 10], [5, 21, 11], [12, 14, 10], [15, 5, 9]]) leg(f, [[k * 9, y, z], [k * (10 + l * 0.6), y + 1, z + 4], [k * (9 + l), y + 2, z - 3]], 1.7); });
    },
    chest(f) {
      cuirass(f, H, { side: H.soften, seam: true }); gorget(f, H, { h: 40 });
      // One of them, still going round.
      const path = []; for (let i = 0; i <= 22; i++) { const t = i / 22, a = -0.9 + t * 4.4, z = 12 + t * 22; path.push([Math.sin(a) * 17.6, -Math.cos(a) * 16, z]); }
      for (let i = 0; i < path.length - 1; i++) { const [x, y, z] = path[i]; if (y > 6) continue; seg(f, x, y - 1, z, 2.8, 2.6, 2.4, 1.1); const n = Math.hypot(x, y); leg(f, [[x, y - 1, z], [x + (x / n) * 3, y - 3 + (y / n) * 2, z + 4], [x + (x / n) * 2, y - 3, z + 6]], 0.9); leg(f, [[x, y - 1, z], [x + (x / n) * 3, y - 3 + (y / n) * 2, z - 4], [x + (x / n) * 2, y - 3, z - 6]], 0.9); }
      tassets(f, H, { w: 6.4, foot: (q) => q * 0.6, tex: H.soften }); both((k) => { for (const x of [5, 10, 14]) leg(f, [[k * x, -15.6 + x * 0.2, 1], [k * (x + 2), -20 + x * 0.3, -6], [k * (x + 1), -19 + x * 0.3, -18]], 1.7); }); buckle(f, H, 4.4, 4.2);
    },
    back(f) { for (let i = 0; i < 6; i++) { seg(f, 0, 15, 35 - i * 6, 6.4 - i * 0.3, 3.6, 3.8, 1.08); both((k) => leg(f, [[k * 5, 16, 35 - i * 6], [k * 13, 20, 39 - i * 6], [k * 17, 17, 31 - i * 6]], 1.7)); } },
    shoulder(f) { armLames(f, H, { tex: H.soften, pitch: 4 }); for (const [z, r] of [[2, 14.4], [7, 13.6], [12, 11]]) f.orb(1.6, 1, z, r, r, 4.4, (dx, dy, dz, x, y, zz) => (x < -9 ? null : dz < -0.62 ? 0x5a4a7a : dz > 0.66 ? at(H.hard, 0.95) : H.plate(Math.atan2(dy, dx) * 13, zz, 1.05))); for (let i = 0; i < 5; i++) { const a = -1.2 + i * 0.6; leg(f, [[1.6 + Math.cos(a) * 11, 1 + Math.sin(a) * 11, 10], [1.6 + Math.cos(a) * 18, 1 + Math.sin(a) * 18, 17], [1.6 + Math.cos(a) * 21, 1 + Math.sin(a) * 21, 8]], 1.9); } venom(f, [[5, 1, 15], [9, 1, 24], [4, 1, 31]], 2.8); },
    forearm(f) { vambrace(f, H, { slot: true }); for (let i = 0; i < 5; i++) both((k) => leg(f, [[7, 1 + k * 4, -12 + i * 2.8], [12, 1 + k * 7, -11 + i * 2.8], [13, 1 + k * 8, -15 + i * 2.8]], 1.1)); },
    hand(f) { glove(f, H, { finger: (t, i, e) => (t > 0.84 ? 0xfff0a8 : wrapT(t * 7, 1) < 0.2 ? 0x5a4a7a : at(e < 0.3 ? H.hard : H.hard, 0.4 + (i & 1) * 0.2)), knuckle: (y) => venom(f, [[9.4, y, -3], [13, y, -5], [12, y, -11.4]], 1.4) }); },
    thigh(f) { cuisse(f, H); },
    knee(f) { greave(f, H, { slot: false }); for (let i = 0; i < 4; i++) both((k) => leg(f, [[1 + k * 7, -5, -6 - i * 4], [1 + k * 12, -7, -4 - i * 4], [1 + k * 13, -7, -9 - i * 4]], 1.2)); venom(f, [[1, -12, 2], [1, -16, 3], [1, -16.6, 9]], 2.2); },
    foot(f) { sabaton(f, H, { tex: (u, z, k) => H.plate(u, z, k) }); both((k) => { for (const y of [-12, -6, 0, 6]) leg(f, [[1 + k * 8, y, -3], [1 + k * 12, y - 1, -1], [1 + k * 13, y - 2, -7.4]], 1.2); }); both((k) => venom(f, [[1 + k * 3.6, -15, -5], [1 + k * 5, -21, -5], [1 + k * 1.6, -24.6, -6.6]], 2)); },
  }; })()),

  // The Abbess's Silence.
  olethaset: suit((() => { const H = h.oletha, silk = H.soften, vio = (u, z, k = 1) => tone(wrapT(u, 5) < 0.5 ? 0x2a1258 : 0x5a2ab0, k), stitch = (u, z) => H.sign(u, wrapT(z, 12) - 6, 4, 0xe6e2f2, H.fire(0.95)), needle = (f, a, b, r = 0.9) => f.tube([a, b], [r, 0.35], (t) => (t > 0.12 && t < 0.2 ? 0x241640 : met(0xf0f0ff)), { curve: false }), ant = (f, pts, r) => f.tube(pts, [r, 0.45], (t) => (wrapT(t * 10, 1) < 0.14 ? 0xa8a4be : tone(blend(0xcac6dc, 0xffffff, t), 1))); return {
    head(f) {
      hood(f, H, { tex: silk, w: 9.8, up: 7.6, down: 19, z0: -12, top: 29, rim: 0x4a209a, crown: 2, flare: 0.03 });
      // The wimple, close round the face, and a band over the eyes: she sews by touch.
      trunk(f, -5, 6, 10.6, (z) => 14.6, 4, (p) => (!p.front || p.y > -4 ? null : p.z > 5.4 - Math.abs(p.u) * 0.05 ? null : wrapT(p.u, 2.4) < 0.5 ? 0xa8a4be : 0xf4f2fa), { core: 0xa8a4be });
      f.tube([[-10.6, -9, 11], [0, -15.4, 11.4], [10.6, -9, 11]], 2.4, (t, q, x, y, z) => (Math.abs(z - 11.2) < 0.5 && wrapT(x, 3) < 1.4 ? H.fire(0.95) : 0x4a209a), { flat: 0.8 });
      both((k) => { ant(f, [[k * 9, 1, 25], [k * 17, 4, 34], [k * 20, 2, 46], [k * 15, -3, 57]], 2.8); ant(f, [[k * 16.6, 3.6, 34], [k * 25, 1, 38], [k * 28, -3, 46]], 1.9); ant(f, [[k * 20, 2, 45], [k * 26, 2, 50]], 1.4); for (const [x, z] of [[18, 40], [24, 38]]) f.tube([[k * x, 2, z], [k * (x + 0.6), 1.6, z - 13]], 0.4, H.fire(0.62), { curve: false }); f.tube([[k * 12.4, -8, 4], [k * 13.6, -9, -9]], [2.2, 2.6], onTube(vio), { flat: 0.4 }); });
      // A thread strung between the horns.
      for (let i = 0; i < 4; i++) f.tube([[-18 + i * 1.4, 2, 38 + i * 4.6], [0, 5 - i, 33 + i * 5], [18 - i * 1.4, 2, 38 + i * 4.6]], 0.42, 0xf4f2fa);
      trunk(f, -22, 23, (z) => 14.6 + (23 - z) * 0.1, 14, (z) => 15.8 + (23 - z) * 0.16, (p) => (p.y < 0 ? null : p.z < -20.6 ? 0x4a209a : silk(p.u, p.z)), { inner: 1.4, pow: 2.2 }); gemFront(f, H, 0, 21.6, 2.4, -15.8);
    },
    chest(f) {
      gown(f, H, { tex: silk, girdle: (u, z) => (wrapT(z + u * 0.3, 2.4) < 0.6 ? 0x2a1258 : 0x7a3cd8) }); mantle(f, H, { tex: silk, r: 19.4, z0: 27, hem: HEM.scallop, edge: (e) => (e < 1.2 ? 0x4a209a : null), open: 5, inner: 1.6 });
      fall(f, H, { tex: silk, z0: -39, open: 5, spread: 0.28, hem: HEM.straight, edge: (e, u) => (e < 1 ? 0x2a1258 : wrapT(u, 3) < 1.5 ? 0x7a3cd8 : 0x4a209a), trim: 0x4a209a });
      // The stole: violet, sewn with a spindle at every hand's breadth.
      for (const k of [-1, 1]) stole(f, { z1: 36, z0: -35, w: 3.6, cx: k * 6.6, y: -0.6, point: 0, paint: (u, z, d) => (d < 1.2 || Math.abs(u) > 3 ? 0xe6e2f2 : d < 3.4 ? (wrapT(u, 1.6) < 0.7 ? 0xe6e2f2 : 0x4a209a) : stitch(u * 1.2, z) ?? 0x4a209a) });
      needle(f, [-15, -13, 5], [-11, -20, -24], 1.1); needle(f, [15, -13, 5], [13, -20, -20], 1); f.tube([[-15, -13, 5], [-8, -17, 0], [0, -17.4, 3], [8, -17, 0], [15, -13, 5]], 0.6, H.fire(0.7)); f.lathe(-5, 2, prof([-5, 2.6], [-4, 1.6], [1, 1.6], [2, 2.6]), (z) => (z < -4 || z > 1 ? 0xa8a4be : 0xc48aff), { cx: 0, cy: -17.6 }); badge(f, H, 26, 4.6, 0x7a3cd8, H.fire(0.95));
    },
    shoulder(f) { sleeve(f, H, { tex: silk, z0: -12, puff: 0.6, edge: (e) => (e < 1.4 ? 0x4a209a : null) }); f.lathe(1, 5, 14.8, (z, a) => (wrapT(a * 3.8, 1) < 0.4 ? 0xe6e2f2 : 0x4a209a), { cx: 1, cy: 1 }); for (const [y, l] of [[-6, 11], [0, 15], [6, 11]]) needle(f, [9, y, 9], [15, y * 1.5, 12 + l], 1.2); f.tube([[14, -8.4, 20], [14.4, 0, 22], [14, 8.4, 20]], 0.5, H.fire(0.7)); },
    forearm(f) { cuff(f, H, { tex: silk, foot: -22, wide: 16, edge: (e, u) => (e < 1 ? 0x2a1258 : wrapT(u, 3) < 1.5 ? 0x7a3cd8 : 0x4a209a) }); f.lathe(-4, -0.6, 9.8, (z, a) => (wrapT(z * 0.5 + a * 0.32, 1) < 0.3 ? H.fire(0.7) : 0x4a209a), { cy: 1.2 }); },
    hand(f) { glove(f, H, { back: null, r: 2.1, finger: (t, i) => (t > 0.86 ? met(0xf0f0ff) : Math.abs(t - 0.3) < 0.03 ? H.fire(0.8) : wrapT(t * 10 + i * 0.4, 1) < 0.2 ? 0xa8a4be : 0xf4f2fa) }); },
    knee(f) { tiers(f, H, { paint: (i) => (i === 1 ? vio : silk), hem: HEM.straight, edge: (e) => (e < 1.2 ? 0x4a209a : null) }); },
    foot(f) { boot(f, H, { toe: 'point', top: 0, straps: false, tex: (u, z, k) => tone(0xcac6dc, k), sole: 0x4a209a }); f.tube([[-6, -9, -0.6], [1, -12, 0], [8, -9, -0.6]], 0.8, H.fire(0.62)); needle(f, [1, -15, -4], [1, -25, -1.4], 1.3); },
  }; })(), { head: () => piece(GRAIN.head, 32, [-24, 27], [-23, 60]) }),

  // The Unfinished Pattern: robes for whoever takes up the thread.
  ysmeraset: suit((() => { const H = h.ysmera, silk = H.soften, sil = met(0xc8d4ff), thread = (u, z) => { const a = Math.abs(wrapT(u, 8) - 4), b = wrapT(z + a * 1.4, 7); return a < 0.4 ? 0x8a94d0 : b < 0.55 ? 0xc8d4ff : null; }, limb2 = (f, pts, r) => f.tube(pts, [r, 0.5], (t, q, x, y, z, s) => (wrapT(t * 5, 1) < 0.1 ? sil : t > 0.92 ? H.fire(0.9) : tone(s > 0 ? 0x44385a : 0x241e30, 1))), rib = (f, pts, r) => f.tube(pts, [r, 0.8], (t) => (wrapT(t * 8, 1) < 0.12 ? sil : 0xe8e0d0)); return {
    head(f) {
      hood(f, H, { tex: silk, w: 10, up: 8, down: 16, z0: -9, top: 30, rim: sil, crown: 1.8, flare: 0.03 });
      // Her mask, pushed up on the brow; the other six eyes.
      f.orb(0, -14, 24, 7.6, 3.4, 7.4, (dx, dy, dz) => { const ax = Math.abs(dx), e = Math.hypot((ax - 0.42) / 0.26, (dz + 0.12 - ax * 0.3) / 0.15); return e < 1 ? H.fire(0.95) : e < 1.4 ? 0x32283c : Math.hypot((ax - 0.3) / 0.12, (dz - 0.36) / 0.12) < 1 || Math.hypot((ax - 0.64) / 0.12, (dz - 0.28) / 0.12) < 1 ? H.fire(0.75) : ax < 0.05 && dz < -0.3 ? 0x9a8cb8 : tone(0xf4f4ff, 1 + dz * 0.06); }, 2.3);
      // The loom stands up behind it, strung.
      both((k) => { rib(f, [[k * 11, 8, 12], [k * 21, 11, 26], [k * 22, 11, 44], [k * 12, 9, 58]], 2.2); limb2(f, [[k * 11, 0, 20], [k * 22, -6, 31], [k * 28, -12, 24], [k * 27, -15, 12]], 2.2); limb2(f, [[k * 11, -4, 17], [k * 19, -13, 23], [k * 22, -20, 14], [k * 20, -21, 4]], 1.9); });
      rib(f, [[-20, 11, 24], [0, 13.4, 27], [20, 11, 24]], 1.8); rib(f, [[-12, 9, 57], [0, 9, 60], [12, 9, 57]], 1.7); for (let i = -4; i <= 4; i++) f.tube([[i * 4.4, 12.6, 26], [i * 2.6, 9.4, 58.6]], 0.42, i & 1 ? H.fire(0.62) : 0xc8d4ff, { curve: false }); for (const z of [34, 38, 42]) f.tube([[-20, 11.4, z], [0, 12, z + 1], [20, 11.4, z]], 0.42, 0xc8d4ff);
    },
    chest(f) {
      gown(f, H, { tex: silk, lace: true }); mantle(f, H, { tex: (u, z, k) => thread(u, z) ?? silk(u, z, k), r: 20.6, z0: 24, hem: HEM.points, edge: (e) => (e < 1 ? sil : null), open: 5 });
      fall(f, H, { tex: silk, z0: -40, open: 5, spread: 0.32, hem: HEM.points, edge: (e) => (e < 1.2 ? sil : e < 2.2 ? H.fire(0.5) : null), trim: sil });
      trunk(f, -30, 0, (z) => 18 - z * 0.3, (z) => 16 - z * 0.28, (z) => 16 - z * 0.3, (p) => { const e = p.z + 27 - HEM.points(p.u); return e < 0 || (p.front && Math.abs(p.u) < 7) ? null : e < 1 ? sil : thread(p.u, p.z); }, { inner: 0.9, pow: 2.3 });
      f.slab(-11, 16, 11, 38, disc(0, 27, 10.4), 0.8, (d, y, x, z) => { const q = Math.hypot(x, z - 27), a = Math.atan2(z - 27, x) * (8 / TAU), e = Math.abs(wrapT(a, 1) - 0.5); return q < 2 ? H.fire(1) : d < 1.2 ? sil : (0.5 - e) * (q * TAU) / 8 < 0.5 || Math.abs(wrapT(q / 3 - e * 0.5, 1) - 0.5) < 0.17 ? 0xc8d4ff : null; }, { cy: -16.6 });
      both((k) => { rib(f, [[k * 9, -14, 9], [k * 16, -11, 15], [k * 18.6, -4, 22]], 1.5); f.tube([[k * 5, -15.6, 1], [k * 7, -21, -10], [k * 4, -23, -26]], 0.6, H.fire(0.62)); }); f.lathe(-31, -25, prof([-31, 1], [-28, 2.6], [-25, 1]), sil, { cx: 4, cy: -23 }); gemFront(f, H, 0, 4, 3.2, -15.8);
    },
    back(f) { both((k) => { limb2(f, [[k * 5, 14, 30], [k * 19, 24, 46], [k * 32, 26, 40], [k * 38, 24, 14]], 2.8); limb2(f, [[k * 5, 14, 24], [k * 20, 25, 30], [k * 30, 27, 18], [k * 33, 26, -10]], 2.6); limb2(f, [[k * 5, 14, 18], [k * 16, 24, 17], [k * 24, 26, 0], [k * 25, 25, -26]], 2.4); }); web(f, 0, 34, 20, 0xc8d4ff, { n: 10, turns: 5, h: 0.5, cy: 20, hub: H.fire(0.9) }); f.block(0, 16, 26, 6, 3.6, 8, (x, y, z, e) => (e < 0.8 ? sil : H.plate(x, z)), 1.4); },
    shoulder(f) { sleeve(f, H, { tex: silk, z0: -12, hem: HEM.points, edge: (e) => (e < 1.2 ? sil : null) }); f.orb(1.6, 1, 6, 14.4, 14, 9.4, (dx, dy, dz, x, y, z) => (z < 3 - Math.abs(Math.sin(Math.atan2(dy, dx) * 4)) * 2.4 || x < -9 ? null : z < 4.2 - Math.abs(Math.sin(Math.atan2(dy, dx) * 4)) * 2.4 ? sil : H.plate(Math.atan2(dy, dx) * 13, z)), 2.3); for (const [y, l] of [[-8, 0], [1, 1], [10, 0]]) limb2(f, [[8, y, 12], [16, y * 1.3, 24 + l * 3], [24, y * 1.7, 16], [23, y * 1.8, 2]], 2.3); f.orb(12.6, 1, 10, 2.8, 2.8, 2.8, H.fire(0.95)); },
    forearm(f) { cuff(f, H, { tex: silk, foot: -22, wide: 16, hem: HEM.points, edge: (e) => (e < 1.2 ? sil : e < 2.2 ? H.fire(0.5) : null) }); f.lathe(-4, -0.4, 9.8, (z, a) => (wrapT(a * 1.27, 1) < 0.2 ? H.fire(0.8) : sil), { cy: 1.2 }); both((k) => limb2(f, [[7, 1 + k * 5, -2], [13, 1 + k * 9, 2], [15, 1 + k * 10, -8]], 1.4)); },
    hand(f) { glove(f, H, { back: null, r: 2.15, finger: (t, i) => (t > 0.84 ? sil : Math.abs(t - 0.34) < 0.05 ? H.fire(0.9) : wrapT(t * 9 + i * 0.4, 1) < 0.2 ? 0x8274a0 : 0x2c2438) }); for (const y of [-5, -0.9, 3.4]) f.tube([[9.6, y, -3], [13, y - 1, -9], [12, y, -16]], 0.42, 0xc8d4ff); },
    knee(f) { tiers(f, H, { paint: (i) => (i === 1 ? (u, z, k) => thread(u, z) ?? tone(0x3a2e50, k) : silk), hem: HEM.points, edge: (e) => (e < 1 ? sil : null) }); },
    foot(f) { boot(f, H, { toe: 'point', top: 0, straps: false, tex: (u, z, k) => thread(u, z) ?? tone(0x281f38, k), sole: 0x8a94d0 }); both((k) => limb2(f, [[1 + k * 6, 0, -1], [1 + k * 13, -4, 5], [1 + k * 14, -9, -7]], 1.5)); f.orb(1, -13, -1.6, 2, 2, 1.6, H.fire(0.95)); },
  }; })()),

  // Eightlimb Leathers: her legs, and what they were good for.
  ysmeraset2: suit((() => { const H = h.ysmera, chit = H.plate, sil = met(0xc8d4ff), velvet = (u, z, k = 1) => tone(cell(u, z, 2.8, 97) > 0.76 ? 0x44385a : 0x281f38, k), limb2 = (f, pts, r, n = 4) => f.tube(pts, [r, 0.45], (t, q, x, y, z, s) => (wrapT(t * n, 1) < 0.1 ? sil : t > 0.88 ? H.fire(0.9) : tone(s > 0 ? 0x54466e : 0x2c2438, 1))); return {
    head(f) {
      hood(f, H, { tex: velvet, w: 9.4, up: 6.4, down: 9, zc: 11, z0: -5, top: 29, crown: 2.1, rim: sil, wide: 13.6 });
      for (const [x, z, r] of [[3.4, 21, 2.8], [8.4, 19.6, 2.1], [4, 26, 1.7], [9, 24.4, 1.5]]) both((k) => { f.orb(k * x, -13.4 + x * 0.36 + (z - 20) * 0.5, z, r, r, r, (dx, dy, dz) => (Math.hypot(dx, dz) > 0.86 ? sil : H.fire(dx < 0 && dz > 0 ? 1 : 0.62))); });
      trunk(f, -2, 6.6, 11.6, 15.6, 4, (p) => (!p.front || p.y > -4 || p.z > 6.4 - Math.abs(p.u) * 0.1 ? null : Math.abs(p.u) < 0.5 || p.z > 5.2 - Math.abs(p.u) * 0.1 ? sil : chit(p.u, p.z)), { core: 0x100c16 });
      both((k) => { f.tube([[k * 4, -15, 1], [k * 5, -20, -1], [k * 3, -20, -8]], [2.4, 0.4], (t) => (t > 0.5 ? H.fire(0.8) : 0x44385a)); limb2(f, [[k * 10, 4, 21], [k * 19, 7, 33], [k * 26, 4, 28], [k * 27, 0, 16]], 2.2); limb2(f, [[k * 9, 9, 24], [k * 14, 15, 37], [k * 21, 15, 36], [k * 25, 13, 24]], 2); }); f.orb(0, 14, 15, 8, 7, 9, (dx, dy, dz, x, y, z) => (Math.abs(dx) < 0.1 ? sil : chit(x, z)));
    },
    chest(f) {
      jerkin(f, H, { tex: velvet, lace: true }); badge(f, H, 27, 7, 0xc8d4ff, H.fire(1));
      // Four legs round the ribs, folded.
      both((k) => { for (const [z, d] of [[32, 0], [25, 1], [18, 2], [12, 3]]) limb2(f, [[k * 16, 6, z + 3], [k * 19, -6, z + 4], [k * 13, -17, z], [k * (4 + d * 0.8), -18, z - 5]], 2, 3); });
      strips(f, H, { tex: chit, alt: velvet, foot: -12, edge: sil }); ruff(f, { n: 20, l: 6, z: 36, cols: [0x44385a, 0x281f38, 0x665882], w: 2 }); buckle(f, H, 3.8, 4.4); f.tube([[-12, -14, 3], [-6, -18, -6], [2, -18, -3], [10, -15, 3]], 0.6, 0xc8d4ff);
    },
    back(f) { f.orb(0, 18, 25, 10, 6, 13, (dx, dy, dz, x, y, z) => H.sign(x, z - 25, 8, 0xc8d4ff, H.fire(1)) ?? (cell(x, z, 3, 98) > 0.8 ? 0x44385a : 0x1c1626)); both((k) => { for (const [z, a] of [[33, 14], [26, 6], [18, -3], [11, -12]]) limb2(f, [[k * 7, 16, z], [k * 18, 23, z + a * 0.6 + 6], [k * 26, 23, z + a], [k * 27, 20, z + a - 16]], 2.2); }); },
    shoulder(f) { f.orb(1.6, 1, 4, 13.6, 13.4, 11.4, (dx, dy, dz, x, y, z) => (z < -5 || x < -9 ? null : z < -3.8 ? sil : chit(Math.atan2(dy, dx) * 13, z, 1)), 2.2); for (const y of [-9, -3, 4, 10]) limb2(f, [[8, y, 12], [15, y * 1.3, 22], [22, y * 1.6, 15], [22, y * 1.7, 3]], 2.1); f.orb(12.6, 0.6, 7, 3.2, 3.2, 3.2, (dx, dy, dz) => (Math.hypot(dy, dz) > 0.8 ? sil : H.fire(0.9))); },
    forearm(f) { bracer(f, H, { tex: chit, straps: [-11] }); for (const [y, z] of [[-4, -8], [1, -5], [6, -2]]) limb2(f, [[8, y, z], [13, y * 1.2, z + 4], [14, y * 1.3, z - 5]], 1.5, 2); },
    hand(f) { glove(f, H, { finger: gloved(H, 0xc8d4ff, H.hard), back: chit, knuckle: (y) => f.tube([[9.4, y, -3], [12.6, y, -5], [12, y, -12]], [1.4, 0.35], (t) => (t > 0.5 ? H.fire(0.85) : 0x44385a)) }); },
    thigh(f) { legStraps(f, H); limb2(f, [[10, 0, -5], [15, -2, -10], [12, -3, -23]], 2.2); },
    knee(f) { kneeGuard(f, H, { tex: chit, shin: velvet }); limb2(f, [[1, -11, 2], [1, -17, 6], [1, -17, 13]], 2.3, 2); both((k) => limb2(f, [[1 + k * 7, -7, 1], [1 + k * 12, -9, 5], [1 + k * 13, -9, -4]], 1.5, 2)); },
    foot(f) { boot(f, H, { tex: velvet, top: 7, turn: chit, cap: chit, straps: true }); both((k) => limb2(f, [[1 + k * 4, -14, -3], [1 + k * 6, -20, -1], [1 + k * 5, -24, -7.4]], 1.8, 2)); },
  }; })()),
};

/** A mapped sheet whose x-z plane is laid on the top of a foot: y of the sculpt runs up. */
function sideFront(f) { return { ...f, slab: (x0, z0, x1, z1, sdf, hh, paint, o = {}) => f.fill(x0, -24, -8, x1, -4, 14, (x, y, z) => { const d = -sdf(x, z); return d < 0 || Math.abs(y + (o.cy ?? 0)) > 0.9 ? null : typeof paint === 'function' ? paint(d, 0, x, z, 0.9) : paint; }) }; }

/** Pieces by set and slot: [joint, sculpt] pairs. */
export const GRAND_REGALIA = GRAND;

/* ------------------------------ the body beneath ------------------------------ */

/** Whole bands of one tone from a house's ramp: a trim line every sixth row. */
const bands = (R, line = 0.2, base = 0.42) => (x, y) => at(R, (((y % 6) + 6) % 6) === 0 ? line : base);
/** What shows between the pieces: [trunk and arms, legs, boots, an open hood]. */
const UNDER = {
  gravewright: [bands(h.gravewright.soft), bands(h.gravewright.soft, 0.1, 0.24), null, true], kennel: [bands(h.grimmaul.soft), null, null, true], headsman: [bands(h.headsman.hard), bands(h.headsman.soft, 0.1, 0.3)],
  corvin: [bands(h.sercorvin.hard)], countess: [bands(h.countess.soft), () => 0x2a0510, null, true], gargoyle: [bands(h.vorgrath.hard)], plague: [bands(h.doctorthorne.soft)], patchwork: [bands(h.patchwork.soft), null, null, true],
  evaine: [bands(h.evaine.soft, 0.4, 0.7), null, null, true], duke: [bands(h.sunlessduke.hard)], khezzik: [bands(h.khezzik.hard)], siccara: [bands(h.siccara.hard, 0.3, 0.7), null, null, true], brannoch: [bands(h.brannoch.hard)],
  quill: [bands(h.quillmarrow.soft)], vesskir: [bands(h.vesskir.hard), null, null, true], lumivane: [bands(h.lumivane.soft), null, null, true], omm: [bands(h.omm.hard, 0.4, 0.66), null, null, true], skolath: [bands(h.skolath.hard)],
  oletha: [bands(h.oletha.soft, 0.4, 0.8), null, null, true], ysmera: [bands(h.ysmera.soft), null, null, true],
};
const under = (id) => { const [body, legs, boots, open] = UNDER[id]; return { helm: body, body, legs: legs ?? body, boots: boots ?? legs ?? body, open: !!open }; };
const IDS = Object.keys(GRAND), keyOf = (id) => id.replace(/set2?$/, '');
export const grandArmor = (K) => Object.fromEntries(IDS.map((id) => [id, () => underlay(K, under(keyOf(id)))]));
export const GRAND_COVER = Object.fromEntries(IDS.map((id) => { const u = under(keyOf(id)); return [id, { skin: u.body, belt: (x, y, z, b) => (b ? 0xc8a860 : u.body(x, y)) }]; }));
